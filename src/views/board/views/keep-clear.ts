import type { Component } from 'obsidian';

const SMALLEST = 0.66;

/** Only shrink a figure if the result is still large enough to read. */
export function fitting(space: number, picture: number, rest: number): number {
  const scale = (space - rest) / picture;
  return !(picture > 0) || scale >= 1 || scale < 0.4 ? 1 : Math.max(SMALLEST, scale);
}

export const lowest = (el: Element): number =>
  Math.max(...[el, ...el.querySelectorAll('[data-dt2-wb-note]')].map((one) => one.getBoundingClientRect().bottom));

/** The owner lasts for one board render. A taller answer pad must leave the current line visible. */
export function attachKeepClear(owner: Component, pane: HTMLElement, target: HTMLElement, picture?: HTMLElement): void {
  const drawn = picture?.closest<HTMLElement>('.dt2-wb-twins') ?? picture;
  const asking = target.matches('[data-dt2-wb-ask="open"]');
  if (asking && drawn && drawn !== target) {
    const box = drawn.getBoundingClientRect(),
      ask = target.getBoundingClientRect();
    const scale = fitting(pane.clientHeight - 64, box.height, ask.bottom - box.bottom);
    if (scale < 1 && ask.top >= box.bottom - 1) {
      const { zoom, width, marginInline } = drawn.style;
      const factor = Number(zoom) || 1;
      Object.assign(drawn.style, {
        zoom: String(factor * scale),
        width: String(box.width / factor) + 'px',
        marginInline: 'auto',
      });
      owner.register(() => Object.assign(drawn.style, { zoom, width, marginInline }));
    }
  }
  if (typeof ResizeObserver === 'undefined') return;
  const win = pane.ownerDocument.defaultView ?? window;
  const clear = (): void => {
    const box = target.getBoundingClientRect(),
      frame = pane.getBoundingClientRect();
    const above = box.top - frame.top - 24;
    const hidden =
      above < -20 && box.height <= frame.height ? above : Math.min(lowest(target) - frame.bottom + 40, above);
    if (hidden > 1 || hidden < -20)
      pane.scrollTo?.({
        top: pane.scrollTop + hidden,
        behavior: win.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
      });
  };
  let tall = pane.clientHeight,
    later: number | undefined;
  let height = target.getBoundingClientRect().height;
  const observer = new ResizeObserver((entries) => {
    for (const entry of entries) {
      if (entry.target === pane) {
        const next = pane.clientHeight;
        if (next < tall - 8) clear();
        if (Math.abs(next - tall) > 8) {
          win.clearTimeout(later);
          later = win.setTimeout(clear, 420);
        }
        tall = next;
      } else {
        const box = target.getBoundingClientRect();
        const over = box.bottom - pane.getBoundingClientRect().bottom + 40;
        if (box.height > height + 1 && over > 1) pane.scrollTop += over;
        height = box.height;
      }
    }
  });
  observer.observe(pane);
  if (asking) observer.observe(target);
  owner.register(() => {
    win.clearTimeout(later);
    observer.disconnect();
  });
}
