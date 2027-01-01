import { bareTex } from '@/core/model/lecture/ink';
import { dollaredIn } from '@/core/model/lecture/loose';
import type { FillAction } from '@/core/model/lecture/types';
import { spot } from '@/labs/native/shims';
import { mathRef } from '@/views/board/components';
import { Line } from '@/views/board/components';
/** 几样小的板书：一步步推导、表格和矩阵、时间线。 */
import type { ReactNode } from '@/views/board/native';
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from '@/views/board/native';
import { useText } from '@/views/board/text';
import type { Item } from '@/whiteboard/fold';
import type { LecturePlayer } from '@/whiteboard/player';

import { clamp01, useProgress } from './progress';
interface CardProps<K extends Item['kind']> {
  readonly item: Extract<
    Item,
    {
      kind: K;
    }
  >;
  readonly player: LecturePlayer;
}
/** 四个汉字或者八个字母以内的格子不折行，不然「谓语」会竖着排。 */
const briefly = (text: string): '' | undefined =>
  [...text].reduce((wide, one) => wide + (one > '\u2e7f' ? 2 : 1), 0) <= 8 ? '' : undefined;
/** 「Vmax（μmol·min⁻¹）」：单位另起一行，写小一号，和名字对齐。`P(A)` 是一个整体，不拆。 */
const HEADED =
  /^(.*?\S)(?:（([^（()）\u2e80-\u9fff]{1,18})）|\s+\(([^()\u2e80-\u9fff]{1,18})\)|(?<=[\u4e00-\u9fff])\(([^()\u2e80-\u9fff]{1,18})\))$/u;
const headed = (text: string): ReactNode => {
  const [, name, ...units] = HEADED.exec(text) ?? [];
  const unit = units.find(Boolean);
  return name && unit && !/^[\d\s,.]*$/.test(unit)
    ? _jsxs(_Fragment, {
        children: [_jsx(Line, { text: name }), _jsx('small', { children: _jsx(Line, { text: `(${unit})` }) })],
      })
    : _jsx(Line, { text: text });
};
export function TableCard({ item, player }: CardProps<'table'>): ReactNode {
  const { spots } = useText();
  const { rows, style = 'table', label } = item.action;
  const p = useProgress(player, item.beat) * rows.length;
  const last = item.changes.at(-1);
  const changing = useProgress(player, last?.beat ?? -1);
  const head = style === 'table' ? 1 : 0;
  /** 每一格现在写着什么。最后那一次改写，过了一半才换上新的，前半段留给旧的淡出。 */
  const cells = rows.map((row) => [...row]);
  const write = ({ row, col = 1, values }: FillAction): void =>
    values.forEach((value, i) => {
      const line = cells[row - 1 + head];
      if (line && col - 1 + i < line.length) line[col - 1 + i] = value;
    });
  for (const { action } of item.changes)
    if (action.type === 'fill' && (action !== last?.action || changing > 0.4)) write(action);
  const light = item.changes.findLast(({ action }) => action.type === 'light')?.action;
  const lit = (row: number, col: number): boolean =>
    light?.type === 'light' &&
    (light.row === undefined || light.row === row) &&
    (light.col === undefined || light.col === col);
  const fresh = (row: number, col: number): boolean =>
    last?.action.type === 'fill' &&
    changing < 1 &&
    last.action.row === row &&
    col >= (last.action.col ?? 1) &&
    col < (last.action.col ?? 1) + last.action.values.length;
  const around = rows.flat().join(' ') + (label ?? '');
  const cell = (text: string): ReactNode =>
    style === 'table'
      ? _jsx(Line, { text: dollaredIn(text, around) })
      : _jsx('span', { className: 'dt2-math', ref: mathRef(bareTex(text)) });
  const fade = Math.min(1, Math.abs(changing - 0.4) * 4);
  /** 矩阵里的每一格都是公式，念给导师时带上记号。 */
  const said = (text: string): string => (style === 'table' || text === '' ? text : `$${bareTex(text)}$`);
  return _jsxs('figure', {
    className: 'dt2-wb-table',
    'data-style': style,
    children: [
      _jsxs('table', {
        children: [
          head === 1 &&
            _jsx('thead', {
              children: _jsx('tr', {
                style: { opacity: clamp01(p) },
                children: cells[0]!.map((text, i) =>
                  _jsx(
                    'th',
                    {
                      scope: 'col',
                      'data-brief': briefly(text),
                      ...spot(`h${i}`, spots.head(text)),
                      children: headed(text),
                    },
                    i,
                  ),
                ),
              }),
            }),
          _jsx('tbody', {
            children: cells
              .slice(head)
              .map((row, r) =>
                _jsx(
                  'tr',
                  {
                    'data-dt2-row': r + 1,
                    ...spot(`w${r}`, spots.row(r + 1, row.map(said).join(', '))),
                    style: { opacity: clamp01(p - r - head) },
                    children: row.map((text, c) =>
                      _jsx(
                        'td',
                        {
                          'data-brief': briefly(text),
                          ...spot(`d${r}-${c}`, spots.cell(r + 1, c + 1, said(text))),
                          'data-lit': lit(r + 1, c + 1) ? '' : undefined,
                          'data-fresh': fresh(r + 1, c + 1) ? '' : undefined,
                          children: _jsx('span', {
                            style: fresh(r + 1, c + 1) ? { opacity: fade } : undefined,
                            children: cell(text),
                          }),
                        },
                        c,
                      ),
                    ),
                  },
                  r,
                ),
              ),
          }),
        ],
      }),
      label && _jsx('figcaption', { children: _jsx(Line, { text: label }) }),
    ],
  });
}
