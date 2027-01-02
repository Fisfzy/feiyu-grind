import { brought, type Dot, type Stroke } from './ink';

export interface BoardWriting {
  readonly strokes?: readonly (readonly Dot[] | { readonly dots: readonly Dot[] } | { readonly points: readonly Dot[] })[];
  readonly text?: string | undefined;
  readonly problem?: string | undefined;
}

export interface Written {
  readonly strokes: readonly Stroke[];
  readonly text?: string | undefined;
  readonly problem?: string | undefined;
}

/** Copy the learner's ink, typed notes and problem separately. Only ink needs OCR. */
export function fromBoard(source: BoardWriting, width = 760): Written {
  const lines = source.strokes?.map(line => 'dots' in line ? line.dots : 'points' in line ? line.points : line) ?? [];
  const text = source.text?.trim();
  const problem = source.problem?.trim();
  return { strokes: brought(lines, width), ...(text && { text }), ...(problem && { problem }) };
}

/** Read visible annotations from a rendered board, including nested SVG transforms. */
export function writtenOn(board: Element | null): Written | null {
  if (!board) return null;
  const pane = board.getBoundingClientRect();
  const strokes: Dot[][] = [];
  const text: string[] = [];
  const nearby = new Map<Element, number>();
  const visible = (el: Element): boolean => {
    const box = el.getBoundingClientRect();
    const y = box.top + box.height / 2;
    return y >= pane.top && y <= pane.bottom;
  };
  const count = (el: Element): void => {
    const item = el.closest('[data-at]');
    if (item) nearby.set(item, (nearby.get(item) ?? 0) + 1);
  };

  for (const path of board.querySelectorAll<SVGPathElement>('g[data-jot] > .dt2-jot-stroke[data-kind="pen"]')) {
    if (!visible(path) || !path.getTotalLength || !path.getPointAtLength) continue;
    const length = path.getTotalLength();
    const samples = Math.min(260, Math.max(2, Math.ceil(length / 5)));
    const matrix = path.getScreenCTM?.();
    const dots: Dot[] = [];
    for (let i = 0; i < samples; i++) {
      const { x, y } = path.getPointAtLength(length * i / (samples - 1));
      dots.push(matrix ? { x: matrix.a * x + matrix.c * y + matrix.e, y: matrix.b * x + matrix.d * y + matrix.f } : { x, y });
    }
    strokes.push(dots);
    count(path);
  }
  for (const el of board.querySelectorAll('.dt2-jot-text[data-jot]')) {
    const line = el.textContent?.trim();
    if (!line || !visible(el)) continue;
    text.push(line);
    count(el);
  }
  if (!strokes.length && !text.length) return null;
  const item = [...nearby].sort((a, b) => b[1] - a[1])[0]?.[0];
  const problem = item?.getAttribute('data-problem') ?? item?.textContent?.trim().slice(0, 90);
  return fromBoard({ strokes, text: text.join('\n'), problem }, pane.width > 60 ? Math.min(760, pane.width - 60) : 760);
}
