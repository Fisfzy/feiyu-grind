export interface AffineMatrix {
  a: number;
  b: number;
  c: number;
  d: number;
  e: number;
  f: number;
  inverse(): AffineMatrix;
}

export function affineMatrix(a = 1, b = 0, c = 0, d = 1, e = 0, f = 0): AffineMatrix {
  return {
    a, b, c, d, e, f,
    inverse(): AffineMatrix {
      const det = a * d - b * c || 1;
      return affineMatrix(d / det, -b / det, -c / det, a / det, (c * f - d * e) / det, (b * e - a * f) / det);
    },
  };
}

interface MatrixLike extends AffineMatrix {
  matrixTransform?(pt: { x: number; y: number }): { x: number; y: number };
}

export function pointInMatrix(x: number, y: number, m: MatrixLike): { x: number; y: number } {
  return { x: m.a * x + m.c * y + m.e, y: m.b * x + m.d * y + m.f };
}

let installed = false;

/** Installs small SVG pointer/matrix shims missing in jsdom; browsers keep their native implementations. */
export function ensureSvgEnvironment(): void {
  if (installed || typeof globalThis === 'undefined') return;
  installed = true;
  const g = window as unknown as Record<string, unknown>;

  if (typeof g.DOMPoint !== 'function') {
    class DOMPointShim {
      x: number;
      y: number;
      z: number;
      w: number;
      constructor(x = 0, y = 0, z = 0, w = 1) {
        this.x = x; this.y = y; this.z = z; this.w = w;
      }
      matrixTransform(matrix: MatrixLike): DOMPointShim {
        const p = pointInMatrix(this.x, this.y, matrix);
        return new DOMPointShim(p.x, p.y, this.z, this.w);
      }
    }
    g.DOMPoint = DOMPointShim;
  }

  if (typeof g.DOMMatrix !== 'function') {
    class DOMMatrixShim {
      a: number; b: number; c: number; d: number; e: number; f: number;
      constructor(init?: Partial<MatrixLike>) {
        this.a = init?.a ?? 1; this.b = init?.b ?? 0;
        this.c = init?.c ?? 0; this.d = init?.d ?? 1;
        this.e = init?.e ?? 0; this.f = init?.f ?? 0;
      }
      inverse(): DOMMatrixShim {
        const m = affineMatrix(this.a, this.b, this.c, this.d, this.e, this.f).inverse();
        return new DOMMatrixShim(m);
      }
    }
    g.DOMMatrix = DOMMatrixShim;
  }

  if (typeof g.matchMedia !== 'function') {
    g.matchMedia = (query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addEventListener() {},
      removeEventListener() {},
      addListener() {},
      removeListener() {},
      dispatchEvent() { return false; },
    });
  }

  if (typeof g.ResizeObserver !== 'function') {
    class ResizeObserverShim {
      constructor(_cb: (entries: unknown[], observer: unknown) => void) {}
      observe(): void {}
      unobserve(): void {}
      disconnect(): void {}
    }
    g.ResizeObserver = ResizeObserverShim;
  }

  if (typeof Element !== 'undefined') {
    const proto = Element.prototype as unknown as Record<string, unknown>;
    if (typeof proto.setPointerCapture !== 'function') {
      const captures = new WeakMap<Element, Set<number>>();
      proto.setPointerCapture = function (this: Element, id: number): void {
        let set = captures.get(this);
        if (!set) { set = new Set(); captures.set(this, set); }
        set.add(id);
      };
      proto.releasePointerCapture = function (this: Element, id: number): void {
        captures.get(this)?.delete(id);
      };
      proto.hasPointerCapture = function (this: Element, id: number): boolean {
        return captures.get(this)?.has(id) ?? false;
      };
    }
  }

  if (typeof SVGElement !== 'undefined') {
    const svgProto = SVGElement.prototype as unknown as Record<string, unknown>;
    if (typeof svgProto.getScreenCTM !== 'function') {
      svgProto.getScreenCTM = function (this: SVGElement): AffineMatrix {
        const m = affineMatrix();
        return m;
      };
    }
  }
}
