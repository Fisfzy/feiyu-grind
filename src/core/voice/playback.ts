import { asRead, asTingtingReads } from '../model/lecture/readings';
import { speechMs } from '../model/lecture/timing';
import type { Locale } from '../model/lecture/types';
import { parseVoiceChoice } from '../model/tts';
import type { AudioClip } from './cache';
import { synthesizeSapi } from './sapiVoice';

export interface SpeakOptions {
  readonly rate: number;
  readonly from?: number | undefined;
  readonly onStart: () => void;
  readonly onProgress: (index: number) => void;
  readonly onEnd: () => void;
  readonly onFail: () => void;
}

export interface Voice {
  readonly silent: boolean;
  readonly prefetchCount?: number | undefined;
  speak(text: string, options: SpeakOptions): () => void;
  prepare?(texts: readonly string[]): void;
  prefetch?(texts: readonly string[]): void;
  /** Start a selected local service in the background without synthesizing a clip. */
  prewarm?(): Promise<void>;
  warmUp?(): Promise<void>;
  markWarmed?(): void;
  dispose?(): void;
}

export const silentVoice: Voice = {
  silent: true,
  speak(text, { rate, from = 0, onStart, onEnd }) {
    const start = window.setTimeout(onStart, 0);
    const end = window.setTimeout(onEnd, speechMs(text.slice(from), rate));
    return () => {
      window.clearTimeout(start);
      window.clearTimeout(end);
    };
  },
};

export function stoppedAt(text: string, heard: number, ms: number, rate: number): number {
  let at = heard > 0 ? heard : Math.max(0, Math.floor(text.length * Math.min(1, ms / speechMs(text, rate))) - 2);
  while (at > 0 && /[A-Za-z0-9.]/.test(text[at] ?? '') && /[A-Za-z0-9.]/.test(text[at - 1]!)) at -= 1;
  return at;
}

export interface UtteranceLike {
  text: string;
  voice?: unknown;
  lang: string;
  rate: number;
  volume: number;
  onstart: (() => void) | null;
  onboundary: ((e: { charIndex: number }) => void) | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
}

export interface SynthVoiceLike {
  readonly name: string;
  readonly lang: string;
  readonly localService: boolean;
  readonly default: boolean;
}

export interface SynthLike {
  getVoices(): SpeechSynthesisVoice[];
  speak(u: SpeechSynthesisUtterance): void;
  cancel(): void;
  resume?(): void;
  addEventListener?(type: string, fn: () => void): void;
  removeEventListener?(type: string, fn: () => void): void;
  readonly speaking: boolean;
  readonly pending: boolean;
  readonly paused: boolean;
}

function defaultSynth(): SynthLike | undefined {
  return (window as { speechSynthesis?: SynthLike }).speechSynthesis;
}

function defaultUtteranceCtor(): (new (text: string) => SpeechSynthesisUtterance) | undefined {
  return (window as { SpeechSynthesisUtterance?: new (text: string) => SpeechSynthesisUtterance }).SpeechSynthesisUtterance;
}

export function warmVoices(onChange: () => void): () => void {
  const synth = defaultSynth();
  if (!synth?.addEventListener) return () => undefined;
  synth.getVoices();
  synth.addEventListener('voiceschanged', onChange);
  return () => synth.removeEventListener?.('voiceschanged', onChange);
}

const NOVELTY = /albert|bad news|bahh|bells|boing|bubbles|cellos|good news|jester|organ|superstar|trinoids|whisper|wobble|zarvox|eddy|flo|grandma|grandpa|reed|rocko|sandy|shelley|fred|junior|kathy|ralph/i;
const GOOD = /premium|enhanced|优化|高音质|增强|高品質|增強/i;
const langOf = (lang: string): string => lang.replace('_', '-').toLowerCase();

async function localVoices(synth: SynthLike, waitMs = 1500): Promise<SpeechSynthesisVoice[]> {
  const read = (): SpeechSynthesisVoice[] => synth.getVoices().filter((voice) => voice.localService);
  for (let waited = 0; waited < waitMs && read().length === 0; waited += 100) {
    await new Promise((done) => window.setTimeout(done, 100));
  }
  return read();
}

