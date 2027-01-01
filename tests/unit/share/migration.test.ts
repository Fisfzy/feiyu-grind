import { createMockApp } from '@test/obsidian/app';
import { expect, it, vi } from 'vitest';

import { ShareModal } from '@/views/share/ShareModal';
import { SHARE_TEXT } from '@/views/share/text';

it('keeps migration free of export warnings and uses the latest edited directory', async () => {
  const pickDshDirectory = vi.fn(async () => '/selected');
  const migrateDsh = vi.fn(async () => { throw new Error('Missing directory'); });
  const modal = new ShareModal(createMockApp(), { locale: 'en', handlers: { pickDshDirectory, migrateDsh } });
  modal.open();
  try {
    const panel = modal.getPanel()!;
    expect(panel.el.textContent).not.toContain(SHARE_TEXT.en.publicShareWarning);
    expect(panel.el.textContent).not.toContain(SHARE_TEXT.en.personalNotesWarning);
    expect(panel.el.querySelectorAll('.dsh-grind-share-actions button')).toHaveLength(2);
    panel.el.querySelector<HTMLButtonElement>('[data-action="pick-dsh-source-dir"]')!.click();
    await panel.whenIdle();
    const input = panel.el.querySelector<HTMLInputElement>('label.dsh-grind-share-source input')!;
    expect(input.value).toBe('/selected');
    input.value = ' /edited ';
    panel.el.querySelector<HTMLButtonElement>('[data-action="run-dsh-migration"]')!.click();
    await panel.whenIdle();
    expect(migrateDsh).toHaveBeenCalledWith('/edited');
    expect(panel.el.querySelector('[role="alert"]')?.textContent).toContain('Missing directory');
  } finally {
    modal.close();
  }
});
