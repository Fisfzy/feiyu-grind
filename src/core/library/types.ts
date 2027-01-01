import type { TFile } from 'obsidian';

import type { Book, BookKind, BookPage, Chapter, CourseBook, Span } from '../../core/model/book/types';

export const MOST_NOTES = 200;
export const MOST_DROP = 5000;
export const MAX_TEXT_BYTES = 20 * 1024 ** 2;

export type LibrarySourceKind =
  | 'current-note'
  | 'selection'
  | 'notes'
  | 'folder'
  | 'file'
  | 'files'
  | 'text';

export interface LibraryOrigin {
  readonly path: string;
  readonly name: string;
  readonly title: string;
  readonly linktext: string;
  readonly link: string;
  readonly backlink: string;
  readonly heading?: string | undefined;
  readonly lineStart?: number | undefined;
  readonly lineEnd?: number | undefined;
  readonly mtime: number;
  readonly size: number;
  readonly sourceHash: string;
  readonly contentHash: string;
  readonly tags: readonly string[];
  readonly links: readonly string[];
  readonly frontmatter?: Readonly<Record<string, unknown>> | undefined;
}

export interface LibraryBook extends Book {
  readonly contentHash: string;
  readonly scanAll?: readonly number[];
  readonly sourceKind: LibrarySourceKind;
  readonly tags: readonly string[];
  readonly links: readonly string[];
  readonly origins: readonly LibraryOrigin[];
  readonly origin?: LibraryOrigin | undefined;
  readonly picks: Span[];
}

export interface LibrarySourceStatus {
  readonly origin: LibraryOrigin;
  readonly status: 'unchanged' | 'modified' | 'missing';
  readonly currentMtime?: number | undefined;
}

export interface LibraryImportOptions {
  readonly drop?: number | undefined;
  readonly name?: string | undefined;
  readonly chapterNumbers?: readonly number[] | undefined;
  readonly signal?: AbortSignal | undefined;
}

export interface LibraryFolderImportOptions extends LibraryImportOptions {
  readonly picks?: readonly string[] | undefined;
  readonly includeTxt?: boolean | undefined;
}

export interface LibrarySelectionImportOptions {
  readonly text: string;
  readonly file?: TFile | string | undefined;
  readonly path?: string | undefined;
  readonly fromLine?: number | undefined;
  readonly toLine?: number | undefined;
  readonly heading?: string | undefined;
  readonly name?: string | undefined;
  readonly chapterNumbers?: readonly number[] | undefined;
  readonly signal?: AbortSignal | undefined;
}

export interface LibraryImportResult {
  readonly book: LibraryBook;
  readonly skipped: readonly string[];
  readonly existed: boolean;
}

export type LibraryChangeEvent =
  | { readonly type: 'imported'; readonly bookId: string; readonly existed: boolean }
  | { readonly type: 'removed'; readonly bookId: string }
  | { readonly type: 'picks-changed'; readonly bookId: string; readonly picks: readonly Span[] }
  | { readonly type: 'source-changed'; readonly paths: readonly string[] }
  | { readonly type: 'shelf-external'; readonly bookId?: string | undefined; readonly path: string };

export interface ChapterSelectionInput {
  readonly chapterNumbers?: readonly number[] | undefined;
  readonly leafIndices?: readonly number[] | undefined;
  readonly spans?: readonly Span[] | undefined;
}

export type { Book, BookKind, BookPage, Chapter, CourseBook, Span };

export type DocumentExtensionKind = 'pdf' | 'office' | 'photo';

export interface PageImage {
  readonly data: Uint8Array | string;
  readonly mimeType: string;
}

export interface DocumentImportRequest {
  readonly name: string;
  readonly extension: string;
  readonly bytes?: Uint8Array | undefined;
  readonly sourcePath?: string | undefined;
  readonly signal?: AbortSignal | undefined;
}

export interface DocumentImportOutput {
  /** Identity of the original file, before conversion, page extraction or OCR. */
  readonly bookId?: string;
  readonly contentHash?: string;
  readonly name: string;
  readonly kind: BookKind;
  readonly pages: readonly BookPage[];
  readonly chapters: readonly Chapter[];
  readonly blank?: readonly number[] | undefined;
  readonly shift?: number | undefined;
  readonly tall?: number | undefined;
  readonly scan?: Book['scan'];
  readonly scanAll?: readonly number[];
  readonly exam?: Book['exam'];
  readonly article?: Book['article'];
}

export interface OcrConfirmation {
  readonly confirmed: boolean;
  readonly pageNumbers?: readonly number[] | undefined;
  readonly engine?: string | undefined;
  readonly at: string;
}

export interface OcrRequest {
  readonly bookId: string;
  readonly pageNumbers?: readonly number[] | undefined;
  readonly confirmation: OcrConfirmation;
  readonly signal?: AbortSignal | undefined;
}

export interface OcrPageText {
  readonly page: number;
  readonly text: string;
  readonly loose?: boolean | undefined;
}

export interface OcrResult {
  readonly pages: readonly OcrPageText[];
  readonly remainingTodo: readonly number[];
  readonly engine: string;
}

/**
 * Stable extension port for T31 (PDF, Office, OCR and page image rendering).
 * T21 ships no implementation and never creates T31 directories; callers receive
 * `unsupported_capability` until a backend is registered here.
 */
export interface LibraryDocumentBackend {
  readonly id: string;
  supports(name: string): boolean;
  importDocument?(request: DocumentImportRequest): Promise<DocumentImportOutput>;
  recognizePages?(request: OcrRequest): Promise<OcrResult>;
  renderPage?(bookId: string, page: number, signal?: AbortSignal): Promise<PageImage | undefined>;
  dispose?(): void | Promise<void>;
}
