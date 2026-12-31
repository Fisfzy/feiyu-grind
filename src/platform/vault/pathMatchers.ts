import type { CourseId } from '../../contracts/ids';
import { asCourseId, isCourseId, LESSON_ID_PATTERN } from '../../contracts/ids';

export function courseFromCourseFile(path: string, coursesDir: string): CourseId | null {
  const prefix = `${coursesDir}/`;
  if (!path.startsWith(prefix)) return null;
  const parts = path.slice(prefix.length).split('/');
  if (parts.length !== 2 || parts[1] !== 'course.json' || !isCourseId(parts[0])) return null;
  return asCourseId(parts[0]);
}

export function lessonFromLectureFile(
  path: string,
  coursesDir: string,
): { readonly courseId: CourseId; readonly lessonId: string } | null {
  const prefix = `${coursesDir}/`;
  if (!path.startsWith(prefix)) return null;
  const parts = path.slice(prefix.length).split('/');
  if (parts.length !== 3 || parts[1] !== 'lectures' || !isCourseId(parts[0])) return null;
  const fileName = parts[2];
  if (!fileName?.endsWith('.json')) return null;
  const lessonId = fileName.slice(0, -'.json'.length);
  if (!LESSON_ID_PATTERN.test(lessonId)) return null;
  return { courseId: asCourseId(parts[0]), lessonId };
}

export function bookFromBookFile(path: string, libraryDir: string): string | null {
  const prefix = `${libraryDir}/`;
  if (!path.startsWith(prefix)) return null;
  const parts = path.slice(prefix.length).split('/');
  if (parts.length !== 2 || parts[1] !== 'book.json' || !parts[0]) return null;
  return parts[0];
}
