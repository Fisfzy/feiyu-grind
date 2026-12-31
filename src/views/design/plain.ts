/**
 * Simple mode: no whale girl and no little whale, only the covers stay. Once chosen it stays that way and every
 * screen changes together.
 */
const KEY = 'obsidsh-grind:plain';
let plain: boolean | undefined;
const listeners = new Set<() => void>();

const read = (): boolean => {
  if (plain === undefined) {
    try { plain = localStorage.getItem(KEY) === '1'; } catch { plain = false; }
  }
  return plain;
};

export const isPlain = (): boolean => read();

export function setPlain(next: boolean): void {
  plain = next;
  // Failing to store it (a private window, say) does not matter: it still applies this time.
  try { localStorage.setItem(KEY, next ? '1' : '0'); } catch { /* ignore */ }
  for (const listener of [...listeners]) listener();
}

export function subscribePlain(listener: () => void): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

/** Tests only: forgets what was read, without touching the stored choice. */
export function resetPlainForTests(): void {
  plain = undefined;
  for (const listener of [...listeners]) listener();
}

export interface ModeSwitch {
  readonly el: HTMLElement;
  /** Stops following the choice; call it when the switch leaves the page. */
  destroy(): void;
}

export interface SwitchCopy {
  readonly name: string;
  readonly off: string;
  readonly on: string;
  readonly hint: string;
}

/**
 * A two-option slider bound to a stored choice. It follows the choice, so every switch on the page changes together.
 * The element is a wrapper only (`display: contents`), like the fragment the original renders.
 */
export function createModeSwitch(
  doc: Document,
  copy: SwitchCopy,
  mark: string,
  isOn: () => boolean,
  set: (next: boolean) => void,
  subscribe: (listener: () => void) => () => void,
): ModeSwitch {
  const el = doc.createElement('span');
  el.className = 'dt2-switch';
  el.appendChild(doc.createTextNode(copy.name));
  const seg = doc.createElement('div');
  seg.className = 'dt2-seg';
  el.appendChild(seg);
  const off = doc.createElement('button');
  const on = doc.createElement('button');
  for (const [button, value, label] of [[off, false, copy.off], [on, true, copy.on]] as const) {
    button.type = 'button';
    button.className = 'dt2-seg-item';
    button.setAttribute(mark, value ? 'on' : 'off');
    button.appendChild(doc.createTextNode(label));
    button.addEventListener('click', () => { set(value); });
    seg.appendChild(button);
  }
  const hint = doc.createElement('small');
  hint.appendChild(doc.createTextNode(copy.hint));
  el.appendChild(hint);

  const paint = (): void => {
    const yes = isOn();
    seg.setAttribute('data-at', yes ? '1' : '0');
    off.setAttribute('aria-pressed', String(!yes));
    on.setAttribute('aria-pressed', String(yes));
  };
  paint();
  return { el, destroy: subscribe(paint) };
}

const COPY = {
  zh: { name: '界面', off: '有鲸鱼娘', on: '简约', hint: '简约：不显示鲸鱼娘，课程封面留着。' },
  en: { name: 'Look', off: 'Whale girl', on: 'Simple', hint: 'Simple hides the whale girl. Course covers stay.' },
} as const;

export function createPlainSwitch(doc: Document, locale: 'zh' | 'en'): ModeSwitch {
  return createModeSwitch(doc, COPY[locale], 'data-dt2-plain', isPlain, setPlain, subscribePlain);
}
