/** Optional haptic confirmation for touch taps, scoped to the owning view. */
export function buzzOnTap(root: HTMLElement): () => void {
  const view = root.ownerDocument.defaultView;
  if (!view || typeof view.navigator.vibrate !== 'function') return () => undefined;
  const tap = (event: MouseEvent): void => {
    if ((event as PointerEvent).pointerType !== 'touch' || view.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const button = (event.target as Element | null)?.closest?.(':is(button, label, summary)[class*="dt2-"]:not(:disabled, [data-disabled])');
    if (!button || !root.contains(button) || button.matches(':has(input:disabled)')) return;
    view.navigator.vibrate(8);
  };
  root.addEventListener('click', tap, true);
  return () => root.removeEventListener('click', tap, true);
}
