import { compileExpr, throughPoints } from '@/core/model/lecture/expr';
import { plainMath } from '@/core/model/lecture/ink';
import type { PlotLayout, Pt } from '@/core/model/lecture/layout';
import { slopeAt } from '@/core/model/lecture/layout';
import type { AreaAction, PointAction } from '@/core/model/lecture/types';
import { Label } from '@/labs/native/label';
import { axis, spot as named } from '@/labs/native/shims';
/** 函数图像：曲线从左往右画出来，点沿着曲线滑，可以带着切线、涂出一块面积。讲完以后点可以自己拖。 */
import type { ReactNode } from '@/views/board/native';
import { jsx as _jsx, jsxs as _jsxs } from '@/views/board/native';
import { useMemo, useRef, useState } from '@/views/board/native';
import { useLocale, useText } from '@/views/board/text';
import type { At, Item } from '@/whiteboard/fold';
import type { LecturePlayer } from '@/whiteboard/player';

import type { Turn } from './guess';
import { blankDraft, DrawLayer, MineLayer, TurnBar, TurnNote, useTrying } from './guess';
import type { Held } from './plot-dot';
import { dotRooms, isFree, placeLabels, PlotDot, short, tracksOf } from './plot-dot';
import { levelHint, onLevel, Tank, tracingTime, withTank } from './plot-level';
import type { Area as NameArea, Name } from './plot-names';
import { areaName, endName, fnName, mainName, ownName, titleName, titlesOne } from './plot-names';
import { ease, useProgress } from './progress';
/** 负号写长的那个，和字幕、公式里的一样。 */
const signed = (tick: number): string => String(tick).replace(/^-/, '−');
const labelOf = ({ label, fn }: { readonly label?: string | undefined; readonly fn: string }): string =>
  label === undefined ? fnName(fn) : ownName(label);
