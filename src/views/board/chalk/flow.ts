import { changeScene, type Patch } from '@/core/model/lecture/chalk/flow-change';
import { symptom } from '@/core/model/lecture/chalk/flow-input';
import { batchName, item, namedRoute, released, shipment, tag } from '@/core/model/lecture/chalk/flow-report';
import { type Schedule, schedule, snapshot } from '@/core/model/lecture/chalk/flow-sim';
import type { ChalkViewProps } from '@/core/model/lecture/chalk/types';
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from '@/views/board/native';
import { useState } from '@/views/board/native';

import { Editor, editStyle } from './flow-edit';
import { FlowMap } from './flow-map';
import { accent, type Props, skin, useWidth } from './flow-shared';
import { Timeline } from './flow-time';
function Details({ a, f, zh, selected, choose, edit }: Props) {
  const show = a.timer.withUnit;
  const active = a.jobs[selected]!,
    at = f.items[selected]!,
    v = at.visit;
  const label = item(a, active, zh);
  const data = v && a.indexed.get(v.station)!;
  const name = data?.name ?? '';
  const report =
    at.state === 'future'
      ? (zh ? '还没到，预计 ' : 'Arrives at ') + show(active.release)
      : at.state === 'complete'
        ? (zh ? '完成 ' : 'finished ') +
          show(active.done) +
          (zh ? ' · 累计等待 ' : ' · total wait ') +
          show(active.waiting)
        : at.state === 'moving'
          ? (zh ? '离开 ' + name + '，在途 ' : 'left ' + name + ', traveling ') + show(f.time - v!.finish)
          : at.state === 'hold'
            ? zh
              ? name + ' 已做完，等交接'
              : name + ' ready, waiting for clock'
            : at.state === 'queue'
              ? (zh ? '在 ' + name + ' 已等 ' : 'waiting at ' + name + ' for ') + show(f.time - v!.arrival)
              : data?.rate !== undefined
                ? active.batch.bits + ' bit ÷ ' + data.rate + ' Mb/s = ' + show(v!.ready - v!.start)
                : (zh ? '在 ' + name + ' 处理，开始于 ' : 'processing at ' + name + ' since ') + show(v!.start);
  return _jsxs(_Fragment, {
    children: [
      f.done.length > 0 &&
        _jsxs('div', {
          className: 'fl-deliveries',
          children: [
            _jsx('small', { children: zh ? '到达终点' : 'Finished' }),
            f.done.map((j) =>
              _jsxs(
                'button',
                {
                  type: 'button',
                  'aria-pressed': edit && j === active,
                  'data-chalk-id': j.batch.id,
                  'aria-label': item(a, j, zh) + ' · ' + show(j.done),
                  onClick: () => choose(j.index),
                  children: [
                    _jsx('b', { style: { color: accent(j.batch.order) }, children: tag(a, j) }),
                    ' · ' + show(j.done),
                  ],
                },
                j.index,
              ),
            ),
          ],
        }),
      !f.done.length &&
        edit &&
        a.jobs.length > 1 &&
        _jsxs('div', {
          className: 'fl-deliveries',
          children: [
            _jsx('small', { children: zh ? '跟着看' : 'Follow' }),
            a.jobs.map((j) =>
              _jsx(
                'button',
                {
                  type: 'button',
                  'aria-pressed': j === active,
                  'aria-label': item(a, j, zh),
                  'data-chalk-id': j.batch.id,
                  onClick: () => choose(j.index),
                  children: tag(a, j),
                },
                j.index,
              ),
            ),
          ],
        }),
      _jsxs('div', { className: 'fl-visit', children: [_jsx('b', { children: label }), ' \u00B7 ', report] }),
    ],
  });
}
function Board({ a, original }: { a: Schedule; original: ChalkViewProps }) {
  const { scene, zh, pick, hidden } = original;
  const edit = hidden ? undefined : original.edit;
  const { host, width } = useWidth(original.narrow);
  const [selectedJob, setJob] = useState<number>();
  const [selectedStation, changeStation] = useState<string>();
  const [selectedBatch, changeBatch] = useState<string>();
  const [tab, changeTab] = useState(0);
  const [warning, report] = useState('');
  const f = snapshot(a, Math.min(a.end, Math.max(0, scene.at ?? a.end)));
  const station =
    a.indexed.get(selectedStation ?? '')?.id ??
    a.stations.find((s) => scene.focus?.includes(s.id))?.id ??
    a.stations[0]!.id;
  const batch = a.batches.find((g) => g.id === selectedBatch)?.id ?? a.batches[0]!.id;
  const attention =
    f.queue && f.queue.visit!.step > 0 ? f.queue : (f.traveled ?? f.active.find((i) => i.state === 'hold') ?? f.queue);
  const selected =
    a.jobs[selectedJob ?? -1]?.index ?? attention?.job.index ?? (f.at === a.end ? a.maxWait.index : a.first.index);
  function setStation(id: string) {
    changeStation(id);
    changeTab(0);
    report('');
    pick?.(id);
    const state = f.occupied.get(id);
    const focus = state?.waiting[0] ?? state?.active[0];
    if (focus) setJob(focus.job.index);
  }
  function setBatch(id: string) {
    changeBatch(id);
    report('');
    pick?.(id);
    const first = a.jobs.find((j) => j.batch.id === id);
    if (first) setJob(first.index);
    if (tab !== 2) changeTab(1);
  }
  function choose(n: number) {
    setJob(n);
    const g = a.jobs[n]!.batch;
    changeBatch(g.id);
    pick?.(g.id);
  }
  const apply = (patch: Patch, frame: 'end' | 'now' = 'end') => {
    if (!edit) return;
    try {
      if (frame === 'now') {
        edit(patch);
        return;
      }
      const next = changeScene(scene, patch).schedule;
      report('');
      edit({ ...patch, at: next.end });
    } catch (error) {
      report(symptom(error));
    }
  };
  const p: Props = { ...original, edit, a, f, width, station, batch, selected, setStation, setBatch, choose, apply };
  const multiple = a.batches.length > 1;
  const assumptions = a.network
    ? zh
      ? '收齐才转发，传播不占用发送器。'
      : 'Store the full packet. Propagation does not occupy the transmitter.'
    : a.cycle
      ? zh
        ? '统一时钟，每级在边沿交接。'
        : 'Clocked handoff at stage boundaries.'
      : zh
        ? '各站独立，做完就交接。'
        : 'Independent stations. Handoff after processing.';
  const ties = zh ? '先到先服务，同时到按批次和编号。' : 'FIFO. Break ties by batch, then item.';
  return _jsxs('div', {
    ref: host,
    className: 'dt2-flow',
    children: [
      _jsx('style', { children: skin + (edit ? editStyle : '') }),
      _jsxs('div', {
        className: 'fl-orders',
        children: [
          a.batches.map((g) =>
            _jsxs(
              'button',
              {
                type: 'button',
                onClick: () => setBatch(g.id),
                'data-chalk-id': g.id,
                'aria-pressed': !!edit && multiple && g.id === batch,
                children: [
                  multiple &&
                    _jsxs('b', {
                      style: { color: accent(g.order) },
                      children: [String.fromCharCode(65 + g.order), ' \u00B7 ', batchName(g, zh)],
                    }),
                  _jsxs('span', { children: [shipment(g, zh), ' \u00B7 ', released(g, zh)] }),
                  multiple && _jsx('span', { className: 'fl-route', children: namedRoute(a, g) }),
                ],
              },
              g.id,
            ),
          ),
          a.stations
            .filter((s) => s.distance !== undefined)
            .map((s) =>
              _jsxs(
                'div',
                { className: 'fl-note', children: [s.name, ' \u00B7 ', s.distance, ' m \u00B7 ', s.speed, ' m/s'] },
                s.id,
              ),
            ),
        ],
      }),
      _jsx(FlowMap, { ...p }),
      !hidden &&
        _jsxs(_Fragment, {
          children: [
            _jsxs('div', {
              className: 'fl-status',
              children: [
                f.future.length > 0 &&
                  _jsxs('span', { children: [zh ? '未到' : 'Future', ' ', _jsx('b', { children: f.future.length })] }),
                _jsxs('span', { children: [zh ? '等候' : 'Waiting', ' ', _jsx('b', { children: f.waiting.length })] }),
                _jsxs('span', {
                  children: [zh ? '占用工位' : 'In station', ' ', _jsx('b', { children: f.active.length })],
                }),
                (a.network || [...a.paths.values()].some((path) => path.lag !== 0n)) &&
                  _jsxs('span', { children: [zh ? '在途' : 'Transit', ' ', _jsx('b', { children: f.moving.length })] }),
                _jsxs('span', {
                  children: [
                    zh ? '完成' : 'Done',
                    ' ',
                    _jsxs('b', { className: 'fl-done', children: [f.done.length, '/', a.jobs.length] }),
                  ],
                }),
              ],
            }),
            _jsx(Timeline, { ...p }),
            _jsx(Details, { ...p }),
          ],
        }),
      _jsxs('div', { className: 'fl-note', children: [assumptions, ' ', ties] }),
      edit && _jsx(Editor, { p: p, tab: tab, changeTab: changeTab, report: report }),
      edit && warning && _jsx('div', { role: 'status', className: 'fl-error', children: warning }),
    ],
  });
}
export function View(props: ChalkViewProps) {
  let a: Schedule;
  try {
    a = schedule(props.scene);
  } catch (err) {
    return _jsx('div', {
      role: 'status',
      children: props.hidden ? (props.zh ? '请核对条件。' : 'Check the conditions.') : symptom(err),
    });
  }
  return _jsx(Board, { a: a, original: props }, props.scene.id);
}
