import { createHash } from 'node:crypto';
import { statSync } from 'node:fs';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { isAbsolute, join } from 'node:path';

import { GrindError } from '../../contracts/errors';
import type {
  DocumentImportOutput,
  DocumentImportRequest,
  LibraryBook,
  LibraryDocumentBackend,
  OcrRequest,
  OcrResult,
  PageImage,
} from '../library/types';
import type { ArticlePart, Clipping, FoundArticle } from '../model/book/article';
import { PART_ID } from '../model/book/article';
import { between, dissect } from '../model/book/dissect';
import type { FoundExam } from '../model/book/exam';
import type { OfficeKind } from '../model/book/formats';
import { bareName, isPicture, officeOf } from '../model/book/formats';
import { blankOf } from '../model/book/outline';
import { splitExam } from '../model/book/split';
import type { Book, BookKind, BookPage, Chapter, ReadWays } from '../model/book/types';
import { artifactKeys } from './artifacts';
import { cutToPixelRect, groupCutsByPage, pngDimensions } from './crop';
import {
  abortError,
  officeConversionError,
  officeMissingError,
  officeSizeError,
  pdfSizeError,
  pdfTroubleError,
  throwIfAborted,
} from './errors';
import { recognizeHandwritingPng } from './handwriting';
import { inkPagesFromCache } from './inkBoxes';
import { DocumentOcrService } from './ocrService';
import { photoType } from './ocrText';
import { pageRangeChapters } from './outline';
import { analyzeContent } from './outline';
import { type IndexBookStore,PageIndexRunner } from './pageIndex';
import { photosToPdf } from './photoPdf';
import { planPhotos, sha256Of } from './photoPipeline';
import {
  type ArtifactStore,
  type DocumentPipelineOptions,
  MAX_OFFICE_BYTES,
  MAX_PDF_BYTES,
  MAX_PHOTO_TOTAL_BYTES,
  type PdfReadSource,
  type PhotoInput,
  type PixelRect,
  type StoredDocumentMeta,
} from './types';

export const OFFICE_KIND_MAP: Readonly<Record<OfficeKind, BookKind>> = {
  doc: 'word',
  docx: 'word',
  odt: 'word',
  ppt: 'slides',
  pptx: 'slides',
  odp: 'slides',
};

export interface PageClip {
  readonly page: number;
  readonly png: Uint8Array;
  readonly rect: PixelRect;
  readonly mimeType: 'image/png';
}

export interface ImportBookResult {
  readonly book: Book;
  readonly contentHash: string;
  readonly pages: readonly BookPage[];
  readonly existed: boolean;
}

export interface AppendPhotosResult {
  readonly bookId: string;
  readonly added: number;
  readonly skipped: readonly string[];
  readonly pages: number;
}

const isPdfBytes = (bytes: Uint8Array): boolean =>
  bytes.length >= 5 && bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46 && bytes[4] === 0x2d;

export class DesktopDocumentPipeline implements LibraryDocumentBackend {
  readonly id = 'desktop-documents';
  readonly ocr: DocumentOcrService;
  readonly store: ArtifactStore;

  private readonly metaCache = new Map<string, StoredDocumentMeta>();
  private readonly sourceCache = new Map<string, PdfReadSource>();
  private readonly lifetime = new AbortController();
  private disposed = false;

  constructor(private readonly options: DocumentPipelineOptions) {
    this.store = options.store;
    this.ocr = new DocumentOcrService({
      store: options.store,
      imageOps: options.imageOps,
      ...(options.modelOcr ? { modelOcr: options.modelOcr } : {}),
      ...(options.systemOcr ? { systemOcr: options.systemOcr } : {}),
      renderPagePng: (bookId, page, signal) => this.renderPngBytes(bookId, page, signal),
      resolvePdfFile: (bookId) => this.resolvePdfFileHandle(bookId),
      ...(options.books ? { books: options.books } : {}),
      canDraw: () => true,
      ...(options.ocrConcurrency !== undefined ? { concurrency: options.ocrConcurrency } : {}),
      ...(options.now ? { now: options.now } : {}),
      ...(options.ocrRetriesMs ? { retryDelaysMs: options.ocrRetriesMs } : {}),
    });
  }

