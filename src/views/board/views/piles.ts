import { stepActions } from '@/core/model/lecture/types';
import type { Item } from '@/whiteboard/fold';
import type { PlayerView } from '@/whiteboard/player';

import { twin } from './twins';

export const FIGURES: ReadonlySet<string> = new Set<Item['kind']>([
  'diagram',
  'plot',
  'plane',
  'table',
  'bars',
  'timeline',
  'brace',
  'versus',
  'picture',
  'molecule',
  'circuit',
  'schematic',
  'ray',
  'physics',
  'chalk',
  'scene',
]);

export const SCALED: ReadonlySet<string> = new Set<Item['kind']>([
  'diagram',
  'plot',
  'plane',
  'molecule',
  'circuit',
  'ray',
  'scene',
]);

export const isMain = ({ kind }: Pick<Item, 'kind'>): boolean =>
  kind === 'scene' || kind === 'physics' || kind === 'chalk';

const TEXTS: ReadonlySet<string> = new Set(['write', 'derive', 'term', 'said']);

export const SHEETS: ReadonlySet<string> = new Set<Item['kind']>(['page', 'exam', 'clip']);

export function kindsIn(beats: PlayerView['beats'], spoken = false): ReadonlyMap<string, ReadonlySet<string>> {
  const segments = new Set(beats.map(({ segment }) => segment));
  const made = new Map(
    [...segments].flatMap(({ steps }) =>
      steps.flatMap(stepActions).flatMap((action) => ('id' in action ? [[action.id, action.type] as const] : [])),
    ),
  );
  return new Map(
    [...segments].map(({ id, steps }) => [
      id,
      new Set<string>([
        ...(spoken ? ['said'] : []),
        ...steps.flatMap(stepActions).flatMap((action) => ('target' in action ? made.get(action.target) ?? [] : action.type)),
      ]),
    ]),
  );
}

export const some = (kinds: ReadonlySet<string> | undefined, of: ReadonlySet<string>): boolean =>
  [...(kinds ?? [])].some((kind) => of.has(kind));

export function splitting(kinds: ReadonlyMap<string, ReadonlySet<string>>): ReadonlySet<string> {
  const ids = [...kinds].flatMap(([id, own]) =>
    (some(own, FIGURES) &&
      (some(own, TEXTS) ||
        (own.has('table') && (own.has('physics') || own.has('chalk') || own.has('scene'))) ||
        own.has('ask') ||
        some(own, SHEETS))) ||
    (some(own, SHEETS) && some(own, TEXTS))
      ? [id]
      : [],
  );
  return new Set(ids);
}

export interface Row {
  readonly notes: Item[];
  readonly pictures: Item[];
}

export function pile(items: readonly Item[], drawn: boolean, main: boolean, room = 0): Row[] {
  const rows: Row[] = [{ notes: [], pictures: [] }];
  const big = ({ kind }: Item): boolean => (main ? isMain({ kind }) : SHEETS.has(kind) ? !drawn : SCALED.has(kind));
  for (const [i, item] of items.entries()) {
    const beside = rows.at(-1)!.pictures.length === 1 && twin(items[i - 1], item, room);
    if (big(item) && !beside && rows.at(-1)!.pictures.some(big)) rows.push({ notes: [], pictures: [] });
    const { notes, pictures } = rows.at(-1)!;
    (big(item) || (!main && FIGURES.has(item.kind) && pictures.length <= notes.length) ? pictures : notes).push(item);
  }
  return rows;
}
