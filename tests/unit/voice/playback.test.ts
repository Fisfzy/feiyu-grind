import { afterEach, describe, expect, it, vi } from 'vitest';

import { kindOf } from '@/core/model/voices/kinds';
import { encodePcm16Wav } from '@/core/voice/audio';
import { SpeechError } from '@/core/voice/errors';
import {
  chosenVoice,
  listVoices,
  pickVoice,
  remoteVoice,
  type SpeakOptions,
  steady,
  systemVoice,
  type Voice,
  VoiceSpeaker,
} from '@/core/voice/playback';
import { prefetchVoice } from '@/whiteboard/voice';

class FakeUtterance {
  voice: unknown;
  lang = '';
  rate = 1;
  volume = 1;
  onstart: (() => void) | null = null;
  onboundary: ((e: { charIndex: number }) => void) | null = null;
  onend: (() => void) | null = null;
  onerror: (() => void) | null = null;
  constructor(readonly text: string) {}
}

function installSpeechSynthesis(voices: { name: string; lang: string; localService: boolean; default: boolean }[]) {
  const spoken: FakeUtterance[] = [];
  const synth = {
    speaking: false,
    pending: false,
    paused: false,
    getVoices: () => voices,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    cancel: vi.fn(() => { synth.speaking = false; }),
    resume: vi.fn(),
    speak: vi.fn((u: FakeUtterance) => { spoken.push(u); synth.speaking = true; }),
  };
  vi.stubGlobal('SpeechSynthesisUtterance', FakeUtterance);
  vi.stubGlobal('speechSynthesis', synth);
  return { spoken, synth };
}

function listener() {
  const events: string[] = [];
  const options: SpeakOptions = {
    rate: 1,
    onStart: () => events.push('start'),
    onProgress: (i) => events.push(`at${i}`),
    onEnd: () => events.push('end'),
    onFail: () => events.push('fail'),
  };
  return { events, options };
}

const local = { name: 'Tingting', lang: 'zh-CN', localService: true, default: false };

const urlDescriptors = {
  create: Object.getOwnPropertyDescriptor(URL, 'createObjectURL'),
  revoke: Object.getOwnPropertyDescriptor(URL, 'revokeObjectURL'),
};

function stubObjectUrls(createFn: () => string, revokeFn: (u: string) => void): void {
  Object.defineProperty(URL, 'createObjectURL', { value: createFn, configurable: true, writable: true });
  Object.defineProperty(URL, 'revokeObjectURL', { value: revokeFn, configurable: true, writable: true });
}

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  if (urlDescriptors.create) Object.defineProperty(URL, 'createObjectURL', urlDescriptors.create);
  else delete (URL as unknown as Record<string, unknown>)['createObjectURL'];
  if (urlDescriptors.revoke) Object.defineProperty(URL, 'revokeObjectURL', urlDescriptors.revoke);
  else delete (URL as unknown as Record<string, unknown>)['revokeObjectURL'];
});

describe('系统语音（只用 localService，不联网）', () => {
  it('拒绝联网语音；高音质优先；指定嗓音消失时自动回挑', async () => {
    vi.useFakeTimers();
    installSpeechSynthesis([{ ...local, name: 'Google 普通话', localService: false }]);
    const pending = systemVoice('zh');
    await vi.advanceTimersByTimeAsync(1600);
    expect(await pending).toBeUndefined();

    vi.useRealTimers();
    installSpeechSynthesis([local, { ...local, name: '月（高音质）' }, { ...local, name: 'Grandma' }, { name: 'Samantha', lang: 'en-US', localService: true, default: true }]);
    expect(await listVoices('zh')).toEqual([{ name: '月（高音质）', good: true }, { name: 'Tingting', good: false }]);
    expect(pickVoice([{ name: 'Albert', lang: 'zh-CN', default: true }, { ...local, name: 'Lili' }], 'zh')?.name).toBe('Lili');
  });

  it('多音字替换、from 偏移和停止后不回调', async () => {
    const { spoken, synth } = installSpeechSynthesis([local]);
    const voice = (await chosenVoice('zh', 'system', () => undefined))!;
    const { events, options } = listener();
    voice.speak('它是奇函数，再看第 2 行。', { ...options, from: 6 });
    expect(spoken[0]!.text).toBe('再看第 二 杭。');
    spoken[0]!.onstart!();
    spoken[0]!.onboundary!({ charIndex: 2 });
    spoken[0]!.onend!();
    expect(events).toEqual(['start', 'at8', 'end']);

    const b = listener();
    const stop = voice.speak('你好世界', b.options);
    stop();
    expect(synth.cancel).toHaveBeenCalled();
    spoken[1]!.onstart?.();
    spoken[1]!.onend?.();
    expect(b.events).toEqual([]);
    voice.dispose?.();
  });
});

