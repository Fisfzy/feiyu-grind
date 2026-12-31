import { GUESS_POINTS, guessFits, inviteOf } from '../core/model/lecture/guess';
import { scaleOf } from '../core/model/lecture/physics/prediction';
import { modelOf, settings } from '../core/model/lecture/physics/registry';
import type { Action } from '../core/model/lecture/types';

export interface SketchPoint { readonly x: number; readonly y: number }

/** Resample freehand sketch points into the 41 evenly spaced heights used by plot guesses. */
export function sampleSketch41(points: readonly SketchPoint[], xMin: number, xMax: number): number[] {
  if (points.length === 0) return Array.from({ length: GUESS_POINTS }, () => 0);
  const sorted = [...points].sort((a, b) => a.x - b.x);
  const out: number[] = [];
  for (let i = 0; i < GUESS_POINTS; i += 1) {
    const x = xMin + ((xMax - xMin) * i) / (GUESS_POINTS - 1);
    const first = sorted[0]!;
    const last = sorted.at(-1)!;
    if (x <= first.x) { out.push(first.y); continue; }
    if (x >= last.x) { out.push(last.y); continue; }
    let hi = 1;
    while (hi < sorted.length - 1 && sorted[hi]!.x < x) hi += 1;
    const a = sorted[hi - 1]!, b = sorted[hi]!;
    const span = b.x - a.x;
    const t = span === 0 ? 0 : (x - a.x) / span;
    out.push(a.y + (b.y - a.y) * t);
  }
  return out;
}

export function defaultGuessFor(action: Action | undefined, sketch: readonly SketchPoint[] = []): number[] | null {
  if (!action || inviteOf(action) === undefined) return null;
  if (action.type === 'plot') {
    return sampleSketch41(sketch.length ? sketch : [{ x: action.xMin, y: 0 }, { x: action.xMax, y: 0 }], action.xMin, action.xMax);
  }
  if (action.type === 'bars') return action.items.map(() => 0);
  if (action.type === 'molecule') return [90, 90];
  if (action.type === 'circuit') return action.ohms.map(() => 2);
  if (action.type === 'ray') return [30];
  if (action.type === 'schematic') return [0];
  if (action.type === 'physics') {
    const spec = modelOf(action.model);
    const scale = spec ? scaleOf(action.model, settings(spec, action)) : undefined;
    return [scale ? (scale.min + scale.max) / 2 : 0];
  }
  return null;
}

export function guessIsValid(action: Action | undefined, guess: readonly number[] | null): boolean {
  return guess !== null && guessFits(action, guess);
}
