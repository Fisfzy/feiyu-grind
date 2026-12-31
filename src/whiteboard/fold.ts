import type { Beat } from '../core/model/lecture/order';
import { SIGHTS } from '../core/model/lecture/seen';
import type {
  Action, AdjustAction, AreaAction, AskAction, BarsAction, BraceAction, CircuitAction, ClipAction, CrossAction, CurveAction, DeriveAction,
  DiagramAction, ExamAction, FillAction, GrowAction, LightAction, MarkAction, MoleculeAction, PageAction, PhysicsAction, PictureAction,
  PlaneAction, PlotAction, PointAction, RayAction, Rewire, SceneAction, Schematic, Segment, SendAction, SetAction, TableAction, TermAction,
  TimelineAction, TransformAction, TuneAction, VectorAction, VersusAction, WriteAction,
} from '../core/model/lecture/types';
import { stepKey } from '../core/model/lecture/types';

export const FIGURES: ReadonlySet<string> = new Set(['diagram', 'plot', 'plane', 'table', 'bars', 'timeline', 'brace', 'versus', 'picture', 'molecule', 'circuit', 'schematic', 'ray', 'physics', 'scene']);
export const SHEETS: ReadonlySet<string> = new Set(['page', 'exam', 'clip']);
export const SCALED: ReadonlySet<string> = new Set(['diagram', 'plot', 'plane', 'molecule', 'circuit', 'ray', 'scene']);

export interface At<T> { readonly action: T; readonly beat: number }
interface Marks { readonly marks: At<MarkAction>[]; readonly planned: readonly MarkAction[] }

export type Item = Made & { readonly at: string; crossed?: number };
type Made =
  | { readonly kind: 'write'; readonly beat: number; readonly action: WriteAction; readonly marks: At<MarkAction | CrossAction>[]; readonly planned: readonly MarkAction[] }
  | { readonly kind: 'term'; readonly beat: number; readonly action: TermAction } & Marks
  | { readonly kind: 'brace'; readonly beat: number; readonly action: BraceAction } & Marks
  | { readonly kind: 'versus'; readonly beat: number; readonly action: VersusAction } & Marks
  | { readonly kind: 'page'; readonly beat: number; readonly action: PageAction; readonly marks: At<MarkAction>[] }
  | { readonly kind: 'exam'; readonly beat: number; readonly action: ExamAction; readonly marks: At<MarkAction>[] }
  | { readonly kind: 'clip'; readonly beat: number; readonly action: ClipAction; readonly marks: At<MarkAction>[] }
  | { readonly kind: 'diagram'; readonly beat: number; readonly action: DiagramAction; readonly sends: At<SendAction>[]; readonly sets: At<SetAction>[]; readonly planned: readonly SetAction[] }
  | { readonly kind: 'plot'; readonly beat: number; readonly action: PlotAction; readonly points: At<PointAction>[]; readonly curves: At<CurveAction>[]; readonly areas: At<AreaAction>[]; readonly planned: readonly (CurveAction | PointAction)[] }
  | { readonly kind: 'derive'; readonly beat: number; readonly action: DeriveAction } & Marks
  | { readonly kind: 'plane'; readonly beat: number; readonly action: PlaneAction; readonly moves: At<VectorAction | TransformAction>[]; readonly planned: readonly (VectorAction | TransformAction)[] }
  | { readonly kind: 'table'; readonly beat: number; readonly action: TableAction; readonly changes: At<LightAction | FillAction>[] }
  | { readonly kind: 'bars'; readonly beat: number; readonly action: BarsAction }
  | { readonly kind: 'timeline'; readonly beat: number; readonly action: TimelineAction }
  | { readonly kind: 'picture'; readonly beat: number; readonly action: PictureAction }
  | { readonly kind: 'molecule'; readonly beat: number; readonly action: MoleculeAction; readonly moves: At<AdjustAction>[] }
  | { readonly kind: 'schematic'; readonly beat: number; readonly action: Schematic; readonly moves: At<Rewire>[] }
  | { readonly kind: 'circuit'; readonly beat: number; readonly action: CircuitAction; readonly moves: At<AdjustAction>[] }
  | { readonly kind: 'physics'; readonly beat: number; readonly action: PhysicsAction; readonly moves: At<TuneAction>[] }
  | { readonly kind: 'ray'; readonly beat: number; readonly action: RayAction; readonly moves: At<AdjustAction>[] }
  | { readonly kind: 'scene'; readonly beat: number; readonly action: SceneAction; readonly grows: At<GrowAction>[] }
  | { readonly kind: 'said'; readonly beat: number; readonly action: { readonly type: 'said'; readonly text: string } }
  | { readonly kind: 'ask'; readonly beat: number; readonly action: AskAction; readonly segmentId: string; readonly reply: string | null | undefined };

