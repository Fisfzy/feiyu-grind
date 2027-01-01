import { createHash } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';

import { requestUrl } from 'obsidian';

import { GrindError } from '../../contracts/errors';
import type { VaultPaths } from '../../contracts/paths';
import type { BinaryAssetRepository } from '../../contracts/repositories';
import type { Picture } from '../model/lecture/types';
import { PAID_PER_LESSON, PICK } from '../model/lecture/types';
import { lowerHeaders } from '../web/request';
import { raceAbort } from '../web/timeout';
import type { FoundPicture } from './pictures-fit';
import { isStock, nameOf, pictureMimeOf, plain, sizeOf, unfit } from './pictures-fit';
import { glanceOf, ours, PictureError, Wiki } from './pictures-wiki';

export { fitOf, type FoundPicture, mentions as mentionsPicture, nameOf, pictureMimeOf } from './pictures-fit';
export { glanceOf, PictureError, type PictureTrouble } from './pictures-wiki';

export interface PictureLibrary {
  readonly on: boolean;
  search(query: string, see?: string, signal?: AbortSignal): Promise<readonly FoundPicture[]>;
  searchWeb?(query: string, lesson: string, signal?: AbortSignal): Promise<readonly FoundPicture[]>;
  left?(lesson: string): number;
  glance?(pick: string, signal?: AbortSignal): Promise<Uint8Array | undefined>;
  keep(picks: readonly string[], signal?: AbortSignal): Promise<Map<string, string>>;
  read(pick: string): Promise<Picture | undefined>;
}

export interface PictureHttpResponse {
  readonly status: number;
  readonly arrayBuffer: ArrayBuffer;
  readonly headers?: Readonly<Record<string, string>>;
}

export type PictureHttpGet = (url: string, headers: Readonly<Record<string, string>>) => Promise<PictureHttpResponse>;

const MAX_BYTES = 3 * 1024 * 1024;
const LOAD_MS = 12_000;
const KEEP_MS = 30 * 60_000;
const RESULTS = 6;
const HEADERS = { 'user-agent': 'obsidsh-grind/0.1 (picture search for lessons)', accept: '*/*' } as const;

export const defaultPictureHttpGet: PictureHttpGet = async (url, headers) => {
  const response = await requestUrl({ url, method: 'GET', headers: { ...headers }, throw: false });
  return { status: response.status, arrayBuffer: response.arrayBuffer, headers: response.headers };
};

function checkActive(signal?: AbortSignal): void {
  if (signal?.aborted) throw new GrindError('cancelled', 'Picture lookup cancelled');
}

/** Obsidian has no signal option. Stop waiting on cancellation, and never use a late response. */
export class PictureRequests {
  constructor(
    private readonly send: PictureHttpGet,
    private readonly wait: (ms: number) => Promise<unknown>,
  ) {}

  async get(url: string, timeout: number, outer?: AbortSignal) {
    checkActive(outer);
    if (!ours(url)) throw new PictureError('unreachable');
    const deadline = AbortSignal.timeout(timeout);
    const signal = outer ? AbortSignal.any([outer, deadline]) : deadline;
    const response = await raceAbort(this.send(url, HEADERS), signal);
    const headers = lowerHeaders(response.headers);
    if (response.arrayBuffer.byteLength > MAX_BYTES || Number(headers['content-length']) > MAX_BYTES) {
      throw new PictureError('unreachable');
    }
    return { ...response, headers };
  }

  async pause(ms: number, signal?: AbortSignal): Promise<void> {
    checkActive(signal);
    if (signal) await raceAbort(this.wait(ms), signal);
    else await this.wait(ms);
  }
}

export function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

