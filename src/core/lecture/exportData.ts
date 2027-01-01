import type { BookPage } from '../model/book/types';
import type { Jot } from '../model/lecture/jots';
import { sheetMarkdown, sheetOf } from '../model/lecture/sheet';
import type { BoardLook, LectureView, LessonSheet, Picture, SavedNotes, Segment, SharedLesson } from '../model/lecture/types';
import { stepActions } from '../model/lecture/types';
import { bytesToBase64 } from './pictures';

export interface DocumentPages {
  page(id: string, no: number): Promise<BookPage | undefined>;
  picture(id: string, no: number): Promise<Uint8Array | undefined>;
}

export function lessonModels(parts: readonly { readonly steps: Segment['steps'] }[]): string[] {
  return [...new Set(parts.flatMap((part) => part.steps.flatMap(({ do: action }) => action?.type === 'physics' ? [action.model] : [])))];
}

function fixesOf(segments: readonly Segment[], lessons: readonly Segment[]): Map<Segment, { host: string; step: number }> {
  const byId = new Map(segments.map((segment) => [segment.id, segment]));
  const taught = new Set(lessons.flatMap(({ steps }) => steps.flatMap(stepActions).flatMap((action) => ('id' in action ? [action.id] : []))));
  const told = new Set(lessons.map(({ id }) => id));
  const out = new Map<Segment, { host: string; step: number }>();
  for (const fix of [...segments].sort((a, b) => a.seq - b.seq)) {
    if (!fix.correction || fix.dropped || fix.anchor === undefined) continue;
    const crossed = fix.steps.flatMap(({ do: action }) => action?.type === 'cross' ? [action.target] : []);
    if (crossed.length > 0 && !crossed.some((target) => taught.has(target))) continue;
    const source = fix.frame && told.has(fix.frame.segmentId) ? `${fix.frame.segmentId}:${fix.frame.step}` : fix.anchor;
    let [host = '', step = '0'] = source.split(':');
    if (!told.has(host) && !fix.steps.flatMap(stepActions).some((action) => 'target' in action && taught.has(action.target))) continue;
    for (let hop = 0; byId.get(host)?.kind === 'answer' && hop <= segments.length; hop += 1) {
      [host = '', step = '0'] = (byId.get(host)?.anchor ?? '').split(':');
    }
    if (!lessons.some(({ id }) => id === host)) continue;
    out.set(fix, { host, step: Number(step) });
    told.add(fix.id);
    for (const action of fix.steps.flatMap(stepActions)) if ('id' in action) taught.add(action.id);
  }
  return out;
}

export async function sharedOf(
  { lecture, segments }: LectureView,
  pictures: { read(pick: string): Promise<Picture | undefined> },
): Promise<SharedLesson> {
  const lessons = segments.filter(({ kind, dropped }) => kind === 'lesson' && !dropped);
  const fixed = [...fixesOf(segments, lessons)];
  const parts = lessons.map(({ id, title, steps, sheet }) => {
    const fixes = fixed.flatMap(([fix, { host, step }]) => host === id ? [{ step, title: fix.title, steps: fix.steps }] : []);
    return { title, steps, ...(sheet ? { sheet } : {}), ...(fixes.length > 0 ? { fixes } : {}) };
  });
  const picks = parts.flatMap(({ steps, fixes = [] }) =>
    [...steps, ...fixes.flatMap((fix) => fix.steps)].flatMap(({ do: action }) => action?.type === 'picture' ? [action.pick] : []),
  );
  const kept: Record<string, Picture> = {};
  for (const pick of new Set(picks)) {
    const picture = await pictures.read(pick);
    if (picture) kept[pick] = picture.site ? { ...picture, src: '' } : picture;
  }
  return { v: 1, topic: lecture.topic, locale: lecture.locale, parts, pictures: kept };
}

function pagesIn(segments: readonly Segment[]): Map<string, readonly [string, number]> {
  const all = segments.flatMap(({ steps }) => steps.flatMap(({ do: action }): [string, number][] => {
    if (action?.type === 'page') return [[action.book, action.page]];
    if (action?.type !== 'exam' && action?.type !== 'clip') return [];
    const { book, cuts = [] } = action;
    return book === undefined ? [] : cuts.map(({ page }) => [book, page]);
  }));
  return new Map(all.map(([book, no]) => [`${book}:${no}`, [book, no] as const]));
}

export async function notesOf(
  { lecture, segments }: LectureView,
  options: {
    readonly jots: readonly Jot[];
    readonly look: BoardLook;
    readonly points?: readonly string[] | undefined;
    readonly pictures: { read(pick: string): Promise<Picture | undefined> };
    readonly pages?: DocumentPages | undefined;
  },
): Promise<SavedNotes> {
  const kept = segments.filter(({ dropped }) => !dropped).map((segment): Segment => ({ ...segment, sessionId: 'notes' }));
  const photos: Record<string, Picture> = {};
  for (const pick of new Set(kept.flatMap(({ steps }) => steps.flatMap(({ do: action }) => action?.type === 'picture' ? [action.pick] : [])))) {
    const picture = await options.pictures.read(pick);
    if (picture) photos[pick] = picture;
  }
  const sheets: Record<string, SavedNotes['sheets'][string]> = {};
  for (const [key, [book, no]] of pagesIn(kept)) {
    const page = await options.pages?.page(book, no).catch(() => undefined);
    if (!page) continue;
    const png = await options.pages?.picture(book, no).catch(() => undefined);
    sheets[key] = { page, src: png ? `data:image/png;base64,${bytesToBase64(png)}` : null };
  }
  return {
    v: 1,
    jots: structuredClone(options.jots),
    look: options.look,
    ...(options.points ? { points: [...options.points] } : {}),
    pictures: photos,
    sheets,
    view: {
      lecture: {
        v: 1,
        sessionId: 'notes',
        topic: lecture.topic,
        locale: lecture.locale,
        createdAt: lecture.createdAt,
        ...(lecture.finishedAt ? { finishedAt: lecture.finishedAt } : {}),
      },
      segments: kept,
    },
  };
}

export function lessonSheet(view: LectureView, points: readonly string[] = []): LessonSheet | undefined {
  return sheetOf(view.segments, points);
}

export function lessonSheetMarkdown(view: LectureView, points: readonly string[] = []): string {
  const zh = view.lecture.locale === 'zh';
  const sheet = sheetOf(view.segments, points);
  const title = `# ${view.lecture.topic}`;
  if (!sheet) return `${title}\n`;
  const lines = sheetMarkdown(sheet, {
    word: zh ? '术语' : 'Term',
    def: zh ? '定义' : 'Definition',
    learned: zh ? '要点' : 'Key points',
    careful: zh ? '易错点' : 'Watch out',
  });
  return [title, ...lines].join('\n\n') + '\n';
}
