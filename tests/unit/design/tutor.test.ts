import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import type { TutorReactionKind } from '@/views/design/contracts';
import { resetPlainForTests, setPlain } from '@/views/design/plain';
import { createCheerFigure, createTutorFace, createTutorFigure, createTutorReaction, getGroupCodeSrc } from '@/views/design/tutor';

const KINDS: readonly TutorReactionKind[] = ['think', 'aha', 'right', 'miss', 'bye'];
/** The picture file behind an image, e.g. `tutor-talk` for `/art/tutor-talk.webp`. */
const pictureOf = (src: string | null | undefined): string => /([\w-]+)\.webp/.exec(src ?? '')?.[1] ?? '';
const pictures = (el: Element | null): string[] => [...(el?.querySelectorAll('img') ?? [])].map((img) => pictureOf(img.getAttribute('src')));
const cheerAt = (turn: number): (string | boolean | null | undefined)[] => {
  const img = createCheerFigure(document, turn);
  return [pictureOf(img?.getAttribute('src')), img?.getAttribute('data-behind'), img?.hasAttribute('data-behind')];
};

beforeEach(() => {
  localStorage.clear();
  resetPlainForTests();
});

afterEach(() => {
  localStorage.clear();
  resetPlainForTests();
});

describe('tutor face', () => {
  it('shows one picture at rest and opens the mouth over it while talking', () => {
    expect(pictures(createTutorFace(document, { mood: 'calm' }))).toEqual(['tutor-calm']);
    expect(pictures(createTutorFace(document, { mood: 'think' }))).toEqual(['tutor-think']);
    expect(pictures(createTutorFace(document, { mood: 'talk' }))).toEqual(['tutor-calm', 'tutor-talk']);
    expect(pictures(createTutorFace(document))).toEqual(['tutor-calm']);
  });

  it('is built like the original markup', () => {
    const face = createTutorFace(document, { mood: 'talk', size: 40 });
    expect([face?.tagName, face?.className, face?.getAttribute('data-mood'), face?.getAttribute('aria-hidden')]).toEqual(['I', 'dt2-face', 'talk', 'true']);
    expect(face?.getAttribute('style')).toBe('width: 40px; height: 40px;');
    const [closed, open] = [...(face?.querySelectorAll('img') ?? [])];
    expect([closed?.className, open?.className]).toEqual(['', 'dt2-face-open']);
    expect([closed?.getAttribute('alt'), open?.getAttribute('alt')]).toEqual(['', '']);
    expect([closed?.getAttribute('draggable'), open?.getAttribute('draggable')]).toEqual(['false', 'false']);
    expect(createTutorFace(document, { mood: 'calm' })?.getAttribute('style')).toBeNull();
  });

  it('leaves only a moving dot while thinking in simple mode, and nothing else', () => {
    setPlain(true);
    expect((['calm', 'talk'] as const).map((mood) => createTutorFace(document, { mood }))).toEqual([null, null]);
    const dot = createTutorFace(document, { mood: 'think' });
    expect([dot?.tagName, dot?.className, dot?.getAttribute('aria-hidden'), dot?.childElementCount]).toEqual(['I', 'dt2-thinking', 'true', 0]);
    expect(createTutorFace(document, { mood: 'think', size: 40 })?.className).toBe('dt2-thinking');
  });
});

describe('tutor reactions', () => {
  it('gives each moment its own picture and leaves the words to the text next to it', () => {
    const made = KINDS.map((kind) => createTutorReaction(document, kind));
    expect(made.map((img) => img?.tagName)).toEqual(KINDS.map(() => 'IMG'));
    expect(made.map((img) => img?.className)).toEqual(KINDS.map(() => 'dt2-react'));
    expect(made.map((img) => img?.getAttribute('data-dt2-react'))).toEqual([...KINDS]);
    expect(made.map((img) => pictureOf(img?.getAttribute('src')))).toEqual(KINDS.map((kind) => `react-${kind}`));
    expect(new Set(made.map((img) => img?.getAttribute('src'))).size).toBe(5);
    for (const img of made) {
      expect(img?.getAttribute('alt')).toBe('');
      expect(img?.getAttribute('draggable')).toBe('false');
    }
  });

  it('shows no reactions in simple mode', () => {
    setPlain(true);
    expect(KINDS.map((kind) => createTutorReaction(document, kind))).toEqual(KINDS.map(() => null));
  });
});

describe('cheer figure', () => {
  it('changes pose with the day and stands behind the card on the days the picture only reaches the hem', () => {
    const first = createCheerFigure(document, 0);
    expect([first?.tagName, first?.className, ...cheerAt(0)]).toEqual(['IMG', 'dt2-tutor', 'cheer-read', null, false]);
    expect(cheerAt(1)).toEqual(['cheer-fist', '', true]);
    expect(cheerAt(2)).toEqual(['cheer-tea', '', true]);
    expect(cheerAt(3)[0]).toBe('cheer-read');
    expect(cheerAt(365)[0]).toBe('cheer-tea');
    for (const turn of [0, 1, 2, 7]) {
      expect(createCheerFigure(document, turn)?.getAttribute('alt')).toBe('');
      expect(createCheerFigure(document, turn)?.getAttribute('draggable')).toBe('false');
    }
  });

  it('never goes out of the list for odd day numbers', () => {
    expect(cheerAt(-1)[0]).toBe('cheer-tea');
    expect(cheerAt(-4)[0]).toBe('cheer-tea');
    expect(cheerAt(Number.NaN)[0]).toBe('cheer-read');
  });

  it('is hidden in simple mode', () => {
    setPlain(true);
    expect([createCheerFigure(document, 0), createCheerFigure(document, 1)]).toEqual([null, null]);
  });
});

describe('tutor figure and group code', () => {
  it('stands beside the placement with the same class the cheer poses use', () => {
    const figure = createTutorFigure(document);
    expect([figure?.tagName, figure?.className, pictureOf(figure?.getAttribute('src'))]).toEqual(['IMG', 'dt2-tutor', 'tutor']);
    expect([figure?.getAttribute('alt'), figure?.getAttribute('draggable'), figure?.hasAttribute('data-behind')]).toEqual(['', 'false', false]);
    setPlain(true);
    expect(createTutorFigure(document)).toBeNull();
  });

  it('hands out the group code picture whatever the mode', () => {
    expect(getGroupCodeSrc()).toContain('/wechat-group.webp');
    setPlain(true);
    expect(getGroupCodeSrc()).toContain('/wechat-group.webp');
  });
});
