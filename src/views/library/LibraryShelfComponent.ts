import type { App } from 'obsidian';
import { Component as ObsidianComponent, Modal } from 'obsidian';

import type { CourseId } from '../../contracts/ids';
import type { LibraryShelf } from '../../core/library/LibraryShelf';
import type { LibraryBook, LibrarySourceStatus, Span } from '../../core/library/types';
import { pageText } from '../../core/model/book/find';
import { allLeaves, branchesOf, picksOf, tickedOf, toggled } from '../../core/model/book/pick';
import type { ShellControlFactory } from '../shared/controls';
import { createShellControls } from '../shared/controls';
import { clearChildren, createDiv, createEl, createSpan, grindClass } from '../shared/dom';

export interface LibraryShelfViewOptions {
  readonly app: App;
  readonly shelf: LibraryShelf;
  readonly controls?: ShellControlFactory | undefined;
  readonly courseId?: CourseId | undefined;
  readonly onApplySelection?: ((bookId: string, picks: readonly Span[]) => Promise<void> | void) | undefined;
  readonly getSelectionText?: (() => string | undefined) | undefined;
  readonly pickFolder?: (() => Promise<string | undefined>) | undefined;
  readonly pickNotes?: (() => Promise<readonly string[]>) | undefined;
  readonly pickFiles?: (() => Promise<readonly (string | { readonly name: string; readonly bytes: Uint8Array })[]>) | undefined;
  readonly onOpenOrigin?: ((path: string, heading?: string) => void) | undefined;
  readonly confirmRemove?: ((book: LibraryBook) => boolean | Promise<boolean>) | undefined;
}

export class LibraryShelfComponent extends ObsidianComponent {
  readonly el: HTMLElement;
  private readonly options: LibraryShelfViewOptions;
  private readonly controls: ShellControlFactory;
  private books: readonly LibraryBook[] = [];
  private statuses = new Map<string, readonly LibrarySourceStatus[]>();
  private draftChoices = new Map<string, number[]>();
  private readonly expanded = new Set<string>();
  private message = '';
  private pending: Promise<void> = Promise.resolve();
  private closed = false;

  constructor(parentEl: HTMLElement, options: LibraryShelfViewOptions) {
    super();
    this.options = options;
    this.controls = options.controls ?? createShellControls();
    this.el = parentEl.appendChild(createDiv({ className: grindClass('library-shelf') }, parentEl.ownerDocument));
  }

  override onload(): void {
    super.onload();
    const unsub = this.options.shelf.onDidChange(() => {
      void this.refresh();
    });
    this.register(unsub);
    this.render();
    void this.refresh();
  }

  override onunload(): void {
    this.closed = true;
    super.onunload();
  }

  async whenIdle(): Promise<void> {
    let last: Promise<void>;
    do {
      last = this.pending;
      await last;
    } while (last !== this.pending);
  }

  refresh(): Promise<void> {
    const run = this.pending.then(() => this.reload(), () => this.reload());
    this.pending = run.catch((error: unknown) => {
      this.message = error instanceof Error ? error.message : String(error);
      this.render();
    });
    return this.pending;
  }

  private enqueue(action: () => Promise<void>): void {
    const run = (): Promise<void> => action().then(() => {
      if (!this.closed) this.render();
    });
    this.pending = this.pending.then(run, run).catch((error: unknown) => {
      if (this.closed) return;
      this.message = error instanceof Error ? error.message : String(error);
      this.render();
    });
  }

  private async reload(): Promise<void> {
    if (this.closed) return;
    const books = await this.options.shelf.listBooks();
    const entries = await Promise.all(
      books.map(async (book) => {
        try {
          return [book.id, await this.options.shelf.getSourceStatuses(book.id)] as const;
        } catch {
          return [book.id, [] as readonly LibrarySourceStatus[]] as const;
        }
      }),
    );
    if (this.closed) return;
    this.books = books;
    this.statuses = new Map(entries);
    const alive = new Set(books.map((b) => b.id));
    for (const key of [...this.draftChoices.keys()]) {
      if (!alive.has(key)) this.draftChoices.delete(key);
    }
    for (const book of books) {
      if (!this.draftChoices.has(book.id)) {
        this.draftChoices.set(book.id, initialLeafChoice(book));
      }
    }
    this.render();
  }

