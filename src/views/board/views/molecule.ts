import { plainMath } from '@/core/model/lecture/ink';
import { adjusted } from '@/core/model/lecture/live';
import type { Atom, Molecule } from '@/core/model/lecture/molecule';
import { ELEMENTS, middleOf, MOLECULES, placed, RADII, spread } from '@/core/model/lecture/molecule';
import type { MoleculeAction, MoleculeShow } from '@/core/model/lecture/types';
import { Label } from '@/labs/native/label';
import { spot } from '@/labs/native/shims';
/** 分子：球和棍按真实的键长、夹角摆。能先猜两边的原子在哪；讲完以后拽一拽，松手会弹回去。 */
import type { KeyboardEvent, PointerEvent, ReactNode } from '@/views/board/native';
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from '@/views/board/native';
import { useRef, useState } from '@/views/board/native';
import { useLocale, useText } from '@/views/board/text';
import type { Item } from '@/whiteboard/fold';
import type { LecturePlayer } from '@/whiteboard/player';

import { follow } from './drag';
import type { Turn } from './guess';
import { TurnBar, TurnNote, useTrying } from './guess';
import { bounce, LiveNote, useOwn, useSpring } from './live';
import { clamp01, ease, useProgress } from './progress';
interface Point {
  readonly x: number;
  readonly y: number;
}
/** 两边的原子靠到多近就推不动了。 */
const CLOSEST = 45;
/** 放到多大：两边都摆开、旁边还放得下一个没摆的。 */
const scaleFor = (width: number, { length, outer }: Molecule): number =>
  Math.min(1.5, (width - 28) / (1.68 * length + 6 * ball(outer, 1)));
