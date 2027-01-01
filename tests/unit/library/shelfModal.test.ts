import { expect, it, vi } from 'vitest';

import { asCourseId } from '@/contracts/ids';
import { bookDraft } from '@/views/composer/draft';
import { LibraryShelfModal } from '@/views/library/LibraryShelfComponent';

import { makeShelf, makeTestApp } from './helpers';

it('uses the native shelf title, refreshes without waiting on itself and cleans up', async () => {
  const env = makeTestApp();
  const shelf = makeShelf(env);
  const list = vi.spyOn(shelf, 'listBooks');
  const modal = new LibraryShelfModal(env.app, { app: env.app, shelf });
  const setTitle = vi.fn();
  const modalEl = modal.containerEl.appendChild(document.createElement('div'));
  modalEl.appendChild(modal.contentEl);
  Object.assign(modal, { modalEl, setTitle });
  try {
    modal.open();
    await modal.whenIdle();
    expect(modalEl.matches('.dsh-grind-root.dsh-grind-modal.dsh-grind-library-modal')).toBe(true);
    expect(setTitle).toHaveBeenCalledWith('资料书架');
    expect(modal.contentEl.querySelector('h3, .dsh-grind-root')).toBeNull();
    expect(modal.contentEl.querySelector('.dsh-grind-library-empty')).toBeTruthy();
    modal.contentEl.querySelector<HTMLButtonElement>('.dsh-grind-library-header button')!.click();
    await modal.whenIdle();
    expect(list).toHaveBeenCalledTimes(2);
  } finally {
    modal.close();
    shelf.dispose();
  }
  expect(modal.contentEl.childElementCount).toBe(0);
});

it('restores disjoint page drafts on a course shelf and clears them after applying', async () => {
  const env = makeTestApp();
  const shelf = makeShelf(env);
  const courseId = asCourseId('library-picker');
  const onApplySelection = vi.fn();
  const options = { app: env.app, shelf, courseId, onApplySelection };
  let modal = new LibraryShelfModal(env.app, options);
  const toggle = () => modal.contentEl.querySelector<HTMLButtonElement>('.dsh-grind-library-book-toggle')!;
  const edge = (i: number, side: string) => modal.contentEl.querySelector<HTMLInputElement>('[data-range="' + i + '"][data-edge="' + side + '"]')!;
  const change = (input: HTMLInputElement, value: string) => {
    input.value = value;
    input.dispatchEvent(new Event('change', { bubbles: true }));
  };
  try {
    shelf.registerDocumentBackend({
      id: 'pages', supports: () => true,
      importDocument: vi.fn().mockResolvedValue({
        kind: 'pdf', name: 'No contents', chapters: [], pages: Array.from({ length: 24 }, () => ({ w: 12, h: 20, lines: [] })),
      }),
    });
    const { book } = await shelf.importTextFile({ name: 'notes.pdf', bytes: new Uint8Array([2, 4]) });
    modal.open();
    await modal.whenIdle();
    toggle().click();
    change(edge(0, 'to'), '4');
    modal.contentEl.querySelector<HTMLButtonElement>('[data-dt2-action="add-span"]')!.click();
    change(edge(1, 'from'), '19');
    change(edge(1, 'to'), '21');
    edge(1, 'to').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(toggle().getAttribute('aria-expanded')).toBe('false');
    modal.close();
    modal = new LibraryShelfModal(env.app, options);
    modal.open();
    await modal.whenIdle();
    toggle().click();
    expect(edge(1, 'from').value).toBe('19');
    const apply = [...modal.contentEl.querySelectorAll('button')].find(btn => btn.textContent === '应用勾选')!;
    apply.click();
    await modal.whenIdle();
    expect(onApplySelection).toHaveBeenCalledWith(book.id, [[1, 4], [19, 21]]);
    expect(bookDraft(courseId)).toEqual([]);
    expect((await shelf.requireBook(book.id)).picks).toEqual([[1, 4], [19, 21]]);
  } finally {
    modal.close();
    shelf.dispose();
  }
});
