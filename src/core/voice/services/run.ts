/**
 * 发一次合成请求，把回来的东西变成声音。HTTP 统一走 `VoiceTransport`（默认 Obsidian `requestUrl`）。
 * - 密钥只发给学习者填的那个地址；再去别的地址下载声音时不带密钥。
 * - 有的服务出错也回 200，没找到声音时把对方返回的错误原因带回来。
 */
import { randomBytes } from 'node:crypto';

import { isAllowedTtsUrl } from '../../model/tts-types';
import type { AudioClip } from '../cache';
import { headerValue, requestUrlTransport, type VoiceHttpRequest, type VoiceHttpResponse, type VoiceTransport } from '../transport';
import type { Found, SoundClip } from './sound';
import { at, decoded, findSound, joined, pieces, reasonIn, soundType, withHeader } from './sound';

export interface Ask {
  readonly text: string;
  readonly voice: string;
  readonly model: string;
  readonly format: 'wav' | 'mp3' | 'opus' | 'aac' | 'flac';
  /** 服务地址，末尾没有斜杠。 */
  readonly base: string;
  readonly key: string;
  /** 这家另外要填的：地区、应用编号、第二把钥匙。 */
  readonly extra: Readonly<Record<string, string>>;
  readonly now: Date;
}

export interface Call {
  readonly url: string;
  readonly orUrl?: string | undefined;
  readonly method?: 'GET' | 'POST';
  readonly headers?: Readonly<Record<string, string>>;
  readonly body?: string | FormData;
  /** 声音在 JSON 的哪里。不写就自己找。 */
  readonly path?: string;
  /** 回来的是没有文件头的 16 位波形，每秒这么多个点。 */
  readonly pcm?: number;
}

/** 出了什么事。`status` 是 HTTP 状态码，没连上就没有；`said` 是服务商返回的原话（调用方负责脱敏）。 */
export class VoiceFault extends Error {
  constructor(readonly status: number | undefined, readonly said: string) {
    super(said);
    this.name = 'VoiceFault';
  }
}

export interface NetRequestInit {
  readonly method?: string | undefined;
  readonly headers?: Headers | Readonly<Record<string, string>> | undefined;
  readonly body?: string | FormData | Uint8Array | ArrayBuffer | null | undefined;
  readonly redirect?: 'error' | 'follow' | 'manual' | undefined;
  readonly signal?: AbortSignal | undefined;
}

export interface NetReply {
  readonly status: number;
  readonly ok: boolean;
  readonly headers: { get(name: string): string | null };
  text(): Promise<string>;
  json(): Promise<unknown>;
  arrayBuffer(): Promise<ArrayBuffer>;
}

export type NetSend = (url: string, init?: NetRequestInit) => Promise<NetReply>;

export interface Net {
  readonly send: NetSend;
  readonly signal: AbortSignal;
  /** 怎么连 WebSocket；测试里可注入假的。 */
  readonly dial?: ((url: string) => WebSocket) | undefined;
  readonly timeoutMs?: number | undefined;
  readonly transport?: VoiceTransport | undefined;
}

export type NetInput = Omit<Net, 'send' | 'signal'> & {
  readonly send?: NetSend | undefined;
  readonly signal?: AbortSignal | undefined;
};

export type NetSource = NetInput | Net | VoiceTransport;

export type { SoundClip } from './sound';

const DEFAULT_TIMEOUT_MS = 60_000;

function headersRecord(headers: NetRequestInit['headers']): Record<string, string> {
  if (!headers) return {};
  if (typeof Headers !== 'undefined' && headers instanceof Headers) {
    const out: Record<string, string> = {};
    headers.forEach((value, key) => {
      out[key.toLowerCase()] = value;
    });
    return out;
  }
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(headers)) {
    if (typeof value === 'string') out[key.toLowerCase()] = value;
  }
  return out;
}

