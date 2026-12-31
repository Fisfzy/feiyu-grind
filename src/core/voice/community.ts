import { createHash } from 'node:crypto';
import { mkdir, readdir, rename, rm, writeFile } from 'node:fs/promises';
import { basename, extname, join } from 'node:path';

import type { CommunityEntry, CommunityJobView, GptSovitsLang, GptSovitsVersion,GptSovitsVoice } from '../model/tts-types';
import { GPTSOVITS_VERSIONS } from '../model/tts-types';
import type { ReviewedVoice, VoiceCollection } from '../model/voice-packs';
import { REVIEWED_VOICES, VOICE_COLLECTIONS, VOICE_FORM_URL } from '../model/voice-packs';
import type { VoiceConfigStore } from './configStore';
import { PackError } from './errors';
import { requestUrlTransport, type VoiceTransport } from './transport';
import { isSafeRepoPath, MAX_ARCHIVE_BYTES, unpackVoiceBuffer } from './voicePack';

const MS_API = 'https://www.modelscope.cn/api/v1/models';
const BROWSE_TIMEOUT_MS = 12_000;
const DOWNLOAD_TIMEOUT_MS = 120_000;

export const COMMUNITY_LICENSE_NOTICE = {
  zh: '仅限个人学习使用，禁止商用与再分发。音色版权归原角色与作者所有，请保留署名与授权说明。',
  en: 'For personal learning only: no commercial use and no redistribution. Rights belong to the original characters and authors.',
} as const;
export { VOICE_FORM_URL };

export interface CommunityLists {
  readonly collections: readonly VoiceCollection[];
  readonly reviewed: readonly ReviewedVoice[];
}

interface MsFile {
  readonly Name?: string;
  readonly Path?: string;
  readonly Type?: string;
  readonly Size?: number;
  readonly Sha256?: string;
}

interface PackSpec {
  readonly repo: string;
  readonly revision: string;
  readonly path: string;
  readonly size: number;
  readonly sha256: string;
  readonly name: string;
  readonly lang: GptSovitsLang;
}

export function inferLangFromPath(path: string): GptSovitsLang {
  const lower = path.toLowerCase();
  if (/中文|_zh\b|\/zh\b|cn/.test(lower)) return 'zh';
  if (/日语|日文|_ja\b|_jp\b|\/ja\b|\/jp\b/.test(lower)) return 'ja';
  if (/英语|英文|_en\b|\/en\b/.test(lower)) return 'en';
  if (/韩语|韩文|_ko\b|_kr\b|\/ko\b/.test(lower)) return 'ko';
  if (/粤语|_yue\b|\/yue\b/.test(lower)) return 'yue';
  return 'zh';
}

export function isModelScopeRepoUrlAllowed(repo: string): boolean {
  return /^[A-Za-z0-9][A-Za-z0-9_.-]*\/[A-Za-z0-9][A-Za-z0-9_.-]*$/.test(repo);
}

export class TtsCommunity {
  #job: CommunityJobView = { state: 'idle', step: '', progress: 0 };
  #controller: AbortController | null = null;
  #disposed = false;

  constructor(
    private readonly transport: VoiceTransport = requestUrlTransport,
    private readonly lists: CommunityLists = { collections: VOICE_COLLECTIONS, reviewed: REVIEWED_VOICES },
  ) {}

  job(): CommunityJobView {
    return { ...this.#job };
  }

  get formUrl(): string {
    return VOICE_FORM_URL;
  }

  licenseNotice(): typeof COMMUNITY_LICENSE_NOTICE {
    return COMMUNITY_LICENSE_NOTICE;
  }

  listsView(): CommunityLists {
    return { collections: this.lists.collections, reviewed: this.lists.reviewed };
  }

  async #list(repo: string, root: string, signal?: AbortSignal): Promise<MsFile[]> {
    const from = this.lists.collections.find((one) => one.repo === repo);
    if (!from || !isModelScopeRepoUrlAllowed(repo) || !isSafeRepoPath(root) && root !== '') {
      throw new PackError('not-reviewed', 'repository or path is not in reviewed list');
    }
    const query = new URLSearchParams({ Revision: from.revision, Recursive: 'false', ...(root ? { Root: root } : {}) });
    const reply = await this.transport({
      url: `${MS_API}/${from.repo}/repo/files?${query.toString()}`,
      method: 'GET',
      timeoutMs: BROWSE_TIMEOUT_MS,
      headers: { accept: 'application/json' },
      ...(signal ? { signal } : {}),
    });
    if (reply.status < 200 || reply.status >= 300) throw new PackError('download-failed', `modelscope HTTP ${reply.status}`);
    const data = (reply.json ?? JSON.parse(reply.text)) as { Data?: { Files?: MsFile[] } };
    return data.Data?.Files ?? [];
  }