  supports(name: string): boolean {
    return /\.pdf$/i.test(name) || officeOf(name) !== undefined || isPicture(name);
  }

  private signalWithLifetime(signal?: AbortSignal): AbortSignal {
    if (this.disposed) throw abortError();
    return signal ? AbortSignal.any([signal, this.lifetime.signal]) : this.lifetime.signal;
  }

  private rememberMeta(meta: StoredDocumentMeta): void {
    this.metaCache.set(meta.bookId, meta);
  }

  private async loadMeta(bookId: string): Promise<StoredDocumentMeta | null> {
    const cached = this.metaCache.get(bookId);
    if (cached) return cached;
    const meta = await this.store.readJson<StoredDocumentMeta>(artifactKeys.meta(bookId));
    if (meta) this.rememberMeta(meta);
    return meta;
  }

  private async sourceForBook(bookId: string): Promise<PdfReadSource | undefined> {
    const cached = this.sourceCache.get(bookId);
    if (cached) return cached;
    const meta = await this.loadMeta(bookId);
    if (meta?.sourceFilePath) {
      try {
        statSync(meta.sourceFilePath);
        const direct: PdfReadSource = { filePath: meta.sourceFilePath };
        this.sourceCache.set(bookId, direct);
        return direct;
      } catch {
        // Fall back to stored artifact copy below.
      }
    }
    const bytes = await this.store.readBinary(artifactKeys.pdf(bookId));
    if (!bytes) return undefined;
    const source: PdfReadSource = { bytes };
    this.sourceCache.set(bookId, source);
    if (this.sourceCache.size > 4) {
      const first = this.sourceCache.keys().next().value;
      if (first !== undefined && first !== bookId) this.sourceCache.delete(first);
    }
    return source;
  }

  private async resolvePdfFileHandle(bookId: string): Promise<{ readonly path: string; readonly cleanup?: () => Promise<void> } | undefined> {
    const meta = await this.loadMeta(bookId);
    if (meta?.sourceFilePath) {
      try {
        statSync(meta.sourceFilePath);
        return { path: meta.sourceFilePath };
      } catch {
        // Fall through to materialized copy.
      }
    }
    const bytes = await this.store.readBinary(artifactKeys.pdf(bookId));
    if (!bytes) return undefined;
    if (this.options.materializeTempPdf) return this.options.materializeTempPdf(bookId, bytes);
    return undefined;
  }

  private async resolveInputBytes(
    request: DocumentImportRequest,
    kind: 'pdf' | 'office',
    signal: AbortSignal,
  ): Promise<{ readonly bytes: Uint8Array; readonly localPath?: string }> {
    const max = kind === 'pdf' ? MAX_PDF_BYTES : MAX_OFFICE_BYTES;
    if (request.sourcePath && isAbsolute(request.sourcePath)) {
      let size: number | undefined;
      try {
        size = statSync(request.sourcePath).size;
      } catch {
        size = undefined;
      }
      if (size !== undefined && size > max) throw kind === 'pdf' ? pdfSizeError(size, max) : officeSizeError(size, max);
      if (request.bytes === undefined && !this.options.readSourceBytes && size !== undefined) {
        const bytes = new Uint8Array(await readFile(request.sourcePath));
        throwIfAborted(signal);
        return { bytes, localPath: request.sourcePath };
      }
    }
    if (request.bytes) {
      if (request.bytes.byteLength > max) {
        throw kind === 'pdf' ? pdfSizeError(request.bytes.byteLength, max) : officeSizeError(request.bytes.byteLength, max);
      }
      return { bytes: request.bytes };
    }
    if (!request.sourcePath) throw new GrindError('validation', '导入请求缺少 bytes 或 sourcePath', { details: { reason: 'no-source' } });
    if (this.options.readSourceBytes) {
      const bytes = await this.options.readSourceBytes(request.sourcePath, signal);
      throwIfAborted(signal);
      if (bytes.byteLength > max) throw kind === 'pdf' ? pdfSizeError(bytes.byteLength, max) : officeSizeError(bytes.byteLength, max);
      return { bytes };
    }
    const bytes = new Uint8Array(await readFile(request.sourcePath));
    if (bytes.byteLength > max) throw kind === 'pdf' ? pdfSizeError(bytes.byteLength, max) : officeSizeError(bytes.byteLength, max);
    return { bytes };
  }

