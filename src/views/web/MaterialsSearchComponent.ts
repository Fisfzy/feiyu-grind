import { Component } from 'obsidian';

import type { Gathered, MaterialAdoption, MaterialOffer, Offered } from '../../core/web/materials';
import type { WebCourseService, WebLocale } from '../../core/web/service';
import type { DesignKit } from '../design/contracts';
import { createDiv, createEl, createSpan } from '../shared/dom';
import { webCopy } from './webText';

export type MaterialsService = Pick<WebCourseService, 'materialOffers' | 'searchMaterialsPaid' | 'addMaterial'>;

export interface MaterialsSearchOptions {
  readonly service?: MaterialsService | undefined;
  readonly locale?: WebLocale;
  readonly topic?: string;
  readonly kit?: Pick<DesignKit, 'createIcon'>;
  readonly onAdopt?: (result: MaterialAdoption, words: string) => void | Promise<void>;
  readonly onImporting?: (importing: boolean) => void;
  readonly has?: (url: string) => boolean;
  readonly slotsLeft?: () => number;
}

const selectable = (hit: Offered): boolean => hit.as === 'syllabus' || hit.file;

/** A preview is local. Only the search button confirms both queries and the optional model call. */
export class MaterialsSearchComponent extends Component {
  readonly el: HTMLElement;
  private readonly doc: Document;
  private readonly toggle: HTMLButtonElement;
  private readonly panel: HTMLElement;
  private readonly field: HTMLInputElement;
  private readonly content: HTMLElement;
  private readonly lifetime = new AbortController();
  private readonly selected = new Set<string>();
  private readonly added = new Set<string>();
  private locale: WebLocale;
  private edited = false;
  private open = false;
  private locked = false;
  private version = 0;
  private offer?: MaterialOffer | undefined;
  private results?: Gathered | undefined;
  private busy: 'search' | 'add' | undefined;
  private error = '';

  constructor(parent: HTMLElement, private readonly options: MaterialsSearchOptions) {
    super();
    this.locale = options.locale ?? 'zh';
    const doc = this.doc = parent.ownerDocument;
    this.el = parent.appendChild(createDiv({ className: 'dt2-web' }, doc));
    const row = this.el.appendChild(createDiv({ className: 'dt2-papers-put' }, doc));
    this.toggle = this.button(row, 'find-open', '', 'dt2-btn-quiet');
    this.panel = createDiv({ className: 'dt2-web-panel', attrs: { 'data-dt2-find-panel': '' } }, doc);
    this.panel.appendChild(createEl('small', {}, doc));
    const ask = this.panel.appendChild(createDiv({ className: 'dt2-web-ask' }, doc));
    this.field = ask.appendChild(createEl('input', {
      className: 'dt2-input', attrs: { type: 'text', inputmode: 'search', maxlength: '120', 'data-dt2-input': 'find' },
    }, doc));
    this.field.value = (options.topic ?? '').slice(0, 60);
    this.content = this.panel.appendChild(createDiv({ className: 'dt2-web-content' }, doc));
  }

  override onload(): void {
    this.registerDomEvent(this.field, 'input', () => {
      this.edited = true;
      this.preview();
    });
    this.registerDomEvent(this.field, 'keydown', event => {
      if (event.key !== 'Enter' || event.isComposing) return;
      event.preventDefault();
      event.stopPropagation();
    });
    this.registerDomEvent(this.el, 'click', event => {
      const action = (event.target as Element).closest('button')?.dataset.dt2Action;
      if (this.locked || this.busy === 'add') return;
      if (action === 'find-open') {
        this.open = !this.open;
        if (this.open && !this.offer) this.preview();
        else this.render();
        if (this.open) this.field.focus();
      } else if (action === 'find-search') void this.search();
      else if (action === 'find-add') void this.add();
    });
    this.registerDomEvent(this.content, 'change', event => {
      const input = event.target as HTMLInputElement;
      const id = input.dataset.dt2Find;
      if (!id || input.disabled) return;
      if (input.checked) this.selected.add(id);
      else this.selected.delete(id);
      this.syncSelection();
    });
    this.render();
  }

  override onunload(): void {
    this.lifetime.abort();
    this.el.remove();
  }

  update(topic: string, locale: WebLocale, locked: boolean): void {
    const value = this.edited ? this.field.value : topic.slice(0, 60);
    this.locked = locked;
    if (this.locale !== locale || this.field.value !== value) {
      this.locale = locale;
      this.field.value = value;
      this.preview();
    } else {
      this.toggle.disabled = locked || this.busy === 'add';
      this.field.disabled = this.toggle.disabled;
      this.syncSelection();
    }
  }