  async browse(repo: string, root = '', signal?: AbortSignal): Promise<CommunityEntry[]> {
    const cleanRepo = repo.trim();
    const cleanRoot = root.trim().replace(/^\/+|\/+$/g, '');
    if (!isModelScopeRepoUrlAllowed(cleanRepo)) throw new PackError('not-reviewed');
    const files = await this.#list(cleanRepo, cleanRoot, signal);
    return files
      .filter((f) => typeof f.Name === 'string' && typeof f.Path === 'string' && !f.Name.startsWith('.') && (f.Type === 'tree' || /\.zip$/i.test(f.Name)))
      .map((f): CommunityEntry => ({ name: f.Name!, path: f.Path!, type: f.Type === 'tree' ? 'tree' : 'blob', size: Number(f.Size ?? 0) }))
      .sort((a, b) => Number(b.type === 'tree') - Number(a.type === 'tree') || a.name.localeCompare(b.name, 'zh-CN'));
  }

  async #find(repo: string, path: string, signal?: AbortSignal): Promise<PackSpec> {
    if (!isModelScopeRepoUrlAllowed(repo) || !isSafeRepoPath(path) || !/\.zip$/i.test(path)) {
      throw new PackError('not-reviewed', 'untrusted path');
    }
    const known = this.lists.reviewed.find((one) => one.repo === repo && one.path === path);
    if (known) {
      return { repo, revision: known.revision, path, size: known.size, sha256: known.sha256, name: known.name, lang: known.lang };
    }
    const collection = this.lists.collections.find((one) => one.repo === repo);
    if (!collection) throw new PackError('not-reviewed', 'repository is not reviewed');
    const parent = path.split('/').slice(0, -1).join('/');
    const found = (await this.#list(repo, parent, signal)).find((one) => one.Path === path);
    if (!found?.Size || !/^[0-9a-f]{64}$/i.test(found.Sha256 ?? '')) throw new PackError('not-reviewed', 'missing pinned sha256');
    return {
      repo,
      revision: collection.revision,
      path,
      size: found.Size,
      sha256: found.Sha256!.toLowerCase(),
      name: basename(path, extname(path)).replace(/_(ZH|JA|EN|KO)$/i, ''),
      lang: inferLangFromPath(path),
    };
  }