export function pickVoice<T extends { readonly lang: string; readonly name: string; readonly default: boolean }>(
  voices: readonly T[],
  locale: Locale,
): T | undefined {
  const score = (voice: T): number => {
    const code = langOf(voice.lang);
    if (!code.startsWith(locale)) return -1;
    const region = locale === 'zh' ? /^zh-(cn|hans)/.test(code) : code === 'en-us';
    return (region ? 8 : 0) + (GOOD.test(voice.name) ? 4 : 0) + (NOVELTY.test(voice.name) ? 0 : 2) + (voice.default ? 1 : 0);
  };
  return [...voices].sort((a, b) => score(b) - score(a)).find((voice) => score(voice) >= 0);
}

export async function listVoices(locale: Locale): Promise<{ name: string; good: boolean }[]> {
  const synth = defaultSynth();
  if (!synth) return [];
  const names = (await localVoices(synth))
    .filter((voice) => langOf(voice.lang).startsWith(locale) && !NOVELTY.test(voice.name))
    .map(({ name }) => ({ name, good: GOOD.test(name) }));
  return [...new Map(names.map((voice) => [voice.name, voice])).values()].sort((a, b) => Number(b.good) - Number(a.good));
}

const START_MS = 2500;
const WAKE_MS = 20_000;
const AWAKE_MS = 8_000;
const inMouth = new Set<SpeechSynthesisUtterance>();
let waking: SpeechSynthesisUtterance | undefined;

export async function systemVoice(locale: Locale, name?: string): Promise<Voice | undefined> {
  const synth = defaultSynth();
  const UtteranceCtor = defaultUtteranceCtor();
  if (!synth || !UtteranceCtor) return undefined;
  const voices = await localVoices(synth);
  const chosen = voices.find((voice) => voice.name === name && langOf(voice.lang).startsWith(locale)) ?? pickVoice(voices, locale);
  if (!chosen) return undefined;
  const isTingting = /ting-?ting|婷婷/i.test(chosen.name);
  let tells: boolean | undefined;
  return {
    silent: false,
    speak(whole, { rate, from = 0, onStart, onProgress, onEnd, onFail }) {
      const sliced = whole.slice(from);
      const text = isTingting ? asTingtingReads(sliced) : sliced;
      let stop = (): void => {};
      const attempt = (again: boolean): void => {
        const utterance = new UtteranceCtor(text);
        utterance.voice = chosen;
        utterance.lang = chosen.lang;
        utterance.rate = Math.max(0.5, Math.min(2, rate));
        inMouth.add(utterance);
        let live = true;
        let opened = false;
        let loud = false;
        let heard = -1;
        let beats = 0;
        let gap = 0;
        let last = 0;
        let since = 0;
        let stuck: number = window.setTimeout(() => undefined, 0);
        window.clearTimeout(stuck);
        let idle: number | undefined;
        const settle = (run: () => void) => () => {
          if (!live) return;
          live = false;
          window.clearTimeout(stuck);
          if (idle !== undefined) window.clearInterval(idle);
          inMouth.delete(utterance);
          run();
        };
        const silentSoFar = settle(() => {
          if (again) attempt(false);
          else onFail();
        });
        const waitTurn = (rounds: number): void => {
          stuck = window.setTimeout(() => {
            if (synth.speaking && rounds > 0) waitTurn(rounds - 1);
            else silentSoFar();
          }, START_MS);
        };
        waitTurn(tells === undefined ? WAKE_MS / START_MS : 1);
        const watchEnd = (): void => {
          window.clearTimeout(stuck);
          const remaining = text.slice(Math.max(0, heard));
          const longest = Math.max(8_000, 3000 + 3 * speechMs(remaining, rate));
          const limit = beats < 3 ? longest : Math.min(longest, Math.max(5_000, 4 * gap));
          stuck = window.setTimeout(settle(() => {
            synth.cancel();
            onFail();
          }), limit);
        };
        const begin = (): void => {
          if (loud) return;
          loud = true;
          last = Date.now();
          watchEnd();
          onStart();
        };
        const finish = (): void => {
          if (!loud) onStart();
          onEnd();
        };
        const open = (): void => {
          if (!live || opened) return;
          opened = true;
          since = Date.now();
          window.clearTimeout(stuck);
          if (tells === false) begin();
          else stuck = window.setTimeout(settle(() => {
            synth.cancel();
            onFail();
          }), tells ? AWAKE_MS : WAKE_MS);
          let rests = 0;
          idle = window.setInterval(() => {
            rests = synth.speaking === false && !synth.pending ? rests + 1 : 0;
            if (rests < 2) return;
            const most = heard >= 0 ? text.length - heard <= 4 : !tells && Date.now() - since >= 0.6 * speechMs(text, rate);
            settle(most ? finish : onFail)();
          }, 500);
        };
        utterance.onstart = open;
        utterance.onboundary = (event: SpeechSynthesisEvent) => {
          if (!live) return;
          tells = true;
          open();
          begin();
          const charIndex = event.charIndex;
          if (!Number.isInteger(charIndex) || charIndex <= heard || charIndex > text.length) return;
          heard = charIndex;
          beats += 1;
          gap = Math.max(gap, Date.now() - last);
          last = Date.now();
          watchEnd();
          onProgress(from + charIndex);
        };
        utterance.onend = settle(() => {
          if (opened) {
            tells ??= false;
            finish();
          } else onFail();
        });
        utterance.onerror = settle(onFail);
        stop = settle(() => synth.cancel());
        if (!again || (!waking && (synth.speaking !== false || synth.pending))) synth.cancel();
        if (synth.paused) synth.resume?.();
        synth.speak(utterance);
      };
      attempt(true);
      return () => stop();
    },
    dispose() {
      synth.cancel();
      for (const u of inMouth) {
        u.onstart = null;
        u.onboundary = null;
        u.onend = null;
        u.onerror = null;
      }
      inMouth.clear();
      waking = undefined;
    },
  };
}

