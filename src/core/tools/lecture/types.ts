import type { GrindEventBus } from '../../../contracts/events';
import type { CourseId } from '../../../contracts/ids';
import type { TeachingToolContext } from '../../../contracts/tools';
import type { LectureClassroom } from '../../lecture/classroom';
import type { PictureLibrary } from '../../lecture/pictures';
import type { Clipping } from '../../model/book/article';
import type { BookPage } from '../../model/book/types';
import type { Element } from '../../model/lecture/elements';
import type { Step } from '../../model/lecture/types';

export interface LectureToolsOptions {
  readonly classroom: LectureClassroom;
  readonly pictures?: PictureLibrary | undefined;
  readonly events?: GrindEventBus | undefined;
  readonly canSeeImages?: ((context: TeachingToolContext) => boolean | Promise<boolean>) | undefined;
  readonly isTeaching?: ((context: TeachingToolContext) => boolean) | undefined;
  readonly sessionKeyFor?: ((context: TeachingToolContext, lesson: string | undefined, kind: 'lesson' | 'answer' | 'listen') => string) | undefined;
  readonly nextHint?: ((sessionKey: string) => string | undefined) | undefined;
  readonly ways?: ((sessionKey: string) => { readonly way?: string | undefined; readonly learn?: string | undefined }) | undefined;
  readonly subject?: ((sessionKey: string) => readonly (string | undefined)[]) | undefined;
  readonly planned?: ((sessionKey: string) => { readonly minutes: number; readonly goal: string } | undefined) | undefined;
  readonly pageOf?: (sessionKey: string, steps: readonly Step[], onBoard: ReadonlyMap<string, Element>) => Promise<((book: string, page: number, area?: boolean) => BookPage | string) | undefined> | undefined;
  readonly questionOf?: (sessionKey: string, steps: readonly Step[], onBoard: ReadonlyMap<string, Element>) => Promise<((q: string) => readonly Pick<BookPage, 'lines'>[] | string) | undefined> | undefined;
  readonly clipOf?: (sessionKey: string, steps: readonly Step[], onBoard: ReadonlyMap<string, Element>) => Promise<((clip: Clipping) => readonly Pick<BookPage, 'lines'>[] | string) | undefined> | undefined;
  readonly named?: ((sessionKey: string, steps: readonly Step[]) => Promise<Step[]> | Step[]) | undefined;
  readonly pedagogyChecks?: boolean | undefined;
  readonly random?: (() => number) | undefined;
}

export const TOOL_NAMES = ['whiteboard_teach', 'whiteboard_listen', 'whiteboard_pictures'] as const;

export function emitLectureUpdated(events: GrindEventBus | undefined, sessionKey: string, courseId: CourseId, revision: number): void {
  const match = /^(.+)--(l\d+)$/.exec(sessionKey);
  if (match && match[1] === courseId) events?.emit('lecture:updated', { courseId, lessonId: match[2]!, revision: Math.max(1, revision) });
}
