import { speechMs } from '../core/model/lecture/timing';
import type { Locale } from '../core/model/lecture/types';
import { chosenVoice, wakeVoice, warmVoices } from '../core/voice/playback';

export { wakeVoice, warmVoices };

export interface SpeakOptions {
  readonly rate: number;
  readonly from?: number;
  readonly onStart: () => void;
  readonly onProgress: (index: number) => void;
  readonly onEnd: () => void;
  readonly onFail: () => void;
}

/** T32 voice services can inject cloud TTS or recorded audio by implementing this interface. */
export interface Voice {
  readonly silent: boolean;
  readonly prefetchCount?: number | undefined;
  speak(text: string, options: SpeakOptions): () => void;
  prepare?(texts: readonly string[]): void;
  prefetch?(texts: readonly string[]): void;
  prewarm?(): Promise<void>;
  warmUp?(): Promise<void>;
  markWarmed?(): void;
  dispose?(): void;
}

/** Ask a voice service to start in the background. Startup failures stay with the caller. */
export async function prewarmVoice(voice: Voice): Promise<void> {
  try {
    await (voice.prewarm ?? voice.warmUp)?.();
  } catch {
    // Background startup is best effort. The first real playback reports any failure.
  }
}

export const warmUpVoice = prewarmVoice;

/** Shared adapter hook for segment-ready and resume-point prefetch. */
export interface VoicePrefetchGate {
  readonly lessonOpen?: boolean | undefined;
  readonly muted?: boolean | undefined;
  readonly selfReading?: boolean | undefined;
  /** Sentence index to resume from in an existing lesson. */
  readonly resumeAt?: number | undefined;
}

export function prefetchVoice(voice: Voice, texts: readonly string[], gate: VoicePrefetchGate = {}): void {
  if (gate.lessonOpen === false || gate.muted === true || gate.selfReading === true) return;
  const from = Math.max(0, Math.floor(gate.resumeAt ?? 0));
  const lines = texts.slice(from);
  if (voice.prefetch) voice.prefetch(lines);
  else voice.prepare?.(lines);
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

const NOVELTY = /albert|bad news|bahh|bells|boing|bubbles|cellos|good news|jester|organ|superstar|trinoids|whisper|wobble|zarvox|eddy|flo|grandma|grandpa|reed|rocko|sandy|shelley|fred|junior|kathy|ralph/i;
const GOOD = /premium|enhanced|优化|高音质|增强|高品質|增強/i;

const langOf = ({ lang }: { readonly lang: string }): string => lang.replace('_', '-').toLowerCase();

export function pickVoice<T extends { readonly lang: string; readonly name: string; readonly default?: boolean }>(
  voices: readonly T[],
  locale: Locale,
): T | undefined {
  const score = (voice: T): number => {
    const code = langOf(voice);
    if (!code.startsWith(locale)) return -1;
    const region = locale === 'zh' ? /^zh-(cn|hans)/.test(code) : code === 'en-us';
    return (region ? 8 : 0) + (GOOD.test(voice.name) ? 4 : 0) + (NOVELTY.test(voice.name) ? 0 : 2) + (voice.default ? 1 : 0);
  };
  return [...voices].sort((a, b) => score(b) - score(a)).find((voice) => score(voice) >= 0);
}

/** Local-only system speech synthesis; waits for voiceschanged, keeps utterance refs alive, and uses polyphonic substitutions. */
export function createLocalVoice(locale: Locale): Voice & { dispose(): void } {
  const synth = (window as { speechSynthesis?: SpeechSynthesis }).speechSynthesis;
  if (!synth || typeof SpeechSynthesisUtterance === 'undefined') {
    return { ...silentVoice, dispose: () => undefined };
  }
  let cached: Promise<Voice | undefined> | undefined;
  let loaded = false;
  let cancel: (() => void) | undefined;
  let disposed = false;
  const resetIfMissing = () => {
    if (!loaded && !disposed) cached = undefined;
  };
  const stopWarm = warmVoices(resetIfMissing);
  const resolve = (): Promise<Voice | undefined> => {
    if (!cached) {
      cached = chosenVoice(locale, 'system', () => undefined).then((voice) => {
        if (voice) loaded = true;
        return voice;
      });
    }
    return cached;
  };
  return {
    silent: false,
    speak(text, options) {
      if (disposed) return () => undefined;
      cancel?.();
      let stopInner: (() => void) | undefined;
      const finish = (cb?: () => void) => {
        if (cancel !== abort) return;
        cancel = undefined;
        cb?.();
      };
      const abort = () => finish(stopInner);
      cancel = abort;
      void resolve().then((voice) => {
        if (cancel !== abort || disposed) return;
        if (!voice) {
          finish(options.onFail);
          return;
        }
        stopInner = voice.speak(text, {
          ...options,
          onStart: () => { if (cancel === abort) options.onStart(); },
          onProgress: (index) => { if (cancel === abort) options.onProgress(index); },
          onEnd: () => finish(options.onEnd),
          onFail: () => finish(options.onFail),
        });
      }).catch(() => finish(options.onFail));
      return abort;
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      stopWarm();
      cancel?.();
      const pending = cached;
      cached = undefined;
      void pending?.then((voice) => voice?.dispose?.()).catch(() => undefined);
    },
  };
}
