import { z } from 'zod';

import type { LibraryShelf } from '../library/LibraryShelf';
import type { BookPage, CourseBook, Span } from '../model/book/types';
import { coursesFor, siteOfCourse } from './courses';
import { DeepSeekError, type DeepSeekWeb, type Hit } from './deepseek';
import type { Ask, Gathered, MaterialAdoption, MaterialOffer } from './materials';
import { booksFor, bring, gather, queriesOf, WANTS } from './materials';
import { plainPage, sizeOf, THIN } from './page';
import type { bytesAt } from './public-web';
import { linkOf, type Reader, readSite, type Site, SiteError } from './site';
import { webBook } from './web-book';

const Locale = z.enum(['zh', 'en']);
const Words = z.string().trim().min(2).max(120);
const Search = z.strictObject({ words: Words, locale: Locale });
const Material = z.strictObject({ hit: z.string().max(40), as: z.enum(WANTS) });
const Add = z.union([
  z.strictObject({ url: z.string().trim().min(4).max(2000), paid: z.literal(true).optional() }),
  z.strictObject({ hit: z.string().max(40) }),
  z.strictObject({ course: z.string().max(200), locale: Locale }),
]);

const KEEP_MS = 10 * 60_000;
const KEEP = 12;
const SHOWN = 6;
const ABOUT = 160;

export type WebLocale = z.infer<typeof Locale>;
export type AddWebInput = z.infer<typeof Add>;

export interface SearchHitSummary {
  readonly id: string;
  readonly title: string;
  readonly url: string;
  readonly about: string;
  readonly date?: string;
}

export interface CourseOffer {
  readonly id: string;
  readonly title: string;
  readonly school: string;
  readonly need: string;
  readonly hard: number;
  readonly hours: string;
  readonly site: string;
  readonly page: string;
}

export interface CourseOffers {
  readonly courses: readonly CourseOffer[];
  readonly direct: boolean;
  readonly query?: string;
}

export interface WebSearchResult {
  readonly query: string;
  readonly hits: readonly SearchHitSummary[];
}

export interface WebAdoption {
  readonly site: Site;
  readonly book: ReturnType<typeof webBook>['book'];
  readonly pages: readonly BookPage[];
  readonly markdown: string;
  readonly courseBook: CourseBook;
  readonly libraryBookId?: string;
}

export interface ConfirmOptions {
  /** Must be explicitly true from a user action that was shown the price. */
  readonly confirmed?: boolean;
  readonly signal?: AbortSignal;
}

export type WebDispatchReply = {
  readonly status: number;
  readonly body: { readonly ok: boolean } & Record<string, unknown>;
};

/** 真正发出去的那句。界面上照原样给他看。 */
export const queryOf = (words: string, locale: WebLocale): string =>
  `${words.replace(/\s+/g, ' ').trim()} ${locale === 'zh' ? '课程 大纲 讲义' : 'course syllabus lecture notes'}`;

export class WebInputError extends Error {
  constructor(readonly code: 'invalid-input' | 'confirmation-required' = 'invalid-input') {
    super(code);
    this.name = 'WebInputError';
  }
}

/** Build plain-text Markdown with explicit provenance so persisted Vault notes keep the source URL. */
export function siteMarkdown(site: Site): string {
  const origin = site.by === 'deepseek' ? 'DeepSeek 付费读取' : '公开网页直连';
  const lines: string[] = [`# ${site.title}`, '', `> 来源：${site.url}（${origin}，读取 ${site.parts.length} 个网页）`, ''];
  for (const part of site.parts) {
    lines.push(`# ${part.title}`, '', `> 网页：${part.url}`, '');
    for (const row of part.rows) {
      if (row.level !== undefined) lines.push(`${'#'.repeat(Math.min(6, row.level + 1))} ${row.text}`, '');
      else lines.push(row.text, '');
    }
  }
  return lines.join('\n').trimEnd() + '\n';
}

function toCourseBook(book: ReturnType<typeof webBook>['book'], id?: string): CourseBook {
  const pages = book.pages;
  const picks: Span[] = [[1, Math.max(1, pages)]];
  return {
    id: id ?? book.id,
    name: book.name,
    kind: book.kind,
    pages,
    chapters: book.chapters,
    picks,
    ...(book.source ? { source: book.source } : {}),
  };
}

/**
 * Local replacement for the retired `/diagnostic-tutor/web` HTTP routes.
 * Free guide lookup and direct public-page reads never call paid endpoints.
 * DeepSeek search and `paid: true` fetches require an explicit confirmation flag
 * from a user click; search results are cached per exact query for 10 minutes.
 */
export class WebCourseService {
  private readonly kept = new Map<string, { no: number; at: number; hits: Promise<Hit[]> }>();
  private readonly gathered = new Map<string, Promise<Gathered>>();
  private last = 0;