  async importDocument(request: DocumentImportRequest): Promise<DocumentImportOutput> {
    const result = await this.importBook(request);
    const { book, pages } = result;
    return {
      bookId: book.id,
      contentHash: result.contentHash,
      name: book.name,
      kind: book.kind,
      pages: pages.map((p) => ({ ...p })),
      chapters: book.chapters.map((c) => ({ ...c })),
      ...(book.blank.length > 0 ? { blank: [...book.blank] } : {}),
      ...(book.shift !== undefined ? { shift: book.shift } : {}),
      tall: book.tall,
      ...(book.scan ? { scan: book.scan, scanAll: book.scan.all } : {}),
      ...(book.exam ? { exam: book.exam } : {}),
      ...(book.article ? { article: book.article } : {}),
    };
  }

  /** Full standalone import returning Book metadata with scan/exam/article/index fields. */
  async importBook(request: DocumentImportRequest): Promise<ImportBookResult> {
    const signal = this.signalWithLifetime(request.signal);
    throwIfAborted(signal);
    const cleanName = request.name.replace(/[\p{Cc}]/gu, '').trim().slice(0, 200) || '资料';

    if (/\.pdf$/i.test(cleanName)) {
      const input = await this.resolveInputBytes({ ...request, name: cleanName }, 'pdf', signal);
      const built = await this.importPdfArtifact(input.bytes, {
        displayName: bareName(cleanName) || cleanName,
        kind: 'pdf',
        signal,
        ...(input.localPath ? { sourceFilePath: input.localPath } : {}),
      });
      return { ...built, existed: false };
    }

    const officeKind = officeOf(cleanName);
    if (officeKind !== undefined) {
      const office = this.options.office;
      if (!office || !await office.ready()) throw officeMissingError();
      const input = await this.resolveInputBytes({ ...request, name: cleanName }, 'office', signal);
      throwIfAborted(signal);
      const contentHash = sha256Of(input.bytes);
      const normalized = this.options.normalizeOffice ? this.options.normalizeOffice(input.bytes, officeKind) : input.bytes;
      let pdfBytes: Uint8Array;
      try {
        pdfBytes = await office.toPdf(normalized, officeKind, { fileName: cleanName, signal });
      } catch (error) {
        if (GrindError.is(error) && error.code === 'cancelled') throw error;
        if (signal.aborted) throw abortError(error);
        if (GrindError.is(error)) throw error;
        throw officeConversionError(error);
      }
      throwIfAborted(signal);
      if (!isPdfBytes(pdfBytes)) throw officeConversionError();
      if (pdfBytes.byteLength > MAX_PDF_BYTES) throw pdfSizeError(pdfBytes.byteLength, MAX_PDF_BYTES);
      const built = await this.importPdfArtifact(pdfBytes, {
        contentHash,
        displayName: bareName(cleanName) || cleanName,
        kind: OFFICE_KIND_MAP[officeKind],
        signal,
      });
      return { ...built, existed: false };
    }

    if (isPicture(cleanName)) {
      if (request.bytes && request.bytes.byteLength > MAX_PHOTO_TOTAL_BYTES) {
        throw new GrindError('validation', '照片超过大小上限', { details: { reason: 'photos-too-big' } });
      }
      const bytes = request.bytes ?? (await this.resolveInputBytes({ ...request, name: cleanName }, 'office', signal)).bytes;
      const { book, pages, contentHash } = await this.buildPhotoBook([{ name: cleanName, bytes }], { name: bareName(cleanName), signal });
      return { book, pages, contentHash, existed: false };
    }

    throw new GrindError('unsupported_capability', `文档管线不支持该格式：${cleanName}`, { details: { reason: 'unsupported-format' } });
  }