  private preview(): void {
    const version = ++this.version;
    this.offer = undefined;
    this.results = undefined;
    this.error = '';
    this.selected.clear();
    if (this.busy === 'search') this.busy = undefined;
    this.render();
    const { service } = this.options;
    if (!this.open || !service) return;
    void service.materialOffers(this.field.value.trim(), this.locale).then(offer => {
      if (this.version !== version || this.lifetime.signal.aborted) return;
      this.offer = offer;
      this.render();
    }, () => {
      if (this.version !== version || this.lifetime.signal.aborted) return;
      this.error = webCopy(this.locale).offline;
      this.render();
    });
  }

  private async search(): Promise<void> {
    const { service } = this.options;
    if (!service || this.busy || !this.offer?.direct || this.offer.queries.length !== 2 || this.results?.missed.length === 0) return;
    const version = this.version;
    this.error = '';
    this.busy = 'search';
    this.render();
    try {
      const result = await service.searchMaterialsPaid({ words: this.field.value.trim(), locale: this.locale }, { confirmed: true });
      if (version === this.version) this.results = result;
    } catch (error) {
      if (version === this.version) this.error = this.message(error);
    } finally {
      if (version === this.version) {
        this.busy = undefined;
        this.render();
      }
    }
  }

  private message(error: unknown): string {
    const copy = webCopy(this.locale);
    const raw = error instanceof Error && 'code' in error ? String(error.code) : '';
    const code = raw.startsWith('web-') ? raw : 'ds-' + raw;
    return code === 'ds-refused' ? copy.refused : copy.trouble[code] ?? copy.trouble['ds-failed']!;
  }

  private has(url: string): boolean {
    return this.options.has?.(url) ?? this.added.has(url);
  }

  private chosen(): Offered[] {
    return this.results?.hits.filter(hit => selectable(hit) && this.selected.has(hit.id) && !this.has(hit.url)) ?? [];
  }

  private async add(): Promise<void> {
    const { service, onImporting, onAdopt, slotsLeft } = this.options;
    const chosen = this.chosen();
    if (!service || this.busy || !chosen.length || chosen.length > (slotsLeft?.() ?? Infinity)) return;
    const { signal } = this.lifetime;
    const words = this.field.value.trim();
    this.busy = 'add';
    this.error = '';
    onImporting?.(true);
    this.render();
    try {
      for (const hit of chosen) {
        if (signal.aborted || slotsLeft?.() === 0) break;
        try {
          const item = await service.addMaterial({ hit: hit.id, as: hit.as }, { signal });
          if (signal.aborted) return;
          await onAdopt?.(item, words);
          this.added.add(hit.url);
          this.selected.delete(hit.id);
        } catch (error) {
          this.error = this.message(error);
        }
      }
      if (!this.error) this.open = false;
    } finally {
      this.busy = undefined;
      onImporting?.(false);
      this.render();
    }
  }

  private button(parent: HTMLElement, action: string, text: string, style = ''): HTMLButtonElement {
    return parent.appendChild(createEl('button', {
      text, className: ('dt2-btn ' + style).trim(), attrs: { type: 'button', 'data-dt2-action': action, 'data-action': action },
    }, this.doc));
  }

