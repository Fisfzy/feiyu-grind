import { buildMultipartFile, type LocalAsrProvider } from '../../core/voice/dictate';
import { HearError, SpeechError } from '../../core/voice/errors';
import { requestUrlTransport, type VoiceTransport } from '../../core/voice/transport';

export function isLoopbackBaseUrl(raw: string): boolean {
  try {
    const url = new URL(raw);
    const host = url.hostname.replace(/^\[|\]$/g, '').toLowerCase();
    return (url.protocol === 'http:' || url.protocol === 'https:') && (host === '127.0.0.1' || host === 'localhost' || host === '::1');
  } catch {
    return false;
  }
}

export interface LocalWhisperHttpOptions {
  readonly baseUrl: string;
  readonly transport?: VoiceTransport | undefined;
  readonly apiKey?: (() => string | null) | undefined;
  readonly timeoutMs?: number | undefined;
  readonly id?: string | undefined;
}

/** Local ASR provider for a user-run whisper.cpp-compatible server bound to loopback. Never accepts non-loopback URLs. */
export class LocalWhisperHttpProvider implements LocalAsrProvider {
  readonly id: string;
  private readonly baseUrl: string;
  private readonly transport: VoiceTransport;
  private readonly apiKey: (() => string | null) | undefined;
  private readonly timeoutMs: number;

  constructor(options: LocalWhisperHttpOptions) {
    if (!isLoopbackBaseUrl(options.baseUrl)) {
      throw new Error('Local ASR endpoint must be loopback (127.0.0.1 / localhost / ::1)');
    }
    this.id = options.id ?? 'local-whisper-http';
    this.baseUrl = options.baseUrl.replace(/\/+$/, '');
    this.transport = options.transport ?? requestUrlTransport;
    this.apiKey = options.apiKey;
    this.timeoutMs = options.timeoutMs ?? 60_000;
  }

  async isReady(signal?: AbortSignal): Promise<boolean> {
    for (const path of ['/health', '/']) {
      try {
        const key = this.apiKey?.();
        const reply = await this.transport({
          url: `${this.baseUrl}${path}`,
          method: 'GET',
          timeoutMs: 2_500,
          ...(signal ? { signal } : {}),
          ...(key ? { headers: { authorization: `Bearer ${key}` } } : {}),
        });
        if (reply.status >= 200 && reply.status < 300) return true;
      } catch {
        // try next health path
      }
    }
    return false;
  }

  async transcribe(wav: Uint8Array, options: { readonly language: string; readonly signal?: AbortSignal }): Promise<string> {
    if (options.signal?.aborted) throw new HearError('cancelled');
    const form = buildMultipartFile('file', 'speech.wav', 'audio/wav', wav, {
      response_format: 'json',
      ...(options.language ? { language: options.language } : {}),
    });
    const key = this.apiKey?.();
    try {
      const reply = await this.transport({
        url: `${this.baseUrl}/inference`,
        method: 'POST',
        timeoutMs: this.timeoutMs,
        headers: { 'content-type': form.contentType, ...(key ? { authorization: `Bearer ${key}` } : {}) },
        body: form.body,
        ...(options.signal ? { signal: options.signal } : {}),
      });
      if (reply.status === 429 || reply.status >= 503) throw new HearError('busy');
      if (reply.status < 200 || reply.status >= 300) throw new HearError('failed');
      const body = (reply.json && typeof reply.json === 'object' ? reply.json : JSON.parse(reply.text)) as { text?: unknown };
      if (typeof body.text !== 'string') throw new HearError('failed');
      return body.text.trim();
    } catch (error) {
      if (error instanceof HearError) throw error;
      if (options.signal?.aborted || (error instanceof SpeechError && error.code === 'cancelled')) throw new HearError('cancelled');
      if (error instanceof SpeechError && error.code === 'timeout') throw new HearError('timeout');
      throw new HearError('failed');
    }
  }
}

/** Wraps a custom local sidecar/command transcriber (e.g. local whisper binary adapter supplied by host). */
export class FunctionLocalAsrProvider implements LocalAsrProvider {
  readonly id: string;

  constructor(
    private readonly run: (wav: Uint8Array, options: { language: string; signal?: AbortSignal }) => Promise<string>,
    private readonly ready: (signal?: AbortSignal) => Promise<boolean> | boolean = () => true,
    id = 'local-sidecar',
  ) {
    this.id = id;
  }

  isReady(signal?: AbortSignal): Promise<boolean> | boolean {
    return this.ready(signal);
  }

  transcribe(wav: Uint8Array, options: { language: string; signal?: AbortSignal }): Promise<string> {
    return this.run(wav, options);
  }
}
