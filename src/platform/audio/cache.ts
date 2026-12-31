import { mkdir, readdir, readFile, rename, rm, stat, writeFile } from 'node:fs/promises';
import { isAbsolute, join } from 'node:path';

import { assertOutsideVault } from '../../contracts/paths';
import type { AudioCacheLike, AudioClip } from '../../core/voice/cache';

const SAFE_KEY = /^[0-9a-f]{40}\.(wav|mp3|ogg|aac|flac)$/;

export interface FileAudioCacheOptions {
  readonly dir: string;
  readonly vaultBaseDir?: string | undefined;
  readonly maxBytes?: number | undefined;
}

/**
 * Opt-in disk cache for synthesized TTS clips, outside the Vault.
 * Recordings never go here; only synthesized speech returned by `Speech` when the user enables disk caching.
 */
export class FileAudioCache implements AudioCacheLike {
  private readonly dir: string;
  private readonly maxBytes: number;

  constructor(options: FileAudioCacheOptions) {
    if (!isAbsolute(options.dir)) throw new Error('Audio cache dir must be absolute');
    if (options.vaultBaseDir) assertOutsideVault(options.dir, options.vaultBaseDir);
    this.dir = options.dir;
    this.maxBytes = options.maxBytes ?? 200 * 1024 * 1024;
  }

  get directory(): string {
    return this.dir;
  }

  async get(key: string): Promise<AudioClip | undefined> {
    if (!SAFE_KEY.test(key)) return undefined;
    const file = join(this.dir, key);
    try {
      const audio = new Uint8Array(await readFile(file));
      if (audio.byteLength === 0) return undefined;
      return { audio, contentType: mimeForKey(key) };
    } catch {
      return undefined;
    }
  }

  async put(key: string, clip: AudioClip): Promise<void> {
    if (!SAFE_KEY.test(key) || clip.audio.byteLength === 0 || clip.audio.byteLength > this.maxBytes) return;
    await mkdir(this.dir, { recursive: true, mode: 0o700 });
    const file = join(this.dir, key);
    const part = `${file}.part`;
    try {
      await writeFile(part, clip.audio, { mode: 0o600 });
      await rename(part, file);
      await this.evict();
    } catch {
      await rm(part, { force: true }).catch(() => undefined);
    }
  }

  async sizeBytes(): Promise<number> {
    return (await this.#files()).reduce((sum, item) => sum + item.size, 0);
  }

  async clear(): Promise<void> {
    for (const name of await readdir(this.dir).catch(() => [] as string[])) {
      if (SAFE_KEY.test(name) || name.endsWith('.part')) {
        await rm(join(this.dir, name), { force: true }).catch(() => undefined);
      }
    }
  }

  async dispose(): Promise<void> {
    // Keep cached files on unload by default; user can clear explicitly or remove them.
  }

  private async evict(): Promise<void> {
    const files = await this.#files();
    let total = files.reduce((sum, item) => sum + item.size, 0);
    for (const item of files.sort((a, b) => a.mtimeMs - b.mtimeMs)) {
      if (total <= this.maxBytes) break;
      await rm(item.path, { force: true }).catch(() => undefined);
      total -= item.size;
    }
  }

  async #files(): Promise<{ path: string; size: number; mtimeMs: number }[]> {
    const names = (await readdir(this.dir).catch(() => [] as string[])).filter((name) => SAFE_KEY.test(name));
    const out: { path: string; size: number; mtimeMs: number }[] = [];
    for (const name of names) {
      const path = join(this.dir, name);
      try {
        const s = await stat(path);
        out.push({ path, size: s.size, mtimeMs: s.mtimeMs });
      } catch {
        // removed concurrently
      }
    }
    return out;
  }
}

function mimeForKey(key: string): string {
  const ext = key.split('.')[1] ?? 'wav';
  return fallbackMime(ext);
}

function fallbackMime(ext: string): string {
  switch (ext) {
    case 'wav': return 'audio/wav';
    case 'mp3': return 'audio/mpeg';
    case 'ogg': return 'audio/ogg';
    case 'aac': return 'audio/aac';
    default: return 'audio/flac';
  }
}