export async function wakeVoice(locale: Locale, choice: string): Promise<void> {
  const synth = defaultSynth();
  const UtteranceCtor = defaultUtteranceCtor();
  if (!synth || !UtteranceCtor || navigator.userActivation?.hasBeenActive === false) return;
  const voices = await localVoices(synth);
  const voice = voices.find((v) => choice.startsWith('system:') && v.name === choice.slice(7)) ?? pickVoice(voices, locale);
  if (!voice || synth.speaking || synth.pending) return;
  const word = new UtteranceCtor(locale === 'zh' ? '好' : 'OK');
  word.voice = voice;
  word.lang = voice.lang;
  word.volume = 0;
  const release = (): void => {
    inMouth.delete(word);
    if (waking === word) waking = undefined;
  };
  word.onend = release;
  word.onerror = release;
  inMouth.add(word);
  waking = word;
  synth.speak(word);
}

export const steady = (voice: Voice, onLost: () => void): Voice => {
  let worked = false;
  let missed = 0;
  let restUntil = 0;
  return {
    silent: voice.silent,
    ...(voice.prefetchCount !== undefined ? { prefetchCount: voice.prefetchCount } : {}),
    ...(voice.prewarm ? { prewarm: () => voice.prewarm!() } : {}),
    ...(voice.warmUp ? { warmUp: () => voice.warmUp!() } : {}),
    ...(voice.prefetch ? { prefetch: (texts: readonly string[]) => voice.prefetch!(texts) } : {}),
    ...(voice.markWarmed ? { markWarmed: () => voice.markWarmed!() } : {}),
    prepare: (texts) => {
      if (Date.now() >= restUntil) voice.prepare?.(texts);
    },
    speak(text, options) {
      const { rate, from: first = 0 } = options;
      let live = true;
      let stop = (): void => {};
      let begun = false;
      let again = true;
      const onStart = (): void => {
        if (!begun) {
          begun = true;
          options.onStart();
        }
      };
      const quietly = (from: number): void => {
        stop = silentVoice.speak(text, { ...options, from, onStart });
      };
      const go = (from: number): void => {
        let since: number | undefined;
        let heard = from;
        stop = voice.speak(text, {
          ...options,
          from,
          onStart: () => {
            worked = true;
            since ??= Date.now();
            onStart();
          },
          onProgress: (at) => {
            heard = Math.max(heard, at);
            options.onProgress(at);
          },
          onEnd: () => {
            missed = 0;
            options.onEnd();
          },
          onFail: () => {
            if (!live) return;
            if (!worked) {
              options.onFail();
              return;
            }
            const at = since === undefined ? from : heard > from ? stoppedAt(text, heard, 0, rate) : from + stoppedAt(text.slice(from), 0, Date.now() - since, rate);
            if (since !== undefined && text.length - at <= 3) {
              missed = 0;
              options.onEnd();
              return;
            }
            if (again) {
              again = false;
              if (since !== undefined) {
                go(at);
                return;
              }
              const timer = window.setTimeout(() => go(at), 300);
              stop = () => window.clearTimeout(timer);
              return;
            }
            missed += 1;
            if (missed >= 3) {
              restUntil = Date.now() + (missed - 3 === 0 ? 30_000 : 90_000);
              if (missed === 3) onLost();
            }
            quietly(at);
          },
        });
      };
      if (Date.now() < restUntil) quietly(first);
      else go(first);
      return () => {
        live = false;
        stop();
      };
    },
    dispose: () => voice.dispose?.(),
  };
};

