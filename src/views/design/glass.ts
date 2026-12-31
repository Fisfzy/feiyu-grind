/**
 * Backdrop: solid or liquid glass. Once chosen it stays that way, and the home page, course page and whiteboard all
 * change together.
 *
 * A wallpaper makes the host's base color see-through so the picture behind shows. Our text cannot be read without
 * a backing, so every page looks for itself to see whether the base color is still there: people who never chose get
 * glass with a wallpaper and the original look without one; when solid is chosen, a solid coat is put over the
 * wallpaper too. No plugin names are recognized, only colors, so any wallpaper works the same.
 */
import type { ModeSwitch } from './plain';
import { createModeSwitch } from './plain';

/** Every sheet of glass. */
export const SHEETS =
  '.dt2-bar, .dt2-board-col, .dt2-chat-col, .dt2-today, .dt2-resume, .dt2-recall, .dt2-home-new, .dt2-shelf, .dt2-remove, .dt2-home-sample, .dt2-home-credit, .dt2-about-open, .dt2-home-failed';

const KEY = 'obsidsh-grind:glass';
/** How faint the base color has to be before the picture behind shows through. */
const SEEN_THROUGH = 0.95;
type Choice = 'glass' | 'solid' | null;
let choice: Choice | undefined;
let walled = false;
const listeners = new Set<() => void>();
const tell = (): void => { for (const listener of [...listeners]) listener(); };
const read = (): Choice => {
  if (choice === undefined) {
    try {
      const kept = localStorage.getItem(KEY);
      choice = kept === 'glass' || kept === 'solid' ? kept : null;
    } catch {
      choice = null;
    }
  }
  return choice;
};
export const isGlass = (): boolean => (read() ?? (walled ? 'glass' : 'solid')) === 'glass';
/** Whether a picture was measured behind the pages. */
export const isWalled = (): boolean => walled;

export function setGlass(next: boolean): void {
  choice = next ? 'glass' : 'solid';
  // Failing to store it (a private window, say) does not matter: it still applies this time.
  try { localStorage.setItem(KEY, choice); } catch { /* ignore */ }
  tell();
}
export function subscribeGlass(listener: () => void): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
/** Tests only: forgets the choice and what was measured, without touching the stored choice. */
export function resetGlassForTests(): void {
  choice = undefined;
  walled = false;
  tell();
}

/** How solid a color the browser computed is: `rgba(0, 0, 0, 0)`, `color(srgb 1 1 1 / 0.4)`. Without a stated alpha it is solid. */
export function solidity(color: string): number {
  const said = /^rgba\([^,]+,[^,]+,[^,]+,\s*([\d.]+)\s*\)$/.exec(color)?.[1] ?? /\/\s*([\d.]+%?)\s*\)$/.exec(color)?.[1];
  return said === undefined ? 1 : said.endsWith('%') ? Number.parseFloat(said) / 100 : Number(said);
}

/** Look up from this page: meeting a picture (a wallpaper) first means there is one; meeting a solid coat first means there is none. */
function pictureBehind(from: Element | null, view: Window): boolean {
  for (let at = from; at; at = at.parentElement) {
    for (const pseudo of ['', '::before', '::after']) {
      if (view.getComputedStyle(at, pseudo).backgroundImage !== 'none') return true;
    }
    if (solidity(view.getComputedStyle(at).backgroundColor) >= SEEN_THROUGH) return false;
  }
  return false;
}

/**
 * One per page. It measures the base color, writes the result on the page and the styles follow; without a
 * wallpaper the glass sheets sit on a wash of their own. Returns the cleanup function for when the page goes away.
 */
export function applyBackdrop(pageEl: HTMLElement): () => void {
  const doc = pageEl.ownerDocument;
  const view = doc.defaultView;
  // Measure the base color given from outside: when solid is chosen this page changes it back to solid itself,
  // and measuring itself would make the wallpaper look gone.
  const outside = pageEl.parentElement;
  const probe = doc.createElement('i');
  probe.hidden = true;
  pageEl.prepend(probe);

  let frame = 0;
  const look = (): void => {
    if (!view) return;
    const base = outside ? view.getComputedStyle(outside).getPropertyValue('--background-primary').trim() : '';
    probe.style.setProperty('background-color', base || '#fff');
    const now = solidity(view.getComputedStyle(probe).backgroundColor) < SEEN_THROUGH || pictureBehind(outside, view);
    if (now !== walled) {
      walled = now;
      tell();
    }
  };

  let stopLens: (() => void) | undefined;
  const paint = (): void => {
    const glass = isGlass();
    const back = glass ? 'glass' : walled ? 'solid' : null;
    if (back) pageEl.dataset.dt2Back = back;
    else delete pageEl.dataset.dt2Back;
    pageEl.toggleAttribute('data-dt2-wall', walled);
    if (glass && !stopLens) stopLens = bendEdges(pageEl, SHEETS);
    else if (!glass && stopLens) {
      stopLens();
      stopLens = undefined;
    }
  };

  look();
  const unsubscribe = subscribeGlass(paint);
  paint();

  // A wallpaper can be switched on and off at any time. It changes the style of some layer outside,
  // or adds a style sheet to the head.
  const later = (): void => {
    if (view && !frame) {
      frame = view.requestAnimationFrame(() => {
        frame = 0;
        look();
      });
    }
  };
  const watch = view ? new MutationObserver(later) : undefined;
  if (watch) {
    for (let up = outside; up; up = up.parentElement) watch.observe(up, { attributes: true, attributeFilter: ['class', 'style'] });
    if (doc.head) watch.observe(doc.head, { childList: true });
  }
  return () => {
    watch?.disconnect();
    if (view) view.cancelAnimationFrame(frame);
    unsubscribe();
    stopLens?.();
    probe.remove();
    delete pageEl.dataset.dt2Back;
    pageEl.removeAttribute('data-dt2-wall');
  };
}

