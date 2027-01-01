import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  applyBackdrop,
  bendEdges,
  createGlassSwitch,
  edgeAt,
  isGlass,
  isWalled,
  resetGlassForTests,
  setGlass,
  solidity,
  subscribeGlass,
  TONES,
} from '@/views/design/glass';

const KEY = 'feiyu-grind:glass';
const BASE = '--background-primary';
const SVG = 'http://www.w3.org/2000/svg';

const real = globalThis.getComputedStyle;
let root: HTMLElement;
let page: HTMLElement;
let stop: (() => void) | undefined;

/** jsdom does not compute variables; this stands in and walks up for the host's base color. With solid chosen, our own sheet turns the base solid again on that page. */
const baseAt = (at: Element | null): string => {
  if (!at) return '#fff';
  if (at instanceof HTMLElement && at.dataset.dt2Back === 'solid') return '#fff';
  return (at as HTMLElement).style.getPropertyValue(BASE) || baseAt(at.parentElement);
};
const install = (): void => {
  globalThis.getComputedStyle = ((at: Element) => {
    const style = (at as HTMLElement).style;
    const said = style.backgroundColor.startsWith('var(') ? baseAt(at) : style.backgroundColor;
    return {
      backgroundColor: said === 'transparent' ? 'rgba(0, 0, 0, 0)' : 'rgb(255, 255, 255)',
      backgroundImage: 'none',
      getPropertyValue: () => baseAt(at),
    };
  }) as unknown as typeof getComputedStyle;
};

/** A wallpaper plugin makes the host base color see-through; the page looks again on the next frame. */
const wallpaper = async (on: boolean): Promise<void> => {
  document.body.style.setProperty(BASE, on ? 'transparent' : '');
  await new Promise((done) => setTimeout(done, 40));
};
const settle = (): Promise<void> => new Promise((done) => setTimeout(done, 40));

describe('solidity', () => {
  it('reads how solid a color the browser wrote, in every notation', () => {
    expect(solidity('rgb(255, 255, 255)')).toBe(1);
    expect(solidity('rgba(0, 0, 0, 0)')).toBe(0);
    expect(solidity('color(srgb 1 1 1 / 0.4)')).toBe(0.4);
    expect(solidity('oklch(0.9 0.1 20 / 35%)')).toBe(0.35);
    expect(solidity('')).toBe(1);
  });
});

describe('edgeAt', () => {
  it('bends towards the nearest edge and not at all in the middle', () => {
    expect(edgeAt(2, 50, 200, 100, 20)).toMatchObject({ nx: -1, ny: 0, deep: 2 });
    expect(edgeAt(100, 97, 200, 100, 20)).toMatchObject({ nx: 0, ny: 1, deep: 3 });
    const corner = edgeAt(195, 5, 200, 100, 20);
    expect(corner.nx).toBeGreaterThan(0);
    expect(corner.ny).toBeLessThan(0);
    expect(edgeAt(100, 50, 200, 100, 20).deep).toBe(50);
  });

  it('keeps the tone curves that keep text readable', () => {
    expect(TONES.dark).toHaveLength(11);
    expect(TONES.light).toHaveLength(11);
    expect(Math.max(...TONES.dark)).toBeLessThanOrEqual(0.36);
    expect(Math.min(...TONES.light)).toBeGreaterThanOrEqual(0.67);
  });
});

describe('backdrop choice', () => {
  beforeEach(() => {
    localStorage.clear();
    resetGlassForTests();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('is the original look by default: neither glass nor a measured wallpaper', () => {
    expect(isGlass()).toBe(false);
    expect(isWalled()).toBe(false);
    expect(localStorage.getItem(KEY)).toBeNull();
  });

  it('stores glass or solid under the plugin key and tells every subscriber', () => {
    const seen: boolean[] = [];
    const off = subscribeGlass(() => seen.push(isGlass()));
    setGlass(true);
    expect(isGlass()).toBe(true);
    expect(localStorage.getItem(KEY)).toBe('glass');
    setGlass(false);
    expect(isGlass()).toBe(false);
    expect(localStorage.getItem(KEY)).toBe('solid');
    expect(seen).toEqual([true, false]);
    off();
    setGlass(true);
    expect(seen).toEqual([true, false]);
    expect(localStorage.getItem('dsh-diagnostic-tutor:glass')).toBeNull();
  });

  it('forgets the measured state on reset but reads the stored choice again', () => {
    setGlass(true);
    resetGlassForTests();
    expect(isGlass()).toBe(true);
    localStorage.setItem(KEY, 'solid');
    resetGlassForTests();
    expect(isGlass()).toBe(false);
  });

  it('still applies for this session when the storage refuses', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError');
    });
    expect(() => setGlass(true)).not.toThrow();
    expect(isGlass()).toBe(true);
  });
});