  constructor(
    private readonly deps: {
      readonly deepseek: DeepSeekWeb;
      readonly ask?: Ask | undefined;
      readonly download?: typeof bytesAt | undefined;
      readonly read?: Reader | undefined;
      readonly shelf?: Pick<LibraryShelf, 'importTextFile'> | undefined;
      readonly now?: () => number;
    },
  ) {}

  private now(): number {
    return this.deps.now?.() ?? Date.now();
  }

  async offers(words: string, locale: WebLocale): Promise<CourseOffers> {
    const clipped = words.slice(0, 200);
    const query = Words.safeParse(clipped).success ? queryOf(clipped, locale) : undefined;
    return {
      courses: coursesFor(clipped, locale),
      direct: await this.deps.deepseek.ready(),
      ...(query !== undefined ? { query } : {}),
    };
  }

  private search(query: string) {
    for (const [key, { at }] of this.kept) if (this.now() - at > KEEP_MS) this.kept.delete(key);
    const had = this.kept.get(query);
    if (had) return had;
    const hits = this.deps.deepseek.search(query, new AbortController().signal);
    const entry = { no: ++this.last, at: this.now(), hits };
    this.kept.set(query, entry);
    hits.catch(() => {
      if (this.kept.get(query)?.hits === hits) this.kept.delete(query);
    });
    for (const old of [...this.kept.keys()].slice(0, -KEEP)) this.kept.delete(old);
    return entry;
  }

  async materialOffers(words: string, locale: WebLocale): Promise<MaterialOffer> {
    const input = Words.safeParse(words);
    return {
      direct: await this.deps.deepseek.ready(),
      queries: input.success ? queriesOf(input.data, locale).map(({ query }) => query) : [],
      books: input.success ? booksFor(input.data, locale) : [],
    };
  }

  async searchMaterialsPaid(input: unknown, options: ConfirmOptions = {}): Promise<Gathered> {
    const parsed = Search.safeParse(input);
    if (!parsed.success) throw new WebInputError();
    if (options.confirmed !== true) throw new WebInputError('confirmation-required');
    const { words, locale } = parsed.data;
    // Tie picks to the actual result IDs. Retrying a partial failure reuses just the successful query.
    const results = new Map(queriesOf(words, locale).map(({ query }) => [query, this.search(query)]));
    const key = JSON.stringify([locale, ...Array.from(results.values(), ({ no }) => no)]);
    const previous = this.gathered.get(key);
    if (previous) return previous;
    const all = gather(words, locale, {
      ask: this.deps.ask ?? this.deps.deepseek.ask,
      search: async (query) => {
        const { no, hits } = results.get(query)!;
        return { no, hits: await hits };
      },
    });
    this.gathered.set(key, all);
    for (const old of [...this.gathered.keys()].slice(0, -KEEP)) this.gathered.delete(old);
    const drop = (): void => { if (this.gathered.get(key) === all) this.gathered.delete(key); };
    void all.then(({ missed, picked }) => { if (missed.length || !picked) drop(); }, drop);
    return all;
  }

  async addMaterial(input: unknown, options: ConfirmOptions = {}): Promise<MaterialAdoption> {
    const parsed = Material.safeParse(input);
    if (!parsed.success) throw new WebInputError();
    const hit = await this.hitOf(parsed.data.hit);
    if (!hit) throw new SiteError('web-link');
    const signal = options.signal ?? new AbortController().signal;
    return bring({
      add: async (bytes, name) => {
        if (!this.deps.shelf) throw new SiteError('web-pdf');
        return (await this.deps.shelf.importTextFile({ name, bytes }, { signal })).book;
      },
      adopt: async (site) => {
        const { book, libraryBookId } = await this.adoptSite(site, { signal });
        return libraryBookId ? { ...book, id: libraryBookId } : book;
      },
    }, hit, parsed.data.as, signal, this.deps);
  }

  async searchPaid(input: unknown, options: ConfirmOptions = {}): Promise<WebSearchResult> {
    const parsed = Search.safeParse(input);
    if (!parsed.success) throw new WebInputError('invalid-input');
    if (options.confirmed !== true) throw new WebInputError('confirmation-required');
    const query = queryOf(parsed.data.words, parsed.data.locale);
    const { no: round, hits: pending } = this.search(query);
    const hits = await pending;
    const order = hits
      .map((hit, at) => ({ hit, at }))
      .sort((a, b) => Number(b.hit.text.length >= THIN) - Number(a.hit.text.length >= THIN));
    return {
      query,
      hits: order.slice(0, SHOWN).map(({ hit: { title, url, about, date }, at }) => ({
        id: `${round}-${at}`,
        title: title.slice(0, 160),
        url,
        about: about.replace(/\s+/g, ' ').slice(0, ABOUT),
        ...(date ? { date: date.slice(0, 10) } : {}),
      })),
    };
  }