const COPY = {
  zh: { name: '背景', off: '实底', on: '液态玻璃', hint: '装了壁纸时，玻璃能让壁纸透出来，字也看得清。' },
  en: { name: 'Background', off: 'Solid', on: 'Liquid glass', hint: 'With a wallpaper, glass lets it show through and keeps the text readable.' },
} as const;

/** Two-option slider for the backdrop. It follows the choice, so every switch on the page changes together. */
export function createGlassSwitch(doc: Document, locale: 'zh' | 'en'): ModeSwitch {
  return createModeSwitch(doc, COPY[locale], 'data-dt2-glass', isGlass, setGlass, subscribeGlass);
}

/**
 * The rim of the liquid glass bends what is behind inward, like a slab of thick glass.
 *
 * Every sheet gets a map drawn for its own size saying "which way and how far", handed to the browser's filter.
 * Only Chromium (which Obsidian desktop is) understands this filter; elsewhere the glass is still frosted, only the
 * rim does not bend. Nothing is redrawn while the size stays the same, and equal sizes share one map.
 *
 * The same spot holds two "press the light and dark" curves: in dark mode only the light parts are pressed and the
 * dark ones come through as they are; in light mode the other way round. Whether the wallpaper is light or dark,
 * the text stays readable, so the sheets need not sit on a very solid coat. A page that understands the filter is
 * marked `data-dt2-clear`, and `dsh-ui.css` swaps in a more see-through set for it.
 */
const NS = 'http://www.w3.org/2000/svg';
/** How wide the bent rim is, and how far it moves at most (pixels). */
const EDGE = 36;
const BEND = 110;
/** The map is drawn shrunk; scaled up the difference cannot be seen, and it computes faster. */
const COARSE = 2;

/** From darkest to lightest, how bright each tenth becomes. Dark: even the lightest picture stays under 0.36; light: even the darkest stays above 0.67. */
export const TONES = {
  dark: [0.05, 0.15, 0.215, 0.253, 0.275, 0.293, 0.308, 0.322, 0.335, 0.348, 0.36],
  light: [0.67, 0.69, 0.712, 0.735, 0.76, 0.788, 0.818, 0.852, 0.892, 0.942, 1],
} as const;

const able = (view: Window): boolean =>
  /Chrome\//.test(view.navigator.userAgent)
  && typeof ResizeObserver === 'function'
  && typeof CSS !== 'undefined'
  && CSS.supports('backdrop-filter', 'url(#a) blur(1px)');

/** A point inside a rounded box: how far in from the edge, and which way the nearest edge faces. */
export function edgeAt(
  x: number, y: number, w: number, h: number, r: number,
): { readonly deep: number; readonly nx: number; readonly ny: number } {
  const [px, py] = [x - w / 2, y - h / 2];
  const [qx, qy] = [Math.abs(px) - (w / 2 - r), Math.abs(py) - (h / 2 - r)];
  if (qx > 0 && qy > 0) {
    const far = Math.hypot(qx, qy) || 1;
    return { deep: r - far, nx: (Math.sign(px) * qx) / far, ny: (Math.sign(py) * qy) / far };
  }
  return qx > qy ? { deep: r - qx, nx: Math.sign(px), ny: 0 } : { deep: r - qy, nx: 0, ny: Math.sign(py) };
}

function drawMap(doc: Document, w: number, h: number, r: number): string | null {
  const canvas = doc.createElement('canvas');
  const cw = Math.ceil(w / COARSE);
  const ch = Math.ceil(h / COARSE);
  canvas.width = cw;
  canvas.height = ch;
  const pen = canvas.getContext('2d');
  if (!pen) return null;
  const image = pen.createImageData(cw, ch);
  for (let y = 0; y < ch; y++) {
    for (let x = 0; x < cw; x++) {
      const { deep, nx, ny } = edgeAt((x + 0.5) * COARSE, (y + 0.5) * COARSE, w, h, r);
      // The closer to the edge the harder it bends; it flattens again very quickly inward.
      const bend = Math.max(0, Math.min(1, 1 - deep / EDGE)) ** 2.4;
      image.data.set([128 - nx * bend * 127, 128 - ny * bend * 127, 128, 255], (y * cw + x) * 4);
    }
  }
  pen.putImageData(image, 0, 0);
  return canvas.toDataURL();
}

