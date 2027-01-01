import { type DraftBook, DraftBooks } from '../../core/model/book/textbook';
import { lessonKey } from '../../core/model/course/types';
import type { Work } from '../../core/model/course/work';

// Only failed writes need an in-memory copy. Successful writes stay visible across windows.
const pending = new Map<string, string | null>();
function read(key: string): unknown {
  try {
    const raw = pending.has(key) ? pending.get(key) : window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) as unknown : undefined;
  } catch {
    return undefined;
  }
}

function write(key: string, value: unknown): void {
  const raw = value === undefined ? null : JSON.stringify(value);
  try {
    if (raw === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, raw);
    pending.delete(key);
  } catch {
    pending.set(key, raw);
  }
}

const homework = 'dsh-grind:homework';
const most = 30;
type Assignment = Pick<Work, 'sessionId' | 'lessonId' | 'createdAt'>;
export const workKey = (work: Assignment): string => lessonKey(work.sessionId, work.lessonId) + ':' + work.createdAt;

function workDrafts(): Map<string, string> {
  const rows = read(homework);
  if (!Array.isArray(rows)) return new Map();
  return new Map(rows.slice(-most).filter((row): row is [string, string] =>
    Array.isArray(row) && typeof row[0] === 'string' && typeof row[1] === 'string'));
}

export function workDraft(work: Assignment): string | undefined {
  return workDrafts().get(workKey(work));
}

export function keepWork(work: Assignment, text?: string): void {
  const drafts = workDrafts();
  const key = workKey(work);
  drafts.delete(key);
  if (text?.trim()) drafts.set(key, text);
  write(homework, drafts.size ? [...drafts].slice(-most) : undefined);
}

// Only shelf identifiers and choices belong here. Never cache the page contents.
const bookKey = (session: string): string => 'dsh-grind:textbooks:' + session;

export function bookDraft(session: string): DraftBook[] {
  const result = DraftBooks.safeParse(read(bookKey(session)));
  return result.success ? result.data : [];
}

export function keepBook(session: string, id: string, draft?: DraftBook): void {
  const rows = bookDraft(session).filter(row => row.id !== id);
  if (draft) rows.push(draft);
  const result = DraftBooks.safeParse(rows);
  if (result.success) write(bookKey(session), rows.length ? result.data : undefined);
}
