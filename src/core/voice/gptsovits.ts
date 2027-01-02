import { inferVoiceVersion, isAllowedTtsUrl } from '../model/tts';
import type { GptSovitsConfig, GptSovitsStatus, GptSovitsVersion,GptSovitsVoice } from '../model/tts-types';
import { looksLikeAudio } from './audio';
import { GptSovitsError, isAbortReason, SpeechError } from './errors';
import { headerValue, requestUrlTransport, type VoiceTransport } from './transport';

const PROBE_TIMEOUT_MS = 3_000;
const START_POLL_MS = 800;
const START_TIMEOUT_MS = 90_000;
const SYNTH_TIMEOUT_MS = 60_000;
const WEIGHT_TIMEOUT_MS = 45_000;
const MAX_LOGS = 80;

export type QueuePriority = 'play' | 'prefetch';

export interface ManagedProcessHandle {
  readonly pid: number | undefined;
  readonly exited: Promise<{ readonly code: number | null; readonly signal?: string | undefined }>;
}

export interface GptSovitsProcessLauncher {
  launch(options: {
    readonly command: string;
    readonly installDir: string;
    readonly env?: Readonly<Record<string, string>>;
    readonly onLog: (chunk: string) => void;
  }): Promise<ManagedProcessHandle>;
  stop(handle: ManagedProcessHandle): Promise<void>;
  stopAll(): Promise<void>;
}

interface QueueItem {
  readonly priority: QueuePriority;
  readonly run: () => Promise<unknown>;
  readonly resolve: (value: unknown) => void;
  readonly reject: (reason: unknown) => void;
}

export interface GptSovitsRuntimeOptions {
  readonly transport?: VoiceTransport;
  readonly launcher?: GptSovitsProcessLauncher;
  readonly apiKey?: (() => string | null | undefined) | undefined;
  readonly startTimeoutMs?: number | undefined;
  readonly pollMs?: number | undefined;
  readonly synthTimeoutMs?: number | undefined;
}

function isLoopbackUrl(raw: string): boolean {
  try {
    const host = new URL(raw).hostname.replace(/^\[|\]$/g, '').toLowerCase();
    return host === 'localhost' || host === '127.0.0.1' || host === '::1';
  } catch {
    return false;
  }
}

function detailOf(raw: string): string {
  let detail = raw.trim();
  try {
    const parsed = JSON.parse(detail) as { Exception?: unknown; detail?: unknown; message?: unknown };
    const said = [parsed.Exception, parsed.detail, parsed.message].find((one) => typeof one === 'string' && one.trim());
    if (typeof said === 'string') detail = said.trim();
  } catch {
    // plain text detail
  }
  return detail ? `: ${detail.slice(0, 240)}` : '';
}

const ROOT = 'GPT_SoVITS/pretrained_models';
const BASE_WEIGHTS: Partial<Record<GptSovitsVersion, { gpt: string; sovits: string }>> = {
  v2Pro: { gpt: `${ROOT}/s1v3.ckpt`, sovits: `${ROOT}/v2Pro/s2Gv2Pro.pth` },
  v2ProPlus: { gpt: `${ROOT}/s1v3.ckpt`, sovits: `${ROOT}/v2Pro/s2Gv2ProPlus.pth` },
  v4: { gpt: `${ROOT}/s1v3.ckpt`, sovits: `${ROOT}/gsv-v4-pretrained/s2Gv4.pth` },
  v5turbo: { gpt: `${ROOT}/s1v3.ckpt`, sovits: `${ROOT}/gsv-v5-pretrained/s2Gv5turbo.pth` },
};

/** GPT-SoVITS api_v2 client: priority queue, weight sync, local existing/launched or remote server. */
export class GptSovitsRuntime {
  #send: VoiceTransport;
  #launcher: GptSovitsProcessLauncher | undefined;
  #apiKey: (() => string | null | undefined) | undefined;
  #startTimeoutMs: number;
  #pollMs: number;
  #synthTimeoutMs: number;