export function base64ToBytes(value: string): Uint8Array {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

export interface PictureStorage {
  readMeta(pick: string): Promise<{ meta: Omit<Picture, 'src'>; ext: string } | undefined>;
  writePicture(pick: string, meta: Omit<Picture, 'src'>, ext: string, bytes: Uint8Array): Promise<void>;
  readBytes(pick: string, ext: string): Promise<Uint8Array | undefined>;
}

export class BinaryPictureStorage implements PictureStorage {
  constructor(
    private readonly binaries: BinaryAssetRepository,
    private readonly paths: Pick<VaultPaths, 'pictureFile' | 'pictureMetaFile'>,
  ) {}

  async readMeta(pick: string): Promise<{ meta: Omit<Picture, 'src'>; ext: string } | undefined> {
    if (!PICK.test(pick)) return undefined;
    const raw = await this.binaries.read(this.paths.pictureMetaFile(pick));
    if (!raw) return undefined;
    try {
      const parsed: unknown = JSON.parse(new TextDecoder().decode(raw));
      if (!parsed || typeof parsed !== 'object') return undefined;
      const rec = parsed as Record<string, unknown>;
      if (
        typeof rec.title !== 'string' ||
        typeof rec.by !== 'string' ||
        typeof rec.license !== 'string' ||
        typeof rec.page !== 'string' ||
        typeof rec.ext !== 'string'
      ) {
        return undefined;
      }
      return {
        meta: {
          title: rec.title,
          by: rec.by,
          license: rec.license,
          page: rec.page,
          ...(typeof rec.site === 'string' ? { site: rec.site } : {}),
        },
        ext: rec.ext,
      };
    } catch {
      return undefined;
    }
  }

  async writePicture(pick: string, meta: Omit<Picture, 'src'>, ext: string, bytes: Uint8Array): Promise<void> {
    if (!PICK.test(pick)) throw new PictureError('unreachable');
    await this.binaries.write(this.paths.pictureFile(pick, ext), bytes);
    const body = new TextEncoder().encode(JSON.stringify({ ...meta, ext }));
    await this.binaries.write(this.paths.pictureMetaFile(pick), body);
  }

  async readBytes(pick: string, ext: string): Promise<Uint8Array | undefined> {
    if (!PICK.test(pick) || !/^[a-z0-9]{2,4}$/.test(ext)) return undefined;
    const found = await this.binaries.read(this.paths.pictureFile(pick, ext));
    return found ? new Uint8Array(found) : undefined;
  }
}

// Only an explicitly opted-in host can provide a billable source. The host
// resolves public URLs and supplies bounded bytes through its requestUrl adapter.
export interface PictureWebSource {
  images(
    query: string,
    signal: AbortSignal,
  ): Promise<
    readonly {
      readonly page: string;
      readonly site: string;
      readonly title: string;
      readonly about: string;
      readonly urls: readonly string[];
    }[]
  >;
  bytes(url: string, maxBytes: number, signal: AbortSignal): Promise<Uint8Array>;
  readonly spent: Map<string, number>;
  saveSpent?(): Promise<void>;
}

export interface PictureLibraryOptions {
  readonly web?: PictureWebSource;
  readonly storage?: PictureStorage;
  readonly httpGet?: PictureHttpGet;
  readonly now?: () => number;
  readonly wait?: (ms: number) => Promise<unknown>;
}

function remember<T>(map: Map<string, T>, key: string, value: T, max: number): void {
  map.delete(key);
  map.set(key, value);
  if (map.size > max) map.delete(map.keys().next().value!);
}

export class WikimediaPictureLibrary implements PictureLibrary {
  private readonly found = new Map<string, FoundPicture>();
  private readonly cache = new Map<string, Picture>();
  private readonly previews = new Map<string, Uint8Array>();
  private readonly asked = new Map<string, { at: number; results: FoundPicture[] }>();
  private readonly lanes: Promise<unknown>[] = [Promise.resolve(), Promise.resolve()];
  private turnIndex = 0;
  private pending: Promise<unknown> = Promise.resolve();
  private readonly now: () => number;
  private readonly wiki: Wiki;
  private readonly requests: PictureRequests;
  #on = true;

  constructor(private readonly options: PictureLibraryOptions = {}) {
    this.now = options.now ?? Date.now;
    this.requests = new PictureRequests(options.httpGet ?? defaultPictureHttpGet, options.wait ?? ((ms) => delay(ms)));
    this.wiki = new Wiki(this.requests, this.now);
  }

  get on(): boolean {
    return this.#on;
  }

  turn(on: boolean): void {
    this.#on = on;
  }

  search(query: string, see = '', signal?: AbortSignal): Promise<FoundPicture[]> {
    // Two lessons may want different features of the same topic.
    const key = JSON.stringify(['wiki', nameOf(query).toLowerCase(), see.trim().toLowerCase()]);
    return this.once(key, () => this.wiki.search(query, see, signal), signal);
  }

  left(lesson: string): number {
    const web = this.options.web;
    return this.on && web ? Math.max(0, PAID_PER_LESSON - (web.spent.get(lesson) ?? 0)) : 0;
  }

  async searchWeb(query: string, lesson: string, signal?: AbortSignal): Promise<FoundPicture[]> {
    const web = this.options.web;
    if (!this.on || !web) throw new PictureError('off');
    return this.once(
      JSON.stringify(['web', query.toLowerCase()]),
      async () => {
        if (!this.left(lesson)) throw new PictureError('spent');
        const deadline = AbortSignal.timeout(30_000);
        const active = signal ? AbortSignal.any([signal, deadline]) : deadline;
        const hits = await raceAbort(web.images(query, active), active);
        if (hits.length) {
          web.spent.set(lesson, (web.spent.get(lesson) ?? 0) + 1);
          await web.saveSpent?.();
        }
        const results: FoundPicture[] = [];
        for (const hit of hits
          .filter(({ page, title, about }) => /^https?:\/\//i.test(page) && !isStock(page) && !unfit(`${title} ${about}`))
          .slice(0, 10)) {
          for (const url of hit.urls) {
            if (!/^https:\/\//i.test(url) || isStock(url)) continue;
            active.throwIfAborted();
            const bytes = await raceAbort(web.bytes(url, MAX_BYTES, active), active).catch(() => undefined);
            if (!bytes || bytes.length > MAX_BYTES) continue;
            const size = sizeOf(bytes);
            if (!size) continue;
            const { width, height } = size;
            if (width < 320 || height < 180 || width > 9999 || height > 9999 || height > width * 3 || width > height * 5) continue;
            const pick = `p${createHash('sha256').update(bytes).digest('hex').slice(0, 10)}-${width}x${height}`;
            if (results.some((one) => one.pick === pick)) break;
            remember(this.previews, pick, bytes, RESULTS * 4);
            const site = plain(hit.site, 40) || new URL(hit.page).hostname;
            results.push({
              pick,
              url,
              title: plain(hit.title, 100) || site,
              about: plain(hit.about, 420),
              by: '',
              license: '',
              page: hit.page,
              site,
            });
            break;
          }
          if (results.length >= RESULTS) break;
        }
        return results;
      },
      signal,
    );
  }

  // Serialize searches so concurrent calls share the request budget and cached results.
  private async once(key: string, search: () => Promise<FoundPicture[]>, signal?: AbortSignal): Promise<FoundPicture[]> {
    checkActive(signal);
    const job = this.pending.then(async () => {
      checkActive(signal);
      if (!this.on) throw new PictureError('off');
      for (const [name, value] of this.asked) {
        if (this.now() - value.at > KEEP_MS || value.results.some(({ site, pick }) => site && !this.previews.has(pick)))
          this.asked.delete(name);
      }
      const cached = this.asked.get(key);
      if (cached) return cached.results;
      const results = (await search()).slice(0, RESULTS);
      checkActive(signal);
      for (const item of results) this.found.set(item.pick, item);
      remember(this.asked, key, { at: this.now(), results }, 64);
      return results;
    });
    this.pending = job.catch(() => undefined);
    try {
      return await (signal ? raceAbort(job, signal) : job);
    } catch (error) {
      checkActive(signal);
      if (error instanceof PictureError) throw error;
      if (
        error instanceof Error &&
        'code' in error &&
        (error.code === 'no-key' || error.code === 'no-balance' || error.code === 'busy')
      )
        throw new PictureError(error.code);
      throw new PictureError('unreachable');
    }
  }

  private load(url: string, signal?: AbortSignal): Promise<Uint8Array> {
    const index = this.turnIndex++ % this.lanes.length;
    const job = this.lanes[index]!.then(async () => {
      if (!ours(url) || !this.on) throw new PictureError('off');
      for (let attempt = 0; ; attempt++) {
        const response = await this.requests.get(url, LOAD_MS, signal);
        const seconds = Number(response.headers['retry-after']) || 1;
        if ((response.status === 429 || response.status === 503) && attempt < 3 && seconds > 0 && seconds <= 5) {
          await this.requests.pause(seconds * 1000, signal);
          continue;
        }
        const bytes = new Uint8Array(response.arrayBuffer);
        if (response.status !== 200 || !pictureMimeOf(bytes)) throw new PictureError('unreachable');
        return bytes;
      }
    });
    this.lanes[index] = job.catch(() => undefined);
    return signal ? raceAbort(job, signal) : job;
  }

  async glance(pick: string, signal?: AbortSignal): Promise<Uint8Array | undefined> {
    checkActive(signal);
    const item = this.found.get(pick);
    if (!item || !this.on) return undefined;
    const cached = this.previews.get(pick);
    if (cached || item.site) return cached;
    try {
      const bytes = await this.load(glanceOf(item.url), signal);
      remember(this.previews, pick, bytes, RESULTS * 4);
      return bytes;
    } catch {
      checkActive(signal);
      return undefined;
    }
  }

  private async download({ pick, url, site }: FoundPicture, signal?: AbortSignal): Promise<Uint8Array> {
    const preview = this.previews.get(pick);
    if (site) {
      if (!preview) throw new PictureError('unreachable');
      return preview;
    }
    try {
      return await this.load(url, signal);
    } catch (error) {
      checkActive(signal);
      if (preview) return preview;
      const smaller = glanceOf(url);
      if (smaller === url) throw error;
      return this.load(smaller, signal);
    }
  }

  async keep(picks: readonly string[], signal?: AbortSignal): Promise<Map<string, string>> {
    checkActive(signal);
    const missing = new Map<string, string>();
    await Promise.all(
      [...new Set(picks)].map(async (pick) => {
        if (await this.read(pick)) return;
        const item = this.found.get(pick);
        if (!item) {
          missing.set(pick, `picture "${pick}" is unknown; use a pick from the latest whiteboard_pictures result, or draw instead`);
          return;
        }
        try {
          const bytes = await this.download(item, signal);
          checkActive(signal);
          const type = pictureMimeOf(bytes);
          if (!type || bytes.length > MAX_BYTES) throw new Error('not a picture');
          const meta = {
            title: item.title,
            by: item.by,
            license: item.license,
            page: item.page,
            ...(item.site ? { site: item.site } : {}),
          };
          if (this.options.storage) await this.options.storage.writePicture(pick, meta, type.ext, bytes);
          this.cache.set(pick, { ...meta, src: `data:${type.mime};base64,${bytesToBase64(bytes)}` });
        } catch {
          checkActive(signal);
          missing.set(pick, `picture "${pick}" could not be downloaded; pick another one or draw instead`);
        }
      }),
    );
    return missing;
  }

  async read(pick: string): Promise<Picture | undefined> {
    if (!PICK.test(pick)) return undefined;
    const cached = this.cache.get(pick);
    if (cached) return cached;
    if (!this.options.storage) return undefined;
    const stored = await this.options.storage.readMeta(pick);
    if (!stored) return undefined;
    const bytes = await this.options.storage.readBytes(pick, stored.ext);
    if (!bytes || bytes.length > MAX_BYTES) return undefined;
    const type = pictureMimeOf(bytes);
    if (!type) return undefined;
    const picture: Picture = { ...stored.meta, src: `data:${type.mime};base64,${bytesToBase64(bytes)}` };
    this.cache.set(pick, picture);
    return picture;
  }
}
