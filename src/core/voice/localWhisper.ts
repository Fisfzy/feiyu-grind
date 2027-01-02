import { isLocalWhisperUrl } from '../../contracts/settings';
import { buildMultipartFile, type LocalAsrProvider } from './dictate';
import { HearError } from './errors';
import { SpeechError } from './errors';
import { requestUrlTransport, type VoiceTransport } from './transport';

export { isLocalWhisperUrl };

export function normalizeLocalWhisperUrl(raw: string | undefined | null): string {
  const value = typeof raw === 'string' ? raw.trim().replace(/\/+$/, '') : '';
  return isLocalWhisperUrl(value) ? value : '';
}

export interface LocalWhisperHttpProviderOptions {
  readonly baseUrl: string;
  readonly transport?: VoiceTransport | undefined;
  readonly timeoutMs?: number | undefined;
  readonly id?: string | undefined;
}

export class LocalWhisperHttpProvider implements LocalAsrProvider {
  readonly id: string;
  private readonly baseUrl: string;
  private readonly transport: VoiceTransport;
  private readonly timeoutMs: number;

  constructor(options: LocalWhisperHttpProviderOptions) {
    const baseUrl = normalizeLocalWhisperUrl(options.baseUrl);
    if (!baseUrl) throw new Error('Local ASR endpoint must be an http:// loopback URL');
    this.id = options.id ?? 'local-whisper-http';
    this.baseUrl = baseUrl;
    this.transport = options.transport ?? requestUrlTransport;
    this.timeoutMs = options.timeoutMs ?? 60_000;
  }

  async isReady(signal?: AbortSignal): Promise<boolean> {
    return (await probeLocalWhisper(this.baseUrl, { transport: this.transport, ...(signal ? { signal } : {}) })).ok;
  }

  async transcribe(wav: Uint8Array, options: { readonly language: string; readonly signal?: AbortSignal }): Promise<string> {
    if (options.signal?.aborted) throw new HearError('cancelled');
    const form = buildMultipartFile('file', 'speech.wav', 'audio/wav', wav, {
      response_format: 'json',
      ...(options.language ? { language: options.language } : {}),
    });
    try {
      const reply = await this.transport({
        url: `${this.baseUrl}/inference`, method: 'POST', timeoutMs: this.timeoutMs,
        headers: { 'content-type': form.contentType }, body: form.body,
        ...(options.signal ? { signal: options.signal } : {}),
      });
      if (reply.status === 429 || reply.status >= 503) throw new HearError('busy');
      if (reply.status < 200 || reply.status >= 300) throw new HearError('failed');
      const body = (reply.json && typeof reply.json === 'object' ? reply.json : JSON.parse(reply.text)) as { text?: unknown };
      if (typeof body.text !== 'string') throw new HearError('failed');
      return body.text.trim();
    } catch (error) {
      if (error instanceof HearError) throw error;
      if (options.signal?.aborted) throw new HearError('cancelled');
      throw new HearError('failed');
    }
  }
}

export interface LocalWhisperProbeResult {
  readonly ok: boolean;
  readonly status?: number | undefined;
  readonly ms: number;
  readonly detail?: string | undefined;
}

/** Probe a user-run loopback Whisper server through the Obsidian requestUrl transport. */
export async function probeLocalWhisper(
  raw: string | undefined | null,
  options: { readonly transport?: VoiceTransport | undefined; readonly signal?: AbortSignal | undefined } = {},
): Promise<LocalWhisperProbeResult> {
  const baseUrl = normalizeLocalWhisperUrl(raw);
  const started = Date.now();
  if (!baseUrl) return { ok: false, ms: Date.now() - started, detail: 'empty or non-loopback URL' };
  const send = options.transport ?? requestUrlTransport;
  let lastStatus: number | undefined;
  for (const path of ['/health', '/']) {
    try {
      const reply = await send({
        url: `${baseUrl}${path}`,
        method: 'GET',
        timeoutMs: 2_500,
        ...(options.signal ? { signal: options.signal } : {}),
      });
      lastStatus = reply.status;
      if (reply.status >= 200 && reply.status < 300) return { ok: true, status: reply.status, ms: Date.now() - started };
    } catch (error) {
      if (error instanceof SpeechError && error.code === 'cancelled') throw error;
      // Try the root endpoint after a missing /health route.
    }
  }
  return { ok: false, ...(lastStatus === undefined ? {} : { status: lastStatus }), ms: Date.now() - started, detail: 'Whisper server did not respond successfully' };
}