export type CloudProblem = 'no-account' | 'no-balance' | 'not-configured' | 'busy' | 'offline' | 'failed' | 'timeout' | 'cancelled' | 'lost';
export type RemoteStatus = 'starting' | 'ready';
export type FaultSource = 'cloud' | 'gptsovits' | 'openai' | 'system';

export type PlayClipFn = (
  clip: AudioClip,
  text: string,
  options: SpeakOptions,
  callbacks: { readonly onStart: () => void; readonly onFail: () => void },
) => () => void;

export interface RemoteVoiceOptions {
  readonly synthesize: (text: string, options: { priority: 'play' | 'prefetch'; signal?: AbortSignal }) => Promise<AudioClip>;
  readonly backup?: Voice | undefined;
  readonly onTrouble: (problem: CloudProblem, detail?: string) => void;
  readonly onFaultSource?: ((source: FaultSource) => void) | undefined;
  readonly faultSource?: FaultSource | undefined;
  readonly onStatus?: ((status: RemoteStatus) => void) | undefined;
  readonly isGptSovits?: boolean | undefined;
  readonly warmed?: boolean | undefined;
  /** The endpoint is a local/LAN synthesizer rather than a relay. */
  readonly here?: boolean | undefined;
  /** Number of lines to prepare ahead. Local GPU services use twelve. */
  readonly prefetchCount?: number | undefined;
  /** Serialize prefetch work so it never contends with a single local GPU. */
  readonly serialPrefetch?: boolean | undefined;
  /** Start a selected local service without synthesizing a clip. */
  readonly prewarm?: (() => Promise<void>) | undefined;
  readonly alone?: boolean | undefined;
  readonly playClip?: PlayClipFn | undefined;
  readonly createAudio?: ((url: string) => HTMLAudioElement) | undefined;
}

const WAIT_MS = 12_000;
const WAIT_OWN_MS = 25_000;
const WAIT_AGAIN_MS = 4_000;
const GPTSOVITS_COLD_MS = 95_000;
const GPTSOVITS_WARM_MS = 25_000;
const GPTSOVITS_AGAIN_MS = 10_000;
const RESTS_MS = [15_000, 60_000] as const;
const KEEP = 64;
const STALL_MS = 4_000;

const defaultPlayClip = (createAudio?: (url: string) => HTMLAudioElement): PlayClipFn => (clip, text, options, callbacks) => {
  const bytes = new Uint8Array(clip.audio.buffer, clip.audio.byteOffset, clip.audio.byteLength);
  const blob = new Blob([bytes as unknown as BlobPart], { type: clip.contentType });
  const url = URL.createObjectURL(blob);
  const audio = createAudio ? createAudio(url) : new Audio(url);
  let live = true;
  let frame: number | undefined;
  audio.playbackRate = options.rate;
  audio.onloadedmetadata = () => {
    audio.playbackRate = options.rate;
    if ((options.from ?? 0) > 0 && Number.isFinite(audio.duration) && audio.duration > 0) {
      audio.currentTime = ((options.from ?? 0) / Math.max(1, text.length)) * audio.duration;
    }
  };
  const cleanup = (): void => {
    live = false;
    if (frame !== undefined) window.clearInterval(frame);
    audio.onplaying = null;
    audio.onended = null;
    audio.onerror = null;
    audio.onloadedmetadata = null;
    audio.pause();
    audio.src = '';
    URL.revokeObjectURL(url);
  };
  let seen = -1;
  let still = 0;
  audio.onplaying = () => {
    if (!live) return;
    // `playing` fires again after a pause/resume. One sentence owns one progress loop.
    audio.onplaying = null;
    audio.playbackRate = options.rate;
    callbacks.onStart();
    options.onStart();
    frame = window.setInterval(() => {
      if (!live) return;
      if (audio.duration > 0 && Number.isFinite(audio.duration)) {
        options.onProgress(Math.floor((audio.currentTime / audio.duration) * text.length));
      }
      still = audio.currentTime === seen ? still + 250 : 0;
      seen = audio.currentTime;
      if (still > 0 && still < STALL_MS && audio.paused && !audio.ended) {
        void Promise.resolve(audio.play()).catch(() => undefined);
      }
      if (still >= STALL_MS && !audio.ended) {
        cleanup();
        callbacks.onFail();
      }
    }, 250);
  };
  audio.onended = () => {
    if (!live) return;
    cleanup();
    options.onEnd();
  };
  audio.onerror = () => {
    if (!live) return;
    cleanup();
    callbacks.onFail();
  };
  void Promise.resolve(audio.play()).catch(() => {
    if (!live) return;
    cleanup();
    callbacks.onFail();
  });
  return () => {
    if (live) cleanup();
  };
};

