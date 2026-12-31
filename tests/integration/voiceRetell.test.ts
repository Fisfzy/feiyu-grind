import { mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { setRequestUrlHandler } from '@test/obsidian/mock';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { CourseId, RunId } from '@/contracts/ids';
import { executeTeachingTool, type TeachingToolExecutionResult } from '@/contracts/tools';
import { LectureClassroom } from '@/core/lecture/classroom';
import { InMemoryLecturePersistence } from '@/core/lecture/persistence';
import { LectureService } from '@/core/lecture/service';
import { openRetell } from '@/core/model/lecture/retell';
import { type Circled,stepKey } from '@/core/model/lecture/types';
import { TeachingToolRegistry } from '@/core/tools/base/TeachingToolRegistry';
import { registerLectureTools } from '@/core/tools/lecture';
import { createListenTool } from '@/core/tools/lecture/listen';
import { encodePcm16Wav, isSpeechWav } from '@/core/voice/audio';
import { FeynmanRetellSession } from '@/core/voice/retellSession';
import { VoiceSuite } from '@/core/voice/suite';
import { createMediaEarMic, type MediaRecorderLike,toSpeechWav } from '@/platform/audio/recorder';
import { SpokenRetellComponent } from '@/views/voice/SpokenRetellComponent';

const COURSE = 'courseRetell' as CourseId;
const SESSION = 'courseRetell--l1';

class FakeTrack {
  onended: (() => void) | null = null;
  stop = vi.fn(() => { this.state = 'ended'; });
  state = 'live';
}

class FakeStream {
  readonly tracks: FakeTrack[];
  constructor() { this.tracks = [new FakeTrack(), new FakeTrack()]; }
  getTracks(): FakeTrack[] { return this.tracks; }
}

class FakeMediaRecorder implements MediaRecorderLike {
  static instances: FakeMediaRecorder[] = [];
  state = 'inactive';
  mimeType = 'audio/webm';
  ondataavailable: ((event: { readonly data: Blob }) => void) | null = null;
  onstop: (() => void) | null = null;
  onerror: ((event: unknown) => void) | null = null;
  constructor(readonly stream: FakeStream) { FakeMediaRecorder.instances.push(this); }
  start(): void { this.state = 'recording'; }
  emit(bytes: Uint8Array): void {
    const blob = Object.assign(new Blob([bytes.slice().buffer as ArrayBuffer]), { arrayBuffer: async () => bytes.slice().buffer as ArrayBuffer });
    this.ondataavailable?.({ data: blob });
  }
  stop(): void { this.state = 'inactive'; this.onstop?.(); }
}

function wav(seconds = 1): Uint8Array {
  return encodePcm16Wav(new Float32Array(16000 * seconds));
}

function abText(s: string): ArrayBuffer {
  return new TextEncoder().encode(s).buffer as ArrayBuffer;
}

async function setupLecture() {
  FakeMediaRecorder.instances = [];
  const service = new LectureService(new InMemoryLecturePersistence());
  await service.ensureStarted({ sessionId: SESSION, topic: '加速度', locale: 'zh' });
  const classroom = new LectureClassroom(service);
  classroom.bindActiveLesson(COURSE, 'l1');
  await service.addSegment(SESSION, {
    kind: 'lesson',
    title: '加速度',
    steps: [{ say: '加速度描述速度变化的快慢', do: { type: 'write', id: 'acc', text: '加速度是速度的变化率' } }],
    last: false,
  });
  const registry = new TeachingToolRegistry();
  const disposeTools = registerLectureTools(registry, { classroom });
  const toolNames = () => registry.list({ courseId: COURSE }).map((t) => t.name).sort();
  return { service, classroom, registry, disposeTools, toolNames };
}

function click(root: HTMLElement, selector: string): void {
  const el = root.querySelector<HTMLButtonElement>(selector);
  if (!el) throw new Error(`Missing button ${selector}`);
  el.click();
}

function stateOf(comp: SpokenRetellComponent) {
  return (comp as unknown as { debugState(): unknown }).debugState();
}

describe('费曼语音复述端到端集成', () => {
  let cleanups: (() => Promise<void> | void)[] = [];

  afterEach(async () => {
    setRequestUrlHandler(null);
    vi.useRealTimers();
    vi.restoreAllMocks();
    await Promise.all(cleanups.map((fn) => fn()));
    cleanups = [];
  });

  async function makeSuite(overrides: Partial<ConstructorParameters<typeof VoiceSuite>[0]>) {
    const dir = await mkdtemp(join(tmpdir(), 'obsidsh-retell-'));
    const secretMap = new Map<string, string>([['deepseek-api-key', 'ds-retell-secret-key']]);
    const suite = new VoiceSuite({
      appSupportDir: dir,
      vaultBaseDir: join(dir, 'vault'),
      secretStorage: {
        getSecret: (id) => secretMap.get(id) ?? null,
        setSecret: (id, v) => { secretMap.set(id, v); },
      },
      toWav: toSpeechWav,
      ...overrides,
    });
    cleanups.push(async () => { suite.dispose(); await rm(dir, { recursive: true, force: true }); });
    return { suite, dir, secretMap };
  }

  function makeSession(suite: VoiceSuite, tell: (lines: Parameters<LectureService['tell']>[1]) => Promise<unknown>, initialView: Awaited<ReturnType<LectureService['ensureStarted']>>) {
    const spoken: { text: string; onEnd: () => void; stop: ReturnType<typeof vi.fn> }[] = [];
    const session = new FeynmanRetellSession({
      tell,
      getEars: () => suite.getEars(),
      initialView,
      speak: (text, onEnd) => {
        const item = { text, onEnd, stop: vi.fn() };
        spoken.push(item);
        return item.stop;
      },
    });
    return { session, spoken };
  }

  it('麦克风只在点话筒后打开；分段转写、改字、提交后开启 whiteboard_listen、导师标注与回去听这里', async () => {
    const l = await setupLecture();
    cleanups.push(() => l.disposeTools());
    const texts = ['速度的变化快慢', '单位是米每二次方秒'];
    const asrBodies: Uint8Array[] = [];
    setRequestUrlHandler(async (req) => {
      const r = req as { url: string; body?: ArrayBuffer };
      expect(r.url).toBe('https://api.deepseek.com/v1/tools/asr');
      if (r.body) asrBodies.push(new Uint8Array(r.body));
      const nextText = texts.shift() ?? '';
      return { status: 200, headers: { 'content-type': 'application/json' }, arrayBuffer: abText(JSON.stringify({ text: nextText })), text: nextText, json: { text: nextText } };
    });

    const tracksSeen: FakeTrack[] = [];
    const stream = new FakeStream();
    tracksSeen.push(...stream.tracks);
    const getUserMedia = vi.fn(async () => stream as unknown as MediaStream);
    const createRecorder = vi.fn((s: MediaStream) => new FakeMediaRecorder(s as unknown as FakeStream));
    const { suite } = await makeSuite({
      openMic: createMediaEarMic({ getUserMedia, createRecorder, minSegmentMs: 0, segmentMs: 60_000 }),
    });
    const { session, spoken } = makeSession(suite, (lines) => l.service.tell(SESSION, lines), l.service.requireView(SESSION));
    const container = document.createElement('div');
    document.body.appendChild(container);
    const boardStepId = l.service.requireView(SESSION).segments[0]!.id;
    const spot: Circled = { at: stepKey(boardStepId, 0), spots: ['u0-3'], words: '加速度' };
    const comp = new SpokenRetellComponent({
      containerEl: container,
      session,
      locale: 'zh',
      pickBoardSpot: () => spot,
      subscribeLecture: (cb) => l.service.subscribe(SESSION, (change) => cb(change.view)),
    });
    comp.load();
    expect(getUserMedia).not.toHaveBeenCalled();
    expect(l.toolNames()).not.toContain('whiteboard_listen');

    click(container, '[data-action="start"]');
    expect(getUserMedia).not.toHaveBeenCalled();
    expect(session.state.on).toBe(true);

    click(container, '[data-action="mic-toggle"]');
    await vi.waitFor(() => expect(session.state.mic).toBe('on'));
    expect(getUserMedia).toHaveBeenCalledTimes(1);
    expect(container.querySelector('[data-role="asr-privacy-note"]')?.textContent).toContain('余额里扣');

    FakeMediaRecorder.instances[0]!.emit(wav(1));
    click(container, '[data-action="mic-toggle"]');
    for (const t of tracksSeen) expect(t.stop).toHaveBeenCalled();
    await vi.waitFor(() => expect(session.state.lines).toHaveLength(1));
    expect(session.state.lines[0]).toMatchObject({ text: '速度的变化快慢', spoken: true });

    // Point at a board element so the next sentence starts a new line targeting it
    click(container, '[data-action="point-board"]');
    expect(session.state.draft.spot?.at).toBe(spot.at);

    // Record a second sentence on a fresh mic session
    const stream2 = new FakeStream();
    getUserMedia.mockResolvedValueOnce(stream2 as unknown as MediaStream);
    click(container, '[data-action="mic-toggle"]');
    await vi.waitFor(() => expect(session.state.mic).toBe('on'));
    FakeMediaRecorder.instances.at(-1)!.emit(wav(1));
    click(container, '[data-action="mic-toggle"]');
    await vi.waitFor(() => expect(session.state.lines).toHaveLength(2));
    expect(session.state.mic).toBe('off');
    expect(asrBodies).toHaveLength(2);
    for (const body of asrBodies) {
      // multipart body wraps a valid RIFF/WAVE payload in memory
      const idx = body.findIndex((_, i) => body[i] === 0x52 && body[i + 1] === 0x49 && body[i + 2] === 0x46 && body[i + 3] === 0x46);
      expect(idx).toBeGreaterThan(0);
      expect(isSpeechWav(body.subarray(idx, idx + 44 + 16000 * 2))).toBe(true);
    }

    // Edit misheard words on line 2; spoken origin stays true
    click(container, '[data-action="line-change"][data-line="1"]');
    const area = container.querySelector<HTMLTextAreaElement>('[data-input="draft"]')!;
    expect(area.value).toBe('单位是米每二次方秒');
    area.value = '单位是米每二次方秒每秒';
    area.dispatchEvent(new Event('input', { bubbles: true }));
    click(container, '[data-action="draft-add"]');
    expect(session.state.lines[1]!.text).toBe('单位是米每二次方秒每秒');

    click(container, '[data-action="finish"]');
    await vi.waitFor(() => expect(openRetell(l.service.requireView(SESSION).lecture)).toBeDefined());
    expect(l.toolNames()).toContain('whiteboard_listen');
    const retell = openRetell(l.service.requireView(SESSION).lecture)!;
    expect(retell.lines[1]).toMatchObject({ text: '单位是米每二次方秒每秒', spoken: true });

    // Tutor calls whiteboard_listen tool; component receives subscription update
    const listen = createListenTool({ classroom: l.classroom });
    const toolRes: TeachingToolExecutionResult = await executeTeachingTool(listen, {
      marks: [
        { line: 1, quote: '速度', heard: 'wrong', note: '加速度描述速度变化的快慢，不是速度本身', show: { target: 'acc', snippet: '变化率' } },
        { line: 2, heard: 'right' },
      ],
      missed: [{ what: '单位换算', note: '说说和重力加速度的关系', show: { target: 'acc' } }],
      hard: ['变化快慢'],
      why: '那匀速直线运动加速度是多少？',
      say: '你分清了单位，再把速度和速度的变化率分开就更好了。',
    }, { courseId: COURSE, runId: 'run-retell' as RunId, signal: new AbortController().signal });
    expect(toolRes.kind).toBe('json');
    expect(openRetell(l.service.requireView(SESSION).lecture)).toBeUndefined();

    await vi.waitFor(() => expect(container.querySelector('[data-role="heard-lines"]')).not.toBeNull());
    expect(session.state.stage).toBe('heard');
    expect(container.querySelector('[data-mark="wrong"]')).not.toBeNull();
    expect(container.querySelector('[data-heard="missed"]')).not.toBeNull();
    expect(container.querySelector('[data-role="hard-words"]')?.textContent).toContain('变化快慢');
    expect(container.textContent).not.toMatch(/得分|分数|\d+\s*\/\s*100/);

    // "回去听这里" replays tutor's original explanation and stops cleanly
    spoken.length = 0;
    const hearBtn = container.querySelector<HTMLButtonElement>('[data-action="gap-hear"]')!;
    expect(hearBtn).not.toBeNull();
    hearBtn.click();
    await vi.waitFor(() => expect(spoken.length).toBe(1));
    expect(spoken[0]!.text.length).toBeGreaterThan(0);
    expect(container.querySelector('[data-role="hearing-now"]')).not.toBeNull();
    click(container, '[data-id="heard-close"]');
    expect(session.state.on).toBe(false);
    expect(spoken[0]!.stop).toHaveBeenCalled();

    comp.unload();
    expect(stateOf(comp)).toEqual({ loaded: false, children: 0, cleanups: 0, intervals: 0, domListeners: 0, eventRefs: 0 });
    expect(container.childElementCount).toBe(0);
  });

  it('显式选本机 ASR 未就绪：0 次云端请求、不偷开麦克风、显示原因并降级打字提交', async () => {
    const l = await setupLecture();
    cleanups.push(() => l.disposeTools());
    const httpCalls = vi.fn();
    setRequestUrlHandler(httpCalls);
    const getUserMedia = vi.fn(async () => new FakeStream() as unknown as MediaStream);
    const localTranscribe = vi.fn(async () => '不应被调用');
    const { suite, dir } = await makeSuite({
      localAsrProvider: { id: 'local-whisper', isReady: () => false, transcribe: localTranscribe },
      openMic: createMediaEarMic({ getUserMedia, createRecorder: (s) => new FakeMediaRecorder(s as unknown as FakeStream) }),
    });
    await suite.updatePrefs({ hearWay: 'local', hearWayExplicit: true });
    const { session } = makeSession(suite, (lines) => l.service.tell(SESSION, lines), l.service.requireView(SESSION));
    const container = document.createElement('div');
    document.body.appendChild(container);
    const comp = new SpokenRetellComponent({ containerEl: container, session, locale: 'zh' });
    comp.load();

    click(container, '[data-action="start"]');
    click(container, '[data-action="mic-toggle"]');
    await vi.waitFor(() => expect(session.state.talkLack).toBe('unprepared'));
    expect(session.state.typing).toBe(true);
    expect(httpCalls).not.toHaveBeenCalled();
    expect(getUserMedia).not.toHaveBeenCalled();
    expect(localTranscribe).not.toHaveBeenCalled();
    expect(container.querySelector('[data-role="asr-lack"]')?.textContent).toContain('不会自动上传云端');
    expect(container.querySelector<HTMLTextAreaElement>('[data-input="draft"]')).not.toBeNull();

    const area = container.querySelector<HTMLTextAreaElement>('[data-input="draft"]')!;
    area.value = '我打字讲加速度是变化率';
    area.dispatchEvent(new Event('input', { bubbles: true }));
    click(container, '[data-action="draft-add"]');
    click(container, '[data-action="finish"]');
    await vi.waitFor(() => expect(openRetell(l.service.requireView(SESSION).lecture)).toBeDefined());
    expect(l.service.requireView(SESSION).lecture.retells?.[0]?.lines[0]).toEqual({ text: '我打字讲加速度是变化率' });
    expect(httpCalls).not.toHaveBeenCalled();

    // Voice directory contains only non-secret JSON config/prefs, never sound files
    expect(dir.length).toBeGreaterThan(0);
    const ttsFiles = await readdir(suite.paths.ttsDir);
    expect(ttsFiles.every((name) => name.endsWith('.json'))).toBe(true);
    comp.unload();
  });

  it('麦克风权限被拒时显示具体权限指引并自动提供文字输入', async () => {
    const l = await setupLecture();
    cleanups.push(() => l.disposeTools());
    setRequestUrlHandler(vi.fn());
    const getUserMedia = vi.fn(async () => { throw Object.assign(new Error('Permission denied'), { name: 'NotAllowedError' }); });
    const { suite } = await makeSuite({
      openMic: createMediaEarMic({ getUserMedia, createRecorder: (s) => new FakeMediaRecorder(s as unknown as FakeStream) }),
    });
    const { session } = makeSession(suite, (lines) => l.service.tell(SESSION, lines), l.service.requireView(SESSION));
    const container = document.createElement('div');
    document.body.appendChild(container);
    const comp = new SpokenRetellComponent({ containerEl: container, session, locale: 'zh' });
    comp.load();
    click(container, '[data-action="start"]');
    click(container, '[data-action="mic-toggle"]');
    await vi.waitFor(() => expect(session.state.talkTrouble).toBe('denied'));
    expect(session.state.typing).toBe(true);
    expect(container.querySelector('[data-role="asr-trouble"]')?.textContent).toContain('麦克风');
    expect(container.querySelector<HTMLTextAreaElement>('[data-input="draft"]')).not.toBeNull();
    comp.unload();
  });

  it('ASR 429 失败保留内存中的声音供重试；未解决时不静默丢弃，用户可显式跳过', async () => {
    const l = await setupLecture();
    cleanups.push(() => l.disposeTools());
    let mode: 'fail' | 'ok' = 'fail';
    let uploads = 0;
    setRequestUrlHandler(async () => {
      uploads += 1;
      if (mode === 'fail') return { status: 429, headers: {}, arrayBuffer: new ArrayBuffer(0), text: 'busy', json: {} };
      const t = '补回来的第二句';
      return { status: 200, headers: {}, arrayBuffer: abText(JSON.stringify({ text: t })), text: t, json: { text: t } };
    });
    const stream = new FakeStream();
    const getUserMedia = vi.fn(async () => stream as unknown as MediaStream);
    const { suite } = await makeSuite({
      openMic: createMediaEarMic({ getUserMedia, createRecorder: (s) => new FakeMediaRecorder(s as unknown as FakeStream), minSegmentMs: 0, segmentMs: 60_000 }),
    });
    const { session } = makeSession(suite, (lines) => l.service.tell(SESSION, lines), l.service.requireView(SESSION));
    const container = document.createElement('div');
    document.body.appendChild(container);
    const comp = new SpokenRetellComponent({ containerEl: container, session, locale: 'zh' });
    comp.load();

    click(container, '[data-action="start"]');
    // Add one typed sentence first
    click(container, '[data-action="type-toggle"]');
    const area = container.querySelector<HTMLTextAreaElement>('[data-input="draft"]')!;
    area.value = '先打好的一句';
    area.dispatchEvent(new Event('input', { bubbles: true }));
    click(container, '[data-action="draft-add"]');
    click(container, '[data-action="type-toggle"]');

    click(container, '[data-action="mic-toggle"]');
    await vi.waitFor(() => expect(session.state.mic).toBe('on'));
    FakeMediaRecorder.instances.at(-1)!.emit(wav(1));
    click(container, '[data-action="mic-toggle"]');
    await vi.waitFor(() => expect(session.state.talkTrouble).toBe('busy'));
    expect(session.state.pending).toBe(1);
    expect(uploads).toBe(1);
    expect(container.querySelector('[data-role="asr-pending"]')).not.toBeNull();

    // finish refuses to silently drop failed segment
    click(container, '[data-action="finish"]');
    await vi.waitFor(() => expect(session.state.notice).toBe('pending-unresolved'));
    expect(session.state.open).toBeUndefined();
    expect(container.querySelector('[data-action="skip-pending"]')).not.toBeNull();

    // Retry succeeds using kept audio without new recording
    mode = 'ok';
    click(container, '[data-action="retry-transcribe"]');
    await vi.waitFor(() => expect(session.state.pending).toBe(0));
    expect(session.state.lines.some((line) => line.text === '补回来的第二句')).toBe(true);
    expect(uploads).toBe(2);
    for (const t of stream.tracks) expect(t.stop).toHaveBeenCalled();
    comp.unload();
    expect(stateOf(comp)).toEqual({ loaded: false, children: 0, cleanups: 0, intervals: 0, domListeners: 0, eventRefs: 0 });
  });

  it('复述中途卸载：停止所有音轨、中止在途转写，5 次挂载卸载定时器与监听回到基线', async () => {
    const l = await setupLecture();
    cleanups.push(() => l.disposeTools());
    vi.useFakeTimers();
    const baseTimers = vi.getTimerCount();
    const abortedSignals: boolean[] = [];
    setRequestUrlHandler(() => new Promise(() => undefined));
    const stream = new FakeStream();
    const getUserMedia = vi.fn(async () => stream as unknown as MediaStream);
    const { suite } = await makeSuite({
      openMic: createMediaEarMic({ getUserMedia, createRecorder: (s) => new FakeMediaRecorder(s as unknown as FakeStream), minSegmentMs: 0 }),
    });

    for (let round = 0; round < 5; round += 1) {
      const { session } = makeSession(suite, (lines) => l.service.tell(SESSION, lines), l.service.requireView(SESSION));
      const container = document.createElement('div');
      document.body.appendChild(container);
      const comp = new SpokenRetellComponent({ containerEl: container, session, locale: 'zh' });
      comp.load();
      click(container, '[data-action="start"]');
      click(container, '[data-action="mic-toggle"]');
      await vi.advanceTimersByTimeAsync(10);
      expect(session.state.mic).toBe('on');
      FakeMediaRecorder.instances.at(-1)!.emit(wav(1));
      comp.unload();
      abortedSignals.push(session.state.mic === 'off');
      expect(stateOf(comp)).toEqual({ loaded: false, children: 0, cleanups: 0, intervals: 0, domListeners: 0, eventRefs: 0 });
      expect(container.childElementCount).toBe(0);
      expect(vi.getTimerCount()).toBe(baseTimers);
    }
    suite.dispose();
    for (const t of stream.tracks) expect(t.stop).toHaveBeenCalled();
    expect(abortedSignals.every(Boolean)).toBe(true);
  });
});
