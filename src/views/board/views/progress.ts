import { createContext, useContext } from '@/labs/runtime';
import { useSyncExternalStore } from '@/views/board/native';
import type { LecturePlayer } from '@/whiteboard/player';

export const clamp01 = (value: number): number => Math.min(1, Math.max(0, value));
export const ease = (t: number): number => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);

/** 拍子小于 0：从前面接过来的，早就画好了。 */
export function progressAt(player: LecturePlayer, beat: number): number {
  if (beat < 0) return 1;
  const elapsed = player.elapsedOf(beat);
  return elapsed === Infinity ? 1 : clamp01(elapsed / Math.max(1, player.durationOf(beat)));
}
/** 某一步的动作演了多少，0 到 1。演完以后值不再变，也就不再重画。 */
export const Progress = createContext<((beat: number) => number) | undefined>(undefined);
export function useProgress(player: LecturePlayer, beat: number): number {
  const progress = useContext(Progress);
  const read = (): number => (beat < 0 ? 1 : (progress?.(beat) ?? progressAt(player, beat)));
  return useSyncExternalStore(player.onFrame, read);
}
