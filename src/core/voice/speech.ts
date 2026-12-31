import { createHash } from 'node:crypto';

import { CLOUD_VOICES } from '../model/lecture/timing';
import { isAllowedTtsUrl, parseVoiceChoice } from '../model/tts';
import type { OpenAiTtsEndpoint, OpenAiTtsVoice } from '../model/tts-types';
import { EXT_BY_MIME, fixLength, looksLikeAudio, MIME_BY_FORMAT } from './audio';
import { type AudioCacheLike, type AudioClip, MemoryAudioCache } from './cache';
import type { VoiceConfigStore } from './configStore';
import { SpeechError } from './errors';
import type { GptSovitsRuntime, QueuePriority } from './gptsovits';
import type { VoiceSecrets } from './keys';
import { headerValue, requestUrlTransport, sleepWithSignal, type VoiceTransport } from './transport';

export const DEEPSEEK_TTS_ENDPOINT = 'https://api.deepseek.com/v1/tools/tts';
const DEFAULT_TIMEOUT_MS = 30_000;
const DEFAULT_RETRY_DELAY_MS = 500;
const MAX_TEXT_CHARS = 2_000;

/** DeepSeek account token is rejected by TTS (401); only an explicit API key works. */
const PROBLEMS: Readonly<Record<number, SpeechProblem>> = {
  401: 'no-account',
  402: 'no-balance',
  403: 'no-account',
  408: 'timeout',
  429: 'busy',
  503: 'busy',
  504: 'busy',
};
type SpeechProblem = SpeechError['code'];

export function openAiSpeechUrl(baseUrl: string): string {
  const clean = baseUrl.trim().replace(/\/+$/, '');
  if (clean.endsWith('/audio/speech')) return clean;
  if (clean.endsWith('/v1')) return `${clean}/audio/speech`;
  return `${clean}/v1/audio/speech`;
}

export interface SpeakChoiceOptions {
  readonly locale?: 'zh' | 'en' | undefined;
  readonly priority?: QueuePriority | undefined;
  readonly signal?: AbortSignal | undefined;
}

export interface SpeechOptions {
  readonly transport?: VoiceTransport | undefined;
  readonly store?: VoiceConfigStore | undefined;
  readonly runtime?: GptSovitsRuntime | undefined;
  /** Defaults to an in-memory cache (no audio written to disk). */
  readonly cache?: AudioCacheLike | undefined;
  readonly timeoutMs?: number | undefined;
  readonly retryDelayMs?: number | undefined;
  readonly sleep?: ((ms: number, signal?: AbortSignal) => Promise<void>) | undefined;
  readonly onNote?: ((line: Readonly<Record<string, string | number>>) => void) | undefined;
}

export class Speech {
  private readonly transport: VoiceTransport;
  private readonly store: VoiceConfigStore | undefined;
  private readonly runtime: GptSovitsRuntime | undefined;
  private cache: AudioCacheLike;
  private readonly timeoutMs: number;
  private readonly retryDelayMs: number;
  private readonly sleep: (ms: number, signal?: AbortSignal) => Promise<void>;
  private readonly onNote: ((line: Readonly<Record<string, string | number>>) => void) | undefined;
  readonly #pending = new Map<string, Promise<AudioClip>>();
  private disposed = false;

  constructor(
    private readonly secrets: VoiceSecrets,
    options: SpeechOptions = {},
  ) {
    this.transport = options.transport ?? requestUrlTransport;
    this.store = options.store;
    this.runtime = options.runtime;
    this.cache = options.cache ?? new MemoryAudioCache();
    this.timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    this.retryDelayMs = options.retryDelayMs ?? DEFAULT_RETRY_DELAY_MS;
    this.sleep = options.sleep ?? sleepWithSignal;
    this.onNote = options.onNote;
  }

  get hasDeepSeekKey(): boolean {
    return this.secrets.hasDeepSeekKey();
  }