export function remoteVoice(choice: string, options: RemoteVoiceOptions): Voice {
  const isGptSovits = options.isGptSovits ?? choice.startsWith('gptsovits:');
  const clips = new Map<string, Promise<AudioClip>>();
  const controllers = new Map<string, AbortController>();
  let warmed = options.warmed ?? !isGptSovits;
  const prefetchQueue: string[] = [];
  let prefetching = false;
  let pendingPlays = 0;
  let prefetchTimer: number | undefined;
  let broken = false;
  let missed = 0;
  let restUntil = 0;
  let disposed = false;
  const activeStops = new Set<() => void>();
  const inLine = isGptSovits || options.here === true;
  const ahead = options.here === true ? 12 : options.prefetchCount ?? (inLine ? 12 : 2);
  const serialPrefetch = options.serialPrefetch ?? inLine;
  const off = (): boolean => disposed || broken || Date.now() < restUntil;
  const play = options.playClip ?? defaultPlayClip(options.createAudio);
  const faultSource: FaultSource = options.faultSource ?? (isGptSovits ? 'gptsovits' : choice.startsWith('openai:') ? 'openai' : 'cloud');

  const load = (text: string, priority: 'play' | 'prefetch'): Promise<AudioClip> => {
    const known = clips.get(text);
    if (known) return known;
    const controller = new AbortController();
    const next = options.synthesize(text, { priority, signal: controller.signal });
    clips.set(text, next);
    controllers.set(text, controller);
    next.catch(() => {
      if (clips.get(text) === next) clips.delete(text);
    });
    for (const [old] of clips) {
      if (clips.size <= KEEP) break;
      clips.delete(old);
      controllers.get(old)?.abort();
      controllers.delete(old);
    }
    return next;
  };

  const drainPrefetch = (): void => {
    if (prefetching || pendingPlays > 0 || off() || (serialPrefetch && !warmed)) return;
    while (prefetchQueue.length > 0) {
      const next = prefetchQueue.shift()!;
      if (clips.has(next)) continue;
      prefetching = true;
      void load(next, 'prefetch').then(
        () => {
          prefetching = false;
          drainPrefetch();
        },
        () => {
          prefetching = false;
        },
      );
      return;
    }
  };

  const schedulePrefetch = (): void => {
    if (prefetchTimer !== undefined) window.clearTimeout(prefetchTimer);
    if (off() || (serialPrefetch && !warmed) || prefetchQueue.length === 0) return;
    prefetchTimer = window.setTimeout(() => {
      prefetchTimer = undefined;
      drainPrefetch();
    }, 280);
  };

  const voice: Voice = {
    silent: false,
    prefetchCount: ahead,
    prefetch: (texts) => {
      voice.prepare?.(texts);
    },
    ...(options.prewarm ? (() => {
      const warm = async (): Promise<void> => {
        try {
          await options.prewarm!();
        } catch {
          // Classroom entry must remain non-blocking. Playback will retry with its normal error path.
          return;
        }
        warmed = true;
        schedulePrefetch();
      };
      return { prewarm: warm, warmUp: warm };
    })() : {}),
    markWarmed: () => {
      warmed = true;
      schedulePrefetch();
    },
    prepare: (texts) => {
      if (off()) return;
      const batch = texts.slice(0, ahead);
      if (!serialPrefetch) {
        for (const text of batch) load(text, 'prefetch').catch(() => undefined);
        return;
      }
      prefetchQueue.length = 0;
      for (const text of batch) if (!clips.has(text) && !prefetchQueue.includes(text)) prefetchQueue.push(text);
      schedulePrefetch();
    },
    speak(text, asked) {
      if (prefetchTimer !== undefined) {
        window.clearTimeout(prefetchTimer);
        prefetchTimer = undefined;
      }
      let at = asked.from ?? 0;
      let begun = false;
      const inner: SpeakOptions = {
        ...asked,
        onStart: () => {
          if (!begun) {
            begun = true;
            asked.onStart();
          }
        },
        onProgress: (index) => {
          at = Math.max(at, index);
          asked.onProgress(index);
        },
      };
      const instead = (): (() => void) => {
        if (options.backup && !options.alone) {
          options.onFaultSource?.('system');
          return options.backup.speak(text, { ...inner, from: at > 0 ? stoppedAt(text, at, 0, inner.rate) : 0 });
        }
        options.onFaultSource?.(faultSource);
        inner.onFail();
        return () => {};
      };
      if (off()) return instead();
      let stopCurrent = (): void => {};
      let live = true;
      let given = false;
      let notifiedStarting = false;
      const cold = isGptSovits && !warmed;
      let hintTimer: number | undefined;
      const clearStatus = (): void => {
        if (hintTimer !== undefined) window.clearTimeout(hintTimer);
        if (notifiedStarting) {
          notifiedStarting = false;
          options.onStatus?.('ready');
        }
      };
      if (cold) {
        hintTimer = window.setTimeout(() => {
          if (live && !given) {
            notifiedStarting = true;
            options.onStatus?.('starting');
          }
        }, 1500);
      }
      const giveUp = (problem: string, detail?: string): void => {
        if (!live || given || disposed) return;
        given = true;
        window.clearTimeout(late);
        clearStatus();
        stopCurrent();
        activeStops.delete(entryStop);
        const known: CloudProblem =
          (['no-account', 'no-balance', 'not-configured', 'busy', 'offline', 'timeout', 'cancelled'] as const).find((one) => one === problem) ?? 'failed';
        broken = known === 'no-account' || known === 'no-balance' || known === 'not-configured';
        missed += 1;
        if (missed > 1 || cold) restUntil = Date.now() + RESTS_MS[cold ? RESTS_MS.length - 1 : Math.min(missed - 2, RESTS_MS.length - 1)]!;
        if (known !== 'cancelled' && (broken || missed === 1)) options.onTrouble(known, detail);
        if (known === 'cancelled') inner.onFail();
        else stopCurrent = instead();
      };
      const patience = isGptSovits
        ? missed > 0 ? GPTSOVITS_AGAIN_MS : cold ? GPTSOVITS_COLD_MS : GPTSOVITS_WARM_MS
        : missed > 0 ? WAIT_AGAIN_MS : choice.startsWith('openai:') ? WAIT_OWN_MS : WAIT_MS;
      const late = window.setTimeout(() => giveUp('busy'), patience);
      const needsTrack = serialPrefetch && !clips.has(text);
      if (needsTrack) pendingPlays += 1;
      const fetched = (): void => {
        if (!needsTrack) return;
        pendingPlays = Math.max(0, pendingPlays - 1);
        if (pendingPlays === 0 && warmed) schedulePrefetch();
      };
      load(text, 'play').then(
        (clip) => {
          fetched();
          if (!live || given || disposed) return;
          clearStatus();
          stopCurrent = play(clip, text, inner, {
            onStart: () => {
              window.clearTimeout(late);
              warmed = true;
              if (missed > 0) options.onStatus?.('ready');
              missed = 0;
              schedulePrefetch();
            },
            onFail: () => giveUp('failed', 'audio playback failed'),
          });
          activeStops.add(entryStop);
        },
        (error: unknown) => {
          fetched();
          const code = (error as { code?: string } | undefined)?.code ?? 'failed';
          giveUp(code, error instanceof Error ? error.message : undefined);
        },
      );
      const entryStop = (): void => {
        live = false;
        window.clearTimeout(late);
        clearStatus();
        stopCurrent();
        activeStops.delete(entryStop);
      };
      return entryStop;
    },
    dispose: () => {
      disposed = true;
      if (prefetchTimer !== undefined) window.clearTimeout(prefetchTimer);
      for (const controller of controllers.values()) controller.abort();
      controllers.clear();
      for (const stop of [...activeStops]) stop();
      activeStops.clear();
      clips.clear();
      prefetchQueue.length = 0;
      options.backup?.dispose?.();
    },
  };
  return voice;
}

