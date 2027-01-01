import type { Entry, Lane, Operation } from '@/core/model/lecture/chalk/linear-core';
import { frame, insert, itemLabel, limit, swap, validValue } from '@/core/model/lecture/chalk/linear-core';
import type { ChalkViewProps } from '@/core/model/lecture/chalk/types';
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from '@/views/board/native';
import { useState } from '@/views/board/native';
function Arrow({ right = false }: { right?: boolean }) {
  return _jsx('svg', {
    className: 'gl-flow',
    width: '33',
    height: '13',
    viewBox: '0 0 33 13',
    'aria-hidden': 'true',
    children: _jsx('path', {
      transform: right ? 'translate(33 0) scale(-1 1)' : undefined,
      d: 'M30 6.5H3m5-5-5 5 5 5',
      fill: 'none',
      stroke: 'currentColor',
      strokeWidth: 1.8,
      strokeLinecap: 'round',
      strokeLinejoin: 'round',
    }),
  });
}
function activity(kind: string | undefined, zh: boolean) {
  if (kind === 'put') return zh ? '放入' : 'Add';
  if (kind === 'take') return zh ? '取出' : 'Remove';
  if (kind === 'peek') return zh ? '只看，不取' : 'Look without removing';
  return zh ? '按放入顺序编号' : 'Numbered in arrival order';
}
type Tone = 'in' | 'out' | 'peek';
export function View(p: ChalkViewProps) {
  const { scene, zh, hidden, narrow } = p;
  const [draft, setDraft] = useState('');
  const [first, choose] = useState('');
  const f = frame(scene, hidden);
  const editable = !hidden && p.edit;
  const op = f.event?.kind;
  const selection = editable ? f.order.find((i) => i.id === first) : undefined;
  const full = scene.parts.length > limit;
  const max = narrow ? 3 : 6;
  const add = (o: Operation) => {
    if (!editable || full) return;
    const { drop, add, at, focus } = insert(scene, [o]);
    editable({ add, drop, at, focus });
    choose('');
    if (o.kind === 'put') setDraft('');
  };
  const put = () => {
    if (validValue(draft.trim())) add({ kind: 'put', value: draft.trim() });
  };
  const hit = (e: Entry) => {
    if (hidden) {
      if (f.lanes.length === 1) p.predict?.(e.no);
      return;
    }
    if (!editable) return;
    if (selection && selection.id !== e.id) {
      const patch = swap(scene, selection.id, e.id);
      if (patch) editable({ drop: patch.drop, add: patch.add, at: patch.at, focus: patch.focus });
      choose('');
    } else {
      choose(selection ? '' : e.id);
      p.pick?.(e.id);
    }
  };
  function token(e: Entry, place: string, tone?: Tone) {
    const action = !!editable || (hidden && !!p.predict && f.lanes.length === 1);
    const selected = hidden
      ? f.lanes.length === 1 && p.guess === e.no
      : selection?.id === e.id || !!scene.focus?.includes(e.id);
    const props = {
      className: 'gl-slot',
      'data-chalk-id': e.id,
      'aria-label': place + ' · ' + itemLabel(e),
      'data-cue': tone,
    };
    const text = _jsxs(_Fragment, {
      children: [_jsxs('small', { children: ['#', e.no] }), _jsx('span', { children: e.text })],
    });
    return action
      ? _jsx(
          'button',
          { ...props, type: 'button', 'aria-pressed': selected, onClick: () => hit(e), children: text },
          e.id,
        )
      : _jsx('span', { ...props, 'data-cue': tone ?? (selected ? 'in' : undefined), children: text }, e.id);
  }
  function lane(l: Lane) {
    const stack = l.kind === 'stack';
    const title = stack ? (zh ? '栈' : 'Stack') : zh ? '队列' : 'Queue';
    const result = l.result;
    const out = op === 'take' && result;
    const peek = op === 'peek' && result;
    const left = stack ? (zh ? '栈底' : 'Base') : zh ? '队首' : 'Front';
    const right = stack ? (zh ? '栈顶' : 'Top') : zh ? '队尾' : 'Rear';
    const exit = zh ? '取出' : 'Out';
    const pocket =
      out &&
      _jsxs(
        'div',
        {
          className: 'gl-pocket',
          'data-left': !stack,
          style: { '--gl-dx': stack ? '-12px' : '12px' },
          children: [_jsx(Arrow, { right: stack }), token(out, title + ' · ' + exit, 'out')],
        },
        f.event!.id,
      );
    const show = (e: Entry) =>
      token(e, title, peek && peek.id === e.id ? 'peek' : op === 'put' && e.id === f.event?.id ? 'in' : undefined);
    const items = l.items;
    const fold = items.length > max;
    const recent = stack ? Math.max(1, max - 3) : 1;
    const older = Math.max(1, max - 1 - recent);
    const list = items.map(itemLabel).join(' → ');
    const past = l.removed.map(itemLabel).join(' → ');
    const count = zh ? '剩 ' + items.length + ' 项' : items.length + ' left';
    return _jsxs(
      'section',
      {
        className: 'gl-row',
        'aria-label': title,
        children: [
          _jsxs('div', {
            className: 'gl-head',
            'data-chalk-id': scene.parts[0]!.id,
            'aria-label': title + ' · ' + count,
            children: [
              _jsx('strong', { children: title }),
              zh && _jsx('small', { children: stack ? 'Stack' : 'Queue' }),
              _jsx('span', { className: 'gl-dim', children: count }),
            ],
          }),
          _jsxs('div', {
            className: 'gl-path',
            children: [
              !stack && pocket
                ? pocket
                : _jsxs('div', {
                    className: 'gl-end',
                    'data-cue': !stack && peek ? 'peek' : undefined,
                    children: [
                      _jsx('b', { children: left }),
                      !stack && peek && _jsx('div', { children: zh ? '查看' : 'Peek' }),
                    ],
                  }),
              _jsx('div', {
                className: 'gl-lane ' + (stack ? 'gl-stack' : 'gl-queue'),
                children: !items.length
                  ? _jsx('span', { className: 'gl-hollow', children: zh ? '空' : 'Empty' })
                  : fold
                    ? _jsxs(_Fragment, {
                        children: [
                          items.slice(0, older).map(show),
                          _jsxs('span', {
                            className: 'gl-more',
                            children: ['\u22EF', _jsx('br', {}), '+', items.length - recent - older],
                          }),
                          items.slice(-recent).map(show),
                        ],
                      })
                    : items.map(show),
              }),
              stack && pocket
                ? pocket
                : _jsxs('div', {
                    className: 'gl-end',
                    'data-cue': stack && peek ? 'peek' : undefined,
                    children: [
                      _jsx('b', { children: right }),
                      op === 'put'
                        ? _jsx(Arrow, {})
                        : stack && peek
                          ? _jsx('div', { children: zh ? '查看' : 'Peek' })
                          : null,
                    ],
                  }),
            ],
          }),
          (fold || l.removed.length > 1) &&
            _jsxs('details', {
              children: [
                _jsx('summary', { children: zh ? '核对完整顺序' : 'Check the full order' }),
                _jsxs('div', { children: [left, ' \u2192 ', right, '\u3000', list || (zh ? '空' : 'Empty')] }),
                past && _jsxs('div', { children: [exit, '\u3000', past] }),
              ],
            }),
        ],
      },
      l.kind,
    );
  }
  const invalid = !!draft.trim() && !validValue(draft.trim());
  return _jsxs('div', {
    className: 'gl-railview',
    children: [
      _jsx('div', {
        className: 'gl-verb',
        'data-chalk-id': f.event?.id,
        'aria-label': activity(op, zh),
        children: activity(op, zh),
      }),
      f.lanes.map(lane),
      editable &&
        _jsxs(_Fragment, {
          children: [
            _jsxs('div', {
              className: 'gl-edit',
              children: [
                _jsx('input', {
                  type: 'text',
                  'aria-label': zh ? '元素名或数字' : 'Item name or number',
                  placeholder: zh ? '名字或数字' : 'New item',
                  value: draft,
                  'aria-invalid': invalid,
                  disabled: full,
                  onChange: (e) => setDraft(e.currentTarget.value),
                  onKeyDown: (e) => {
                    e.stopPropagation();
                    if (e.key === 'Enter' && !e.isComposing) {
                      e.preventDefault();
                      put();
                    }
                  },
                }),
                _jsx('button', {
                  type: 'button',
                  disabled: full || !validValue(draft.trim()),
                  onClick: put,
                  children: zh ? '放入' : 'Add',
                }),
                _jsx('button', {
                  type: 'button',
                  disabled: full,
                  onClick: () => add({ kind: 'take' }),
                  children: zh ? '取出' : 'Take',
                }),
                _jsx('button', {
                  type: 'button',
                  disabled: full,
                  onClick: () => add({ kind: 'peek' }),
                  children: zh ? '只看' : 'Peek',
                }),
              ],
            }),
            (invalid || full) &&
              _jsx('div', {
                className: 'gl-note',
                role: 'status',
                children: full
                  ? zh
                    ? '已到 79 步，撤回后可继续。'
                    : '79 operations reached. Undo a step to continue.'
                  : zh
                    ? '请用 1 到 32 个可见字符。'
                    : 'Use 1–32 visible characters.',
              }),
            f.order.length >= 2 &&
              _jsxs('details', {
                children: [
                  _jsx('summary', {
                    children: selection
                      ? zh
                        ? '已选 ' + itemLabel(selection) + '，再选一项交换。'
                        : 'Swap ' + itemLabel(selection) + ' with another item.'
                      : zh
                        ? '交换两项的放入顺序'
                        : 'Swap two arrivals',
                  }),
                  _jsx('div', {
                    className: 'gl-picks',
                    children: f.order.map((e) => token(e, zh ? '放入顺序' : 'Arrival order')),
                  }),
                ],
              }),
          ],
        }),
    ],
  });
}