export interface Group {
  readonly key: string;
  readonly beat: number;
  readonly instant?: string | undefined;
  readonly segmentId: string;
  readonly kind: 'lesson' | 'answer';
  readonly title: string;
  readonly heading: boolean;
  readonly correction: boolean;
  readonly items: Item[];
}

export const idOf = ({ action }: Item): string | undefined => 'id' in action ? action.id : undefined;
export const domId = (at: string): string => at.replace(':', '-');
export const isCopy = ({ beat }: Item): boolean => beat < 0;

const later = <T extends Action['type']>({ steps }: Segment, id: string, ...types: T[]): Extract<Action, { type: T }>[] =>
  steps.flatMap(({ do: next }) => next && 'target' in next && next.target === id && (types as string[]).includes(next.type) ? [next as Extract<Action, { type: T }>] : []);
const notesFor = (segment: Segment, id: string): MarkAction[] => later(segment, id, 'mark').filter(({ note }) => note !== undefined);

function copied(from: Item, at: string, segment: Segment, borrowed: readonly At<VectorAction | TransformAction>[]): Item {
  const id = idOf(from) ?? '';
  const base = { beat: -1, at };
  switch (from.kind) {
    case 'write': return { ...from, ...base, marks: [...from.marks], planned: notesFor(segment, id) };
    case 'term': return { ...from, ...base, marks: [...from.marks], planned: notesFor(segment, id) };
    case 'brace': return { ...from, ...base, marks: [...from.marks], planned: notesFor(segment, id) };
    case 'versus': return { ...from, ...base, marks: [...from.marks], planned: notesFor(segment, id) };
    case 'derive': return { ...from, ...base, marks: [...from.marks], planned: notesFor(segment, id) };
    case 'page': case 'exam': case 'clip': return { ...from, ...base, marks: [...from.marks] };
    case 'diagram': return { ...from, ...base, sends: [], sets: [...from.sets], planned: later(segment, id, 'set') };
    case 'plot': return { ...from, ...base, points: [...from.points], curves: [...from.curves], areas: [...from.areas], planned: later(segment, id, 'curve', 'point') };
    case 'plane': return { ...from, ...base, moves: [...from.moves, ...borrowed], planned: later(segment, id, 'vector', 'transform') };
    case 'table': return { ...from, ...base, changes: from.changes.filter(({ action }) => action.type === 'fill') };
    case 'schematic': return { ...from, ...base, moves: [...from.moves] };
    case 'molecule': case 'circuit': case 'ray': return { ...from, ...base, moves: [...from.moves] };
    case 'physics': return { ...from, ...base, moves: [...from.moves] };
    case 'scene': return { ...from, ...base, grows: [...from.grows] };
    default: return { ...from, ...base };
  }
}

