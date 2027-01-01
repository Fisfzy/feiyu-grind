import { Component as ObsidianComponent } from 'obsidian';

import type { Title } from '../../core/model/book/textbook';
import type { Course } from '../../core/model/course/types';
import type { WebLocale } from '../../core/web/service';
import type { OnlineBookResult, TextbookService } from '../../core/web/textbook-service';
import type { ShellControlFactory } from '../shared/controls';
import { createShellControls } from '../shared/controls';
import { clearChildren, createDiv, createEl } from '../shared/dom';
import { BOOK_ACCESS_LABELS, BOOK_LEVEL_LABELS, BOOK_PACE_LABELS, type TextbookCopy, textbookCopy } from './webText';

export interface TextbookRecommendOptions {
  readonly service: TextbookService;
  readonly course: Course;
  readonly locale?: WebLocale | undefined;
  readonly controls?: ShellControlFactory | undefined;
  readonly onUseBook?: ((book: Title) => Promise<void> | void) | undefined;
}

/**
 * Textbook recommendation cards from the verified 155-title catalog plus opt-in online discovery.
 * Never downloads PDF files in the background; all links open externally with rel="noopener noreferrer".
 */
export class TextbookRecommendComponent extends ObsidianComponent {
  readonly el: HTMLElement;
  private readonly options: TextbookRecommendOptions;
  private readonly controls: ShellControlFactory;
  private readonly locale: WebLocale;
  private readonly copy: TextbookCopy;
  private readonly lifetime = new AbortController();
  private online: OnlineBookResult | undefined;
  private busy = false;
  private pending: Promise<void> = Promise.resolve();
  private closed = false;

  constructor(parentEl: HTMLElement, options: TextbookRecommendOptions) {
    super();
    this.options = options;
    this.controls = options.controls ?? createShellControls();
    this.locale = options.locale ?? options.course.locale;
    this.copy = textbookCopy(this.locale);
    this.el = parentEl.appendChild(createDiv({ className: 'dt2-book-desk' }, parentEl.ownerDocument));
  }

  override onload(): void {
    super.onload();
    this.render();
  }

  override onunload(): void {
    this.closed = true;
    this.lifetime.abort();
    super.onunload();
  }

  async whenIdle(): Promise<void> {
    await this.pending;
    await new Promise((resolve) => window.setTimeout(resolve, 0));
  }

  private render(): void {
    if (this.closed) return;
    clearChildren(this.el);
    const doc = this.el.ownerDocument;
    const selection = this.options.service.recommendLocal(this.options.course);
    const topic = selection.topic ?? '';
    const cards = selection.cards ?? [];
    const localeIndex = this.locale === 'zh' ? 0 : 1;

    this.el.appendChild(createEl('h2', { className: 'dt2-book-heading', text: this.copy.heading }, doc));
    if (cards.length === 0) {
      this.el.appendChild(createEl('p', { className: 'dt2-muted', text: this.copy.localEmpty }, doc));
    } else {
      const list = this.el.appendChild(createDiv({ className: 'dt2-biblios' }, doc));
      for (const [index, book] of cards.entries()) {
        list.appendChild(this.cardEl(book, index === 0, topic, selection.pace ?? 'start', localeIndex));
      }
    }

    this.el.appendChild(createEl('p', { className: 'dt2-muted', text: this.copy.noAutoDownload }, doc));

    const preview = this.options.service.previewOnline(this.options.course);
    if (preview) this.renderOnlineSearch(preview.query);
  }

  private renderOnlineSearch(query: string): void {
    const doc = this.el.ownerDocument;
    const section = this.el.appendChild(createDiv({ className: 'dt2-book-search' }, doc));
    const label = createEl('p', {}, doc);
    label.appendChild(doc.createTextNode(`${this.copy.searchUse} `));
    label.appendChild(createEl('bdi', { text: query }, doc));
    section.appendChild(label);

    const button = this.controls.button(section, this, {
      text: this.busy ? this.copy.searchingOnline : this.copy.searchOnline,
      className: 'dt2-btn',
      disabled: this.busy,
      onClick: () => this.runOnlineSearch(),
    });
    button.el.setAttribute('data-action', 'find-online');

    if (this.online) {
      this.el.appendChild(
        createEl('p', {
          className: this.online.status === 'failed' ? 'dt2-error' : 'dt2-muted',
          text: this.copy.statuses[this.online.status] ?? this.copy.statuses['failed']!,
          attrs: { role: 'status', 'data-search': this.online.status },
        }, doc),
      );
      if (this.online.books.length === 0) return;
      const list = createDiv({ className: 'dt2-biblios', attrs: { 'data-online': '' } }, doc);
      for (const book of this.online.books) {
        list.appendChild(this.cardEl(book, false, '', 'start', this.locale === 'zh' ? 0 : 1));
      }
      this.el.appendChild(list);
    }
  }

  private runOnlineSearch(): void {
    if (this.busy) return;
    this.busy = true;
    this.render();
    const run = this.options.service
      .onlineResult(this.options.course, true, this.lifetime.signal)
      .then((result) => {
        if (this.closed) return;
        this.online = result;
        this.busy = false;
        this.render();
      })
      .catch(() => {
        if (this.closed) return;
        this.online = { status: 'failed', books: [] };
        this.busy = false;
        this.render();
      });
    this.pending = Promise.all([this.pending, run]).then(() => undefined);
  }

