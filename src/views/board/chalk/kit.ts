import type { Chalk, ChalkViewProps } from '@/core/model/lecture/chalk/types';
import { piecesOf } from '@/core/model/lecture/labels';
import { type Thing,THINGS } from '@/core/model/lecture/things';
import { Label } from '@/labs/native/label';
import { jsx } from '@/views/board/native';
/** 拼图画到纸上。位置都由 `kit-place.ts` 算好，这里只管画、拖和条件的滑块。 */
import { type KeyboardEvent, type PointerEvent, type ReactNode,useId, useMemo, useRef } from '@/views/board/native';

import { ThingArt } from '../views/things';
import { Parameter } from './controls';
import { useWidth } from './flow-shared';
import {
  type Dial,
  type Frame,
  type Ink,
  Kit,
  type Mark,
  type Panel,
  place,
  type Pt,
  shared,
  type Sheet,
  shown,
  wording,
} from './kit-model';
// The only material input types used by this view before the shared model lands.
export type Value = number | string | number[] | string[];
export interface Input {
  readonly value: Value;
  readonly min?: number;
  readonly max?: number;
  readonly step?: number;
  readonly label?: readonly [string, string];
  readonly unit?: string;
}
export interface KitViewProps extends ChalkViewProps {
  readonly cover?: readonly string[] | undefined;
  readonly over?: boolean | undefined;
}
const COLOR: Readonly<Record<Ink, string>> = {
  ink: 'var(--dsh-kit-ink)',
  blue: 'var(--dsh-kit-blue)',
  hot: 'var(--dsh-kit-hot)',
  green: 'var(--dsh-kit-green)',
  violet: 'var(--dsh-kit-violet)',
  muted: 'var(--chalk-sub)',
};
function Shape({ item, clip }: { readonly item: Sheet; readonly clip: (frame: string) => string }): ReactNode {
  const color = COLOR[item.tone];
  const wash = 'color-mix(in srgb,' + color + ' 15%,var(--chalk-paper))';
  switch (item.k) {
    case 'line':
      return jsx('g', {
        clipPath: item.clip ? 'url(#' + clip(item.clip) + ')' : undefined,
        children: [
          jsx('path', {
            d: item.d,
            fill: item.fill ? color : 'none',
            fillOpacity: item.fill ? 0.16 : undefined,
            stroke: item.w ? color : 'none',
            strokeWidth: item.w,
            strokeDasharray: item.dash ? '6 5' : undefined,
            strokeLinejoin: 'round',
            strokeLinecap: 'round',
          }),
          item.heads.map((one) => jsx('path', { d: one, fill: color }, one)),
        ],
      });
    case 'rect':
      return jsx('rect', {
        x: item.x,
        y: item.y,
        width: item.w,
        height: item.h,
        rx: item.rx,
        fill: item.fill ? wash : 'var(--chalk-paper)',
        stroke: color,
        strokeWidth: 1.8,
        strokeDasharray: item.dash ? '6 5' : undefined,
      });
    case 'oval':
      return jsx('ellipse', {
        cx: item.x,
        cy: item.y,
        rx: item.rx,
        ry: item.ry,
        fill: item.fill ? color : 'none',
        fillOpacity: item.fill ? 0.16 : undefined,
        stroke: color,
        strokeWidth: 2,
        strokeDasharray: item.dash ? '6 5' : undefined,
      });
    case 'dot':
      return jsx('circle', {
        cx: item.x,
        cy: item.y,
        r: item.r,
        fill: item.hollow ? 'var(--chalk-paper)' : color,
        stroke: item.hollow ? color : 'var(--chalk-paper)',
        strokeWidth: 2,
      });
    case 'cross':
      return jsx('path', {
        d: 'M' + (item.x - 6) + ' ' + (item.y - 6) + 'l12 12m0-12l-12 12',
        stroke: color,
        strokeWidth: 3,
        strokeLinecap: 'round',
        fill: 'none',
      });
    case 'thing':
      return THINGS.includes(item.what as Thing)
        ? jsx('g', {
            transform: 'translate(' + item.x + ' ' + item.y + ') scale(' + item.size / 76 + ')',
            children: jsx(ThingArt, { thing: item.what as Thing, x: 0, y: -26 }),
          })
        : jsx('rect', {
            x: item.x - item.size / 2,
            y: item.y - item.size / 2,
            width: item.size,
            height: item.size,
            rx: 8,
            fill: wash,
            stroke: color,
            strokeWidth: 2,
          });
    case 'text':
      return jsx('text', {
        x: item.x,
        y: item.y,
        textAnchor: 'middle',
        fontSize: item.size,
        fontWeight: item.strong ? 620 : 450,
        fill: item.tone === 'blue' && !item.halo ? COLOR.ink : color,
        stroke: item.halo ? 'var(--chalk-paper)' : undefined,
        strokeWidth: item.halo ? 4 : undefined,
        paintOrder: 'stroke',
        children: jsx(Label, { text: item.text }),
      });
  }
}
/** 读数里的 `x_1`、`b^2`，跟图上一样排成上下标。 */
const Term = ({ text }: { readonly text: string }): ReactNode =>
  piecesOf(wording(text)).map(({ text: one, shift }, i) =>
    shift < 0 ? jsx('sub', { children: one }, i) : shift > 0 ? jsx('sup', { children: one }, i) : one,
  );
