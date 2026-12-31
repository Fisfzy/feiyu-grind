const rawSetTimeout = setTimeout;
const rawClearTimeout = clearTimeout;

export type TimerHandle = ReturnType<typeof rawSetTimeout>;

export function scheduleTimer(callback: () => void, ms: number): TimerHandle {
  return rawSetTimeout(callback, ms);
}

export function cancelTimer(handle: TimerHandle | number | undefined): void {
  if (handle !== undefined) rawClearTimeout(handle as Parameters<typeof rawClearTimeout>[0]);
}
