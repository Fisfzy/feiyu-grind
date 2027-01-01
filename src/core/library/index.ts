export type { CourseBooksResolver, CourseMaterialGrant, CourseMaterialSummary, LibraryAccessPolicyOptions } from './access';
export { LibraryAccessPolicy } from './access';
export {
  findVaultBacklinks,
  linktextForFile,
  originBacklinkMarkdown,
  originLinkText,
  resolveOriginFile,
  wikiLinkFor,
} from './backlinks';
export { assertOcrConfirmed, LibraryDocumentBackendRegistry, ocrRequestPages } from './documents';
export { contentHashBookId, contentHashOf, notesId, sha256Hex } from './hash';
export type { LibraryShelfOptions } from './LibraryShelf';
export { LibraryShelf } from './LibraryShelf';
export type { AddTrouble, NoteMeta, PreparedNote } from './markdown';
export {
  BookError,
  frontmatterOf,
  layOut,
  markdownLines,
  MAX_BYTES,
  noteMetaFromCache,
  prepareNote,
  sanitizeFrontmatter,
  textBook,
  textLines,
  transformWikilinksOutsideMath,
  wordsOf,
} from './markdown';
export { renamed } from './rename';
export {
  chapterNumbersCovering,
  intersectSpans,
  isWithinPicks,
  picksForChapterNumbers,
  resolveChapterSelection,
  toCourseBook,
  validatePicks,
} from './selection';
export type {
  ChapterSelectionInput,
  DocumentExtensionKind,
  DocumentImportOutput,
  DocumentImportRequest,
  LibraryBook,
  LibraryChangeEvent,
  LibraryFolderImportOptions,
  LibraryImportOptions,
  LibraryImportResult,
  LibraryOrigin,
  LibrarySelectionImportOptions,
  LibrarySourceKind,
  LibrarySourceStatus,
  OcrConfirmation,
  OcrPageText,
  OcrRequest,
  OcrResult,
  PageImage,
  Span,
} from './types';
export { MAX_TEXT_BYTES, MOST_DROP, MOST_NOTES } from './types';
