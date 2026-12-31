import type { Component } from 'obsidian';

const SVG_NS = 'http://www.w3.org/2000/svg';
const EDGE = 36;
const BEND = 110;
const COARSE = 2;
const MAX_FILTERS = 40;

export const GLASS_TONES = {
  dark: [0.05, 0.15, 0.215, 0.253, 0.275, 0.293, 0.308, 0.322, 0.335, 0.348, 0.36],
  light: [0.67, 0.69, 0.712, 0.735, 0.76, 0.788, 0.818, 0.852, 0.892, 0.942, 1],
} as const;

export interface EdgeVector {
  readonly deep: number;
  readonly nx: number;
  readonly ny: number;
}

export function edgeAt(x: number, y: number, w: number, h: number, r: number): EdgeVector {
  const px = x - w / 2, py = y - h / 2;
  const qx = Math.abs(px) - (w / 2 - r), qy = Math.abs(py) - (h / 2 - r);
  if (qx > 0 && qy > 0) {
    const far = Math.hypot(qx, qy) || 1;
    return { deep: r - far, nx: (Math.sign(px) * qx) / far, ny: (Math.sign(py) * qy) / far };
  }
  return qx > qy ? { deep: r - qx, nx: Math.sign(px), ny: 0 } : { deep: r - qy, nx: 0, ny: Math.sign(py) };
}

export function solidity(color: string): number {
  const said = /^rgba\([^,]+,[^,]+,[^,]+,\s*([\d.]+)\s*\)$/.exec(color)?.[1] ?? /\/\s*([\d.]+%?)\s*\)$/.exec(color)?.[1];
  return said === undefined ? 1 : said.endsWith('%') ? Number.parseFloat(said) / 100 : Number(said);
}

export type DisplacementMapProvider = (width: number, height: number, radius: number) => string | null;

export function defaultDisplacementMap(width: number, height: number, radius: number): string | null {
  const doc = window.document;
  if (!doc) return null;
  const canvas = doc.createElement('canvas');
  canvas.width = Math.max(1, Math.ceil(width / COARSE));
  canvas.height = Math.max(1, Math.ceil(height / COARSE));
  let pen: CanvasRenderingContext2D | null = null;
  try {
    pen = canvas.getContext('2d');
  } catch {
    return null;
  }
  if (!pen) return null;
  const image = pen.createImageData(canvas.width, canvas.height);
  for (let y = 0; y < canvas.height; y += 1) {
    for (let x = 0; x < canvas.width; x += 1) {
      const { deep, nx, ny } = edgeAt((x + 0.5) * COARSE, (y + 0.5) * COARSE, width, height, radius);
      const bend = Math.max(0, Math.min(1, 1 - deep / EDGE)) ** 2.4;
      image.data.set([128 - nx * bend * 127, 128 - ny * bend * 127, 128, 255], (y * canvas.width + x) * 4);
    }
  }
  pen.putImageData(image, 0, 0);
  try {
    return canvas.toDataURL('image/png');
  } catch {
    return null;
  }
}

export interface LiquidGlassController {
  readonly svg: SVGSVGElement;
  refresh(): void;
  setEnabled(enabled: boolean): void;
  isEnabled(): boolean;
  dispose(): void;
}

export interface LiquidGlassOptions {
  readonly enabled?: boolean;
  readonly selector?: string;
  readonly mapProvider?: DisplacementMapProvider;
  readonly idPrefix?: string;
}

/**
 * Native SVG liquid-glass filter creation. Every filter and primitive is built with createElementNS;
 * all observers, timers and DOM nodes are released on dispose (registered with the owning Component).
 */