/** 断开的地方抬笔，`part` 是画到了几成。 */
function pathOf(points: readonly (Pt | null)[], part: number): string {
  let path = '';
  let down = false;
  for (const point of points.slice(0, Math.ceil(part * points.length))) {
    if (point) path += `${down ? 'L' : 'M'}${+point.x.toFixed(6)} ${+point.y.toFixed(6)}`;
    down = point !== null;
  }
  return path;
}
/** 连线经过的那些点，一个一个露出来。 */
function Knots({
  fn,
  plot,
  part,
}: {
  readonly fn: string;
  readonly plot: PlotLayout;
  readonly part: number;
}): ReactNode {
  const joined = useMemo(() => throughPoints(fn) ?? [], [fn]);
  const edge = plot.frame.left + (plot.frame.right - plot.frame.left) * part + 0.5;
  return joined
    .map(({ x, y }) => ({ x, y, at: plot.toX(x) }))
    .filter(({ at }) => part > 0 && at <= edge && at >= plot.frame.left - 0.5)
    .map(({ x, y, at }) => _jsx('circle', { className: 'dt2-wb-knot', cx: at, cy: plot.toY(y), r: 3.6 }, x));
}
function Curve({
  points,
  tone,
  label,
  name,
  beat,
  player,
  fn,
  plot,
}: {
  readonly fn: string;
  readonly plot: PlotLayout;
  readonly points: readonly (Pt | null)[];
  readonly tone: number;
  readonly label: string;
  readonly name: Name | undefined;
  readonly beat: number;
  readonly player: LecturePlayer;
}): ReactNode {
  const { spots } = useText();
  const p = useProgress(player, beat);
  return _jsxs('g', {
    className: `dt2-tone-${tone}`,
    children: [
      _jsx('path', {
        className: 'dt2-wb-curve dt2-wb-curve-more',
        'data-curve': plainMath(label),
        d: pathOf(points, p),
      }),
      _jsx(Knots, { fn: fn, plot: plot, part: p }),
      name &&
        p === 1 &&
        _jsx('text', {
          className: 'dt2-wb-vec-label',
          ...named(`c${beat}`, spots.quote(plainMath(label))),
          x: name.x,
          y: name.y,
          textAnchor: name.anchor,
          children: _jsx(Label, { text: plainMath(label) }),
        }),
    ],
  });
}
function Area({
  area,
  player,
  plot,
  names,
}: {
  readonly area: At<AreaAction>;
  readonly player: LecturePlayer;
  readonly plot: PlotLayout;
  readonly names: readonly NameArea[];
}): ReactNode {
  const { spots } = useText();
  const p = ease(useProgress(player, area.beat));
  const { from, to, under, label } = area.action;
  const base = useMemo(() => (under === undefined ? (): number => 0 : compileExpr(under)), [under]);
  const inside = (y: number): number => Math.min(plot.frame.bottom, Math.max(plot.frame.top, y));
  const floor = inside(plot.toY(0));
  const edge = from + (to - from) * p;
  const tops = Array.from({ length: 61 }, (_, i) => {
    const x = from + ((edge - from) * i) / 60;
    const y = plot.fn(x);
    return `${plot.toX(x).toFixed(1)} ${(Number.isFinite(y) ? inside(plot.toY(y)) : floor).toFixed(1)}`;
  });
  const feet =
    under === undefined
      ? [`${plot.toX(edge)} ${floor}`, `${plot.toX(from)} ${floor}`]
      : tops.map((_, i) => {
          const x = edge - ((edge - from) * i) / 60;
          const y = base(x);
          return `${plot.toX(x).toFixed(1)} ${(Number.isFinite(y) ? inside(plot.toY(y)) : floor).toFixed(1)}`;
        });
  const middle = (from + to) / 2;
  const [top, foot] = [inside(plot.toY(plot.fn(middle))), inside(plot.toY(base(middle)))];
  // 涂色的地方太矮，字就写到曲线外面
  const home = Math.abs(foot - top) < 34 ? Math.min(top, foot) - 12 : (foot + top) / 2 + 5;
  // 尾部有时只有几像素高。按整行文字的宽度避开曲线，不能只量标签中心。
  const text = label ? plainMath(label) : '';
  const at = useMemo(
    () => (text ? areaName(plot, { x: plot.toX(middle), y: home }, text, names) : undefined),
    [plot, text, middle, home, names],
  );
  if (p === 0) return null;
  const name = named(`a${area.beat}`, spots.area(label && plainMath(label)));
  return _jsxs('g', {
    children: [
      _jsx('path', {
        className: 'dt2-wb-area',
        ...name,
        'data-spot-kind': 'weak',
        d: `M${tops.join('L')}L${feet.join('L')}Z`,
      }),
      p === 1 &&
        [from, to].map((v, i) => {
          const x = plot.toX(v),
            y = inside(plot.toY(plot.fn(v))),
            low = inside(plot.toY(base(v)));
          if (
            !Number.isFinite(y) ||
            !Number.isFinite(low) ||
            Math.abs(y - low) < 4 ||
            x <= plot.frame.left + 1 ||
            x >= plot.frame.right - 1
          )
            return null;
          return _jsx(
            'path',
            {
              d: `M${x} ${low}V${y}`,
              stroke: 'var(--dt2-accent-ink)',
              strokeWidth: '1.35',
              strokeDasharray: '4 3',
              fill: 'none',
            },
            i,
          );
        }),
      at &&
        p === 1 &&
        _jsx('text', {
          className: 'dt2-wb-area-label',
          ...name,
          x: at.x,
          y: at.y,
          children: _jsx(Label, { text: text }),
        }),
    ],
  });
}
export interface PlotInteraction {
  readonly onPointMove?:
    | ((item: Extract<Item, { kind: 'plot' }>, point: PointAction, x: number, y: number) => void)
    | undefined;
  readonly pointOverrides?: ReadonlyMap<string, Pt> | undefined;
}
export function PlotCard({
  item,
  player,
  width,
  turn,
  pointOverrides,
  onPointMove,
}: PlotInteraction & {
  readonly item: Extract<
    Item,
    {
      kind: 'plot';
    }
  >;
  readonly player: LecturePlayer;
  readonly width: number;
  readonly turn: Turn;
}): ReactNode {
  const copy = useText();
  const zh = useLocale() === 'zh';
  const { action, points, curves, areas, planned } = item;
  // 已经画上的在前，这一段里还会加的先算进高低。先后不变，接到下一段颜色也就不变
  const others = useMemo(() => {
    const drawn = curves.map((curve) => curve.action);
    return [...drawn, ...planned.filter((one) => one.type === 'curve').filter((curve) => !drawn.includes(curve))];
  }, [planned, curves.length]);
  const marks = useMemo(
    () => [...planned, ...points.map((move) => move.action)].filter((one) => one.type === 'point'),
    [planned, points, points.length],
  );
  const asked = turn.waiting || turn.guess !== undefined;
  const { plot, level } = useMemo(
    () =>
      withTank(
        action,
        width,
        others.map(({ fn }) => fn),
        asked,
        marks.flatMap((p) => (p.y === undefined ? [] : [p.y])),
        marks.flatMap((p) => (p.y === undefined ? [p.x] : [])),
      ),
    [action, width, others, asked, marks],
  );
  const moves = useMemo(
    () => (level ? points.map((p) => onLevel(plot, p)) : points),
    [plot, level, points, points.length],
  );
  const progress = useProgress(player, item.beat);
  const drawn = turn.waiting ? 0 : progress;
  const lastMove = moves.at(-1);
  const sliding = ease(useProgress(player, lastMove?.beat ?? -1));
  const overlay = useProgress(player, level ? (curves.at(-1)?.beat ?? -1) : -1);
  const settled = sliding === 1 && overlay === 1;
  const { frame } = plot;
  const svg = useRef<SVGSVGElement | null>(null);
  const tracks = useMemo(() => tracksOf(moves), [moves, moves.length]);
  const [mine, setMine] = useState<Readonly<Record<string, Held>>>(() =>
    Object.fromEntries(
      tracks.flatMap((track) => {
        const point = pointOverrides?.get(action.id + ':' + (track.name || 'p'));
        return point ? [[track.name, { ...point, key: track.moves.length }]] : [];
      }),
    ),
  );
  const held = Object.fromEntries(
    tracks.flatMap(({ name, moves: { length } }) => (mine[name]?.key === length ? [[name, mine[name]]] : [])),
  );
  // 这一段里会加的线和点先都算上，讲到一半名字不会自己跳走
  const { title, names, main, ends } = useMemo(() => {
    const dots = dotRooms(plot, marks);
    const taken: NameArea[] = [];
    const place = (points: readonly (Pt | null)[], text: string): Name | undefined => {
      const name = endName(plot, points, text, [...taken, ...dots]);
      if (name) taken.push(name.area);
      return name;
    };
    const curveNames = others.map((curve, i) => place(plot.extra[i]?.points ?? [], labelOf(curve)));
    const text = others.length > 0 && !asked ? mainName(action) : undefined;
    const mine = text === undefined ? undefined : place(plot.points, text);
    const beside =
      action.label && others.length > 0 && !asked && titlesOne(action.label)
        ? place(plot.points, plainMath(action.label))
        : undefined;
    const own =
      beside ?? (action.label ? titleName(plot, plainMath(action.label), [...taken, ...dots], asked) : undefined);
    return {
      title: own,
      names: [...taken, ...(own ? [own.area] : [])],
      main: mine && text ? { ...mine, text } : undefined,
      ends: curveNames,
    };
  }, [plot, others, marks, action, asked]);
  const spots = placeLabels(plot, tracks, held, names);
  // 只用已经出现的点，避免拖动时提前泄露后续步骤。
  const stops = [
    action.xMin,
    action.xMax,
    ...moves.filter(({ action: p }) => p.y === undefined).map(({ action: p }) => p.x),
  ];
  if (action.xMin < 0 && action.xMax > 0) stops.push(0);
  const [trying, start] = useTrying(turn);
  const blank = useMemo(() => blankDraft(plot.fn(action.xMin)), [plot, action]);
  const [draft, setDraft] = useState(blank);
  // 水面跟着笔尖走；老师点名某一刻，或学生横移时，主线和对照线一起读同一个 x。
  const [scrub, setScrub] = useState<{
    beat: string;
    x: number;
    name?: string;
  }>();
  const beat = `${item.at}/${action.id}/${item.beat}/${lastMove?.beat}/${curves.at(-1)?.beat}`;
  const live = (moves.length > 0 || Boolean(level)) && drawn === 1 && settled;
  const hand = live && scrub?.beat === beat ? scrub : undefined;
  const track =
    level && tracks.find((t) => !isFree(t) && (hand?.name !== undefined ? t.name === hand.name : t.last === lastMove));
  const target = track?.last.action.x ?? action.xMax;
  const from = track?.moves.at(-2)?.action.x ?? target;
  const x =
    (level && tracingTime(plot, action, drawn, overlay, curves.length)) ??
    hand?.x ??
    (track && held[track.name]?.x) ??
    (sliding === 1 ? target : from + (target - from) * sliding);
  const hold = (at: Pt, which: typeof track): void => {
    if (level && (!which || !isFree(which))) setScrub({ beat, x: at.x, ...(which && { name: which.name }) });
    if (which) {
      setMine((now) => ({ ...now, [which.name]: { ...at, key: which.moves.length } }));
      onPointMove?.(item, which.last.action, at.x, at.y);
    }
  };
  const sloped = tracks.find((track) => track.last.action.tangent && !isFree(track));
  const slope = sloped && slopeAt(plot.fn, held[sloped.name]?.x ?? sloped.last.action.x, action.xMax - action.xMin);
  return _jsxs('div', {
    className: 'dt2-wb-figure',
    children: [
      _jsxs('svg', {
        ref: svg,
        className: 'dt2-wb-paper',
        ...axis(action.xMin, action.xMax, frame.left / plot.width, frame.right / plot.width),
        width: plot.width,
        height: plot.height,
        role: 'group',
        'aria-label':
          level && turn.waiting
            ? copy.drawLabel
            : plainMath(
                action.label ??
                  (turn.waiting ? copy.drawLabel : throughPoints(action.fn) ? (action.yLabel ?? '') : action.fn),
              ),
        children: [
          plot.yTicks.map((tick) =>
            _jsxs(
              'g',
              {
                children: [
                  _jsx('path', {
                    className: tick === 0 ? 'dt2-wb-axis' : 'dt2-wb-grid',
                    d: `M${frame.left} ${plot.toY(tick)}H${frame.right}`,
                  }),
                  _jsx('text', {
                    className: 'dt2-wb-tick',
                    ...named(`y${tick}`, copy.spots.tick(false, String(tick)), 'weak'),
                    x: frame.left - 8,
                    y: plot.toY(tick) + 4,
                    textAnchor: 'end',
                    children: signed(tick),
                  }),
                ],
              },
              `y${tick}`,
            ),
          ),
          plot.xTicks.map((tick) =>
            _jsxs(
              'g',
              {
                children: [
                  _jsx('path', {
                    className: tick === 0 ? 'dt2-wb-axis' : 'dt2-wb-grid',
                    d: `M${plot.toX(tick)} ${frame.top}V${frame.bottom}`,
                  }),
                  _jsx('text', {
                    className: 'dt2-wb-tick',
                    ...named(`t${tick}`, copy.spots.tick(true, String(tick)), 'weak'),
                    x: plot.toX(tick),
                    y: frame.bottom + 18,
                    textAnchor: 'middle',
                    children: signed(tick),
                  }),
                ],
              },
              `x${tick}`,
            ),
          ),
          action.yLabel &&
            _jsx('text', {
              className: 'dt2-wb-axis-name',
              ...named('yname', copy.spots.quote(plainMath(action.yLabel)), 'weak'),
              x: 6,
              y: 16,
              children: _jsx(Label, { text: plainMath(action.yLabel) }),
            }),
          action.xLabel &&
            _jsx('text', {
              className: 'dt2-wb-axis-name',
              ...named('xname', copy.spots.quote(plainMath(action.xLabel)), 'weak'),
              x: frame.right,
              y: plot.height - 8,
              textAnchor: 'end',
              children: _jsx(Label, { text: plainMath(action.xLabel) }),
            }),
          !turn.waiting &&
            areas.map((area) => _jsx(Area, { area: area, player: player, plot: plot, names: names }, area.beat)),
          !turn.waiting &&
            curves.map(({ action: curve, beat }) => {
              const at = others.indexOf(curve);
              return _jsx(
                Curve,
                {
                  fn: curve.fn,
                  plot: plot,
                  points: plot.extra[at]?.points ?? [],
                  tone: (at % 3) + 1,
                  label: labelOf(curve),
                  name: ends[at],
                  beat: beat,
                  player: player,
                },
                beat,
              );
            }),
          !turn.waiting &&
            turn.guess &&
            _jsx(MineLayer, { plot: plot, action: action, guess: turn.guess, part: drawn, label: copy.mineDrawn }),
          _jsx('path', {
            className: 'dt2-wb-curve dsh-grind-wb-curve',
            'data-curve': !turn.waiting && curves.length > 0 && action.label ? plainMath(action.label) : '',
            d: pathOf(plot.points, drawn),
          }),
          !turn.waiting && _jsx(Knots, { fn: action.fn, plot: plot, part: drawn }),
          turn.waiting &&
            _jsx(DrawLayer, {
              plot: plot,
              action: action,
              svg: svg,
              draft: draft,
              live: turn.live && trying,
              onChange: setDraft,
            }),
          main &&
            drawn === 1 &&
            curves.length > 0 &&
            _jsx('text', {
              className: 'dt2-wb-plot-label',
              x: main.x,
              y: main.y,
              textAnchor: main.anchor,
              children: _jsx(Label, { text: main.text }),
            }),
          action.label &&
            title &&
            (drawn === 1 || (turn.waiting && !level)) &&
            _jsx('text', {
              className: 'dt2-wb-plot-label',
              'data-whole': main && curves.length > 0 ? '' : undefined,
              ...named('title', copy.spots.quote(plainMath(action.label))),
              x: title.x,
              y: title.y,
              textAnchor: title.anchor,
              children: _jsx(Label, { text: plainMath(action.label) }),
            }),
          level &&
            drawn > 0 &&
            _jsx(Tank, {
              plot: plot,
              level: level,
              action: action,
              curves: curves,
              svg: svg,
              x: x,
              linked: Boolean(track) && drawn === 1 && overlay === 1,
              live: live,
              stops: stops,
              seek: (time) => hold({ x: time, y: plot.fn(time) }, track),
              overlayProgress: overlay,
            }),
          !turn.waiting &&
            tracks.map((one, i) =>
              _jsx(
                PlotDot,
                {
                  track: one,
                  onTank: one === track,
                  stops: stops,
                  spot: spots[i]!,
                  held: held[one.name],
                  onHold: (at) => hold(at, one),
                  action: action,
                  plot: plot,
                  player: player,
                  svg: svg,
                  drawn: drawn,
                },
                one.name,
              ),
            ),
        ],
      }),
      _jsx(TurnBar, {
        invite: action.guess,
        turn: turn,
        trying: trying,
        ready: draft.every((y) => y !== null),
        touched: draft.some((y, i) => i > 0 && y !== null),
        onStart: start,
        onReset: () => setDraft(blank),
        onReveal: () => turn.decide(draft.map((y) => y ?? 0)),
      }),
      drawn === 1 && _jsx(TurnNote, { action: action, turn: turn, label: copy.mineDrawn }),
      live &&
        _jsxs('div', {
          className: 'dt2-wb-play',
          children: [
            slope !== undefined && Number.isFinite(slope) && _jsx('b', { children: copy.slope(short(slope)) }),
            _jsx('span', {
              children: level
                ? levelHint(zh, plot, action, curves, x, level)
                : tracks.some(isFree)
                  ? copy.dragFree
                  : copy.dragHint,
            }),
            (hand || Object.keys(held).length > 0) &&
              _jsx('button', {
                type: 'button',
                className: 'dt2-btn-link',
                onClick: () => {
                  setMine({});
                  setScrub(undefined);
                },
                children: copy.dragReset,
              }),
          ],
        }),
    ],
  });
}