  private bookFromMeta(bookId: string, meta: StoredDocumentMeta | null, fallbackPages: number): Book {
    const pages = meta?.pages ?? fallbackPages;
    return {
      v: 1,
      id: bookId,
      name: meta?.name ?? '资料',
      kind: meta?.kind ?? 'pdf',
      pages,
      ...(meta?.shift !== undefined ? { shift: meta.shift } : {}),
      chapters: meta?.chapters.map((c) => ({ ...c })) ?? [],
      blank: meta?.blank ?? [],
      tall: meta?.tall ?? 1.414,
      addedAt: meta?.addedAt ?? this.nowIso(),
      ...(meta && meta.scanAll.length > 0 ? { scan: { all: [...meta.scanAll], todo: [...meta.scanAll] } } : {}),
    };
  }

  private nowIso(): string {
    return (this.options.now ?? (() => new Date()))().toISOString();
  }

  private async importPdfArtifact(
    pdfBytes: Uint8Array,
    options: { readonly displayName: string; readonly kind: BookKind; readonly signal: AbortSignal; readonly sourceFilePath?: string; readonly forceScanAll?: boolean; readonly contentHash?: string },
  ): Promise<Omit<ImportBookResult, 'existed'>> {
    if (pdfBytes.byteLength > MAX_PDF_BYTES) throw pdfSizeError(pdfBytes.byteLength, MAX_PDF_BYTES);
    const sourcePdfSha256 = sha256Of(pdfBytes);
    const contentHash = options.contentHash ?? sourcePdfSha256;
    const bookId = 'b' + contentHash.slice(0, 10);
    const source: PdfReadSource = { bytes: pdfBytes };
    const extracted = await this.options.pdf.extract(source, { signal: options.signal });
    if (!extracted.ok) throw pdfTroubleError(extracted.trouble);
    const pages = extracted.pages.map((p) => ({ ...p }));
    const total = extracted.total > 0 ? extracted.total : pages.length;
    if (pages.length === 0 || total < 1) throw pdfTroubleError('broken');
    throwIfAborted(options.signal);

    const known = analyzeContent({
      pages,
      marks: extracted.marks,
      labels: extracted.labels,
      kind: options.kind,
      name: options.displayName,
      total,
    });
    const scanAll = options.forceScanAll ? Array.from({ length: total }, (_, i) => i + 1) : known.blank;
    const meta: StoredDocumentMeta = {
      bookId,
      name: options.displayName,
      kind: known.kind,
      pages: total,
      tall: known.tall,
      blank: known.blank,
      scanAll,
      ...(known.shift !== undefined ? { shift: known.shift } : {}),
      chapters: known.chapters,
      sourcePdfSha256,
      addedAt: this.nowIso(),
      marks: extracted.marks,
      labels: extracted.labels,
      ...(options.sourceFilePath ? { sourceFilePath: options.sourceFilePath } : {}),
    };
    await this.store.writeBinary(artifactKeys.pdf(bookId), pdfBytes);
    this.sourceCache.set(bookId, source);
    for (let i = 0; i < pages.length; i += 1) {
      await this.store.writeJson(artifactKeys.pageText(bookId, i + 1), pages[i]);
    }
    await this.store.writeJson(artifactKeys.meta(bookId), meta);
    this.rememberMeta(meta);

    const book: Book = {
      ...this.bookFromMeta(bookId, meta, total),
      ...(total > pages.length
        ? { index: { done: pages.length, preview: pages.length, state: extracted.stopped ? ('stopped' as const) : ('reading' as const) } }
        : {}),
      ...(known.exam.likely || known.exam.papers.length > 0 ? { exam: known.exam } : {}),
      ...(known.article.likely || known.article.parts.length > 0 ? { article: known.article } : {}),
    };
    return { book, pages, contentHash };
  }

  async renderPage(bookId: string, page: number, signal?: AbortSignal): Promise<PageImage | undefined> {
    const png = await this.renderPngBytes(bookId, page, signal);
    return png ? { data: png, mimeType: 'image/png' } : undefined;
  }