export function createLiquidGlass(host: HTMLElement, owner: Component, options: LiquidGlassOptions = {}): LiquidGlassController {
  const doc = host.ownerDocument;
  const prefix = options.idPrefix ?? `dsh-grind-lens-${Math.random().toString(36).slice(2, 9)}`;
  const selector = options.selector ?? '[data-dsh-grind-glass]';
  const mapProvider = options.mapProvider ?? defaultDisplacementMap;
  const svg = doc.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('class', 'dsh-grind-glass-defs');
  svg.setAttribute('width', '0');
  svg.setAttribute('height', '0');
  const defs = doc.createElementNS(SVG_NS, 'defs');
  svg.appendChild(defs);

  for (const [name, table] of Object.entries(GLASS_TONES)) {
    const filter = doc.createElementNS(SVG_NS, 'filter');
    filter.setAttribute('id', `${prefix}-tone-${name}`);
    filter.setAttribute('color-interpolation-filters', 'sRGB');
    const transfer = doc.createElementNS(SVG_NS, 'feComponentTransfer');
    for (const channel of ['R', 'G', 'B']) {
      const func = doc.createElementNS(SVG_NS, `feFunc${channel}`);
      func.setAttribute('type', 'table');
      func.setAttribute('tableValues', table.join(' '));
      transfer.appendChild(func);
    }
    filter.appendChild(transfer);
    defs.appendChild(filter);
  }
  host.prepend(svg);

  let enabled = options.enabled ?? true;
  let disposed = false;
  const made = new Map<string, string>();
  const seen = new Set<HTMLElement>();
  let timer: number | undefined;

  const clearFilterStyles = (): void => {
    for (const el of seen) el.style.removeProperty('--dsh-grind-lens');
    host.removeAttribute('data-dsh-grind-clear');
  };

  const applyEnabled = (): void => {
    if (enabled && !disposed) {
      host.setAttribute('data-dsh-grind-glass-mode', 'on');
      host.setAttribute('data-dsh-grind-clear', '');
      for (const el of seen) {
        const key = lensKey(el);
        const value = made.get(key);
        if (value) el.style.setProperty('--dsh-grind-lens', value);
      }
    } else {
      host.setAttribute('data-dsh-grind-glass-mode', 'off');
      clearFilterStyles();
    }
  };

  const lensKey = (el: HTMLElement): string => {
    const w = el.offsetWidth, h = el.offsetHeight;
    const r = Math.min(Number.parseFloat(doc.defaultView?.getComputedStyle(el).borderTopLeftRadius ?? '0') || 0, w / 2, h / 2);
    return [w, h, Math.round(r)].join('-');
  };

  const fit = (sheet: HTMLElement): void => {
    const w = sheet.offsetWidth, h = sheet.offsetHeight;
    if (w < EDGE || h < EDGE) return;
    const r = Math.min(Number.parseFloat(doc.defaultView?.getComputedStyle(sheet).borderTopLeftRadius ?? '0') || 0, w / 2, h / 2);
    const key = [w, h, Math.round(r)].join('-');
    if (!made.has(key)) {
      const map = mapProvider(w, h, r);
      if (!map || !/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(map)) return;
      if (made.size >= MAX_FILTERS) {
        for (const el of seen) el.style.removeProperty('--dsh-grind-lens');
        for (const node of [...defs.childNodes]) {
          if (node.nodeType === 1 && (node as Element).getAttribute('data-lens') === 'true') node.remove();
        }
        made.clear();
      }
      const id = `${prefix}-f-${key}`;
      const filter = doc.createElementNS(SVG_NS, 'filter');
      filter.setAttribute('data-lens', 'true');
      filter.setAttribute('id', id);
      filter.setAttribute('x', '0');
      filter.setAttribute('y', '0');
      filter.setAttribute('width', String(w));
      filter.setAttribute('height', String(h));
      filter.setAttribute('filterUnits', 'userSpaceOnUse');
      filter.setAttribute('primitiveUnits', 'userSpaceOnUse');
      filter.setAttribute('color-interpolation-filters', 'sRGB');
      const image = doc.createElementNS(SVG_NS, 'feImage');
      image.setAttribute('href', map);
      image.setAttribute('x', '0');
      image.setAttribute('y', '0');
      image.setAttribute('width', String(w));
      image.setAttribute('height', String(h));
      image.setAttribute('preserveAspectRatio', 'none');
      image.setAttribute('result', 'map');
      const displacement = doc.createElementNS(SVG_NS, 'feDisplacementMap');
      displacement.setAttribute('in', 'SourceGraphic');
      displacement.setAttribute('in2', 'map');
      displacement.setAttribute('scale', String(BEND));
      displacement.setAttribute('xChannelSelector', 'R');
      displacement.setAttribute('yChannelSelector', 'G');
      filter.append(image, displacement);
      defs.appendChild(filter);
      made.set(key, `url(#${id})`);
    }
    if (enabled) sheet.style.setProperty('--dsh-grind-lens', made.get(key)!);
  };

  const discover = (): void => {
    if (disposed) return;
    for (const sheet of [...seen]) {
      if (!sheet.isConnected) {
        observer?.unobserve(sheet);
        seen.delete(sheet);
      }
    }
    const targets: HTMLElement[] = [];
    if (host.matches(selector)) targets.push(host);
    for (const el of host.querySelectorAll<HTMLElement>(selector)) targets.push(el);
    for (const target of targets) {
      if (!seen.has(target)) {
        seen.add(target);
        observer?.observe(target);
      }
      fit(target);
    }
    applyEnabled();
  };

  const schedule = (): void => {
    if (timer !== undefined) window.clearTimeout(timer);
    timer = window.setTimeout(() => { timer = undefined; discover(); }, 60);
  };

  const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(schedule) : undefined;
  let mutation: MutationObserver | undefined;
  if (typeof MutationObserver === 'function') {
    mutation = new MutationObserver((records) => {
      if (records.some((record) => record.target !== svg && !(record.target.nodeType === 1 && svg.contains(record.target)))) schedule();
    });
    mutation.observe(host, { childList: true, subtree: true });
  }

  const dispose = (): void => {
    if (disposed) return;
    disposed = true;
    if (timer !== undefined) window.clearTimeout(timer);
    timer = undefined;
    observer?.disconnect();
    mutation?.disconnect();
    clearFilterStyles();
    host.removeAttribute('data-dsh-grind-glass-mode');
    svg.remove();
  };

  owner.register(dispose);
  discover();

  return {
    svg,
    refresh: discover,
    setEnabled(next: boolean) {
      enabled = next;
      if (enabled) discover();
      else applyEnabled();
    },
    isEnabled: () => enabled,
    dispose,
  };
}

export { BEND as GLASS_BEND,EDGE as GLASS_EDGE };
