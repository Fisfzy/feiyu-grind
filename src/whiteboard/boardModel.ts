import { rewired } from '../core/model/circuit/lesson';
import type { Schematic } from '../core/model/circuit/plan';
import { findSnippet, parseInk, unitsOf } from '../core/model/lecture/ink';
import type { LiveAction } from '../core/model/lecture/live';
import { adjusted } from '../core/model/lecture/live';
import { tuned } from '../core/model/lecture/physics/registry';
import type { PlaneState } from '../core/model/lecture/plane';
import { startOf, step } from '../core/model/lecture/plane';
import type { Places, ScenePart } from '../core/model/lecture/scene';
import { grown } from '../core/model/lecture/scene';
import { placesOf } from '../core/model/lecture/scene';
import { opened } from '../core/model/lecture/solid';
import type { PhysicsAction, TableStyle } from '../core/model/lecture/types';
import type { Item } from './fold';

export interface TableState {
  readonly rows: string[][];
  readonly style: TableStyle;
  readonly lit: { readonly row?: number; readonly col?: number } | undefined;
}

export function tableState(item: Extract<Item, { kind: 'table' }>): TableState {
  const rows = item.action.rows.map((row) => [...row]);
  const header = (item.action.style ?? 'table') === 'table' ? 1 : 0;
  let lit: { row?: number; col?: number } | undefined;
  for (const { action } of item.changes) {
    if (action.type === 'fill') {
      const rowIndex = action.row - 1 + header;
      const row = rows[rowIndex];
      if (row) {
        const colStart = (action.col ?? 1) - 1;
        action.values.forEach((value, index) => {
          if (colStart + index < row.length || colStart + index >= 0) row[colStart + index] = value;
        });
      }
    } else lit = { ...(action.row !== undefined ? { row: action.row + header - 1 } : {}), ...(action.col !== undefined ? { col: action.col - 1 } : {}) };
  }
  return { rows, style: item.action.style ?? 'table', lit };
}

export function diagramValues(item: Extract<Item, { kind: 'diagram' }>): Map<string, string> {
  const values = new Map<string, string>();
  for (const node of item.action.nodes) if (node.value !== undefined) values.set(node.id, node.value);
  for (const { action } of item.sets) values.set(action.node, action.value);
  return values;
}

export function planeStateAt(item: Extract<Item, { kind: 'plane' }>, progress: (beat: number) => number = () => 1): PlaneState {
  let state = startOf(item.action);
  for (const { action, beat } of item.moves) state = step(state, action, progress(beat));
  return state;
}

export function liveActionOf(item: Extract<Item, { kind: 'molecule' | 'circuit' | 'ray' }>): LiveAction {
  let current: LiveAction = item.action;
  for (const { action } of item.moves) current = adjusted(current, action);
  return current;
}

export function schematicOf(item: Extract<Item, { kind: 'schematic' }>): Schematic {
  let current: Schematic = item.action;
  for (const { action } of item.moves) current = rewired(current, action);
  return current;
}

export function physicsActionOf(item: Extract<Item, { kind: 'physics' }>): PhysicsAction {
  let current = item.action;
  for (const { action } of item.moves) current = tuned(current, action);
  return current;
}

export interface SceneState {
  readonly parts: ScenePart[];
  readonly places: Places;
}

export function sceneStateOf(item: Extract<Item, { kind: 'scene' }>): SceneState {
  let parts: ScenePart[] = [...item.action.parts];
  for (const { action } of item.grows) parts = grown(parts, action);
  const expanded = parts.flatMap((part) => part.is === 'solid' ? opened(part) : [part]);
  return { parts: expanded, places: placesOf(expanded) };
}

export function markRangeFor(actionText: string, snippet: string): { from: number; to: number } | null {
  return findSnippet(unitsOf(parseInk(actionText)), snippet);
}
