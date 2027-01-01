import type { Component } from 'obsidian';

import type { StudyTopic } from '../../core/model/study';
import type { DesignKit } from '../design/contracts';
import { make, runTask } from './dom';
import type { StudyCopy } from './text';
import type { TopicActions } from './types';

export function buildRemoveAskDom(doc: Document, copy: StudyCopy, topic: StudyTopic, forever: boolean): HTMLElement {
  const words = copy.removing;
  const box = make(doc, 'div', 'dt2-remove-ask');
  box.setAttribute('role', 'alertdialog');
  box.setAttribute('data-dt2-remove-ask', forever ? 'forever' : 'bin');
  const heading = make(doc, 'b', undefined, forever ? words.askForever(topic.title) : words.ask(topic.title));
  const titleId = `dt2-remove-${topic.sessionId.replace(/[^A-Za-z0-9_-]/g, '')}-${forever ? 'f' : 'b'}`;
  heading.id = titleId;
  box.setAttribute('aria-labelledby', titleId);
  box.append(
    heading,
    make(doc, 'p', undefined, forever ? words.foreverNote : words.note(topic.mode)),
  );
  const row = make(doc, 'div', 'dt2-row');
  const yes = make(doc, 'button', 'dt2-btn dt2-btn-danger', forever ? words.yesForever : words.yes);
  yes.type = 'button';
  yes.dataset.dt2Action = 'remove-yes';
  const no = make(doc, 'button', 'dt2-btn dt2-btn-quiet', words.no);
  no.type = 'button';
  no.dataset.dt2Action = 'remove-no';
  row.append(yes, no);
  box.appendChild(row);
  return box;
}

interface Popover {
  readonly sessionId: string;
  readonly mode: 'menu' | 'remove' | 'erase';
  busy?: boolean;
  failed?: boolean;
}

/** One delegated menu per surface, regardless of how many shelf rows are visible. */
export class TopicMenu {
  private readonly doc: Document;
  private open: Popover | null = null;
  private naming: { topic: StudyTopic; input: HTMLInputElement } | null = null;

  constructor(
    owner: Component,
    private readonly host: HTMLElement,
    private readonly design: DesignKit,
    private readonly copy: StudyCopy,
    private readonly actions: TopicActions,
    private readonly render: () => void,
  ) {
    this.doc = host.ownerDocument;
    owner.registerDomEvent(host, 'keydown', (event) => {
      if (!this.naming || event.target !== this.naming.input) return;
      if (event.isComposing || Reflect.get(event, 'keyCode') === 229) return;
      if (event.key === 'Enter' || event.key === 'Escape') {
        event.preventDefault();
        this.finishRename(event.key === 'Enter');
      }
    });
    owner.registerDomEvent(host, 'focusout', (event) => {
      if (event.target === this.naming?.input) this.finishRename(true);
    });
    owner.registerDomEvent(this.doc, 'click', (event) => {
      if (!this.open) return;
      const target = event.target;
      if (event.composedPath().includes(host) && target instanceof Element && target.closest('.dt2-row-menu, .dt2-row-ask')) return;
      this.close();
    });
    owner.registerDomEvent(this.doc, 'keydown', (event) => {
      if (event.key === 'Escape' && this.open) {
        const inside = this.host.contains(this.doc.activeElement);
        if (inside) {
          event.preventDefault();
          event.stopPropagation();
        }
        this.close(inside);
      }
    });
    owner.register(() => {
      this.open = null;
      this.naming = null;
    });
  }

  renameInput(topic: StudyTopic): HTMLInputElement | undefined {
    return this.naming?.topic.sessionId === topic.sessionId ? this.naming.input : undefined;
  }

  private startRename(topic: StudyTopic): void {
    this.open = null;
    const input = make(this.doc, 'input', 'dt2-input');
    input.type = 'text';
    input.defaultValue = topic.title;
    input.setAttribute('aria-label', this.copy.rename);
    input.maxLength = 120;
    input.placeholder = topic.original ?? '';
    input.setAttribute('data-rename-input', '');
    this.naming = { topic, input };
    this.render();
    input.focus();
  }

  private finishRename(save: boolean): void {
    if (!this.naming) return;
    const { topic, input } = this.naming;
    this.naming = null;
    const value = input.value.trim();
    this.render();
    if (save && value !== topic.title) this.actions.arrange(topic, { title: value || null });
    if (!save) this.focusTrigger(topic.sessionId);
  }

