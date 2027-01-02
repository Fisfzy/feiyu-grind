import { createHash } from 'node:crypto';

import { CLOUD_VOICES } from '../model/lecture/timing';
import { isAllowedTtsUrl, parseVoiceChoice } from '../model/tts';
import type { OpenAiTtsEndpoint, OpenAiTtsVoice } from '../model/tts-types';
import type { VoiceRow } from '../model/voices/kind';
import { kindOf } from '../model/voices/kinds';
import { EXT_BY_MIME, fixLength, MIME_BY_FORMAT } from './audio';
import { type AudioCacheLike, type AudioClip, MemoryAudioCache } from './cache';
import type { VoiceConfigStore } from './configStore';
import { redactSecrets, SpeechError } from './errors';
import type { GptSovitsRuntime, QueuePriority } from './gptsovits';
import type { VoiceSecrets } from './keys';
import { synthesizeSapi } from './sapiVoice';
import { say, VoiceFault, voicesFrom } from './services/index';
import { openAiSpeechUrl as serviceOpenAiSpeechUrl } from './services/openai';
import { requestUrlTransport, sleepWithSignal, type VoiceTransport } from './transport';
import { ttsRead } from './tts-read';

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
  return serviceOpenAiSpeechUrl(baseUrl);
}

export interface ServiceVoiceRequest {
  readonly kind?: string | undefined;
  readonly baseUrl: string;
  readonly apiKey?: string | undefined;
  readonly extra?: Readonly<Record<string, string>> | undefined;
  readonly model: string;
  readonly responseFormat: OpenAiTtsEndpoint['responseFormat'];
  readonly id?: string | undefined;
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

export interface VoicePrefetchPolicy {
  readonly count: number;
  readonly serial: boolean;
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
    return (await this.#deepSeekCached(ttsRead(text, 'zh', 'deepseek'), voice)).audio;
  }

