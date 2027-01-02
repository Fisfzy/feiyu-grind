import { isSpeechWav, MAX_AUDIO } from './audio';
import { HearError, SpeechError } from './errors';
import type { VoiceSecrets } from './keys';
import { requestUrlTransport, type VoiceTransport } from './transport';

export const DEEPSEEK_ASR_ENDPOINT = 'https://api.deepseek.com/v1/tools/asr';
const DEFAULT_TIMEOUT_MS = 60_000;

export type HearWay = 'local' | 'cloud';
export type HearLack = 'no-account' | 'unprepared';

export interface LocalAsrProvider {
  readonly id: string;
  isReady(signal?: AbortSignal): Promise<boolean> | boolean;
  transcribe(wav: Uint8Array, options: { readonly language: string; readonly signal?: AbortSignal }): Promise<string>;
}

export interface DictationOptions {
  readonly transport?: VoiceTransport | undefined;
  readonly localProvider?: LocalAsrProvider | undefined;
  readonly preferredWay?: (() => HearWay | undefined) | undefined;
  readonly selectionMode?: (() => 'auto' | 'explicit') | undefined;
  readonly timeoutMs?: number | undefined;
}

export class Dictation {
  private readonly transport: VoiceTransport;
  private localProvider: LocalAsrProvider | undefined;
  private readonly preferredWay: (() => HearWay | undefined) | undefined;
  private readonly selectionMode: (() => 'auto' | 'explicit') | undefined;
  private readonly timeoutMs: number;

  constructor(
    private readonly secrets: VoiceSecrets,
    options: DictationOptions = {},
  ) {
    this.transport = options.transport ?? requestUrlTransport;
    this.localProvider = options.localProvider;
    this.preferredWay = options.preferredWay;
    this.selectionMode = options.selectionMode;
    this.timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  }

  setLocalProvider(provider: LocalAsrProvider | undefined): void {
    this.localProvider = provider;
  }

  /** Available ASR routes. Selecting local explicitly never falls back to cloud. */
  async ways(signal?: AbortSignal): Promise<{ readonly ways: readonly HearWay[]; readonly lack?: HearLack }> {
    const only = this.selectionMode?.() === 'explicit' ? this.preferredWay?.() : undefined;
    const localReady = this.localProvider ? await this.#localReady(signal) : false;
    const cloudReady = this.secrets.hasDeepSeekKey();
    if (only === 'local') {
      return localReady ? { ways: ['local'] } : { ways: [], lack: 'unprepared' };
    }
    if (only === 'cloud') {
      const ways: HearWay[] = [...(cloudReady ? ['cloud' as const] : []), ...(localReady ? ['local' as const] : [])];
      return ways.length > 0 ? { ways } : { ways: [], lack: 'no-account' };
    }
    const preferred = this.preferredWay?.();
    const ways: HearWay[] = [...(localReady ? ['local' as const] : []), ...(cloudReady ? ['cloud' as const] : [])];
    if (preferred === 'cloud') ways.sort((a, b) => Number(b === 'cloud') - Number(a === 'cloud'));
    if (ways.length > 0) return { ways };
    return { ways: [], lack: this.localProvider ? 'unprepared' : 'no-account' };
  }

  async text(audio: Uint8Array, way: HearWay, language = 'zh', signal?: AbortSignal): Promise<string> {
    if (signal?.aborted) throw new HearError('cancelled');
    if (audio.byteLength > MAX_AUDIO) throw new HearError('too-long', 'recording exceeds 120 seconds');
    if (!isSpeechWav(audio)) throw new HearError('bad-audio', 'expected 16 kHz mono 16-bit WAV');
    const lang = language === 'en' ? 'en' : 'zh';
    if (way === 'local') {
      if (!this.localProvider || !(await this.#localReady(signal))) throw new HearError('unprepared');
      try {
        const text = await this.localProvider.transcribe(audio, { language: lang, ...(signal ? { signal } : {}) });
        return text.trim();
      } catch (error) {
        if (error instanceof HearError) throw error;
        if (signal?.aborted) throw new HearError('cancelled');
        if (error instanceof SpeechError && (error.code === 'timeout' || error.code === 'cancelled')) {
          throw new HearError(error.code === 'timeout' ? 'timeout' : 'cancelled');
        }
        throw new HearError('failed');
      }
    }
    return this.#askCloud(audio, lang, signal);
  }

  async #localReady(signal?: AbortSignal): Promise<boolean> {
    try {
      return Boolean(await this.localProvider?.isReady(signal));
    } catch {
      return false;
    }
  }

  async #askCloud(audio: Uint8Array, language: string, signal?: AbortSignal): Promise<string> {
    const key = this.secrets.deepseekKey();
    if (!key) throw new HearError('no-account', 'DeepSeek API key missing in SecretStorage');
    void language;
    const form = buildMultipartFile('file', 'speech.wav', 'audio/wav', audio);
    let reply;
    try {
      reply = await this.transport({
        url: DEEPSEEK_ASR_ENDPOINT,
        method: 'POST',
        timeoutMs: this.timeoutMs,
        headers: { authorization: `Bearer ${key}`, 'content-type': form.contentType },
        body: form.body,
        ...(signal ? { signal } : {}),
      });
    } catch (error) {
      if (signal?.aborted || (error instanceof SpeechError && error.code === 'cancelled')) throw new HearError('cancelled');
      if (error instanceof SpeechError && error.code === 'timeout') throw new HearError('timeout');
      throw new HearError('failed');
    }
    if (signal?.aborted) throw new HearError('cancelled');
    if (reply.status === 400 || reply.status === 413) throw new HearError('bad-audio');
    if (reply.status === 401 || reply.status === 403) throw new HearError('no-account');
    if (reply.status === 402) throw new HearError('no-balance');
    if (reply.status === 429 || reply.status === 503 || reply.status === 504) throw new HearError('busy');
    if (reply.status === 408) throw new HearError('timeout');
    if (reply.status < 200 || reply.status >= 300) throw new HearError('failed');
    let text: unknown;
    try {
      const parsed = (reply.json && typeof reply.json === 'object' ? reply.json : JSON.parse(reply.text)) as { text?: unknown };
      text = parsed.text;
    } catch {
      throw new HearError('failed');
    }
    if (typeof text !== 'string') throw new HearError('failed');
    return text.trim();
  }
}

export function buildMultipartFile(
  field: string,
  filename: string,
  contentType: string,
  bytes: Uint8Array,
  extraFields: Readonly<Record<string, string>> = {},
): { readonly body: ArrayBuffer; readonly contentType: string } {
  const boundary = `----obsidshgrind${Math.random().toString(16).slice(2)}${Date.now().toString(16)}`;
  const encoder = new TextEncoder();
  const chunks: Uint8Array[] = [];
  for (const [key, value] of Object.entries(extraFields)) {
    chunks.push(encoder.encode(`--${boundary}\r\nContent-Disposition: form-data; name="${key}"\r\n\r\n${value}\r\n`));
  }
  chunks.push(
    encoder.encode(
      `--${boundary}\r\nContent-Disposition: form-data; name="${field}"; filename="${filename}"\r\nContent-Type: ${contentType}\r\n\r\n`,
    ),
  );
  chunks.push(bytes);
  chunks.push(encoder.encode(`\r\n--${boundary}--\r\n`));
  const total = chunks.reduce((sum, part) => sum + part.byteLength, 0);
  const merged = new Uint8Array(total);
  let at = 0;
  for (const part of chunks) {
    merged.set(part, at);
    at += part.byteLength;
  }
  return { body: merged.buffer, contentType: `multipart/form-data; boundary=${boundary}` };
}
