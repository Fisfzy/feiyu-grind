import type { ReasoningEffort } from '@/contracts/settings';
import type { Pace } from '@/whiteboard/playing';

export type BoardSize = 'small' | 'medium' | 'large';
export const SIZES: readonly BoardSize[] = ['small', 'medium', 'large'];
export const SIZE_PX: Record<BoardSize, { readonly text: number; readonly figure: number }> = {
  small: { text: 14, figure: 0.84 },
  medium: { text: 16, figure: 0.94 },
  large: { text: 19, figure: 1.08 },
};

const SONG = 'dt2-small, "Songti SC", STSong, SimSun, "Noto Serif CJK SC", serif';
const HEI = 'var(--font-interface, "PingFang SC", "Microsoft YaHei", sans-serif)';
export const CMU = 'cmu';
export const SYSTEM = 'system';

const LOCAL: readonly { readonly name: string; readonly zh?: string; readonly fallback: string }[] = [
  { name: 'Kaiti SC', zh: '楷体', fallback: SONG },
  { name: 'KaiTi', zh: '楷体', fallback: SONG },
  { name: 'LXGW WenKai', zh: '霞鹜文楷', fallback: SONG },
  { name: 'Yuanti SC', zh: '圆体', fallback: HEI },
  { name: 'Hannotate SC', zh: '手札体', fallback: HEI },
  { name: 'HanziPen SC', zh: '翩翩体', fallback: HEI },
  { name: 'Xingkai SC', zh: '行楷', fallback: SONG },
  { name: 'CMU Serif', fallback: SONG },
  { name: 'Latin Modern Roman', fallback: SONG },
  { name: 'Times New Roman', fallback: SONG },
  { name: 'Georgia', fallback: SONG },
  { name: 'Palatino', fallback: SONG },
  { name: 'STIX Two Text', fallback: SONG },
  { name: 'Avenir Next', fallback: HEI },
  { name: 'Helvetica Neue', fallback: HEI },
  { name: 'Bradley Hand', fallback: HEI },
];

function installed(name: string): boolean {
  if (typeof document === 'undefined') return false;
  const pen = document.createElement('canvas').getContext('2d');
  if (!pen || typeof pen.measureText !== 'function') return false;
  const width = (family: string): number => {
    pen.font = `40px ${family}`;
    return pen.measureText('mmiillWWgg 0123').width;
  };
  return ['monospace', 'serif'].some((base) => width(`"${name}", ${base}`) !== width(base));
}

let found: readonly { readonly value: string; readonly label: string }[] | undefined;
export const localFonts = (): NonNullable<typeof found> =>
  (found ??= LOCAL.filter(({ name }) => installed(name)).map(({ name, zh }) => ({
    value: name,
    label: zh ? `${zh} ${name}` : name,
  })));

const cleanName = (name: string): string => name.replace(/[^\p{L}\p{N} ._-]/gu, '').trim().slice(0, 60);

export function familyOf(font: string): string {
  if (font === CMU) return `dt2-cmu, ${SONG}`;
  if (font === SYSTEM) return HEI;
  return `"${cleanName(font)}", ${LOCAL.find(({ name }) => name === font)?.fallback ?? SONG}`;
}

export type Trying = 'ask' | 'try' | 'listen';
export const TRYING: readonly Trying[] = ['ask', 'try', 'listen'];

export const UI_RATES: readonly number[] = [0.8, 1, 1.25, 1.5, 2];
export const RATES: readonly number[] = [0.5, 0.75, 0.8, 1, 1.25, 1.5, 2, 3];
const KEY = 'feiyu-grind:board-playback';

export interface PlaybackPrefs {
  effort: ReasoningEffort;
  pace: Pace;
  rate: number;
  closedBook: boolean;
  font: string;
  size: BoardSize;
  sound: boolean;
  read: boolean;
  trying: Trying;
}

export function playbackPrefs(defaultRate = 1): PlaybackPrefs {
  try {
    const stored = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<PlaybackPrefs>;
    const cleanFont = typeof stored.font === 'string' ? cleanName(stored.font) : '';
    return {
      effort: EFFORTS.find((level) => level === stored.effort) ?? 'default',
      pace: stored.pace === 'step' ? 'step' : 'flow',
      rate: RATES.find((rate) => rate === stored.rate) ?? defaultRate,
      closedBook: stored.closedBook === true,
      font: cleanFont || CMU,
      size: SIZES.find((size) => size === stored.size) ?? 'medium',
      sound: stored.sound !== false,
      read: stored.read === true,
      trying: TRYING.find((one) => one === stored.trying) ?? 'ask',
    };
  } catch {
    return {
      effort: 'default',
      pace: 'flow',
      rate: defaultRate,
      closedBook: false,
      font: CMU,
      size: 'medium',
      sound: true,
      read: false,
      trying: 'ask',
    };
  }
}

export const EFFORTS: readonly ReasoningEffort[] = ['default', 'low', 'medium', 'high'];

export function savePlaybackPrefs(change: Partial<PlaybackPrefs>): void {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...playbackPrefs(), ...change }));
  } catch {
    // Private windows may disable storage. The current player keeps its setting.
  }
}
