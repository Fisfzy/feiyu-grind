import { expect, it, vi } from 'vitest';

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
