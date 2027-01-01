import type { Entry, Lane, Operation } from '@/core/model/lecture/chalk/linear-core';
import { frame, insert, itemLabel, limit, swap, validValue } from '@/core/model/lecture/chalk/linear-core';
import type { ChalkViewProps } from '@/core/model/lecture/chalk/types';
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from '@/views/board/native';
import { useState } from '@/views/board/native';
const style = `
.dsh-grind-root .gl-railview{max-width:642px;margin:auto;color:var(--chalk-ink);font-size:14px;line-height:1.4;font-variant-numeric:tabular-nums;overflow-wrap:anywhere}
.dsh-grind-root .gl-railview *{box-sizing:border-box}
.dsh-grind-root .gl-railview .gl-verb{text-align:center;letter-spacing:.02em;font-weight:550;margin:0 auto 3px}
.dsh-grind-root .gl-railview .gl-row{padding-block:8px}
.dsh-grind-root .gl-railview .gl-head{display:flex;align-items:baseline;gap:6px;flex-wrap:wrap;padding-bottom:6px}
.dsh-grind-root .gl-railview .gl-head strong{font-size:15px;font-weight:600}
.dsh-grind-root .gl-railview .gl-dim,.dsh-grind-root .gl-railview .gl-head small,.dsh-grind-root .gl-railview summary{font-size:12px;color:var(--chalk-sub)}
.dsh-grind-root .gl-railview .gl-head .gl-dim{margin-inline-start:auto}
.dsh-grind-root .gl-railview .gl-path{display:grid;align-items:center;grid-template-columns:minmax(0,16%) minmax(0,1fr) minmax(0,16%);gap:4px}
.dsh-grind-root .gl-railview .gl-lane{display:flex;align-items:stretch;justify-content:space-around;gap:5px;min-height:65px;padding:6px 4px;
 border-block:2px solid color-mix(in srgb,var(--chalk-ink) 65%,transparent)}
.dsh-grind-root .gl-railview .gl-lane.gl-stack{border-left:3px solid color-mix(in srgb,var(--chalk-ink) 65%,transparent);border-radius:9px 0 0 9px;justify-content:flex-end}
.dsh-grind-root .gl-railview .gl-lane.gl-queue{justify-content:flex-start}
.dsh-grind-root .gl-railview .gl-slot{display:flex;flex:1 1 0;flex-direction:column;justify-content:center;align-items:center;min-width:0;
 max-width:96px;padding:4px 3px 5px;border:1px solid var(--chalk-line);border-bottom-width:3px;border-radius:7px;
 background:color-mix(in srgb,var(--chalk-ink) 3%,transparent);font:inherit;font-weight:580;line-height:1.3;
 color:var(--chalk-ink);text-align:center;white-space:normal}
.dsh-grind-root .gl-railview .gl-slot span{max-width:100%;overflow-wrap:anywhere;word-break:normal}
.dsh-grind-root .gl-railview .gl-slot small{font-size:12px;color:var(--chalk-sub);font-weight:450}
.dsh-grind-root .gl-railview .gl-slot[data-cue]{border-color:currentColor;background:color-mix(in srgb,currentColor 8%,transparent)}
.dsh-grind-root .gl-railview [data-cue=in]{color:var(--chalk-blue)}
.dsh-grind-root .gl-railview [data-cue=out]{color:var(--chalk-hot)}
.dsh-grind-root .gl-railview .gl-slot[data-cue=peek]{color:var(--chalk-green);border-style:dashed}
.dsh-grind-root .gl-railview .gl-slot[data-cue] small{color:inherit}
.dsh-grind-root .gl-railview button.gl-slot{cursor:pointer;touch-action:manipulation}
.dsh-grind-root .gl-railview .gl-slot[aria-pressed=true]{outline:2px solid var(--chalk-blue);outline-offset:2px}
.dsh-grind-root .gl-railview .gl-end{font-size:12px;color:var(--chalk-sub);text-align:center;min-width:0}
.dsh-grind-root .gl-railview .gl-end b{font-size:13px;color:var(--chalk-ink);font-weight:550}
.dsh-grind-root .gl-railview .gl-flow{color:var(--chalk-blue);margin:auto;display:block;max-width:100%}
.dsh-grind-root .gl-railview .gl-pocket{display:flex;align-items:center;gap:3px;justify-content:center;min-width:0;flex-direction:column}
.dsh-grind-root .gl-railview .gl-pocket .gl-slot{width:100%;min-width:0}
.dsh-grind-root .gl-railview .gl-pocket svg{color:var(--chalk-hot)}
.dsh-grind-root .gl-railview .gl-hollow{font-size:13px;color:var(--chalk-sub);text-align:center;align-self:center;margin:auto;min-width:0}
.dsh-grind-root .gl-railview .gl-more{flex:none;display:grid;align-content:center;text-align:center;line-height:1.2;min-width:0;font-size:12px;color:var(--chalk-sub)}
.dsh-grind-root .gl-railview summary{cursor:pointer;padding:6px 0}
.dsh-grind-root .gl-railview .gl-edit{display:flex;flex-wrap:wrap;align-items:center;gap:5px;margin-top:9px}
.dsh-grind-root .gl-railview .gl-edit input,.dsh-grind-root .gl-railview .gl-edit button{font:inherit;color:var(--chalk-ink);min-width:0;max-width:100%;
 border:1px solid var(--chalk-line);background:var(--chalk-paper);border-radius:8px;min-height:39px;padding:6px 10px}
.dsh-grind-root .gl-railview .gl-edit input{font-size:16px;flex:1 1 90px;width:88px}
.dsh-grind-root .gl-railview .gl-edit button{font-size:13px;cursor:pointer;touch-action:manipulation}
.dsh-grind-root .gl-railview .gl-edit button:disabled{opacity:.5;cursor:default}
.dsh-grind-root .gl-railview .gl-edit button:first-of-type{color:var(--chalk-blue)}
.dsh-grind-root .gl-railview .gl-picks{display:flex;gap:6px;flex-wrap:wrap;align-items:stretch;padding:5px}
.dsh-grind-root .gl-railview .gl-picks .gl-slot{flex:0 0 60px}
.dsh-grind-root .gl-railview .gl-note{font-size:12px;color:var(--chalk-sub);margin-top:6px}
.dsh-grind-root .gl-railview .gl-end[data-cue=peek]{color:var(--chalk-green)}
.dsh-grind-root .gl-railview .gl-end[data-cue=peek] b{color:inherit}
@media(prefers-reduced-motion:no-preference){
 .dsh-grind-root .gl-railview .gl-slot[data-cue=in]{animation:gl-arrive .22s ease-out}
 .dsh-grind-root .gl-railview .gl-pocket{animation:gl-arrive .22s ease-out}
 .dsh-grind-root .gl-railview .gl-pocket[data-left=true]{--gl-dx:12px}
 @keyframes gl-arrive{from{transform:translateX(var(--gl-dx,10px));opacity:.65}to{transform:none;opacity:1}}
}
`;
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
      _jsx('style', { children: style }),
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
