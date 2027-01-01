import { Component as ObsidianComponent } from 'obsidian';

import type { CourseOffer, CourseOffers, SearchHitSummary, WebAdoption, WebLocale } from '../../core/web/service';
import type { WebCourseService } from '../../core/web/service';
import type { ButtonControl, ShellControlFactory } from '../shared/controls';
import { createShellControls } from '../shared/controls';
import { clearChildren, createDiv, createEl, createSpan, grindClass } from '../shared/dom';
import { type WebCopy,webCopy } from './webText';

/** Like a URL, not a bare subject such as "C++", "node.js" or "6.824". */
export const isLink = (text: string): boolean =>
  /^https?:\/\/\S+\.\S+$/i.test(text.trim()) ||
  /^[\w-]+(\.[\w-]+)*\.(com|org|net|edu|cn|io|wiki|dev|ai|uk|jp|de|fr|ch|tw|hk|me|info)(\/\S*)?$/i.test(text.trim());

/** Extract a URL from shared app snippets such as "【课名】 https://…". */
export const linkIn = (text: string): string | undefined =>
  isLink(text)
    ? text.trim()
    : /https?:\/\/[^\s<>"'“”‘’（）【】，。；]+\.[^\s<>"'“”‘’（）【】，。；]+/i.exec(text)?.[0];

const hostOf = (url: string): string => {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
};

const WAIT = 260;

export interface WebCoursesOptions {
  readonly service: WebCourseService;
  readonly locale?: WebLocale | undefined;
  readonly topic?: string | undefined;
  readonly startOpen?: boolean | undefined;
  readonly controls?: ShellControlFactory | undefined;
  readonly onAdopt?: ((result: WebAdoption) => Promise<void> | void) | undefined;
}

interface PendingTrouble {
  readonly url: string;
  readonly code: string;
  readonly direct: boolean;
  readonly paidTried: boolean;
}

/**
 * Native Obsidian panel for learning from public web pages and online courses.
 * - Free guide matches and direct URL reads never trigger paid endpoints.
 * - Paid search and paid fetch buttons always sit next to their price and exact query/URL,
 *   and only run on explicit click. Typing new words invalidates old results immediately.
 */
export class WebCoursesComponent extends ObsidianComponent {
  readonly el: HTMLElement;
  readonly adopted: WebAdoption[] = [];
  private readonly options: WebCoursesOptions;
  private readonly controls: ShellControlFactory;
  private readonly locale: WebLocale;
  private readonly copy: WebCopy;
  private readonly lifetime = new AbortController();
  private open: boolean;
  private typed: string | undefined;
  private offer: { text: string; locale: WebLocale; value: CourseOffers } | undefined;
  private directKnown = false;
  private directChecked = false;
  private found: { query: string; hits: readonly SearchHitSummary[] } | undefined;
  private busy: 'idle' | 'search' | 'add' = 'idle';
  private errorCode: string | undefined;
  private trouble: PendingTrouble | undefined;
  private timer: number | undefined;
  private offerToken = 0;
  private pending: Promise<void> = Promise.resolve();
  private closed = false;
  private contentEl: HTMLElement | undefined;
  private readButton: ButtonControl | undefined;

  constructor(parentEl: HTMLElement, options: WebCoursesOptions) {
    super();
    this.options = options;
    this.controls = options.controls ?? createShellControls();
    this.locale = options.locale ?? 'zh';
    this.copy = webCopy(this.locale);
    this.open = options.startOpen ?? false;
    this.el = parentEl.appendChild(createDiv({ className: grindClass('web') }, parentEl.ownerDocument));
  }

  get topicText(): string {
    return this.typed ?? (this.options.topic ?? '').slice(0, 60);
  }

  override onload(): void {
    super.onload();
    this.renderShell();
    if (this.open) this.scheduleOffers(0);
  }

  override onunload(): void {
    this.closed = true;
    this.lifetime.abort();
    if (this.timer !== undefined) window.clearTimeout(this.timer);
    this.timer = undefined;
    super.onunload();
  }

  async whenIdle(): Promise<void> {
    let last: Promise<void>;
    do {
      last = this.pending;
      await last;
      await new Promise((resolve) => window.setTimeout(resolve, 0));
    } while (last !== this.pending);
  }

  private track(work: Promise<void>): void {
    const run = work.catch((error: unknown) => {
      if (this.closed || this.lifetime.signal.aborted) return;
      this.errorCode = this.errorCodeOf(error);
      this.busy = 'idle';
      this.renderContent();
    });
    this.pending = Promise.all([this.pending, run]).then(() => undefined);
  }

  private errorCodeOf(error: unknown): string {
    if (typeof error === 'object' && error !== null && 'code' in error) {
      const code = String((error).code);
      if (error instanceof Error && error.name === 'DeepSeekError') return `ds-${code}`;
      return code;
    }
    return 'failed';
  }

  private renderShell(): void {
    clearChildren(this.el);
    this.contentEl = undefined;
    this.readButton = undefined;
    const header = createDiv({ className: grindClass('web-header') }, this.el.ownerDocument);
    this.el.appendChild(header);
    this.controls.button(header, this, {
      text: this.copy.open,
      className: grindClass('web-toggle'),
      onClick: () => {
        this.open = !this.open;
        this.offer = undefined;
        this.renderShell();
        if (this.open) this.scheduleOffers(0);
      },
    });
    header.querySelector('button')?.setAttribute('data-action', 'web-open');
    header.querySelector('button')?.setAttribute('aria-expanded', String(this.open));

    if (!this.open) return;
    const panel = createDiv({ className: grindClass('web-panel'), attrs: { 'data-dsh-web': '' } }, this.el.ownerDocument);
    this.el.appendChild(panel);
    const askRow = createDiv({ className: grindClass('web-ask') }, this.el.ownerDocument);
    panel.appendChild(askRow);
    const input = this.controls.text(askRow, this, {
      value: this.topicText,
      placeholder: this.copy.ask,
      ariaLabel: this.copy.ask,
      onChange: (value) => {
        this.typed = value;
        if (this.busy !== 'search') this.busy = 'idle';
        this.errorCode = undefined;
        this.trouble = undefined;
        // Invalidate previous query's results and price hint synchronously before debounce.
        this.offer = undefined;
        this.renderContent();
        this.scheduleOffers(WAIT);
      },
    });
    input.el.maxLength = 400;
    input.el.setAttribute('data-input', 'web');

    const readButton = this.controls.button(askRow, this, {
      text: this.copy.read,
      cta: true,
      className: grindClass('web-read'),
      onClick: () => this.startUrlRead(this.topicText),
    });
    readButton.el.setAttribute('data-action', 'web-read');
    this.readButton = readButton;
    this.contentEl = createDiv({ className: grindClass('web-content') }, this.el.ownerDocument);
    panel.appendChild(this.contentEl);
    this.renderContent();
  }

  private scheduleOffers(delay: number): void {
    if (this.timer !== undefined) window.clearTimeout(this.timer);
    const text = this.topicText;
    const token = (this.offerToken += 1);
    if (!this.open || linkIn(text) !== undefined) {
      // Still resolve `direct` availability locally (SecretStorage lookup, zero network) for paid retry hints.
      const tokenLocal = token;
      void this.options.service.offers('', this.locale).then((offer) => {
        if (!this.closed && tokenLocal === this.offerToken) {
          this.directKnown = offer.direct;
          this.directChecked = true;
          this.renderContent();
        }
      }).catch(() => undefined);
      this.renderContent();
      return;
    }
    this.timer = window.setTimeout(() => {
      const run = this.options.service
        .offers(text, this.locale)
        .then((value) => {
          if (this.closed || token !== this.offerToken || this.topicText !== text) return;
          this.offer = { text, locale: this.locale, value };
          this.directKnown = value.direct;
          this.directChecked = true;
          this.renderContent();
        })
        .catch(() => undefined);
      this.track(run);
    }, delay);
  }

  private matchingOffer(): CourseOffers | undefined {
    if (this.offer && this.offer.text === this.topicText && this.offer.locale === this.locale) return this.offer.value;
    return undefined;
  }

  private renderContent(): void {
    const content = this.contentEl;
    if (!content || this.closed) return;
    clearChildren(content);
    const doc = this.el.ownerDocument;
    const text = this.topicText;
    const extracted = linkIn(text);
    const link = extracted !== undefined;
    const offer = this.matchingOffer();

    if (this.readButton) this.readButton.el.hidden = !link;
    if (link) {
      content.appendChild(createEl('small', { text: this.copy.free }, doc));
      if (this.directChecked && !this.directKnown) content.appendChild(createEl('small', { className: grindClass('web-offline'), text: ` ${this.copy.offline}` }, doc));
    } else {
      content.appendChild(createEl('small', { text: this.copy.free }, doc));
      if (offer && offer.courses.length > 0) this.renderGuideCourses(content, offer.courses);
      if (offer && offer.query !== undefined) {
        if (offer.direct) this.renderPaidSearchBox(content, offer.query);
        else content.appendChild(createEl('small', { text: this.copy.offline }, doc));
      } else if (offer && !offer.direct) {
        content.appendChild(createEl('small', { text: this.copy.offline }, doc));
      }
      if (this.found && offer && this.found.query === offer.query) this.renderHits(content, this.found.hits);
    }

    if (this.errorCode) {
      const said = this.errorCode === 'ds-refused' ? this.copy.refused : this.copy.trouble[this.errorCode] ?? this.copy.trouble['ds-failed']!;
      const alert = createEl('p', { className: `dsh-grind-error ${grindClass('web-error')}`, text: said, attrs: { role: 'alert' } }, doc);
      content.appendChild(alert);
    }

    if (this.trouble) this.renderTroubleRetry(content, this.trouble);

    if (this.adopted.length > 0) {
      const last = this.adopted[this.adopted.length - 1]!;
      const summary = createDiv({ className: grindClass('web-adopted'), attrs: { 'data-source': '' } }, doc);
      summary.appendChild(
        createSpan({
          text: `${this.copy.pages(last.site.parts.length)}${last.site.by === 'deepseek' ? ` · ${this.copy.paid}` : ` · ${this.copy.directBy}`} · ${last.book.pages} ${this.locale === 'zh' ? '段' : 'parts'}`,
        }, doc),
      );
      summary.appendChild(createEl('a', {
        text: last.site.url,
        attrs: { href: last.site.url, target: '_blank', rel: 'noopener noreferrer' },
      }, doc));
      content.appendChild(summary);
    }
  }

  private renderGuideCourses(parent: HTMLElement, courses: readonly CourseOffer[]): void {
    const doc = this.el.ownerDocument;
    const section = createEl('section', { className: grindClass('web-guide') }, doc);
    const heading = createEl('h4', { text: `${this.copy.guide} ` }, doc);
    heading.appendChild(createEl('a', { text: `${this.copy.guideFrom} ↗`, attrs: { href: 'https://csdiy.wiki', target: '_blank', rel: 'noopener noreferrer' } }, doc));
    section.appendChild(heading);
    const list = createEl('ul', {}, doc);
    for (const course of courses) {
      this.renderItem(list, {
        title: course.title,
        facts: this.copy.facts(course),
        ...(course.need ? { about: this.copy.need(course.need) } : {}),
        url: course.site || course.page,
        ...(course.site ? { onTake: () => this.startCourseTake(course) } : {}),
      });
    }
    section.appendChild(list);
    parent.appendChild(section);
  }

  private renderPaidSearchBox(parent: HTMLElement, query: string): void {
    const doc = this.el.ownerDocument;
    const box = createDiv({ className: grindClass('web-paid-box') }, doc);
    const hits = this.found && this.found.query === query ? this.found.hits : undefined;
    const searching = this.busy === 'search';
    const button = this.controls.button(box, this, {
      text: searching ? this.copy.searching : this.copy.search,
      className: grindClass('web-search'),
      disabled: searching || hits !== undefined,
      onClick: () => this.startPaidSearch(),
    });
    button.el.setAttribute('data-action', 'web-search');
    const cost = createEl('p', { className: grindClass('web-cost'), attrs: { 'data-cost': '' } }, doc);
    cost.appendChild(createEl('b', { text: this.copy.cost }, doc));
    cost.appendChild(doc.createTextNode(` ${this.copy.sends} `));
    cost.appendChild(createEl('bdi', { text: query }, doc));
    box.appendChild(cost);
    parent.appendChild(box);
  }

  private renderHits(parent: HTMLElement, hits: readonly SearchHitSummary[]): void {
    const doc = this.el.ownerDocument;
    const section = createEl('section', { className: grindClass('web-hits'), attrs: { 'aria-live': 'polite' } }, doc);
    section.appendChild(createEl('h4', { text: hits.length > 0 ? this.copy.hits : this.copy.empty }, doc));
    const list = createEl('ul', {}, doc);
    for (const hit of hits) {
      this.renderItem(list, {
        title: hit.title,
        facts: [hostOf(hit.url), hit.date].filter(Boolean).join(' · '),
        about: hit.about,
        url: hit.url,
        onTake: () => this.runAdd({ hit: hit.id }, false, hit.url),
      });
    }
    section.appendChild(list);
    parent.appendChild(section);
  }

  private renderItem(
    list: HTMLElement,
    item: { title: string; facts: string; about?: string | undefined; url: string; onTake?: (() => void) | undefined },
  ): void {
    const doc = this.el.ownerDocument;
    const li = createEl('li', { className: grindClass('web-item') }, doc);
    const info = createDiv({}, doc);
    info.appendChild(createEl('b', { text: item.title }, doc));
    if (item.facts) info.appendChild(createEl('small', { text: item.facts }, doc));
    if (item.about) info.appendChild(createEl('p', { text: item.about }, doc));
    li.appendChild(info);
    const actions = createSpan({}, doc);
    actions.appendChild(createEl('a', { text: `${this.copy.look} ↗`, attrs: { href: item.url, target: '_blank', rel: 'noopener noreferrer' } }, doc));
    if (item.onTake) {
      const already = this.adopted.some((entry) => entry.site.url === item.url);
      this.controls
        .button(actions, this, {
          text: already ? this.copy.taken : this.copy.take,
          className: grindClass('web-take'),
          disabled: already || this.busy === 'add',
          onClick: item.onTake,
        })
        .el.setAttribute('data-action', 'take-web');
    }
    li.appendChild(actions);
    list.appendChild(li);
  }

  private renderTroubleRetry(parent: HTMLElement, trouble: PendingTrouble): void {
    if (trouble.code !== 'web-thin' && trouble.code !== 'web-closed' && trouble.code !== 'web-pdf' && !trouble.code.startsWith('ds-')) return;
    const doc = this.el.ownerDocument;
    const wrap = createDiv({ className: grindClass('web-retry') }, doc);
    wrap.appendChild(createSpan({ text: `${this.copy.pdf} ` }, doc));
    if (!trouble.paidTried && trouble.direct) {
      this.controls
        .button(wrap, this, {
          text: this.copy.again,
          className: grindClass('web-paid'),
          disabled: this.busy !== 'idle',
          onClick: () => this.startPaidRead(trouble.url),
        })
        .el.setAttribute('data-action', 'web-paid');
      wrap.appendChild(doc.createTextNode(' '));
    } else if (!trouble.paidTried) {
      wrap.appendChild(createSpan({ text: this.copy.offline }, doc));
    }
    wrap.appendChild(createEl('bdi', { text: trouble.url }, doc));
    parent.appendChild(wrap);
  }

  private startPaidSearch(): void {
    const offer = this.matchingOffer();
    if (!offer?.direct || offer.query === undefined || this.busy === 'search') return;
    if (this.found?.query === offer.query) return;
    const text = this.topicText;
    const locale = this.locale;
    this.busy = 'search';
    this.errorCode = undefined;
    this.renderContent();
    this.track(
      this.options.service
        .searchPaid({ words: text, locale }, { confirmed: true })
        .then((result) => {
          if (this.closed) return;
          this.busy = 'idle';
          this.found = { query: result.query, hits: result.hits };
          this.renderContent();
        })
        .catch((error: unknown) => {
          if (this.closed) return;
          this.busy = 'idle';
          this.errorCode = this.errorCodeOf(error);
          this.renderContent();
        }),
    );
  }

  private startUrlRead(raw: string): void {
    const link = linkIn(raw) ?? raw.trim();
    this.runAdd({ url: link }, false, /^https?:\/\//i.test(link) ? link : `https://${link}`);
  }

  private startCourseTake(course: CourseOffer): void {
    const url = course.site || course.page;
    this.runAdd({ course: course.id, locale: this.locale }, false, url);
  }

  private runAdd(input: Record<string, unknown>, paid: boolean, fallbackUrl: string): void {
    if (this.busy === 'add') return;
    this.busy = 'add';
    this.errorCode = undefined;
    this.renderContent();
    this.track(
      this.options.service
        .add(input, { confirmed: paid, signal: this.lifetime.signal })
        .then(async (adoption) => {
          if (this.closed) return;
          this.busy = 'idle';
          this.adopted.push(adoption);
          this.trouble = undefined;
          this.errorCode = undefined;
          this.renderContent();
          await this.options.onAdopt?.(adoption);
        })
        .catch((error: unknown) => {
          if (this.closed || this.lifetime.signal.aborted) return;
          this.busy = 'idle';
          const code = this.errorCodeOf(error);
          this.errorCode = code;
          const url = input.url && typeof input.url === 'string' ? input.url : fallbackUrl;
          this.trouble = {
            url,
            code,
            direct: this.directKnown || this.matchingOffer()?.direct === true,
            paidTried: paid,
          };
          this.renderContent();
        }),
    );
  }

  private startPaidRead(url: string): void {
    this.runAdd({ url, paid: true }, true, url);
  }
}