  private render(): void {
    clearChildren(this.el);
    const doc = this.el.ownerDocument;
    const header = this.el.appendChild(createDiv({ className: grindClass('library-header') }, doc));
    if (!this.el.closest('.dsh-grind-library-modal')) {
      header.appendChild(createEl('h3', { text: '资料书架' }, doc));
    } else {
      header.appendChild(createSpan({ text: `共 ${this.books.length} 份资料` }, doc));
    }
    this.controls.button(header, this, { text: '刷新', onClick: () => { void this.refresh(); } });

    const toolbar = this.el.appendChild(createDiv({ className: grindClass('library-toolbar') }, doc));
    this.controls.button(toolbar, this, {
      text: '导入当前笔记',
      cta: true,
      onClick: () =>
        this.enqueue(async () => {
          const result = await this.options.shelf.importCurrentNote();
          this.message = `已导入《${result.book.name}》`;
        }),
    });
    this.controls.button(toolbar, this, {
      text: '导入选区',
      onClick: () =>
        this.enqueue(async () => {
          const text = this.options.getSelectionText?.() ?? '';
          if (!text.trim()) {
            this.message = '请先在编辑器中选中一段文字';
            this.render();
            return;
          }
          const result = await this.options.shelf.importSelection({ text });
          this.message = `已导入选区《${result.book.name}》`;
        }),
    });
    this.controls.button(toolbar, this, {
      text: '导入多篇笔记',
      onClick: () =>
        this.enqueue(async () => {
          if (!this.options.pickNotes) {
            this.message = '当前视图未配置笔记选择器';
            this.render();
            return;
          }
          const paths = await this.options.pickNotes();
          if (paths.length === 0) return;
          const result = await this.options.shelf.importNotes(paths);
          this.message = `已导入 ${String(paths.length)} 篇笔记为《${result.book.name}》`;
        }),
    });
    this.controls.button(toolbar, this, {
      text: '导入文件夹',
      onClick: () =>
        this.enqueue(async () => {
          if (!this.options.pickFolder) {
            this.message = '当前视图未配置文件夹选择器';
            this.render();
            return;
          }
          const folder = await this.options.pickFolder();
          if (!folder) return;
          const result = await this.options.shelf.importFolder(folder);
          this.message = `已导入文件夹《${result.book.name}》`;
        }),
    });
    this.controls.button(toolbar, this, {
      text: '添加 Markdown/TXT',
      onClick: () =>
        this.enqueue(async () => {
          if (!this.options.pickFiles) {
            this.message = '当前视图未配置文件选择器';
            this.render();
            return;
          }
          const files = await this.options.pickFiles();
          if (files.length === 0) return;
          await this.options.shelf.importTextFiles(files);
          this.message = `已添加 ${String(files.length)} 份资料`;
        }),
    });

    if (this.message) {
      this.el.appendChild(createDiv({ className: grindClass('library-message'), text: this.message, attrs: { role: 'status' } }, doc));
    }

    const list = this.el.appendChild(createDiv({ className: grindClass('library-list') }, doc));
    if (this.books.length === 0) {
      list.appendChild(createDiv({ className: grindClass('library-empty'), text: '书架还是空的。可导入当前笔记、选区、多篇笔记或文件夹。' }, doc));
      return;
    }

    for (const book of this.books) {
      this.renderBookCard(list, book);
    }
  }

