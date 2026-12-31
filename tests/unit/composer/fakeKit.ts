/**
 * A light stand-in for the design kit: an icon is an `svg` that says which one it is, a cover is a `div.dt2-art`
 * (the class the original's `Cover` wears) that says which topic it is for.
 */
import type { DesignIconName, DesignKit, DesignPalette, DesignSubject } from '@/views/design/contracts';

export interface FakeKit extends DesignKit {
  /** Every icon drawn, in the order they were drawn. */
  readonly icons: { readonly name: DesignIconName; readonly size: number }[];
  /** Every cover drawn, in the order they were drawn. */
  readonly covers: { readonly title: string; readonly draw: boolean }[];
}

export function createFakeKit(): FakeKit {
  const icons: { name: DesignIconName; size: number }[] = [];
  const covers: { title: string; draw: boolean }[] = [];
  const none = (): void => undefined;
  const off = (): (() => void) => none;
  return {
    icons,
    covers,
    createIcon(doc, name, size = 16) {
      const svg = doc.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('data-icon', name);
      svg.setAttribute('width', String(size));
      svg.setAttribute('height', String(size));
      icons.push({ name, size });
      return svg;
    },
    createCover(doc, title, options) {
      const el = doc.createElement('div');
      el.className = options?.className ?? 'dt2-art';
      el.setAttribute('data-cover', title);
      if (options?.draw) el.setAttribute('data-draw', 'true');
      covers.push({ title, draw: options?.draw === true });
      return el;
    },
    subjectOf: (): DesignSubject => 'other',
    paletteOf: (): DesignPalette => 'sea',
    coverSrcOf: (): string => '',
    createTutorFace: (): null => null,
    createTutorReaction: (): null => null,
    createCheerFigure: (): null => null,
    createTutorFigure: (): null => null,
    createLine(doc) {
      return doc.createDocumentFragment();
    },
    isPlain: (): boolean => false,
    setPlain: none,
    subscribePlain: off,
    isGlass: (): boolean => false,
    setGlass: none,
    subscribeGlass: off,
    applyBackdrop: off,
    getGroupCodeSrc: (): string => '',
  };
}

/** The names of the icons drawn so far. */
export const iconNames = (kit: FakeKit): DesignIconName[] => kit.icons.map((one) => one.name);