  #handle: ManagedProcessHandle | null = null;
  #ready = false;
  #activeDevice: 'cuda' | 'mps' | 'cpu' | undefined;
  #starting: Promise<void> | null = null;
  #idleTimer: number | null = null;
  #logs: string[] = [];
  #lastError: string | undefined;
  #loadedGpt: string | undefined;
  #loadedSovits: string | undefined;
  #loadedUrl: string | undefined;

  #queue: QueueItem[] = [];
  #runningTask = false;
  #inflight = new Set<AbortController>();
  #disposed = false;

  constructor(options: GptSovitsRuntimeOptions = {}) {
    this.#send = options.transport ?? requestUrlTransport;
    this.#launcher = options.launcher;
    this.#apiKey = options.apiKey;
    this.#startTimeoutMs = options.startTimeoutMs ?? START_TIMEOUT_MS;
    this.#pollMs = options.pollMs ?? START_POLL_MS;
    this.#synthTimeoutMs = options.synthTimeoutMs ?? SYNTH_TIMEOUT_MS;
  }

  get logs(): readonly string[] {
    return [...this.#logs];
  }

  get managed(): boolean {
    return this.#handle !== null;
  }

  #appendLog(chunk: string): void {
    const lines = chunk.replace(/\r/g, '\n').split('\n').map((line) => line.trimEnd()).filter(Boolean);
    if (lines.length === 0) return;
    this.#logs = [...this.#logs, ...lines].slice(-MAX_LOGS);
  }