export function foldBoard(beats: readonly Beat[], spoken = false): Group[] {
  const groups: Group[] = [];
  const titled = new Set<string>();
  const latest = new Map<string, Item>();
  const corrected = new Map<string, At<CrossAction>[]>();
  const strike = (one: Item, { action, beat }: At<CrossAction>): void => {
    if (action.snippet === undefined) one.crossed = beat;
    else if (one.kind === 'write') (one.marks).push({ action, beat });
  };
  const extra = new Map<string, At<VectorAction | TransformAction>[]>();
  const inside = ({ items }: Group, id: string): Item | undefined => items.find((item) => idOf(item) === id);
  const bring = (group: Group, segment: Segment, id: string, index: number): Item | undefined => {
    const here = inside(group, id);
    const from = here ?? latest.get(id);
    if (here || !from) return here;
    let borrowed: At<VectorAction | TransformAction>[] = [];
    if (from.kind === 'plane' && extra.has(id)) {
      const wanted = new Set(later(segment, id, 'vector').flatMap(({ from: tail, combo = [] }) => [...(tail === undefined ? [] : [tail]), ...combo.map(({ of }) => of)]));
      const known = new Set([...from.action.vectors, ...from.moves.flatMap(({ action }) => action.type === 'vector' ? [action] : []), ...later(segment, id, 'vector')].map(({ name }) => name));
      borrowed = extra.get(id)!.filter(({ action }) => action.type === 'vector' && wanted.has(action.name) && !known.has(action.name));
    }
    const copy = copied(from, stepKey(segment.id, index), segment, borrowed);
    group.items.push(copy);
    if (group.kind === 'lesson') latest.set(id, copy);
    return copy;
  };
  beats.forEach(({ segment, step, key, index }, beat) => {
    let group = groups.at(-1);
    if (group?.segmentId !== segment.id) {
      group = { key, beat, ...(segment.instant ? { instant: segment.steps.map(({ say }) => say).join(' ') } : {}), segmentId: segment.id, kind: segment.kind, title: segment.title, heading: !titled.has(segment.id), correction: segment.correction === true, items: [] };
      titled.add(segment.id);
      groups.push(group);
      const seen = segment.steps.findIndex(({ do: next }, i) => i >= index && next && SIGHTS.has('target' in next ? latest.get(next.target)?.kind ?? '' : next.type));
      const first = segment.steps[seen]?.do;
      if (first && 'target' in first) bring(group, segment, first.target, seen);
    }
    const action = step.do;
    const say = (): void => { if (spoken && !segment.instant && step.say.trim()) group.items.push({ kind: 'said', beat, at: `${key}/said`, action: { type: 'said', text: step.say } }); };
    const under = action !== undefined && ('target' in action || FIGURES.has(action.type) || SHEETS.has(action.type));
    if (!under) say();
    if (!action) return;
    const target = 'target' in action ? bring(group, segment, action.target, index) : undefined;
    const marks = (id: string) => ({ marks: [], planned: notesFor(segment, id) });
    let item: Made | undefined;
    switch (action.type) {
      case 'write': item = { kind: 'write', beat, action, ...marks(action.id) }; break;
      case 'term': item = { kind: 'term', beat, action, ...marks(action.id) }; break;
      case 'brace': item = { kind: 'brace', beat, action, ...marks(action.id) }; break;
      case 'versus': item = { kind: 'versus', beat, action, ...marks(action.id) }; break;
      case 'page': item = { kind: 'page', beat, action, marks: [] }; break;
      case 'exam': item = { kind: 'exam', beat, action, marks: [] }; break;
      case 'clip': item = { kind: 'clip', beat, action, marks: [] }; break;
      case 'derive': item = { kind: 'derive', beat, action, ...marks(action.id) }; break;
      case 'bars': item = { kind: 'bars', beat, action }; break;
      case 'timeline': item = { kind: 'timeline', beat, action }; break;
      case 'picture': item = { kind: 'picture', beat, action }; break;
      case 'diagram': item = { kind: 'diagram', beat, action, sends: [], sets: [], planned: later(segment, action.id, 'set') }; break;
      case 'plot': item = { kind: 'plot', beat, action, points: [], curves: [], areas: [], planned: later(segment, action.id, 'curve', 'point') }; break;
      case 'plane': item = { kind: 'plane', beat, action, moves: [], planned: later(segment, action.id, 'vector', 'transform') }; break;
      case 'table': item = { kind: 'table', beat, action, changes: [] }; break;
      case 'molecule': item = { kind: 'molecule', beat, action, moves: [] }; break;
      case 'schematic': item = { kind: 'schematic', beat, action, moves: [] }; break;
      case 'rewire': if (target?.kind === 'schematic') (target.moves).push({ action, beat }); break;
      case 'circuit': item = { kind: 'circuit', beat, action, moves: [] }; break;
      case 'physics': item = { kind: 'physics', beat, action, moves: [] }; break;
      case 'tune': if (target?.kind === 'physics') (target.moves).push({ action, beat }); break;
      case 'ray': item = { kind: 'ray', beat, action, moves: [] }; break;
      case 'scene': item = { kind: 'scene', beat, action, grows: [] }; break;
      case 'ask': item = { kind: 'ask', beat, action, segmentId: segment.id, reply: segment.reply }; break;
      case 'show': break;
      case 'adjust': if (target?.kind === 'molecule' || target?.kind === 'circuit' || target?.kind === 'ray') (target.moves).push({ action, beat }); break;
      case 'grow': if (target?.kind === 'scene') (target.grows).push({ action, beat }); break;
      case 'mark': if (target && 'marks' in target) (target.marks as At<MarkAction>[]).push({ action, beat }); break;
      case 'cross':
        if (segment.correction && !latest.has(action.target)) corrected.set(action.target, [...(corrected.get(action.target) ?? []), { action, beat }]);
        for (const one of groups.flatMap(({ items }) => items)) {
          if (idOf(one) === action.target) strike(one, { action, beat });
        }
        break;
      case 'send': if (target?.kind === 'diagram') (target.sends).push({ action, beat }); break;
      case 'set': if (target?.kind === 'diagram') (target.sets).push({ action, beat }); break;
      case 'point': if (target?.kind === 'plot') (target.points).push({ action, beat }); break;
      case 'curve': if (target?.kind === 'plot') (target.curves).push({ action, beat }); break;
      case 'area': if (target?.kind === 'plot') (target.areas).push({ action, beat }); break;
      case 'vector': case 'transform':
        if (target?.kind !== 'plane') break;
        (target.moves).push({ action, beat });
        if (group.kind === 'answer') extra.set(action.target, [...(extra.get(action.target) ?? []), { action, beat }]);
        break;
      case 'light': case 'fill': if (target?.kind === 'table') (target.changes).push({ action, beat }); break;
    }
    if (item) {
      const made: Item = { ...item, at: key };
      group.items.push(made);
      if ('id' in action) {
        for (const mark of corrected.get(action.id) ?? []) strike(made, mark);
        latest.set(action.id, made);
      }
    }
    if (under) say();
  });
  return groups;
}