  /** Compatibility helper: synthesize WAV with a DeepSeek voice id (`stella` / `tide`). */
  async speak(text: string, voice: string): Promise<Uint8Array> {
    return (await this.#deepSeekCached(text, voice)).audio;
  }

  async speakChoice(text: string, rawVoice: string, options: SpeakChoiceOptions = {}): Promise<AudioClip> {
    this.#assertAlive(options.signal);
    const clean = text.trim();
    if (!clean) throw new SpeechError('failed', 'empty text');
    if (clean.length > MAX_TEXT_CHARS) throw new SpeechError('failed', 'text too long for one synthesis');

    const parsed = parseVoiceChoice(rawVoice);
    if ((CLOUD_VOICES as readonly string[]).includes(rawVoice) || parsed.provider === 'deepseek') {
      const voiceId = parsed.provider === 'deepseek' ? parsed.voice : rawVoice;
      return this.#deepSeekCached(clean, voiceId, options.signal);
    }

    if (parsed.provider === 'gptsovits') {
      const store = this.#requireStore();
      const runtime = this.#requireRuntime();
      const cfg = store.configWithKeys().gptsovits;
      const voice = cfg.voices.find((one) => one.id === parsed.voiceId);
      const refPath = voice ? store.resolveRefAudio(voice.refAudio) : null;
      if (!voice || !refPath || !cfg.baseUrl) throw new SpeechError('not-configured', 'GPT-SoVITS voice not configured');
      const effectiveCfg = { ...cfg, installDir: store.effectiveInstallDir(cfg) };
      const locale = options.locale ?? 'zh';
      const priority = options.priority ?? 'play';
      const fingerprint = JSON.stringify([
        'gptsovits', effectiveCfg.baseUrl, effectiveCfg.version, voice.id, refPath, voice.promptText,
        voice.promptLang, voice.textLang, voice.gptWeights ?? '', voice.sovitsWeights ?? '', locale, clean,
      ]);
      return this.#cached(fingerprint, 'audio/wav', async () => {
        runtime.touch(cfg.idleMinutes);
        const raw = await runtime.synthesize(effectiveCfg, voice, refPath, clean, locale, priority);
        const isWav = raw[0] === 0x52 && raw[1] === 0x49 && raw[2] === 0x46 && raw[3] === 0x46;
        return { audio: isWav ? fixLength(raw) : raw, contentType: 'audio/wav' };
      }, options.signal, () => runtime.touch(cfg.idleMinutes));
    }

