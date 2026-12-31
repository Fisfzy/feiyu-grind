import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import type { BinaryAssetRepository } from '../../contracts/repositories';
import { DesktopDocumentPipeline } from '../../core/documents/pipeline';
import type {
  ArtifactStore,
  DocumentPipelineOptions,
  ImageOpsPort,
  ModelOcrPort,
  OfficeConverterPort,
  PageRasterizer,
  PdfEngine,
  PdfExtractOptions,
  PdfExtractOutcome,
  PdfPlateOutcome,
  PdfReadSource,
  PhotoCodecPort,
  SystemOcrPort,
} from '../../core/documents/types';
import type { LibraryDocumentBackendRegistry } from '../../core/library/documents';
import { MacVisionOcr, QuartzPageRenderer } from './macVision';
import { LibreOfficeConverter } from './officeConverter';
import { PdfSubprocessReader } from './pdfSubprocessReader';
import { createDefaultPhotoPdfBuilder } from './photoPdfBuilder';
import { plainOffice } from './plainOffice';
import { nodeImageOps, pngPhotoCodec } from './png';
import { FileArtifactStore, VaultArtifactStore } from './stores';

class LazyPdfEngine implements PdfEngine {
  private inner: PdfEngine | undefined;
  constructor(private readonly make: () => PdfEngine) {}

  private get(): PdfEngine {
    this.inner ??= this.make();
    return this.inner;
  }

  extract(source: PdfReadSource, options?: PdfExtractOptions): Promise<PdfExtractOutcome> {
    return this.get().extract(source, options);
  }

  renderPlates(source: PdfReadSource, pages: readonly number[], longEdge?: number, signal?: AbortSignal): Promise<PdfPlateOutcome> {
    const target = this.get();
    if (!target.renderPlates) return Promise.resolve({ plates: new Map(), rest: [...pages] });
    return target.renderPlates(source, pages, longEdge, signal);
  }

  async extractSubPdf(source: PdfReadSource, pages: readonly number[], signal?: AbortSignal): Promise<Uint8Array> {
    const target = this.get();
    if (!target.extractSubPdf) throw new Error('sub-pdf extraction unsupported by engine');
    return target.extractSubPdf(source, pages, signal);
  }

  async merge(pdfs: readonly Uint8Array[], signal?: AbortSignal): Promise<Uint8Array> {
    const target = this.get();
    if (!target.merge) throw new Error('PDF merge unsupported by engine');
    return target.merge(pdfs, signal);
  }

  async dispose(): Promise<void> {
    await this.inner?.dispose?.();
  }
}

export interface CreateDesktopDocumentOptions {
  readonly store?: ArtifactStore;
  readonly storeDir?: string;
  readonly binaryAssets?: BinaryAssetRepository;
  readonly vaultPrefix?: string;
  readonly pdf?: PdfEngine;
  readonly readerPath?: string;
  readonly readerSource?: string | (() => string);
  readonly readerSourceBrotliBase64?: string | (() => string);
  readonly office?: OfficeConverterPort;
  readonly sofficePath?: string;
  readonly rasterizer?: PageRasterizer;
  readonly systemOcr?: SystemOcrPort;
  readonly modelOcr?: ModelOcrPort;
  readonly imageOps?: ImageOpsPort;
  readonly photoCodec?: PhotoCodecPort;
  readonly books?: DocumentPipelineOptions['books'];
  readonly readSourceBytes?: DocumentPipelineOptions['readSourceBytes'];
  readonly ocrConcurrency?: number;
  readonly ocrRetriesMs?: readonly number[];
  readonly now?: () => Date;
  readonly platform?: string;
}

function materializeTempPdfImpl(): NonNullable<DocumentPipelineOptions['materializeTempPdf']> {
  return async (_bookId, bytes) => {
    const dir = await mkdtemp(join(tmpdir(), 'grind-ocr-pdf-'));
    const path = join(dir, 'input.pdf');
    await writeFile(path, bytes, { mode: 0o600 });
    return {
      path,
      cleanup: async () => {
        await rm(dir, { recursive: true, force: true, maxRetries: 3 }).catch(() => undefined);
      },
    };
  };
}