  private async renderPngBytes(bookId: string, page: number, signal?: AbortSignal): Promise<Uint8Array | undefined> {
    if (!Number.isSafeInteger(page) || page < 1) return undefined;
    const sig = this.signalWithLifetime(signal);
    const cached = await this.store.readBinary(artifactKeys.pageImage(bookId, page));
    if (cached) return cached;
    const source = await this.sourceForBook(bookId);
    if (!source) return undefined;

    let png: Uint8Array | undefined;
    if (this.options.pdf.renderPlates) {
      const plates = await this.options.pdf.renderPlates(source, [page], 1754, sig).catch(() => undefined);
      if (plates) png = plates.plates.get(page) ?? plates.rough?.get(page);
    }
    if (!png && this.options.rasterizer) {
      const input = source.filePath ? { pdfPath: source.filePath } : source.bytes ? { pdfBytes: source.bytes } : undefined;
      if (input) {
        const drawn = await this.options.rasterizer.renderPages(input, [page], { longEdge: 1754, signal: sig }).catch(() => new Map<number, Uint8Array>());
        png = drawn.get(page);
      }
    }
    if (png && !sig.aborted) await this.store.writeBinary(artifactKeys.pageImage(bookId, page), png);
    return png;
  }

  async recognizePages(request: OcrRequest): Promise<OcrResult> {
    return this.ocr.recognize({
      bookId: request.bookId,
      confirmation: request.confirmation,
      ...(request.signal ? { signal: request.signal } : {}),
    });
  }

  async ocrWays(): Promise<ReadWays> {
    return this.ocr.ways();
  }

  handwritingAvailability(): { readonly ready: boolean; readonly via?: string | undefined } {
    if (this.options.modelOcr) return { ready: true, via: 'model' };
    if (this.options.systemOcr?.ready()) return { ready: true, via: 'system' };
    return { ready: false };
  }

  async recognizeHandwritingImage(png: Uint8Array, signal?: AbortSignal): Promise<readonly string[]> {
    return recognizeHandwritingPng(png, {
      ...(signal ? { signal } : {}),
      ocrPage: async (bytes, sig) => {
        if (this.options.modelOcr) {
          const choices = await this.options.modelOcr.choices();
          const reader = choices.chosen?.sees ? choices.chosen : choices.others[0];
          if (reader) return this.options.modelOcr.readPage(reader, bytes, { no: 1, of: 1, name: 'handwriting' }, sig);
        }
        if (this.options.systemOcr?.ready() && this.options.systemOcr.photosToPdf) {
          const dir = await mkdtemp(join(tmpdir(), 'feiyu-grind-hand-'));
          try {
            const imgPath = join(dir, 'hand.png');
            const pdfPath = join(dir, 'hand.pdf');
            await writeFile(imgPath, bytes);
            await this.options.systemOcr.photosToPdf([imgPath], pdfPath, sig);
            const pages = await this.options.systemOcr.readPdfFile(pdfPath, [1], sig);
            return (pages.get(1) ?? []).map((line) => line.runs.map((run) => run[2]).join('').trim()).filter(Boolean);
          } finally {
            await rm(dir, { recursive: true, force: true }).catch(() => undefined);
          }
        }
        throw new GrindError('unsupported_capability', '当前未配置可用的图像识别引擎（请配置支持识图的模型或在 macOS 上使用系统识别）');
      },
    });
  }

  haltOcr(bookId: string): void {
    this.ocr.cancel(bookId);
  }

  async splitExamForBook(bookId: string, extra: readonly (readonly [page: number, line: number])[] = []): Promise<FoundExam> {
    const meta = await this.loadMeta(bookId);
    const total = meta?.pages ?? (await this.options.books?.loadBook(bookId))?.value.pages ?? 0;
    if (total === 0) return { likely: false, papers: [] };
    const pages = (await this.loadPages(bookId, total)) ?? [];
    if (pages.length === 0) return { likely: false, papers: [] };
    const ink = await inkPagesFromCache(pages, (no) => this.store.readBinary(artifactKeys.pageImage(bookId, no)), this.options.imageOps);
    return splitExam(pages, meta?.name ?? bookId, extra, ink);
  }

