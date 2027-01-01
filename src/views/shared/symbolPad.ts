import { Component } from 'obsidian';

import type { GrindLocale } from '@/contracts/settings';
import type { SymbolGroup, SymbolKey } from '@/core/model/symbol-keys';
import { filled, groupsFor, namedBefore, SYMBOLS, wayOut } from '@/core/model/symbol-keys';

import { createDiv, createEl, createSpan } from './dom';

const COPY = {
  zh: {
    name: '数学符号', out: '跳出括号', turn: '换成 ',
    groups: { common: '常用', greek: '希腊字母', calculus: '微积分和信号', sets: '集合 逻辑 几何' },
  },
  en: {
    name: 'Math symbols', out: 'Leave the bracket', turn: 'Change to ',
    groups: { common: 'Common', greek: 'Greek', calculus: 'Calculus, signals', sets: 'Sets, logic, shapes' },
  },
};

const STORAGE_KEY = 'obsidsh-grind:symbols';
const listeners = new Set<(open: boolean) => void>();
let open = false;
let last: { topic: string; group: SymbolGroup } | undefined;
let nextId = 0;

function setOpen(value: boolean): void {
  open = value;
  try { localStorage.setItem(STORAGE_KEY, open ? '1' : '0'); } catch { /* Keep the in-memory choice. */ }
  for (const update of listeners) update(open);
}

function face(doc: Document, show: string): HTMLElement {
  const el = createSpan({}, doc);
  const plain = (parent: HTMLElement, text: string): void => {
    text.split('▮').forEach((bit, i) => {
      if (i) parent.append(createEl('i', { text: '□' }, doc));
      if (bit) parent.append(bit);
    });
  };
  for (const piece of show.split(/((?:[_^]\{[^}]*\})+)/)) {
    const low = /_\{([^}]*)\}/.exec(piece)?.[1];
    const high = /\^\{([^}]*)\}/.exec(piece)?.[1];
    if (low === undefined && high === undefined) {
      plain(el, piece);
      continue;
    }
    const pair = low !== undefined && high !== undefined ? el.appendChild(createSpan({}, doc)) : el;
    if (high !== undefined) plain(pair.appendChild(createEl('sup', {}, doc)), high);
    if (low !== undefined) plain(pair.appendChild(createEl('sub', {}, doc)), low);
  }
  return el;
}

/** Find the nearest key on the next visible row, including when the panel wraps. */
function walk(event: KeyboardEvent, row: HTMLElement): void {
  const buttons = [...row.querySelectorAll('button')];
  const at = buttons.findIndex((button) => button === event.target);
  const here = buttons[at];
  if (!here) return;
  const vertical = (direction: 1 | -1): HTMLButtonElement | undefined => {
    const past = buttons.filter((button) => (button.offsetTop - here.offsetTop) * direction > 0);
    const top = direction > 0 ? past[0]?.offsetTop : past.at(-1)?.offsetTop;
    return past.filter((button) => button.offsetTop === top)
      .sort((a, b) => Math.abs(a.offsetLeft - here.offsetLeft) - Math.abs(b.offsetLeft - here.offsetLeft))[0];
  };
  let next: HTMLButtonElement | undefined;
  switch (event.key) {
    case 'ArrowRight': next = buttons[at + 1]; break;
    case 'ArrowLeft': next = buttons[at - 1]; break;
    case 'ArrowDown': next = vertical(1); break;
    case 'ArrowUp': next = vertical(-1); break;
    case 'Home': next = buttons[0]; break;
    case 'End': next = buttons.at(-1); break;
    default: return;
  }
  event.preventDefault();
  event.stopPropagation();
  next?.focus();
}

export interface SymbolPadOptions {
  readonly topic?: string;
  readonly locale?: GrindLocale;
}

/** Some IMEs send 229 on the last key even after compositionend. */
function composingKey(event: { readonly isComposing: boolean; readonly keyCode?: number }): boolean {
  return event.isComposing || event.keyCode === 229;
}

