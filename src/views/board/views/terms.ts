import type { Component } from 'obsidian';

import { sheetOf } from '@/core/model/lecture/sheet';
import { cardOf } from '@/core/model/lecture/talk';
import type { Segment } from '@/core/model/lecture/types';
import { createLine, termPattern } from '@/views/design/words';
import type { TranslateFn } from '@/views/shared/i18n';
import type { LecturePlayer } from '@/whiteboard/player';

interface Meaning { word: string; def: string; tex?: string | undefined }

let nextId = 0;

/** One delegated handler survives caption changes and the board's progressive redraws. */
export class Glossary {
  private readonly meanings = new Map<string, Meaning>();
  private readonly met = new Set<string>();
  private pattern: RegExp | null = null;
  private readonly tray: HTMLElement;
  private readonly popover: HTMLElement;
  private readonly detail: HTMLElement;
  private anchor?: HTMLButtonElement | undefined;
  private signature = '';

  constructor(owner: Component, private stage: HTMLElement, private dock: HTMLElement,
    private player: LecturePlayer, private t: TranslateFn) {
    const doc = stage.ownerDocument;
    this.tray = doc.createElement('div');
    this.tray.className = 'dt2-wb-met';
    this.tray.dataset.dt2WbMet = '';
    this.tray.setAttribute('role', 'group');
    this.tray.setAttribute('aria-label', t('wb.terms'));
    this.popover = doc.createElement('div');
    this.popover.id = 'dt2-definition-' + ++nextId;
    this.popover.className = 'dt2-wb-mean';
    this.popover.dataset.dt2WbMean = '';
    this.popover.setAttribute('role', 'dialog');
    this.detail = this.popover.appendChild(doc.createElement('span'));
    const close = this.popover.appendChild(doc.createElement('button'));
    close.className = 'dt2-btn dt2-btn-quiet';
    close.type = 'button';
    close.textContent = '×';
    close.setAttribute('aria-label', t('wb.termClose'));
    owner.registerDomEvent(close, 'click', () => this.close(true));
    owner.registerDomEvent(stage, 'click', event => {
      const button = (event.target as Element).closest<HTMLButtonElement>('button[data-dt2-term]');
      if (!button || button.disabled || stage.dataset.circleMode === 'true') return;
      const entry = this.meanings.get(button.dataset.dt2Term!.toLowerCase());
      const same = this.anchor === button;
      this.close(false);
      if (same || !entry) return;
      player.pause();
      this.anchor = button;
      button.setAttribute('aria-expanded', 'true');
      button.setAttribute('aria-controls', this.popover.id);
      this.popover.setAttribute('aria-label', entry.word);
      const title = doc.createElement('b');
      title.textContent = entry.word;
      this.detail.replaceChildren(title, createLine(doc, entry.def + (entry.tex ? ' $' + entry.tex + '$' : '')));
      stage.appendChild(this.popover);
      this.place();
      close.focus({ preventScroll: true });
    });
    owner.registerDomEvent(doc, 'pointerdown', event => {
      const target = event.target as Node;
      if (this.anchor && !this.popover.contains(target) && !this.anchor.contains(target)) this.close(false);
    }, true);
    owner.registerDomEvent(stage, 'keydown', event => {
      if (event.key === 'Escape' && this.anchor) {
        event.preventDefault();
        this.close(true);
      }
    });
    owner.registerDomEvent(stage, 'scroll', () => this.place(), true);
    owner.registerDomEvent(doc.defaultView ?? window, 'resize', () => this.place());
    owner.register(() => this.close(false));
  }

  load(segments: readonly Segment[]): boolean {
    const card = cardOf(segments.filter(segment => !segment.dropped));
    const entries = [...(sheetOf(segments)?.words ?? []),
      ...(card?.words ?? []).map(term => ({ ...term, def: term.plain || term.def || '' }))];
    const signature = JSON.stringify(entries);
    if (this.signature === signature) return false;
    this.signature = signature;
    this.close(false);
    this.meanings.clear();
    this.met.clear();
    this.tray.replaceChildren(this.t('wb.terms'));
    this.tray.remove();
    for (const entry of entries) {
      for (const name of [entry.word, entry.en]) {
        if (name) this.meanings.set(name.trim().toLowerCase(), entry);
      }
    }
    const pattern = termPattern([...this.meanings.keys()]);
    this.pattern = pattern && new RegExp(pattern.source, 'gi');
    return true;
  }

