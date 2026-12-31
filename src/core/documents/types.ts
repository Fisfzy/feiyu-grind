import type { LibraryRepository } from '../../contracts/repositories';
import type { DocumentImportOutput, LibraryBook, OcrConfirmation } from '../library/types';
import type { FoundArticle } from '../model/book/article';
import type { FoundExam } from '../model/book/exam';
import type { OfficeKind } from '../model/book/formats';
import type { Mark } from '../model/book/outline';
import type { Picture } from '../model/book/paper';
import type { Book, BookKind, BookPage, Chapter, PageLine, Reader, ReadTrouble, ReadWays, Span } from '../model/book/types';

/** Hard PDF size ceiling: 120 MiB. Checked before reading or spawning a subprocess. */
export const MAX_PDF_BYTES = 120 * 1024 * 1024;
export const MAX_OFFICE_BYTES = 50 * 1024 * 1024;
export const MAX_PHOTO_TOTAL_BYTES = 120 * 1024 * 1024;
export const MAX_SINGLE_PHOTO_BYTES = 40 * 1024 * 1024;

export const PDF_READER_HEAP_MB = 384;
export const PDF_IDLE_TIMEOUT_MS = 45_000;
export const PDF_DRAW_TIMEOUT_MS = 60_000;
export const OFFICE_TIMEOUT_MS = 90_000;
export const VISION_TIMEOUT_MS = 90_000;
export const MODEL_OCR_TIMEOUT_MS = 100_000;

export type DocumentFormat = 'pdf' | 'office' | 'photo';

export interface PhotoInput {
  readonly name: string;
  readonly bytes: Uint8Array;
}

export type PdfTrouble = 'locked' | 'broken' | 'heavy' | 'unread';

export interface PdfReadSource {
  readonly bytes?: Uint8Array;
  readonly filePath?: string;
}

export interface PdfExtractOptions {
  readonly pages?: readonly number[];
  readonly signal?: AbortSignal;
  readonly onPage?: (page: BookPage, pageNumber: number) => void | Promise<void>;
}

export interface PdfExtractSuccess {
  readonly ok: true;
  readonly pages: readonly BookPage[];
  readonly marks: readonly Mark[];
  readonly labels: readonly string[] | null;
  readonly total: number;
  readonly stopped?: boolean;
}

export interface PdfExtractFailure {
  readonly ok: false;
  readonly trouble: PdfTrouble;
  readonly partialPages?: readonly BookPage[];
  readonly total?: number;
  readonly marks?: readonly Mark[];
  readonly labels?: readonly string[] | null;
  readonly stopped?: boolean;
}

export type PdfExtractOutcome = PdfExtractSuccess | PdfExtractFailure;

export interface PdfPlateOutcome {
  readonly plates: ReadonlyMap<number, Uint8Array>;
  readonly rough?: ReadonlyMap<number, Uint8Array>;
  readonly rest: readonly number[];
  readonly subPdf?: Uint8Array;
}

/** Crash-isolated PDF.js reader (text, bookmarks, labels, scanned page plates). */
export interface PdfEngine {
  extract(source: PdfReadSource, options?: PdfExtractOptions): Promise<PdfExtractOutcome>;
  renderPlates?(source: PdfReadSource, pages: readonly number[], longEdge?: number, signal?: AbortSignal): Promise<PdfPlateOutcome>;
  extractSubPdf?(source: PdfReadSource, pages: readonly number[], signal?: AbortSignal): Promise<Uint8Array>;
  merge?(pdfs: readonly Uint8Array[], signal?: AbortSignal): Promise<Uint8Array>;
  dispose?(): void | Promise<void>;
}

/** Full vector/text page rasterizer fallback (e.g. macOS Quartz or a canvas factory). */
export interface PageRasterizer {
  renderPages(
    source: { readonly pdfBytes?: Uint8Array; readonly pdfPath?: string },
    pages: readonly number[],
    options: { readonly longEdge?: number; readonly signal?: AbortSignal },
  ): Promise<ReadonlyMap<number, Uint8Array>>;
  dispose?(): void | Promise<void>;
}

export interface OfficeConverterPort {
  ready(): Promise<boolean> | boolean;
  toPdf(bytes: Uint8Array, kind: OfficeKind, options?: { readonly fileName?: string; readonly signal?: AbortSignal }): Promise<Uint8Array>;
  dispose?(): void | Promise<void>;
}

/** Platform PNG codec helpers needed by the OCR and clipping services. */
export interface ImageOpsPort {
  grayOf(png: Uint8Array): { readonly w: number; readonly h: number; readonly light: Uint8Array } | undefined;
  turnedPng(png: Uint8Array, turn: 90 | 180 | 270): Uint8Array | undefined;
  cropPng?(png: Uint8Array, box: PixelRect): Uint8Array | undefined;
  encodeRgba?(picture: Picture): Uint8Array;
}

export interface PixelRect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export interface PhotoCodecPort {
  decode(bytes: Uint8Array): Promise<Picture | undefined>;
  encodeJpeg?(picture: Picture): Promise<Uint8Array>;
}