  private cardEl(
    book: Title,
    first: boolean,
    topic: string,
    pace: string,
    i: number,
  ): HTMLElement {
    const doc = this.el.ownerDocument;
    const zh = this.locale === 'zh';
    const labels = BOOK_ACCESS_LABELS[this.locale];
    const levels = BOOK_LEVEL_LABELS[this.locale];
    const paces = BOOK_PACE_LABELS[this.locale];
    const chapter = topic ? book.chapters[topic]?.[i] : undefined;

    const card = createEl('article', { className: 'dt2-biblio', attrs: { 'data-title-id': book.id } }, doc);
    if (first) card.setAttribute('data-first', 'true');
    const accessText =
      book.access === 'download'
        ? book.format === 'PDF (chapter)'
          ? zh ? '分章免费 PDF' : 'Free chapter PDFs'
          : zh ? '免费 PDF' : 'Free PDF'
        : book.access === 'buy'
          ? zh ? '需购买或借阅' : 'Buy or borrow'
          : book.access === 'online'
            ? zh ? '免费在线阅读' : 'Free online'
            : zh ? '未确认可下载' : 'Download unconfirmed';
    const meta = card.appendChild(createDiv({ className: 'dt2-biblio-meta' }, doc));
    if (first) meta.appendChild(createEl('strong', { text: this.copy.best }, doc));
    const language = zh ? (book.language === 'zh' ? '中文' : '英文') : (book.language === 'zh' ? 'Chinese' : 'English');
    meta.append(`${language} · ${levels[book.level] ?? book.level} · ${accessText}`);
    card.appendChild(createEl('h3', { text: book.title }, doc));
    card.appendChild(createEl('p', { text: book.why[i] ?? '' }, doc));
    if (first && book.level !== 'unspecified') {
      card.appendChild(createEl('p', { className: 'dt2-biblio-needs', text: `${this.copy.before} · ${book.needs[i] ?? ''}` }, doc));
    }
    if (chapter) {
      card.appendChild(createEl('p', { className: 'dt2-biblio-start', text: `${paces[pace] ?? pace} · ${chapter}` }, doc));
    }

    const actions = createDiv({ className: 'dt2-biblio-actions' }, doc);
    actions.appendChild(
      createEl('a', {
        className: first ? 'dt2-btn dt2-btn-accent' : 'dt2-btn',
        text: `${labels[book.access] ?? this.copy.missing} ↗`,
        attrs: { href: book.url, target: '_blank', rel: 'noopener noreferrer' },
      }, doc),
    );
    if (book.access === 'download' && book.pdf) {
      const size = book.bytes ? ` · ${(book.bytes / 1e6).toFixed(1)} MB` : '';
      const pdfLabel = book.pdfChapter
        ? zh ? `第 ${book.pdfChapter} 章 PDF` : `Ch. ${book.pdfChapter} PDF`
        : 'PDF';
      actions.appendChild(createEl('a', { className: 'dt2-btn', text: `${pdfLabel}${size}`, attrs: { href: book.pdf, target: '_blank', rel: 'noopener noreferrer' } }, doc));
    }
    card.appendChild(actions);

    if (this.options.onUseBook) {
      this.controls.button(actions, this, {
        text: zh ? '用这本书' : 'Use this book',
        className: 'dt2-btn',
        onClick: () => {
          void Promise.resolve(this.options.onUseBook?.(book));
        },
      }).el.setAttribute('data-action', 'use-book');
    }

    const details = createEl('details', {}, doc);
    details.appendChild(createEl('summary', { text: zh ? '作者、先修要求和许可' : 'Author, prerequisites and license' }, doc));
    const dl = createEl('dl', {}, doc);
    const edition = book.edition ? (zh && /^\d+$/.test(book.edition) ? `第 ${book.edition} 版` : book.edition) : this.copy.missing;
    const rows: [string, string | number | null][] = [
      [this.copy.author, book.author],
      ...(book.title !== book.original ? [[this.copy.originalTitle, book.original] as [string, string]] : []),
      [this.copy.edition, edition],
      [this.copy.checked, book.checked],
      [this.copy.format, book.access === 'buy' ? this.copy.print : book.format],
      [this.copy.year, book.year],
      [book.pdfChapter ? this.copy.chapterPages : this.copy.pages, book.pages],
      [this.copy.audience, book.audience[i] ?? ''],
      [this.copy.needs, book.needs[i] ?? ''],
      [this.copy.caveat, book.caveat[i] ?? ''],
      [this.copy.source, book.source],
    ];
    for (const [name, value] of rows) {
      const pair = createDiv({}, doc);
      pair.appendChild(createEl('dt', { text: name }, doc));
      pair.appendChild(createEl('dd', { text: value === null ? this.copy.missing : String(value) }, doc));
      dl.appendChild(pair);
    }
    const licenseRow = createDiv({}, doc);
    licenseRow.appendChild(createEl('dt', { text: this.copy.license }, doc));
    const dd = createEl('dd', {}, doc);
    dd.appendChild(
      createEl('a', {
        text: book.license ?? (book.access === 'download' ? this.copy.licenseFreeUnknown : this.copy.licenseUnknown),
        attrs: { href: book.evidence, target: '_blank', rel: 'noopener noreferrer' },
      }, doc),
    );
    licenseRow.appendChild(dd);
    dl.appendChild(licenseRow);
    details.appendChild(dl);
    card.appendChild(details);
    return card;
  }
}
