import { firstSteps } from '@/core/model/course/gauge';
import type { LessonNotes } from '@/core/model/course/notes';
import { notesMarkdown, notesOf } from '@/core/model/course/notes';
import { localDay } from '@/core/model/course/types';
import { lastHeard } from '@/core/model/lecture/retell';
import { bestOf, tellingsOf } from '@/core/model/lecture/tellings';
import type { LectureView } from '@/core/model/lecture/types';

import type { CourseDetail } from './CourseStore';

export function sanitizeNoteFileName(topic: string): string {
  const name = topic
    .replace(/[\\/:*?"<>|\p{Cc}]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^[.\s]+/, '')
    .slice(0, 60)
    .trim();
  return name || 'notes';
}

export function sourceWikiLink(source: { readonly kind: 'file' | 'chat'; readonly name: string; readonly path?: string | undefined } | undefined): string | null {
  if (!source) return null;
  const raw = source.path ?? (source.kind === 'file' ? source.name : undefined);
  if (!raw) return null;
  const pathNoExt = raw.replace(/\.md$/i, '');
  const base = pathNoExt.split('/').at(-1)?.trim();
  if (!base) return null;
  return pathNoExt !== base ? `[[${pathNoExt}|${base}]]` : `[[${base}]]`;
}

export function buildCourseCheatSheet(
  detail: CourseDetail,
  today: string = localDay(),
): { notes: LessonNotes[]; steps: ReturnType<typeof firstSteps>; markdown: string } {
  const { view, course } = detail;
  const notes = notesOf(view, (id): LectureView | undefined => {
    const board = detail.boards.get(id);
    const tellings = board ? tellingsOf(board) : [];
    const best = bestOf(tellings);
    return best
      ? { ...best, lecture: { ...best.lecture, retells: tellings.findLast(({ lecture }) => lastHeard(lecture))?.lecture.retells } }
      : undefined;
  });
  const steps = firstSteps(view);
  // `detail.topic.title` is the learner-facing name and includes an immediate rename.
  const title = detail.topic.title || course.topic;
  const base = notesMarkdown(title, notes, course.locale, today, steps);
  const link = sourceWikiLink(course.source);
  const markdown = link
    ? course.locale === 'zh'
      ? `${base}\n\n---\n来源笔记：${link}\n`
      : `${base}\n\n---\nSource note: ${link}\n`
    : base;
  return { notes, steps, markdown };
}

export function nonOverwritePath(
  dir: string,
  topic: string,
  exists: (path: string) => boolean,
  tries = 50,
): string {
  const base = sanitizeNoteFileName(topic);
  const cleanDir = dir.replace(/\/+$/, '');
  for (let no = 1; no <= tries; no += 1) {
    const candidate = `${cleanDir}/${base}${no === 1 ? '' : ` ${no}`}.md`;
    if (!exists(candidate)) return candidate;
  }
  const stamp = Date.now();
  return `${cleanDir}/${base}-${stamp}.md`;
}