export interface ChosenVoiceDeps {
  readonly speech?: SpeechLike | undefined;
  readonly onStatus?: ((status: RemoteStatus) => void) | undefined;
  readonly onFaultSource?: ((source: FaultSource) => void) | undefined;
  readonly playClip?: PlayClipFn | undefined;
  readonly createAudio?: ((url: string) => HTMLAudioElement) | undefined;
  readonly warmed?: boolean | undefined;
  readonly here?: boolean | undefined;
  readonly prewarm?: (() => Promise<void>) | undefined;
  readonly alone?: boolean | undefined;
  readonly isGptSovits?: boolean | undefined;
}

interface SpeechLike {
  speakChoice(text: string, voice: string, options: { locale?: 'zh' | 'en'; priority?: 'play' | 'prefetch'; signal?: AbortSignal }): Promise<AudioClip>;
  prefetchPolicy?(voice: string): Promise<{ readonly count: number; readonly serial: boolean }>;
  prewarm?(voice: string): Promise<void>;
}

export async function chosenVoice(
  locale: Locale,
  choice: string,
  onTrouble: (problem: CloudProblem, detail?: string) => void,
  deps: ChosenVoiceDeps = {},
): Promise<Voice | undefined> {
  const parsed = parseVoiceChoice(choice);
  const alone = deps.alone === true;
  const system = alone && parsed.provider !== 'system' ? undefined : await systemVoice(locale, parsed.provider === 'system' ? parsed.name : undefined);
  // Speech applies model-specific readings after resolving the saved choice.
  // Only the system voice (including fallback) gets the generic substitutions here.
  const own = system && locale === 'zh'
    ? { ...system, speak: (text: string, opts: SpeakOptions) => system.speak(asRead(text), opts) }
    : system;
  let found: Voice | undefined;
  if (parsed.provider === 'system') found = own;
  else if (parsed.provider === 'sapi') {
    found = remoteVoice(choice, {
      synthesize: async (text, opts) => ({
        audio: await synthesizeSapi(text, parsed.name, opts.signal ? { signal: opts.signal } : {}),
        contentType: 'audio/wav',
      }),
      ...(own ? { backup: own } : {}),
      onTrouble,
      ...(deps.onStatus ? { onStatus: deps.onStatus } : {}),
      ...(deps.onFaultSource ? { onFaultSource: deps.onFaultSource } : {}),
      ...(deps.warmed !== undefined ? { warmed: deps.warmed } : {}),
      here: true,
      prefetchCount: 2,
      serialPrefetch: false,
      ...(alone ? { alone } : {}),
      ...(deps.playClip ? { playClip: deps.playClip } : {}),
      ...(deps.createAudio ? { createAudio: deps.createAudio } : {}),
    });
  }
  else if (deps.speech) {
    const speech = deps.speech;
    let policy: { readonly count: number; readonly serial: boolean } | undefined;
    if (speech.prefetchPolicy) {
      try {
        policy = await speech.prefetchPolicy(choice);
      } catch {
        // Policy lookup must never prevent the selected voice from playing.
      }
    }
    found = remoteVoice(choice, {
      synthesize: (text, opts) => speech.speakChoice(text, choice, { locale, priority: opts.priority, ...(opts.signal ? { signal: opts.signal } : {}) }),
      ...(own ? { backup: own } : {}),
      onTrouble,
      ...(deps.onStatus ? { onStatus: deps.onStatus } : {}),
      ...(deps.onFaultSource ? { onFaultSource: deps.onFaultSource } : {}),
      ...(deps.warmed !== undefined ? { warmed: deps.warmed } : {}),
      ...(deps.here !== undefined ? { here: deps.here } : {}),
      ...(policy ? { prefetchCount: policy.count, serialPrefetch: policy.serial } : {}),
      ...(deps.prewarm ? { prewarm: deps.prewarm } : speech.prewarm ? { prewarm: () => speech.prewarm!(choice) } : {}),
      isGptSovits: deps.isGptSovits ?? choice.startsWith('gptsovits:'),
      ...(alone ? { alone } : {}),
      ...(deps.playClip ? { playClip: deps.playClip } : {}),
      ...(deps.createAudio ? { createAudio: deps.createAudio } : {}),
    });
  } else found = undefined;
  return found && (alone ? found : steady(found, () => onTrouble('lost')));
}

