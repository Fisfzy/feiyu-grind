import type { Title } from '../../model/book/textbook';
import type { Course } from '../../model/course/types';
import { raceAbort } from '../timeout';
import { catalog, profile } from './catalog';
import { topics } from './topics';
import { candidate, verify } from './verify';

export type BookSearch = (query: string, signal: AbortSignal) => Promise<{ sources: { url: string }[] } | undefined>;

const fallback: Record<string, Title['subject']> = {
  topology: 'math', diffgeom: 'math', numberTheory: 'math', pde: 'math',
  fluids: 'physics', electronics: 'physics', materials: 'chem', engineering: 'physics',
  atmospheric: 'earth', soil: 'earth', gis: 'earth', botany: 'bio', zoology: 'bio', anatomy: 'bio', immunology: 'bio',
  compilers: 'cs', software: 'cs', graphics: 'cs',
};
const subjects = { math: 'Mathematics', physics: 'Physics', chem: 'Chemistry', bio: 'Biology', cs: 'Computer science', stats: 'Statistics', earth: 'Earth science' };
const levels = { middle: 'middle school', high: 'high school', college: 'undergraduate', advanced: 'advanced undergraduate', unspecified: '' };

/** Query words come only from fixed vocabularies: topic, subject, level and language. Never raw learner text or filenames. */
export function searchFor(course: Course) {
  const choice = course.textbooks;
  const topic = choice?.topic;
  if (!topic || !Object.hasOwn(topics, topic) || choice?.step !== 'find' || (choice.cards?.length ?? 0) >= 2) return;
  const subject = catalog.find((book) => book.chapters[topic])?.subject ?? fallback[topic];
  if (!subject) return;
  const { level, language } = profile(course);
  const query = [subjects[subject], topics[topic]![1], levels[level], language === 'zh' ? '中文 教材' : 'English textbook'].join(' ');
  return { topic, subject, query };
}

export type Outcome = { status: 'done' | 'unavailable' | 'empty' | 'failed'; books: Title[] };
export type CheckBook = (url: URL, topic: string, subject: Title['subject'], signal: AbortSignal) => Promise<Title | undefined>;

export async function findOnline(
  course: Course,
  search: BookSearch | undefined,
  signal: AbortSignal,
  check: CheckBook = verify,
): Promise<Outcome> {
  const request = searchFor(course);
  if (!request || !search) return { status: 'unavailable', books: [] };
  const { query, topic, subject } = request;
  try {
    const result = await raceAbort(search(query, signal), signal);
    if (!result) return { status: 'unavailable', books: [] };
    const found: Title[] = [];
    const seen = new Set(course.textbooks?.cards?.map((book) => book.url));
    let attempts = 0;
    let failed = false;
    for (const source of result.sources.slice(0, 6)) {
      const url = candidate(source.url);
      if (!url || seen.has(url.href)) continue;
      seen.add(url.href);
      if (++attempts > 3 || signal.aborted) break;
      try {
        const book = await raceAbort(check(url, topic, subject, signal), signal);
        if (book && ![...found, ...(course.textbooks?.cards ?? [])].some((other) => other.url === book.url || other.title === book.title)) {
          found.push(book);
        }
      } catch {
        failed = true;
      }
      if (found.length >= 2) break;
    }
    return { status: found.length ? 'done' : failed ? 'failed' : 'empty', books: found };
  } catch {
    return { status: 'failed', books: [] };
  }
}
