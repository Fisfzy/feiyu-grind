import type { Component } from 'obsidian';

import type { LecturePlayer } from '@/whiteboard/player';

import { canPan } from '../jots';

/** A stationary primary mouse press shares the board with pan. It never consumes a click. */
export function attachFastForward(owner: Component, stage: HTMLElement, player: LecturePlayer,
  blocked: () => boolean, label: (rate: number) => string): () => number | undefined {
  const doc = stage.ownerDocument;
  const win = doc.defaultView ?? window;
  const badge = doc.createElement('div');
  badge.className = 'dt2-wb-fast';
  badge.setAttribute('role', 'status');
  let press: PointerEvent | undefined;
  let timer: number | undefined;
  let usual: number | undefined;
  const release = (): void => {
    if (timer !== undefined) win.clearTimeout(timer);
    timer = undefined;
    press = undefined;
    if (usual === undefined) return;
    const rate = usual;
    usual = undefined;
    badge.remove();
    delete stage.dataset.fast;
    player.setRate(rate);
  };
  owner.registerDomEvent(stage, 'pointerdown', event => {
    if (press) release();
    if (event.button !== 0 || event.isPrimary === false || event.pointerType === 'touch' ||
      blocked() || player.getView().phase !== 'playing' || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const target = event.target as HTMLElement;
    if (target.closest('.dt2-wb-dock, .dt2-bar, .dt2-wb-float, .dsh-grind-wb-drawer, .dt2-wb-item, [role=dialog], [contenteditable], [tabindex]:not(.dt2-wb-stage), svg, canvas')
      || !canPan(target) || (target.clientWidth && event.clientX > target.getBoundingClientRect().left + target.clientWidth)) return;
    press = event;
    timer = win.setTimeout(() => {
      timer = undefined;
      const { phase, rate } = player.getView();
      if (phase !== 'playing' || blocked() || !doc.getSelection()?.isCollapsed) return release();
      usual = rate;
      const fast = rate >= 2 ? Math.max(3, rate) : 2;
      stage.dataset.fast = String(fast);
      badge.textContent = label(fast);
      stage.appendChild(badge);
      player.setRate(fast);
    }, 500);
  });
  owner.registerDomEvent(win, 'pointermove', event => {
    if (press && event.pointerId === press.pointerId && Math.hypot(event.clientX - press.clientX, event.clientY - press.clientY) >= 4) release();
  });
  const up = (event: PointerEvent): void => {
    if (press && event.pointerId === press.pointerId) release();
  };
  owner.registerDomEvent(win, 'pointerup', up);
  owner.registerDomEvent(win, 'pointercancel', up);
  owner.registerDomEvent(win, 'blur', release);
  owner.registerDomEvent(stage, 'keydown', release);
  owner.registerDomEvent(doc, 'visibilitychange', release);
  owner.register(player.subscribe(() => {
    if (press && (blocked() || player.getView().phase !== 'playing')) release();
  }));
  owner.register(release);
  // The saved lesson cursor must reflect the learner's normal playback speed.
  return () => usual;
}