  private renderBookCard(parent: HTMLElement, book: LibraryBook): void {
    const doc = parent.ownerDocument;
    const card = parent.appendChild(createDiv({ className: grindClass('library-book'), attrs: { 'data-book-id': book.id } }, doc));
    const isOpen = this.expanded.has(book.id);
    const head = card.appendChild(createDiv({ className: grindClass('library-book-head') }, doc));
    const toggleBtn = head.appendChild(
      createEl(
        'button',
        { className: grindClass('library-book-toggle'), text: book.name, attrs: { type: 'button', 'aria-expanded': String(isOpen) } },
        doc,
      ),
    );
    toggleBtn.addEventListener('click', () => {
      if (this.expanded.has(book.id)) this.expanded.delete(book.id);
      else this.expanded.add(book.id);
      this.render();
    });

    const level1Count = book.chapters.filter((c) => c.level === 1).length || 1;
    head.appendChild(
      createSpan(
        { className: grindClass('library-book-meta'), text: ` · ${String(level1Count)} 章 · ${String(book.pages)} 段` },
        doc,
      ),
    );

    const statusRow = card.appendChild(createDiv({ className: grindClass('library-book-status') }, doc));
    const statuses = this.statuses.get(book.id) ?? [];
    const modified = statuses.some((s) => s.status === 'modified');
    const missing = statuses.some((s) => s.status === 'missing');
    if (missing) {
      statusRow.appendChild(createSpan({ className: grindClass('library-badge-missing'), text: '原笔记已移动或删除' }, doc));
    } else if (modified) {
      statusRow.appendChild(createSpan({ className: grindClass('library-badge-modified'), text: '原笔记已修改（书架内容保持快照）' }, doc));
    }

    if (book.tags.length > 0) {
      statusRow.appendChild(createSpan({ className: grindClass('library-tags'), text: ` 标签：${book.tags.join('、')}` }, doc));
    }

    const actions = card.appendChild(createDiv({ className: grindClass('library-book-actions') }, doc));
    if (book.origin || book.origins.length > 0) {
      this.controls.button(actions, this, {
        text: '打开原笔记',
        ariaLabel: `打开原笔记 ${book.name}`,
        onClick: () => {
          const origin = book.origin ?? book.origins[0];
          if (!origin) return;
          if (this.options.onOpenOrigin) {
            this.options.onOpenOrigin(origin.path, origin.heading);
            return;
          }
          void this.options.app.workspace.openLinkText(origin.linktext, '', false);
        },
      });
    }
    if (modified || missing) {
      this.controls.button(actions, this, {
        text: '导入最新版本',
        onClick: () =>
          this.enqueue(async () => {
            const result = await this.options.shelf.importNotes(book.origins.map((o) => o.path), {
              name: book.origins.length === 1 ? book.name : book.name,
            });
            this.message = result.existed ? '源笔记内容未变化' : `已导入新版本《${result.book.name}》，旧版本仍保留`;
          }),
      });
    }
    this.controls.button(actions, this, {
      text: '移出书架',
      destructive: true,
      onClick: () =>
        this.enqueue(async () => {
          if (this.options.confirmRemove && !(await this.options.confirmRemove(book))) return;
          await this.options.shelf.removeBook(book.id);
          this.message = `已将《${book.name}》移出书架，原笔记不受影响`;
        }),
    });

    if (!isOpen) return;
    const detail = card.appendChild(createDiv({ className: grindClass('library-book-detail') }, doc));
    const draft = this.draftChoices.get(book.id) ?? initialLeafChoice(book);
    const chosen = new Set(draft);

    const branchList = detail.appendChild(createDiv({ className: grindClass('library-chapters') }, doc));
    for (const branch of branchesOf(book.chapters)) {
      this.renderBranchCheckbox(branchList, book, branch.at, branch.chapter.title, branch.chapter.title, chosen, branch.subs.length > 0 ? tickedOf(branch, chosen) : undefined);
      for (const sub of branch.subs) {
        this.renderBranchCheckbox(branchList, book, sub.at, sub.chapter.title, `${sub.chapter.title}`, chosen, undefined, true);
      }
    }

    const pickBar = detail.appendChild(createDiv({ className: grindClass('library-pick-actions') }, doc));
    this.controls.button(pickBar, this, {
      text: '全选章节',
      onClick: () => {
        this.draftChoices.set(book.id, allLeaves(book.chapters));
        this.render();
      },
    });
    this.controls.button(pickBar, this, {
      text: '应用勾选',
      cta: true,
      onClick: () =>
        this.enqueue(async () => {
          const current = this.draftChoices.get(book.id) ?? initialLeafChoice(book);
          if (current.length === 0) {
            this.message = '至少勾选一个章节';
            this.render();
            return;
          }
          const picks = picksOf(book, current);
          const updated = await this.options.shelf.setPicks(book.id, picks);
          if (this.options.onApplySelection) {
            await this.options.onApplySelection(updated.id, picks);
          } else if (this.options.courseId) {
            const grants = await this.options.shelf.access.grantsFor(this.options.courseId);
            if (grants.some((g) => g.bookId === updated.id)) {
              await this.options.shelf.access.setBookPicks(this.options.courseId, updated.id, picks);
            }
          }
          this.message = `已更新《${updated.name}》的勾选范围`;
        }),
    });

    const previewEl = detail.appendChild(createDiv({ className: grindClass('library-preview') }, doc));
    const chosenSpans = picksOf(book, draft);
    void this.options.shelf
      .getPages(book.id)
      .then((pages) => {
        if (this.closed) return;
        const previewText = chosenSpans
          .slice(0, 3)
          .flatMap(([a, b]) => {
            const out: string[] = [];
            for (let no = a; no <= Math.min(b, a + 1) && no <= pages.length; no += 1) {
              const page = pages[no - 1];
              if (page) out.push(pageText(page));
            }
            return out;
          })
          .join('\n---\n');
        previewEl.replaceChildren(createEl('pre', { text: previewText }, doc));
      })
      .catch(() => undefined);
  }

