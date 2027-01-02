import type { Component } from 'obsidian';

/** Align with the marked word only while the whole note fits in this column. */
export function renderAside(owner: Component, line: HTMLElement, target: HTMLElement | undefined, text: string): void {
  const doc = line.ownerDocument;
  const aside = line.appendChild(doc.createElement('p'));
  aside.className = 'dt2-wb-aside dsh-grind-wb-note';
  aside.dataset.dt2WbNote = '';
  const span = aside.appendChild(doc.createElement('span'));
  span.textContent = text;
  if (!target) return;
  const measure = (): void => {
    // An old indent can wrap a note and make it look much narrower than it is.
    aside.style.setProperty('--dsh-aside-indent', '0px');
    const box = aside.getBoundingClientRect();
    const at = target.getBoundingClientRect().left - box.left;
    const room = box.width - span.getBoundingClientRect().width - 4;
    aside.style.setProperty('--dsh-aside-indent', Math.max(0, Math.min(at, room)) + 'px');
  };
  if (aside.isConnected) measure();
  if (typeof ResizeObserver === 'undefined') {
    if (!aside.isConnected) queueMicrotask(() => { if (aside.isConnected) measure(); });
    return;
  }
  const observer = new ResizeObserver(measure);
  observer.observe(line);
  owner.register(() => observer.disconnect());
}
