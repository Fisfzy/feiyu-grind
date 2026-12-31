import { speechMs } from '../core/model/lecture/timing';
import type { Locale } from '../core/model/lecture/types';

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
  markWarmed?(): void;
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

/** Local-only system speech synthesis; voices not marked localService are never used. */
export function createLocalVoice(locale: Locale): Voice {
  const synth = window.speechSynthesis;
  if (!synth || typeof SpeechSynthesisUtterance === 'undefined') return silentVoice;
  let active: SpeechSynthesisUtterance | undefined;
  return {
    silent: false,
    speak(text, options) {
      let stopped = false;
      const clean = (): void => {
        stopped = true;
        if (active) {
          active.onstart = null;
          active.onend = null;
          active.onerror = null;
          active.onboundary = null;
          active = undefined;
        }
        synth.cancel();
      };
      void (async () => {
        const voices = synth.getVoices().filter((voice) => voice.localService);
        const chosen = pickVoice(voices, locale);
        if (stopped) return;
        if (!chosen) {
          options.onFail();
          return;
        }
        const utterance = new SpeechSynthesisUtterance(text.slice(options.from ?? 0));
        utterance.voice = chosen;
        utterance.lang = chosen.lang;
        utterance.rate = options.rate;
        active = utterance;
        utterance.onstart = () => { if (!stopped) options.onStart(); };
        utterance.onboundary = (event) => { if (!stopped) options.onProgress((options.from ?? 0) + event.charIndex); };
        utterance.onend = () => { if (!stopped) { active = undefined; options.onEnd(); } };
        utterance.onerror = () => { if (!stopped) { active = undefined; options.onFail(); } };
        synth.speak(utterance);
      })().catch(() => { if (!stopped) options.onFail(); });
      return clean;
    },
  };
}
