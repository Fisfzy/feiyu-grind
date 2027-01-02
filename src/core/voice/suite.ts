import { mkdir,readFile, rename, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

import { assertOutsideVault, createDesktopStoragePaths, type DesktopStoragePaths } from '../../contracts/paths';
import type { Locale } from '../model/lecture/types';
import type { LectureView,ToldLine } from '../model/lecture/types';
import { type AudioCacheLike,MemoryAudioCache } from './cache';
import { type CommunityLists,TtsCommunity } from './community';
import { VoiceConfigStore } from './configStore';
import type { HearWay } from './dictate';
import type { LocalAsrProvider } from './dictate';
import { Dictation } from './dictate';
import type { OpenMic } from './ear';
import type { EarOffer } from './ear';
import { earsFromDictation } from './ear';
import { type GptSovitsProcessLauncher,GptSovitsRuntime } from './gptsovits';
import type { SecretStorageLike } from './keys';
import { VoiceSecrets } from './keys';
import { LocalWhisperHttpProvider } from './localWhisper';
import { type PlayClipFn,VoiceSpeaker } from './playback';
import { FeynmanRetellSession } from './retellSession';
import { Speech } from './speech';
import { requestUrlTransport, type VoiceTransport } from './transport';
import type { OpenCapture } from './voiceController';
import { VoiceRecordingController } from './voiceController';

export interface VoicePrefs {
  readonly voice: string;
  readonly rate: number;
  readonly hearWay: 'local' | 'cloud';
  readonly hearWayExplicit: boolean;
  readonly diskCache: boolean;
}

export const DEFAULT_VOICE_PREFS: VoicePrefs = {
  voice: 'system',
  rate: 1,
  hearWay: 'local',
  hearWayExplicit: false,
  diskCache: false,
};

export interface VoiceSuiteOptions {
  readonly appSupportDir: string;
  readonly vaultBaseDir: string;
  readonly customStorageDir?: string | undefined;
  readonly secretStorage: SecretStorageLike | undefined;
  readonly transport?: VoiceTransport | undefined;
  readonly cache?: AudioCacheLike | undefined;
  readonly diskCacheFactory?: (() => AudioCacheLike) | undefined;
  readonly openCapture?: OpenCapture | undefined;
  readonly toWav?: ((bytes: Uint8Array) => Promise<Uint8Array>) | undefined;
  readonly openMic?: OpenMic | undefined;
  readonly canRecord?: (() => boolean) | undefined;
  readonly localAsrProvider?: LocalAsrProvider | undefined;
  readonly launcher?: GptSovitsProcessLauncher | undefined;
  readonly communityLists?: CommunityLists | undefined;
  readonly playClip?: PlayClipFn | undefined;
  readonly createAudio?: ((url: string) => HTMLAudioElement) | undefined;
  readonly locale?: Locale | undefined;
}

export class VoiceSuite {
  readonly paths: DesktopStoragePaths;
  readonly secrets: VoiceSecrets;
  readonly store: VoiceConfigStore;
  readonly runtime: GptSovitsRuntime;
  readonly speech: Speech;
  readonly dictation: Dictation;
  readonly community: TtsCommunity;
  readonly controller: VoiceRecordingController;
  readonly speaker: VoiceSpeaker;
  #prefs: VoicePrefs;
  #prefsPath: string;
  #disposed = false;
  #locale: Locale;
  #version = 0;
  #listeners = new Set<() => void>();

  constructor(options: VoiceSuiteOptions) {
    this.#locale = options.locale ?? 'zh';
    this.paths = createDesktopStoragePaths(options.appSupportDir, options.customStorageDir);
    for (const dir of [this.paths.ttsDir, this.paths.voicesDir, this.paths.communityVoicesDir, this.paths.gptSovitsDir, this.paths.ttsCacheDir]) {
      assertOutsideVault(dir, options.vaultBaseDir);
    }
    this.secrets = new VoiceSecrets(options.secretStorage);
    this.store = new VoiceConfigStore(
      {
        ttsDir: this.paths.ttsDir,
        voicesDir: this.paths.voicesDir,
        communityVoicesDir: this.paths.communityVoicesDir,
        gptSovitsDir: this.paths.gptSovitsDir,
      },
      this.secrets,
      options.vaultBaseDir,
    );
    this.#prefsPath = join(this.paths.ttsDir, 'voice-prefs.json');
    this.diskCacheFactory = options.diskCacheFactory;
    this.#prefs = { ...DEFAULT_VOICE_PREFS };
    const transport = options.transport ?? requestUrlTransport;
    this.runtime = new GptSovitsRuntime({
      transport,
      ...(options.launcher ? { launcher: options.launcher } : {}),
      apiKey: () => this.secrets.gptSovitsKey(),
    });
    this.speech = new Speech(this.secrets, {
      transport,
      store: this.store,
      runtime: this.runtime,
      cache: options.cache ?? this.memoryCache,
    });
    this.dictation = new Dictation(this.secrets, {
      transport,
      ...(options.localAsrProvider ? { localProvider: options.localAsrProvider } : {}),
      preferredWay: () => this.#prefs.hearWay,
      selectionMode: () => (this.#prefs.hearWayExplicit ? 'explicit' : 'auto'),
    });
    this.community = new TtsCommunity(transport, options.communityLists);
    this.controller = new VoiceRecordingController({
      openCapture: options.openCapture ?? missingCapture,
      toWav: options.toWav ?? (async (bytes) => bytes),
      dictation: this.dictation,
      preferredWay: () => (this.#prefs.hearWayExplicit ? this.#prefs.hearWay : undefined),
    });
    this.openMicImpl = options.openMic;
    this.toWavImpl = options.toWav;
    this.canRecordImpl = options.canRecord;
    this.speaker = new VoiceSpeaker({
      locale: () => this.#locale,
      choice: () => this.#prefs.voice,
      speech: this.speech,
      ...(options.playClip ? { playClip: options.playClip } : {}),
      ...(options.createAudio ? { createAudio: options.createAudio } : {}),
    });
  }

  get prefs(): VoicePrefs {
    return { ...this.#prefs };
  }

  get version(): number {
    return this.#version;
  }

  subscribe(listener: () => void): () => void {
    this.#listeners.add(listener);
    return () => {
      this.#listeners.delete(listener);
    };
  }

  notifyChanged(): void {
    if (this.#disposed) return;
    this.#version += 1;
    this.speaker.invalidate();
    for (const listener of [...this.#listeners]) listener();
  }

  async load(): Promise<this> {
    await this.store.open();
    try {
      const raw = JSON.parse(await readFile(this.#prefsPath, 'utf8')) as Partial<VoicePrefs>;
      const voice = typeof raw.voice === 'string' && raw.voice.length <= 200 ? raw.voice : DEFAULT_VOICE_PREFS.voice;
      const rate = typeof raw.rate === 'number' && raw.rate >= 0.5 && raw.rate <= 2 ? raw.rate : DEFAULT_VOICE_PREFS.rate;
      const hearWay: HearWay = raw.hearWay === 'cloud' ? 'cloud' : 'local';
      this.#prefs = {
        voice,
        rate,
        hearWay,
        hearWayExplicit: raw.hearWayExplicit === true,
        diskCache: raw.diskCache === true,
      };
    } catch {
      this.#prefs = { ...DEFAULT_VOICE_PREFS };
    }
    this.#applyDiskCache(this.#prefs.diskCache);
    return this;
  }

  #applyDiskCache(enabled: boolean): void {
    if (!this.diskCacheFactory) return;
    this.speech.setCache(enabled ? this.diskCacheFactory() : this.memoryCache);
  }

  async clearAudioCache(): Promise<void> {
    await this.speech.clearCache();
    this.memoryCache.clear();
    this.notifyChanged();
  }

  setLocale(locale: Locale): void {
    this.#locale = locale;
  }

  /** Replace the configured local Whisper provider after settings are edited. */
  refreshLocalWhisper(url: string | undefined, transport?: VoiceTransport): void {
    const clean = url?.trim() ?? '';
    this.dictation.setLocalProvider(
      clean
        ? new LocalWhisperHttpProvider({ baseUrl: clean, ...(transport ? { transport } : {}) })
        : undefined,
    );
  }

  async updatePrefs(patch: Partial<VoicePrefs>): Promise<VoicePrefs> {
    const candidate: VoicePrefs = { ...this.#prefs, ...patch };
    if (typeof candidate.voice !== 'string' || candidate.voice.length > 200) throw new Error('invalid voice choice');
    if (!Number.isFinite(candidate.rate) || candidate.rate < 0.5 || candidate.rate > 2) throw new Error('rate out of range');
    if (candidate.hearWay !== 'local' && candidate.hearWay !== 'cloud') throw new Error('invalid hear way');
    await mkdir(this.paths.ttsDir, { recursive: true, mode: 0o700 });
    await writeFile(`${this.#prefsPath}.part`, `${JSON.stringify(candidate, null, 2)}\n`, { mode: 0o600 });
    await rename(`${this.#prefsPath}.part`, this.#prefsPath);
    if (patch.diskCache !== undefined) this.#applyDiskCache(candidate.diskCache);
    this.#prefs = candidate;
    this.notifyChanged();
    return this.prefs;
  }

  getEars(): Promise<EarOffer> {
    const openMic = this.openMicImpl;
    if (!openMic) return Promise.resolve({ ears: [], lack: 'no-mic' });
    return earsFromDictation(this.dictation, openMic, this.#locale, {
      canRecord: this.canRecordImpl ? this.canRecordImpl() : true,
      ...(this.toWavImpl ? { toWav: this.toWavImpl } : {}),
    });
  }

  private readonly openMicImpl: OpenMic | undefined;
  private readonly canRecordImpl: (() => boolean) | undefined;
  private readonly toWavImpl: ((bytes: Uint8Array) => Promise<Uint8Array>) | undefined;
  private readonly diskCacheFactory: (() => AudioCacheLike) | undefined;
  private readonly memoryCache = new MemoryAudioCache();

  createRetellSession(input: {
    readonly lectureServiceTell: (lines: readonly ToldLine[]) => Promise<unknown>;
    readonly initialView?: LectureView | undefined;
    readonly onChange?: (() => void) | undefined;
  }): FeynmanRetellSession {
    return new FeynmanRetellSession({
      tell: input.lectureServiceTell,
      getEars: () => this.getEars(),
      speak: (text, onEnd, ahead) => {
        void this.speaker.speak(text, { onEnd, onFail: () => onEnd(), rate: this.#prefs.rate, ...(ahead ? { ahead } : {}) });
        return () => this.speaker.stop();
      },
      prefetch: (texts) => {
        if (this.speaker.prefetch) this.speaker.prefetch(texts);
        else this.speaker.prepare?.(texts);
      },
      ...(input.initialView ? { initialView: input.initialView } : {}),
      ...(input.onChange ? { onChange: input.onChange } : {}),
    });
  }

  dispose(): void {
    if (this.#disposed) return;
    this.#disposed = true;
    this.#listeners.clear();
    this.speaker.dispose();
    this.community.dispose();
    this.runtime.dispose();
    void this.controller.dispose();
    void this.speech.dispose();
  }
}

function missingCapture(): Promise<Awaited<ReturnType<OpenCapture>>> {
  return Promise.reject(new Error('Audio capture is not attached'));
}
