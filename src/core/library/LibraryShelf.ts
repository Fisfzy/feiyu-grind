import type { App, CachedMetadata, EventRef, MetadataCache, TFolder, Vault, Workspace } from 'obsidian';
import { TFile } from 'obsidian';

import { GrindError } from '../../contracts/errors';
import { normalizeVaultPath } from '../../contracts/paths';
import type { LibraryRepository } from '../../contracts/repositories';
import { VaultLibraryRepository } from '../../platform/vault/VaultLibraryRepository';
import { pageText } from '../model/book/find';
import { bareName, isText } from '../model/book/formats';
import type { BookPage, Span } from '../model/book/types';
import type { Chapter } from '../model/book/types';
import { LibraryAccessPolicy } from './access';
import {
  backlinkMarkdown,
  findVaultBacklinks,
  linktextForFile,
  resolveOriginFile,
  wikiLinkFor,
} from './backlinks';
import type { LibraryDocumentBackendRegistry } from './documents';
import { assertOcrConfirmed, LibraryDocumentBackendRegistry as BackendRegistry } from './documents';
import { notesId,sha256Hex } from './hash';
import {
  frontmatterOf,
  noteMetaFromCache,
  prepareNote,
  textBook,
  toGrindLibraryError,
  transformWikilinksOutsideMath,
  wordsOf,
} from './markdown';
import { renamed, settledIndex } from './rename';
import { picksForChapterNumbers, resolveChapterSelection, validatePicks } from './selection';
import type {
  ChapterSelectionInput,
  LibraryBook,
  LibraryChangeEvent,
  LibraryDocumentBackend,
  LibraryFolderImportOptions,
  LibraryImportOptions,
  LibraryImportResult,
  LibraryOrigin,
  LibrarySelectionImportOptions,
  LibrarySourceKind,
  LibrarySourceStatus,
  OcrConfirmation,
  OcrResult,
  PageImage,
} from './types';
import { MAX_TEXT_BYTES, MOST_DROP, MOST_NOTES } from './types';

export interface LibraryShelfOptions {
  readonly app?: App | undefined;
  readonly vault?: Vault | undefined;
  readonly metadataCache?: MetadataCache | undefined;
  readonly workspace?: Workspace | undefined;
  readonly root?: string | undefined;
  readonly repository?: LibraryRepository<LibraryBook, BookPage[]> | undefined;
  readonly now?: (() => Date) | undefined;
  readonly documentBackend?: LibraryDocumentBackend | undefined;
  readonly access?: LibraryAccessPolicy | undefined;
}

const byName = (a: string, b: string): number => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
const uniqueStrings = (values: readonly string[]): string[] => [...new Set(values.filter((v) => v.length > 0))];

function normalizeSourcePath(path: string): string {
  if (/^[A-Za-z]:[\\/]/.test(path) || path.includes('\0')) {
    throw new GrindError('validation', `资料路径必须是 Vault 内相对路径：${path}`);
  }
  const normalized = normalizeVaultPath(path);
  if (!normalized) throw new GrindError('validation', '资料路径不能为空');
  return normalized;
}

function hasHiddenSegment(path: string): boolean {
  return path.split('/').some((part) => part.startsWith('.') && part.length > 1);
}

function cleanChapterTitle(text: string): string {
  return text.replace(/[\p{Cc}]+/gu, ' ').trim().slice(0, 120);
}

export class LibraryShelf {
  readonly vault: Vault;
  readonly metadataCache: MetadataCache | undefined;
  readonly workspace: Workspace | undefined;
  readonly repository: LibraryRepository<LibraryBook, BookPage[]>;
  readonly access: LibraryAccessPolicy;
  readonly backends: LibraryDocumentBackendRegistry;

  private readonly ownsRepository: boolean;
  private readonly now: () => Date;
  private readonly listeners = new Set<(event: LibraryChangeEvent) => void>();
  private readonly eventRefs: EventRef[] = [];
  private unsubscribeRepo: (() => void) | undefined;
  private sourceNotifyTimer: number | undefined;
  private pendingSourcePaths = new Set<string>();
  private disposed = false;

