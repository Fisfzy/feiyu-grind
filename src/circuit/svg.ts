export const SVG_NS = 'http://www.w3.org/2000/svg';

export function svg<K extends keyof SVGElementTagNameMap>(
  doc: Document,
  tag: K,
  attrs: Record<string, string | number | boolean | undefined> = {},
  children: readonly (Node | string)[] = [],
): SVGElementTagNameMap[K] {
  const el = doc.createElementNS(SVG_NS, tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (value === undefined || value === false) continue;
    if (value === true) el.setAttribute(key, '');
    else el.setAttribute(key, String(value));
  }
  for (const child of children) {
    if (typeof child === 'string') el.appendChild(doc.createTextNode(child));
    else el.appendChild(child);
  }
  return el;
}

export function html<K extends keyof HTMLElementTagNameMap>(
  doc: Document,
  tag: K,
  attrs: Record<string, string | number | boolean | undefined> = {},
  children: readonly (Node | string)[] = [],
): HTMLElementTagNameMap[K] {
  const el = doc.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (value === undefined || value === false) continue;
    if (key === 'textContent') el.textContent = String(value);
    else if (value === true) el.setAttribute(key, '');
    else el.setAttribute(key, String(value));
  }
  for (const child of children) {
    if (typeof child === 'string') el.appendChild(doc.createTextNode(child));
    else el.appendChild(child);
  }
  return el;
}

export function attachPress(el: Element, label: string, go: (() => void) | undefined, signal: AbortSignal): void {
  if (!go) return;
  el.setAttribute('role', 'button');
  el.setAttribute('tabindex', '0');
  el.setAttribute('aria-label', label);
  el.classList.add('dt2-dc-hot');
  el.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    go();
  }, { signal });
  el.addEventListener('keydown', (e) => {
    const ke = e as KeyboardEvent;
    if (ke.key === 'Enter' || ke.key === ' ') {
      ke.preventDefault();
      ke.stopPropagation();
      go();
    }
  }, { signal });
}