  #headers(config: GptSovitsConfig, extra: Record<string, string> = {}): Record<string, string> {
    const key = this.#apiKey?.() || config.apiKey || undefined;
    return { ...extra, ...(key ? { authorization: `Bearer ${key}` } : {}) };
  }

  async isInstalled(config: GptSovitsConfig): Promise<boolean> {
    if (config.mode === 'remote') return config.baseUrl.trim().length > 0;
    return config.baseUrl.trim().length > 0 || config.command.trim().length > 0;
  }

  async probe(baseUrl: string, signal?: AbortSignal): Promise<boolean> {
    if (!isAllowedTtsUrl(baseUrl)) return false;
    const root = baseUrl.replace(/\/+$/, '');
    for (const path of ['/openapi.json', '/']) {
      if (this.#disposed || signal?.aborted) return false;
      try {
        const reply = await this.#send({ url: `${root}${path}`, method: 'GET', timeoutMs: PROBE_TIMEOUT_MS, signal });
        if (reply.status > 0) return true;
      } catch {
        // try next probe path
      }
    }
    return false;
  }

  async status(config: GptSovitsConfig): Promise<GptSovitsStatus> {
    const managed = this.managed;
    if (this.#starting) return { phase: 'starting', reachable: false, managed, lastError: this.#lastError, logs: this.logs };
    const reachable = await this.probe(config.baseUrl);
    if (reachable) {
      if (managed) this.#ready = true;
      return { phase: 'running', reachable: true, managed, activeDevice: this.#activeDevice, logs: this.logs };
    }
    if (this.#lastError) return { phase: 'error', reachable: false, managed, lastError: this.#lastError, logs: this.logs };
    const installed = await this.isInstalled(config);
    return { phase: installed ? 'stopped' : 'uninstalled', reachable: false, managed: false, logs: this.logs };
  }

  touch(idleMinutes: number): void {
    if (this.#idleTimer) {
      window.clearTimeout(this.#idleTimer);
      this.#idleTimer = null;
    }
    if (!this.managed || idleMinutes <= 0 || this.#disposed) return;
    this.#idleTimer = window.setTimeout(() => {
      this.#idleTimer = null;
      if (this.#runningTask || this.#queue.length > 0 || this.#starting) {
        this.touch(idleMinutes);
        return;
      }
      void this.stop().catch(() => undefined);
    }, idleMinutes * 60_000);
  }

  #weightsFor(config: GptSovitsConfig, voice?: GptSovitsVoice): readonly (readonly ['gpt' | 'sovits', string])[] {
    if (!voice) return [];
    const same = this.#loadedUrl === config.baseUrl.replace(/\/+$/, '');
    const [gpt, sovits] = same ? [this.#loadedGpt, this.#loadedSovits] : [];
    const baseRel = config.mode === 'local' ? BASE_WEIGHTS[config.version] : undefined;
    const installDir = config.installDir.replace(/\/+$/, '');
    const base = baseRel ? { gpt: `${installDir}/${baseRel.gpt}`, sovits: `${installDir}/${baseRel.sovits}` } : undefined;
    const next = {
      gpt: voice.gptWeights ?? (gpt ? base?.gpt : undefined),
      sovits: voice.sovitsWeights ?? (sovits ? base?.sovits : undefined),
    };
    return [
      ...(next.gpt && next.gpt !== gpt ? [['gpt', next.gpt] as const] : []),
      ...(next.sovits && next.sovits !== sovits ? [['sovits', next.sovits] as const] : []),
    ];
  }

  async isReadyFor(config: GptSovitsConfig, voice?: GptSovitsVoice): Promise<boolean> {
    if (this.#disposed || this.#starting) return false;
    const up = (this.managed && this.#ready) || (await this.probe(config.baseUrl));
    if (!up) return false;
    return this.#weightsFor(config, voice).length === 0;
  }

  async prepare(config: GptSovitsConfig, voice?: GptSovitsVoice): Promise<void> {
    await this.ensureRunning(config);
    if (voice && this.#weightsFor(config, voice).length > 0) {
      await this.enqueue('play', () => this.#syncWeights(config, voice));
    }
    this.touch(config.idleMinutes);
  }

  /** Start GPT-SoVITS and load the selected voice without synthesizing audio. */
  async prewarm(config: GptSovitsConfig, voice?: GptSovitsVoice): Promise<void> {
    await this.prepare(config, voice);
  }

  /** Alias used by classroom integrations that call all voice warm-up hooks alike. */
  async warmUp(config: GptSovitsConfig, voice?: GptSovitsVoice): Promise<void> {
    await this.prewarm(config, voice);
  }

  async ensureRunning(config: GptSovitsConfig): Promise<void> {
    if (this.#disposed) throw new GptSovitsError('cancelled');
    if (!isAllowedTtsUrl(config.baseUrl)) throw new GptSovitsError('not-configured', 'invalid GPT-SoVITS baseUrl');
    if (this.managed && this.#ready) {
      this.touch(config.idleMinutes);
      return;
    }
    if (await this.probe(config.baseUrl)) {
      this.#lastError = undefined;
      if (this.managed) this.#ready = true;
      this.touch(config.idleMinutes);
      return;
    }
    if (config.mode === 'remote') {
      this.#lastError = `cannot reach remote GPT-SoVITS at ${config.baseUrl}`;
      throw new GptSovitsError('offline', this.#lastError);
    }
    if (!isLoopbackUrl(config.baseUrl)) {
      throw new GptSovitsError('not-configured', 'local managed GPT-SoVITS must bind to loopback');
    }
    if (!this.#launcher) throw new GptSovitsError('not-configured', 'GPT-SoVITS is not reachable and local launch is unavailable');
    if (this.#starting) {
      await this.#starting;
      return;
    }
    this.#starting = this.#launch(config).finally(() => {
      this.#starting = null;
    });
    await this.#starting;
    this.touch(config.idleMinutes);
  }

  async #launch(config: GptSovitsConfig): Promise<void> {
    if (!config.command.trim()) {
      throw new GptSovitsError('not-configured', 'GPT-SoVITS launch command is required for local startup');
    }
    this.#lastError = undefined;
    this.#logs = [];
    this.#ready = false;
    this.#loadedGpt = undefined;
    this.#loadedSovits = undefined;
    this.#loadedUrl = config.baseUrl.replace(/\/+$/, '');
    this.#activeDevice = config.device === 'cuda' || config.device === 'mps' || config.device === 'cpu' ? config.device : 'cpu';
    const command = config.command;
    const launcher = this.#launcher!;
    const exitState: { reason: string | null } = { reason: null };
    const handle = await launcher.launch({
      command,
      installDir: config.installDir,
      env: {
        PYTHONUNBUFFERED: '1',
        ...(this.#activeDevice === 'mps' ? { PYTORCH_ENABLE_MPS_FALLBACK: '1' } : {}),
      },
      onLog: (chunk) => this.#appendLog(chunk),
    });
    this.#handle = handle;
    void handle.exited.then(({ code, signal }) => {
      if (this.#handle === handle) {
        this.#handle = null;
        this.#ready = false;
      }
      exitState.reason = signal ? `signal ${signal}` : `code ${code ?? 'unknown'}`;
      this.#appendLog(`[feiyu-grind] GPT-SoVITS exited (${exitState.reason})`);
    });

    const deadline = Date.now() + this.#startTimeoutMs;
    while (Date.now() < deadline) {
      if (this.#disposed) {
        await this.stop();
        throw new GptSovitsError('cancelled');
      }
      if (exitState.reason !== null) {
        this.#lastError = `GPT-SoVITS process exited (${exitState.reason})`;
        throw new GptSovitsError('failed', this.#lastError);
      }
      if (await this.probe(config.baseUrl)) {
        this.#lastError = undefined;
        this.#ready = true;
        return;
      }
      await new Promise((resolve) => window.setTimeout(resolve, this.#pollMs));
    }
    await this.stop();
    this.#lastError = `GPT-SoVITS did not become ready within ${Math.round(this.#startTimeoutMs / 1000)}s`;
    throw new GptSovitsError('busy', this.#lastError);
  }

  async stop(): Promise<void> {
    if (this.#idleTimer) {
      window.clearTimeout(this.#idleTimer);
      this.#idleTimer = null;
    }
    const handle = this.#handle;
    this.#handle = null;
    this.#ready = false;
    this.#activeDevice = undefined;
    this.#loadedGpt = undefined;
    this.#loadedSovits = undefined;
    if (handle && this.#launcher) await this.#launcher.stop(handle);
  }

  dispose(): void {
    if (this.#disposed) return;
    this.#disposed = true;
    if (this.#idleTimer) {
      window.clearTimeout(this.#idleTimer);
      this.#idleTimer = null;
    }
    const pending = this.#queue.splice(0);
    for (const item of pending) item.reject(new GptSovitsError('cancelled'));
    for (const controller of this.#inflight) controller.abort();
    this.#inflight.clear();
    void this.stop().catch(() => undefined);
    if (this.#launcher) void this.#launcher.stopAll().catch(() => undefined);
  }

  enqueue<T>(priority: QueuePriority, run: () => Promise<T>): Promise<T> {
    if (this.#disposed) return Promise.reject(new GptSovitsError('cancelled'));
    return new Promise<T>((resolve, reject) => {
      const item: QueueItem = {
        priority,
        run: run,
        resolve: resolve as (v: unknown) => void,
        reject,
      };
      if (priority === 'play') {
        const firstPrefetch = this.#queue.findIndex((queued) => queued.priority === 'prefetch');
        if (firstPrefetch >= 0) this.#queue.splice(firstPrefetch, 0, item);
        else this.#queue.push(item);
      } else {
        this.#queue.push(item);
      }
      this.#drain();
    });
  }

  #drain(): void {
    if (this.#runningTask) return;
    const next = this.#queue.shift();
    if (!next) return;
    this.#runningTask = true;
    void next.run().then(next.resolve, next.reject).finally(() => {
      this.#runningTask = false;
      this.#drain();
    });
  }

  async #syncWeights(config: GptSovitsConfig, voice: GptSovitsVoice, signal?: AbortSignal): Promise<void> {
    const root = config.baseUrl.replace(/\/+$/, '');
    if (this.#loadedUrl !== root) {
      this.#loadedUrl = root;
      this.#loadedGpt = undefined;
      this.#loadedSovits = undefined;
    }
    for (const [kind, path] of this.#weightsFor(config, voice)) {
      const reply = await this.#send({
        url: `${root}/set_${kind}_weights?weights_path=${encodeURIComponent(path)}`,
        method: 'GET',
        headers: this.#headers(config),
        timeoutMs: WEIGHT_TIMEOUT_MS,
        ...(signal ? { signal } : {}),
      });
      if (reply.status < 200 || reply.status >= 300) {
        throw new GptSovitsError('failed', `set_${kind}_weights failed (${reply.status})${detailOf(reply.text)}`);
      }
      if (kind === 'gpt') this.#loadedGpt = path;
      else this.#loadedSovits = path;
    }
  }

  async synthesize(
    config: GptSovitsConfig,
    voice: GptSovitsVoice,
    refAudioPath: string,
    text: string,
    locale: 'zh' | 'en',
    priority: QueuePriority = 'play',
    signal?: AbortSignal,
  ): Promise<Uint8Array> {
    if (!isAllowedTtsUrl(config.baseUrl)) throw new GptSovitsError('not-configured', 'invalid GPT-SoVITS baseUrl');
    if (!config.enabled && config.mode === 'remote') throw new GptSovitsError('not-configured', 'GPT-SoVITS is disabled');
    await this.ensureRunning(config);
    return this.enqueue(priority, async () => {
      if (this.#disposed || signal?.aborted) throw new GptSovitsError('cancelled');
      this.touch(config.idleMinutes);
      const controller = new AbortController();
      const onAbort = (): void => controller.abort();
      signal?.addEventListener('abort', onAbort, { once: true });
      this.#inflight.add(controller);
      try {
        await this.#syncWeights(config, voice, controller.signal);
        const root = config.baseUrl.replace(/\/+$/, '');
        const textLang = voice.textLang === 'auto' ? locale : voice.textLang;
        const isV4 = inferVoiceVersion(voice, config.version) === 'v4';
        const reply = await this.#send({
          url: `${root}/tts`,
          method: 'POST',
          headers: this.#headers(config, { 'content-type': 'application/json' }),
          body: JSON.stringify({
            text,
            text_lang: textLang,
            ref_audio_path: refAudioPath,
            prompt_text: voice.promptText,
            prompt_lang: voice.promptLang,
            media_type: 'wav',
            streaming_mode: false,
            ...(isV4 ? { sample_steps: 8 } : {}),
          }),
          timeoutMs: this.#synthTimeoutMs,
          signal: controller.signal,
        });
        if (reply.status === 429 || reply.status === 503) throw new GptSovitsError('busy', `HTTP ${reply.status}`);
        if (reply.status < 200 || reply.status >= 300) {
          throw new GptSovitsError('failed', `GPT-SoVITS HTTP ${reply.status}${detailOf(reply.text)}`);
        }
        const bytes = new Uint8Array(reply.arrayBuffer);
        const headerType = headerValue(reply.headers, 'content-type') ?? 'audio/wav';
        if (bytes.length < 44 || !looksLikeAudio(bytes, headerType)) throw new GptSovitsError('failed', 'empty audio response');
        this.touch(config.idleMinutes);
        return bytes;
      } catch (error) {
        if (error instanceof GptSovitsError) throw error;
        if (signal?.aborted || this.#disposed || isAbortReason(error)) throw new GptSovitsError('cancelled');
        if (error instanceof SpeechError && error.code === 'timeout') throw new GptSovitsError('timeout');
        if (isAbortReason(error)) throw new GptSovitsError('cancelled');
        throw new GptSovitsError('offline', 'could not reach GPT-SoVITS');
      } finally {
        signal?.removeEventListener('abort', onAbort);
        this.#inflight.delete(controller);
      }
    });
  }
}