  private button(entry: Meaning): HTMLButtonElement {
    const button = this.stage.ownerDocument.createElement('button');
    button.type = 'button';
    button.className = 'dt2-term';
    button.dataset.dt2Term = entry.word;
    button.title = this.t('wb.termTip');
    button.setAttribute('aria-haspopup', 'dialog');
    button.setAttribute('aria-expanded', 'false');
    return button;
  }

  private encounter(entry: Meaning): void {
    if (this.met.has(entry.word)) return;
    this.met.add(entry.word);
    const button = this.button(entry);
    button.textContent = entry.word;
    this.tray.appendChild(button);
    if (!this.tray.parentNode) this.dock.querySelector('.dt2-wb-say')?.after(this.tray);
  }

  sync(): void {
    this.tray.hidden = this.stage.dataset.circleMode === 'true' || this.stage.hasAttribute('data-retell-covered');
    if (this.anchor && (this.tray.hidden || !this.stage.contains(this.anchor) || this.player.getView().phase === 'playing')) this.close(false);
  }

  private close(restore: boolean): void {
    if (!this.anchor) return;
    this.anchor.setAttribute('aria-expanded', 'false');
    this.anchor.removeAttribute('aria-controls');
    this.popover.remove();
    if (restore) this.anchor.focus({ preventScroll: true });
    this.anchor = undefined;
  }

  private place(): void {
    if (!this.anchor) return;
    const root = this.stage.getBoundingClientRect();
    const anchor = this.anchor.getBoundingClientRect();
    const { offsetWidth: w, offsetHeight: h } = this.popover;
    const y = anchor.bottom + h + 10 < root.bottom ? anchor.bottom + 6 : anchor.top - h - 6;
    this.popover.style.left = Math.max(6, Math.min(root.width - w - 6, anchor.left - root.left + (anchor.width - w) / 2)) + 'px';
    this.popover.style.top = Math.max(6, Math.min(root.height - h - 6, y - root.top)) + 'px';
  }

  caption(host: HTMLElement): void {
    if (!this.pattern) return;
    const doc = host.ownerDocument;
    const walker = doc.createTreeWalker(host, 4);
    const texts: Node[] = [];
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      if (!node.parentElement?.closest('button, code, .dt2-math, .dt2-math-code, .katex, svg')) texts.push(node);
    }
    for (const node of texts) {
      const text = node.textContent ?? '';
      const fragment = doc.createDocumentFragment();
      let at = 0;
      for (const match of text.matchAll(this.pattern)) {
        const entry = this.meanings.get(match[0].toLowerCase())!;
        const button = this.button(entry);
        button.textContent = match[0];
        fragment.append(text.slice(at, match.index), button);
        this.encounter(entry);
        at = match.index + match[0].length;
      }
      if (at) {
        fragment.append(text.slice(at));
        node.parentNode?.replaceChild(fragment, node);
      }
    }
  }

  board(host: HTMLElement): void {
    if (!this.pattern) return;
    const { beats, active } = this.player.getView();
    // Reopening mid-lesson should also include terms in earlier narration.
    for (const [i, beat] of beats.entries()) {
      if (i >= active || this.player.heldAt(i)) continue;
      for (const match of beat.step.say.matchAll(this.pattern)) this.encounter(this.meanings.get(match[0].toLowerCase())!);
    }
    for (const title of host.querySelectorAll<HTMLElement>('.dt2-wb-term figcaption b')) this.caption(title);
    for (const line of host.querySelectorAll<HTMLElement>('.dt2-wb-line-body:not(.kind-code)')) {
      const units = [...line.querySelectorAll<HTMLElement>(':scope > [data-u]')];
      const offsets = new Map<number, number>();
      let text = '';
      for (const [i, unit] of units.entries()) {
        offsets.set(text.length, i);
        text += unit.matches('[data-math], .dt2-wb-code') ? '\uFFFC' : unit.textContent || '\n';
      }
      for (const match of text.matchAll(this.pattern)) {
        const first = offsets.get(match.index);
        if (first === undefined) continue;
        const button = this.button(this.meanings.get(match[0].toLowerCase())!);
        units[first]!.before(button);
        button.append(...units.slice(first, offsets.get(match.index + match[0].length)));
      }
    }
    this.reveal(host);
  }

  reveal(host: HTMLElement): void {
    if (!this.pattern) return;
    for (const button of host.querySelectorAll<HTMLButtonElement>('.dt2-wb-line-body > .dt2-term')) {
      button.disabled = !!button.querySelector('.dsh-grind-wb-unit-hidden');
      if (!button.disabled) this.encounter(this.meanings.get(button.dataset.dt2Term!.toLowerCase())!);
    }
  }
}
