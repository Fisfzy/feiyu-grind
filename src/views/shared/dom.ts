export const CSS_PREFIX = 'dsh-grind-';

export interface SafeDomOptions {
  readonly className?: string;
  readonly text?: string;
  readonly title?: string;
  readonly attrs?: Readonly<Record<string, string>>;
}

export function grindClass(suffix: string): string {
  return `${CSS_PREFIX}${suffix}`;
}

function resolveDocument(doc?: Document): Document {
  return doc ?? activeDocumentOrFallback();
}

function activeDocumentOrFallback(): Document {
  if (typeof activeDocument !== 'undefined') return activeDocument;
  return window.document;
}

export function createDiv(options?: SafeDomOptions, doc?: Document): HTMLDivElement {
  const element = resolveDocument(doc).createElement('div');
  applyOptions(element, options);
  return element;
}

export function createSpan(options?: SafeDomOptions, doc?: Document): HTMLSpanElement {
  const element = resolveDocument(doc).createElement('span');
  applyOptions(element, options);
  return element;
}

export function createEl<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  options?: SafeDomOptions,
  doc?: Document,
): HTMLElementTagNameMap[K] {
  const element = resolveDocument(doc).createElement(tag);
  applyOptions(element, options);
  return element;
}

function applyOptions(element: HTMLElement, options?: SafeDomOptions): void {
  if (!options) return;
  if (options.className) element.className = options.className;
  if (options.text !== undefined) element.textContent = options.text;
  if (options.title !== undefined) element.title = options.title;
  if (options.attrs) {
    for (const [key, value] of Object.entries(options.attrs)) {
      element.setAttribute(key, value);
    }
  }
}

export function clearChildren(element: HTMLElement): void {
  element.replaceChildren();
}

export function appendText(element: HTMLElement, text: string): void {
  element.appendChild(resolveDocument(element.ownerDocument).createTextNode(text));
}
