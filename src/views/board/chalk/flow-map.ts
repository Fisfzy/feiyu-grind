import { edgeKey, type Station } from '@/core/model/lecture/chalk/flow-input';
import { conditions, item, tag } from '@/core/model/lecture/chalk/flow-report';
import type { Path } from '@/core/model/lecture/chalk/flow-sim';
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from '@/views/board/native';

import { along, layout, type Point } from './flow-layout';
import { accent, activate, type Props, shorten, useMarker } from './flow-shared';
const ink = 'var(--fl-ink)',
  muted = 'var(--fl-dim)',
  paper = 'var(--fl-paper)',
  line = 'var(--fl-hair)';
const blue = 'var(--fl-blue)',
  hot = 'var(--fl-hot)',
  good = 'var(--fl-teal)';
function Meter({ radius, amount, tone, free }: { radius: number; amount: number; tone: string; free: boolean }) {
  const length = 2 * Math.PI * radius;
  return _jsxs(_Fragment, {
    children: [
      _jsx('circle', { r: radius, stroke: free ? line : tone, strokeWidth: '1.5', fill: paper }),
      !free &&
        _jsxs(_Fragment, {
          children: [
            _jsx('circle', { r: radius - 1, fill: tone, opacity: 0.085 }),
            _jsx('circle', {
              r: radius,
              stroke: tone,
              strokeWidth: '4',
              strokeLinecap: 'round',
              fill: 'none',
              strokeDasharray: amount * length + ' ' + length,
              transform: 'rotate(-90)',
              opacity: amount <= 0 ? 0 : 1,
            }),
          ],
        }),
      Array.from({ length: 12 }, (_, i) =>
        _jsx(
          'line',
          {
            x1: radius - 4,
            y1: '0',
            x2: radius - 6,
            y2: '0',
            stroke: free ? line : tone,
            strokeWidth: i % 3 === 0 ? 1.4 : 0.8,
            opacity: 0.66,
            transform: 'rotate(' + i * 30 + ')',
          },
          i,
        ),
      ),
    ],
  });
}
export function FlowMap(props: Props) {
  const { a, f, width, edit, hidden, predict, guess, zh, setStation, station, pick, scene, selected } = props;
  const { w, h, r, slot, centers, paths } = layout(a, width, hidden);
  const marker = 'flow-' + useMarker();
  const route = a.jobs[selected]?.batch;
  const choose = hidden && a.ask === 'bottleneck' && a.stations.length <= 10 && a.stations.length > 1;
  const atEnd = !hidden && f.time >= a.last.done;
  const firstArrival = hidden ? undefined : f.queue?.visit;
  const chosenBatch =
    !hidden && edit && a.batches.length > 1 ? route?.id : scene.focus?.find((id) => a.batches.some((g) => g.id === id));
  function stationNode(s: Station, i: number) {
    const loc = centers.get(s.id)!,
      state = f.occupied.get(s.id)!;
    const restrict = atEnd && a.stations.length > 1 && a.heavy.some((p) => p.station.id === s.id);
    const active = hidden ? [] : state.active,
      queue = hidden ? [] : state.waiting;
    const person = active.find((x) => x.job.index === selected) ?? active[0];
    const accentColour = person ? accent(person.job.batch.order) : muted;
    const lit = (choose && guess === i) || (!hidden && (edit ? station === s.id : scene.focus?.includes(s.id)));
    const queueName = queue.map((x) => item(a, x.job, zh)).join(', ');
    const aria =
      conditions(a, s, zh) +
      (hidden
        ? ''
        : (zh ? '，处理 ' : ' processing ') +
          (active.map((x) => item(a, x.job, zh)).join(', ') || '—') +
          (zh ? '，等候 ' : ' waiting ') +
          (queueName || '—'));
    const icon = ((!hidden && a.ask === 'bottleneck') || choose) && guess === i;
    const tone = restrict ? hot : lit ? blue : ink;
    const label = shorten(s.name, Math.max(4, (slot - 15) / 15));
    const time = s.rate === undefined ? s.service + ' ' + s.unit : s.rate + ' Mb/s';
    const free = !person;
    const count = active.length;
    const isMulti = s.capacity > 1;
    const center = hidden
      ? choose
        ? '?'
        : String(i + 1)
      : person
        ? isMulti
          ? count + '/' + s.capacity
          : tag(a, person.job)
        : atEnd
          ? '✓'
          : isMulti
            ? '0/' + s.capacity
            : '·';
    const under = hidden
      ? isMulti
        ? (zh ? '并行 ' : 'parallel ') + s.capacity
        : ''
      : isMulti && person
        ? active
            .slice(0, 3)
            .map((x) => tag(a, x.job))
            .join(' · ') + (count > 3 ? '…' : '')
        : person?.state === 'hold'
          ? zh
            ? '等节拍'
            : 'clock'
          : person
            ? a.network && s.rate !== undefined
              ? zh
                ? '发送'
                : 'sending'
              : zh
                ? '处理'
                : 'busy'
            : restrict
              ? a.cycle
                ? zh
                  ? '最长'
                  : 'longest'
                : a.uniform
                  ? zh
                    ? '瓶颈'
                    : 'limit'
                  : zh
                    ? '负载最大'
                    : 'most work'
              : !atEnd
                ? zh
                  ? '空闲'
                  : 'idle'
                : '';
    const waiting = queue.length === 1 ? tag(a, queue[0]!.job) : String(queue.length);
    const top = width < 500 ? -46 : -51;
    return _jsxs(
      'g',
      {
        'data-chalk-id': s.id,
        'aria-label': aria,
        ...activate(() => {
          if (choose && predict) predict(i);
          else setStation(s.id);
        }),
        transform: 'translate(' + loc.x + ' ' + loc.y + ')',
        children: [
          _jsx('rect', { x: -slot * 0.39, y: top - 14, width: slot * 0.78, height: r - top + 41, fill: 'transparent' }),
          _jsx('text', {
            y: top,
            textAnchor: 'middle',
            style: { fontWeight: 620, fontSize: width < 500 ? 14 : 16, fill: tone },
            children: label,
          }),
          _jsx('text', {
            y: top + 17,
            textAnchor: 'middle',
            style: { fontSize: width < 500 ? 12 : 13, fill: muted },
            children: shorten(
              time + (isMulti && !hidden ? ' · ' + s.capacity + (zh ? ' 台' : ' lanes') : ''),
              (slot - 6) / 12,
            ),
          }),
          (lit || icon || restrict || (!hidden && firstArrival?.station === s.id)) &&
            _jsx('circle', {
              r: r + 5,
              fill: 'none',
              stroke: icon ? blue : restrict ? hot : lit ? blue : hot,
              strokeDasharray: restrict ? '' : icon ? '6 3' : '2 4',
              strokeWidth: '1.7',
            }),
          _jsx(Meter, { radius: r, amount: hidden ? 0 : (person?.fraction ?? 0), tone: accentColour, free: free }),
          _jsx('text', {
            dy: '.34em',
            textAnchor: 'middle',
            style: {
              fill: restrict ? hot : atEnd ? good : free ? muted : accentColour,
              fontSize: center.length >= 4 ? 12 : center.length >= 3 ? 13 : r < 20 ? 15 : 17,
              fontWeight: 630,
            },
            children: center,
          }),
          under &&
            _jsx('text', {
              y: r + 18,
              textAnchor: 'middle',
              style: { fontSize: 12, fill: restrict ? hot : person ? accentColour : muted },
              children: under,
            }),
          !!queue.length &&
            _jsxs(_Fragment, {
              children: [
                _jsx('rect', {
                  x: -Math.min(slot * 0.45, 41),
                  width: Math.min(slot * 0.9, 82),
                  y: r + 23,
                  height: '18',
                  rx: '5',
                  fill: hot,
                  opacity: '.105',
                }),
                _jsx('text', {
                  y: r + 36,
                  textAnchor: 'middle',
                  style: { fill: hot, fontSize: 12, fontWeight: 560 },
                  children:
                    queue.length === 1
                      ? (zh ? '排队 #' : 'wait #') + waiting
                      : zh
                        ? '排队 ' + waiting + (a.network ? ' 包' : ' 件')
                        : waiting + ' waiting',
                }),
              ],
            }),
          icon && _jsx('path', { d: 'M' + (r + 7) + ' -7 l9 -5 v10Z', fill: blue }),
        ],
      },
      s.id,
    );
  }
  function wire({ path: p, vertices: points }: { path: Path; vertices: Point[] }) {
    const moving = hidden ? [] : f.moving.filter((x) => edgeKey(x.visit!.station, x.visit!.next ?? '') === p.key);
    const key = p.link?.id ?? p.from;
    const source = a.indexed.get(p.from)!,
      to = p.to ? a.indexed.get(p.to)!.name : zh ? '终点' : 'finish';
    const active = chosenBatch && p.batches.includes(chosenBatch);
    const shade = active
      ? accent(a.batches.findIndex((g) => g.id === chosenBatch))
      : p.batches.length === 1
        ? accent(a.batches.findIndex((g) => g.id === p.batches[0]))
        : muted;
    const travel = source.distance !== undefined && hidden ? '' : p.lag ? a.timer.withUnit(p.lag) : '';
    const mid = along(points, 0.5),
      labelY = mid.y - (points.length > 4 ? 6 : r + 2);
    const label = source.name + ' → ' + to + (travel ? ' · ' + travel : '');
    const end = points.at(-1)!;
    return _jsxs(
      'g',
      {
        'data-chalk-id': p.link?.id,
        'aria-label': label,
        ...(p.link ? activate(() => pick?.(key)) : {}),
        children: [
          _jsx('polyline', {
            points: points.map((point) => point.x + ',' + point.y).join(' '),
            fill: 'none',
            stroke: shade,
            strokeWidth: active ? 2.6 : 1.7,
            opacity: chosenBatch && !active ? 0.34 : 0.8,
            strokeLinecap: 'round',
            strokeLinejoin: 'round',
            markerEnd: 'url(#' + marker + ')',
          }),
          _jsx('polyline', {
            points: points.map((point) => point.x + ',' + point.y).join(' '),
            fill: 'none',
            stroke: 'transparent',
            strokeWidth: '13',
          }),
          !p.to && _jsx('path', { d: 'M' + (end.x + 3) + ' ' + (end.y - 8) + 'v16', stroke: muted, strokeWidth: '2' }),
          travel &&
            _jsx('text', {
              x: mid.x,
              y: labelY,
              textAnchor: 'middle',
              style: { fontSize: 12, fill: muted, stroke: paper, strokeWidth: 4, paintOrder: 'stroke' },
              children: travel,
            }),
          moving.map((x, i) => {
            const pos = along(points, 0.2 + 0.6 * x.fraction),
              text = tag(a, x.job);
            const prominent = x.job.index === selected || i === 0;
            const nearby = moving.filter((o) => Math.abs(o.fraction - x.fraction) < 0.35);
            if (nearby.length > 1 && x !== nearby.find((y) => y.job.index === selected) && x !== nearby[0]) return null;
            const w = prominent ? Math.max(17, text.length * 8 + 5) : 9;
            return _jsxs(
              'g',
              {
                transform: 'translate(' + pos.x + ' ' + pos.y + ')',
                children: [
                  _jsx('rect', {
                    x: -w / 2,
                    width: w,
                    y: prominent ? -9 : -5,
                    height: prominent ? 18 : 10,
                    rx: 3.5,
                    stroke: paper,
                    strokeWidth: 2,
                    fill: accent(x.job.batch.order),
                  }),
                  prominent &&
                    _jsx('text', {
                      dy: '.34em',
                      textAnchor: 'middle',
                      style: { fill: paper, fontSize: 12, fontWeight: 650 },
                      children: text,
                    }),
                ],
              },
              x.job.index,
            );
          }),
        ],
      },
      p.key,
    );
  }
  return _jsxs(_Fragment, {
    children: [
      _jsx('div', {
        className: 'fl-wrap',
        tabIndex: w > width ? 0 : undefined,
        children: _jsxs('svg', {
          width: w,
          height: h,
          viewBox: '0 0 ' + w + ' ' + h,
          role: 'group',
          'aria-label': zh ? '处理站和传递方向' : 'Stations and transfer directions',
          children: [
            _jsx('defs', {
              children: _jsx('marker', {
                id: marker,
                markerWidth: '6',
                markerHeight: '6',
                refX: '5.5',
                refY: '3',
                orient: 'auto',
                children: _jsx('path', { d: 'M0 0 L6 3 L0 6 L1.5 3Z', fill: muted }),
              }),
            }),
            paths.map(wire),
            a.stations.map(stationNode),
          ],
        }),
      }),
      choose &&
        predict &&
        _jsxs('div', {
          className: 'fl-note',
          children: [
            zh ? '点一站作预测，或选' : 'Choose a station or ',
            _jsx('button', {
              type: 'button',
              'aria-pressed': guess === a.stations.length,
              onClick: () => predict(a.stations.length),
              children: zh ? '有并列' : 'A tie',
            }),
          ],
        }),
    ],
  });
}
