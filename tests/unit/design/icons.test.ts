import { describe, expect, it } from 'vitest';

import type { DesignIconName } from '@/views/design/contracts';
import { createIcon, LINE_ICON_NAMES, SOLID_ICON_NAMES } from '@/views/design/icons';

const NS = 'http://www.w3.org/2000/svg';

/** The 51 names of the frozen contract; the checksum below is over the original path data, so an edited path fails. */
const ALL_NAMES: readonly DesignIconName[] = [
  'back', 'forward', 'plus', 'board', 'quiz', 'hand', 'circle', 'chat', 'exit', 'close', 'check', 'send', 'sound', 'mic',
  'keys', 'mute', 'tune', 'share', 'up', 'down', 'trash', 'edit', 'refresh', 'split', 'clock', 'route', 'alert', 'list',
  'more', 'pin', 'box', 'globe', 'search', 'eye', 'hide', 'copy', 'folder', 'book', 'file', 'note', 'move', 'marker',
  'eraser', 'type', 'undo', 'cut', 'spark', 'play', 'pause', 'prev', 'next',
];

function checksum(text: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, '0');
}

describe('design icons', () => {
  it('ships all 51 icons of the contract: 47 stroked and 4 solid', () => {
    expect(ALL_NAMES).toHaveLength(51);
    expect([...LINE_ICON_NAMES, ...SOLID_ICON_NAMES].sort()).toEqual([...ALL_NAMES].sort());
    expect(LINE_ICON_NAMES).toHaveLength(47);
    expect(SOLID_ICON_NAMES).toEqual(['play', 'pause', 'prev', 'next']);
  });

  it('keeps the original path data byte for byte', () => {
    const text = [...ALL_NAMES]
      .sort()
      .map((name) => `${name}=${createIcon(document, name).firstElementChild?.getAttribute('d')}`)
      .join('\n');
    expect(checksum(text)).toBe('07228862');
  });

  it('builds the SVG with the SVG namespace and no markup parsing', () => {
    const svg = createIcon(document, 'check');
    expect(svg.namespaceURI).toBe(NS);
    expect(svg.localName).toBe('svg');
    expect(svg.tagName).toBe('svg');
    const path = svg.firstElementChild;
    expect(path?.namespaceURI).toBe(NS);
    expect(path?.localName).toBe('path');
    expect(svg.childNodes).toHaveLength(1);
    // every node was created through the DOM API: nothing carries the HTML namespace by accident
    for (const node of [svg, path]) expect(node?.namespaceURI).toBe(NS);
  });

  it('draws stroked icons as 1.6-wide round lines that follow the text color', () => {
    const svg = createIcon(document, 'back');
    expect(svg.getAttribute('width')).toBe('18');
    expect(svg.getAttribute('height')).toBe('18');
    expect(svg.getAttribute('viewBox')).toBe('0 0 20 20');
    expect(svg.getAttribute('fill')).toBe('none');
    expect(svg.getAttribute('stroke')).toBe('currentColor');
    expect(svg.getAttribute('stroke-width')).toBe('1.6');
    expect(svg.getAttribute('stroke-linecap')).toBe('round');
    expect(svg.getAttribute('stroke-linejoin')).toBe('round');
    expect(svg.getAttribute('aria-hidden')).toBe('true');
    expect(svg.firstElementChild?.getAttribute('d')).toBe('M12 4.5 6.5 10l5.5 5.5');
  });

  it('draws the playback icons solid', () => {
    const solid = SOLID_ICON_NAMES.map((name) => {
      const svg = createIcon(document, name);
      return {
        fill: svg.getAttribute('fill'),
        stroke: svg.getAttribute('stroke'),
        width: svg.getAttribute('stroke-width'),
        d: svg.firstElementChild?.getAttribute('d') ?? '',
      };
    });
    expect(solid.map((one) => [one.fill, one.stroke, one.width])).toEqual(SOLID_ICON_NAMES.map(() => ['currentColor', 'none', '1.6']));
    for (const { d } of solid) expect(d).toMatch(/^M/);
    expect(createIcon(document, 'play').firstElementChild?.getAttribute('d')).toBe(
      'M6.5 4.3c0-.8.8-1.2 1.5-.8l8 5.3c.6.4.6 1.2 0 1.6l-8 5.3c-.7.4-1.5 0-1.5-.8z',
    );
  });

  it('honours the requested size and works for any document', () => {
    const svg = createIcon(document, 'plus', 32);
    expect(svg.getAttribute('width')).toBe('32');
    expect(svg.getAttribute('height')).toBe('32');
    const frame = document.implementation.createHTMLDocument('other');
    const elsewhere = createIcon(frame, 'close', 12);
    expect(elsewhere.ownerDocument).toBe(frame);
    expect(elsewhere.getAttribute('width')).toBe('12');
  });

  it('refuses a name it does not know instead of drawing an empty icon', () => {
    expect(() => createIcon(document, 'nope' as DesignIconName)).toThrow(/Unknown design icon/);
  });
});
