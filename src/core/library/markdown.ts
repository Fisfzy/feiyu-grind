import type { CachedMetadata } from 'obsidian';

import { GrindError } from '../../contracts/errors';
import { isMarkdown } from '../../core/model/book/formats';
import type { Book, BookPage, Chapter } from '../../core/model/book/types.js';
import { MAX_TEXT_BYTES } from './types';

export type AddTrouble = 'type' | 'too-big' | 'heavy' | 'empty';

export class BookError extends Error {
  readonly code: AddTrouble;

  constructor(code: AddTrouble, message?: string) {
    super(message ?? code);
    this.name = 'BookError';
    this.code = code;
  }
}

export const MAX_BYTES = { text: MAX_TEXT_BYTES } as const;

export interface NoteMeta {
  readonly title?: string | undefined;
  readonly tags: readonly string[];
}

const plainValue = (value: string): string => value.trim().replace(/^["'](.*)["']$/, '$1').trim();

export function frontmatterOf(md: string): { readonly meta: NoteMeta; readonly body: string } {
  const none = { meta: { tags: [] as string[] }, body: md };
  if (!/^\uFEFF?---[ \t]*\r?\n/.test(md)) return none;
  const lines = md.replace(/^\uFEFF/, '').split(/\r\n?|\n/);
  const end = lines.findIndex((line, i) => i > 0 && /^(?:---|\.\.\.)[ \t]*$/.test(line));
  if (end < 0) return none;
  const tags: string[] = [];
  let title: string | undefined;
  let inTags = false;
  for (const line of lines.slice(1, end)) {
    const item = /^([\w-]+)\s*:\s*(.*)$/.exec(line);
    if (item) {
      inTags = item[1] === 'tags';
      if (item[1] === 'title' && title === undefined && item[2]) title = plainValue(item[2]);
      if (inTags && item[2]) {
        const raw = item[2].trim();
        const inner = raw.startsWith('[') && raw.endsWith(']') ? raw.slice(1, -1) : raw;
        for (const part of inner.split(/[,\s]+/)) {
          const tag = plainValue(part).replace(/^#/, '');
          if (tag) tags.push(tag);
        }
      }
      continue;
    }
    if (inTags) {
      const one = /^\s*-\s+(.+)$/.exec(line);
      if (one) {
        const tag = plainValue(one[1]!).replace(/^#/, '');
        if (tag) tags.push(tag);
      }
    }
  }
  return { meta: { ...(title ? { title } : {}), tags: [...new Set(tags)] }, body: lines.slice(end + 1).join('\n') };
}

function textOfFrontmatter(value: unknown): string | undefined {
  if (typeof value === 'string') return plainValue(value);
  if (typeof value === 'number') return String(value);
  return undefined;
}

const isUnknownArray = (value: unknown): value is unknown[] => Array.isArray(value);

function tagsFromFrontmatterValue(value: unknown): string[] {
  if (typeof value === 'string') {
    return value
      .split(/[,\s]+/)
      .map((part) => plainValue(part).replace(/^#/, ''))
      .filter(Boolean);
  }
  if (isUnknownArray(value)) {
    return value.flatMap((item) => (typeof item === 'string' ? [plainValue(item).replace(/^#/, '')] : [])).filter(Boolean);
  }
  return [];
}

export function noteMetaFromCache(cache: CachedMetadata | null | undefined, md: string): NoteMeta & { readonly frontmatter?: Readonly<Record<string, unknown>> } {
  const fallback = frontmatterOf(md).meta;
  if (!cache) return fallback;
  const fm = cache.frontmatter;
  const cacheTitle = fm ? textOfFrontmatter(fm.title) : undefined;
  const cacheTags = fm ? tagsFromFrontmatterValue(fm.tags) : [];
  const inlineTags = (cache.tags ?? []).map((tag) => tag.tag.replace(/^#/, '')).filter(Boolean);
  const tags = [...new Set([...fallback.tags, ...cacheTags, ...inlineTags])];
  const title = cacheTitle || fallback.title;
  return {
    ...(title ? { title } : {}),
    tags,
    ...(fm ? { frontmatter: sanitizeFrontmatter(fm) } : {}),
  };
}

const SECRETISH_KEY = /api[_-]?key|secret|token|authorization|password|credential|private[_-]?key|cookie|session[_-]?key|environment|env$/i;

export function sanitizeFrontmatter(fm: Readonly<Record<string, unknown>>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  const entries: [string, unknown][] = Object.entries(fm);
  for (const [key, value] of entries) {
    if (key === 'position' || SECRETISH_KEY.test(key)) continue;
    if (value === null || typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
      out[key] = value;
    } else if (isUnknownArray(value) && value.every((entry) => entry === null || ['string', 'number', 'boolean'].includes(typeof entry))) {
      out[key] = [...value];
    }
  }
  return out;
}

const cleanTitle = (text: string): string => text.replace(/[\p{Cc}]+/gu, ' ').trim().slice(0, 120);

function wikilinks(text: string): string {
  return text
    .replace(/%%[\s\S]*?%%/g, '')
    .replace(/(?<!!)\[\[([^\]\n]+)\]\]/g, (_, inner: string) => {
      const bar = inner.indexOf('|');
      const target = (bar < 0 ? inner : inner.slice(0, bar)).trim();
      const alias = bar < 0 ? '' : inner.slice(bar + 1).trim();
      return alias || target.replace(/^#/, '').replace('#', ' > ').trim() || target;
    });
}

const outsideMathAndCode = (line: string, change: (words: string) => string): string =>
  line.split(/(\$\$.*?\$\$|\$[^$\n]+\$|`+[^`]+`+)/).map((part, i) => (i % 2 ? part : change(part))).join('');

const FENCE = /^[\s>]*(`{3,}|~{3,})(.*)$/;
const ATX = /^( {0,3})(#{1,6})[ \t]+(.*)$/;
const CALLOUT = /^(\s*>\s*\[!\w+\][-+]?\s*)(.*)$/;
const SAYS = /[\p{L}\p{N}]/u;

export interface PreparedNote {
  readonly title: string;
  readonly body: string;
  readonly meta: NoteMeta;
}

export function prepareNote(
  md: string,
  { drop = 0, fallback, metadata }: { readonly drop?: number; readonly fallback: string; readonly metadata?: CachedMetadata | null | undefined },
): PreparedNote | undefined {
  const { meta: baseMeta, body } = frontmatterOf(md.replace(/^\uFEFF/, ''));
  const cached = metadata ? noteMetaFromCache(metadata, md) : undefined;
  const meta: NoteMeta = cached
    ? { ...(cached.title || baseMeta.title ? { title: cached.title ?? baseMeta.title } : {}), tags: [...new Set([...baseMeta.tags, ...cached.tags])] }
    : baseMeta;
  const lines = body.split('\n').slice(Math.max(0, Math.min(5000, Math.trunc(drop))));
  const out: string[] = [];
  let fence: string | undefined;
  let firstH1: string | undefined;
  let mathOpen = false;
  for (const raw of lines) {
    const line = raw.replaceAll('\t', '    ').trimEnd();
    const mark = FENCE.exec(line);
    if (fence !== undefined) {
      out.push(raw);
      if (mark && mark[1]!.startsWith(fence) && mark[2]!.trim() === '') fence = undefined;
      continue;
    }
    if (mark && !mark[2]!.includes('`')) {
      fence = mark[1]!;
      out.push(line);
      continue;
    }
    const outsideCode = line.split(/(`+[^`]+`+)/).filter((_, i) => i % 2 === 0).join('');
    const dollarCount = (outsideCode.match(/\$\$/g) ?? []).length;
    if (mathOpen || dollarCount % 2 === 1) {
      if (dollarCount % 2 === 1) mathOpen = !mathOpen;
      out.push(line);
      continue;
    }
    const heading = ATX.exec(line);
    if (heading) {
      const level = heading[2]!.length;
      const inner = heading[3]!.replace(/\s+#+$/, '').trim();
      if (level === 1 && firstH1 === undefined && inner) firstH1 = inner;
      out.push(`${heading[1]}${'#'.repeat(Math.min(6, level + 1))} ${heading[3]}`);
      continue;
    }
    const callout = CALLOUT.exec(line);
    if (callout) {
      const title = outsideMathAndCode(callout[2]!, wikilinks).trim();
      out.push(title);
      continue;
    }
    out.push(outsideMathAndCode(line, wikilinks));
  }
  if (!out.some((line) => SAYS.test(line) && !FENCE.test(line))) return undefined;
  const title = cleanTitle(meta.title ?? firstH1 ?? fallback) || fallback;
  const head = [`# ${title}`, ...(meta.tags.length ? [`Tags: ${meta.tags.join(', ')}`] : [])];
  return { title, body: [...head, '', ...out].join('\n'), meta };
}

export function wordsOf(bytes: Uint8Array): string {
  const [a, b] = bytes;
  const wide = a === 0xff && b === 0xfe ? 'utf-16le' : a === 0xfe && b === 0xff ? 'utf-16be' : undefined;
  if (wide) return new TextDecoder(wide).decode(bytes);
  for (const code of ['utf-8', 'gb18030']) {
    try {
      return new TextDecoder(code, { fatal: true }).decode(bytes);
    } catch {
      continue;
    }
  }
  throw new BookError('type');
}

interface Line {
  readonly text: string;
  readonly level?: number | undefined;
}
interface Row {
  readonly text: string;
  readonly level?: number | undefined;
}

const picture = (alt: string): string => (alt.trim() ? `[图片：${alt.trim()}]` : '[图片]');
const around = (text: string, change: (words: string) => string): string =>
  text.split(/(\$\$.*?\$\$|\$[^$]+\$|`[^`]+`)/).map((part, i) => (i % 2 ? part : change(part))).join('');
const noPictures = (text: string): string =>
  around(text, (words) =>
    words
      .replace(/!\[([^\]]{0,300})\](?:\([^)]*\)|\[[^\]]{0,300}\])/g, (_, alt: string) => picture(alt))
      .replace(/!\[\[([^\]]{1,300})\]\]/g, (_, name: string) => picture(name))
      .replace(/<img\b[^>]*>/gi, (tag) => picture(/\balt\s*=\s*["']([^"']*)/i.exec(tag)?.[1] ?? ''))
      .replace(/<\/?[a-z][^<>]*>/gi, ''),
  );
const plainInline = (text: string): string =>
  around(text, (words) =>
    words
      .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
      .replace(/<\/?[a-z][^<>]*>/gi, '')
      .replace(/\*\*|__/g, ''),
  )
    .replaceAll('`', '')
    .trim();

export function markdownLines(text: string): Line[] {
  const all = text
    .replace(/^\uFEFF?---[ \t]*\r?\n[\s\S]*?\r?\n(?:---|\.\.\.)[ \t]*(?:\r?\n|$)/, '')
    .replace(/^\uFEFF/, '')
    .split(/\r\n?|\n/);
  const out: Line[] = [];
  let fence: string | undefined;
  let hidden = false;
  for (const [i, raw] of all.entries()) {
    const line = raw.replaceAll('\t', '    ').trimEnd();
    const mark = /^[\s>]*(`{3,}|~{3,})(.*)$/.exec(line);
    if (fence !== undefined) {
      if (line !== '') out.push({ text: line });
      if (mark && mark[1]!.startsWith(fence) && mark[2]!.trim() === '') fence = undefined;
      continue;
    }
    if (hidden || line.trimStart().startsWith('<!--')) {
      hidden = !line.includes('-->');
      continue;
    }
    if (mark && !mark[2]!.includes('`')) {
      fence = mark[1]!;
      out.push({ text: line });
      continue;
    }
    if (/^\s*\[[^\]]+\]:\s*<?data:/i.test(line)) continue;
    const heading = /^ {0,3}(#{1,6})\s+(.*?)(?:\s+#+)?$/.exec(line);
    if (heading) {
      const title = plainInline(noPictures(heading[2]!));
      if (SAYS.test(title)) out.push({ text: title, level: heading[1]!.length });
      continue;
    }
    const under = /^ {0,3}(=+|-{2,})\s*$/.exec(all[i + 1] ?? '');
    if (under && SAYS.test(line) && !/^\s*(?:[-*+>|]|\d+[.)]\s)/.test(line) && !(all[i - 1] ?? '').trim()) {
      out.push({ text: plainInline(line), level: under[1]!.startsWith('=') ? 1 : 2 });
      continue;
    }
    const said = noPictures(line);
    if (SAYS.test(said) || /\S/.test(said.replace(/[-=*_|:\s]/g, ''))) out.push({ text: said });
  }
  return out;
}

const CHAPTER =
  /^\s*(?:第\s*[\d一二三四五六七八九十百零〇两]+\s*([章讲课篇节]|单元|部分)|(?:chapter|lecture|unit|part)\s+\d+\b)[\s：:、.].{0,50}$|^\s*第\s*[\d一二三四五六七八九十百零〇两]+\s*([章讲课篇节]|单元|部分)\s*$/i;

export const textLines = (text: string): Line[] =>
  text
    .replace(/^\uFEFF/, '')
    .split(/\r\n?|\n/)
    .flatMap((raw): Line[] => {
      const line = raw.replaceAll('\t', '    ').trimEnd();
      if (line.trim() === '') return [];
      const found = CHAPTER.exec(line);
      return [found ? { text: line.trim(), level: (found[1] ?? found[2]) === '节' ? 2 : 1 } : { text: line }];
    });

function chaptersFrom(lines: readonly Line[], name: string): { title: string; rows: Row[] }[] {
  const count = new Map<number, number>();
  for (const { level } of lines) if (level !== undefined) count.set(level, (count.get(level) ?? 0) + 1);
  const levels = [...count.keys()].sort((a, b) => a - b);
  const top = levels.find((level) => count.get(level)! > 1) ?? levels[0];
  const next = levels.find((level) => top !== undefined && level > top);
  const parts: { title: string; rows: Row[]; bare: boolean }[] = [];
  for (const { text, level } of lines) {
    const row: Row = level === undefined || top === undefined ? { text } : { text, level: level <= top ? 1 : level === next ? 2 : 3 };
    const now = parts.at(-1);
    if (row.level === 1) {
      if (now?.bare) {
        now.title = text;
        now.rows.push(row);
      } else {
        parts.push({ title: text, rows: [row], bare: true });
      }
    } else if (now) {
      now.rows.push(row);
      now.bare = false;
    } else {
      parts.push({ title: name, rows: [row], bare: false });
    }
  }
  return parts;
}

const FULL = 2200;
const ENOUGH = 500;
const MOST_SUBS = 40;
const LONGEST = 60;

const shortRow = (row: Row): Row[] =>
  row.text.length <= FULL ? [row] : Array.from({ length: Math.ceil(row.text.length / FULL) }, (_, i) => ({ text: row.text.slice(i * FULL, (i + 1) * FULL) }));

function namesOf(names: readonly string[]): string {
  const joined = names.join(' / ');
  return names.length < 2 || joined.length <= LONGEST ? joined : `${joined.slice(0, LONGEST).trimEnd()}…`;
}

const lineAt = ({ text }: Row, i: number, of: number): BookPage['lines'][number] => ({
  y: Math.round((i / of) * 1000) / 1000,
  h: Math.round(900 / of) / 1000,
  runs: [[0.05, 0.9, text]],
  loose: true,
});
const pageFrom = (rows: readonly Row[]): BookPage => ({ w: 595, h: 842, lines: rows.map((row, i) => lineAt(row, i, rows.length)) });

export function layOut(parts: readonly { readonly title: string; readonly rows: readonly Row[] }[]): { readonly pages: BookPage[]; readonly chapters: Chapter[] } {
  const pages: BookPage[] = [];
  const chapters: Chapter[] = [];
  for (const part of parts) {
    const from = pages.length + 1;
    const subs: { title: string; from: number }[] = [];
    let rows: Row[] = [];
    let size = 0;
    const close = (): void => {
      if (rows.length > 0) pages.push(pageFrom(rows));
      rows = [];
      size = 0;
    };
    for (const row of part.rows.flatMap(shortRow)) {
      if (size > 0 && (size + row.text.length > FULL || (row.level !== undefined && size >= ENOUGH))) close();
      if (row.level !== undefined && row.level < 3 && row.text !== part.title && row.text.length <= 80) {
        subs.push({ title: row.text, from: pages.length + 1 });
      }
      rows.push(row);
      size += row.text.length;
    }
    close();
    const to = pages.length;
    if (to < from) continue;
    chapters.push({ title: part.title.slice(0, 120), level: 1, from, to });
    const own = subs
      .filter((sub, i) => sub.from <= to && subs[i - 1]?.from !== sub.from)
      .map(({ from: at }) => ({ from: at, title: namesOf(subs.filter((sub) => sub.from === at).map(({ title: name }) => name)) }));
    if (own.length > 1 && own.length <= MOST_SUBS) {
      for (const [i, sub] of own.entries()) {
        chapters.push({
          title: sub.title,
          level: 2,
          from: i === 0 ? from : sub.from,
          to: Math.max(sub.from, (own[i + 1]?.from ?? to + 1) - 1),
        });
      }
    }
  }
  return { pages, chapters };
}

export function transformWikilinksOutsideMath(text: string): string {
  const { body } = frontmatterOf(text);
  const out: string[] = [];
  let fence: string | undefined;
  for (const raw of body.split('\n')) {
    const line = raw.replaceAll('\t', '    ').trimEnd();
    const mark = FENCE.exec(line);
    if (fence !== undefined) {
      out.push(raw);
      if (mark && mark[1]!.startsWith(fence) && mark[2]!.trim() === '') fence = undefined;
      continue;
    }
    if (mark && !mark[2]!.includes('`')) {
      fence = mark[1]!;
      out.push(line);
      continue;
    }
    out.push(outsideMathAndCode(line, wikilinks));
  }
  return out.join('\n');
}

export function textBook(
  bytes: Uint8Array,
  id: string,
  name: string,
  now = new Date(),
): { readonly book: Book; readonly pages: BookPage[] } {
  if (bytes.length > MAX_BYTES.text) throw new BookError('heavy');
  const headHex = Buffer.from(bytes.subarray(0, 4)).toString('hex');
  if (!/^(fffe|feff)/.test(headHex) && bytes.subarray(0, 1024).includes(0)) throw new BookError('type');
  const words = wordsOf(bytes);
  const lines = isMarkdown(name) ? markdownLines(words) : textLines(words);
  if (!lines.some(({ text }) => SAYS.test(text))) throw new BookError('empty');
  const { pages, chapters } = layOut(chaptersFrom(lines, name.replace(/\.[a-z]+$/i, '')));
  const named =
    lines.some(({ level }) => level !== undefined) || pages.length < 2
      ? chapters
      : pages.map(({ lines: [first] }, i) => {
          const said = first!.runs[0]![2].trim();
          return { title: said.length > 30 ? `${said.slice(0, 30)}…` : said, level: 1 as const, from: i + 1, to: i + 1 };
        });
  return {
    pages,
    book: {
      v: 1,
      id,
      name,
      kind: 'text',
      pages: pages.length,
      chapters: named,
      blank: [],
      tall: 1.414,
      exam: { likely: false, papers: [] },
      article: { likely: false, parts: [] },
      addedAt: now.toISOString(),
    },
  };
}

export function toGrindLibraryError(error: unknown): GrindError {
  if (error instanceof GrindError) return error;
  if (error instanceof BookError) {
    const code = error.code === 'heavy' || error.code === 'type' || error.code === 'empty' || error.code === 'too-big' ? 'validation' : 'storage';
    return new GrindError(code, `资料无法导入 (${error.code})：${error.message}`, { cause: error, details: { reason: error.code } });
  }
  return error instanceof Error ? new GrindError('storage', error.message, { cause: error }) : new GrindError('storage', String(error));
}
