import { describe, expect, it } from 'vitest';

import { draftOf, picksOf } from '@/core/model/book/pick';
import { DraftBooks } from '@/core/model/book/textbook';
import { type CourseBook, MAX_SPANS } from '@/core/model/book/types';

const book: CourseBook = {
  id: 'b0123456789', name: 'Methods', kind: 'pdf', pages: 120, picks: [[1, 10], [21, 30]],
  chapters: [1, 11, 21].map(from => ({ title: String(from), level: 1, from, to: from + 9 })),
};

describe('material drafts', () => {
  it('keeps disjoint chapter choices in chapter mode', () => {
    const draft = draftOf(book);
    expect(draft.byPage).toBeUndefined();
    expect(picksOf(book, draft.chosen)).toEqual(book.picks);
  });

  it('merges only touching ranges and validates the additional pages', () => {
    const draft = draftOf({ ...book, picks: [[25, 29], [5, 7], [8, 9], [99, 110]] });
    expect(draft).toMatchObject({ byPage: true, range: [5, 9], more: [[25, 29], [99, 110]] });
    expect(DraftBooks.parse([{ ...draft, out: true }])[0]?.out).toBe(true);
    expect(DraftBooks.safeParse([{ ...draft, more: [[5, 3]] }]).success).toBe(false);
    expect(DraftBooks.safeParse([{ ...draft, more: Array.from({ length: MAX_SPANS + 1 }, () => [1, 2]) }]).success).toBe(false);
  });
});
