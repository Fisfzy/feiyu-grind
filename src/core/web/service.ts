import { z } from 'zod';

import type { LibraryShelf } from '../library/LibraryShelf';
import type { BookPage, CourseBook, Span } from '../model/book/types';
import { coursesFor, siteOfCourse } from './courses';
import { DeepSeekError, type DeepSeekWeb, type Hit } from './deepseek';
import { plainPage, sizeOf, THIN } from './page';
import { linkOf, type Reader, readSite, type Site, SiteError } from './site';
import { webBook } from './web-book';

const Locale = z.enum(['zh', 'en']);
const Words = z.string().trim().min(2).max(120);
const Search = z.strictObject({ words: Words, locale: Locale });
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
  private last = 0;

  constructor(
    private readonly deps: {
      readonly deepseek: DeepSeekWeb;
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

  private search(query: string): Promise<Hit[]> {
    for (const [key, { at }] of this.kept) if (this.now() - at > KEEP_MS) this.kept.delete(key);
    const had = this.kept.get(query);
    if (had) return had.hits;
    const hits = this.deps.deepseek.search(query, new AbortController().signal);
    this.kept.set(query, { no: (this.last += 1), at: this.now(), hits });
    hits.catch(() => {
      if (this.kept.get(query)?.hits === hits) this.kept.delete(query);
    });
    for (const old of [...this.kept.keys()].slice(0, -KEEP)) this.kept.delete(old);
    return hits;
  }

  async searchPaid(input: unknown, options: ConfirmOptions = {}): Promise<WebSearchResult> {
    const parsed = Search.safeParse(input);
    if (!parsed.success) throw new WebInputError('invalid-input');
    if (options.confirmed !== true) throw new WebInputError('confirmation-required');
    const query = queryOf(parsed.data.words, parsed.data.locale);
    const hits = await this.search(query);
    const { no: round } = this.kept.get(query) ?? { no: 0 };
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
        case 'search': {
          const result = await this.searchPaid(payload, { confirmed: options.confirmed === true });
          return { status: 200, body: { ok: true, ...result } };
        }
        case 'add': {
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