function toneFilters(doc: Document): DocumentFragment {
  const fragment = doc.createDocumentFragment();
  for (const [name, table] of Object.entries(TONES)) {
    const filter = doc.createElementNS(NS, 'filter');
    filter.setAttribute('id', `dt2-tone-${name}`);
    filter.setAttribute('color-interpolation-filters', 'sRGB');
    const transfer = doc.createElementNS(NS, 'feComponentTransfer');
    for (const one of ['R', 'G', 'B']) {
      const func = doc.createElementNS(NS, `feFunc${one}`);
      func.setAttribute('type', 'table');
      func.setAttribute('tableValues', table.join(' '));
      transfer.appendChild(func);
    }
    filter.appendChild(transfer);
    fragment.appendChild(filter);
  }
  return fragment;
}

function lensFilter(doc: Document, id: string, w: number, h: number, map: string): SVGFilterElement {
  const filter = doc.createElementNS(NS, 'filter');
  filter.setAttribute('id', id);
  filter.setAttribute('x', '0');
  filter.setAttribute('y', '0');
  filter.setAttribute('width', String(w));
  filter.setAttribute('height', String(h));
  filter.setAttribute('filterUnits', 'userSpaceOnUse');
  filter.setAttribute('primitiveUnits', 'userSpaceOnUse');
  filter.setAttribute('color-interpolation-filters', 'sRGB');
  const image = doc.createElementNS(NS, 'feImage');
  image.setAttribute('href', map);
  image.setAttribute('x', '0');
  image.setAttribute('y', '0');
  image.setAttribute('width', String(w));
  image.setAttribute('height', String(h));
  image.setAttribute('preserveAspectRatio', 'none');
  image.setAttribute('result', 'm');
  const displace = doc.createElementNS(NS, 'feDisplacementMap');
  displace.setAttribute('in', 'SourceGraphic');
  displace.setAttribute('in2', 'm');
  displace.setAttribute('scale', String(BEND));
  displace.setAttribute('xChannelSelector', 'R');
  displace.setAttribute('yChannelSelector', 'G');
  filter.append(image, displace);
  return filter;
}

/** Watches the sheets in a page and swaps the map whenever a size changes. Returns the cleanup function. */
export function bendEdges(page: HTMLElement, sheets: string): () => void {
  const doc = page.ownerDocument;
  const view = doc.defaultView;
  if (!view || !able(view)) return () => undefined;
  // Out of flow and without a box (`.dt2-lens` in `dsh-ui.css`): filters in a `display: none` svg are not usable everywhere.
  const store = doc.createElementNS(NS, 'svg');
  store.setAttribute('class', 'dt2-lens');
  store.setAttribute('aria-hidden', 'true');
  store.appendChild(toneFilters(doc));
  page.appendChild(store);
  page.toggleAttribute('data-dt2-clear', true);
  const made = new Map<string, string>();
  /** Observed elements by identity: the observer reports the same objects back. */
  const known = new Map<Element, HTMLElement>();
  const fit = (sheet: HTMLElement): void => {
    const [w, h] = [sheet.offsetWidth, sheet.offsetHeight];
    if (w < EDGE || h < EDGE) return;
    const r = Math.min(Number.parseFloat(view.getComputedStyle(sheet).borderTopLeftRadius) || 0, w / 2, h / 2);
    const key = [w, h, Math.round(r)].join('-');
    if (!made.has(key)) {
      const map = drawMap(doc, w, h, r);
      if (!map) return;
      // Dragging a window leaves a trail of used sizes behind.
      if (made.size > 40) {
        made.clear();
        store.replaceChildren(toneFilters(doc));
      }
      const id = `dt2-lens-${key}`;
      store.appendChild(lensFilter(doc, id, w, h, map));
      made.set(key, `url(#${id})`);
    }
    const lens = made.get(key);
    if (lens !== undefined) sheet.style.setProperty('--dt2-lens', lens);
  };
  let timer: number | undefined;
  const waiting = new Set<HTMLElement>();
  const sizes = new ResizeObserver((entries) => {
    for (const { target } of entries) {
      const sheet = known.get(target);
      if (sheet) waiting.add(sheet);
    }
    view.clearTimeout(timer);
    timer = view.setTimeout(() => {
      for (const sheet of waiting) {
        if (sheet.isConnected) fit(sheet);
      }
      waiting.clear();
    }, 80);
  });
  const find = (): void => {
    for (const [element, sheet] of known) {
      if (element.isConnected) continue;
      sizes.unobserve(element);
      known.delete(element);
      waiting.delete(sheet);
    }
    for (const sheet of page.querySelectorAll<HTMLElement>(sheets)) {
      if (known.has(sheet)) continue;
      known.set(sheet, sheet);
      sizes.observe(sheet);
    }
  };
  find();
  const added = new MutationObserver(find);
  added.observe(page, { childList: true, subtree: true });
  return () => {
    added.disconnect();
    sizes.disconnect();
    view.clearTimeout(timer);
    for (const sheet of known.values()) sheet.style.removeProperty('--dt2-lens');
    page.removeAttribute('data-dt2-clear');
    store.remove();
  };
}
