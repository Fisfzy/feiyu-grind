import { requestUrl } from 'obsidian';

import type { Title } from '../../model/book/textbook';
import type { Course } from '../../model/course/types';
import { raceAbort } from '../timeout';
import { catalog, profile } from './catalog';
import { topics } from './topics';
import { candidate, verify } from './verify';

export type BookSearch = (query: string, signal: AbortSignal) => Promise<{ sources: { url: string }[] } | undefined>;

const OPEN_LIBRARY = 'https://openlibrary.org';
const WORK_URL = /^https:\/\/openlibrary\.org\/works\/OL\d+W$/;

async function libraryJson(path: string, signal: AbortSignal): Promise<unknown> {
  signal.throwIfAborted();
  const reply = await raceAbort(requestUrl({
    url: OPEN_LIBRARY + path, method: 'GET', headers: { Accept: 'application/json' }, throw: false,
  }), signal);
  if (reply.status !== 200 || reply.arrayBuffer.byteLength > 1024 * 1024) throw new Error('Open Library unavailable');
  return reply.json as unknown;
}

/** Only fixed-vocabulary queries from searchFor are sent, after confirmation in TextbookService. */
export function createPublicTextbookSearch(timeoutMs = 9000): BookSearch {
  return async (query, signal) => {
    if (!query.trim() || signal.aborted) return undefined;
    const timeout = AbortSignal.any([signal, AbortSignal.timeout(timeoutMs)]);
    try {
      const params = new URLSearchParams({ q: query, fields: 'key', limit: '6' });
      const result = await libraryJson(`/search.json?${params.toString()}`, timeout) as { docs?: { key?: unknown }[] };
      if (!Array.isArray(result?.docs)) return undefined;
      const sources: { url: string }[] = [];
      for (const doc of result.docs.slice(0, 6)) {
        const key = typeof doc?.key === 'string' && /^(?:\/works\/)?(OL\d+W)$/.exec(doc.key)?.[1];
        if (key) sources.push({ url: `${OPEN_LIBRARY}/works/${key}` });
      }
      return { sources };
    } catch {
      return undefined;
    }
  };
}

// Open Library is a catalog, not a PDF publisher. Resolve each work and its author by ID
// rather than trusting search snippets, links or license claims from a search response.
async function verifyLibraryWork(url: URL, topic: string, subject: Title['subject'], signal: AbortSignal): Promise<Title | undefined> {
  const timeout = AbortSignal.any([signal, AbortSignal.timeout(9000)]);
  const work = await libraryJson(`${url.pathname}.json`, timeout) as {
    key?: string; title?: string; authors?: { author?: { key?: string } }[]; first_publish_date?: string;
  };
  if (work?.key !== url.pathname || typeof work.title !== 'string' || work.title.length > 200) return;
  const title = work.title.trim();
  const language = /\p{Script=Han}/u.test(title) ? 'zh' : 'en';
  const term = topics[topic]?.[language === 'zh' ? 0 : 1];
  if (!term || !title.toLowerCase().includes(term.toLowerCase())) return;
  const key = work.authors?.[0]?.author?.key;
  if (typeof key !== 'string' || !/^\/authors\/OL\d+A$/.test(key)) return;
  const record = await libraryJson(`${key}.json`, timeout) as { key?: string; name?: string };
  if (record?.key !== key || typeof record.name !== 'string' || !record.name.trim() || record.name.length > 120) return;
  const year = /\b\d{4}\b/.exec(work.first_publish_date ?? '')?.[0];
  return {
    id: `web-openlibrary-${url.pathname.slice(7)}`, title, original: title, author: record.name.trim(),
    edition: null, year: year ? Number(year) : null, subject, language, level: 'unspecified',
    audience: ['未核实', 'Unknown'], needs: ['未核实', 'Unknown'],
    why: ['书名与主题相符', 'Title matches the topic'], caveat: ['未核实章节及获取方式', 'Chapters and access unverified'],
    chapters: {}, pages: null, format: 'Catalog', bytes: null, url: url.href, pdf: null, access: 'unknown',
    license: null, evidence: url.href, source: 'Open Library', checked: new Date().toISOString().slice(0, 10),
  };
}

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
      const library = WORK_URL.test(source.url);
      const url = library ? new URL(source.url) : candidate(source.url);
      if (!url || seen.has(url.href)) continue;
      seen.add(url.href);
      if (++attempts > 3 || signal.aborted) break;
      try {
        const inspect = library && check === verify ? verifyLibraryWork : check;
        const book = await raceAbort(inspect(url, topic, subject, signal), signal);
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