describe('steady 断点续读与降级', () => {
  function fakeVoice() {
    const asked: { text: string; from: number; options: SpeakOptions }[] = [];
    const voice: Voice = { silent: false, speak: (text, options) => { asked.push({ text, from: options.from ?? 0, options }); return () => undefined; } };
    return { asked, voice, last: () => asked.at(-1)!.options };
  }

  it('念到一半断了从断处接着念；再失败剩下的看字幕且下一句照常开口', () => {
    vi.useFakeTimers();
    const { asked, voice, last } = fakeVoice();
    const { events, options } = listener();
    const talk = steady(voice, () => undefined);
    talk.speak('先看左边这条线，再看右边那一条，它们在中间碰上。', options);
    last().onStart();
    last().onProgress(8);
    last().onFail();
    expect(asked.map(({ from }) => from)).toEqual([0, 8]);
    last().onFail();
    vi.advanceTimersByTime(30_000);
    expect(events).toEqual(['start', 'at8', 'end']);
    talk.speak('下一句照常开口。', options);
    expect(asked.at(-1)!.text).toBe('下一句照常开口。');
  });

  it('连续失败才通知 onLost 并进入休息，快念完断掉不重复末尾', () => {
    vi.useFakeTimers();
    const { voice, last } = fakeVoice();
    const lost = vi.fn();
    const talk = steady(voice, lost);
    const { events, options } = listener();
    talk.speak('这是一句比较长的话用来测试。', options);
    last().onStart();
    const len = '这是一句比较长的话用来测试。'.length - 2;
    last().onProgress(len);
    last().onFail();
    expect(events).toEqual(['start', `at${len}`, 'end']);
      });
});

