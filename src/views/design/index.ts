import type { DesignKit } from './contracts';
import { coverSrcOf, createCover, paletteOf, subjectOf } from './cover';
import { applyBackdrop, isGlass, setGlass, subscribeGlass } from './glass';
import { createIcon } from './icons';
import { isPlain, setPlain, subscribePlain } from './plain';
import { createCheerFigure, createTutorFace, createTutorFigure, createTutorReaction, getGroupCodeSrc } from './tutor';
import { createLine } from './words';

/** The whole design kit. The plain and glass choices are shared state, so every kit follows the same switches. */
export function createDesignKit(): DesignKit {
  return {
    createIcon,
    subjectOf,
    paletteOf,
    coverSrcOf,
    createCover,
    createTutorFace,
    createTutorReaction,
    createCheerFigure,
    createTutorFigure,
    createLine,
    isPlain,
    setPlain,
    subscribePlain,
    isGlass,
    setGlass,
    subscribeGlass,
    applyBackdrop,
    getGroupCodeSrc,
  };
}

export type * from './contracts';
export * from './cover';
export * from './glass';
export * from './icons';
export * from './plain';
export * from './tutor';
export * from './words';