/** 能写的范围很宽时，滑块只管现在这个数附近，不然轻轻一拖就跑没影了。范围一旦定下就不再跟着手变，写进去的数超出去才放宽。 */
function useSpans(dials: readonly Dial[]): Dial[] {
  const spans = useRef(new Map<string, readonly [number, number]>());
  return dials.map((dial) => {
    const { min, max, step, value } = dial,
      reach = Math.max(20 * step, Math.abs(value)),
      snap = (v: number): number => Number((min + Math.round((v - min) / step) * step).toPrecision(10));
    const [low, high] =
      spans.current.get(keyOf(dial)) ??
      ((max - min) / step <= 120
        ? [min, max]
        : [Math.max(min, snap(value - reach)), Math.min(max, snap(value + reach))]);
    const span = [Math.min(low, value), Math.max(high, value)] as const;
    spans.current.set(keyOf(dial), span);
    return { ...dial, min: span[0], max: span[1] };
  });
}
/** 对着看的那一张，坐标轴合起来该多长。那一张画不出来就算了。 */
function other(peer: Chalk | undefined, zh: boolean, mine: readonly Frame[]): ReturnType<typeof shared> | undefined {
  try {
    return peer && String(peer.domain) === 'kit' ? shared(mine, new Kit(peer, zh, false).board().frames) : undefined;
  } catch {
    return undefined;
  }
}
const keyOf = ({ of, name }: Dial): string => (of ? of + '.' + name : name);
export function View({ scene, peer, zh, narrow, hidden, cover, over, edit, pick }: KitViewProps): ReactNode {
  const { host, width } = useWidth(narrow);
  const root = useId().replace(/[^\w-]/g, '');
  const w = Math.max(280, Math.min(680, Math.round(width || (narrow ? 350 : 640))));
  const held = useRef<
    | {
        mark: Mark;
        panel: Panel;
        frames: readonly Frame[];
      }
    | undefined
  >(undefined);
  const { kit, board, paper } = useMemo(() => {
    const kit = new Kit(scene, zh, hidden, cover),
      own = kit.board();
    // 手还按着，坐标轴就不许动，不然点会从手指底下跑掉
    const hold = held.current
      ? new Map(held.current.frames.map((frame) => [frame.id, frame]))
      : other(hidden ? undefined : peer, zh, own.frames);
    const board = hold?.size ? new Kit(scene, zh, hidden, cover).board(hold) : own;
    return { kit, board, paper: place(board, w) };
  }, [scene, peer, zh, hidden, cover, w]);
  const svg = useRef<SVGSVGElement>(null);
  const dials = useSpans(kit.dials());
  // 点名猜哪个读数，不是要点亮图上哪一件
  const focus = (scene.focus ?? []).filter((name) => !board.reads.some(({ id }) => id === name.replace('.', '/')));
  // 没说到的里头，只有正在求的那个挂着「?」
  const drawn = new Set(board.marks.flatMap((mark) => (!mark.off && 'text' in mark ? [mark.text] : [])));
  const listed = board.reads.filter(
    ({ id, first, text, value, unit, options }) =>
      (hidden || !cover?.includes(id) || (first && !over)) &&
      !drawn.has(`${text} = ${hidden ? '?' : (options?.[value] ?? shown(value) + (unit ? ' ' + unit : ''))}`),
  );
  const turn = (values: ReadonlyMap<Dial, number>): void => {
    const vars = scene.vars?.map((knob) => ({
      ...knob,
      value: [...values].find(([dial]) => !dial.of && dial.name === knob.name)?.[1] ?? knob.value,
    }));
    const sets = new Map<string, Record<string, number>>();
    for (const [dial, value] of values) if (dial.of) sets.set(dial.of, { ...sets.get(dial.of), [dial.name]: value });
    edit?.({
      ...(vars && [...values.keys()].some(({ of }) => !of) ? { vars } : {}),
      ...(sets.size ? { set: [...sets].map(([id, fields]) => ({ id, ...fields })) } : {}),
    });
  };
  /** 拖到这里，哪组条件下这个点离手指最近。逐格试，所以点怎么随条件动都行，不用另写反函数。 */
  const chase = (mark: Mark, spot: Pt, { px }: Panel): void => {
    if (mark.k !== 'dot') return;
    const locate = kit.locate(mark),
      home = mark.id.includes('/') ? mark.id.slice(0, mark.id.indexOf('/')) : undefined;
    const mine = mark.move.flatMap((name) =>
      dials
        .filter((dial) => (dial.name === name && (dial.of === home || !dial.of)) || keyOf(dial) === name)
        .slice(0, 1),
    );
    if (!locate || !mine.length) return;
    const at = px(spot),
      best = new Map(mine.map((dial) => [dial, dial.value] as const));
    for (let round = 0; round < (mine.length > 1 ? 3 : 1); round += 1)
      for (const dial of mine) {
        const steps = Math.max(1, Math.min(400, Math.round((dial.max - dial.min) / dial.step))),
          over = new Map([...best].map(([one, value]) => [keyOf(one), value]));
        let near = Infinity;
        for (let i = 0; i <= steps; i += 1) {
          const value = Number(Math.min(dial.max, dial.min + ((dial.max - dial.min) * i) / steps).toPrecision(10));
          try {
            const p = px(locate(over.set(keyOf(dial), value))),
              far = Math.hypot(p.x - at.x, p.y - at.y);
            if (far < near) {
              near = far;
              best.set(dial, value);
            }
          } catch {
            /* 这组条件画不出来，跳过 */
          }
        }
      }
    if ([...best].some(([dial, value]) => value !== dial.value)) turn(best);
  };
  const spotOf = (event: PointerEvent, panel: Panel): Pt => {
    const box = svg.current!.getBoundingClientRect(),
      k = paper.w / box.width;
    return panel.back({ x: (event.clientX - box.left) * k, y: (event.clientY - box.top) * k });
  };
  const nudge = (event: KeyboardEvent, mark: Mark, panel: Panel): void => {
    const way = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
    if (!way || mark.k !== 'dot') return;
    event.preventDefault();
    const at = panel.px(mark.a);
    chase(mark, panel.back({ x: at.x + way[0]! * 12, y: at.y + way[1]! * 12 }), panel);
  };
  // 点亮的可以是一整件，也可以是素材里的一件（`m.root1`）
  const inner = new Set(focus.filter((id) => id.includes('.')));
  const lit = (owner: string): boolean => focus.includes(owner) || focus.some((id) => id.startsWith(owner + '.'));
  const nameOf = (id: string): string =>
    id
      .replace('/', '.')
      .replace(/[~+!#].*$/, '')
      .replace(/^([^.]+\.[^.]+)\..*$/, '$1');
  const own = dials.filter(({ of }) => of).sort((a, b) => Number(a.minor === true) - Number(b.minor === true));
  const slider = (dial: Dial): ReactNode =>
    jsx(Parameter, { k: dial, change: (value) => turn(new Map([[dial, value]])) }, keyOf(dial));
  const groups = new Map<string, Sheet[]>();
  for (const item of paper.items) groups.set(item.owner, [...(groups.get(item.owner) ?? []), item]);
  // 字写在最上面，别的东西再叠也压不住它
  const order = (items: readonly Sheet[]): Sheet[] => [
    ...items.filter(({ k }) => k !== 'text'),
    ...items.filter(({ k }) => k === 'text'),
  ];
  const clip = (frame: string): string => root + '-' + String(board.frames.findIndex(({ id }) => id === frame));
  return jsx('div', {
    ref: host,
    className: 'dt2-kit',
    children: [
      jsx('svg', {
        ref: svg,
        viewBox: '0 0 ' + paper.w + ' ' + paper.h,
        role: 'img',
        'aria-label': hidden
          ? undefined
          : [
              scene.title,
              ...board.reads
                .filter(({ id }) => !cover?.includes(id))
                .map(({ text, value, unit }) => text + ' ' + shown(value) + unit),
            ]
              .filter(Boolean)
              .join(zh ? '，' : ', '),
        children: [
          jsx('defs', {
            children: paper.panels.map(({ frame, x, y, w: pw, h }) =>
              jsx(
                'clipPath',
                { id: clip(frame.id), children: jsx('rect', { x: x, y: y - 2, width: pw, height: h + 4 }) },
                frame.id,
              ),
            ),
          }),
          paper.rules.map((item, i) =>
            jsx(
              'g',
              { opacity: item.k === 'line' && item.w < 1 ? 0.28 : 1, children: jsx(Shape, { item: item, clip: clip }) },
              i,
            ),
          ),
          [...groups].map(([owner, items]) =>
            jsx(
              'g',
              {
                'data-chalk-id': owner,
                'data-dim': focus.length && !lit(owner) ? '' : undefined,
                onClick: pick && !items.some((item) => item.k === 'dot' && item.mark) ? () => pick(owner) : undefined,
                children: order(items).map((item, i) => {
                  const drawn = jsx(Shape, { item: item, clip: clip }, item.id + String(i));
                  return inner.size && !focus.includes(owner) && lit(owner) && !inner.has(nameOf(item.id))
                    ? jsx('g', { 'data-dim': '', children: drawn }, 'd' + item.id + String(i))
                    : drawn;
                }),
              },
              owner,
            ),
          ),
          edit &&
            paper.items.map((item) => {
              if (item.k !== 'dot' || !item.mark) return null;
              const mark = item.mark,
                panel = paper.panels.find(({ frame }) => frame.id === mark.frame)!;
              return jsx(
                'circle',
                {
                  'data-grip': '',
                  cx: item.x,
                  cy: item.y,
                  r: 22,
                  fill: 'transparent',
                  style: { touchAction: 'none' },
                  tabIndex: 0,
                  role: 'slider',
                  'aria-label': (zh ? '拖动 ' : 'Drag ') + mark.id.replace(/^.*\//, ''),
                  'aria-valuenow': dials.find(({ name }) => mark.k === 'dot' && mark.move.includes(name))?.value ?? 0,
                  onPointerDown: (event) => {
                    event.stopPropagation();
                    event.currentTarget.setPointerCapture?.(event.pointerId);
                    held.current = { mark, panel, frames: board.frames };
                  },
                  onPointerMove: (event) => {
                    if (held.current) chase(held.current.mark, spotOf(event, held.current.panel), held.current.panel);
                  },
                  onPointerUp: () => {
                    held.current = undefined;
                  },
                  onPointerCancel: () => {
                    held.current = undefined;
                  },
                  onKeyDown: (event) => nudge(event, mark, panel),
                },
                'grip-' + item.id,
              );
            }),
        ],
      }),
      listed.length > 0 &&
        jsx('div', {
          className: 'dt2-kit-reads',
          children: listed.map(({ id, text, value, unit, options }) =>
            jsx(
              'span',
              {
                children: [
                  jsx(Term, { text: text }),
                  ' = ',
                  jsx('b', {
                    children:
                      hidden || cover?.includes(id)
                        ? '?'
                        : (options?.[value] ?? shown(value) + (unit ? ' ' + unit : '')),
                  }),
                ],
              },
              id,
            ),
          ),
        }),
      edit &&
        own.length > 0 &&
        jsx('div', {
          className: 'dt2-kit-dials',
          children: [
            own.slice(0, 3).map(slider),
            own.length > 3 &&
              jsx('details', {
                children: [jsx('summary', { children: zh ? '更多条件' : 'More values' }), own.slice(3).map(slider)],
              }),
          ],
        }),
    ],
  });
}