  async articleForBook(bookId: string, force = false): Promise<{ readonly found: FoundArticle; readonly chapters: Chapter[] } | undefined> {
    const meta = await this.loadMeta(bookId);
    const total = meta?.pages ?? (await this.options.books?.loadBook(bookId))?.value.pages ?? 0;
    if (total === 0) return undefined;
    const pages = (await this.loadPages(bookId, total)) ?? [];
    if (pages.length === 0) return undefined;
    const found = force ? dissect(pages, true) : meta?.kind === 'slides' ? { likely: false, parts: [] } : dissect(pages);
    const chapters = force
      ? analyzeContent({ pages, marks: meta?.marks ?? [], labels: meta?.labels ?? null, kind: 'pdf', name: meta?.name ?? 'article', total }).chapters
      : meta?.chapters.map((c) => ({ ...c })) ?? [];
    return { found, chapters };
  }

  async renderPartClips(bookId: string, partId: string, signal?: AbortSignal): Promise<readonly PageClip[]> {
    if (!PART_ID.test(partId)) return [];
    const info = await this.articleForBook(bookId);
    const part: ArticlePart | undefined = info?.found.parts.find((p) => p.id === partId);
    if (!part || part.cuts.length === 0) return [];
    const out: PageClip[] = [];
    for (const group of groupCutsByPage(part.cuts)) {
      throwIfAborted(signal);
      const png = await this.renderPngBytes(bookId, group.page, signal);
      if (!png) continue;
      const dims = pngDimensions(png);
      if (!dims) continue;
      for (const cut of group.cuts) {
        const rect = cutToPixelRect(cut, dims.w, dims.h);
        if (!rect || !this.options.imageOps.cropPng) continue;
        const cropped = this.options.imageOps.cropPng(png, rect);
        if (cropped) out.push({ page: group.page, png: cropped, rect, mimeType: 'image/png' });
      }
    }
    return out;
  }

  async renderPartClip(bookId: string, partId: string, signal?: AbortSignal): Promise<PageClip | undefined> {
    const clips = await this.renderPartClips(bookId, partId, signal);
    return clips[0];
  }

  async renderClipping(bookId: string, clipping: Clipping, signal?: AbortSignal): Promise<PageClip | undefined> {
    if (clipping.part) return this.renderPartClip(bookId, clipping.part, signal);
    if (!clipping.page || !clipping.from) return undefined;
    const page = await this.loadOnePage(bookId, clipping.page);
    if (!page) return undefined;
    const cut = between(page, clipping.page, clipping.from, clipping.to ?? clipping.from);
    if (typeof cut === 'string') return undefined;
    const png = await this.renderPngBytes(bookId, clipping.page, signal);
    if (!png || !this.options.imageOps.cropPng) return undefined;
    const dims = pngDimensions(png);
    if (!dims) return undefined;
    const rect = cutToPixelRect(cut, dims.w, dims.h);
    if (!rect) return undefined;
    const cropped = this.options.imageOps.cropPng(png, rect);
    return cropped ? { page: clipping.page, png: cropped, rect, mimeType: 'image/png' } : undefined;
  }

  private async loadOnePage(bookId: string, no: number): Promise<BookPage | undefined> {
    const cached = await this.store.readJson<BookPage>(artifactKeys.pageText(bookId, no));
    if (cached) return cached;
    return (await this.loadPages(bookId, no))?.[no - 1];
  }

  private async loadPages(bookId: string, total: number): Promise<readonly BookPage[] | undefined> {
    const out: (BookPage | undefined)[] = [];
    let complete = true;
    for (let no = 1; no <= total; no += 1) {
      const cached = await this.store.readJson<BookPage>(artifactKeys.pageText(bookId, no));
      out.push(cached ?? undefined);
      if (!cached) complete = false;
    }
    if (complete) return out as BookPage[];
    if (this.options.books) {
      const snap = await this.options.books.loadBookText(bookId).catch(() => null);
      if (snap && snap.value.length >= total) return snap.value;
    }
    const source = await this.sourceForBook(bookId);
    if (!source) return undefined;
    const missing: number[] = [];
    for (let no = 1; no <= total; no += 1) if (!out[no - 1]) missing.push(no);
    const extracted = await this.options.pdf.extract(source, { pages: missing });
    if (extracted.ok) {
      for (let i = 0; i < extracted.pages.length; i += 1) {
        const no = missing[i];
        const page = extracted.pages[i];
        if (no !== undefined && page) {
          await this.store.writeJson(artifactKeys.pageText(bookId, no), page);
          out[no - 1] = page;
        }
      }
    }
    return out.filter((p): p is BookPage => Boolean(p));
  }

