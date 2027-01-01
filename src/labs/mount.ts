import type { Params } from '@/core/model/lecture/physics/types';
import type { Control } from '@/core/model/lecture/physics/types';

import { Hand } from './scenes/physics/drag.js';

export type DragWhere = 'start' | 'end' | 'keep' | 'release' | 'opposite';
export type DragGesture = 'hold' | 'move' | 'drop' | 'cancel' | 'pick';
export interface DragHands {
  zh: boolean;
  controls: Control[];
  p: Params;
  t: number;
  duration: number;
  tick: string;
  change: (key: string, value: number, at: DragWhere, gesture: DragGesture, second?: { key: string; value: number }) => void;
}
import type { Marker } from './native/shims';
import { Position, spot } from './native/shims';
import { getLabScene } from './registry';
import type { MountedTree } from './runtime';
import { createElement, mountVNode } from './runtime';
import { ensureSvgEnvironment } from './runtime/svg-env';

export interface LabSceneMountOptions {
  name: string;
  p: Params;
  t: number;
  zh?: boolean;
  uid?: string;
  compact?: boolean;
  trying?: boolean;
  pairHeight?: number | undefined;
  still?: boolean;
  reference?: Params | undefined;
  counterpart?: Params | undefined;
  focus?: string | undefined;
  graph?: boolean;
  paired?: boolean;
  elapsed?: number;
  rulers?: unknown;
  marker?: Marker | null;
  hands?: DragHands | null;
  label?: string;
}

export interface LabSceneHandle {
  el: SVGSVGElement | SVGGElement;
  readonly model: string;
  update(patch: Partial<Omit<LabSceneMountOptions, 'name'>>): void;
  unmount(): void;
}

let mountSeq = 1;

/** Mounts a registered lab scene as live, interactive SVG. */
export function mountLabScene(container: Element, options: LabSceneMountOptions): LabSceneHandle {
  ensureSvgEnvironment();
  const Scene = getLabScene(options.name);
  if (!Scene) throw new Error(`Unknown lab model: ${options.name}`);
  const uid = options.uid ?? `labmount${mountSeq++}`;
  let state: LabSceneMountOptions = { zh: true, compact: false, ...options };
  let current: LabSceneHandle | null = null;
  const inline = container.namespaceURI === 'http://www.w3.org/2000/svg' && container.localName !== 'foreignObject';
  const tag = inline ? 'g' : 'svg';

  const renderTree = () => {
    const zh = state.zh ?? true;
    const label = state.label ?? (zh ? '实验图' : 'Experiment diagram');
    const attrs: Record<string, unknown> = inline ? {
      'data-lab-scene': state.name,
      fill: 'var(--lab-ink)',
      strokeLinecap: 'round',
      strokeLinejoin: 'round',
      fontSize: 18,
    } : {
      viewBox: state.compact ? `0 0 400 ${state.pairHeight ?? 400}` : '0 0 640 320',
      width: state.compact ? 400 : 640,
      height: state.compact ? (state.pairHeight ?? 400) : 320,
      role: 'group',
      'data-lab-scene': state.name,
      'aria-label': label,
      class: 'dsh-grind-lab-svg dt2-lab-svg',
      fill: 'var(--lab-ink)',
      strokeLinecap: 'round',
      strokeLinejoin: 'round',
      fontSize: 18,
      ...spot('lab-view', label, 'weak'),
    };
    const sceneProps: Record<string, unknown> = {
      name: state.name,
      p: state.p,
      t: state.t,
      zh,
      uid,
      compact: state.compact,
      trying: state.trying ?? Boolean(state.hands),
      still: state.still,
      reference: state.reference,
      counterpart: state.counterpart,
      focus: state.focus,
      pairHeight: state.pairHeight,
      graph: state.graph,
      paired: state.paired,
      elapsed: state.elapsed,
      rulers: state.rulers,
    };
    return createElement(tag, attrs,
      createElement(Position.Provider, { value: state.marker ?? null },
        createElement(Hand.Provider, { value: state.hands ?? null },
          createElement(Scene, sceneProps),
        ),
      ),
    );
  };

  let disposed = false;
  const tree: MountedTree = mountVNode(container, renderTree());
  const findEl = (): SVGSVGElement | SVGGElement => {
    const found = Array.from(container.children).filter((node) => node.hasAttribute('data-lab-scene') && (node.localName === 'svg' || node.localName === 'g')).at(-1);
    if (!found) throw new Error(`Scene root missing for ${options.name}`);
    return found as SVGSVGElement | SVGGElement;
  };
  let el = findEl();
  current = {
    el,
    model: options.name,
    update(patch) {
      if (disposed) return;
      state = { ...state, ...patch };
      tree.update(renderTree());
      el = findEl();
      current!.el = el;
    },
    unmount() {
      if (disposed) return;
      disposed = true;
      tree.unmount();
    },
  };
  return current;
}
