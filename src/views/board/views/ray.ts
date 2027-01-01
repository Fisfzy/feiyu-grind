import { plainMath } from '@/core/model/lecture/ink';
import { adjusted } from '@/core/model/lecture/live';
import type { RayState } from '@/core/model/lecture/ray';
import { bend, headingOf, INDEX, MAX_ANGLE, MEDIA } from '@/core/model/lecture/ray';
import type { Medium, RayAction } from '@/core/model/lecture/types';
import { Label } from '@/labs/native/label';
import { spot } from '@/labs/native/shims';
/** 光线：从一种东西射进另一种东西，拐多少、弹回多少都是算出来的。能先猜它往哪走；讲完以后能拖着激光笔转。 */
import type { KeyboardEvent, PointerEvent, ReactNode } from '@/views/board/native';
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from '@/views/board/native';
import { useRef, useState } from '@/views/board/native';
import { useLocale, useText } from '@/views/board/text';
import type { Item } from '@/whiteboard/fold';
import { domId } from '@/whiteboard/fold';
import type { LecturePlayer } from '@/whiteboard/player';

import { follow } from './drag';
import type { Turn } from './guess';
import { TurnBar, TurnNote, useTrying } from './guess';
import { LiveNote, ownMark, useOwn } from './live';
import { clamp01, ease, useProgress } from './progress';
const STUFF = Object.keys(INDEX) as Medium[];
const degrees = (value: number): string => String(Number(value.toFixed(1)));
export function RayCard({
  item,
  player,
  width,
  turn,
}: {
  readonly item: Extract<
    Item,
    {
      kind: 'ray';
    }
  >;
  readonly player: LecturePlayer;
  readonly width: number;
  readonly turn: Turn;
}): ReactNode {
  const { live, ...copy } = useText();
  const locale = useLocale();
  const { action, moves } = item;
  const drawn = useProgress(player, item.beat);
  const last = moves.at(-1);
  const moving = ease(useProgress(player, last?.beat ?? -1));
  const [trying, start] = useTrying(turn);
  const [mine, setMine] = useState<number | null>(null);
  const [own, change, reset] = useOwn<RayState>(moves.length);
  const svg = useRef<SVGSVGElement | null>(null);
  const before = moves.slice(0, -1).reduce<RayAction>((state, move) => adjusted(state, move.action), action);
  const after = last ? adjusted(before, last.action) : before;
  const now: RayState = { from: after.from, to: after.to, angle: before.angle + (after.angle - before.angle) * moving };
  const state: RayState = { ...now, ...own };
  const settled = drawn === 1 && moving === 1 && !turn.waiting;
  const W = Math.min(width, 520);
  const H = Math.round(Math.min(340, Math.max(280, W * 0.68)));
  const [cx, cy] = [W / 2, H / 2];
  // 更「密」的东西总是画在下面，光从水里往外照时就从下往上走
  const up = INDEX[state.from] > INDEX[state.to];
  const [top, bottom] = up ? [state.to, state.from] : [state.from, state.to];
  const flip = up ? -1 : 1;
  /** 方向的记法和 `headingOf` 一样：0 顺着法线往前，90 贴着面，180 掉头回来。 */
  const aim = (
    heading: number,
    distance: number,
  ): {
    x: number;
    y: number;
  } => ({
    x: cx + Math.sin((heading * Math.PI) / 180) * distance,
    y: cy + Math.cos((heading * Math.PI) / 180) * distance * flip,
  });
  const edge = (heading: number): number =>
    Math.min(
      W / 2 / Math.max(1e-6, Math.abs(Math.sin((heading * Math.PI) / 180))),
      H / 2 / Math.max(1e-6, Math.abs(Math.cos((heading * Math.PI) / 180))),
    );
  const { out, back, critical } = bend(state);
  const incoming = state.angle - 180;
  const reach = Math.min(W / 2 - 24, H / 2 - 22, 146);
  const pen = aim(incoming, reach);
  // 先射到面上，再往外走。请人先猜的图，射进来的那一段早就画好了
  const asked = turn.waiting || turn.guess !== undefined;
  const going = asked ? 1 : clamp01(drawn * 2.4);
  const leaving = turn.waiting ? 0 : ease(clamp01(asked ? drawn * 1.5 : drawn * 2 - 0.9));
  const beam = (heading: number, from: number, to: number): string => {
    const [a, b] = [aim(heading, from), aim(heading, to)];
    return `M${a.x} ${a.y}L${b.x} ${b.y}`;
  };
  /** 走到半路的一个小尖，看得出光往哪边走。 */
  const tip = (heading: number, at: number, backward = false): string => {
    const [head, tail] = [aim(heading, at + (backward ? -7 : 7)), aim(heading, at + (backward ? 6 : -6))];
    const [nx, ny] = [(head.y - tail.y) * 0.5, -(head.x - tail.x) * 0.5];
    return `M${tail.x + nx} ${tail.y + ny}L${head.x} ${head.y}L${tail.x - nx} ${tail.y - ny}`;
  };
  /** 从法线量到这束光的那段弧，和写在旁边的度数。 */
  const arc = (from: number, to: number, r: number, value: number): ReactNode => {
    const half = Math.abs(to - from) / 2;
    // 夹得越紧，字离得越远才放得下；太紧就写到法线另一边去
    const tight = half < 15;
    const mid = tight
      ? aim(from + Math.sign(from - to) * 34, r + 8)
      : aim((from + to) / 2, Math.max(r + 20, 27 / Math.sin((half * Math.PI) / 180)));
    const [a, b] = [aim(from, r), aim(to, r)];
    return _jsxs('g', {
      className: 'dt2-wb-angle',
      ...spot(`g${from}`, copy.spots.angle(`${degrees(value)}°`)),
      children: [
        _jsx('path', { d: `M${a.x} ${a.y}A${r} ${r} 0 0 ${to > from === (flip === 1) ? 0 : 1} ${b.x} ${b.y}` }),
        _jsxs('text', { x: mid.x, y: mid.y + 5, children: [degrees(value), '\u00B0'] }),
      ],
    });
  };
  const grabMine = (event: PointerEvent): void =>
    follow(
      event,
      svg,
      ({ x, y }) => {
        const [dx, dy] = [x * W - cx, (y * H - cy) * flip];
        if (Math.hypot(dx, dy) < 12) return;
        const heading = Math.round((Math.atan2(dx, dy) * 180) / Math.PI);
        // 射进来的那一侧不让画，拖到那里就停在边上
        setMine(heading < -88 ? (dy > 0 || heading > -135 ? -88 : 178) : Math.min(178, heading));
      },
      true,
    );
  const grabPen = (event: PointerEvent): void =>
    follow(event, svg, ({ x, y }) => {
      const [dx, dy] = [cx - x * W, (cy - y * H) * flip];
      change({
        angle: Math.min(MAX_ANGLE, Math.max(0, Math.round(dy <= 0 ? MAX_ANGLE : (Math.atan2(dx, dy) * 180) / Math.PI))),
      });
    });
  const keys = (event: KeyboardEvent): void => {
    const by = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[event.key];
    if (!by) return;
    event.preventDefault();
    event.stopPropagation();
    if (turn.waiting)
      setMine((now) => (now === null ? Math.round(state.angle) : Math.min(178, Math.max(-88, now + by * 3))));
    else change({ angle: Math.min(MAX_ANGLE, Math.max(0, Math.round(state.angle) + by)) });
  };
  const title = action.label === undefined ? '' : plainMath(action.label);
  /** 名字躲着光走：射进去那种写在左边，没有光经过；射出来那种写在右边，光贴着面弹回去时挪到角上。 */
  const stuffed = (stuff: Medium, kind?: 'weak'): Record<string, string> =>
    spot(`m${stuff}`, copy.spots.stuff(MEDIA[stuff][locale], String(INDEX[stuff])), kind);
  const name = (stuff: Medium): ReactNode =>
    _jsxs('text', {
      className: 'dt2-wb-stuff-name',
      ...stuffed(stuff),
      ...(stuff === state.to
        ? { x: 16, y: stuff === top ? cy - 12 : cy + 23 }
        : {
            x: W - 16,
            y: state.angle < 70 ? (stuff === top ? cy - 12 : cy + 23) : stuff === top ? 27 : H - 16,
            textAnchor: 'end',
          }),
      children: [MEDIA[stuff][locale], _jsxs('tspan', { children: [' ', live.index, ' ', INDEX[stuff]] })],
    });
  const pick = (end: 'from' | 'to'): ReactNode =>
    _jsx('select', {
      className: 'dt2-wb-stuff',
      'aria-label': end === 'from' ? live.from : live.into,
      'data-dt2-wb-stuff': end,
      value: state[end],
      onChange: (event) => {
        const next = event.target.value as Medium;
        const other = end === 'from' ? 'to' : 'from';
        // 两边选成一样的，就当是想对调
        change({ [end]: next, ...(next === state[other] ? { [other]: state[end] } : {}) });
      },
      children: STUFF.map((stuff) => _jsx('option', { value: stuff, children: MEDIA[stuff][locale] }, stuff)),
    });
  const guess = turn.guess?.[0];
  const heading = headingOf(state);
  const told = own.angle === undefined && own.from === undefined && own.to === undefined && moves.length === 0;
  const label =
    guess === undefined
      ? undefined
      : aim(guess + (guess > heading === Math.abs(guess - heading) < 26 ? 11 : -11), Math.min(edge(guess) - 30, reach));
  return _jsxs('div', {
    className: 'dt2-wb-figure dt2-wb-live',
    'data-live': settled ? '' : undefined,
    ...ownMark(state, now),
    children: [
      _jsxs('svg', {
        ref: svg,
        className: 'dt2-wb-paper',
        width: W,
        height: H,
        viewBox: `0 0 ${W} ${H}`,
        role: 'group',
        'aria-label': title || live.rayName,
        children: [
          _jsx('defs', {
            children: _jsx('clipPath', {
              id: `dt2-wb-clip-${domId(item.at)}`,
              children: _jsx('rect', { width: W, height: H, rx: 16 }),
            }),
          }),
          _jsxs('g', {
            clipPath: `url(#dt2-wb-clip-${domId(item.at)})`,
            children: [
              _jsx('rect', {
                className: 'dt2-wb-stuff-fill',
                'data-stuff': top,
                ...stuffed(top, 'weak'),
                width: W,
                height: cy,
              }),
              _jsx('rect', {
                className: 'dt2-wb-stuff-fill',
                'data-stuff': bottom,
                ...stuffed(bottom, 'weak'),
                y: cy,
                width: W,
                height: H - cy,
              }),
              _jsx('path', { className: 'dt2-wb-surface', d: `M0 ${cy}H${W}` }),
              _jsx('path', {
                className: 'dt2-wb-normal',
                ...spot('normal', copy.spots.normal, 'line'),
                d: `M${cx} 16V${H - 16}`,
              }),
              mine !== null && turn.waiting && _jsx('path', { className: 'dt2-wb-mine', d: beam(mine, 0, edge(mine)) }),
              guess !== undefined && told && _jsx('path', { className: 'dt2-wb-mine', d: beam(guess, 0, edge(guess)) }),
              going > 0 &&
                _jsxs(_Fragment, {
                  children: [
                    _jsx('path', { className: 'dt2-wb-beam-soft', d: beam(incoming, reach, reach * (1 - going)) }),
                    _jsx('path', {
                      className: 'dt2-wb-beam',
                      ...spot('in', copy.spots.light.in(`${degrees(state.angle)}°`), 'line'),
                      d: beam(incoming, reach, reach * (1 - going)),
                    }),
                  ],
                }),
              going === 1 && _jsx('path', { className: 'dt2-wb-beam-tip', d: tip(incoming, reach * 0.5, true) }),
              leaving > 0 &&
                out !== null &&
                _jsxs('g', {
                  opacity: 0.35 + 0.65 * (1 - back),
                  children: [
                    _jsx('path', { className: 'dt2-wb-beam-soft', d: beam(out, 0, edge(out) * leaving) }),
                    _jsx('path', {
                      className: 'dt2-wb-beam',
                      ...spot('out', copy.spots.light.out(`${degrees(out)}°`), 'line'),
                      d: beam(out, 0, edge(out) * leaving),
                    }),
                    leaving === 1 && _jsx('path', { className: 'dt2-wb-beam-tip', d: tip(out, reach * 0.62) }),
                  ],
                }),
              leaving > 0 &&
                state.angle > 0 &&
                _jsxs('g', {
                  opacity: out === null ? 1 : 0.16 + 0.84 * back,
                  children: [
                    _jsx('path', {
                      className: 'dt2-wb-beam',
                      ...spot('back', copy.spots.light.back(`${degrees(state.angle)}°`), 'line'),
                      d: beam(180 - state.angle, 0, edge(180 - state.angle) * leaving),
                    }),
                    leaving === 1 &&
                      _jsx('path', { className: 'dt2-wb-beam-tip', d: tip(180 - state.angle, reach * 0.62) }),
                  ],
                }),
              going === 1 && state.angle >= 12 && arc(-180, incoming, 40, state.angle),
              leaving === 1 &&
                (out === null ? arc(180, 180 - state.angle, 40, state.angle) : out >= 6 && arc(0, out, 46, out)),
            ],
          }),
          _jsx('text', { className: 'dt2-wb-live-title', x: 18, y: 27, children: _jsx(Label, { text: title }) }),
          name(top),
          name(bottom),
          _jsx('text', {
            className: 'dt2-wb-normal-name',
            ...spot('normal', copy.spots.normal),
            x: cx - 7,
            y: up ? 26 : H - 18,
            textAnchor: 'end',
            children: live.normal,
          }),
          _jsxs('g', {
            className: 'dt2-wb-laser',
            transform: `translate(${pen.x} ${pen.y}) rotate(${(Math.atan2(cy - pen.y, cx - pen.x) * 180) / Math.PI})`,
            children: [
              _jsx('rect', { x: -30, y: -8, width: 32, height: 16, rx: 5 }),
              _jsx('rect', { x: 0, y: -5, width: 7, height: 10, rx: 2 }),
              _jsx('circle', { cx: -14, r: 2.4 }),
            ],
          }),
          label &&
            told &&
            settled &&
            Math.abs(guess! - heading) > 9 &&
            _jsx('text', {
              className: 'dt2-wb-mine-label',
              textAnchor: 'middle',
              x: label.x,
              y: label.y + 4,
              children: copy.mineDrawn,
            }),
          turn.waiting && _jsx('circle', { className: 'dt2-wb-mine-dot', cx: cx, cy: cy, r: 7 }),
          turn.live &&
            trying &&
            _jsx('rect', {
              className: 'dt2-wb-aim',
              width: W,
              height: H,
              tabIndex: 0,
              role: 'slider',
              'aria-label': live.aimLabel,
              'aria-valuenow': mine ?? 0,
              'aria-valuetext': mine === null ? '?' : `${mine}°`,
              onPointerDown: grabMine,
              onKeyDown: keys,
            }),
          settled &&
            _jsx('circle', {
              className: 'dt2-wb-grab',
              cx: pen.x,
              cy: pen.y,
              r: 24,
              tabIndex: 0,
              role: 'slider',
              'aria-label': live.laser,
              'aria-valuemin': 0,
              'aria-valuemax': MAX_ANGLE,
              'aria-valuenow': Math.round(state.angle),
              'aria-valuetext': `${degrees(state.angle)}°`,
              onPointerDown: grabPen,
              onKeyDown: keys,
            }),
        ],
      }),
      _jsx(TurnBar, {
        invite: action.guess,
        turn: turn,
        trying: trying,
        ready: mine !== null,
        touched: mine !== null,
        onStart: start,
        onReset: () => setMine(null),
        onReveal: () => turn.decide([mine ?? 0]),
        children: mine === null && _jsx(LiveNote, { children: live.aim }),
      }),
      settled && told && _jsx(TurnNote, { action: action, turn: turn, label: copy.mineDrawn }),
      settled &&
        _jsxs('div', {
          className: 'dt2-wb-play',
          children: [
            _jsxs('span', { className: 'dt2-wb-ray-ends', children: [live.from, pick('from'), live.into, pick('to')] }),
            _jsx('button', {
              type: 'button',
              className: 'dt2-wb-show',
              'data-dt2-wb-swap': '',
              onClick: () => change({ from: state.to, to: state.from }),
              children: live.swap,
            }),
            _jsx('span', { children: live.rayHint }),
            reset &&
              _jsx('button', { type: 'button', className: 'dt2-btn-link', onClick: reset, children: copy.dragReset }),
          ],
        }),
      settled &&
        _jsx(LiveNote, {
          children: _jsx('b', {
            children:
              out === null
                ? live.bounced(degrees(critical!))
                : `${state.angle === 0 ? live.straight : live.bent(degrees(state.angle), degrees(out))}${critical === null ? '' : live.soon(degrees(critical))}`,
          }),
        }),
    ],
  });
}
