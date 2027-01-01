import { tag } from '@/core/model/lecture/chalk/flow-report';
import { minTick, numeric } from '@/core/model/lecture/chalk/flow-time';
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from '@/views/board/native';
import { type KeyboardEvent, type PointerEvent, useRef } from '@/views/board/native';

import { accent, clip, type Props, shorten, useMarker } from './flow-shared';
/** Distance along the horizontal axis is proportional to real elapsed time.
 * At and between event marks the station diagram reads exactly the same snapshot. */
export function Timeline({ a, f, zh, width: w, edit, apply, selected, station }: Props) {
  const hatching = 'hatch-' + useMarker();
  const horizon = a.timeline[a.end]!;
  const left = w < 450 ? 58 : 92,
    usable = w - left - 11;
  const x = (t: bigint) => left + usable * numeric(t, horizon);
  const cursor = x(f.time);
  const y0 = 31;
  const rows = a.stations.map((s) => ({ s, pool: a.pools.get(s.id)!, count: s.capacity }));
  let height = y0;
  const tracks = rows.map((row) => {
    const size = row.count * 18 + 10;
    height += size;
    return { ...row, y: height - size, size };
  });
  const drag = useRef<number>();
  const last = useRef(-1);
  function target(index: number) {
    const at = clip(index, 0, a.end);
    if (!edit || last.current === at) return;
    last.current = at;
    apply({ at }, 'now');
  }
  const seek = (e: PointerEvent<SVGSVGElement>) => {
    if (!edit || drag.current !== e.pointerId) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - rect.left) * w) / rect.width;
    let lo = 0,
      hi = a.end;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (x(a.timeline[mid]!) < px) lo = mid + 1;
      else hi = mid;
    }
    target(lo > 0 && Math.abs(x(a.timeline[lo - 1]!) - px) < Math.abs(x(a.timeline[lo]!) - px) ? lo - 1 : lo);
  };
  function start(e: PointerEvent<SVGSVGElement>) {
    if (!edit || e.button !== 0 || !e.isPrimary) return;
    drag.current = e.pointerId;
    last.current = -1;
    e.currentTarget.setPointerCapture(e.pointerId);
    seek(e);
  }
  function end() {
    drag.current = undefined;
    last.current = -1;
  }
  function key(e: KeyboardEvent<SVGSVGElement>) {
    const at =
      e.key === 'Home'
        ? 0
        : e.key === 'End'
          ? a.end
          : e.key === 'ArrowRight' || e.key === 'ArrowUp'
            ? f.at + 1
            : e.key === 'ArrowLeft' || e.key === 'ArrowDown'
              ? f.at - 1
              : undefined;
    if (at !== undefined) {
      e.preventDefault();
      e.stopPropagation();
      last.current = -1;
      target(at);
    }
  }
  const clock = a.timer.withUnit(f.time);
  const labelX = clip(cursor, left + Math.min(27, usable * 0.15), w - 38);
  const reveal = f.at === a.end || !!edit;
  return _jsxs(_Fragment, {
    children: [
      _jsxs('svg', {
        width: w,
        height: height + 20,
        viewBox: '0 0 ' + w + ' ' + (height + 20),
        role: edit ? 'slider' : 'img',
        tabIndex: edit ? 0 : undefined,
        'aria-label': zh ? '时间轴' : 'Elapsed time',
        'aria-valuemin': edit ? 0 : undefined,
        'aria-valuemax': edit ? a.end : undefined,
        'aria-valuenow': edit ? f.at : undefined,
        'aria-valuetext': edit ? clock : undefined,
        onPointerDown: start,
        onPointerMove: seek,
        onPointerUp: end,
        onPointerCancel: end,
        onLostPointerCapture: end,
        onKeyDown: edit ? key : undefined,
        style: { cursor: edit ? 'ew-resize' : 'default', touchAction: edit ? 'none' : 'auto' },
        children: [
          _jsx('defs', {
            children: _jsx('pattern', {
              id: hatching,
              width: '6',
              height: '6',
              patternUnits: 'userSpaceOnUse',
              children: _jsx('path', { d: 'M-1 1l2-2 M0 6l6-6 M5 7l2-2', stroke: 'var(--fl-hair)', strokeWidth: '2' }),
            }),
          }),
          _jsx('text', {
            x: 5,
            y: '18',
            style: { fontSize: 12, fill: 'var(--fl-dim)' },
            children: zh ? '工位' : 'Stage',
          }),
          _jsx('path', { d: 'M' + left + ' 26H' + (w - 10), stroke: 'var(--fl-line)' }),
          a.points.length < 48 &&
            a.points.map((t, i) => _jsx('path', { d: 'M' + x(t) + ' 23v6', stroke: 'var(--fl-hair)' }, i)),
          tracks.map(({ s, pool, y, size, count }) =>
            _jsxs(
              'g',
              {
                'data-chalk-id': s.id,
                'aria-label': s.name,
                children: [
                  _jsx('text', {
                    x: left - 9,
                    y: y + size / 2 + 3,
                    textAnchor: 'end',
                    style: { fontSize: 12, fill: edit && station === s.id ? 'var(--fl-blue)' : 'var(--fl-dim)' },
                    children: shorten(s.name, (left - 9) / 11.5),
                  }),
                  Array.from({ length: count }, (_, i) =>
                    _jsx(
                      'rect',
                      { rx: '4', x: left, y: y + 4 + i * 18, width: usable, height: '16', fill: 'var(--fl-wash)' },
                      i,
                    ),
                  ),
                  pool.visits.map((v) => {
                    if (v.start >= f.time) return null;
                    const job = a.jobs[v.job]!,
                      color = accent(job.batch.order),
                      label = tag(a, job);
                    const start = x(v.start),
                      ready = x(minTick(f.time, v.ready)),
                      finish = x(minTick(f.time, v.finish));
                    const width = ready - start;
                    const rowY = y + 4 + v.lane * 18,
                      active = selected === v.job && !!edit;
                    return _jsxs(
                      'g',
                      {
                        children: [
                          width > 0.4 &&
                            _jsx('rect', {
                              x: start,
                              y: rowY,
                              height: 16,
                              width: width,
                              rx: Math.min(4, width / 5),
                              stroke: 'var(--fl-paper)',
                              strokeWidth: width > 3 ? 1.2 : 0,
                              fill: color,
                              opacity: active ? 1 : 0.78,
                            }),
                          finish > ready &&
                            _jsx('rect', {
                              x: ready,
                              y: rowY,
                              width: finish - ready,
                              height: 16,
                              fill: 'url(#' + hatching + ')',
                            }),
                          width > label.length * 8 + 8 &&
                            _jsx('text', {
                              x: (ready + start) / 2,
                              y: rowY + 12,
                              textAnchor: 'middle',
                              style: { fill: 'var(--fl-paper)', fontSize: 12, fontWeight: 620 },
                              children: label,
                            }),
                          active &&
                            finish - start > 3 &&
                            _jsx('path', {
                              d: 'M' + start + ' ' + (rowY + 17) + 'H' + finish,
                              stroke: 'var(--fl-ink)',
                              strokeWidth: 1.5,
                              strokeLinecap: 'round',
                            }),
                        ],
                      },
                      v.job + '-' + v.step,
                    );
                  }),
                  a.jobs[selected]!.visits.filter(
                    (v) => v.station === s.id && v.arrival < f.time && v.arrival < v.start,
                  ).map((v) => {
                    const from = x(v.arrival),
                      to = x(minTick(v.start, f.time));
                    return _jsx(
                      'path',
                      {
                        d: 'M' + from + ' ' + (y + size - 2) + 'H' + to,
                        stroke: 'var(--fl-hot)',
                        strokeWidth: '2.4',
                        strokeDasharray: '3 2',
                      },
                      v.step,
                    );
                  }),
                ],
              },
              s.id,
            ),
          ),
          _jsx('path', { d: 'M' + cursor + ' 23V' + height, stroke: 'var(--fl-ink)', strokeWidth: 1.45 }),
          _jsx('path', { d: 'M' + (cursor - 4) + ' 22h8l-4 6Z', fill: 'var(--fl-ink)' }),
          _jsx('text', {
            x: labelX,
            y: '16',
            textAnchor: labelX > w - 76 ? 'end' : labelX < left + 38 ? 'start' : 'middle',
            style: { fill: 'var(--fl-ink)', fontSize: 13, fontWeight: 620 },
            children: clock,
          }),
          _jsx('text', { x: left, y: height + 12, style: { fill: 'var(--fl-dim)', fontSize: 12 }, children: '0' }),
          reveal &&
            cursor < w - 65 &&
            _jsx('text', {
              x: w - 10,
              y: height + 12,
              textAnchor: 'end',
              style: { fill: 'var(--fl-dim)', fontSize: 12 },
              children: a.timer.withUnit(horizon),
            }),
        ],
      }),
      _jsxs('div', {
        className: 'fl-note',
        children: [
          zh ? '实条是处理时间' : 'Solid bars show processing',
          a.cycle ? (zh ? '，斜线是等节拍' : ' · hatching marks clock slack') : '',
          a.jobs[selected]!.waiting > 0n
            ? zh
              ? '，虚线是所选任务的等待'
              : ' · dashes mark the selected item’s wait'
            : '',
          edit ? (zh ? '。拖时间线看每一步。' : ' · drag to scrub.') : zh ? '。' : '.',
        ],
      }),
    ],
  });
}
