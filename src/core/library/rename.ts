import { chaptersOf, isDeck, isFormula } from '../model/book/outline';
import type { Book, BookPage } from '../model/book/types';

/** The vault importer finishes synchronously. No background reader can resume a legacy index. */
export function settledIndex<T extends Book>(book: T): T {
  const index = book.index;
  if (index?.state !== 'reading') return book;
  return { ...book, index: { ...index, state: index.done >= book.pages ? 'ready' : 'paused' } };
}

/** Repair old per-slide titles on reimport. Sparse outlines and indexed PDFs keep their bookmarks. */
export function renamed<T extends Book>(book: T, pages: readonly BookPage[]): T {
  if (book.index || book.chapters.length <= book.pages / 2 || !book.chapters.some(({ title }) => isFormula(title))) return book;
  if (book.kind !== 'slides' && !isDeck(pages)) return book;
  return { ...book, chapters: chaptersOf(pages, [], 'slides', book.shift) };
}