describe('applyBackdrop', () => {
  beforeEach(() => {
    localStorage.clear();
    resetGlassForTests();
    install();
    root = document.body.appendChild(document.createElement('div'));
    root.className = 'feiyu-grind-root';
    page = root.appendChild(document.createElement('div'));
    page.className = 'dt2-home';
    stop = undefined;
  });

  afterEach(async () => {
    stop?.();
    stop = undefined;
    globalThis.getComputedStyle = real;
    await settle();
  });

  it('changes nothing for someone without a wallpaper who never chose', async () => {
    stop = applyBackdrop(page);
    await settle();
    expect(page.dataset.dt2Back).toBeUndefined();
    expect(page.hasAttribute('data-dt2-wall')).toBe(false);
    expect(isWalled()).toBe(false);
    expect(document.querySelector('style')).toBeNull();
  });

  it('follows the wallpaper until a choice is made, then listens to the choice', async () => {
    stop = applyBackdrop(page);
    await wallpaper(true);
    expect([page.dataset.dt2Back, page.hasAttribute('data-dt2-wall')]).toEqual(['glass', true]);
    await wallpaper(false);
    expect([page.dataset.dt2Back, page.hasAttribute('data-dt2-wall')]).toEqual([undefined, false]);

    await wallpaper(true);
    setGlass(false);
    expect(page.dataset.dt2Back).toBe('solid');
    expect(localStorage.getItem(KEY)).toBe('solid');
    // the outside wiggling must not make the page measure its own solid coat as "no wallpaper"
    document.body.dataset.any = '1';
    await settle();
    expect(page.dataset.dt2Back).toBe('solid');
    await wallpaper(false);
    // without a wallpaper the plain look already is solid, so no coat is needed
    expect(page.dataset.dt2Back).toBeUndefined();
    setGlass(true);
    expect(page.dataset.dt2Back).toBe('glass');
    resetGlassForTests();
    await wallpaper(false);
    expect(page.dataset.dt2Back).toBe('glass');
  });

  it('also works when the page is the root itself', async () => {
    stop = applyBackdrop(root);
    setGlass(true);
    expect(root.dataset.dt2Back).toBe('glass');
    expect(root.querySelector(':scope > i[hidden]')).not.toBeNull();
  });

  it('cleans up everything it put on the page and stops watching', async () => {
    const disconnect = vi.spyOn(MutationObserver.prototype, 'disconnect');
    const cancel = vi.spyOn(window, 'cancelAnimationFrame');
    stop = applyBackdrop(page);
    await wallpaper(true);
    expect(page.dataset.dt2Back).toBe('glass');
    stop();
    stop = undefined;
    expect(page.querySelector(':scope > i[hidden]')).toBeNull();
    expect([page.hasAttribute('data-dt2-back'), page.hasAttribute('data-dt2-wall')]).toEqual([false, false]);
    expect(disconnect).toHaveBeenCalled();
    expect(cancel).toHaveBeenCalled();
    await wallpaper(false);
    await wallpaper(true);
    expect(page.dataset.dt2Back).toBeUndefined();
    expect(page.querySelector('i[hidden]')).toBeNull();
  });
});