  buildMenuBox(topic: StudyTopic): HTMLElement {
    const isOpen = this.open?.sessionId === topic.sessionId ? this.open.mode : false;
    const box = make(this.doc, 'div', 'dt2-row-menu');
    box.setAttribute('data-open', String(isOpen !== false));
    const btn = make(this.doc, 'button', 'dt2-btn dt2-btn-quiet dt2-btn-icon');
    btn.type = 'button';
    btn.dataset.dt2Manage = topic.sessionId;
    btn.setAttribute('aria-haspopup', 'menu');
    btn.setAttribute('aria-expanded', String(isOpen !== false));
    btn.setAttribute('aria-label', this.copy.arrange(topic.title));
    btn.title = this.copy.arrangeHint;
    btn.appendChild(this.design.createIcon(this.doc, 'more', 18));
    box.appendChild(btn);

    if (isOpen === 'remove') {
      box.appendChild(this.confirmation(topic, false));
    } else if (isOpen === 'menu') {
      const menu = make(this.doc, 'div', 'dt2-menu');
      menu.setAttribute('role', 'menu');
      menu.append(
        this.menuItem('pin', topic.pinned ? this.copy.unpin : this.copy.pin),
        this.menuItem('edit', this.copy.rename),
        this.menuItem('box', topic.away ? this.copy.putBack : this.copy.putAway),
        this.menuItem('trash', this.copy.removing.yes + '…'),
      );
      box.appendChild(menu);
    }
    return box;
  }

  private menuItem(icon: 'pin' | 'edit' | 'box' | 'trash', label: string): HTMLButtonElement {
    const btn = make(this.doc, 'button', 'dt2-btn dt2-btn-quiet');
    btn.type = 'button';
    btn.setAttribute('role', 'menuitem');
    btn.setAttribute('data-dt2-do', icon);
    btn.append(this.design.createIcon(this.doc, icon, 16), this.doc.createTextNode(label));
    return btn;
  }

  buildEraseBox(topic: StudyTopic): HTMLElement {
    const askWrap = make(this.doc, 'div', 'dt2-row-ask');
    const erase = make(this.doc, 'button', 'dt2-btn dt2-btn-quiet dt2-btn-icon');
    erase.type = 'button';
    const asking = this.open?.sessionId === topic.sessionId && this.open.mode === 'erase';
    erase.setAttribute('aria-expanded', String(asking));
    erase.setAttribute('aria-label', this.copy.removing.foreverOf(topic.title));
    erase.title = this.copy.removing.yesForever;
    erase.dataset.dt2Action = 'erase';
    erase.dataset.dt2Manage = topic.sessionId;
    erase.appendChild(this.design.createIcon(this.doc, 'trash', 16));
    askWrap.appendChild(erase);
    if (asking) askWrap.appendChild(this.confirmation(topic, true));
    return askWrap;
  }

  private confirmation(topic: StudyTopic, forever: boolean): HTMLElement {
    const menu = make(this.doc, 'div', 'dt2-menu');
    const ask = buildRemoveAskDom(this.doc, this.copy, topic, forever);
    if (this.open?.busy) {
      for (const button of ask.querySelectorAll('button')) button.disabled = true;
    }
    if (this.open?.failed) {
      ask.insertBefore(make(this.doc, 'p', 'dt2-error', this.copy.removing.failed), ask.querySelector('.dt2-row'));
    }
    menu.appendChild(ask);
    return menu;
  }

  private focusTrigger(sessionId: string): void {
    const buttons = this.host.querySelectorAll<HTMLButtonElement>('[data-dt2-manage]');
    Array.from(buttons).find((button) => button.dataset.dt2Manage === sessionId)?.focus();
  }

  private close(returnFocus = false): void {
    const previous = this.open;
    this.open = null;
    this.render();
    if (previous && returnFocus) this.focusTrigger(previous.sessionId);
  }

  private confirmRemove(topic: StudyTopic): void {
    const pending = this.open;
    if (!pending || pending.sessionId !== topic.sessionId || pending.mode === 'menu' || pending.busy) return;
    pending.busy = true;
    pending.failed = false;
    this.render();
    const failed = (): void => {
      if (this.open !== pending) return;
      pending.busy = false;
      pending.failed = true;
      this.render();
    };
    runTask(
      () => this.actions.remove(topic, pending.mode === 'erase'),
      (ok) => {
        if (ok === false) failed();
        else if (this.open === pending) this.close();
      },
      failed,
    );
  }

  handleClick(btn: HTMLButtonElement, topic: StudyTopic): void {
    const { sessionId } = topic;
    if (btn.parentElement?.classList.contains('dt2-row-menu')) {
      const same = this.open?.sessionId === sessionId && this.open.mode === 'menu';
      if (same) {
        this.close(true);
        return;
      }
      this.open = { sessionId, mode: 'menu' };
      this.render();
      this.host.querySelector<HTMLButtonElement>('[role="menuitem"]')?.focus();
      return;
    }
    const action = btn.dataset.dt2Action;
    const key = btn.dataset.dt2Do;
    if (action === 'remove-no') this.close(true);
    else if (action === 'remove-yes') this.confirmRemove(topic);
    else if (action === 'erase' || key === 'trash') {
      const same = action === 'erase' && this.open?.sessionId === sessionId && this.open.mode === 'erase';
      if (same) {
        this.close(true);
        return;
      }
      this.open = { sessionId, mode: action === 'erase' ? 'erase' : 'remove' };
      this.actions.dismissRemoved?.();
      this.render();
      this.host.querySelector<HTMLButtonElement>('[data-dt2-action="remove-no"]')?.focus();
    } else if (key === 'edit') this.startRename(topic);
    else if (key === 'pin' || key === 'box') {
      this.close();
      this.actions.arrange(topic, key === 'pin' ? { pinned: !topic.pinned } : { away: !topic.away });
    }
  }
}