  createPageIndexRunner(bookStore?: IndexBookStore): PageIndexRunner {
    const books = bookStore ?? this.indexBookStoreFromOptions();
    if (!books) throw new GrindError('unsupported_capability', '逐页索引需要一个资料元数据存储');
    return new PageIndexRunner({
      store: this.store,
      pdf: this.options.pdf,
      sourceFor: (bookId) => this.sourceForBook(bookId),
      books,
    });
  }

  private indexBookStoreFromOptions(): IndexBookStore | undefined {
    const books = this.options.books;
    if (!books) return undefined;
    return {
      loadBook: async (bookId) => {
        const snap = await books.loadBook(bookId);
        return snap ? { value: snap.value as unknown as Book, revision: snap.revision } : undefined;
      },
      saveBook: async (book, expectedRevision) => {
        await books.saveBook(book.id, book as unknown as LibraryBook, expectedRevision);
      },
    };
  }

  async importPhotos(
    files: readonly PhotoInput[],
    options: { readonly name?: string; readonly signal?: AbortSignal } = {},
  ): Promise<AppendPhotosResult> {
    const { book, skipped } = await this.buildPhotoBook(files, options);
    return { bookId: book.id, added: book.pages, skipped, pages: book.pages };
  }

  private async buildPhotoBook(
    files: readonly PhotoInput[],
    options: { readonly name?: string; readonly signal?: AbortSignal },
  ) {
    const signal = this.signalWithLifetime(options.signal);
    const platform = this.options.platform ?? process.platform;
    const canHandleHeic = Boolean(this.options.buildPhotosPdf) || platform === 'darwin';
    const plan = planPhotos(files, { platform, canHandleHeic });
    if (plan.items.length === 0) throw new GrindError('validation', '没有可导入的照片', { details: { reason: 'empty-photos' } });
    const hash = createHash('sha256');
    for (const photo of plan.items) hash.update(photo.bytes);
    const pdfBytes = await this.buildPhotosPdfBytes(plan.items, signal);
    if (pdfBytes.byteLength > MAX_PDF_BYTES) throw pdfSizeError(pdfBytes.byteLength, MAX_PDF_BYTES);
    const built = await this.importPdfArtifact(pdfBytes, {
      contentHash: hash.digest('hex'),
      displayName: options.name ?? bareName(plan.items[0]!.name),
      kind: 'photos',
      signal,
      forceScanAll: true,
    });
    const hashes = plan.items.map((item) => item.hash);
    await this.store.writeJson(artifactKeys.photoHashes(built.book.id), hashes);
    const meta = await this.loadMeta(built.book.id);
    if (meta) {
      const updated: StoredDocumentMeta = {
        ...meta,
        photoHashes: hashes,
        scanAll: Array.from({ length: built.book.pages }, (_, i) => i + 1),
        blank: [],
      };
      await this.store.writeJson(artifactKeys.meta(built.book.id), updated);
      this.rememberMeta(updated);
    }
    return { ...built, book: { ...built.book, blank: [] }, skipped: plan.skippedExisting };
  }