  async import(
    store: VoiceConfigStore,
    repo: string,
    path: string,
    options: { readonly signal?: AbortSignal | undefined; readonly onProgress?: ((job: CommunityJobView) => void) | undefined } = {},
  ): Promise<GptSovitsVoice> {
    if (this.#disposed) throw new PackError('cancelled');
    if (this.#job.state === 'running') throw new PackError('download-failed', 'another import is running');
    const controller = new AbortController();
    const outer = options.signal;
    const onOuterAbort = (): void => controller.abort();
    outer?.addEventListener('abort', onOuterAbort, { once: true });
    if (outer?.aborted) controller.abort();
    this.#controller = controller;
    const setJob = (next: CommunityJobView): void => {
      this.#job = next;
      options.onProgress?.(this.job());
    };

    let stagingDir: string | undefined;
    let finalDir: string | undefined;
    setJob({ state: 'running', repo, item: path, step: 'verifying', progress: 1 });
    try {
      const pack = await this.#find(repo, path, controller.signal);
      if (pack.size <= 0 || pack.size > MAX_ARCHIVE_BYTES) throw new PackError('pack-too-big', 'pack is too big');
      setJob({ state: 'running', repo, item: pack.name, step: 'downloading', progress: 5 });
      const url = `${MS_API}/${pack.repo}/repo?Revision=${pack.revision}&FilePath=${encodeURIComponent(pack.path)}`;
      const reply = await this.transport({
        url,
        method: 'GET',
        timeoutMs: DOWNLOAD_TIMEOUT_MS,
        headers: { 'user-agent': 'obsidsh-grind' },
        signal: controller.signal,
      });
      if (controller.signal.aborted) throw new PackError('cancelled');
      if (reply.status < 200 || reply.status >= 300) throw new PackError('download-failed', `HTTP ${reply.status}`);
      const zipBytes = new Uint8Array(reply.arrayBuffer);
      setJob({ state: 'running', repo, item: pack.name, step: 'hashing', progress: 60 });
      if (zipBytes.byteLength !== pack.size) throw new PackError('mismatch', 'downloaded size differs from reviewed size');
      const sha = createHash('sha256').update(zipBytes).digest('hex');
      if (sha !== pack.sha256.toLowerCase()) throw new PackError('mismatch', 'sha256 mismatch');

      setJob({ state: 'running', repo, item: pack.name, step: 'checking', progress: 75 });
      const unpacked = unpackVoiceBuffer(zipBytes);
      if (controller.signal.aborted) throw new PackError('cancelled');

      setJob({ state: 'running', repo, item: pack.name, step: 'writing', progress: 90 });
      const id = `cm-${createHash('sha256').update(`${repo}:${path}:${Date.now()}`).digest('hex').slice(0, 8)}`;
      await mkdir(store.communityDir, { recursive: true, mode: 0o700 });
      stagingDir = join(store.communityDir, `${id}.tmp`);
      finalDir = join(store.communityDir, id);
      await mkdir(stagingDir, { mode: 0o700 });
      const refFile = `reference.${unpacked.refExt}`;
      await writeFile(join(stagingDir, refFile), unpacked.refBytes, { mode: 0o600 });
      if (unpacked.gptWeights) await writeFile(join(stagingDir, 'gpt.ckpt'), unpacked.gptWeights, { mode: 0o600 });
      if (unpacked.sovitsWeights) await writeFile(join(stagingDir, 'sovits.pth'), unpacked.sovitsWeights, { mode: 0o600 });
      await rename(stagingDir, finalDir);
      stagingDir = undefined;

      const modelVersion = GPTSOVITS_VERSIONS.find((one): one is GptSovitsVersion => one === unpacked.version);
      const voice = await store.upsertGptSovitsVoice({
        name: pack.name.slice(0, 80),
        refAudio: join(finalDir, refFile),
        refFileName: unpacked.refName,
        promptText: unpacked.promptText,
        promptLang: pack.lang,
        textLang: 'auto',
        ...(unpacked.gptWeights ? { gptWeights: join(finalDir, 'gpt.ckpt') } : {}),
        ...(unpacked.sovitsWeights ? { sovitsWeights: join(finalDir, 'sovits.pth') } : {}),
        ...(modelVersion ? { modelVersion } : {}),
        source: `modelscope:${repo}/${path}`.slice(0, 240),
      });
      setJob({ state: 'done', repo, item: pack.name, step: 'done', progress: 100, voiceId: voice.id });
      return voice;
    } catch (error) {
      if (stagingDir) await rm(stagingDir, { recursive: true, force: true }).catch(() => undefined);
      if (finalDir && this.#job.state !== 'done') await rm(finalDir, { recursive: true, force: true }).catch(() => undefined);
      const cancelled = controller.signal.aborted || (error instanceof PackError && error.code === 'cancelled');
      const code = cancelled ? 'cancelled' : error instanceof PackError ? error.code : 'download-failed';
      setJob({ state: cancelled ? 'cancelled' : 'failed', ...(repo ? { repo } : {}), code, error: code, step: code, progress: 0 });
      throw error instanceof PackError ? error : new PackError(cancelled ? 'cancelled' : 'download-failed');
    } finally {
      outer?.removeEventListener('abort', onOuterAbort);
      this.#controller = null;
    }
  }

  startImport(store: VoiceConfigStore, repo: string, path: string): CommunityJobView {
    if (this.#job.state === 'running') return this.job();
    void this.import(store, repo, path).catch(() => undefined);
    return this.job();
  }

  cancel(): void {
    this.#controller?.abort();
  }

  dispose(): void {
    this.#disposed = true;
    this.cancel();
  }

  static async tidy(store: VoiceConfigStore): Promise<void> {
    const used = store.config.gptsovits.voices.map(({ refAudio }) => refAudio);
    for (const name of await readdir(store.communityDir).catch(() => [] as string[])) {
      if (!/^cm-[0-9a-f]{8}$/.test(name)) continue;
      const dir = join(store.communityDir, name);
      if (!used.some((file) => file.startsWith(`${dir}/`))) await rm(dir, { recursive: true, force: true }).catch(() => undefined);
    }
  }
}