describe('backdrop switch', () => {
  beforeEach(() => {
    localStorage.clear();
    resetGlassForTests();
  });

  it('is a two-option slider bound to the stored choice', () => {
    const control = createGlassSwitch(document, 'zh');
    const seg = control.el.querySelector('.dt2-seg');
    const [off, on] = [...control.el.querySelectorAll('button')];
    expect([off?.textContent, on?.textContent]).toEqual(['实底', '液态玻璃']);
    expect(off?.getAttribute('aria-pressed')).toBe('true');
    expect(seg?.getAttribute('data-at')).toBe('0');
    on?.click();
    expect(isGlass()).toBe(true);
    expect(localStorage.getItem(KEY)).toBe('glass');
    expect(seg?.getAttribute('data-at')).toBe('1');
    control.destroy();
  });
});

describe('bendEdges', () => {
  afterEach(() => {
    Reflect.deleteProperty(navigator, 'userAgent');
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('does nothing where the browser cannot bend the rim', () => {
    const host = document.createElement('div');
    expect(bendEdges(host, '.dt2-today')).toBeTypeOf('function');
    expect(host.childElementCount).toBe(0);
    expect(host.hasAttribute('data-dt2-clear')).toBe(false);
  });

  it('builds the lens store with the SVG namespace only and takes it away again', async () => {
    Object.defineProperty(navigator, 'userAgent', { value: 'Mozilla/5.0 Chrome/120.0.0.0 Safari/537.36', configurable: true });
    vi.stubGlobal('CSS', { supports: () => true });
    const observed: Element[] = [];
    const disconnected: number[] = [];
    let reported: ((entries: { target: Element }[]) => void) | undefined;
    class FakeSizes {
      constructor(callback: (entries: { target: Element }[]) => void) { reported = callback; }
      observe(target: Element): void { observed.push(target); }
      unobserve(): void { /* not needed here */ }
      disconnect(): void { disconnected.push(1); }
    }
    vi.stubGlobal('ResizeObserver', FakeSizes);
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
      createImageData: (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }),
      putImageData: () => undefined,
    } as unknown as CanvasRenderingContext2D);
    vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue('data:image/png;base64,AAAA');

    const host = document.createElement('div');
    const sheet = host.appendChild(document.createElement('section'));
    sheet.className = 'dt2-today';
    Object.defineProperty(sheet, 'offsetWidth', { value: 400, configurable: true });
    Object.defineProperty(sheet, 'offsetHeight', { value: 200, configurable: true });
    document.body.appendChild(host);

    const stopLens = bendEdges(host, '.dt2-today');
    try {
      const store = host.querySelector(':scope > svg');
      expect(store?.namespaceURI).toBe(SVG);
      expect(store?.classList.contains('dt2-lens')).toBe(true);
      expect(store?.getAttribute('aria-hidden')).toBe('true');
      const ids = [...(store?.querySelectorAll('filter') ?? [])].map((filter) => filter.getAttribute('id'));
      expect(ids).toEqual(['dt2-tone-dark', 'dt2-tone-light']);
      const namespaces = [...(store?.querySelectorAll('*') ?? [])].map((node) => node.namespaceURI);
      expect(new Set(namespaces)).toEqual(new Set([SVG]));
      expect(host.hasAttribute('data-dt2-clear')).toBe(true);
      expect(observed).toEqual([sheet]);

      // the map is only drawn once the sheet has a size, a moment after the observer reports it
      expect(sheet.style.getPropertyValue('--dt2-lens')).toBe('');
      expect(reported).toBeTypeOf('function');
      reported?.([{ target: sheet }]);
      await new Promise((done) => setTimeout(done, 120));
      expect(sheet.style.getPropertyValue('--dt2-lens')).toMatch(/^url\(#dt2-lens-400-200-\d+\)$/);
      expect(store?.querySelector('feDisplacementMap')?.getAttribute('scale')).toBe('110');
      expect(store?.querySelector('feImage')?.getAttribute('href')).toBe('data:image/png;base64,AAAA');

      stopLens();
      expect(disconnected.length).toBeGreaterThanOrEqual(1);
      expect(host.querySelector('svg')).toBeNull();
      expect(host.hasAttribute('data-dt2-clear')).toBe(false);
      expect(sheet.style.getPropertyValue('--dt2-lens')).toBe('');
    } finally {
      host.remove();
    }
  });
});