/** Attach using owner.addChild(new SymbolPad(row, textarea, options)). The textarea stays owned by the caller. */
export class SymbolPad extends Component {
  constructor(
    private readonly parent: HTMLElement,
    private readonly input: HTMLTextAreaElement,
    private readonly options: SymbolPadOptions = {},
  ) {
    super();
  }

  override onload(): void {
    const { input, parent } = this;
    const doc = input.ownerDocument;
    const { topic = '', locale = 'zh' } = this.options;
    const copy = COPY[locale];
    const groups = groupsFor(topic);
    const id = 'dt2-symbols-' + ++nextId;
    let group = last?.topic === topic ? last.group : groups[0]!;
    let composing = false;
    const locked = (): boolean => input.disabled || input.readOnly;
    const button = (className: string, text = ''): HTMLButtonElement =>
      createEl('button', { className, text, attrs: { type: 'button' } }, doc);

    const toggle = button('dt2-btn dt2-btn-quiet dt2-btn-icon', '√x');
    toggle.dataset.dt2WbAct = 'symbols';
    toggle.title = copy.name;
    toggle.setAttribute('aria-label', copy.name);
    const tip = button('dt2-sym-tip');
    tip.tabIndex = -1;
    tip.dataset.dt2SymbolTip = '';
    const out = button('dt2-sym-tip', copy.out);
    out.append(createEl('kbd', { text: 'Tab' }, doc));
    out.tabIndex = -1;
    out.dataset.dt2SymbolOut = '';

    const panel = createDiv({ className: 'dt2-sym', attrs: { id, role: 'group', 'aria-label': copy.name } }, doc);
    const top = panel.appendChild(createDiv({ className: 'dt2-sym-top' }, doc));
    const tabs = top.appendChild(createDiv({ className: 'dt2-sym-tabs', attrs: { role: 'tablist', 'aria-label': copy.name } }, doc));
    const keys = panel.appendChild(createDiv({ className: 'dt2-sym-keys', attrs: { id: id + '-keys', role: 'tabpanel' } }, doc));

    const paintKeys = (): void => {
      for (const tab of tabs.querySelectorAll('button')) {
        const selected = tab.dataset.dt2Symbols === group;
        tab.setAttribute('aria-selected', String(selected));
        tab.tabIndex = selected ? 0 : -1;
      }
      keys.setAttribute('aria-labelledby', id + '-' + group);
      keys.replaceChildren(...SYMBOLS[group].map((key, i) => {
        const el = button('dt2-sym-key');
        el.dataset.dt2Symbol = key.show;
        el.title = key.name[locale === 'zh' ? 0 : 1];
        el.setAttribute('aria-label', el.title);
        el.disabled = locked();
        el.tabIndex = i ? -1 : 0;
        el.append(face(doc, key.show));
        return el;
      }));
    };
    for (const one of groups) {
      const tab = tabs.appendChild(button('dt2-sym-tab', copy.groups[one]));
      tab.id = id + '-' + one;
      tab.setAttribute('role', 'tab');
      tab.setAttribute('aria-controls', keys.id);
      tab.dataset.dt2Symbols = one;
      const pick = (): void => {
        last = { topic, group: one };
        if (group === one) return;
        group = one;
        paintKeys();
      };
      this.registerDomEvent(tab, 'click', pick);
      this.registerDomEvent(tab, 'focus', pick);
    }
    this.registerDomEvent(keys, 'focusin', (event) => {
      for (const item of keys.querySelectorAll('button')) item.tabIndex = event.target === item ? 0 : -1;
    });
    for (const row of [tabs, keys]) this.registerDomEvent(row, 'keydown', (event) => walk(event, row));
    this.registerDomEvent(panel, 'keydown', (event) => {
      if (event.key === 'Escape' && !composingKey(event)) {
        event.stopPropagation();
        input.focus({ preventScroll: true });
      }
    });

    // Read the live selection again on click or Tab, even when a host changed it programmatically.
    const action = () => {
      const at = input.selectionEnd;
      if (composing || locked() || input.selectionStart !== at) return;
      const named = namedBefore(input.value, at);
      if (named) return named;
      return open ? wayOut(input.value, at) : undefined;
    };
    const track = (): void => {
      const next = action();
      if (typeof next === 'number') {
        if (!out.parentNode) top.append(out);
      } else out.remove();
      if (next === undefined || typeof next === 'number') {
        tip.remove();
        return;
      }
      const label = copy.turn + next.key.show.replaceAll('▮', '');
      if (label !== tip.title) {
        tip.title = label;
        tip.setAttribute('aria-label', label);
        const bold = createEl('b', {}, doc);
        bold.append(face(doc, next.key.show));
        tip.replaceChildren(bold, createEl('kbd', { text: 'Tab' }, doc));
      }
      if (!tip.parentNode) toggle.before(tip);
    };
    const insert = ({ show, put = show }: SymbolKey, from = input.selectionStart, chosen = input.value.slice(from, input.selectionEnd)): void => {
      if (locked() || composing) return;
      const to = input.selectionEnd;
      const { words, caret } = filled(put, chosen);
      if (input.maxLength >= 0 && input.value.length - (to - from) + words.length > input.maxLength) return;
      input.focus({ preventScroll: true });
      input.setRangeText(words, from, to, 'end');
      input.setSelectionRange(from + caret, from + caret);
      input.dispatchEvent(new (doc.defaultView?.Event ?? Event)('input', { bubbles: true }));
    };
    const accept = (): boolean => {
      const next = action();
      if (next === undefined) return false;
      if (typeof next === 'number') {
        input.focus({ preventScroll: true });
        input.setSelectionRange(next, next);
        track();
      } else {
        insert(next.key, next.from, '');
      }
      return true;
    };
    this.registerDomEvent(keys, 'click', (event) => {
      const index = [...keys.children].findIndex((item) => item.contains(event.target as Node));
      const key = SYMBOLS[group][index];
      if (key) insert(key);
    });
    this.registerDomEvent(tip, 'click', accept);
    this.registerDomEvent(out, 'click', accept);
    for (const target of [toggle, tip, panel]) {
      // During composition let blur commit the IME text before click reads the selection.
      this.registerDomEvent(target, 'mousedown', (event) => { if (!composing) event.preventDefault(); });
    }
    for (const type of ['input', 'select', 'selectionchange', 'focus'] as const) this.registerDomEvent(input, type, track);
    this.registerDomEvent(input, 'compositionstart', () => { composing = true; track(); });
    this.registerDomEvent(input, 'compositionend', () => { composing = false; track(); });
    this.registerDomEvent(input, 'keydown', (event) => {
      if (event.defaultPrevented || event.key !== 'Tab' || event.shiftKey || event.altKey || event.ctrlKey || event.metaKey || composingKey(event)) return;
      if (accept()) {
        event.preventDefault();
        event.stopPropagation();
      }
    });
    const observer = new MutationObserver(() => {
      for (const key of keys.querySelectorAll('button')) key.disabled = locked();
      track();
    });
    observer.observe(input, { attributes: true, attributeFilter: ['disabled', 'readonly'] });

    const show = (expanded: boolean): void => {
      toggle.setAttribute('aria-expanded', String(expanded));
      if (expanded) {
        toggle.setAttribute('aria-controls', panel.id);
        paintKeys();
        toggle.after(panel);
      } else {
        toggle.removeAttribute('aria-controls');
        panel.remove();
      }
      track();
    };
    this.registerDomEvent(toggle, 'click', () => {
      setOpen(!open);
      if (open) panel.scrollIntoView?.({ block: 'nearest' });
    });
    if (!listeners.size) {
      try { open = localStorage.getItem(STORAGE_KEY) === '1'; } catch { /* Retain the last choice. */ }
    }
    listeners.add(show);
    this.register(() => {
      observer.disconnect();
      listeners.delete(show);
      tip.remove();
      toggle.remove();
      panel.remove();
    });
    parent.append(toggle);
    show(open);
  }
}