/**
 * Assembles the desktop document pipeline implementing LibraryDocumentBackend.
 * Pass readerSource: () => PDF_READER_SOURCE (from virtual:grind-pdf-reader) when embedding into main.js.
 */
export function createDesktopDocumentBackend(options: CreateDesktopDocumentOptions = {}): DesktopDocumentPipeline {
  const store: ArtifactStore =
    options.store ??
    (options.storeDir
      ? new FileArtifactStore(options.storeDir)
      : options.binaryAssets
        ? new VaultArtifactStore(options.binaryAssets, options.vaultPrefix ?? 'DSH-Grind')
        : new FileArtifactStore(join(tmpdir(), 'obsidsh-grind-documents')));

  const pdf: PdfEngine =
    options.pdf ??
    (options.readerSource !== undefined || options.readerSourceBrotliBase64 !== undefined || options.readerPath
      ? new LazyPdfEngine(() => {
          const src = typeof options.readerSource === 'function' ? options.readerSource() : options.readerSource;
          const gz = typeof options.readerSourceBrotliBase64 === 'function' ? options.readerSourceBrotliBase64() : options.readerSourceBrotliBase64;
          return new PdfSubprocessReader({
            ...(src !== undefined ? { readerSource: src } : {}),
            ...(gz !== undefined ? { readerSourceBrotliBase64: gz } : {}),
            ...(options.readerPath ? { readerPath: options.readerPath } : {}),
          });
        })
      : (() => {
          throw new Error('T31 文档后端需要 readerSource（内嵌 PDF reader）或 readerPath');
        })());

  const office = options.office ?? new LibreOfficeConverter({ ...(options.sofficePath ? { sofficePath: options.sofficePath } : {}) });
  const systemOcr = options.systemOcr ?? new MacVisionOcr();
  const rasterizer = options.rasterizer ?? new QuartzPageRenderer();
  const imageOps = options.imageOps ?? nodeImageOps;
  const photoCodec = options.photoCodec ?? pngPhotoCodec;
  const buildPhotosPdf = createDefaultPhotoPdfBuilder({
    systemPhotosToPdf: systemOcr.photosToPdf ? (files, outPdf, signal) => systemOcr.photosToPdf!(files, outPdf, signal) : undefined,
    systemReady: () => systemOcr.ready(),
    photoCodec,
  });

  return new DesktopDocumentPipeline({
    store,
    pdf,
    office,
    rasterizer,
    systemOcr,
    imageOps,
    photoCodec,
    normalizeOffice: (bytes) => plainOffice(bytes),
    buildPhotosPdf,
    materializeTempPdf: materializeTempPdfImpl(),
    ...(options.modelOcr ? { modelOcr: options.modelOcr } : {}),
    ...(options.books ? { books: options.books } : {}),
    ...(options.readSourceBytes ? { readSourceBytes: options.readSourceBytes } : {}),
    ...(options.ocrConcurrency !== undefined ? { ocrConcurrency: options.ocrConcurrency } : {}),
    ...(options.ocrRetriesMs !== undefined ? { ocrRetriesMs: options.ocrRetriesMs } : {}),
    ...(options.now ? { now: options.now } : {}),
    ...(options.platform ? { platform: options.platform } : {}),
  });
}

export function registerDesktopDocuments(
  registry: LibraryDocumentBackendRegistry,
  options: CreateDesktopDocumentOptions,
): { readonly backend: DesktopDocumentPipeline; readonly unregister: () => void } {
  const backend = createDesktopDocumentBackend(options);
  const unregister = registry.register(backend);
  return { backend, unregister };
}

export * from './macVision';
export * from './modelOcr';
export * from './officeConverter';
export type { BundledPdfReader,BundlePdfReaderOptions } from './pdfBundle';
export * from './pdfSubprocessReader';
export * from './photoPdfBuilder';
export * from './plainOffice';
export * from './png';
export * from './stores';
