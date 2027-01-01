import { tex } from '@/labs/native/shims';
import type { VNode } from '@/labs/runtime';
import { createElement, useMemo } from '@/labs/runtime';
import type { DesignIconName, TutorReactionKind } from '@/views/design/contracts';
import { createIcon } from '@/views/design/icons';
import { createTutorReaction } from '@/views/design/tutor';
import { createLine } from '@/views/design/words';

// The lab runtime's event map does not include form submission or details toggles.
// Ref callbacks release these native listeners when their host changes or unmounts.
export function listen<T extends HTMLElement>(
  type: 'toggle' | 'submit',
  handler: (event: Event & { currentTarget: T }) => void,
): (el: T | null) => void {
  let current: T | null = null;
  const listener: EventListener = (event) => handler(event as Event & { currentTarget: T });
  return (el) => {
    current?.removeEventListener(type, listener);
    current = el;
    current?.addEventListener(type, listener);
  };
}

function inline(build: (doc: Document) => Node | null): (host: HTMLElement | null) => void {
  return (host) => {
    if (!host) return;
    const child = build(host.ownerDocument);
    if (child) host.replaceChildren(child);
  };
}
export function Line({ text }: { text: string }): VNode {
  return createElement('span', { ref: useMemo(() => inline((doc) => createLine(doc, text)), [text]) });
}
export function mathRef(source: string): (host: HTMLElement | null) => void {
  return inline((doc) => {
    const parsed = new DOMParser().parseFromString(tex(source), 'text/html');
    const result = doc.createDocumentFragment();
    for (const node of parsed.body.childNodes) result.append(doc.importNode(node, true));
    return result;
  });
}
export function Icon({ name, size }: { name: DesignIconName; size?: number }): VNode {
  return createElement('span', { ref: inline((doc) => createIcon(doc, name, size)) });
}
export function TutorReaction({ kind }: { kind: TutorReactionKind }): VNode {
  return createElement('span', { ref: inline((doc) => createTutorReaction(doc, kind)) });
}

const preferenceKey = 'obsidsh-grind:board-trying';
export function useBoardPrefs(): { trying: string } {
  try {
    return { trying: localStorage.getItem(preferenceKey) ?? 'ask' };
  } catch {
    return { trying: 'ask' };
  }
}
export function setBoardPrefs({ trying }: { trying: 'try' | 'listen' }): void {
  try {
    localStorage.setItem(preferenceKey, trying);
  } catch {
    /* Storage may be disabled. */
  }
}
