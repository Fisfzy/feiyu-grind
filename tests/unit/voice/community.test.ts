import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { setRequestUrlHandler } from '@test/obsidian/mock';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { ReviewedVoice } from '@/core/model/voice-packs';
import { VoiceConfigStore, VoiceSecrets } from '@/core/voice';
import { COMMUNITY_LICENSE_NOTICE, TtsCommunity } from '@/core/voice/community';
import { PackError, type PackError as PackErrorType } from '@/core/voice/errors';
import { checkWeightsBytes, globalsOf, isSafeRepoPath, unpackVoiceBuffer } from '@/core/voice/voicePack';

import { b64ToBytes, EVIL_SCRIPT_ZIP_B64, EVIL_WEIGHTS_ZIP_B64, GOOD_VOICE_ZIP_B64, PICKLE_PROTO2_B64, PICKLE_PROTO4_B64, REF_WAV_B64, TORCH_CKPT_B64 } from './fixtures';

function ab(bytes: Uint8Array): ArrayBuffer {
  return bytes.slice().buffer as ArrayBuffer;
}

async function setupStore() {
  const dir = await mkdtemp(join(tmpdir(), 'obsidsh-cm-test-'));
  const vault = join(dir, 'vault');
  await mkdir(vault, { recursive: true });
  const secrets = new VoiceSecrets({ getSecret: () => null, setSecret: () => undefined });
  const store = new VoiceConfigStore(
    {
      ttsDir: join(dir, 'tts'),
      voicesDir: join(dir, 'tts', 'voices'),
      communityVoicesDir: join(dir, 'tts', 'community'),
      gptSovitsDir: join(dir, 'tts', 'gpt-sovits'),
    },
    secrets,
    vault,
  );
  await store.open();
  return { dir, vault, store, cleanup: () => rm(dir, { recursive: true, force: true }) };
}

const REVIEWED: ReviewedVoice = {
  name: '测试音色',
  by: 'tester',
  lang: 'zh',
  license: 'CC BY-NC 4.0',
  repo: 'reviewer/good-pack',
  revision: '0123456789abcdef0123456789abcdef01234567',
  path: 'packs/test-voice_zh.zip',
  size: b64ToBytes(GOOD_VOICE_ZIP_B64).byteLength,
  sha256: createHash('sha256').update(b64ToBytes(GOOD_VOICE_ZIP_B64)).digest('hex'),
  reviewed: '2026-12-01',
};

describe('voice pack static pickle and zip safety', () => {
  it('inspects real PyTorch-like zip and protocol-2/4 pickle globals without executing anything', () => {
    const globals = globalsOf(b64ToBytes(PICKLE_PROTO2_B64));
    expect(globals).toEqual(['collections OrderedDict']);
    expect(globalsOf(b64ToBytes(PICKLE_PROTO4_B64))).toEqual(['collections OrderedDict']);
    const checked = checkWeightsBytes(b64ToBytes(TORCH_CKPT_B64));
    expect(checked.globals).toContain('collections OrderedDict');
    expect(unpackVoiceBuffer(b64ToBytes(GOOD_VOICE_ZIP_B64))).toMatchObject({ refExt: 'wav', promptText: expect.stringContaining('你好世界') });
  });

  it('rejects extra scripts, malicious pickle globals, malformed archives and zip-slip paths', () => {
    expect(() => unpackVoiceBuffer(b64ToBytes(EVIL_SCRIPT_ZIP_B64))).toThrowError(/unsafe-weights/);
    expect(() => unpackVoiceBuffer(b64ToBytes(EVIL_WEIGHTS_ZIP_B64))).toThrowError(/unsafe-weights|posix system|os system/);
    let captured: unknown;
    try {
      unpackVoiceBuffer(b64ToBytes(EVIL_WEIGHTS_ZIP_B64));
    } catch (error) {
      captured = error;
    }
    expect(captured).toBeInstanceOf(PackError);
    expect((captured as PackError).code).toBe('unsafe-weights');
    expect((captured as Error).message).toMatch(/posix system|os system/);
    expect(isSafeRepoPath('../escape.zip')).toBe(false);
    expect(isSafeRepoPath('/abs.zip')).toBe(false);
    expect(isSafeRepoPath('a\\b.zip')).toBe(false);
    expect(isSafeRepoPath('packs/ok.zip')).toBe(true);
    expect(b64ToBytes(REF_WAV_B64).byteLength).toBeGreaterThan(44);
  });
});