  private render(): void {
    if (this.lifetime.signal.aborted) return;
    const { doc, content, offer, results } = this;
    const web = webCopy(this.locale);
    const copy = web.find;
    this.toggle.textContent = copy.open;
    if (this.options.kit) this.toggle.prepend(this.options.kit.createIcon(doc, 'search', 18));
    this.toggle.setAttribute('aria-expanded', String(this.open));
    this.toggle.disabled = this.locked || this.busy === 'add';
    this.el.toggleAttribute('data-open', this.open);
    if (!this.open) {
      this.panel.remove();
      return;
    }
    if (!this.panel.parentElement) this.el.appendChild(this.panel);
    this.panel.firstElementChild!.textContent = copy.lead;
    this.field.placeholder = copy.ask;
    this.field.setAttribute('aria-label', copy.ask);
    this.field.disabled = this.toggle.disabled;
    content.replaceChildren();
    if (!this.options.service || (offer?.queries.length && !offer.direct)) {
      content.appendChild(createEl('small', { text: web.offline }, doc));
    } else if (offer?.queries.length === 2) {
      const paid = content.appendChild(createDiv({ className: 'dt2-web-paid' }, doc));
      this.button(paid, 'find-search', this.busy === 'search' ? copy.searching : copy.search);
      const cost = paid.appendChild(createEl('p', { attrs: { 'data-dt2-cost': '', 'data-cost': '' } }, doc));
      cost.append(createEl('b', { text: copy.cost }, doc), ' ' + copy.sends + ' ');
      offer.queries.forEach((query, index) => {
        if (index) cost.append(' / ');
        cost.appendChild(createEl('bdi', { text: query }, doc));
      });
    }
    if (this.error) content.appendChild(createEl('p', { className: 'dt2-error', text: this.error, attrs: { role: 'alert' } }, doc));
    if (results) {
      if (!results.picked) content.appendChild(createEl('small', { text: copy.unpicked, attrs: { role: 'status' } }, doc));
      for (const as of ['syllabus', 'exam'] as const) {
        const section = content.appendChild(createEl('section', { attrs: { 'data-dt2-found': as, 'aria-live': 'polite' } }, doc));
        section.appendChild(createEl('h4', { text: copy.kinds[as] }, doc));
        const hits = results.hits.filter(hit => hit.as === as);
        if (hits.length === 0) section.appendChild(createEl('small', { text: results.missed.includes(as) ? copy.missed[as] : copy.none[as] }, doc));
        else {
          const list = section.appendChild(createEl('ul', {}, doc));
          for (const hit of hits) {
            const facts = [new URL(hit.url).hostname, hit.date, hit.file && 'PDF'].filter(Boolean).join(' · ');
            this.row(list, hit.title, hit.url, facts, hit);
          }
        }
      }
      if (results.hits.some(selectable)) {
        const actions = content.appendChild(createDiv({ className: 'dt2-folder-actions' }, doc));
        this.button(actions, 'find-add', '', 'dt2-btn-tint');
        actions.appendChild(createEl('small', { text: copy.full }, doc));
      }
    }
    if (offer?.books.length) {
      const section = content.appendChild(createEl('section', {}, doc));
      section.appendChild(createEl('h4', { text: copy.books }, doc)).appendChild(createEl('small', { text: copy.checked }, doc));
      const list = section.appendChild(createEl('ul', {}, doc));
      for (const book of offer.books) this.row(list, book.title, book.url, [book.author, copy.access[book.access]].filter(Boolean).join(' · '));
    }
    this.syncSelection();
  }

  private row(list: HTMLElement, title: string, url: string, facts: string, hit?: Offered): void {
    const web = webCopy(this.locale);
    const doc = this.doc;
    const row = list.appendChild(createEl('li', { className: 'dt2-web-item' }, doc));
    const info = createDiv({}, doc);
    info.append(createEl('b', { text: title }, doc), createEl('small', { text: facts }, doc));
    const about = hit && (selectable(hit) ? hit.about : web.find.page);
    if (about) info.appendChild(createEl('p', { text: about }, doc));
    if (hit && selectable(hit)) {
      const label = row.appendChild(createEl('label', { className: 'dt2-toc-row' }, doc));
      label.append(
        createEl('input', { attrs: { type: 'checkbox', 'aria-label': title, 'data-dt2-find': hit.id } }, doc),
        createEl('i', { className: 'dt2-toc-box', attrs: { 'aria-hidden': 'true' } }, doc), info,
      );
    } else row.appendChild(info);
    const links = row.appendChild(createSpan({}, doc));
    if (hit && selectable(hit)) links.appendChild(createEl('small', { text: web.taken }, doc));
    links.appendChild(createEl('a', { text: web.look + ' ↗', attrs: { href: url, target: '_blank', rel: 'noopener noreferrer' } }, doc));
  }

  private syncSelection(): void {
    if (!this.open) return;
    const pending = this.locked || !!this.busy;
    const search = this.content.querySelector<HTMLButtonElement>('[data-dt2-action="find-search"]');
    if (search) search.disabled = pending || this.results?.missed.length === 0;
    const count = this.chosen().length;
    const left = this.options.slotsLeft?.() ?? Infinity;
    for (const input of this.content.querySelectorAll<HTMLInputElement>('input[data-dt2-find]')) {
      const hit = this.results?.hits.find(one => one.id === input.dataset.dt2Find);
      if (!hit) continue;
      const had = this.has(hit.url);
      input.checked = had || this.selected.has(hit.id);
      input.disabled = pending || had || (!input.checked && count >= left);
      const label = input.parentElement!;
      label.dataset.ticked = input.checked ? 'all' : 'none';
      label.toggleAttribute('data-disabled', input.disabled);
      label.querySelector('i')!.textContent = input.checked ? '✓' : '';
      label.nextElementSibling!.querySelector('small')!.hidden = !had;
    }
    const button = this.content.querySelector<HTMLButtonElement>('[data-dt2-action="find-add"]');
    if (button) {
      button.disabled = pending || count === 0 || count > left;
      button.textContent = webCopy(this.locale).find.add(count);
      button.parentElement!.querySelector('small')!.hidden = count < left;
    }
  }
}