  constructor(options: LibraryShelfOptions | App | Vault) {
    const opts: LibraryShelfOptions = isAppLike(options)
      ? { app: options }
      : isVaultLike(options)
        ? { vault: options }
        : options;
    const vault = opts.vault ?? opts.app?.vault;
    if (!vault) throw new GrindError('validation', 'LibraryShelf 需要 Vault 或 App 实例');
    this.vault = vault;
    this.metadataCache = opts.metadataCache ?? opts.app?.metadataCache;
    this.workspace = opts.workspace ?? opts.app?.workspace;
    this.now = opts.now ?? (() => new Date());
    this.ownsRepository = opts.repository === undefined;
    this.repository =
      opts.repository ??
      new VaultLibraryRepository<LibraryBook, BookPage[]>(vault, {
        root: opts.root ?? 'DSH-Grind',
      });
    this.access = opts.access ?? new LibraryAccessPolicy();
    this.backends = new BackendRegistry(opts.documentBackend);

    const rootPrefix = `${opts.root ?? 'DSH-Grind'}/`;
    const onVaultFileEvent = (file: unknown): void => {
      if (this.disposed) return;
      const path = (file as { path?: unknown })?.path;
      if (typeof path !== 'string') return;
      const normalized = path.replace(/\\/g, '/');
      if (normalized.startsWith(rootPrefix) || (normalized.includes('/library/') && normalized.endsWith('.json'))) return;
      if (!normalized.endsWith('.md') && !normalized.endsWith('.txt') && !normalized.endsWith('.markdown')) return;
      this.pendingSourcePaths.add(normalized);
      if (this.sourceNotifyTimer !== undefined) return;
      this.sourceNotifyTimer = window.setTimeout(() => {
        this.sourceNotifyTimer = undefined;
        const paths = [...this.pendingSourcePaths];
        this.pendingSourcePaths.clear();
        if (!this.disposed) this.emit({ type: 'source-changed', paths });
      }, 25);
    };
    this.eventRefs.push(
      vault.on('modify', onVaultFileEvent),
      vault.on('delete', onVaultFileEvent),
      vault.on('rename', onVaultFileEvent),
    );

    const maybeSubscribable = this.repository as LibraryRepository<LibraryBook, BookPage[]> & {
      subscribe?: (listener: (change: { source: 'local' | 'external'; path: string; bookId?: string }) => void) => () => void;
    };
    if (typeof maybeSubscribable.subscribe === 'function') {
      this.unsubscribeRepo = maybeSubscribable.subscribe((change) => {
        if (change.source !== 'external') return;
        this.emit({ type: 'shelf-external', path: change.path, ...(change.bookId ? { bookId: change.bookId } : {}) });
      });
    }
  }