const ball = (atom: Atom, k: number): number => (12 + RADII[atom] * 0.26) * k;
/** 从 `a` 转到 `b`，走近的那一边。 */
const turnTo = (a: number, b: number): number => ((((b - a + 180) % 360) + 360) % 360) - 180;
const degrees = (value: number): string => `${Number(value.toFixed(1))}°`;
function Ball({
  at,
  atom,
  k,
  faint,
  side,
}: {
  readonly at: Point;
  readonly atom: Atom;
  readonly k: number;
  readonly faint?: boolean;
  readonly side: 'middle' | 'left' | 'right';
}): ReactNode {
  const { spots } = useText();
  const locale = useLocale();
  const r = ball(atom, k);
  return _jsxs('g', {
    className: 'dt2-wb-atom',
    'data-el': atom,
    ...spot(`o${side}`, spots.atom(ELEMENTS[atom][locale], side)),
    opacity: faint ? 0.55 : 1,
    children: [
      _jsx('circle', { cx: at.x, cy: at.y, r: r }),
      _jsx('path', {
        className: 'dt2-wb-atom-shade',
        d: `M${at.x - r} ${at.y}a${r} ${r} 0 0 0 ${2 * r} 0a${r * 1.25} ${r * 1.02} 0 0 1 ${-2 * r} 0z`,
      }),
      _jsx('ellipse', {
        className: 'dt2-wb-atom-shine',
        cx: at.x - r * 0.34,
        cy: at.y - r * 0.42,
        rx: r * 0.3,
        ry: r * 0.19,
        transform: `rotate(-32 ${at.x - r * 0.34} ${at.y - r * 0.42})`,
      }),
      _jsx('text', { x: at.x, y: at.y + 5.5 * k, style: { fontSize: Math.max(13, 17 * k) }, children: atom }),
    ],
  });
}
function Bond({
  from,
  to,
  order,
  k,
}: {
  readonly from: Point;
  readonly to: Point;
  readonly order: 1 | 1.5 | 2;
  readonly k: number;
}): ReactNode {
  const length = Math.hypot(to.x - from.x, to.y - from.y) || 1;
  const [nx, ny] = [-(to.y - from.y) / length, (to.x - from.x) / length];
  const line = (side: number): string =>
    `M${from.x + nx * side} ${from.y + ny * side}L${to.x + nx * side} ${to.y + ny * side}`;
  if (order === 1) return _jsx('path', { className: 'dt2-wb-bond', strokeWidth: 9 * k, d: line(0) });
  return _jsxs(_Fragment, {
    children: [
      _jsx('path', { className: 'dt2-wb-bond', strokeWidth: 5.5 * k, d: line(5 * k) }),
      _jsx('path', {
        className: 'dt2-wb-bond',
        strokeWidth: 5.5 * k,
        strokeDasharray: order === 1.5 ? `${6 * k} ${5 * k}` : undefined,
        'data-half': order === 1.5 ? '' : undefined,
        d: line(-5 * k),
      }),
    ],
  });
}
/** `plain`：题目上的图，还没答。只画题目写明要标的，不给切换的按钮，也不写实验数据。 */
export function MoleculeCard({
  item,
  player,
  width,
  turn,
  plain,
}: {
  readonly item: Extract<
    Item,
    {
      kind: 'molecule';
    }
  >;
  readonly player: LecturePlayer;
  readonly width: number;
  readonly turn: Turn;
  readonly plain?: boolean;
}): ReactNode {
  const copy = useText();
  const locale = useLocale();
  const { live, spots } = copy;
  const { action, moves } = item;
  const facts = MOLECULES[action.formula];
  const drawn = useProgress(player, item.beat);
  const [trying, start] = useTrying(turn);
  const [mine, setMine] = useState<readonly [number | null, number | null]>([null, null]);
  const [own, change] = useOwn<{
    show: readonly MoleculeShow[];
  }>(moves.length);
  const [off, hold, letGo] = useSpring();
  const [pulled, setPulled] = useState<0 | 1>(0);
  const svg = useRef<SVGSVGElement | null>(null);
  const W = Math.min(width, 560);
  const k = scaleFor(W, facts);
  const arm = facts.length * 0.84 * k;
  const [inner, outer] = [ball(facts.center, k), ball(facts.outer, k)];
  const asked = turn.waiting || turn.guess !== undefined;
  const guess = turn.guess ?? null;
  const middle = guess ? middleOf(guess[0]!, guess[1]!) : 90;
  const [one, two] = placed(facts, middle);
  // 学习者先放的那个，去离它近的位置，两个原子不会交叉着走
  const real: readonly [number, number] =
    guess && spread(guess[0]!, one) > spread(guess[0]!, two) ? [two, one] : [one, two];
  const reach = arm + outer;
  const center: Point = { x: W / 2, y: asked ? reach + 16 : inner + 58 * k };
  const H = asked
    ? center.y + reach + 16
    : center.y + Math.max(inner + 34 * k, arm * Math.cos((facts.angle * Math.PI) / 360) + outer) + 22;
  const aim = (angle: number, distance: number): Point => ({
    x: center.x + Math.cos((angle * Math.PI) / 180) * distance,
    y: center.y + Math.sin((angle * Math.PI) / 180) * distance,
  });
  const settled = drawn === 1 && !turn.waiting && !plain;
  const moving = guess ? bounce(clamp01(drawn * 1.15 - 0.1)) : 1;
  const angles = real.map(
    (to, i) => (guess ? guess[i]! + turnTo(guess[i]!, to) * moving : to) + (settled && i === pulled ? off : 0),
  ) as [number, number];
  const gap = spread(angles[0], angles[1]);
  const facing = middleOf(angles[0], angles[1]);
  const show =
    own.show ??
    moves.reduce<MoleculeAction>((state, move) => adjusted(state, move.action), action).show ??
    (plain ? [] : ['angle']);
  /** 手在哪个方向。离另一个太近就停在那里。 */
  const angleAt = (at: Point, other: number | null): number => {
    const raw = (Math.atan2(at.y * H - center.y, at.x * W - center.x) * 180) / Math.PI;
    if (other === null || spread(raw, other) >= CLOSEST) return raw;
    return other + (turnTo(other, raw) < 0 ? -CLOSEST : CLOSEST);
  };
  const place = (i: 0 | 1, angle: number): void => setMine((now) => (i === 0 ? [angle, now[1]] : [now[0], angle]));
  const grabMine =
    (i: 0 | 1) =>
    (event: PointerEvent): void =>
      follow(event, svg, (at) => place(i, angleAt(at, mine[i === 0 ? 1 : 0])));
  const grabReal =
    (i: 0 | 1) =>
    (event: PointerEvent): void => {
      setPulled(i);
      const handle = event.currentTarget;
      const done = (): void => {
        handle.removeEventListener('pointerup', done);
        handle.removeEventListener('pointercancel', done);
        letGo();
      };
      handle.addEventListener('pointerup', done);
      handle.addEventListener('pointercancel', done);
      follow(event, svg, (at) => hold(turnTo(real[i], angleAt(at, real[i === 0 ? 1 : 0]))));
    };
  const keys =
    (i: 0 | 1) =>
    (event: KeyboardEvent): void => {
      const by = { ArrowLeft: 5, ArrowDown: 5, ArrowRight: -5, ArrowUp: -5 }[event.key];
      if (!by) return;
      event.preventDefault();
      event.stopPropagation();
      const [now, other] = [mine[i], mine[i === 0 ? 1 : 0]];
      if (turn.waiting) {
        if (now === null) place(i, i === 0 ? 180 : 0);
        else if (other === null || spread(now + by, other) >= CLOSEST) place(i, now + by);
      } else {
        setPulled(i);
        hold(by * 4);
        letGo();
      }
    };
  /** 学习者摆的样子：导师往下讲了，或者又动手了，就收起来，不挡着。 */
  const was = guess && moves.length === 0 && off === 0 ? guess : null;
  const title = plainMath(action.label ?? `${facts.name[locale]} ${facts.formula}`);
  const name = ELEMENTS[facts.outer][locale];
  const atoms: readonly Point[] = turn.waiting
    ? mine.map((angle, i) =>
        angle === null ? { x: outer + 14, y: center.y + (i === 0 ? -1 : 1) * (outer + 8 * k) } : aim(angle, arm),
      )
    : angles.map((angle) => aim(angle, guess ? arm : arm * (1 + (1 - ease(clamp01(drawn * 1.6 - 0.4))) * 0.7)));
  /** 两边的原子哪个在左、哪个在右，叫出来才分得清。 */
  const sides = atoms[0]!.x <= atoms[1]!.x ? (['left', 'right'] as const) : (['right', 'left'] as const);
  const joined = (i: number): boolean => (turn.waiting ? mine[i] !== null : guess !== null || drawn > 0.8);
  const seen = turn.waiting || guess ? 1 : clamp01(drawn * 5);
  const arc = inner + 13 * k;
  const [begin, end] = [aim(facing - gap / 2, arc), aim(facing + gap / 2, arc)];
  const away = facing + 180;
  const lobes = facts.spare.length === 2 ? [away - 40, away + 40] : [away];
  const showing = (what: MoleculeShow): boolean => !turn.waiting && drawn > 0.85 && show.includes(what);
  const toggle = (what: MoleculeShow): void =>
    change({ show: show.includes(what) ? show.filter((other) => other !== what) : [...show, what] });
  const signs = facts.negative === 'center' ? ['δ−', 'δ+'] : ['δ+', 'δ−'];
  return _jsxs('div', {
    className: 'dt2-wb-figure dt2-wb-live',
    'data-live': settled ? '' : undefined,
    children: [
      _jsxs('svg', {
        ref: svg,
        className: 'dt2-wb-paper',
        width: W,
        height: H,
        viewBox: `0 0 ${W} ${H}`,
        role: 'group',
        'aria-label': title,
        children: [
          _jsx('text', { className: 'dt2-wb-live-title', x: 18, y: 27, children: _jsx(Label, { text: title }) }),
          turn.waiting &&
            _jsx('circle', { className: 'dt2-wb-orbit', cx: center.x, cy: center.y, r: arm, opacity: trying ? 1 : 0 }),
          _jsxs('g', {
            opacity: seen,
            children: [
              was?.map((angle, i) => {
                const at = aim(angle, arm);
                return _jsxs(
                  'g',
                  {
                    className: 'dt2-wb-was',
                    children: [
                      _jsx('path', { d: `M${center.x} ${center.y}L${at.x} ${at.y}` }),
                      _jsx('circle', { cx: at.x, cy: at.y, r: outer }),
                    ],
                  },
                  i,
                );
              }),
              was &&
                settled &&
                spread(was[0]!, real[0]) + spread(was[1]!, real[1]) > 24 &&
                _jsx('text', {
                  className: 'dt2-wb-mine-label',
                  textAnchor: 'middle',
                  x: aim(was[0]!, reach + 24).x,
                  y: aim(was[0]!, reach + 24).y + 4,
                  children: live.minePlaced,
                }),
              atoms.map(
                (at, i) =>
                  joined(i) &&
                  _jsx(
                    'g',
                    {
                      ...spot(
                        `k${sides[i]}`,
                        spots.bond(spots.atom(ELEMENTS[facts.center][locale], 'middle'), spots.atom(name, sides[i]!)),
                        'weak',
                      ),
                      children: _jsx(Bond, { from: center, to: at, order: facts.order, k: k }),
                    },
                    i,
                  ),
              ),
              showing('pairs') &&
                facts.spare.length > 0 &&
                lobes.map((angle, i) => {
                  const at = aim(angle, inner + 13 * k);
                  return _jsxs(
                    'g',
                    {
                      className: 'dt2-wb-lobe',
                      ...spot(`p${i}`, spots.pairs),
                      transform: `translate(${at.x} ${at.y}) rotate(${angle})`,
                      children: [
                        _jsx('ellipse', { rx: 20 * k, ry: 13 * k }),
                        facts.spare[i] === 2
                          ? _jsxs(_Fragment, {
                              children: [
                                _jsx('circle', { cx: 5 * k, cy: -4.5 * k, r: 2.8 * k }),
                                _jsx('circle', { cx: 5 * k, cy: 4.5 * k, r: 2.8 * k }),
                              ],
                            })
                          : _jsx('circle', { cx: 5 * k, cy: 0, r: 2.8 * k }),
                      ],
                    },
                    i,
                  );
                }),
              _jsx(Ball, { at: center, atom: facts.center, k: k, side: 'middle' }),
              showing('angle') &&
                _jsxs('g', {
                  className: 'dt2-wb-angle',
                  ...spot('angle', spots.angle(degrees(gap))),
                  children: [
                    _jsx('path', { d: `M${begin.x} ${begin.y}A${arc} ${arc} 0 0 1 ${end.x} ${end.y}` }),
                    _jsx('text', {
                      x: aim(facing, arc + 22 * k).x,
                      y: aim(facing, arc + 22 * k).y + 5,
                      children: degrees(gap),
                    }),
                  ],
                }),
              atoms.map((at, i) =>
                _jsx(Ball, { at: at, atom: facts.outer, k: k, faint: turn.waiting && !trying, side: sides[i]! }, i),
              ),
              showing('charge') &&
                _jsxs('g', {
                  className: 'dt2-wb-sign',
                  children: [
                    _jsx('text', {
                      'data-sign': signs[0],
                      ...spot('q0', spots.sign(ELEMENTS[facts.center][locale], signs[0]!)),
                      x: aim(away, inner + (show.includes('pairs') && facts.spare.length > 0 ? 46 : 14) * k).x,
                      y: aim(away, inner + (show.includes('pairs') && facts.spare.length > 0 ? 46 : 14) * k).y + 5,
                      children: signs[0],
                    }),
                    angles.map((angle, i) => {
                      const at = aim(angle, arm + outer + 15 * k);
                      return _jsx(
                        'text',
                        {
                          'data-sign': signs[1],
                          ...spot(`q${i + 1}`, spots.sign(name, signs[1]!)),
                          x: at.x,
                          y: at.y + 5,
                          children: signs[1],
                        },
                        i,
                      );
                    }),
                  ],
                }),
              ((turn.live && trying) || settled) &&
                ([0, 1] as const).map((i) =>
                  _jsx(
                    'circle',
                    {
                      className: 'dt2-wb-grab',
                      cx: atoms[i]!.x,
                      cy: atoms[i]!.y,
                      r: outer + 6,
                      tabIndex: 0,
                      role: 'slider',
                      'aria-label': live.atom(name, i + 1),
                      'aria-valuenow': Math.round((turn.waiting ? mine[i] : angles[i]) ?? 0),
                      'aria-valuetext': !turn.waiting
                        ? degrees(gap)
                        : mine[i] === null
                          ? '?'
                          : `${Math.round(mine[i])}°`,
                      onPointerDown: turn.waiting ? grabMine(i) : grabReal(i),
                      onKeyDown: keys(i),
                    },
                    i,
                  ),
                ),
            ],
          }),
        ],
      }),
      _jsx(TurnBar, {
        invite: action.guess,
        turn: turn,
        trying: trying,
        ready: mine.every((angle) => angle !== null),
        touched: mine.some((angle) => angle !== null),
        onStart: start,
        onReset: () => setMine([null, null]),
        onReveal: () => turn.decide(mine.map((angle) => Math.round(angle ?? 0))),
        children: mine.some((angle) => angle === null) && _jsx(LiveNote, { children: live.putAtoms(name) }),
      }),
      settled && _jsx(TurnNote, { action: action, turn: turn, label: live.minePlaced }),
      settled &&
        _jsxs('div', {
          className: 'dt2-wb-play',
          children: [
            _jsx('span', {
              className: 'dt2-wb-shows',
              children: (['angle', 'pairs', 'charge'] as const)
                .filter((what) => what !== 'pairs' || facts.spare.length > 0)
                .map((what) =>
                  _jsx(
                    'button',
                    {
                      type: 'button',
                      className: 'dt2-wb-show',
                      'aria-pressed': show.includes(what),
                      'data-dt2-wb-show': what,
                      onClick: () => toggle(what),
                      children: live.shows[what],
                    },
                    what,
                  ),
                ),
            }),
            _jsx('span', { children: live.pull(name) }),
          ],
        }),
      settled &&
        showing('charge') &&
        _jsx(LiveNote, { children: _jsx('b', { children: facts.angle === 180 ? live.cancels : live.leans }) }),
      settled && _jsxs(LiveNote, { children: [live.source(facts.formula, String(facts.length)), live.sizes] }),
    ],
  });
}