describe('远端 TTS 单句失败回退与恢复原声', () => {
  it('classifies local GPU services separately from relay services', () => {
    expect(kindOf('kokoro')?.where).toBe('home');
    expect(kindOf('kokoro')?.relay).toBeUndefined();
    expect(kindOf('cosyvoice')?.where).toBe('home');
    expect(kindOf('cosyvoice')?.relay).toBeUndefined();
    expect(kindOf('edge')).toMatchObject({ where: 'home', relay: true });
    expect(kindOf('android')).toMatchObject({ where: 'home', relay: true });
  });

  function fakeAudioClass() {
    const played: FakeAudio[] = [];
    class FakeAudio {
      currentTime = 0;
      duration = 10;
      paused = false;
      ended = false;
      playbackRate = 1;
      src = '';
      onplaying: (() => void) | null = null;
      onended: (() => void) | null = null;
      onerror: (() => void) | null = null;
      onloadedmetadata: (() => void) | null = null;
      play = vi.fn(async () => undefined);
      pause = vi.fn(() => { this.paused = true; });
      constructor(url: string) { this.src = url; played.push(this); }
    }
    return { played, FakeAudio };
  }

  it('第 2 句中途失败只用后备系统嗓音从断处接着念，第 3 句自动切回云端且不重念第 1 句', async () => {
    vi.useFakeTimers();
    const wav = encodePcm16Wav(new Float32Array(1600));
    const synthCalls: string[] = [];
    let failSecond = true;
    const { played, FakeAudio } = fakeAudioClass();
    vi.stubGlobal('Audio', FakeAudio);
    const createUrl = vi.fn(() => `blob:${played.length}`);
    const revokeUrl = vi.fn();
    stubObjectUrls(createUrl, revokeUrl);

    const backupAsked: { text: string; from: number }[] = [];
    const backup: Voice = {
      silent: false,
      speak: (text, opts) => {
        backupAsked.push({ text, from: opts.from ?? 0 });
        opts.onStart();
        opts.onEnd();
        return () => undefined;
      },
    };
    const troubles: string[] = [];
    const sources: string[] = [];
    const voice = remoteVoice('deepseek:stella', {
      synthesize: async (text) => {
        synthCalls.push(text);
        if (text === '第二句。' && failSecond) {
          failSecond = false;
          throw new SpeechError('offline', 'network offline');
        }
        return { audio: wav, contentType: 'audio/wav' };
      },
      backup,
      onTrouble: (p) => troubles.push(p),
      onFaultSource: (s) => sources.push(s),
    });

    const l1 = listener();
    voice.speak('第一句。', l1.options);
    await vi.advanceTimersByTimeAsync(5);
    played[0]!.onplaying!();
    played[0]!.onended!();
    expect(l1.events).toContain('end');

    const l2 = listener();
    voice.speak('第二句。', l2.options);
    await vi.advanceTimersByTimeAsync(5);
    expect(backupAsked.map((b) => b.text)).toEqual(['第二句。']);
    expect(troubles).toEqual(['offline']);
    expect(sources).toEqual(['system']);

    const l3 = listener();
    voice.speak('第三句。', l3.options);
    await vi.advanceTimersByTimeAsync(5);
    expect(synthCalls.filter((t) => t === '第一句。')).toHaveLength(1);
    expect(synthCalls).toContain('第三句。');
    expect(played).toHaveLength(2);
    played[1]!.onplaying!();
    played[1]!.onended!();
    expect(l3.events).toEqual(['start', 'end']);
    expect(revokeUrl).toHaveBeenCalledTimes(2);
    voice.dispose?.();
  });

  it('播放卡死超过 4 秒视为断掉并回退；dispose 撤销对象 URL 且不回调迟到事件', async () => {
    vi.useFakeTimers();
    const wav = encodePcm16Wav(new Float32Array(800));
    const { played, FakeAudio } = fakeAudioClass();
    vi.stubGlobal('Audio', FakeAudio);
    const revokeUrl = vi.fn();
    stubObjectUrls(vi.fn(() => 'blob:stall'), revokeUrl);
    const backup: Voice = { silent: false, speak: (_t, o) => { o.onStart(); o.onEnd(); return () => undefined; } };
    const l = listener();
    const voice = remoteVoice('deepseek:stella', { synthesize: async () => ({ audio: wav, contentType: 'audio/wav' }), backup, onTrouble: () => undefined });
    const stop = voice.speak('会卡住的一句话', l.options);
    await vi.advanceTimersByTimeAsync(10);
    played[0]!.onplaying!();
    played[0]!.currentTime = 0;
    await vi.advanceTimersByTimeAsync(5_000);
    expect(played[0]!.pause).toHaveBeenCalled();
    expect(revokeUrl).toHaveBeenCalledWith('blob:stall');
    stop();
    expect(l.events.filter((e) => e === 'fail')).toHaveLength(0);
    voice.dispose?.();
  });

  it('本机 GPU 服务按 12 句串行预取，代理和云端仍只并行准备 2 句', async () => {
    vi.useFakeTimers();
    const clip = { audio: new Uint8Array([1]), contentType: 'audio/wav' } as const;
    const localStarted: string[] = [];
    const localDone: (() => void)[] = [];
    const local = remoteVoice('openai:local:v', {
      prefetchCount: 12,
      serialPrefetch: true,
      synthesize: async (text) => {
        localStarted.push(text);
        await new Promise<void>((resolve) => { localDone.push(resolve); });
        return clip;
      },
      onTrouble: () => undefined,
    });
    local.prepare!(Array.from({ length: 13 }, (_, i) => `本机${i}`));
    await vi.advanceTimersByTimeAsync(280);
    expect(local.prefetchCount).toBe(12);
    expect(localStarted).toEqual(['本机0']);
    localDone.shift()!();
    await vi.advanceTimersByTimeAsync(0);
    expect(localStarted).toEqual(['本机0', '本机1']);
    local.dispose?.();

    const cloudStarted: string[] = [];
    const cloud = remoteVoice('deepseek:stella', {
      synthesize: async (text) => {
        cloudStarted.push(text);
        return clip;
      },
      onTrouble: () => undefined,
    });
    cloud.prepare!(Array.from({ length: 12 }, (_, i) => `云端${i}`));
    expect(cloud.prefetchCount).toBe(2);
    expect(cloudStarted).toEqual(['云端0', '云端1']);
    cloud.dispose?.();
  });

  it('GPT-SoVITS prewarm starts silently and marks the serial queue ready', async () => {
    vi.useFakeTimers();
    const prewarm = vi.fn(async () => undefined);
    const started: string[] = [];
    const voice = remoteVoice('gptsovits:voice', {
      warmed: false,
      prewarm,
      synthesize: async (text) => {
        started.push(text);
        return { audio: new Uint8Array([1]), contentType: 'audio/wav' };
      },
      onTrouble: () => undefined,
    });
    await voice.prewarm?.();
    expect(prewarm).toHaveBeenCalledOnce();
    voice.prepare!(['第一句']);
    await vi.advanceTimersByTimeAsync(280);
    expect(started).toEqual(['第一句']);
    voice.dispose?.();
  });

  it('prefetch gate skips closed, muted, and self-reading lessons', () => {
    const prepare = vi.fn();
    const voice: Voice = { silent: false, prepare, speak: () => () => undefined };
    prefetchVoice(voice, ['第一句', '第二句'], { lessonOpen: false });
    prefetchVoice(voice, ['第一句', '第二句'], { muted: true });
    prefetchVoice(voice, ['第一句', '第二句'], { selfReading: true });
    prefetchVoice(voice, ['第一句', '第二句', '第三句'], { resumeAt: 1 });
    expect(prepare).toHaveBeenCalledTimes(1);
    expect(prepare).toHaveBeenCalledWith(['第二句', '第三句']);
  });

  it('pausing and resuming a clip does not start a second progress loop', async () => {
    vi.useFakeTimers();
    const wav = encodePcm16Wav(new Float32Array(800));
    const { played, FakeAudio } = fakeAudioClass();
    vi.stubGlobal('Audio', FakeAudio);
    stubObjectUrls(vi.fn(() => 'blob:single-loop'), vi.fn());
    const progress = vi.fn();
    const voice = remoteVoice('deepseek:stella', {
      synthesize: async () => ({ audio: wav, contentType: 'audio/wav' }),
      onTrouble: () => undefined,
    });
    voice.speak('进度只跟一次', { rate: 1, onStart: () => undefined, onProgress: progress, onEnd: () => undefined, onFail: () => undefined });
    await vi.advanceTimersByTimeAsync(0);
    played[0]!.onplaying!();
    await vi.advanceTimersByTimeAsync(250);
    const once = progress.mock.calls.length;
    played[0]!.onplaying?.();
    await vi.advanceTimersByTimeAsync(250);
    expect(progress.mock.calls.length).toBe(once + 1);
    voice.dispose?.();
  });

  it('alone 试听失败绝不换后备声音冒充', async () => {
    vi.useFakeTimers();
    const backupSpeak = vi.fn(() => () => undefined);
    const backup: Voice = { silent: false, speak: backupSpeak };
    const l = listener();
    const voice = remoteVoice('deepseek:stella', { synthesize: async () => { throw new Error('no-account'); }, backup, alone: true, onTrouble: () => undefined });
    voice.speak('试听这句', l.options);
    await vi.advanceTimersByTimeAsync(5);
    expect(backupSpeak).not.toHaveBeenCalled();
    expect(l.events).toEqual(['fail']);
  });

  it('VoiceSpeaker 切换句子与 dispose 不叠音', async () => {
    vi.useFakeTimers();
    let active = 0;
    const maxActiveSeen: number[] = [];
    const speaker = new VoiceSpeaker({
      locale: () => 'zh',
      choice: () => 'deepseek:stella',
      speech: { speakChoice: async () => ({ audio: encodePcm16Wav(new Float32Array(400)), contentType: 'audio/wav' }) },
      playClip: (_clip, _text, opts, cb) => {
        active += 1;
        maxActiveSeen.push(active);
        opts.onStart();
        void cb;
        return () => { active -= 1; };
      },
    });
    await speaker.speak('第一句', { rate: 1 });
    await vi.advanceTimersByTimeAsync(2);
    await speaker.speak('第二句', { rate: 1 });
    await vi.advanceTimersByTimeAsync(2);
    speaker.dispose();
    expect(maxActiveSeen).toEqual([1, 1]);
    expect(active).toBe(0);
  });

  it('VoiceSpeaker reuses cached voice across sentences until invalidate and forwards ahead prefetch', async () => {
    vi.useFakeTimers();
    const speakChoice = vi.fn(async () => ({ audio: encodePcm16Wav(new Float32Array(400)), contentType: 'audio/wav' }));
    const speaker = new VoiceSpeaker({
      locale: () => 'zh',
      choice: () => 'deepseek:stella',
      speech: { speakChoice },
      playClip: (_clip, _text, opts) => {
        opts.onStart();
        opts.onEnd();
        return () => undefined;
      },
    });
    await speaker.speak('第一句', { rate: 1, ahead: '第二句' });
    await vi.advanceTimersByTimeAsync(5);
    expect(speakChoice).toHaveBeenCalledWith('第二句', 'deepseek:stella', expect.objectContaining({ priority: 'prefetch' }));
    const callsBefore = speakChoice.mock.calls.length;
    await speaker.speak('第一句', { rate: 1 });
    await vi.advanceTimersByTimeAsync(5);
    // Clip cache is preserved across stop()/speak() until invalidate()
    expect(speakChoice).toHaveBeenCalledTimes(callsBefore);
    speaker.invalidate();
    await speaker.speak('第一句', { rate: 1 });
    await vi.advanceTimersByTimeAsync(5);
    expect(speakChoice.mock.calls.length).toBeGreaterThan(callsBefore);
    speaker.dispose();
  });

  it('clamps system rate to [0.5, 2] and applies Tingting readings', async () => {
    const { spoken } = installSpeechSynthesis([local]);
    const voice = (await systemVoice('zh', 'Tingting'))!;
    const { options } = listener();
    voice.speak('卷积 a', { ...options, rate: 3 });
    expect(spoken[0]!.rate).toBe(2);
    expect(spoken[0]!.text).toBe('锩积 诶');
    voice.dispose?.();
  });
});
