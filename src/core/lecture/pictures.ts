import { requestUrl } from 'obsidian';

import type { VaultPaths } from '../../contracts/paths';
import type { BinaryAssetRepository } from '../../contracts/repositories';
import type { Picture } from '../model/lecture/types';
import { PICK } from '../model/lecture/types';

export interface FoundPicture extends Omit<Picture, 'src'> {
  readonly pick: string;
  readonly about: string;
  readonly url: string;
}

export type PictureTrouble = 'unreachable' | 'off';

export class PictureError extends Error {
  constructor(readonly code: PictureTrouble) {
    super(code);
    this.name = 'PictureError';
  }
}

export interface PictureLibrary {
  readonly on: boolean;
  search(query: string): Promise<readonly FoundPicture[]>;
  keep(picks: readonly string[]): Promise<Map<string, string>>;
  read(pick: string): Promise<Picture | undefined>;
}

export interface PictureHttpResponse {
  readonly status: number;
  readonly arrayBuffer: ArrayBuffer;
  readonly headers?: Readonly<Record<string, string>>;
}

export type PictureHttpGet = (url: string, headers: Readonly<Record<string, string>>) => Promise<PictureHttpResponse>;

const WIKIPEDIA = 'https://en.wikipedia.org/w/api.php';
const COMMONS = 'https://commons.wikimedia.org/w/api.php';
const WIDTH = 960;
const MAX_BYTES = 3 * 1024 * 1024;
const REST_MS = 2 * 60_000;
const BACKOFF_MS = 3000;
const ENOUGH = 3;
const RESULTS = 6;
const FREE = /^(public domain|pd\b|cc0|cc[ -]by(-sa)?[ -]\d)/i;
const UNFIT = /\b(nud(e|es|ity)|naked|topless|erotic\w*|porn\w*|sex(ual)? (act|position)s?|genital\w*|penis|vulva|corpses?|cadavers?|beheadings?)\b/i;
const ABOUT_PICTURES = /\b(high[ -](resolution|quality|res)|close[ -]?ups?|real|actual|realistic|macro|magnified|enlarged|detailed|photo(s|graphs?|graphy|graphic)?|pictures?|pics?|images?|micrographs?|photomicrographs?|illustrations?|diagrams?|of|the|an?)\b/g;
const HEADERS = { 'user-agent': 'obsidsh-grind/0.1 (picture search for lessons)', accept: '*/*' } as const;
const INFO = {
  prop: 'imageinfo',
  iiprop: 'url|extmetadata',
  iiurlwidth: String(WIDTH),
  iiextmetadatafilter: 'LicenseShortName|Artist|ImageDescription',
} as const;

interface CommonsPage {
  readonly title: string;
  readonly index?: number;
  readonly pageimage?: string;
  readonly description?: string;
  readonly imageinfo?: readonly {
    readonly thumburl?: string;
    readonly thumbwidth?: number;
    readonly thumbheight?: number;
    readonly descriptionurl?: string;
    readonly extmetadata?: Record<string, { readonly value?: unknown }>;
  }[];
}

export const defaultPictureHttpGet: PictureHttpGet = async (url, headers) => {
  const response = await requestUrl({ url, method: 'GET', headers: { ...headers }, throw: false });
  return { status: response.status, arrayBuffer: response.arrayBuffer, headers: response.headers };
};

