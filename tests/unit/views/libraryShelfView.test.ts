import { describe, expect, it, vi } from 'vitest';

import { LibraryShelfComponent,LibraryShelfModal } from '@/views/library';
type ShelfComp = LibraryShelfComponent;

import { makeShelf, makeTestApp } from '../library/helpers';

function buttonByText(root: ParentNode, label: string): HTMLButtonElement | undefined {
  return [...root.querySelectorAll('button')].find((b) => b.textContent === label);
}

async function clickAndWait(view: ShelfComp, button: HTMLButtonElement | undefined): Promise<void> {
  expect(button, 'expected button to exist').toBeDefined();
  button!.click();
  await view.whenIdle();
  await new Promise((r) => setTimeout(r, 5));
}

describe('资料书架原生视图 LibraryShelfComponent', () => {
  it('展示书架、勾选章节写回 picks 与原笔记跳转、外部修改徽标、移出书架不动原笔记', async () => {
    const env = makeTestApp();
    const shelf = makeShelf(env);
    const container = document.body.appendChild(document.createElement('div'));
    const opened: string[] = [];
    let view: LibraryShelfComponent | undefined;
    try {
      const md = '# 第一章 极限\n极限 $\\lim_{x\\to 0} x = 0$。\n\n# 第二章 导数\n导数公式 $y\' = dy/dx$。';
      const file = await env.app.vault.create('数学/高数.md', md);
      const imported = await shelf.importTextFile(file);

      view = new LibraryShelfComponent(container, {
        app: env.app,
        shelf,
        onOpenOrigin: (path) => opened.push(path),
      });
      container.appendChild(view.el);
      view.load();
      await view.whenIdle();

      const card = () => container.querySelector('[data-book-id="' + imported.book.id + '"]') as HTMLElement | null;
      expect(card()?.textContent).toContain(imported.book.name);
      // 展开章节并勾选第 2 章（目录序号 1）
      (card()!.querySelector('.dsh-grind-library-book-toggle') as HTMLButtonElement).click();
      expect(card()?.textContent).toContain('第一章 极限');
      const boxes = card()!.querySelectorAll<HTMLInputElement>('input[type="checkbox"]');
      expect(boxes.length).toBeGreaterThanOrEqual(2);
      boxes[0]!.checked = false;
      boxes[0]!.dispatchEvent(new Event('change'));

      await clickAndWait(view, buttonByText(card()!, '应用勾选'));
      const updated = await shelf.getBook(imported.book.id);
      expect(updated?.picks).toEqual([[2, 2]]);

      // 打开原笔记跳转
      await clickAndWait(view, buttonByText(card()!, '打开原笔记'));
      expect(opened).toEqual(['数学/高数.md']);

      // 外部修改原笔记 -> 徽标提示，点击导入最新版本生成新快照且旧版本仍在
      await env.app.vault.modify(file, md + '\n\n# 第三章 积分\n积分 $x^2$。');
      await new Promise((r) => setTimeout(r, 60));
      await view.refresh();
      expect(card()?.textContent).toContain('原笔记已修改');

      await clickAndWait(view, buttonByText(card()!, '导入最新版本'));
      const allBooks = await shelf.listBooks();
      expect(allBooks.length).toBe(2);
      expect(allBooks.some((b) => b.id === imported.book.id)).toBe(true);

      // 移出当前卡片（新版），原笔记文件仍在且内容未变
      const newest = allBooks.find((b) => b.id !== imported.book.id)!;
      const newCard = container.querySelector(`[data-book-id="${newest.id}"]`) as HTMLElement;
      expect(newCard).not.toBeNull();
      await clickAndWait(view, buttonByText(newCard, '移出书架'));
      expect(await shelf.getBook(newest.id)).toBeNull();
      expect(await env.app.vault.read(file)).toContain('第三章 积分');

      // 使用 workspace.openLinkText 默认跳转分支（不带 onOpenOrigin 的组件）
      const openLinkSpy = vi.spyOn(env.app.workspace, 'openLinkText').mockResolvedValue();
      const plainContainer = document.body.appendChild(document.createElement('div'));
      const plainView = new LibraryShelfComponent(plainContainer, { app: env.app, shelf });
      plainContainer.appendChild(plainView.el);
      plainView.load();
      await plainView.whenIdle();
      await clickAndWait(plainView, buttonByText(plainContainer, '打开原笔记'));
      expect(openLinkSpy).toHaveBeenCalled();
      plainView.unload();

    } finally {
      view?.unload();
      shelf.dispose();
      container.remove();
    }
  });

  it('工具栏支持导入当前笔记、选区与文件夹选择器，Modal 正确挂载与卸载', async () => {
    const env = makeTestApp();
    const shelf = makeShelf(env);
    const note = await env.app.vault.create('选区来源.md', '# 第一行\n选中的一段内容');
    vi.spyOn(env.app.workspace, 'getActiveFile').mockReturnValue(note);
    await env.app.vault.create('资料夹/a.md', '# 甲\n内容甲');
    await env.app.vault.create('资料夹/b.md', '# 乙\n内容乙');

    const host = document.body.appendChild(document.createElement('div'));
    const modal = new LibraryShelfModal(env.app, {
      app: env.app,
      shelf,
      getSelectionText: () => '选中的一段内容',
      pickFolder: () => Promise.resolve('资料夹'),
    });
    try {
      modal.open();
      expect(host.childElementCount).toBe(0);
      const content = modal.contentEl;
      await modal.whenIdle();
      expect(content.querySelectorAll('.dsh-grind-library-book')).toHaveLength(0);
      await clickToolbar(modal, '导入当前笔记');
      expect((await shelf.listBooks()).some((b) => b.sourceKind === 'current-note')).toBe(true);

      await clickToolbar(modal, '导入文件夹');
      const afterFolder = await shelf.listBooks();
      expect(afterFolder.some((b) => b.name === '资料夹' && b.chapters.filter((c) => c.level === 1).length === 2)).toBe(true);

      await clickToolbar(modal, '导入选区');
      expect((await shelf.listBooks()).some((b) => b.sourceKind === 'selection')).toBe(true);
      const allAfterSelection = await shelf.listBooks();
      expect(allAfterSelection.length).toBeGreaterThanOrEqual(3);
      expect(afterFolder.length).toBeGreaterThanOrEqual(2);
      expect(content.querySelectorAll('[data-book-id]').length).toBe(allAfterSelection.length);
    } finally {
      modal.close();
      shelf.dispose();
      host.remove();
    }
  });
});

async function clickToolbar(modal: LibraryShelfModal, label: string): Promise<void> {
  const btn = buttonByText(modal.contentEl, label)!;
  expect(btn).toBeDefined();
  btn.click();
  await modal.whenIdle();
}