describe('TtsCommunity reviewed-only import and atomic cleanup', () => {
  let cleanups: (() => Promise<void>)[] = [];
  afterEach(async () => {
    setRequestUrlHandler(null);
    vi.restoreAllMocks();
    await Promise.all(cleanups.map((fn) => fn()));
    cleanups = [];
  });

  it('rejects non-reviewed repository with zero network calls and no files', async () => {
    const ctx = await setupStore();
    cleanups.push(ctx.cleanup);
    const handler = vi.fn();
    setRequestUrlHandler(handler);
    const cm = new TtsCommunity(undefined, { collections: [], reviewed: [REVIEWED] });
    await expect(cm.import(ctx.store, 'attacker/repo', 'packs/test-voice_zh.zip')).rejects.toMatchObject({ code: 'not-reviewed' });
    await expect(cm.import(ctx.store, REVIEWED.repo, '../escape.zip')).rejects.toMatchObject({ code: 'not-reviewed' });
    expect(handler).not.toHaveBeenCalled();
    expect(ctx.store.config.gptsovits.voices).toEqual([]);
  });

  it('rejects script-bearing pack after download without leaving anything in formal dirs or voices', async () => {
    const ctx = await setupStore();
    cleanups.push(ctx.cleanup);
    const evilBytes = b64ToBytes(EVIL_SCRIPT_ZIP_B64);
    setRequestUrlHandler(async () => ({ status: 200, headers: {}, arrayBuffer: ab(evilBytes), text: '', json: {} }));
    const evilReviewed: ReviewedVoice = {
      ...REVIEWED,
      path: 'packs/evil.zip',
      size: evilBytes.byteLength,
      sha256: createHash('sha256').update(evilBytes).digest('hex'),
    };
    const cm = new TtsCommunity(undefined, { collections: [], reviewed: [evilReviewed] });
    const err = await cm.import(ctx.store, evilReviewed.repo, evilReviewed.path).catch((e: unknown) => e) as PackErrorType;
    expect(err.code).toBe('unsafe-weights');
    expect(cm.job().state).toBe('failed');
    expect(ctx.store.config.gptsovits.voices).toEqual([]);
    const leftover = await readdir(ctx.store.communityDir).catch(() => [] as string[]);
    expect(leftover).toEqual([]);
    expect(await readdir(ctx.store.voicesDir).catch(() => [] as string[])).toEqual([]);
    expect((await readdir(ctx.vault))).toEqual([]);
  });

  it('rejects sha256 mismatch and removes partial download artifacts', async () => {
    const ctx = await setupStore();
    cleanups.push(ctx.cleanup);
    const good = b64ToBytes(GOOD_VOICE_ZIP_B64);
    const wrong = good.slice();
    wrong[wrong.length - 1] = (wrong[wrong.length - 1]! ^ 0xff);
    setRequestUrlHandler(async () => ({ status: 200, headers: {}, arrayBuffer: ab(wrong), text: '', json: {} }));
    const cm = new TtsCommunity(undefined, { collections: [], reviewed: [REVIEWED] });
    await expect(cm.import(ctx.store, REVIEWED.repo, REVIEWED.path)).rejects.toMatchObject({ code: 'mismatch' });
    expect(await readdir(ctx.store.communityDir).catch(() => [] as string[])).toEqual([]);
    expect(ctx.store.config.gptsovits.voices).toEqual([]);
  });

  it('imports a verified pack with pinned revision URL, registers voice and supports tidy cleanup', async () => {
    const ctx = await setupStore();
    cleanups.push(ctx.cleanup);
    const good = b64ToBytes(GOOD_VOICE_ZIP_B64);
    const urls: string[] = [];
    setRequestUrlHandler(async (req) => {
      urls.push((req as { url: string }).url);
      return { status: 200, headers: { 'content-type': 'application/zip' }, arrayBuffer: ab(good), text: '', json: {} };
    });
    const cm = new TtsCommunity(undefined, { collections: [], reviewed: [REVIEWED] });
    expect(cm.licenseNotice().zh).toContain('禁止商用');
    expect(COMMUNITY_LICENSE_NOTICE.en).toMatch(/personal learning/i);
    const voice = await cm.import(ctx.store, REVIEWED.repo, REVIEWED.path);
    expect(urls).toHaveLength(1);
    expect(urls[0]).toContain(`Revision=${REVIEWED.revision}`);
    expect(urls[0]).toContain(encodeURIComponent(REVIEWED.path));
    expect(voice.source).toBe(`modelscope:${REVIEWED.repo}/${REVIEWED.path}`);
    expect(voice.gptWeights).toBeTruthy();
    expect(ctx.store.resolveRefAudio(voice.refAudio)).toBe(voice.refAudio);
    const dirs = await readdir(ctx.store.communityDir);
    expect(dirs).toHaveLength(1);
    expect(dirs[0]).toMatch(/^cm-[0-9a-f]{8}$/);
    expect(cm.job()).toMatchObject({ state: 'done', voiceId: voice.id });

    await TtsCommunity.tidy(ctx.store);
    expect(await readdir(ctx.store.communityDir)).toHaveLength(1);
    await ctx.store.deleteGptSovitsVoice(voice.id);
    await TtsCommunity.tidy(ctx.store);
    expect(await readdir(ctx.store.communityDir)).toEqual([]);
  });

  it('cancels an in-flight download cleanly and leaves no partial directory', async () => {
    const ctx = await setupStore();
    cleanups.push(ctx.cleanup);
    setRequestUrlHandler(() => new Promise(() => undefined));
    const cm = new TtsCommunity(undefined, { collections: [], reviewed: [REVIEWED] });
    const controller = new AbortController();
    const job = cm.import(ctx.store, REVIEWED.repo, REVIEWED.path, { signal: controller.signal });
    await vi.waitFor(() => expect(cm.job().step).toBe('downloading'));
    controller.abort();
    await expect(job).rejects.toMatchObject({ code: 'cancelled' });
    expect(cm.job().state).toBe('cancelled');
    expect(await readdir(ctx.store.communityDir).catch(() => [] as string[])).toEqual([]);
    expect(ctx.store.config.gptsovits.voices).toEqual([]);
  });

  it('browse rejects non-collection repos and only lists zip/tree entries for reviewed collection', async () => {
    const cm = new TtsCommunity(async () => ({
      status: 200,
      headers: {},
      arrayBuffer: new ArrayBuffer(0),
      text: JSON.stringify({ Data: { Files: [{ Name: '角色A', Path: '角色A', Type: 'tree' }, { Name: 'a.zip', Path: '角色A/a.zip', Type: 'blob', Size: 10 }, { Name: '.hidden', Path: '.hidden', Type: 'blob' }] } }),
      json: { Data: { Files: [{ Name: '角色A', Path: '角色A', Type: 'tree' }, { Name: 'a.zip', Path: '角色A/a.zip', Type: 'blob', Size: 10 }] } },
    }), { collections: [{ repo: 'aihobbyist/GPT-SoVITS_Model_Collection', revision: 'abc', label: 'L', by: 'B', license: 'CC BY-NC 4.0', home: '' }], reviewed: [] });
    await expect(cm.browse('other/repo')).rejects.toThrow();
    const list = await cm.browse('aihobbyist/GPT-SoVITS_Model_Collection');
    expect(list.map((x) => x.name)).toEqual(['角色A', 'a.zip']);
  });
});