async function formBody(form: FormData, headers: Record<string, string>): Promise<ArrayBuffer> {
  const boundary = `----obsidshVoice${randomBytes(8).toString('hex')}`;
  const chunks: Buffer[] = [];
  for (const [name, value] of form.entries()) {
    const safeName = name.replace(/[\r\n"]/g, '');
    let part = `--${boundary}\r\nContent-Disposition: form-data; name="${safeName}"`;
    if (typeof value === 'string') {
      part += `\r\n\r\n${value}\r\n`;
      chunks.push(Buffer.from(part, 'utf8'));
    } else {
      const filename = (value.name || 'blob').replace(/[\r\n"]/g, '');
      part += `; filename="${filename}"\r\nContent-Type: ${value.type || 'application/octet-stream'}\r\n\r\n`;
      chunks.push(Buffer.from(part, 'utf8'), Buffer.from(await value.arrayBuffer()), Buffer.from('\r\n'));
    }
  }
  chunks.push(Buffer.from(`--${boundary}--\r\n`, 'utf8'));
  headers['content-type'] = `multipart/form-data; boundary=${boundary}`;
  const joinedBytes = Buffer.concat(chunks);
  return joinedBytes.buffer.slice(joinedBytes.byteOffset, joinedBytes.byteOffset + joinedBytes.byteLength);
}

async function bodyBytes(body: NetRequestInit['body'], headers: Record<string, string>): Promise<string | ArrayBuffer | undefined> {
  if (body === undefined || body === null) return undefined;
  if (typeof body === 'string') return body;
  if (typeof FormData !== 'undefined' && body instanceof FormData) return formBody(body, headers);
  if (body instanceof Uint8Array) return body.buffer.slice(body.byteOffset, body.byteOffset + body.byteLength) as ArrayBuffer;
  return body as ArrayBuffer;
}

function replyOf(res: VoiceHttpResponse): NetReply {
  let cachedText: string | undefined;
  const readText = (): string => {
    if (cachedText === undefined) {
      cachedText = res.text || (res.arrayBuffer.byteLength > 0 ? new TextDecoder().decode(res.arrayBuffer) : '');
    }
    return cachedText;
  };
  return {
    status: res.status,
    ok: res.status >= 200 && res.status < 300,
    headers: { get: (name) => headerValue(res.headers, name) ?? null },
    text: async () => readText(),
    json: async () => {
      const text = readText();
      if (text.trim()) {
        try {
          return JSON.parse(text) as unknown;
        } catch {
          return res.json;
        }
      }
      return res.json;
    },
    arrayBuffer: async () => res.arrayBuffer,
  };
}

function transportSend(transport: VoiceTransport, timeoutMs: number): NetSend {
  return async (url, init = {}) => {
    const headers = headersRecord(init.headers);
    const body = await bodyBytes(init.body, headers);
    const req: VoiceHttpRequest = {
      url,
      method: init.method ?? (body !== undefined ? 'POST' : 'GET'),
      headers,
      timeoutMs,
      ...(body !== undefined ? { body } : {}),
      ...(init.signal ? { signal: init.signal } : {}),
    };
    return replyOf(await transport(req));
  };
}

export function netFrom(source: NetSource): Net {
  if (typeof source === 'function') {
    const timeoutMs = DEFAULT_TIMEOUT_MS;
    return { send: transportSend(source, timeoutMs), signal: new AbortController().signal, transport: source, timeoutMs };
  }
  const signal = source.signal ?? new AbortController().signal;
  const timeoutMs = source.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  if (source.transport) {
    return { ...source, send: transportSend(source.transport, timeoutMs), signal, timeoutMs };
  }
  if (source.send) return { ...source, send: source.send, signal, timeoutMs };
  const transport = requestUrlTransport;
  return { ...source, send: transportSend(transport, timeoutMs), signal, timeoutMs, transport };
}

export async function sendHttp(net: Net, url: string, init: NetRequestInit = {}): Promise<NetReply> {
  return net.send(url, { ...init, signal: init.signal ?? net.signal });
}

const MOST_BYTES = 40 * 1024 * 1024;
const json = (text: string): unknown => {
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return undefined;
  }
};

async function bytesOf(reply: NetReply): Promise<Buffer> {
  const bytes = Buffer.from(await reply.arrayBuffer());
  if (bytes.length > MOST_BYTES) throw new VoiceFault(reply.status, 'audio is too large');
  return bytes;
}

/** 一行一段 JSON 的，或者 `data: {…}` 一段一段推过来的。 */
function linesOf(text: string): unknown[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.replace(/^data:\s*/, '').trim())
    .filter((line) => line.startsWith('{'))
    .map(json)
    .filter((one) => one !== undefined);
}

// Some OpenAI-compatible servers return headerless 16-bit mono samples.
function bareRate(type: string): number | undefined {
  if (!/^\s*audio\/(?:x-)?(?:pcm|l16|raw)\b/i.test(type)) return undefined;
  return Number(/\brate\s*=\s*"?(\d{4,6})\b/i.exec(type)?.[1] ?? 24000);
}

const clipOf = (bytes: Buffer, call: Call, said = ''): SoundClip | undefined => {
  const rate = call.pcm ?? bareRate(said);
  const type = soundType(bytes, rate !== undefined);
  if (type) return { audio: bytes, contentType: type };
  if (rate && bytes.length > 0) return { audio: withHeader(bytes, rate), contentType: 'audio/wav' };
  const named = said.split(';')[0]!.trim().toLowerCase();
  return bytes.length >= 32 && named.startsWith('audio/') ? { audio: bytes, contentType: named } : undefined;
};

async function follow(found: Found, call: Call, net: Net): Promise<SoundClip | undefined> {
  if ('sound' in found) return clipOf(found.sound, call);
  const url = found.link.replace(/^http:\/\/(?=[^/]*\.(?:aliyuncs|myqcloud|volces|baidubce)\.com)/, 'https://');
  if (!isAllowedTtsUrl(url)) throw new VoiceFault(undefined, 'the audio link is not https');
  const reply = await sendHttp(net, url, { method: 'GET' });
  if (!reply.ok) throw new VoiceFault(reply.status, `audio download: HTTP ${reply.status}`);
  return clipOf(await bytesOf(reply), call, reply.headers.get('content-type') ?? '');
}

/** 把 JSON（可能是好几段）里的声音找出来。 */
async function heard(values: readonly unknown[], call: Call, net: Net): Promise<SoundClip | undefined> {
  const found = values.flatMap((value): Found[] => {
    const inside = call.path === undefined ? undefined : at(value, call.path);
    const one =
      typeof inside === 'string'
        ? decoded(inside, call.pcm !== undefined || values.length > 1)
        : findSound(value);
    return one ? [one] : [];
  });
  const sounds = found.flatMap((one) => ('sound' in one ? [one.sound] : []));
  if (sounds.length > 0) return clipOf(Buffer.concat(sounds), call);
  return found[0] ? follow(found[0], call, net) : undefined;
}

export async function listen(call: Call, net: Net): Promise<SoundClip> {
  const reply = await sendHttp(net, call.url, {
    method: call.method ?? 'POST',
    redirect: 'error',
    headers: call.headers ?? {},
    ...(call.body === undefined ? {} : { body: call.body }),
  });
  if (call.orUrl && (reply.status === 404 || reply.status === 405)) {
    return listen({ ...call, url: call.orUrl, orUrl: undefined }, net);
  }
  const bytes = await bytesOf(reply);
  const type = reply.headers.get('content-type') ?? '';
  const bare = call.pcm !== undefined || bareRate(type) !== undefined;
  const worded =
    /json|text|event-stream|xml|html/i.test(type) ||
    (!bare && /^\s*[{[]/.test(bytes.toString('latin1', 0, 8)));
  if (!reply.ok) {
    const said = bytes.toString('utf8', 0, 4000).trim();
    throw new VoiceFault(
      reply.status,
      (reasonIn(json(said) ?? linesOf(said).at(-1)) ?? (/^\s*</.test(said) ? '' : said)).slice(0, 200),
    );
  }
  if (!worded || soundType(bytes, bare)) {
    const clip = clipOf(bytes, call, type);
    if (clip) return clip;
    throw new VoiceFault(reply.status, bytes.length < 32 ? 'empty audio response' : 'the reply is not audio');
  }
  const said = bytes.toString('utf8');
  const whole = json(said);
  const values = whole === undefined ? linesOf(said) : Array.isArray(whole) ? whole : [whole];
  const clip =
    values.length === 0 && call.pcm && !/^\s*</.test(said)
      ? clipOf(bytes, call)
      : await heard(values, call, net);
  if (clip) return clip;
  throw new VoiceFault(reply.status, (reasonIn(values.at(-1)) ?? 'no audio in the reply').slice(0, 200));
}

/** 太长的切成几段，一段一段合成再接起来。 */
export async function listenAll(text: string, most: number, one: (part: string) => Promise<AudioClip>): Promise<SoundClip> {
  const clips: SoundClip[] = [];
  for (const part of pieces(text, most)) clips.push(await one(part) as SoundClip);
  if (clips.length === 0) throw new VoiceFault(undefined, 'nothing to say');
  return joined(clips);
}
