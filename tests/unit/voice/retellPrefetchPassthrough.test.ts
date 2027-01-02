import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach, describe, expect, it, vi } from 'vitest';

import type { LectureView } from '@/core/model/lecture/types';
import { VoiceSuite } from '@/core/voice/suite';

describe('VoiceSuite Retell prefetch passthrough', () => {
  const cleanups: (() => Promise<void>)[] = [];
  afterEach(async () => {
    await Promise.all(cleanups.splice(0).map((cleanup) => cleanup()));
    vi.restoreAllMocks();
  });

  it('passes replay gap text to VoiceSpeaker.prefetch exactly once per gap', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'feiyu-retell-prefetch-'));
    const suite = new VoiceSuite({
      appSupportDir: dir,
      vaultBaseDir: join(dir, 'vault'),
      secretStorage: { getSecret: () => null, setSecret: () => undefined },
    });
    cleanups.push(async () => { suite.dispose(); await rm(dir, { recursive: true, force: true }); });
    const prefetch = vi.spyOn(suite.speaker, 'prefetch');
    const view = {
      lecture: { sessionId: 'session', createdAt: 'now', locale: 'zh', segments: [], retells: [] },
      segments: [{ id: 'seg', steps: [{ say: 'upcoming replay sentence', do: { type: 'write', id: 'x', text: 'x' } }] }],
    } as unknown as LectureView;
    const session = suite.createRetellSession({ lectureServiceTell: async () => undefined, initialView: view });
    const options = (session as unknown as { options: { prefetch?: (texts: readonly string[]) => void } }).options;
    expect(options.prefetch).toBeTypeOf('function');
    options.prefetch?.(['upcoming replay sentence']);
    expect(prefetch).toHaveBeenCalledWith(['upcoming replay sentence']);
    session.prefetchGap({ id: 'gap-1', heard: 'missed', what: 'x', note: 'n', shown: { at: 'seg:0', spots: [], words: 'x' } });
    session.prefetchGap({ id: 'gap-1', heard: 'missed', what: 'x', note: 'n', shown: { at: 'seg:0', spots: [], words: 'x' } });
    expect(prefetch).toHaveBeenCalledTimes(2);
    session.dispose();
  });
});

