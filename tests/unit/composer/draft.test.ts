import { afterEach, describe, expect, it, vi } from 'vitest';

import { bookDraft, keepBook, keepWork, workDraft } from '@/views/composer/draft';

const work = { sessionId: 'course-one', lessonId: 'l1', createdAt: '2026-12-01' };

afterEach(() => {
  vi.restoreAllMocks();
  window.localStorage.removeItem('dsh-grind:homework');
});

describe('local drafts', () => {
  it('isolates new assignments and clears submitted work', () => {
    keepWork(work, 'a = 1\nb = 2');
    expect(workDraft(work)).toBe('a = 1\nb = 2');
    expect(workDraft({ ...work, createdAt: '2027-01-01' })).toBeUndefined();
    expect(workDraft({ ...work, sessionId: 'course-two' })).toBeUndefined();
    keepWork(work);
    expect(workDraft(work)).toBeUndefined();
  });

  it('ignores malformed cache entries, bounds old drafts and keeps working without storage', () => {
    window.localStorage.setItem('dsh-grind:homework', '{');
    expect(workDraft(work)).toBeUndefined();
    keepWork(work, 'old');
    for (let i = 0; i < 30; i++) keepWork({ ...work, createdAt: String(i) }, 'later');
    expect(workDraft(work)).toBeUndefined();
    vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => { throw new Error('storage blocked'); });
    keepWork(work, 'in memory');
    expect(workDraft(work)).toBe('in memory');
    keepWork(work);
    expect(workDraft(work)).toBeUndefined();
  });

  it('keeps only validated textbook choices per course, including additional ranges', () => {
    const row = { id: 'b0123456789', chosen: [], range: [2, 4] as [number, number], byPage: true, more: [[8, 10] as [number, number]] };
    keepBook('one', row.id, { ...row, ...{ pages: 'private material' } });
    expect(bookDraft('one')).toEqual([row]);
    expect(bookDraft('two')).toEqual([]);
    expect(window.localStorage.getItem('dsh-grind:textbooks:one')).not.toContain('private material');
    keepBook('one', row.id);
    expect(bookDraft('one')).toEqual([]);
  });
});