/** Single-owner speaker: starting a new sentence or disposing never overlaps previous audio. */
export class VoiceSpeaker {
  private currentStop: (() => void) | undefined;
  private generation = 0;
  private voice: Voice | undefined;
  private voiceKey: string | undefined;
  private disposed = false;

  constructor(
    private readonly options: {
      readonly locale: () => Locale;
      readonly choice: () => string;
      readonly speech: SpeechLike;
      readonly onTrouble?: ((problem: CloudProblem, detail?: string, source?: FaultSource) => void) | undefined;
      readonly onStatus?: ((status: RemoteStatus) => void) | undefined;
      readonly playClip?: PlayClipFn | undefined;
      readonly createAudio?: ((url: string) => HTMLAudioElement) | undefined;
    },
  ) {}

  /** Prepare upcoming sentences on the currently selected voice. */
  prepare(texts: readonly string[]): void {
    this.voice?.prepare?.(texts);
  }

  prefetch(texts: readonly string[]): void {
    this.prepare(texts);
  }

  /** Drop cached voice instance so the next call re-resolves updated config or credentials. */
  invalidate(): void {
    const prev = this.voice;
    this.voice = undefined;
    this.voiceKey = undefined;
    prev?.dispose?.();
  }

  private async ensureVoice(locale: Locale, choice: string): Promise<Voice | undefined> {
    const key = `${locale}\0${choice}`;
    if (this.voice && this.voiceKey === key) return this.voice;
    this.invalidate();
    const generation = this.generation;
    const voice = await chosenVoice(locale, choice, (problem, detail) => {
      this.options.onTrouble?.(problem, detail);
    }, {
      speech: this.options.speech,
      ...(this.options.onStatus ? { onStatus: this.options.onStatus } : {}),
      ...(this.options.playClip ? { playClip: this.options.playClip } : {}),
      ...(this.options.createAudio ? { createAudio: this.options.createAudio } : {}),
    });
    if (generation !== this.generation || this.disposed) {
      voice?.dispose?.();
      return undefined;
    }
    if (!voice) return undefined;
    this.voice = voice;
    this.voiceKey = key;
    return voice;
  }

