import type { MetadataCache, Vault } from 'obsidian';
import { TFile } from 'obsidian';

import { GrindError } from '../../contracts/errors';
import type { LibraryBook, LibraryOrigin } from './types';

const cleanLinkTarget = (value: string): string =>
  value
    .replace(/\[\[|\]\]/g, '')
    .replace(/\|/g, '/')
    .replace(/[\r\n]+/g, ' ')
    .trim();

export const cleanAlias = (value: string): string =>
  value
    .replace(/[[\]|]/g, '')
    .replace(/[\r\n]+/g, ' ')
    .trim();

export function linktextForFile(file: TFile, metadataCache?: MetadataCache, sourcePath = ''): string {
  if (metadataCache && typeof metadataCache.fileToLinktext === 'function') {
    const text = metadataCache.fileToLinktext(file, sourcePath, true);
    if (text) return text;
  }
  return file.path.replace(/\.md$/i, '');
}

export function wikiLinkFor(
  pathOrLinktext: string,
  options: { readonly heading?: string | undefined; readonly alias?: string | undefined; readonly stripMd?: boolean } = {},
): string {
  const stripMd = options.stripMd ?? true;
  let target = cleanLinkTarget(pathOrLinktext);
  if (stripMd) target = target.replace(/\.md$/i, '');
  const heading = options.heading ? cleanLinkTarget(options.heading).replace(/^#+/, '') : '';
  const base = heading ? `${target}#${heading}` : target;
  const alias = options.alias ? cleanAlias(options.alias) : '';
  return alias ? `[[${base}|${alias}]]` : `[[${base}]]`;
}

export function originLinkText(origin: LibraryOrigin): string {
  return origin.heading ? `${origin.linktext}#${origin.heading}` : origin.linktext;
}

export function originBacklinkMarkdown(origin: LibraryOrigin): string {
  return `- ${origin.title}：${origin.backlink}`;
}

export function backlinkMarkdown(book: Pick<LibraryBook, 'origins' | 'origin'>, options: { readonly title?: string } = {}): string {
  const origins = book.origins.length > 0 ? book.origins : book.origin ? [book.origin] : [];
  if (origins.length === 0) return '';
  const header = origins.length === 1 ? (options.title ?? '原笔记') : (options.title ?? '原笔记来源');
  return [header, ...origins.map(originBacklinkMarkdown)].join('\n');
}

export function resolveOriginFile(
  vault: Vault,
  metadataCache: MetadataCache | undefined,
  origin: Pick<LibraryOrigin, 'path' | 'linktext' | 'link'>,
): TFile | null {
  if (metadataCache && typeof metadataCache.getFirstLinkpathDest === 'function') {
    const target = metadataCache.getFirstLinkpathDest(origin.linktext, origin.path);
    if (target) return target;
  }
  const direct = vault.getAbstractFileByPath(origin.path);
  if (direct instanceof TFile) return direct;
  const byLink = vault.getAbstractFileByPath(origin.linktext.endsWith('.md') ? origin.linktext : `${origin.linktext}.md`);
  return byLink instanceof TFile ? byLink : null;
}

export function findVaultBacklinks(metadataCache: MetadataCache | undefined, originPath: string): readonly string[] {
  const resolved = metadataCache?.resolvedLinks;
  if (!resolved || typeof resolved !== 'object') return [];
  const out: string[] = [];
  for (const [source, targets] of Object.entries(resolved)) {
    if (source !== originPath && targets && targets[originPath]) out.push(source);
  }
  return out.sort((a, b) => a.localeCompare(b, 'zh-Hans-CN'));
}

export function assertResolvableOrigin(vault: Vault, origin: Pick<LibraryOrigin, 'path'>): void {
  if (!origin.path || origin.path.includes('..')) throw new GrindError('validation', '原笔记路径不合法');
  const entry = vault.getAbstractFileByPath(origin.path);
  if (!entry) throw new GrindError('not_found', `原笔记已不存在：${origin.path}`);
}
