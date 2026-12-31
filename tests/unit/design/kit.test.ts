import { describe, expect, it } from 'vitest';

import type { DesignKit } from '@/views/design/contracts';
import { createDesignKit } from '@/views/design/index';

/** Every member of the frozen contract, so a kit that forgets one fails here and not in a view. */
const MEMBERS: readonly (keyof DesignKit)[] = [
  'createIcon', 'subjectOf', 'paletteOf', 'coverSrcOf', 'createCover', 'createTutorFace', 'createTutorReaction',
  'createCheerFigure', 'createTutorFigure', 'createLine', 'isPlain', 'setPlain', 'subscribePlain', 'isGlass',
  'setGlass', 'subscribeGlass', 'applyBackdrop', 'getGroupCodeSrc',
];

describe('createDesignKit', () => {
  it('implements the whole frozen contract', () => {
    const kit: DesignKit = createDesignKit();
    expect(Object.keys(kit).sort()).toEqual([...MEMBERS].sort());
    const kinds = MEMBERS.map((member) => typeof kit[member]);
    expect(kinds).toEqual(MEMBERS.map(() => 'function'));
  });

  it('works end to end on the document it is given', () => {
    const kit = createDesignKit();
    expect(kit.createIcon(document, 'check').namespaceURI).toBe('http://www.w3.org/2000/svg');
    expect(kit.subjectOf('音乐史')).toBe('music');
    expect(kit.paletteOf('音乐史')).toBe('sea');
    expect(kit.coverSrcOf('音乐史')).toContain('/music.webp');
    expect(kit.createCover(document, '音乐史', { draw: true }).className).toBe('dt2-art dt2-art-sea dt2-art-draw');
    expect(kit.createTutorFace(document, { mood: 'talk' })?.querySelectorAll('img')).toHaveLength(2);
    expect(kit.createTutorReaction(document, 'aha')?.getAttribute('data-dt2-react')).toBe('aha');
    expect(kit.createCheerFigure(document, 1)?.hasAttribute('data-behind')).toBe(true);
    expect(kit.createTutorFigure(document)?.className).toBe('dt2-tutor');
    expect(kit.createLine(document, '**重点**').querySelector('b')?.textContent).toBe('重点');
    expect(kit.getGroupCodeSrc()).toContain('/wechat-group.webp');
  });

  it('shares the simple and glass choices between kits', () => {
    const a = createDesignKit();
    const b = createDesignKit();
    const seen: boolean[] = [];
    const stop = b.subscribePlain(() => seen.push(b.isPlain()));
    const glass: boolean[] = [];
    const stopGlass = b.subscribeGlass(() => glass.push(b.isGlass()));
    a.setPlain(true);
    a.setGlass(true);
    expect([b.isPlain(), b.isGlass()]).toEqual([true, true]);
    expect(a.createTutorFigure(document)).toBeNull();
    expect([seen, glass]).toEqual([[true], [true]]);
    stop();
    stopGlass();
    a.setPlain(false);
    a.setGlass(false);
    expect(seen).toEqual([true]);
    expect(b.isPlain()).toBe(false);
  });

  it('hands back a working cleanup from applyBackdrop', () => {
    const kit = createDesignKit();
    const root = document.body.appendChild(document.createElement('div'));
    const stop = kit.applyBackdrop(root);
    expect(stop).toBeTypeOf('function');
    expect(() => stop()).not.toThrow();
    expect(root.querySelector('i[hidden]')).toBeNull();
    expect(root.hasAttribute('data-dt2-back')).toBe(false);
  });
});
