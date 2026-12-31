import type { Component } from 'obsidian';

export function make<K extends keyof HTMLElementTagNameMap>(
  doc: Document,
  tag: K,
  className?: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const node = doc.createElement(tag);
  if (className !== undefined) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

export function setAttr(node: HTMLElement, name: string, value: string | undefined): void {
  if (value === undefined) node.removeAttribute(name);
  else node.setAttribute(name, value);
}

export function onClick(
  owner: Component,
  node: HTMLElement,
  handler: (event: MouseEvent) => void,
): void {
  owner.registerDomEvent(node, 'click', (event) => {
    handler(event);
  });
}

export function runTask<T>(
  work: () => T | Promise<T>,
  onOk?: (value: T) => void,
  onErr?: () => void,
): void {
  let started: T | Promise<T>;
  try {
    started = work();
  } catch {
    onErr?.();
    return;
  }
  void Promise.resolve(started).then(
    (value) => {
      onOk?.(value);
    },
    () => {
      onErr?.();
    },
  );
}

export function callVoid(work: () => unknown): void {
  runTask(work);
}

export function listenWin(
  owner: Component,
  target: Window | Document,
  type: string,
  listener: (event: Event) => void,
  options?: AddEventListenerOptions,
): void {
  const opts = options === undefined ? undefined : options;
  const invoke = (event: Event): void => listener(event);
  target.addEventListener(type, invoke, opts);
  owner.register(() => {
    target.removeEventListener(type, invoke, opts);
  });
}