  private async hitOf(id: string): Promise<Hit | undefined> {
    const [, search, at] = /^(\d+)-(\d+)$/.exec(id) ?? [];
    const found = [...this.kept.values()].find(({ no }) => String(no) === search);
    return found && (await found.hits.catch(() => []))[Number(at)];
  }

  private async siteOf(wanted: AddWebInput, signal: AbortSignal): Promise<Site> {
    const hit = 'hit' in wanted ? await this.hitOf(wanted.hit) : undefined;
    const chosen = 'course' in wanted ? siteOfCourse(wanted.course, wanted.locale) : hit;
    const raw = 'url' in wanted ? wanted.url : chosen?.url;
    const link = raw === undefined ? undefined : linkOf(raw);
    if (!link) throw new SiteError('web-link');
    if (!('url' in wanted) || !wanted.paid) {
      const site = await readSite(link, signal, {
        ...(this.deps.read ? { read: this.deps.read } : {}),
        ...(hit?.text ? { spare: hit } : {}),
      });
      return chosen ? { ...site, title: chosen.title } : site;
    }
    const { title, text } = await this.deps.deepseek.read(link.href, signal);
    const page = plainPage(text, title || link.hostname);
    if (sizeOf(page.rows) < THIN) throw new SiteError('web-thin');
    return {
      title: page.title,
      url: link.href,
      by: 'deepseek',
      parts: [{ title: page.title, url: link.href, rows: page.rows }],
    };
  }

  async add(input: unknown, options: ConfirmOptions = {}): Promise<WebAdoption> {
    const parsed = Add.safeParse(input);
    if (!parsed.success) throw new WebInputError('invalid-input');
    if ('url' in parsed.data && parsed.data.paid === true && options.confirmed !== true) {
      throw new WebInputError('confirmation-required');
    }
    const controller = new AbortController();
    const signal = options.signal
      ? AbortSignal.any([controller.signal, options.signal])
      : controller.signal;
    const site = await this.siteOf(parsed.data, signal);
    return this.adoptSite(site, options);
  }

  private async adoptSite(site: Site, options: ConfirmOptions): Promise<WebAdoption> {
    const built = webBook(site);
    const markdown = siteMarkdown(site);
    let libraryBookId: string | undefined;
    if (this.deps.shelf) {
      const safeName = built.book.name.replace(/[\\/:*?"<>|#^[\]]/g, '-').trim().slice(0, 80) || 'web-course';
      const imported = await this.deps.shelf.importTextFile(
        { name: `${safeName}.md`, bytes: new TextEncoder().encode(markdown) },
        { name: built.book.name, ...(options.signal ? { signal: options.signal } : {}) },
      );
      libraryBookId = imported.book.id;
    }
    const courseBook = toCourseBook(built.book, libraryBookId);
    return {
      site,
      book: built.book,
      pages: built.pages,
      markdown,
      courseBook,
      ...(libraryBookId !== undefined ? { libraryBookId } : {}),
    };
  }

  /** Envelope-style dispatcher replacing the old HTTP router for callers that prefer result objects. */
  async dispatch(action: string, payload?: unknown, options: { confirmed?: boolean } = {}): Promise<WebDispatchReply> {
    try {
      switch (action) {
        case 'courses': {
          const body = (payload ?? {}) as { words?: unknown; locale?: unknown };
          const locale = Locale.catch('zh').parse(body.locale);
          const words = typeof body.words === 'string' ? body.words.slice(0, 200) : '';
          const offer = await this.offers(words, locale);
          return { status: 200, body: { ok: true, ...offer } };
        }
        case 'materials': {
          const body = (payload ?? {}) as { words?: unknown; locale?: unknown };
          const offer = await this.materialOffers(typeof body.words === 'string' ? body.words : '', Locale.catch('zh').parse(body.locale));
          return { status: 200, body: { ok: true, ...offer } };
        }
        case 'materials-search': {
          const result = await this.searchMaterialsPaid(payload, options);
          return { status: 200, body: { ok: true, ...result } };
        }
        case 'search': {
          const result = await this.searchPaid(payload, { confirmed: options.confirmed === true });
          return { status: 200, body: { ok: true, ...result } };
        }
        case 'add': {
          if (Material.safeParse(payload).success) {
            return { status: 200, body: { ok: true, ...await this.addMaterial(payload, options) } };
          }
          const result = await this.add(payload, { confirmed: options.confirmed === true });
          return { status: 200, body: { ok: true, book: result.book, adoption: result } };
        }
        default:
          return { status: 404, body: { ok: false, error: { code: 'not-found' } } };
      }
    } catch (error) {
      if (error instanceof WebInputError) return { status: 400, body: { ok: false, error: { code: error.code } } };
      if (error instanceof SiteError) return { status: 422, body: { ok: false, error: { code: error.code } } };
      if (error instanceof DeepSeekError) {
        return { status: 422, body: { ok: false, error: { code: `ds-${error.code}` } } };
      }
      return { status: 500, body: { ok: false, error: { code: 'failed' } } };
    }
  }
}
