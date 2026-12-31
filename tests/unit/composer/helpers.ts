import type { Component } from 'obsidian';
import { afterEach } from 'vitest';

import type { CourseKind } from '@/contracts/controller';
import type { GrindLocale } from '@/contracts/settings';
import type { ComposerActions } from '@/views/composer';
import { ComposerComponent } from '@/views/composer';

import type { FakeKit } from './fakeKit';
import { createFakeKit } from './fakeKit';

/** Everything mounted in a test, unloaded when it is over. */
const mounted: Component[] = [];

afterEach(() => {
  while (mounted.length) mounted.pop()!.unload();
});

export interface MountOptions {
  readonly actions: ComposerActions;
  readonly locale?: GrindLocale;
  readonly first?: boolean;
  readonly kind?: CourseKind;
}

export interface Mounted {
  readonly kit: FakeKit;
  readonly parent: HTMLElement;
  readonly component: ComposerComponent;
  readonly el: HTMLElement;
  readonly store: ComposerComponent['store'];
  readonly picker: ComposerComponent['picker'];
}

export function mount(options: MountOptions): Mounted {
  const kit = createFakeKit();
  const parent = document.body.appendChild(document.createElement('div'));
  const component = new ComposerComponent(parent, {
    kit,
    actions: options.actions,
    locale: options.locale ?? 'zh',
    first: options.first ?? false,
    kind: options.kind,
  });
  mounted.push(component);
  component.load();
  return { kit, parent, component, el: component.el, store: component.store, picker: component.picker };
}

/** Let what was started in the background come back. */
export const settle = async (turns = 6): Promise<void> => {
  for (let at = 0; at < turns; at += 1) await Promise.resolve();
};

export function one<T extends Element = HTMLElement>(root: ParentNode, selector: string): T {
  const found = root.querySelector<T>(selector);
  if (!found) throw new Error(`expected ${selector} in ${root.nodeName}`);
  return found;
}

export const all = <T extends Element = HTMLElement>(root: ParentNode, selector: string): T[] => [...root.querySelectorAll<T>(selector)];

/** The button in `root` whose `data-dt2-action` is `action`. */
export const action = (root: ParentNode, name: string): HTMLButtonElement => one<HTMLButtonElement>(root, `[data-dt2-action="${name}"]`);

/** What the user types, with the `input` event the browser sends along. */
export function type(text: string, into: HTMLTextAreaElement | HTMLInputElement, event: 'input' | 'change' = 'input'): void {
  into.value = text;
  into.dispatchEvent(new Event(event, { bubbles: true }));
}

export function press(into: Element, init: KeyboardEventInit): KeyboardEvent {
  const event = new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init });
  into.dispatchEvent(event);
  return event;
}

/** `types` says whether the browser carries files; a drag without it is text and must be left alone. */
export function drag(target: Element, type: 'dragenter' | 'dragover' | 'dragleave' | 'drop', files: File[] = [], carried = true): Event {
  const event = new Event(type, { bubbles: true, cancelable: true });
  Object.defineProperty(event, 'dataTransfer', {
    value: { types: carried ? ['Files'] : ['text/plain'], files, dropEffect: 'move' },
  });
  target.dispatchEvent(event);
  return event;
}

export function choose(input: HTMLInputElement, files: File[]): void {
  Object.defineProperty(input, 'files', { value: files, configurable: true });
  input.dispatchEvent(new Event('change', { bubbles: true }));
}

export const file = (name: string, type = 'application/pdf'): File => new File(['x'], name, { type });

export function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}
