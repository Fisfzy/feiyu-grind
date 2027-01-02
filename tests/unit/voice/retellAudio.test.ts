import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { describe, expect, it, vi } from 'vitest';

import { orderBeats } from '@/core/model/lecture/order';
import type { LectureView } from '@/core/model/lecture/types';
import { chosenVoice } from '@/core/voice/playback';
import { FeynmanRetellSession, saysAbout } from '@/core/voice/retellSession';
import { withHeader } from '@/core/voice/services';
import { VoiceSuite } from '@/core/voice/suite';
import { SpokenRetellComponent } from '@/views/voice/SpokenRetellComponent';
import { beatLines } from '@/whiteboard/playing';

const spot = { at: 's1:1:v', spots: ['u0-1'], words: '曲线' };
function lesson(): LectureView {
  const createdAt = '2027-01-01T12:00:00Z';
  const sessionId = 'test-retell-audio';
  return {
    lecture: {
      v: 1, sessionId, locale: 'zh', topic: '曲线', createdAt,
      retells: [{
        no: 1, toldAt: createdAt, lines: [{ text: '曲线' }],
        back: { say: '再看看。', marks: [{ line: 1, heard: 'unclear', shown: spot }], missed: [], hard: [] },
      }],
    },
    segments: [{
      v: 1, id: 's1', seq: 1, sessionId, kind: 'lesson', title: '曲线', createdAt,
      steps: [
        { say: '我们来听两个辅音。' },
        { say: '先看奇函数的曲线。再听 /p/ 和 /b/。', do: { type: 'write', id: 'main', text: '图' }, beside: { type: 'write', id: 'side', text: '曲线' } },
        { say: '这一句讲的是主图。', do: { type: 'mark', target: 'main', style: 'circle', snippet: '图' } },
        { say: '旁边还有 $x^2$。', do: { type: 'mark', target: 'side', style: 'circle', snippet: '曲线' } },
      ],
    }],
  };
}

describe('回去听这里', () => {
  it('replays classroom sentences from the shared cache with original captions and segment context', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'retell-audio-'));
    const requests: string[] = [];
    const played: string[] = [];
    const ends: (() => void)[] = [];
    const suite = new VoiceSuite({
      appSupportDir: dir, vaultBaseDir: join(dir, 'vault'),
      secretStorage: { getSecret: () => 'demo-key-123', setSecret: vi.fn() },
      transport: async req => {
        requests.push(String(req.body));
        return { status: 200, headers: {}, text: '', json: undefined, arrayBuffer: new Uint8Array(withHeader(Buffer.alloc(16), 24000)).buffer };
      },
      playClip: (_clip, text, options, callbacks) => {
        played.push(text);
        callbacks.onStart();
        options.onStart();
        ends.push(options.onEnd);
        return () => undefined;
      },
    });
    const view = lesson();
    const session = suite.createRetellSession({ initialView: view, lectureServiceTell: vi.fn() });
    const containerEl = document.createElement('div');
    const panel = new SpokenRetellComponent({ containerEl, session });
    const choice = 'deepseek:stella';
    const voice = await chosenVoice('zh', choice, vi.fn(), { speech: suite.speech, alone: true });
    try {
      await suite.updatePrefs({ voice: choice });
      const beats = orderBeats(view.segments, new Map(), new Set());
      const heard = [beats[1]!, beats[3]!].flatMap(beat => beatLines(beat, undefined, undefined));
      expect(heard).toHaveLength(3);
      expect(heard[1]?.aloud).toContain('泼');
      expect(saysAbout(view, spot.at)).toEqual(heard);
      expect(saysAbout(view, 's1:1').at(-1)?.text).toContain('主图');
      for (const sentence of heard) voice!.prepare!([sentence.aloud]);
      await vi.waitFor(() => expect(requests).toHaveLength(heard.length));
      expect(requests.join(' ')).toContain('jī函数的qū线');
      panel.load();
      session.show();
      containerEl.querySelector<HTMLButtonElement>('[data-action="gap-hear"]')!.click();
      for (const [i, sentence] of heard.entries()) {
        await vi.waitFor(() => expect(played).toHaveLength(i + 1));
        expect(played[i]).toBe(sentence.aloud);
        expect(session.state.hearing?.saying).toBe(sentence.text);
        ends[i]!();
      }
      expect(session.state.hearing).toBeNull();
      expect(requests).toHaveLength(heard.length);
    } finally {
      panel.unload();
      voice?.dispose?.();
      suite.dispose();
      await rm(dir, { recursive: true, force: true });
    }
  });

  it('limits replay to four steps before splitting and ignores a late callback after stop', () => {
    const view = lesson();
    for (let i = 0; i < 5; i++) {
      view.segments[0]!.steps.push({ say: '接着说第 ' + i + ' 步。', do: { type: 'mark', target: 'side', style: 'circle', snippet: '曲线' } });
    }
    expect(saysAbout(view, spot.at)).toHaveLength(5);
    const speak = vi.fn<(text: string, onEnd: () => void) => () => void>(() => () => undefined);
    const session = new FeynmanRetellSession({ initialView: view, tell: vi.fn(), getEars: vi.fn(), speak });
    const gap = session.state.gaps[0]!;
    session.hear(gap);
    session.hear(gap);
    speak.mock.calls[0]![1]();
    expect(speak).toHaveBeenCalledOnce();
    expect(session.state.hearing).toBeNull();
    session.dispose();
  });

  it('passes the next sentence to the voice adapter for immediate prefetch', () => {
    const view = lesson();
    const calls: { text: string; ahead?: string }[] = [];
    const queued: string[][] = [];
    const speak = vi.fn<(text: string, onEnd: () => void, ahead?: string) => () => void>((text, _onEnd, ahead) => {
      calls.push({ text, ...(ahead ? { ahead } : {}) });
      return () => undefined;
    });
    const session = new FeynmanRetellSession({ initialView: view, tell: vi.fn(), getEars: vi.fn(), speak, prefetch: (texts) => queued.push([...texts]) });
    session.prefetchGap(session.state.gaps[0]!);
    session.hear(session.state.gaps[0]!);
    expect(queued[0]).toEqual(saysAbout(view, spot.at).map(({ aloud }) => aloud));
    expect(calls[0]?.ahead).toBe(saysAbout(view, spot.at)[1]?.aloud);
    session.dispose();
  });

  it('resumes a partial explanation on remount and clears it on submission', async () => {
    const view = lesson();
    const make = () => new FeynmanRetellSession({ initialView: view, tell: vi.fn(), getEars: vi.fn(), speak: vi.fn() });
    const first = make();
    first.again();
    first.point(spot);
    first.write('还在解释');
    first.dispose();
    const next = make();
    next.again();
    expect(next.state.draft).toEqual({ text: '还在解释', spot });
    expect(await next.finish()).toBe(true);
    next.dispose();
    const after = make();
    after.again();
    expect(after.state.draft.text).toBe('');
    after.dispose();
  });
});