  private renderBranchCheckbox(
    parent: HTMLElement,
    book: LibraryBook,
    at: number,
    title: string,
    label: string,
    chosen: Set<number>,
    state?: 'all' | 'some' | 'none',
    isSub = false,
  ): void {
    const doc = parent.ownerDocument;
    const row = parent.appendChild(
      createDiv({ className: isSub ? `${grindClass('library-chapter')} ${grindClass('library-subchapter')}` : grindClass('library-chapter') }, doc),
    );
    const id = `lib-ch-${book.id}-${String(at)}`;
    const input = createEl('input', { attrs: { type: 'checkbox', id, 'data-chapter-index': String(at) } }, doc);
    input.checked = isSub ? chosen.has(at) : (state ?? (chosen.has(at) ? 'all' : 'none')) !== 'none';
    input.indeterminate = state === 'some';
    input.addEventListener('change', () => {
      const next = toggled(book.chapters, [...chosen], at);
      this.draftChoices.set(book.id, next);
      this.render();
    });
    const labelEl = createEl('label', { text: label || title, attrs: { for: id } }, doc);
    row.appendChild(input);
    row.appendChild(labelEl);
  }
}

export class LibraryShelfModal extends Modal {
  private view: LibraryShelfComponent | null = null;
  private readonly shelfOptions: LibraryShelfViewOptions;

  constructor(app: App, options: LibraryShelfViewOptions) {
    super(app);
    this.shelfOptions = options;
  }

  override onOpen(): void {
    void super.onOpen();
    (this.modalEl ?? this.containerEl).classList.add('dsh-grind-root', 'dsh-grind-modal', 'dsh-grind-library-modal');
    this.setTitle?.('资料书架');
    clearChildren(this.contentEl);
    this.view = new LibraryShelfComponent(this.contentEl, this.shelfOptions);
    this.view.load();
  }

  whenIdle(): Promise<void> {
    return this.view?.whenIdle() ?? Promise.resolve();
  }

  override onClose(): void {
    this.view?.unload();
    this.view = null;
    clearChildren(this.contentEl);
    void super.onClose();
  }
}

function initialLeafChoice(book: LibraryBook): number[] {
  const leaves = allLeaves(book.chapters);
  return leaves.filter((at) => {
    const leaf = leaves.includes(at) ? leafRange(book, at) : null;
    if (!leaf) return false;
    return book.picks.some(([from, to]) => from <= leaf[1] && to >= leaf[0]);
  });
}

function leafRange(book: LibraryBook, at: number): Span | null {
  for (const branch of branchesOf(book.chapters)) {
    if (branch.at === at && branch.subs.length === 0) return [branch.chapter.from, branch.chapter.to];
    for (const sub of branch.subs) if (sub.at === at) return [sub.chapter.from, sub.chapter.to];
  }
  return null;
}