  onDidChange(listener: (event: LibraryChangeEvent) => void): () => void {
    this.assertOpen();
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  registerDocumentBackend(backend: LibraryDocumentBackend): () => void {
    return this.backends.register(backend);
  }

  async listBooks(signal?: AbortSignal): Promise<readonly LibraryBook[]> {
    this.assertOpen();
    const books = (await this.repository.listBooks(signal)).map(settledIndex);
    for (const book of books) this.access.rememberBook(book);
    return [...books].sort((a, b) => b.addedAt.localeCompare(a.addedAt) || a.name.localeCompare(b.name, 'zh-Hans-CN'));
  }

  async getBook(bookId: string, signal?: AbortSignal): Promise<LibraryBook | null> {
    this.assertOpen();
    const snapshot = await this.repository.loadBook(bookId, signal);
    if (!snapshot) return null;
    const book = settledIndex(snapshot.value);
    this.access.rememberBook(book);
    return book;
  }

  async requireBook(bookId: string, signal?: AbortSignal): Promise<LibraryBook> {
    const book = await this.getBook(bookId, signal);
    if (!book) throw new GrindError('not_found', `书架中没有资料：${bookId}`);
    return book;
  }

  async getPages(bookId: string, signal?: AbortSignal): Promise<readonly BookPage[]> {
    this.assertOpen();
    const snapshot = await this.repository.loadBookText(bookId, signal);
    return snapshot?.value ?? [];
  }

  async getPage(bookId: string, pageNo: number, signal?: AbortSignal): Promise<BookPage | null> {
    const pages = await this.getPages(bookId, signal);
    return pages[pageNo - 1] ?? null;
  }

  async readPageText(bookId: string, pageNo: number, signal?: AbortSignal): Promise<string> {
    const page = await this.getPage(bookId, pageNo, signal);
    return page ? pageText(page) : '';
  }

  async importCurrentNote(options: LibraryImportOptions = {}): Promise<LibraryImportResult> {
    const file = this.workspace?.getActiveFile() ?? null;
    if (!file) throw new GrindError('not_found', '当前没有打开的活动笔记');
    return this.importNote(file, { ...options, sourceKind: 'current-note' });
  }

  async importNote(
    target: TFile | string,
    options: LibraryImportOptions & { readonly sourceKind?: LibrarySourceKind } = {},
  ): Promise<LibraryImportResult> {
    const file = this.resolveMarkdownFile(target);
    return this.importPreparedNotes([file], options.name, {
      drop: options.drop ?? 0,
      chapterNumbers: options.chapterNumbers,
      sourceKind: options.sourceKind ?? 'notes',
      signal: options.signal,
    });
  }

  async importNotes(files: readonly (TFile | string)[], options: LibraryImportOptions = {}): Promise<LibraryImportResult> {
    if (files.length === 0) {
      throw new GrindError('validation', '没有选择要导入的笔记', { details: { reason: 'not-notes' } });
    }
    const resolved = files.map((f) => this.resolveMarkdownFile(f));
    if (resolved.length > MOST_NOTES) {
      throw new GrindError('validation', `单次最多导入 ${String(MOST_NOTES)} 篇笔记，本次选择了 ${String(resolved.length)} 篇`, {
        details: { reason: 'too-many', mostNotes: MOST_NOTES, count: resolved.length },
      });
    }
    const unique = [...new Map(resolved.map((f) => [f.path, f])).values()].sort((a, b) => byName(a.path, b.path));
    return this.importPreparedNotes(unique, options.name, {
      drop: options.drop ?? 0,
      chapterNumbers: options.chapterNumbers,
      sourceKind: 'notes',
      signal: options.signal,
    });
  }

  async importFolder(folder: TFolder | string, options: LibraryFolderImportOptions = {}): Promise<LibraryImportResult> {
    const folderPath = this.resolveFolderPath(folder);
    const prefix = folderPath === '' ? '' : `${folderPath}/`;
    const includeTxt = options.includeTxt ?? false;
    const wanted = options.picks ? new Set(options.picks.map((p) => normalizeVaultPath(p))) : undefined;
    const all = this.vault
      .getFiles()
      .filter((file) => {
        if (!file.path.startsWith(prefix)) return false;
        if (hasHiddenSegment(file.path)) return false;
        if (includeTxt) {
          if (!isText(file.name)) return false;
        } else if (!/\.md$/i.test(file.name)) {
          return false;
        }
        const rel = file.path.slice(prefix.length);
        return wanted ? wanted.has(rel) : true;
      })
      .sort((a, b) => byName(a.path, b.path));
    if (all.length === 0) {
      throw new GrindError('not_found', `文件夹 ${folderPath || '/'} 中没有可导入的笔记`, { details: { reason: 'not-notes' } });
    }
    if (all.length > MOST_NOTES) {
      throw new GrindError('validation', `单次最多导入 ${String(MOST_NOTES)} 篇笔记，文件夹共有 ${String(all.length)} 篇，请分批选择`, {
        details: { reason: 'too-many', mostNotes: MOST_NOTES, count: all.length },
      });
    }
    const folderName = folderPath.split('/').pop() || '全部笔记';
    if (all.every((f) => /\.txt$/i.test(f.name))) {
      const loaded: { name: string; bytes: Uint8Array }[] = [];
      for (const file of all) {
        this.throwIfAborted(options.signal);
        loaded.push({ name: file.name, bytes: await this.readBytes(file) });
      }
      return this.importCombinedTextFiles(loaded, options.name ?? folderName, 'folder', options.drop ?? 0, options.chapterNumbers, []);
    }
    return this.importPreparedNotes(all, options.name ?? folderName, {
      drop: options.drop ?? 0,
      chapterNumbers: options.chapterNumbers,
      sourceKind: 'folder',
      signal: options.signal,
      skippedExtra: [],
    });
  }

  async importTextFile(
    input: TFile | string | { readonly name: string; readonly bytes: Uint8Array },
    options: LibraryImportOptions = {},
  ): Promise<LibraryImportResult> {
    let name: string;
    let bytes: Uint8Array;
    let file: TFile | undefined;
    if (typeof input === 'string' || input instanceof TFile) {
      file = this.resolveTFile(input);
      name = file.name;
      if (!isText(name)) {
        if (this.backends.current?.supports(name)) {
          return this.importViaBackend({ name, sourcePath: file.path, signal: options.signal });
        }
        throw new GrindError('unsupported_capability', `暂不支持直接导入 ${name}；PDF/Office 导入需挂载文档转换后端`, {
          details: { reason: 'document-backend-missing', name },
        });
      }
      bytes = await this.readBytes(file);
    } else {
      name = input.name;
      bytes = input.bytes;
      if (!isText(name)) {
        if (this.backends.current?.supports(name)) return this.importViaBackend({ name, bytes, signal: options.signal });
        throw new GrindError('validation', `仅支持 Markdown 或 TXT 文本资料：${name}`, { details: { reason: 'type' } });
      }
      if (bytes.length > MAX_TEXT_BYTES) throw new GrindError('validation', `文本资料超过 ${String(MAX_TEXT_BYTES)} 字节上限`, { details: { reason: 'heavy' } });
      if (hasHiddenSegment(name)) throw new GrindError('validation', `不导入隐藏文件：${name}`);
    }

    if (!isText(name)) {
      if (this.backends.current?.supports(name)) {
        return this.importViaBackend({ name, ...(bytes ? { bytes } : {}), ...(file ? { sourcePath: file.path } : {}), signal: options.signal });
      }
      throw new GrindError('unsupported_capability', `暂不支持直接导入 ${name}；PDF/Office 导入需挂载文档转换后端`, {
        details: { reason: 'document-backend-missing', name },
      });
    }

    this.throwIfAborted(options.signal);
    const drop = options.drop !== undefined ? this.validDrop(options.drop) : 0;
    let processedBytes = bytes;
    if (drop > 0) {
      const text = wordsOf(bytes);
      const lines = /\.(md|markdown)$/i.test(name) ? frontmatterOf(text).body.split('\n') : text.split(/\r\n?|\n/);
      processedBytes = new TextEncoder().encode(lines.slice(drop).join('\n'));
    }
    const processedText =
      /\.(md|markdown)$/i.test(name)
        ? transformWikilinksOutsideMath(wordsOf(processedBytes))
        : wordsOf(processedBytes);
    const finalBytes = new TextEncoder().encode(processedText);
    const id = notesId(processedText);
    const contentHash = sha256Hex(processedText);

    const existing = await this.findReusableBook(id, signalOr(options));
    if (existing) return { book: existing, skipped: [], existed: true };

    const built = textBook(finalBytes, id, name, this.now());
    const meta = file ? noteMetaFromCache(this.cacheFor(file), wordsOf(bytes)) : { tags: [] as string[] };
    const origins: LibraryOrigin[] = file
      ? [this.makeOrigin(file, linktextForFile(file, this.metadataCache), options.name ?? bareName(file.name), wordsOf(bytes), processedText, meta, undefined)]
      : [];
    const libBook: LibraryBook = {
      ...built.book,
      name: options.name ?? bareName(name),
      contentHash,
      sourceKind: 'file',
      tags: meta?.tags ?? [],
      links: file ? this.outgoingLinks(this.cacheFor(file), wordsOf(bytes)) : [],
      origins,
      ...(origins[0] ? { origin: origins[0] } : {}),
      picks: options.chapterNumbers ? picksForChapterNumbers(built.book, options.chapterNumbers) : [[1, built.book.pages]],
    };
    return this.persistNewBook(libBook, built.pages, options.signal);
  }

  async importTextFiles(
    inputs: readonly (TFile | string | { readonly name: string; readonly bytes: Uint8Array })[],
    options: LibraryImportOptions = {},
  ): Promise<readonly LibraryBook[]> {
    if (inputs.length === 0) throw new GrindError('validation', '没有选择文件');
    if (inputs.length > MOST_NOTES) throw new GrindError('validation', `单次最多导入 ${String(MOST_NOTES)} 个文件`);
    const books: LibraryBook[] = [];
    for (const input of inputs) {
      this.throwIfAborted(options.signal);
      const result = await this.importTextFile(input, options);
      books.push(result.book);
    }
    return books;
  }

  async importSelection(options: LibrarySelectionImportOptions): Promise<LibraryImportResult> {
    if (!options.text || options.text.trim().length === 0) {
      throw new GrindError('validation', '选区内容为空，无法创建资料');
    }
    const fileTarget = options.file ?? options.path ?? this.workspace?.getActiveFile();
    if (!fileTarget) throw new GrindError('validation', '选区导入需要来源笔记（或当前活动笔记）');
    const file = this.resolveMarkdownFile(fileTarget);
    const raw = await this.vault.read(file);
    this.throwIfAborted(options.signal);
    const cache = this.cacheFor(file);
    const meta = noteMetaFromCache(cache, raw);
    const lines = raw.split(/\r\n?|\n/);
    let lineStart = options.fromLine;
    let lineEnd = options.toLine;
    if (lineStart === undefined) {
      const idx = raw.indexOf(options.text);
      if (idx >= 0) lineStart = raw.slice(0, idx).split(/\r\n?|\n/).length - 1;
    }
    if (lineEnd === undefined && lineStart !== undefined) {
      lineEnd = lineStart + options.text.split(/\r\n?|\n/).length - 1;
    }
    const nearestHeading = (cache?.headings ?? [])
      .filter((h) => lineStart !== undefined && h.position.start.line <= lineStart && lines[h.position.start.line] !== undefined)
      .at(-1)?.heading;
    const heading = options.heading ?? nearestHeading;
    const fallbackTitle = file.basename || bareName(file.name);
    const prepared = prepareNote(options.text, {
      fallback: fallbackTitle,
      metadata: null,
    });
    if (!prepared) throw new GrindError('validation', '选区没有可导入的正文');
    const title = cleanChapterTitle(options.name ?? heading ?? meta.title ?? prepared.title) || fallbackTitle;
    const bodyLines = prepared.body.split('\n');
    bodyLines[0] = `# ${title}`;
    const body = bodyLines.join('\n');
    const id = notesId(body);
    const contentHash = sha256Hex(body);
    const existing = await this.findReusableBook(id, options.signal);
    if (existing) return { book: existing, skipped: [], existed: true };

    const built = textBook(new TextEncoder().encode(`${body}\n`), id, `${title}.md`, this.now());
    const linktext = linktextForFile(file, this.metadataCache);
    const link = wikiLinkFor(linktext, { stripMd: false, ...(heading ? { heading } : {}) });
    const origin: LibraryOrigin = {
      path: file.path,
      name: file.basename,
      title,
      linktext,
      link,
      backlink: link,
      ...(heading ? { heading } : {}),
      ...(lineStart !== undefined ? { lineStart } : {}),
      ...(lineEnd !== undefined ? { lineEnd } : {}),
      mtime: file.stat.mtime,
      size: file.stat.size,
      sourceHash: sha256Hex(raw),
      contentHash: sha256Hex(body),
      tags: meta.tags,
      links: this.outgoingLinks(cache, raw),
      ...(meta.frontmatter ? { frontmatter: meta.frontmatter } : {}),
    };
    const libBook: LibraryBook = {
      ...built.book,
      name: title,
      contentHash,
      sourceKind: 'selection',
      tags: meta.tags,
      links: this.outgoingLinks(cache, raw),
      origins: [origin],
      origin,
      picks: options.chapterNumbers ? picksForChapterNumbers(built.book, options.chapterNumbers) : [[1, built.book.pages]],
    };
    return this.persistNewBook(libBook, built.pages, options.signal);
  }

  async setPicks(bookId: string, picks: readonly Span[], signal?: AbortSignal): Promise<LibraryBook> {
    this.assertOpen();
    let lastError: unknown;
    for (let attempt = 0; attempt < 4; attempt += 1) {
      const snapshot = await this.repository.loadBook(bookId, signal);
      if (!snapshot) throw new GrindError('not_found', `书架中没有资料：${bookId}`);
      const validated = validatePicks(picks, snapshot.value.pages);
      const next: LibraryBook = { ...settledIndex(snapshot.value), picks: validated };
      try {
        const saved = await this.repository.saveBook(bookId, next, snapshot.revision, signal);
        this.access.rememberBook(saved.value);
        this.emit({ type: 'picks-changed', bookId, picks: validated });
        return saved.value;
      } catch (error) {
        lastError = error;
        if (!GrindError.is(error) || error.code !== 'revision_conflict' || attempt === 3) throw error;
      }
    }
    throw lastError instanceof Error ? lastError : new GrindError('conflict', '更新资料勾选范围冲突');
  }

  async selectChapters(
    bookId: string,
    selection: ChapterSelectionInput,
    signal?: AbortSignal,
  ): Promise<LibraryBook> {
    const book = await this.requireBook(bookId, signal);
    const picks = resolveChapterSelection(book, selection);
    return this.setPicks(bookId, picks, signal);
  }

  async removeBook(bookId: string, signal?: AbortSignal): Promise<void> {
    this.assertOpen();
    const snapshot = await this.repository.loadBook(bookId, signal);
    if (!snapshot) return;
    await this.repository.deleteBook(bookId, snapshot.revision, signal);
    this.emit({ type: 'removed', bookId });
  }

  async getSourceStatuses(bookId: string, signal?: AbortSignal): Promise<readonly LibrarySourceStatus[]> {
    const book = await this.requireBook(bookId, signal);
    const out: LibrarySourceStatus[] = [];
    for (const origin of book.origins) {
      const entry = this.vault.getAbstractFileByPath(origin.path);
      if (!(entry instanceof TFile)) {
        out.push({ origin, status: 'missing' });
        continue;
      }
      const raw = await this.vault.read(entry);
      out.push({
        origin,
        status: sha256Hex(raw) === origin.sourceHash ? 'unchanged' : 'modified',
        currentMtime: entry.stat.mtime,
      });
    }
    return out;
  }

  async findSourceBacklinks(bookId: string, signal?: AbortSignal): Promise<readonly string[]> {
    const book = await this.requireBook(bookId, signal);
    const paths = new Set<string>();
    for (const origin of book.origins) for (const p of findVaultBacklinks(this.metadataCache, origin.path)) paths.add(p);
    return [...paths].sort((a, b) => byName(a, b));
  }

  originBacklinkMarkdown(book: LibraryBook): string {
    return backlinkMarkdown(book);
  }

  openOriginFile(book: LibraryBook): Promise<void> {
    const origin = book.origin ?? book.origins[0];
    if (!origin) throw new GrindError('not_found', '该资料没有可跳转的原笔记');
    const target = resolveOriginFile(this.vault, this.metadataCache, origin);
    if (!target) throw new GrindError('not_found', `原笔记不存在：${origin.path}`);
    const link = origin.heading ? `${origin.linktext}#${origin.heading}` : origin.linktext;
    if (this.workspace && typeof this.workspace.openLinkText === 'function') {
      return this.workspace.openLinkText(link, '', false);
    }
    return Promise.resolve();
  }

  async renderPageImage(bookId: string, page: number, signal?: AbortSignal): Promise<PageImage | undefined> {
    const backend = this.backends.current;
    if (!backend?.renderPage) return undefined;
    return backend.renderPage(bookId, page, signal);
  }

  async recognizePages(bookId: string, confirmation: OcrConfirmation, signal?: AbortSignal): Promise<OcrResult> {
    assertOcrConfirmed(confirmation);
    const backend = this.backends.current;
    if (!backend?.recognizePages) {
      throw new GrindError('unsupported_capability', 'OCR 识别后端未安装（由文档模块提供）');
    }
    await this.requireBook(bookId, signal);
    return backend.recognizePages({ bookId, confirmation, ...(signal ? { signal } : {}) });
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    if (this.sourceNotifyTimer !== undefined) {
      window.clearTimeout(this.sourceNotifyTimer);
      this.sourceNotifyTimer = undefined;
    }
    for (const ref of this.eventRefs.splice(0)) this.vault.offref(ref);
    this.unsubscribeRepo?.();
    this.unsubscribeRepo = undefined;
    this.listeners.clear();
    this.backends.dispose();
    if (this.ownsRepository) {
      const repo = this.repository as LibraryRepository<LibraryBook, BookPage[]> & { dispose?: () => void };
      repo.dispose?.();
    }
  }

  private async importPreparedNotes(
    files: readonly TFile[],
    name: string | undefined,
    options: {
      readonly drop: number;
      readonly chapterNumbers?: readonly number[] | undefined;
      readonly sourceKind: LibrarySourceKind;
      readonly signal?: AbortSignal | undefined;
      readonly skippedExtra?: readonly string[] | undefined;
    },
  ): Promise<LibraryImportResult> {
    if (files.length === 0) throw new GrindError('validation', '没有可导入的笔记');
    if (files.length > MOST_NOTES) {
      throw new GrindError('validation', `单次最多导入 ${String(MOST_NOTES)} 篇笔记`, {
        details: { reason: 'too-many', mostNotes: MOST_NOTES, count: files.length },
      });
    }
    const drop = this.validDrop(options.drop);
    const loaded: {
      file: TFile;
      raw: string;
      meta: ReturnType<typeof noteMetaFromCache>;
      prepared: NonNullable<ReturnType<typeof prepareNote>>;
    }[] = [];
    const skipped = [...(options.skippedExtra ?? [])];
    for (const file of files) {
      this.throwIfAborted(options.signal);
      const raw = await this.vault.read(file);
      const meta = noteMetaFromCache(this.cacheFor(file), raw);
      const prepared = prepareNote(raw, { drop, fallback: file.basename || bareName(file.name), metadata: this.cacheFor(file) });
      if (!prepared) {
        skipped.push(file.path);
        continue;
      }
      loaded.push({ file, raw, meta, prepared });
    }
    if (loaded.length === 0) {
      throw new GrindError('validation', '所选笔记没有可导入的正文', { details: { reason: 'empty', skipped } });
    }
    const text = `${loaded.map((item) => item.prepared.body).join('\n\n')}\n`;
    const id = notesId(text);
    const contentHash = sha256Hex(text);
    const existing = await this.findReusableBook(id, options.signal);
    if (existing) return { book: existing, skipped, existed: true };

    const first = loaded[0]!;
    const bookName = cleanChapterTitle(name ?? (loaded.length === 1 ? first.prepared.title : '学习笔记')) || '学习笔记';
    const built = textBook(new TextEncoder().encode(text), id, `${bookName}.md`, this.now());
    const origins = loaded.map((item) => {
      const linktext = linktextForFile(item.file, this.metadataCache);
      const link = wikiLinkFor(linktext, { stripMd: false });
      return this.makeOrigin(item.file, linktext, item.prepared.title, item.raw, item.prepared.body, item.meta, link);
    });
    const libBook: LibraryBook = {
      ...built.book,
      name: bookName,
      contentHash,
      sourceKind: options.sourceKind,
      tags: uniqueStrings(loaded.flatMap((item) => item.meta.tags)),
      links: uniqueStrings(loaded.flatMap((item) => this.outgoingLinks(this.cacheFor(item.file), item.raw))),
      origins,
      ...(origins[0] ? { origin: origins[0] } : {}),
      picks: options.chapterNumbers ? picksForChapterNumbers(built.book, options.chapterNumbers) : [[1, built.book.pages]],
    };
    return this.persistNewBook(libBook, built.pages, options.signal, skipped);
  }

  private async importCombinedTextFiles(
    files: readonly { readonly name: string; readonly bytes: Uint8Array }[],
    bookName: string,
    sourceKind: LibrarySourceKind,
    drop: number,
    chapterNumbers?: readonly number[],
    skipped?: string[],
  ): Promise<LibraryImportResult> {
    const parts: string[] = [];
    for (const file of files) {
      const text = drop > 0 ? wordsOf(file.bytes).split(/\r\n?|\n/).slice(drop).join('\n') : wordsOf(file.bytes);
      parts.push(`# ${bareName(file.name)}\n\n${text}`);
    }
    const combined = parts.join('\n\n');
    const id = notesId(combined);
    const existing = await this.findReusableBook(id, undefined);
    if (existing) return { book: existing, skipped: skipped ?? [], existed: true };
    const built = textBook(new TextEncoder().encode(combined), id, `${bookName}.md`, this.now());
    const libBook: LibraryBook = {
      ...built.book,
      name: bookName,
      contentHash: sha256Hex(combined),
      sourceKind,
      tags: [],
      links: [],
      origins: [],
      picks: chapterNumbers ? picksForChapterNumbers(built.book, chapterNumbers) : [[1, built.book.pages]],
    };
    return this.persistNewBook(libBook, built.pages, undefined, skipped);
  }

  private async importViaBackend(input: {
    readonly name: string;
    readonly bytes?: Uint8Array | undefined;
    readonly sourcePath?: string | undefined;
    readonly signal?: AbortSignal | undefined;
  }): Promise<LibraryImportResult> {
    const backend = this.backends.current;
    if (!backend?.importDocument || !backend.supports(input.name)) {
      throw new GrindError('unsupported_capability', `文档转换后端不支持 ${input.name}`, { details: { name: input.name } });
    }
    this.throwIfAborted(input.signal);
    const out = await backend.importDocument({
      name: input.name,
      extension: input.name.split('.').pop()?.toLowerCase() ?? '',
      ...(input.bytes ? { bytes: input.bytes } : {}),
      ...(input.sourcePath ? { sourcePath: input.sourcePath } : {}),
      ...(input.signal ? { signal: input.signal } : {}),
    });
    this.throwIfAborted(input.signal);
    // Legacy backends may omit the raw hash. Read the source only in that case.
    const contentHash = out.contentHash ?? sha256Hex(input.bytes ?? await this.readBytes(this.resolveTFile(input.sourcePath!)));
    const id = 'b' + contentHash.slice(0, 10);
    const existing = await this.findReusableBook(id, input.signal);
    if (existing) return { book: existing, skipped: [], existed: true };
    const pages = out.pages.map((p) => ({ ...p }));
    const scanAll = out.scanAll ?? out.scan?.all;
    const scan = out.scan ?? (scanAll?.length ? { all: [...scanAll], todo: [...scanAll] } : undefined);
    const libBook: LibraryBook = {
      v: 1,
      id,
      name: out.name || bareName(input.name),
      kind: out.kind,
      pages: pages.length,
      ...(out.shift !== undefined ? { shift: out.shift } : {}),
      chapters: out.chapters.map((c: Chapter) => ({ ...c })),
      blank: out.blank ? [...out.blank] : [],
      tall: out.tall ?? 1.414,
      contentHash,
      ...(scan ? { scan } : {}),
      ...(scanAll ? { scanAll } : {}),
      ...(out.exam ? { exam: out.exam } : {}),
      ...(out.article ? { article: out.article } : {}),
      sourceKind: 'file',
      tags: [],
      links: [],
      origins: [],
      addedAt: this.now().toISOString(),
      picks: [[1, pages.length]],
    };
    return this.persistNewBook(libBook, pages, input.signal);
  }

  private makeOrigin(
    file: TFile,
    linktext: string,
    title: string,
    raw: string,
    preparedBody: string,
    meta: ReturnType<typeof noteMetaFromCache>,
    linkOverride: string | undefined,
  ): LibraryOrigin {
    const resolvedLinktext = linktext || linktextForFile(file, this.metadataCache);
    const link = linkOverride ?? wikiLinkFor(resolvedLinktext, { stripMd: false });
    const backlink = title !== file.basename && !resolvedLinktext.includes(`|`) ? wikiLinkFor(resolvedLinktext, { stripMd: false, alias: title }) : link;
    return {
      path: file.path,
      name: file.basename,
      title,
      linktext: resolvedLinktext,
      link,
      backlink,
      mtime: file.stat.mtime,
      size: file.stat.size,
      sourceHash: sha256Hex(raw),
      contentHash: sha256Hex(preparedBody),
      tags: meta.tags,
      links: this.outgoingLinks(this.cacheFor(file), raw),
      ...(meta.frontmatter ? { frontmatter: meta.frontmatter } : {}),
    };
  }

  private outgoingLinks(cache: CachedMetadata | null, raw: string): readonly string[] {
    if (cache?.links) return uniqueStrings(cache.links.map((l) => l.link));
    return uniqueStrings([...raw.matchAll(/(?<!!)\[\[([^\]\n|#]+)(?:#[^\]\n|]+)?(?:\|[^\]]*)?\]\]/g)].map((m) => m[1]!.trim()));
  }

  private cacheFor(file: TFile): CachedMetadata | null {
    const cache = this.metadataCache;
    if (!cache) return null;
    try {
      if (typeof cache.getFileCache === 'function') {
        const got = cache.getFileCache(file);
        if (got) return got;
      }
      if (typeof cache.getCache === 'function') return cache.getCache(file.path);
    } catch {
      return null;
    }
    return null;
  }

  private async findReusableBook(id: string, signal: AbortSignal | undefined): Promise<LibraryBook | null> {
    const snapshot = await this.repository.loadBook(id, signal);
    if (!snapshot) return null;
    const text = await this.repository.loadBookText(id, signal);
    if (!text) return null;
    const updated = renamed(settledIndex(snapshot.value), text.value);
    if (updated !== snapshot.value) {
      try {
        await this.repository.saveBook(id, updated, snapshot.revision, signal);
      } catch (error) {
        if (!GrindError.is(error) || error.code !== 'revision_conflict') throw error;
        // A simultaneous reimport or edit wins. Never overwrite its picks.
        return this.getBook(id, signal);
      }
    }
    this.access.rememberBook(updated);
    return updated;
  }

  private async persistNewBook(
    book: LibraryBook,
    pages: readonly BookPage[],
    signal?: AbortSignal,
    skipped: readonly string[] = [],
  ): Promise<LibraryImportResult> {
    let savedBook: LibraryBook;
    try {
      const saved = await this.repository.saveBook(book.id, book, null, signal);
      savedBook = saved.value;
      try {
        await this.repository.saveBookText(book.id, [...pages], null, signal);
      } catch (error) {
        await this.repository.deleteBook(book.id, saved.revision).catch(() => undefined);
        throw error;
      }
    } catch (error) {
      if (GrindError.is(error) && error.code === 'revision_conflict') {
        const existing = await this.findReusableBook(book.id, signal);
        if (existing) {
          this.emit({ type: 'imported', bookId: existing.id, existed: true });
          return { book: existing, skipped, existed: true };
        }
      }
      throw toGrindLibraryError(error);
    }
    this.access.rememberBook(savedBook);
    this.emit({ type: 'imported', bookId: savedBook.id, existed: false });
    return { book: savedBook, skipped, existed: false };
  }

  private async readBytes(file: TFile): Promise<Uint8Array> {
    const vault = this.vault as Vault & { readBinary?: (file: TFile) => Promise<ArrayBuffer> };
    if (typeof vault.readBinary === 'function') {
      return new Uint8Array(await vault.readBinary(file));
    }
    return new TextEncoder().encode(await vault.read(file));
  }

  private resolveMarkdownFile(target: TFile | string): TFile {
    const file = this.resolveTFile(target);
    if (!/\.md$/i.test(file.name)) {
      throw new GrindError('validation', `不是 Markdown 笔记：${file.path}`, { details: { reason: 'not-notes' } });
    }
    return file;
  }

  private resolveTFile(target: TFile | string): TFile {
    this.assertOpen();
    const path = typeof target === 'string' ? normalizeSourcePath(target) : normalizeSourcePath(target.path);
    if (hasHiddenSegment(path)) {
      throw new GrindError('permission_denied', `不读取隐藏目录或隐藏文件：${path}`);
    }
    const entry = this.vault.getAbstractFileByPath(path);
    if (!(entry instanceof TFile)) {
      throw new GrindError('not_found', `Vault 中不存在文件：${path}`);
    }
    return entry;
  }

  private resolveFolderPath(folder: TFolder | string): string {
    this.assertOpen();
    const raw = typeof folder === 'string' ? folder : folder.path;
    const path = raw === '/' || raw.trim() === '' ? '' : normalizeSourcePath(raw);
    if (path !== '' && hasHiddenSegment(path)) throw new GrindError('permission_denied', `不读取隐藏文件夹：${path}`);
    const entry = this.vault.getAbstractFileByPath(path || '/');
    if (!entry) {
      throw new GrindError('not_found', `Vault 中不存在文件夹：${folderPathLabel(path)}`);
    }
    if (entry instanceof TFile) throw new GrindError('validation', `路径不是文件夹：${path}`);
    return path;
  }

  private validDrop(drop: number): number {
    if (!Number.isInteger(drop) || drop < 0 || drop > MOST_DROP) {
      throw new GrindError('validation', `去掉开头行数必须在 0–${String(MOST_DROP)} 之间`);
    }
    return drop;
  }

  private throwIfAborted(signal?: AbortSignal): void {
    if (signal?.aborted) throw new GrindError('cancelled', '资料导入已取消');
  }

  private emit(event: LibraryChangeEvent): void {
    for (const listener of [...this.listeners]) {
      try {
        listener(event);
      } catch {
        continue;
      }
    }
  }

  private assertOpen(): void {
    if (this.disposed) throw new GrindError('storage', 'LibraryShelf 已释放');
  }
}

function isAppLike(value: unknown): value is App {
  return typeof value === 'object' && value !== null && 'vault' in value && 'workspace' in value && 'metadataCache' in value;
}

function isVaultLike(value: unknown): value is Vault {
  return typeof value === 'object' && value !== null && 'getAbstractFileByPath' in value && 'read' in value && !('workspace' in value);
}

function signalOr(options: LibraryImportOptions): AbortSignal | undefined {
  return options.signal;
}

function folderPathLabel(path: string): string {
  return path || '/';
}