    if (parsed.provider === 'openai') {
      const endpoint = this.#requireStore().config.openai.find((one) => one.id === parsed.endpointId);
      const voice = endpoint?.voices.find((one) => one.id === parsed.voiceId);
      if (!endpoint || !voice) throw new SpeechError('not-configured', 'OpenAI TTS voice not found');
      const model = voice.model || endpoint.model;
      const contentType = MIME_BY_FORMAT[endpoint.responseFormat];
      const fingerprint = JSON.stringify(['openai', endpoint.baseUrl, model, voice.voice, endpoint.responseFormat, clean]);
      return this.#cached(
        fingerprint,
        contentType,
        () => this.#synthesizeOpenAi(endpoint, voice, clean, options.signal),
        options.signal,
      );
    }

    throw new SpeechError('not-configured', 'system voice is played locally');
  }

  async testOpenAiEndpoint(endpoint: OpenAiTtsEndpoint, voice?: OpenAiTtsVoice, signal?: AbortSignal): Promise<{ ok: boolean; ms: number; bytes?: number; code?: string; detail?: string }> {
    const target = voice ?? endpoint.voices[0];
    if (!target) return { ok: false, ms: 0, code: 'not-configured', detail: 'no voice configured' };
    const start = Date.now();
    try {
      const clip = await this.#synthesizeOpenAi(endpoint, target, 'Hello.', signal);
      return { ok: true, ms: Date.now() - start, bytes: clip.audio.byteLength };
    } catch (error) {
      const code = error instanceof SpeechError ? error.code : 'failed';
      const detail = error instanceof SpeechError ? error.detail : undefined;
      return { ok: false, ms: Date.now() - start, code, ...(detail ? { detail } : {}) };
    }
  }

  setCache(cache: AudioCacheLike): void {
    this.cache = cache;
  }

  clearMemoryCache(): void {
    void this.cache.clear?.();
  }

  async clearCache(): Promise<void> {
    await this.cache.clear?.();
  }

  async dispose(): Promise<void> {
    if (this.disposed) return;
    this.disposed = true;
    this.#pending.clear();
    await this.cache.dispose?.();
  }

  #requireStore(): VoiceConfigStore {
    if (!this.store) throw new SpeechError('not-configured', 'TTS config store unavailable');
    return this.store;
  }

  #requireRuntime(): GptSovitsRuntime {
    if (!this.runtime) throw new SpeechError('not-configured', 'GPT-SoVITS runtime unavailable');
    return this.runtime;
  }

  #assertAlive(signal?: AbortSignal): void {
    if (this.disposed || signal?.aborted) throw new SpeechError('cancelled');
  }

  #deepSeekCached(text: string, voice: string, signal?: AbortSignal): Promise<AudioClip> {
    const fingerprint = `${voice}\n${text}`;
    return this.#cached(fingerprint, 'audio/wav', async () => ({
      audio: await this.#synthesizeDeepSeek(text, voice),
      contentType: 'audio/wav',
    }), signal);
  }

  /**
   * Deduplicates concurrent synthesis of the same fingerprint and reuses cached clips so characters are not billed twice.
   * Cancelling one caller detaches it immediately; an already-started paid synthesis still finishes into cache.
   */
  #cached(
    fingerprint: string,
    defaultMime: string,
    make: () => Promise<AudioClip>,
    signal?: AbortSignal,
    onHit?: () => void,
  ): Promise<AudioClip> {
    this.#assertAlive(signal);
    const name = createHash('sha256').update(fingerprint).digest('hex').slice(0, 40);
    const key = `${name}.${EXT_BY_MIME[defaultMime] ?? 'wav'}`;
    let work = this.#pending.get(key);
    if (!work) {
      work = (async () => {
        const kept = await this.cache.get(key);
        if (kept && kept.audio.byteLength > 0) {
          onHit?.();
          return kept;
        }
        const clip = await make();
        if (this.disposed) throw new SpeechError('cancelled');
        await Promise.resolve(this.cache.put(key, clip)).catch(() => undefined);
        return clip;
      })().finally(() => {
        this.#pending.delete(key);
      });
      this.#pending.set(key, work);
    }
    if (!signal) return work;
    return new Promise<AudioClip>((resolve, reject) => {
      const onAbort = (): void => {
        cleanup();
        reject(new SpeechError('cancelled'));
      };
      const cleanup = (): void => signal.removeEventListener('abort', onAbort);
      if (signal.aborted) {
        onAbort();
        return;
      }
      signal.addEventListener('abort', onAbort, { once: true });
      work.then(
        (clip) => {
          cleanup();
          resolve(clip);
        },
        (error: unknown) => {
          cleanup();
          reject(error instanceof Error ? error : new SpeechError('failed'));
        },
      );
    });
  }

  async #synthesizeDeepSeek(text: string, voice: string): Promise<Uint8Array> {
    const key = this.secrets.deepseekKey();
    if (!key) throw new SpeechError('no-account', 'DeepSeek API key missing in SecretStorage');
    for (let tries = 1; ; tries += 1) {
      const started = Date.now();
      let status: number | undefined;
      let code: SpeechProblem = 'failed';
      try {
        const reply = await this.transport({
          url: DEEPSEEK_TTS_ENDPOINT,
          method: 'POST',
          timeoutMs: this.timeoutMs,
          headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
          body: JSON.stringify({ text, voice_id: voice, format: 'wav' }),
        });
        status = reply.status;
        if (reply.status >= 200 && reply.status < 300) {
          const bytes = new Uint8Array(reply.arrayBuffer);
          return fixLength(bytes);
        }
        code = PROBLEMS[reply.status] ?? 'failed';
      } catch (error) {
        if (error instanceof SpeechError) code = error.code === 'offline' ? 'offline' : error.code;
        else code = 'offline';
      }
      this.#note({ at: new Date().toISOString(), provider: 'deepseek', why: status ? `http-${status}` : code, ms: Date.now() - started, chars: text.length, tries });
      // Never auto-retry timeout or client errors: the server may already have synthesized and billed the audio.
      const again = tries === 1 && (status !== undefined && [500, 502, 503].includes(status) || status === undefined && code === 'offline');
      if (!again) throw new SpeechError(status === undefined ? code : PROBLEMS[status] ?? 'failed');
      await this.sleep(this.retryDelayMs);
    }
  }

  async #synthesizeOpenAi(endpoint: OpenAiTtsEndpoint, voice: OpenAiTtsVoice, text: string, signal?: AbortSignal): Promise<AudioClip> {
    if (!isAllowedTtsUrl(endpoint.baseUrl)) throw new SpeechError('not-configured', 'endpoint URL must be HTTPS or local/LAN HTTP');
    const url = openAiSpeechUrl(endpoint.baseUrl);
    const model = voice.model || endpoint.model;
    const expectedMime = MIME_BY_FORMAT[endpoint.responseFormat];
    const apiKey = this.secrets.openAiKey(endpoint.id) ?? endpoint.apiKey ?? undefined;
    for (let tries = 1; ; tries += 1) {
      const started = Date.now();
      let status: number | undefined;
      let why = 'failed';
      let detail: string | undefined;
      try {
        const reply = await this.transport({
          url,
          method: 'POST',
          timeoutMs: this.timeoutMs,
          ...(signal ? { signal } : {}),
          headers: { 'content-type': 'application/json', ...(apiKey ? { authorization: `Bearer ${apiKey}` } : {}) },
          body: JSON.stringify({ model, input: text, voice: voice.voice, response_format: endpoint.responseFormat }),
        });
        status = reply.status;
        if (reply.status >= 200 && reply.status < 300) {
          const bytes = new Uint8Array(reply.arrayBuffer);
          if (!looksLikeAudio(bytes, headerValue(reply.headers, 'content-type') ?? expectedMime)) {
            throw new SpeechError('failed', 'response is not audio');
          }
          const isWav = bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46;
          const headerType = (headerValue(reply.headers, 'content-type') ?? '').split(';')[0]?.trim() ?? '';
          return { audio: isWav ? fixLength(bytes) : bytes, contentType: isWav ? 'audio/wav' : headerType.startsWith('audio/') ? headerType : expectedMime };
        }
        const snippet = reply.text.trim().slice(0, 200);
        const safe = apiKey ? snippet.split(apiKey).join('***') : snippet;
        detail = `HTTP ${status}${safe ? `: ${safe}` : ''}`;
        why = status === 429 || status === 503 ? 'busy' : status === 408 ? 'timeout' : status === 401 || status === 403 ? 'no-account' : status === 402 ? 'no-balance' : 'failed';
      } catch (error) {
        if (error instanceof SpeechError) {
          if (error.code === 'cancelled' || signal?.aborted) throw new SpeechError('cancelled');
          why = error.code === 'timeout' ? 'timeout' : error.code === 'failed' && error.detail ? 'failed' : 'offline';
          detail = error.detail;
        } else {
          why = signal?.aborted ? 'cancelled' : 'offline';
        }
      }
      this.#note({ at: new Date().toISOString(), provider: 'openai', why, ms: Date.now() - started, chars: text.length, tries });
      if (why === 'cancelled') throw new SpeechError('cancelled');
      const again = tries === 1 && (why === 'busy' && status !== 429 || (status === undefined && why === 'offline'));
      if (!again) {
        const mapped: SpeechProblem =
          why === 'timeout' ? 'timeout' :
          why === 'busy' ? 'busy' :
          why === 'offline' ? 'offline' :
          status === undefined ? 'failed' : PROBLEMS[status] ?? (status === 429 ? 'busy' : 'failed');
        throw new SpeechError(mapped, detail);
      }
      await this.sleep(this.retryDelayMs, signal);
    }
  }

  #note(line: Readonly<Record<string, string | number>>): void {
    try {
      this.onNote?.(line);
    } catch {
      // logging must never break speech
    }
  }
}
