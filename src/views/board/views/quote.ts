import type { Component } from 'obsidian';

import type { Circled } from '@/core/model/lecture/types';
import { createIcon } from '@/views/design/icons';

import { circledFromSelection, circledFromText } from '../circle';

export function selectedQuote(sheet: HTMLElement, caption: HTMLElement, at?: string): Circled | null {
  const selection = sheet.ownerDocument.getSelection();
  if (!selection?.rangeCount || selection.isCollapsed) return null;
  if (at && caption.contains(selection.getRangeAt(0).commonAncestorContainer)) {
    return circledFromText(selection.toString(), at + '/said', caption.dataset.caption);
  }
  return circledFromSelection(sheet);
}

/** Keep selection intact until the user actually chooses to ask. */
export function attachQuote(owner: Component, stage: HTMLElement, sheet: HTMLElement, caption: HTMLElement,
  label: string, read: () => Circled | null, ask: (spot: Circled) => void): () => void {
  const doc = stage.ownerDocument;
  const pill = doc.createElement('button');
  pill.type = 'button';
  pill.className = 'dt2-btn dt2-btn-accent dt2-wb-quote';
  pill.dataset.dt2WbAct = 'quote';
  pill.append(createIcon(doc, 'hand', 16), label);
  let held = false;
  let spot: Circled | null = null;
  const place = (): void => {
    const selection = doc.getSelection();
    const range = selection?.rangeCount && !selection.isCollapsed ? selection.getRangeAt(0) : undefined;
    if (held || !range || !(sheet.contains(range.commonAncestorContainer) || caption.contains(range.commonAncestorContainer)) ||
      !(spot = read())) {
      pill.remove();
      return;
    }
    const rect = range.getBoundingClientRect?.() ?? range.startContainer.parentElement?.getBoundingClientRect();
    if (!rect) return;
    const root = stage.getBoundingClientRect();
    const below = rect.bottom + 50 < root.bottom;
    pill.toggleAttribute('data-below', below);
    pill.style.left = Math.max(70, Math.min(root.width - 70, rect.left - root.left + rect.width / 2)) + 'px';
    pill.style.top = Math.max(below ? 8 : 46, Math.min(root.height - 46, (below ? rect.bottom + 6 : rect.top - 6) - root.top)) + 'px';
    if (!pill.parentNode) stage.appendChild(pill);
  };
  owner.registerDomEvent(pill, 'pointerdown', event => event.preventDefault());
  owner.registerDomEvent(pill, 'mousedown', event => event.preventDefault());
  owner.registerDomEvent(pill, 'click', () => {
    if (!spot) return;
    pill.remove();
    doc.getSelection()?.removeAllRanges();
    ask(spot);
  });
  owner.registerDomEvent(stage, 'pointerdown', event => {
    if (!pill.contains(event.target as Node)) {
      held = true;
      pill.remove();
    }
  });
  const release = (): void => { if (held) { held = false; place(); } };
  owner.registerDomEvent(doc.defaultView ?? window, 'pointerup', release);
  owner.registerDomEvent(doc.defaultView ?? window, 'pointercancel', release);
  owner.registerDomEvent(doc, 'selectionchange', place);
  owner.registerDomEvent(stage, 'scroll', place, true);
  owner.registerDomEvent(doc.defaultView ?? window, 'resize', place);
  return place;
}
