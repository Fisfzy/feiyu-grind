import type { Pace } from '@/whiteboard/playing';

export const RATES = [0.5, 0.75, 0.8, 1, 1.25, 1.5, 2, 3];
const KEY = 'feiyu-grind:board-playback';
export interface PlaybackPrefs { pace: Pace; rate: number; closedBook: boolean }

export function playbackPrefs(defaultRate = 1): PlaybackPrefs {
  try {
    const stored = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<PlaybackPrefs>;
    return {
      pace: stored.pace === 'step' ? 'step' : 'flow',
      rate: RATES.find(rate => rate === stored.rate) ?? defaultRate,
      closedBook: stored.closedBook === true,
    };
  } catch {
    return { pace: 'flow', rate: defaultRate, closedBook: false };
  }
}

export function savePlaybackPrefs(change: Partial<PlaybackPrefs>): void {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...playbackPrefs(), ...change }));
  } catch {
    // Private windows may disable storage. The current player keeps its setting.
  }
}