export function focusOf(groups: readonly Group[], beats: readonly Beat[], active: number): string | undefined {
  for (let i = active; i >= 0; i -= 1) {
    const group = groups.findLast(({ beat }) => beat <= i);
    if (!group) return undefined;
    if (group.instant !== undefined) return group.key;
    const { step: { do: made }, key } = beats[i]!;
    if (made && ('id' in made || made.type === 'ask')) return key;
    const moved = made && 'target' in made ? group.items.find((item) => idOf(item) === made.target) : undefined;
    if (moved) return moved.at;
    const brought = i === group.beat ? group.items.find(isCopy) : undefined;
    if (brought) return brought.at;
  }
  return undefined;
}

export function pictureOf(groups: readonly Group[], beats: readonly Beat[], active: number, drawn: ReadonlySet<string> = FIGURES): string | undefined {
  const group = groups.findLast(({ beat }) => beat <= active);
  const pictures = group?.items.filter(({ kind }) => drawn.has(kind)) ?? [];
  for (let i = active; group && i >= group.beat; i -= 1) {
    const made = beats[i]!.step.do;
    const id = made && ('target' in made ? made.target : 'id' in made ? made.id : undefined);
    const item = id === undefined ? undefined : pictures.find((one) => idOf(one) === id);
    if (item) return item.at;
  }
  return pictures.find(isCopy)?.at;
}