/** Offline system OCR (macOS Vision via /usr/bin/osascript). Never touches the network. */
export interface SystemOcrPort {
  ready(): boolean;
  readPdfFile(pdfPath: string, pages: readonly number[], signal?: AbortSignal): Promise<ReadonlyMap<number, readonly PageLine[]>>;
  photosToPdf?(files: readonly string[], outPdf: string, signal?: AbortSignal): Promise<void>;
}

export interface ModelSeen {
  readonly turn: 0 | 90 | 180 | 270;
  readonly lines: readonly string[];
}

export interface ModelOcrChoices {
  readonly chosen?: (Reader & { readonly sees: boolean }) | undefined;
  readonly others: readonly Reader[];
}

export interface ModelOcrPort {
  choices(): Promise<ModelOcrChoices>;
  supportsImage?(reader: Reader): Promise<boolean>;
  readPage(reader: Reader, png: Uint8Array, page: { readonly no: number; readonly of: number; readonly name: string }, signal: AbortSignal): Promise<ModelSeen>;
}

export class OcrReadError extends Error {
  constructor(readonly trouble: ReadTrouble, message: string = trouble) {
    super(message);
    this.name = 'OcrReadError';
  }
}

/** Minimal JSON + binary artifact store. Keys are relative POSIX paths validated by the store. */
export interface ArtifactStore {
  readBinary(key: string): Promise<Uint8Array | null>;
  writeBinary(key: string, data: Uint8Array): Promise<void>;
  readJson<T>(key: string): Promise<T | null>;
  writeJson(key: string, value: unknown): Promise<void>;
  exists(key: string): Promise<boolean>;
  remove(key: string): Promise<void>;
  removePrefix(prefix: string): Promise<void>;
}

export type VaultBookRepository = Pick<
  LibraryRepository<LibraryBook, BookPage[]>,
  'loadBook' | 'saveBook' | 'loadBookText' | 'saveBookText'
>;

export interface StoredDocumentMeta {
  readonly bookId: string;
  readonly name: string;
  readonly kind: BookKind;
  readonly pages: number;
  readonly tall: number;
  readonly blank: number[];
  readonly scanAll: number[];
  readonly shift?: number | undefined;
  readonly chapters: readonly Chapter[];
  readonly sourcePdfSha256: string;
  readonly addedAt: string;
  readonly marks: readonly Mark[];
  readonly labels?: readonly string[] | null | undefined;
  readonly sourceFilePath?: string | undefined;
  readonly photoHashes?: readonly string[] | undefined;
}

export interface OcrProgressState {
  readonly done: readonly number[];
  readonly by?: string | undefined;
  readonly trouble?: string | undefined;
  readonly updatedAt: string;
}

export interface OcrRunRequest {
  readonly bookId: string;
  readonly confirmation: OcrConfirmation;
  /** Explicit model reader when engine is a model. */
  readonly reader?: Reader | undefined;
  readonly signal?: AbortSignal | undefined;
}

export interface PageIndexOptions {
  readonly signal?: AbortSignal | undefined;
  readonly batchSize?: number | undefined;
  readonly onProgress?: ((book: Book) => void) | undefined;
}

export interface DocumentPipelineOptions {
  readonly store: ArtifactStore;
  readonly pdf: PdfEngine;
  readonly office?: OfficeConverterPort | undefined;
  readonly rasterizer?: PageRasterizer | undefined;
  readonly systemOcr?: SystemOcrPort | undefined;
  readonly modelOcr?: ModelOcrPort | undefined;
  readonly imageOps: ImageOpsPort;
  readonly photoCodec?: PhotoCodecPort | undefined;
  /** Vault repository used to persist per-page OCR and updated outline. */
  readonly books?: VaultBookRepository | undefined;
  /** Resolves Vault-relative sourcePath (e.g. "教材/a.pdf") to PDF bytes. */
  readonly readSourceBytes?: ((sourcePath: string, signal?: AbortSignal) => Promise<Uint8Array>) | undefined;
  readonly isMac?: boolean | undefined;
  readonly platform?: string | undefined;
  readonly now?: (() => Date) | undefined;
  readonly ocrConcurrency?: number | undefined;
  /** Normalizes macro-enabled / slideshow Office ZIPs (plainOffice on platform). */
  readonly normalizeOffice?: ((bytes: Uint8Array, kind: OfficeKind) => Uint8Array) | undefined;
  /** Builds a PDF from photo plan items on platform (Mac CoreImage / straighten+JPEG / JPEG passthrough). */
  readonly buildPhotosPdf?: ((items: readonly PhotoInput[], signal?: AbortSignal) => Promise<Uint8Array>) | undefined;
  /** Materializes stored PDF bytes to an OS temp file for subprocess tools that need a path. */
  readonly materializeTempPdf?: ((bookId: string, bytes: Uint8Array) => Promise<{ readonly path: string; readonly cleanup: () => Promise<void> }>) | undefined;
  readonly ocrRetriesMs?: readonly number[] | undefined;
}

export type { Book, BookKind, BookPage, Chapter, DocumentImportOutput, FoundArticle, FoundExam, OcrConfirmation, Picture, ReadWays,Span };
