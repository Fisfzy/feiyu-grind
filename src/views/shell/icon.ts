import { addIcon } from 'obsidian';

export const FEIYU_ICON_ID = 'feiyu-grind-logo';

interface SvgPathSpec {
  readonly d: string;
  readonly fill?: 'currentColor' | 'none';
  readonly stroke?: 'currentColor' | 'none';
  readonly strokeWidth?: string;
}

/**
 * Custom monochrome vector emblem for Feiyu Grind:
 * an open book below, a leaping flying-fish ("Feiyu") arc above, and a 4-point knowledge spark.
 * Designed on Obsidian's standard 100x100 icon grid using currentColor for light & dark themes.
 */
const FEIYU_ICON_PATHS: readonly SvgPathSpec[] = [
  // Open book outer wings
  {
    d: 'M14 78 V46 C27 39 41 41 50 50 C59 41 73 39 86 46 V78 C73 71 59 73 50 82 C41 73 27 71 14 78 Z',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: '6.5',
  },
  // Open book spine
  {
    d: 'M50 50 V82',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: '6.5',
  },
  // Leaping Feiyu arc
  {
    d: 'M29 41 C37 21 57 14 75 21',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: '6.5',
  },
  // Stylized tail fin
  {
    d: 'M75 21 L86 13 M75 21 L87 28',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: '6.5',
  },
  // 4-point study spark
  {
    d: 'M26 12 L28.4 18.6 L35 21 L28.4 23.4 L26 30 L23.6 23.4 L17 21 L23.6 18.6 Z',
    fill: 'currentColor',
    stroke: 'none',
  },
];

const FEIYU_ICON_SVG_INNER = FEIYU_ICON_PATHS.map((spec) => {
  const attrs = [
    `d="${spec.d}"`,
    `fill="${spec.fill ?? 'none'}"`,
    `stroke="${spec.stroke ?? 'currentColor'}"`,
    ...(spec.strokeWidth ? [`stroke-width="${spec.strokeWidth}"`] : []),
    'stroke-linecap="round"',
    'stroke-linejoin="round"',
  ];
  return `<path ${attrs.join(' ')}/>`;
}).join('');

let registered = false;

export function registerFeiyuIcon(): void {
  if (registered) return;
  if (typeof addIcon === 'function') {
    addIcon(FEIYU_ICON_ID, FEIYU_ICON_SVG_INNER);
    registered = true;
  }
}

export function createFeiyuIconSvg(doc: Document, size = 18): SVGSVGElement {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = doc.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 100 100');
  svg.setAttribute('width', String(size));
  svg.setAttribute('height', String(size));
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('class', 'svg-icon dsh-grind-brand-icon');
  for (const spec of FEIYU_ICON_PATHS) {
    const path = doc.createElementNS(ns, 'path');
    path.setAttribute('d', spec.d);
    path.setAttribute('fill', spec.fill ?? 'none');
    path.setAttribute('stroke', spec.stroke ?? 'currentColor');
    if (spec.strokeWidth) path.setAttribute('stroke-width', spec.strokeWidth);
    path.setAttribute('stroke-linecap', 'round');
    path.setAttribute('stroke-linejoin', 'round');
    svg.appendChild(path);
  }
  return svg;
}