export function nameOf(query: string): string {
  return query.replace(ABOUT_PICTURES, ' ').replace(/[^\p{L}\p{N}'-]+/gu, ' ').trim() || query;
}

export function mentionsPicture(text: string, name: string): boolean {
  const within = text.toLowerCase();
  return name.toLowerCase().split(' ').some((word) => word.length > 2 && within.includes(word.slice(0, Math.max(3, word.length - 2))));
}

export function pictureMimeOf(bytes: Uint8Array): { readonly mime: string; readonly ext: string } | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return { mime: 'image/jpeg', ext: 'jpg' };
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47 &&
    bytes[4] === 0x0d && bytes[5] === 0x0a && bytes[6] === 0x1a && bytes[7] === 0x0a
  ) return { mime: 'image/png', ext: 'png' };
  const head = ascii(bytes, 0, 6);
  if (head === 'GIF87a' || head === 'GIF89a') return { mime: 'image/gif', ext: 'gif' };
  if (ascii(bytes, 0, 4) === 'RIFF' && ascii(bytes, 8, 4) === 'WEBP') return { mime: 'image/webp', ext: 'webp' };
  return null;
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
      if (typeof rec.title !== 'string' || typeof rec.by !== 'string' || typeof rec.license !== 'string' || typeof rec.page !== 'string' || typeof rec.ext !== 'string') {
        return undefined;
      }
      return { meta: { title: rec.title, by: rec.by, license: rec.license, page: rec.page }, ext: rec.ext };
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

export interface PictureLibraryOptions {
  readonly storage?: PictureStorage;
  readonly httpGet?: PictureHttpGet;
  readonly now?: () => number;
  readonly wait?: (ms: number) => Promise<unknown>;
}

export class WikimediaPictureLibrary implements PictureLibrary {
  private readonly found = new Map<string, FoundPicture>();
  private readonly cache = new Map<string, Picture>();
  private readonly storage: PictureStorage | undefined;
  private readonly httpGet: PictureHttpGet;
  private readonly now: () => number;
  private readonly wait: (ms: number) => Promise<unknown>;
  private restUntil = 0;
  #on = true;

  constructor(options: PictureLibraryOptions = {}) {
    this.storage = options.storage;
    this.httpGet = options.httpGet ?? defaultPictureHttpGet;
    this.now = options.now ?? Date.now;
    this.wait = options.wait ?? ((ms) => new Promise((resolve) => window.setTimeout(resolve, ms)));
  }

  get on(): boolean {
    return this.#on;
  }

  turn(on: boolean): void {
    this.#on = on;
  }

  async search(asked: string): Promise<FoundPicture[]> {
    if (!this.#on) throw new PictureError('off');
    if (this.now() < this.restUntil) throw new PictureError('unreachable');
    const query = nameOf(asked);
    const articles = await this.ask(WIKIPEDIA, {
      generator: 'search', gsrsearch: query, gsrlimit: '5', prop: 'pageimages|description', piprop: 'name', pilicense: 'free',
    });
    const leads = (articles ?? []).filter(({ pageimage }) => pageimage);
    const close = leads.filter(({ title, description = '', pageimage = '' }) => mentionsPicture(`${title} ${description} ${pageimage}`, query));
    const [details, files] = await Promise.all([
      leads.length > 0 ? this.ask(COMMONS, { titles: leads.map(({ pageimage }) => `File:${pageimage}`).join('|'), ...INFO }) : [],
      close.length < ENOUGH ? this.ask(COMMONS, { generator: 'search', gsrnamespace: '6', gsrsearch: `${query} filetype:bitmap`, gsrlimit: '6', ...INFO }) : [],
    ]);
    const same = (name: string): string => name.replace(/^File:/, '').replaceAll('_', ' ');
    const out = new Map<string, FoundPicture>();
    const add = (page: CommonsPage | undefined, from = ''): void => {
      const item = page && readPage(page, from);
      if (item && !out.has(item.pick)) out.set(item.pick, item);
    };
    for (const lead of leads) add(details?.find(({ title }) => same(title) === same(lead.pageimage!)), `Main picture of the article "${lead.title}"${lead.description ? ` (${lead.description})` : ''}. `);
    for (const file of files ?? []) add(file);
    if (out.size === 0 && !(articles && details && files)) {
      this.restUntil = this.now() + REST_MS;
      throw new PictureError('unreachable');
    }
    for (const [pick, item] of out) this.found.set(pick, item);
    const all = [...out.values()];
    const fit = all.filter(({ title, about }) => mentionsPicture(`${title} ${about}`, query));
    return (fit.length > 0 ? fit : all).slice(0, RESULTS);
  }

  async keep(picks: readonly string[]): Promise<Map<string, string>> {
    const missing = new Map<string, string>();
    await Promise.all([...new Set(picks)].map(async (pick) => {
      if (await this.read(pick)) return;
      const item = this.found.get(pick);
      if (!item) {
        missing.set(pick, `picture "${pick}" is unknown; use a pick from the latest whiteboard_pictures result, or draw instead`);
        return;
      }
      try {
        const response = await this.withTimeout(() => this.httpGet(item.url, HEADERS));
        if (response.status !== 200 || response.arrayBuffer.byteLength > MAX_BYTES) throw new Error('refused');
        const bytes = new Uint8Array(response.arrayBuffer);
        const type = pictureMimeOf(bytes);
        if (!type || bytes.length > MAX_BYTES) throw new Error('not a picture');
        const meta = { title: item.title, by: item.by, license: item.license, page: item.page };
        if (this.storage) await this.storage.writePicture(pick, meta, type.ext, bytes);
        else this.memoryBytes.set(pick, { meta, ext: type.ext, bytes });
        this.cache.set(pick, { ...meta, src: `data:${type.mime};base64,${bytesToBase64(bytes)}` });
      } catch {
        missing.set(pick, `picture "${pick}" could not be downloaded; pick another one or draw instead`);
      }
    }));
    return missing;
  }

  async read(pick: string): Promise<Picture | undefined> {
    if (!PICK.test(pick)) return undefined;
    const cached = this.cache.get(pick);
    if (cached) return cached;
    const fromMemory = this.memoryBytes.get(pick);
    if (fromMemory) {
      const type = pictureMimeOf(fromMemory.bytes);
      if (!type) return undefined;
      const picture: Picture = { ...fromMemory.meta, src: `data:${type.mime};base64,${bytesToBase64(fromMemory.bytes)}` };
      this.cache.set(pick, picture);
      return picture;
    }
    if (!this.storage) return undefined;
    const stored = await this.storage.readMeta(pick);
    if (!stored) return undefined;
    const bytes = await this.storage.readBytes(pick, stored.ext);
    if (!bytes || bytes.length > MAX_BYTES) return undefined;
    const type = pictureMimeOf(bytes);
    if (!type) return undefined;
    const picture: Picture = { ...stored.meta, src: `data:${type.mime};base64,${bytesToBase64(bytes)}` };
    this.cache.set(pick, picture);
    return picture;
  }

  private readonly memoryBytes = new Map<string, { meta: Omit<Picture, 'src'>; ext: string; bytes: Uint8Array }>();

  private async ask(base: string, params: Record<string, string>, again = true): Promise<CommonsPage[] | undefined> {
    try {
      const url = `${base}?${new URLSearchParams({ action: 'query', format: 'json', ...params }).toString()}`;
      const response = await this.withTimeout(() => this.httpGet(url, HEADERS));
      if (response.status === 429 && again) {
        const retryAfter = Number(response.headers?.['retry-after'] ?? 0) * 1000 || BACKOFF_MS;
        await this.wait(Math.min(BACKOFF_MS, retryAfter));
        return this.ask(base, params, false);
      }
      if (response.status !== 200) return undefined;
      const body = JSON.parse(new TextDecoder().decode(new Uint8Array(response.arrayBuffer))) as { query?: { pages?: Record<string, CommonsPage> } };
      return Object.values(body.query?.pages ?? {}).sort((a, b) => (a.index ?? 0) - (b.index ?? 0));
    } catch {
      return undefined;
    }
  }

  private withTimeout<T>(run: (signal: AbortSignal) => Promise<T>): Promise<T> {
    const controller = new AbortController();
    let timer: number | undefined;
    const timeout = new Promise<never>((_, reject) => {
      timer = window.setTimeout(() => {
        controller.abort();
        reject(new PictureError('unreachable'));
      }, 12_000);
    });
    return Promise.race([run(controller.signal), timeout]).finally(() => {
      if (timer !== undefined) window.clearTimeout(timer);
    });
  }
}

function readPage(page: CommonsPage, from: string): FoundPicture | undefined {
  const info = page.imageinfo?.[0];
  const { thumburl: url = '', thumbwidth: width = 0, thumbheight: height = 0, descriptionurl = '', extmetadata: meta = {} } = info ?? {};
  const license = plain(meta.LicenseShortName?.value, 40);
  const title = plain(page.title.replace(/^File:/, '').replace(/\.\w{3,4}$/, '').replaceAll('_', ' '), 100);
  const about = plain(`${from}${plain(meta.ImageDescription?.value, 260)}`, 320);
  if (!FREE.test(license) || !ours(url) || !ours(descriptionurl) || width < 300 || height < 150 || height > 3000 || UNFIT.test(`${title} ${about}`)) return undefined;
  const pick = `p${sha1Hex(url).slice(0, 10)}-${Math.round(width)}x${Math.round(height)}`;
  const artist = plain(meta.Artist?.value, 400).split(/ \. | When using | This (?:file|image) /)[0] ?? '';
  return { pick, url, title, about, by: plain(artist, 80), license, page: descriptionurl };
}

function plain(value: unknown, max: number): string {
  const raw = typeof value === 'string' ? value : typeof value === 'number' || typeof value === 'boolean' ? String(value) : '';
  const text = raw
    .replace(/<(style|script)[^>]*>.*?<\/\1>/gis, '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&(amp|lt|gt|quot|nbsp|#0?39);/g, (_all, name: string) => ({ amp: '&', lt: '<', gt: '>', quot: '"', nbsp: ' ' })[name] ?? "'")
    .replace(/[\p{Cc}\s]+/gu, ' ')
    .trim();
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;
}

function ours(url: string): boolean {
  try {
    const { protocol, hostname } = new URL(url);
    return protocol === 'https:' && /(^|\.)(wikimedia|wikipedia)\.org$/.test(hostname);
  } catch {
    return false;
  }
}

function ascii(bytes: Uint8Array, start: number, length: number): string {
  let out = '';
  for (let i = start; i < start + length && i < bytes.length; i += 1) out += String.fromCharCode(bytes[i]!);
  return out;
}

function sha1Hex(input: string): string {
  const bytes = new TextEncoder().encode(input);
  const bitLength = bytes.length * 8;
  const total = Math.ceil((bytes.length + 9) / 64) * 64;
  const padded = new Uint8Array(total);
  padded.set(bytes);
  padded[bytes.length] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(total - 4, bitLength >>> 0);
  let h0 = 0x67452301, h1 = 0xefcdab89, h2 = 0x98badcfe, h3 = 0x10325476, h4 = 0xc3d2e1f0;
  const w = new Uint32Array(80);
  const rol = (n: number, bits: number): number => (n << bits) | (n >>> (32 - bits));
  for (let offset = 0; offset < total; offset += 64) {
    for (let i = 0; i < 16; i += 1) w[i] = view.getUint32(offset + i * 4);
    for (let i = 16; i < 80; i += 1) w[i] = rol(w[i - 3]! ^ w[i - 8]! ^ w[i - 14]! ^ w[i - 16]!, 1);
    let [a, b, c, d, e] = [h0, h1, h2, h3, h4];
    for (let i = 0; i < 80; i += 1) {
      const f = i < 20 ? (b & c) | (~b & d) : i < 40 ? b ^ c ^ d : i < 60 ? (b & c) | (b & d) | (c & d) : b ^ c ^ d;
      const k = i < 20 ? 0x5a827999 : i < 40 ? 0x6ed9eba1 : i < 60 ? 0x8f1bbcdc : 0xca62c1d6;
      const temp = (rol(a, 5) + f + e + k + w[i]!) >>> 0;
      e = d; d = c; c = rol(b, 30); b = a; a = temp;
    }
    h0 = (h0 + a) >>> 0; h1 = (h1 + b) >>> 0; h2 = (h2 + c) >>> 0; h3 = (h3 + d) >>> 0; h4 = (h4 + e) >>> 0;
  }
  return [h0, h1, h2, h3, h4].map((word) => word.toString(16).padStart(8, '0')).join('');
}