  /** Warm the selected GPT-SoVITS service without producing a clip. */
  async prewarm(): Promise<boolean> {
    if (this.disposed) return false;
    const voice = await this.ensureVoice(this.options.locale(), this.options.choice());
    if (!voice?.prewarm) return false;
    try {
      await voice.prewarm();
      return true;
    } catch {
      return false;
    }
  }

  async warmUp(): Promise<boolean> {
    return this.prewarm();
  }

  async speak(
    text: string,
    callbacks: {
      readonly onStart?: () => void;
      readonly onEnd?: () => void;
      readonly onFail?: (problem?: string) => void;
      readonly rate?: number;
      readonly ahead?: string | undefined;
    } = {},
  ): Promise<boolean> {
    this.stop();
    if (this.disposed) return false;
    const voice = await this.ensureVoice(this.options.locale(), this.options.choice());
    if (this.disposed || !voice) {
      callbacks.onFail?.('not-configured');
      return false;
    }
    let ended = false;
    this.currentStop = voice.speak(text, {
      rate: callbacks.rate ?? 1,
      onStart: () => {
        if (callbacks.ahead) voice.prepare?.([callbacks.ahead]);
        callbacks.onStart?.();
      },
      onProgress: () => undefined,
      onEnd: () => {
        if (ended || this.disposed) return;
        ended = true;
        this.currentStop = undefined;
        callbacks.onEnd?.();
      },
      onFail: () => {
        if (ended || this.disposed) return;
        ended = true;
        this.currentStop = undefined;
        callbacks.onFail?.('failed');
      },
    });
    return true;
  }

  stop(): void {
    this.generation += 1;
    const stop = this.currentStop;
    this.currentStop = undefined;
    stop?.();
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.stop();
    this.invalidate();
  }
}