  async speakChoice(text: string, rawVoice: string, options: SpeakChoiceOptions = {}): Promise<AudioClip> {
    this.#assertAlive(options.signal);
    const clean = text.trim();
    if (!clean) throw new SpeechError('failed', 'empty text');
    if (clean.length > MAX_TEXT_CHARS) throw new SpeechError('failed', 'text too long for one synthesis');

    const locale = options.locale ?? 'zh';
    const parsed = parseVoiceChoice(rawVoice);
    if ((CLOUD_VOICES as readonly string[]).includes(rawVoice) || parsed.provider === 'deepseek') {
      const voiceId = parsed.provider === 'deepseek' ? parsed.voice : rawVoice;
      return this.#deepSeekCached(ttsRead(clean, locale, 'deepseek'), voiceId, options.signal);
    }

    if (parsed.provider === 'sapi') {
      const spoken = ttsRead(clean, locale);
      const fingerprint = JSON.stringify(['sapi', parsed.name, spoken]);
      return this.#cached(fingerprint, 'audio/wav', async () => ({
        audio: await synthesizeSapi(spoken, parsed.name, options.signal ? { signal: options.signal } : {}),
        contentType: 'audio/wav',
      }), options.signal);
    }

    if (parsed.provider === 'gptsovits') {
      const store = this.#requireStore();
      const runtime = this.#requireRuntime();
      await store.reload();
      const cfg = store.configWithKeys().gptsovits;
      const voice = cfg.voices.find((one) => one.id === parsed.voiceId);
      const refPath = voice ? store.resolveRefAudio(voice.refAudio) : null;
      if (!voice || !refPath || !cfg.baseUrl) throw new SpeechError('not-configured', 'GPT-SoVITS voice not configured');
      const effectiveCfg = { ...cfg, installDir: store.effectiveInstallDir(cfg) };
      const spoken = ttsRead(clean, locale);
      const priority = options.priority ?? 'play';
      const fingerprint = JSON.stringify([
        'gptsovits', effectiveCfg.baseUrl, effectiveCfg.version, voice.id, refPath, voice.promptText,
        voice.promptLang, voice.textLang, voice.gptWeights ?? '', voice.sovitsWeights ?? '', locale, spoken,
      ]);
      return this.#cached(fingerprint, 'audio/wav', async () => {
        runtime.touch(cfg.idleMinutes);
        const raw = await runtime.synthesize(effectiveCfg, voice, refPath, spoken, locale, priority);
        const isWav = raw[0] === 0x52 && raw[1] === 0x49 && raw[2] === 0x46 && raw[3] === 0x46;
        return { audio: isWav ? fixLength(raw) : raw, contentType: 'audio/wav' };
      }, options.signal, () => runtime.touch(cfg.idleMinutes));
    }

    if (parsed.provider === 'openai') {
      const store = this.#requireStore();
      await store.reload();
      const endpoint = store.configWithKeys().openai.find((one) => one.id === parsed.endpointId);
      const voice = endpoint?.voices.find((one) => one.id === parsed.voiceId);
      if (!endpoint || !voice) throw new SpeechError('not-configured', 'Voice service endpoint or voice not found');
      const model = voice.model || endpoint.model;
      const spoken = ttsRead(clean, locale, endpoint.kind, model);
      const contentType = MIME_BY_FORMAT[endpoint.responseFormat];
      const fingerprint = JSON.stringify(['openai', endpoint.kind ?? '', endpoint.baseUrl, endpoint.extra ?? {}, model, voice.voice, endpoint.responseFormat, spoken]);
      return this.#cached(
        fingerprint,
        contentType,
        () => this.#synthesizeOpenAi(endpoint, voice, spoken, options.signal),
        options.signal,
      );
    }

    throw new SpeechError('not-configured', 'system voice is played locally');
  }

  /** Return the safe look-ahead policy for a selected voice service. */
  async prefetchPolicy(rawVoice: string): Promise<VoicePrefetchPolicy> {
    const parsed = parseVoiceChoice(rawVoice);
    if (parsed.provider === 'gptsovits') return { count: 12, serial: true };
    if (parsed.provider !== 'openai') return { count: 2, serial: false };
    const store = this.#requireStore();
    await store.reload();
    const endpoint = store.configWithKeys().openai.find((one) => one.id === parsed.endpointId);
    const kind = kindOf(endpoint?.kind);
    const home = kind?.where === 'home' && kind.relay !== true;
    return home ? { count: 12, serial: true } : { count: 2, serial: false };
  }

  /** Start the selected GPT-SoVITS service in the background without making audio. */
  async prewarm(rawVoice: string): Promise<void> {
    const parsed = parseVoiceChoice(rawVoice);
    if (parsed.provider !== 'gptsovits') return;
    const store = this.#requireStore();
    const runtime = this.#requireRuntime();
    await store.reload();
    const cfg = store.configWithKeys().gptsovits;
    const voice = cfg.voices.find((one) => one.id === parsed.voiceId);
    const refPath = voice ? store.resolveRefAudio(voice.refAudio) : null;
    if (!voice || !refPath || !cfg.baseUrl) throw new SpeechError('not-configured', 'GPT-SoVITS voice not configured');
    await runtime.prewarm({ ...cfg, installDir: store.effectiveInstallDir(cfg) }, voice);
  }

  /** Alias for callers that use a generic warm-up verb. */
  async warmUp(rawVoice: string): Promise<void> {
    await this.prewarm(rawVoice);
  }

  async testOpenAiEndpoint(endpoint: OpenAiTtsEndpoint, voice?: OpenAiTtsVoice, signal?: AbortSignal): Promise<{ ok: boolean; ms: number; bytes?: number; code?: string; detail?: string }> {
    await this.store?.reload();
    const stored = this.store?.configWithKeys().openai.find((one) => one.id === endpoint.id);
    const resolved: OpenAiTtsEndpoint = stored
      ? { ...stored, ...(endpoint.apiKey ? { apiKey: endpoint.apiKey } : {}), extra: { ...(stored.extra ?? {}), ...(endpoint.extra ?? {}) } }
      : endpoint;
    const target = voice ?? resolved.voices[0];
    if (!target) return { ok: false, ms: 0, code: 'not-configured', detail: 'no voice configured' };
    const start = Date.now();
    try {
      const clip = await this.#synthesizeOpenAi(resolved, target, 'Hello.', signal);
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

  /** 拉取一家服务的全部音色列表；草稿未重新填 Key 时复用已存于 SecretStorage 的 Key。 */
  async listServiceVoices(service: ServiceVoiceRequest, locale: 'zh' | 'en' = 'zh', signal?: AbortSignal): Promise<VoiceRow[]> {
    if (!isAllowedTtsUrl(service.baseUrl)) throw new SpeechError('not-configured', 'endpoint URL must be HTTPS or local/LAN HTTP');
    this.#assertAlive(signal);
    if (this.store) await this.store.reload();
    const saved = service.id && this.store
      ? this.store.configWithKeys().openai.find((one) => one.id === service.id)
      : undefined;
    const extra = {
      ...(saved?.extra ?? {}),
      ...Object.fromEntries(Object.entries(service.extra ?? {}).filter(([, value]) => value.trim())),
    };
    const apiKey = service.apiKey?.trim() || saved?.apiKey || undefined;
    const target = { ...service, extra, ...(apiKey ? { apiKey } : {}) };
    try {
      return await voicesFrom(target, locale === 'zh' ? '你好' : 'the voice', {
        transport: this.transport,
        timeoutMs: this.timeoutMs,
        ...(signal ? { signal } : {}),
      });
    } catch (error) {
      throw this.#serviceProblem(target, error, signal).as;
    }
  }

  /** Alias matching the upstream host method name. */
  async voicesOf(service: ServiceVoiceRequest, locale: 'zh' | 'en' = 'zh', signal?: AbortSignal): Promise<VoiceRow[]> {
    return this.listServiceVoices(service, locale, signal);
  }

  #serviceProblem(
    service: Pick<OpenAiTtsEndpoint, 'apiKey' | 'extra'>,
    error: unknown,
    signal?: AbortSignal,
  ): { readonly as: SpeechError; readonly why: string; readonly again: boolean } {
    if (signal?.aborted || (error instanceof SpeechError && error.code === 'cancelled')) {
      return { as: new SpeechError('cancelled'), why: 'cancelled', again: false };
    }
    const secretValues = [
      service.apiKey ?? '',
      ...Object.values(service.extra ?? {}),
    ];
    const scrub = (text: string): string => redactSecrets(text, secretValues);
    if (error instanceof SpeechError) {
      const detail = error.detail ? scrub(error.detail) : undefined;
      const as = new SpeechError(error.code, detail);
      return { as, why: error.code, again: error.code === 'offline' };
    }
    if (!(error instanceof VoiceFault)) {
      const message = error instanceof Error ? scrub(error.message) : '';
      return { as: new SpeechError('offline', message || undefined), why: 'offline', again: true };
    }
    const said = scrub(error.said);
    const status = error.status;
    if (status === undefined || status < 400) {
      const timeout = /timed out/i.test(said);
      const as = new SpeechError(timeout ? 'timeout' : 'failed', said || (timeout ? 'timeout' : 'no audio in the reply'));
      return { as, why: timeout ? 'timeout' : 'failed', again: false };
    }
    const code: SpeechProblem = status in PROBLEMS ? PROBLEMS[status]! : status === 429 ? 'busy' : 'failed';
    const detail = `HTTP ${status}${said ? `: ${said}` : ''}`;
    return { as: new SpeechError(code, detail), why: `http-${status}`, again: status === 500 || status === 502 || status === 503 };
  }

  async #synthesizeOpenAi(endpoint: OpenAiTtsEndpoint, voice: OpenAiTtsVoice, text: string, signal?: AbortSignal): Promise<AudioClip> {
    if (!isAllowedTtsUrl(endpoint.baseUrl)) throw new SpeechError('not-configured', 'endpoint URL must be HTTPS or local/LAN HTTP');
    for (let tries = 1; ; tries += 1) {
      const started = Date.now();
      try {
        const clip = await say(endpoint, voice, text, {
          transport: this.transport,
          timeoutMs: this.timeoutMs,
          ...(signal ? { signal } : {}),
        });
        this.#note({ at: new Date().toISOString(), provider: endpoint.kind ?? 'openai', why: 'ok', ms: Date.now() - started, chars: text.length, tries });
        const isWav = clip.contentType === 'audio/wav' && clip.audio[0] === 0x52 && clip.audio[1] === 0x49;
        return { audio: isWav ? fixLength(clip.audio) : clip.audio, contentType: isWav ? 'audio/wav' : clip.contentType };
      } catch (error) {
        const { as, why, again } = this.#serviceProblem(endpoint, error, signal);
        this.#note({ at: new Date().toISOString(), provider: endpoint.kind ?? 'openai', why, ms: Date.now() - started, chars: text.length, tries });
        if (tries > 1 || !again) throw as;
        await this.sleep(this.retryDelayMs, signal);
      }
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
