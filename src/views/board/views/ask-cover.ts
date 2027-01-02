import { Component } from 'obsidian';

import type { Group, Item } from '@/whiteboard/fold';
import type { PlayerView } from '@/whiteboard/player';

import { type RenderContext, renderItem } from '../render';

type Question = Extract<Item, { kind: 'ask' }>;

/** The input and its symbol pad outlive board redraws, peeks and interruptions. */
export class AskCover extends Component {
  private started: { key: string; enabled: boolean; peek: boolean } | undefined;
  private mounted: { key: string; scope: Component; panel: HTMLElement; update: (away: boolean) => void } | undefined;
  private restoreBoard: (() => void) | undefined;

  constructor(private readonly wrap: HTMLElement, private enabled: boolean) {
    super();
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (this.mounted) this.mounted.update(this.mounted.panel.hasAttribute('hidden'));
  }

  /** Return the item owned by the overlay so it won't also render inline. */
  sync(groups: Group[], view: PlayerView, ctx: RenderContext): Question | undefined {
    const key = view.beats[view.active]?.key;
    const question = groups.flatMap(group => group.items).find((item): item is Question =>
      item.kind === 'ask' && item.beat === view.active && item.reply === undefined);
    const away = view.phase !== 'asking' || ctx.player?.followupId !== undefined;
    if (key && question && !away && this.started?.key !== key) {
      this.started = { key, enabled: this.enabled, peek: false };
    }
    if (!key || !question || this.started?.key !== key || !this.started.enabled) {
      this.clear();
      return;
    }
    if (this.mounted?.key !== key) {
      this.clear();
      this.mount(question, this.started, ctx);
    }
    this.mounted?.update(away);
    return question;
  }

  private mount(item: Question, state: { key: string; peek: boolean }, ctx: RenderContext): void {
    const scope = this.addChild(new Component());
    const doc = this.wrap.ownerDocument;
    const panel = this.wrap.appendChild(doc.createElement('div'));
    panel.className = 'dt2-wb-closed';
    panel.dataset.dt2WbClosed = '';
    panel.tabIndex = -1;
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-label', ctx.t('wb.askCoverLabel'));
    const body = panel.appendChild(doc.createElement('div'));
    body.className = 'dt2-wb-closed-card';
    const note = doc.createElement('p');
    note.className = 'dt2-wb-closed-note';
    note.textContent = ctx.t('wb.askCoveredNote');
    const card = renderItem(body, item, { ...ctx, owner: scope });
    const toggle = doc.createElement('button');
    toggle.type = 'button';
    toggle.className = 'dt2-btn dt2-btn-quiet dt2-wb-peek';
    toggle.dataset.dt2WbAct = 'peek-board';

    const update = (away: boolean): void => {
      const covered = !away && this.enabled && !state.peek;
      panel.hidden = away;
      panel.toggleAttribute('data-peek', !covered);
      toggle.textContent = ctx.t(covered ? 'wb.peekBoard' : 'wb.coverBoardAgain');
      toggle.setAttribute('aria-expanded', String(!covered));
      if (this.enabled && !away) {
        if (!toggle.parentElement) card.prepend(toggle);
      } else toggle.remove();
      if (covered && !this.restoreBoard) {
        body.prepend(note);
        const target = card.querySelector<HTMLElement>('.dsh-grind-wb-choice:enabled, textarea:enabled');
        (target ?? panel).focus({ preventScroll: true });
        const siblings = [...this.wrap.children].filter(el => el !== panel && !el.matches('style, [role="status"]'));
        const original = siblings.map(el => ({ el, inert: el.hasAttribute('inert'), hidden: el.getAttribute('aria-hidden') }));
        for (const el of siblings) {
          el.setAttribute('inert', '');
          el.setAttribute('aria-hidden', 'true');
        }
        this.restoreBoard = () => {
          for (const { el, inert, hidden } of original) {
            el.toggleAttribute('inert', inert);
            if (hidden === null) el.removeAttribute('aria-hidden');
            else el.setAttribute('aria-hidden', hidden);
          }
          note.remove();
          this.restoreBoard = undefined;
        };
      } else if (!covered) this.restoreBoard?.();
    };
    scope.registerDomEvent(toggle, 'click', () => {
      state.peek = !state.peek;
      update(false);
    });
    this.mounted = { key: state.key, scope, panel, update };
  }

  private clear(): void {
    if (!this.mounted) return;
    this.restoreBoard?.();
    this.removeChild(this.mounted.scope);
    this.mounted.panel.remove();
    this.mounted = undefined;
  }

  override onunload(): void { this.clear(); }
}