  async appendPhotos(bookId: string, files: readonly PhotoInput[], signal?: AbortSignal): Promise<AppendPhotosResult> {
    const sig = this.signalWithLifetime(signal);
    const meta = await this.loadMeta(bookId);
    if (!meta || meta.kind !== 'photos') throw new GrindError('validation', '只能向照片资料追加照片', { details: { reason: 'not-photo-book' } });
    const platform = this.options.platform ?? process.platform;
    const plan = planPhotos(files, {
      platform,
      canHandleHeic: Boolean(this.options.buildPhotosPdf) || platform === 'darwin',
      existingHashes: meta.photoHashes ?? [],
    });
    if (plan.items.length === 0) return { bookId, added: 0, skipped: plan.skippedExisting, pages: meta.pages };

    const newPdf = await this.buildPhotosPdfBytes(plan.items, sig);
    const newExtract = await this.options.pdf.extract({ bytes: newPdf }, { signal: sig });
    if (!newExtract.ok || newExtract.pages.length === 0) throw pdfTroubleError(newExtract.ok ? 'broken' : newExtract.trouble);

    const oldPdf = await this.store.readBinary(artifactKeys.pdf(bookId));
    if (!oldPdf) throw new GrindError('not_found', '找不到原有照片 PDF');
    if (!this.options.pdf.merge) throw new GrindError('unsupported_capability', '当前 PDF 引擎不支持合并追加页');
    const mergedPdf = await this.options.pdf.merge([oldPdf, newPdf], sig);
    if (mergedPdf.byteLength > MAX_PDF_BYTES) throw pdfSizeError(mergedPdf.byteLength, MAX_PDF_BYTES);

    const oldTotal = meta.pages;
    const addedCount = newExtract.pages.length;
    const newTotal = oldTotal + addedCount;
    await this.store.writeBinary(artifactKeys.pdf(bookId), mergedPdf);
    this.sourceCache.delete(bookId);
    for (let i = 0; i < newExtract.pages.length; i += 1) {
      await this.store.writeJson(artifactKeys.pageText(bookId, oldTotal + i + 1), newExtract.pages[i]);
    }
    const appendedChapters = pageRangeChapters(newTotal, 'photos')
      .filter((c) => c.to > oldTotal)
      .map((c) => (c.from < oldTotal + 1 ? { ...c, from: oldTotal + 1 } : c));
    const nextMeta: StoredDocumentMeta = {
      ...meta,
      pages: newTotal,
      blank: [...meta.blank, ...blankOf(newExtract.pages).map((n) => n + oldTotal)].sort((a, b) => a - b),
      scanAll: Array.from({ length: newTotal }, (_, i) => i + 1),
      chapters: [...meta.chapters.filter((c) => c.from <= oldTotal), ...appendedChapters],
      photoHashes: [...(meta.photoHashes ?? []), ...plan.items.map((i) => i.hash)],
    };
    await this.store.writeJson(artifactKeys.meta(bookId), nextMeta);
    this.rememberMeta(nextMeta);

    if (this.options.books) {
      const bookSnap = await this.options.books.loadBook(bookId);
      const textSnap = await this.options.books.loadBookText(bookId);
      if (bookSnap && textSnap) {
        const pages = [...textSnap.value, ...newExtract.pages];
        const old = bookSnap.value as unknown as Book;
        const ocrState = await this.store.readJson<{ done: readonly number[] }>(artifactKeys.ocrState(bookId));
        const done = new Set(ocrState?.done ?? []);
        const nextBook = {
          ...old,
          pages: newTotal,
          chapters: nextMeta.chapters,
          blank: nextMeta.blank,
          scanAll: nextMeta.scanAll,
          scan: { all: nextMeta.scanAll, todo: nextMeta.scanAll.filter((n) => !done.has(n)) },
        };
        await this.options.books.saveBookText(bookId, pages, textSnap.revision).catch(() => undefined);
        await this.options.books.saveBook(bookId, nextBook as unknown as LibraryBook, bookSnap.revision).catch(() => undefined);
      }
    }
    return { bookId, added: addedCount, skipped: plan.skippedExisting, pages: newTotal };
  }

  private async buildPhotosPdfBytes(items: readonly PhotoInput[], signal: AbortSignal): Promise<Uint8Array> {
    throwIfAborted(signal);
    if (this.options.buildPhotosPdf) return this.options.buildPhotosPdf(items, signal);
    if (items.every((item) => photoType(item.bytes) === 'jpg')) return photosToPdf(items.map((i) => i.bytes));
    throw new GrindError('unsupported_capability', '当前环境无法将非 JPEG 照片转换为 PDF', { details: { reason: 'photo-codec-missing' } });
  }

  async dispose(): Promise<void> {
    if (this.disposed) return;
    this.disposed = true;
    this.lifetime.abort();
    this.ocr.dispose();
    const cleanups = [
      this.options.pdf.dispose?.(),
      this.options.office?.dispose?.(),
      this.options.rasterizer?.dispose?.(),
    ];
    await Promise.allSettled(cleanups.map((p) => Promise.resolve(p)));
  }
}
