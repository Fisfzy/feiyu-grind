import {
  focusK,
  measured,
  num,
  pair,
  percent,
  rateSuffix,
  timeLabel,
  unchanged,
} from '@/core/model/lecture/chalk/catalyst-reading';
import type { Scene } from '@/core/model/lecture/chalk/catalyst-state';
import { solve } from '@/core/model/lecture/chalk/catalyst-state';
import type { ChalkViewProps } from '@/core/model/lecture/chalk/types';
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from '@/views/board/native';
import { useEffect, useRef, useState } from '@/views/board/native';

import { BalanceGuess, Flux } from './catalyst-balance';
import { Baseline } from './catalyst-baseline';
import { ClockPlot } from './catalyst-clock';
import { Controls } from './catalyst-controls';
import { ProfilePlot } from './catalyst-profile';
import { blue, font, green, ink, line, MathLine, object, quiet, row, sub } from './catalyst-style';
function Inputs({ s, p }: { s: Scene; p: ChalkViewProps }) {
  const { zh } = p;
  const rate = rateSuffix(s, zh);
  const given: string[] = [];
  if (s.kf !== undefined) given.push('k₊ = ' + num(s.kf) + (s.unit ? rate : ''));
  if (s.kr !== undefined) given.push('k₋ = ' + num(s.kr) + (s.unit ? rate : ''));
  const clock = s.end > 0;
  return _jsxs('div', {
    style: { ...row, ...quiet, gap: '2px 13px', marginBottom: 9 },
    children: [
      p.hidden && _jsx('strong', { style: { color: ink }, children: pair(s) }),
      _jsx('span', { children: zh ? '同温 · 封闭 · 双向一级' : 'Fixed temperature · closed · first order both ways' }),
      !!given.length && _jsx('span', { 'data-chalk-id': s.r.id, children: given.join(' · ') + (s.unit ? '' : rate) }),
      typeof s.r.K === 'number' && _jsxs('span', { 'data-chalk-id': s.r.id, children: ['K = ', num(s.r.K)] }),
      s.cat &&
        s.factor !== undefined &&
        _jsxs('span', {
          style: { color: blue },
          'data-chalk-id': s.cat.id,
          children: [zh ? '正逆同时 × ' : 'Both rates × ', num(s.factor)],
        }),
      !clock &&
        s.mix &&
        _jsxs('span', {
          'data-chalk-id': s.mix.id,
          children: [
            s.initial !== undefined ? (zh ? '起初 ' : 'Initially ') + s.to + ' ' + percent(s.initial) + ' ' : '',
            s.duration !== undefined ? (zh ? '观察到 ' : 'Through ') + timeLabel(s, s.duration, zh) : '',
          ],
        }),
    ],
  });
}
function Ratio({ s, p }: { s: Scene; p: ChalkViewProps }) {
  if (p.hidden) return null;
  const { zh } = p;
  const ratio = focusK(s) || p.edit;
  const clock = s.end > 0;
  const hasSpeeds = !unchanged(s);
  const showFormula = !!ratio && hasSpeeds;
  const eq = !clock && s.eq !== undefined && !(p.guess !== undefined && focusK(s));
  const title = zh ? '平衡常数' : 'Equilibrium constant';
  const name = zh ? '平衡时 ' : 'At equilibrium ';
  const blank = s.mix && (!s.now || !s.factor);
  return _jsxs('div', {
    style: { ...quiet, paddingTop: 6 },
    children: [
      (showFormula || eq) &&
        _jsxs('div', {
          style: { ...row, color: ink },
          ...object(p, s.r.id, title + (s.K ? ' K ≈ ' + num(s.K) : '')),
          children: [
            showFormula && _jsx(MathLine, { body: String.raw`K = \frac{m\, k_+}{m\, k_-} = \frac{k_+}{k_-}` }),
            showFormula &&
              _jsx('span', {
                style: { color: sub },
                children: zh ? 'm 是共同倍数，上下相除就约掉了。' : 'The common factor m cancels.',
              }),
            s.K !== undefined && s.r.K === undefined && _jsxs('span', { children: ['K \u2248 ', num(s.K)] }),
            eq &&
              _jsxs('span', {
                style: { color: green, overflowWrap: 'anywhere' },
                children: [name, s.to, ' \u2248 ', percent(s.eq!)],
              }),
          ],
        }),
      blank &&
        !clock &&
        _jsx('div', {
          children: zh
            ? '正逆速率常数、共同倍数、初始占比和时间给齐后，才能比较同一时刻。'
            : 'Comparing the two courses requires both rates, their multiplier, initial fraction and time.',
        }),
      s.now &&
        !clock &&
        _jsx('div', {
          children: zh
            ? '观察时间为 0，两组仍是同一份初始组成。'
            : 'At time zero both groups share the initial composition.',
        }),
    ],
  });
}
/** Keep text at its native size even when two board scenes share one row. */
export function View(p: ChalkViewProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, size] = useState(p.narrow ? 316 : 650);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => {
      if (el.clientWidth) size(el.clientWidth);
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  let s: Scene;
  try {
    s = solve(p.scene);
  } catch (e) {
    return _jsx('div', {
      style: quiet,
      children: p.zh ? '请核对反应条件。' : e instanceof Error ? e.message : 'Check the reaction data.',
    });
  }
  if (!s.cat)
    return _jsxs('div', {
      ref: ref,
      style: { ...font, color: ink, lineHeight: 1.45, minWidth: 0, overflowWrap: 'anywhere' },
      children: [
        _jsx(Baseline, { s: s, p: p, w: Math.max(260, width) }),
        !!p.edit && !p.hidden && _jsx(Controls, { s: s, p: p, w: width }, s.r.id),
      ],
    });
  const quiz = focusK(s) && s.eq !== undefined && (p.hidden || p.guess !== undefined);
  const timedGuess = measured(s) && s.end > 0 && !!s.final?.faster;
  const wantTime = s.end > 0 && (!p.hidden || timedGuess);
  const split = wantTime && width >= 637;
  const w = Math.max(260, split ? Math.floor((width - 25) / 2) : width);
  const showProfile = !p.hidden || (!timedGuess && !quiz);
  const clockFirst = wantTime && !split && (measured(s) || focusK(s));
  const profile =
    showProfile &&
    _jsxs('div', {
      style: { minWidth: 0 },
      children: [_jsx(ProfilePlot, { w: w, p: p, s: s }), split && focusK(s) && _jsx(Ratio, { s: s, p: p })],
    });
  const clock =
    wantTime &&
    _jsxs('div', {
      style: { minWidth: 0 },
      children: [
        _jsx(ClockPlot, { w: split && !showProfile ? width : w, p: p, s: s }),
        focusK(s) && _jsx(Flux, { w: w, p: p, s: s }),
      ],
    });
  // On a phone, put the graph discussed now above the player. The other
  // coordinate system stays available, without pushing the reading below the fold.
  const stack = showProfile && wantTime && !split;
  const beside =
    stack &&
    _jsxs(
      'details',
      {
        style: { ...quiet, borderTop: '1px solid ' + line, paddingTop: 8 },
        children: [
          _jsx('summary', {
            style: { cursor: 'pointer', color: blue, padding: '4px 0' },
            children: clockFirst
              ? p.zh
                ? '对照能垒'
                : 'Compare barriers'
              : p.zh
                ? '对照随时间变化的占比'
                : 'Compare fractions over time',
          }),
          clockFirst ? profile : clock,
        ],
      },
      clockFirst ? 'energy' : 'time',
    );
  return _jsxs('div', {
    ref: ref,
    style: { ...font, color: ink, lineHeight: 1.45, minWidth: 0, overflowWrap: 'anywhere' },
    children: [
      _jsx(Inputs, { s: s, p: p }),
      quiz && _jsx(BalanceGuess, { w: Math.max(260, width), p: p, s: s }),
      _jsx('div', {
        style: {
          display: 'grid',
          gridTemplateColumns: split && showProfile ? 'minmax(0,1fr) minmax(0,1fr)' : 'minmax(0,1fr)',
          gap: split ? 25 : 13,
        },
        children: stack ? (clockFirst ? clock : profile) : _jsxs(_Fragment, { children: [profile, clock] }),
      }),
      (!split || !focusK(s)) && _jsx(Ratio, { s: s, p: p }),
      beside,
      !!p.edit && !p.hidden && _jsx(Controls, { s: s, w: w, p: p }, s.r.id),
    ],
  });
}
