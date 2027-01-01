import type { Figure } from '@/core/model/course/figure';
/** 题目上的图：用白板那几张图卡，不跟着讲课走。没答时不显示程序算出来的结果，答完摆全，还能自己动手。 */
import type { ReactNode } from '@/views/board/native';
import { jsx as _jsx } from '@/views/board/native';
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from '@/views/board/native';
import type { Item } from '@/whiteboard/fold';
import { LecturePlayer } from '@/whiteboard/player';

import { ChalkCard, ChalkQuestion } from '../chalk/board';
import { BarsCard } from './bars';
import { TableCard } from './cards';
import { DiagramCard } from './diagram';
import type { Turn } from './guess';
import { MoleculeCard } from './molecule';
import { PlaneCard } from './plane';
import { PlotCard } from './plot';
import { RayCard } from './ray';
import { SceneCard } from './scene';
function stillItem(action: Figure, at: string): Item {
  const base = { beat: -1, at };
  switch (action.type) {
    case 'plot':
      return { ...base, kind: action.type, action, points: [], curves: [], areas: [], planned: [] };
    case 'diagram':
      return { ...base, kind: action.type, action, sends: [], sets: [], planned: [] };
    case 'plane':
      return { ...base, kind: action.type, action, moves: [], planned: [] };
    case 'chalk':
      return { ...base, kind: action.type, action, moves: [] };
    case 'molecule':
      return { ...base, kind: action.type, action, moves: [] };
    case 'ray':
      return { ...base, kind: action.type, action, moves: [] };
    case 'table':
      return { ...base, kind: action.type, action, changes: [] };
    case 'bars':
      return { ...base, kind: action.type, action };
    case 'scene':
      return { ...base, kind: action.type, action, grows: [] };
  }
}

function useRoom() {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(560);
  useLayoutEffect(() => {
    const box = ref.current;
    if (!box) return;
    const measure = (): void => {
      if (box.clientWidth > 0) setWidth(box.clientWidth);
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const watch = new ResizeObserver(measure);
    watch.observe(box);
    return () => watch.disconnect();
  }, []);
  return [ref, width] as const;
}

export function StillFigure({ figure, answered }: { readonly figure: Figure; readonly answered: boolean }): ReactNode {
  const [box, width] = useRoom();
  const made = useRef<LecturePlayer>();
  const player = (made.current ??= new LecturePlayer({ offline: true }));
  useEffect(() => () => player.dispose(), [player]);
  // 一页上可能有好几张，SVG 里的编号各用各的
  const at = `q${useId().replace(/[^A-Za-z0-9]/g, '')}:0`;
  // 题里的波没写时刻，画的是起头那一刻。答完接着讲的也得是同一刻，不能跳到末尾
  const action =
    figure.type === 'chalk' && figure.domain === 'wave' && figure.at === undefined ? { ...figure, at: 0 } : figure;
  const item = useMemo(() => stillItem(action, at), [figure, at]);
  const turn: Turn = { waiting: !answered, live: false, guess: undefined, now: false, decide: () => {} };
  const seen: Turn = { ...turn, waiting: false };
  const draw = (): ReactNode => {
    switch (item.kind) {
      case 'chalk':
        return answered
          ? _jsx(ChalkCard, { item: item, player: player, width: width, turn: seen, frozen: false })
          : _jsx(ChalkQuestion, { action: item.action, width: width });
      case 'scene':
        return _jsx(SceneCard, { item: item, player: player, width: width, free: answered });
      case 'plot':
        return _jsx(PlotCard, { item: item, player: player, width: width, turn: seen });
      case 'diagram':
        return _jsx(DiagramCard, { item: item, player: player, width: width, active: -1 });
      case 'plane':
        return _jsx(PlaneCard, { item: item, player: player, width: width, still: !answered });
      case 'table':
        return _jsx(TableCard, { item: item, player: player });
      case 'bars':
        return _jsx(BarsCard, { item: item, player: player, turn: seen });
      case 'molecule':
        return _jsx(MoleculeCard, { item: item, player: player, width: width, turn: seen, plain: !answered });
      // 光往哪边拐就是答案，没答时只画射进来的那一半
      case 'ray':
        return _jsx(RayCard, { item: item, player: player, width: width, turn: turn });
      default:
        return null;
    }
  };
  return _jsx('div', {
    ref: box,
    className: 'dt2-still',
    'data-dt2-figure': figure.type,
    'data-answered': answered,
    children: draw(),
  });
}
