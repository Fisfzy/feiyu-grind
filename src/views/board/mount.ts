import type { Figure } from '@/core/model/course/figure';
import type { Locale } from '@/core/model/lecture/types';
import type { VNode } from '@/labs/runtime';
import { createElement, mountVNode, useLayoutEffect, useState } from '@/labs/runtime';
import { ensureSvgEnvironment } from '@/labs/runtime/svg-env';
import type { Item } from '@/whiteboard/fold';
import { LecturePlayer } from '@/whiteboard/player';

import { ChalkCard } from './chalk/board';
import { jsx } from './native';
import { Language } from './text';
import { BarsCard } from './views/bars';
import { TableCard } from './views/cards';
import { DiagramCard } from './views/diagram';
import { stopDrags } from './views/drag';
import type { Turn } from './views/guess';
import { MoleculeCard } from './views/molecule';
import { PlaneCard } from './views/plane';
import { PlotCard, type PlotInteraction } from './views/plot';
import { Progress } from './views/progress';
import { RayCard } from './views/ray';
import { SceneCard } from './views/scene';
import { StillFigure } from './views/still';

type Drawing = Extract<Item, { kind: 'chalk' | 'scene' | 'diagram' | 'plane' | 'plot' | 'molecule' | 'ray' | 'bars' | 'table' }>;
interface BoardProps extends PlotInteraction {
  item: Drawing;
  locale: Locale;
  player?: LecturePlayer | undefined;
  progressOf?: ((beat: number) => number) | undefined;
  activeBeat?: number;
  onAsk?: Turn['onAsk'];
  width?: number;
}

function mount(host: HTMLElement, locale: Locale, child: VNode): () => void {
  ensureSvgEnvironment();
  const root = mountVNode(host, createElement(Language.Provider, { value: locale }, child));
  return () => {
    stopDrags(host);
    root.unmount();
  };
}

function Card({
  host,
  item,
  player,
  activeBeat,
  onAsk,
  onPointMove,
  pointOverrides,
  width: initial,
}: BoardProps & { host: HTMLElement; player: LecturePlayer }): VNode {
  const [width, resize] = useState(initial || host.clientWidth || 560);
  useLayoutEffect(() => {
    const measure = (): void => {
      if (host.clientWidth) resize(host.clientWidth);
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(host);
    return () => observer.disconnect();
  }, [host]);
  const view = player.getView();
  const active = activeBeat ?? view.active;
  const turn: Turn = {
    waiting: player.heldAt(item.beat),
    live: view.phase === 'guessing' && active === item.beat,
    guess: player.guessAt(item.beat),
    now: active === item.beat && view.phase !== 'done',
    decide: (guess) => player.decide(guess),
    onAsk: view.phase === 'interrupted' ? undefined : onAsk,
  };
  switch (item.kind) {
    case 'chalk':
      return jsx(ChalkCard, { item, player, width, turn, frozen: view.phase === 'interrupted' });
    case 'diagram':
      return jsx(DiagramCard, { item, player, width, active });
    case 'plane':
      return jsx(PlaneCard, { item, player, width });
    case 'plot':
      return jsx(PlotCard, { item, player, width, turn, pointOverrides, onPointMove });
    case 'molecule':
      return jsx(MoleculeCard, { item, player, width, turn });
    case 'ray':
      return jsx(RayCard, { item, player, width, turn });
    case 'bars':
      return jsx(BarsCard, { item, player, turn });
    case 'table':
      return jsx(TableCard, { item, player });
    case 'scene':
      return jsx(SceneCard, { item, player, width, free: view.phase !== 'playing' });
  }
}

/** A standalone board owns its offline player. A live lesson shares the view's player. */
export function mountBoardCard(host: HTMLElement, props: BoardProps): () => void {
  const player = props.player ?? new LecturePlayer({ offline: true });
  const card = jsx(Card, { ...props, player, host });
  const unmount = mount(host, props.locale, createElement(Progress.Provider, { value: props.progressOf }, card));
  return () => {
    unmount();
    if (!props.player) player.dispose();
  };
}

export function mountStillFigure(
  host: HTMLElement,
  props: { figure: Figure; answered: boolean; locale: Locale },
): () => void {
  return mount(host, props.locale, jsx(StillFigure, { figure: props.figure, answered: props.answered }));
}

export function mountChalkBoard(
  host: HTMLElement,
  props:
    | (BoardProps & { item: Extract<Item, { kind: 'chalk' }> })
    | { figure: Extract<Figure, { type: 'chalk' }>; answered: boolean; locale: Locale },
): () => void {
  return 'figure' in props ? mountStillFigure(host, props) : mountBoardCard(host, props);
}
