import './bareDom';
import 'pdfjs-dist/legacy/build/pdf.worker.mjs';

import { closeSync, fstatSync, mkdirSync, openSync, readSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import type { PDFDocumentProxy } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { getDocument, OPS, PDFDataRangeTransport, Util, VerbosityLevel } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { ASSETS_B64, ASSETS_HASH, ASSETS_INDEX } from 'virtual:pdfjs-assets';

import { MAX_PDF_BYTES } from '../../core/documents/types';
import { linesOf } from '../../core/model/book/lines';
import type { Mark } from '../../core/model/book/outline';
import type { BookPage } from '../../core/model/book/types';
import type { ReaderReply, ReaderSource, ReaderTask } from './pdfProtocol';
import type { Matrix, Picture } from './plate';
import { pastedOn, plateOf, scanned } from './plate';

type Outline = Awaited<ReturnType<PDFDocumentProxy['getOutline']>>;

const TROUBLES: Readonly<Record<string, 'locked' | 'broken' | 'heavy' | 'unread'>> = {
  PasswordException: 'locked',
  InvalidPDFException: 'broken',
};
const MOST_PIXELS = 60_000_000;
const RANGE_BUDGET = 256 * 1024 * 1024;

let unpackedRoot: string | undefined;

function writeAssets(dir: string, group: string, blob: Buffer): void {
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  for (const [key, [offset, length]] of Object.entries(ASSETS_INDEX)) {
    if (!key.startsWith(`${group}/`)) continue;
    const name = key.slice(group.length + 1);
    if (!/^[A-Za-z0-9_.-]+$/.test(name)) continue;
    const target = join(dir, name);
    if (statSync(target, { throwIfNoEntry: false })?.size === length) continue;
    const tmp = `${target}.${String(process.pid)}.tmp`;
    writeFileSync(tmp, blob.subarray(offset, offset + length), { mode: 0o600 });
    renameSync(tmp, target);
  }
}

function assetsPaths(): { cmaps: string; wasm: string; standardFonts: string } {
  if (!unpackedRoot) {
    const base = join(tmpdir(), `obsidsh-grind-pdf-assets-${ASSETS_HASH.slice(0, 16)}`);
    mkdirSync(base, { recursive: true, mode: 0o700 });
    const blob = Buffer.from(ASSETS_B64, 'base64');
    writeAssets(join(base, 'cmaps'), 'cmaps', blob);
    writeAssets(join(base, 'wasm'), 'wasm', blob);
    writeAssets(join(base, 'standard_fonts'), 'standard_fonts', blob);
    unpackedRoot = base;
  }
  const withSlash = (p: string): string => `${p.replaceAll('\\', '/')}/`;
  return {
    cmaps: withSlash(join(unpackedRoot, 'cmaps')),
    wasm: withSlash(join(unpackedRoot, 'wasm')),
    standardFonts: withSlash(join(unpackedRoot, 'standard_fonts')),
  };
}

class Ranges extends PDFDataRangeTransport {
  #fd: number | undefined;
  readonly block: number;
  #received = 0;

  constructor(path: string) {
    const fd = openSync(path, 'r');
    try {
      const length = fstatSync(fd).size;
      if (length > MAX_PDF_BYTES) throw new Error('pdf too large');
      const block = length <= 8 * 1024 ** 2 ? 128 * 1024 : 64 * 1024;
      const first = new Uint8Array(Math.min(block, length));
      if (readSync(fd, first, 0, first.length, 0) !== first.length) throw new Error('incomplete read');
      super(length, first);
      this.block = block;
      this.#received = first.length;
      this.#fd = fd;
    } catch (error) {
      closeSync(fd);
      throw error;
    }
  }

  override requestDataRange(begin: number, end: number): void {
    const size = end - begin;
    if (this.#fd === undefined || begin < 0 || end > this.length || size <= 0 || this.#received + size > RANGE_BUDGET) {
      throw new Error('range unavailable');
    }
    const data = new Uint8Array(size);
    let at = 0;
    while (at < size) {
      const read = readSync(this.#fd, data, at, size - at, begin + at);
      if (!read) throw new Error('incomplete read');
      at += read;
    }
    this.#received += size;
    this.onDataRange(begin, data);
  }

  override abort(): void {
    if (this.#fd !== undefined) {
      try {
        closeSync(this.#fd);
      } catch {
        // Already closed.
      }
      this.#fd = undefined;
    }
  }
}

async function pageOf(doc: PDFDocumentProxy, no: number): Promise<BookPage> {
  const page = await doc.getPage(no);
  try {
    const view = page.getViewport({ scale: 1 });
    const { items } = await page.getTextContent();
    const pieces = items.flatMap((item) => {
      if (!('str' in item) || item.str === '') return [];
      const [a = 0, b = 0, , d = 0, x = 0, base = 0] = Util.transform(view.transform, item.transform) as number[];
      if (Math.abs(b) > Math.abs(a) * 0.05 || a <= 0) return [];
      return [{ text: item.str, x, base, w: item.width, size: Math.abs(d) || item.height }];
    });
    return { w: Math.round(view.width), h: Math.round(view.height), lines: linesOf(pieces, view.width, view.height) };
  } finally {
    page.cleanup();
  }
}

async function marksOf(doc: PDFDocumentProxy, items: Outline, level = 1): Promise<Mark[]> {
  const out: Mark[] = [];
  for (const { title, dest, items: inner } of items ?? []) {
    try {
      const to = typeof dest === 'string' ? await doc.getDestination(dest) : dest;
      const first: unknown = to?.[0];
      const page =
        typeof first === 'number'
          ? first + 1
          : first
            ? (await doc.getPageIndex(first as Parameters<PDFDocumentProxy['getPageIndex']>[0])) + 1
            : undefined;
      if (page !== undefined) out.push({ title, page, level });
    } catch {
      // Bookmark points at a missing destination: skip it.
    }
    if (level < 4) out.push(...(await marksOf(doc, inner as Outline, level + 1)));
  }
  return out;
}

async function openDoc(source: ReaderSource, strict: boolean) {
  const paths = assetsPaths();
  const input = source.file
    ? (() => {
        const range = new Ranges(source.file);
        return { params: { range, rangeChunkSize: range.block, disableAutoFetch: true, disableStream: true }, range };
      })()
    : { params: { data: new Uint8Array(source.data!) }, range: undefined };
  const task = getDocument({
    ...input.params,
    stopAtErrors: strict,
    cMapUrl: paths.cmaps,
    cMapPacked: true,
    wasmUrl: paths.wasm,
    standardFontDataUrl: paths.standardFonts,
    maxImageSize: MOST_PIXELS,
    disableFontFace: true,
    useSystemFonts: false,
    verbosity: VerbosityLevel.ERRORS,
  });
  return { task, range: input.range };
}

async function handleExtract(task: Extract<ReaderTask, { op: 'extract' }>, send: (msg: ReaderReply) => void): Promise<void> {
  let opened: Awaited<ReturnType<typeof openDoc>>;
  try {
    opened = await openDoc(task.source, false);
  } catch (error) {
    send({ id: task.id, type: 'error', trouble: TROUBLES[(error as Error | null)?.name ?? ''] ?? 'unread' });
    return;
  }
  try {
    const doc = await opened.task.promise;
    if (!Number.isSafeInteger(doc.numPages) || doc.numPages < 1) {
      send({ id: task.id, type: 'error', trouble: 'broken' });
      return;
    }
    const total = doc.numPages;
    const marks = await doc.getOutline().then((outline) => marksOf(doc, outline)).catch(() => [] as Mark[]);
    const labels = total > 100_000 ? null : await doc.getPageLabels().catch(() => null);
    send({ id: task.id, type: 'opened', total, marks, labels });
    const wanted = task.pages ? task.pages.filter((n) => Number.isInteger(n) && n >= 1 && n <= total) : Array.from({ length: total }, (_, i) => i + 1);
    for (const no of wanted) {
      try {
        const page = await pageOf(doc, no);
        send({ id: task.id, type: 'page', pageNo: no, page });
      } catch {
        send({ id: task.id, type: 'page', pageNo: no, page: { w: 595, h: 842, lines: [] } });
      }
    }
    send({ id: task.id, type: 'done', result: { kind: 'extract', ok: true, total, marks, labels } });
  } catch (error) {
    send({ id: task.id, type: 'error', trouble: TROUBLES[(error as Error | null)?.name ?? ''] ?? 'unread' });
  } finally {
    opened.range?.abort();
    await opened.task.destroy().catch(() => undefined);
  }
}

async function handlePlates(task: Extract<ReaderTask, { op: 'plates' }>): Promise<ReaderReply> {
  const { task: loading, range } = await openDoc(task.source, true);
  try {
    const doc = await loading.promise;
    const pngs = new Map<number, Uint8Array>();
    const rough = new Map<number, Uint8Array>();
    for (const no of task.pages) {
      if (!Number.isInteger(no) || no < 1 || no > doc.numPages) continue;
      try {
        const page = await doc.getPage(no);
        try {
          const { width, height } = page.getViewport({ scale: 1 });
          const view = page.getViewport({ scale: task.longEdge / Math.max(width, height) });
          const paper = { w: Math.round(view.width), h: Math.round(view.height), at: view.transform as unknown as Matrix };
          const pictureOf = (id: string): Promise<Picture | null> =>
            new Promise((resolve) => {
              (id.startsWith('g_') ? page.commonObjs : page.objs).get(id, (value: unknown) => resolve(value as Picture | null));
            });
          const { pasted, whole } = await pastedOn(await page.getOperatorList(), paper, OPS, pictureOf);
          if (whole || scanned(pasted, paper)) (whole ? pngs : rough).set(no, plateOf(pasted, paper));
        } finally {
          page.cleanup();
        }
      } catch {
        // Leave page for fallback rasterizer.
      }
    }
    const rest = task.pages.filter((no) => !pngs.has(no));
    let subPdf: Uint8Array | undefined;
    if (rest.length > 0) {
      subPdf = await doc.extractPages([{ document: null, includePages: rest.map((no) => no - 1) }]).catch(() => undefined);
    }
    return {
      id: task.id,
      type: 'plates',
      plates: {
        pngs: [...pngs.entries()],
        rough: [...rough.entries()],
        rest,
        ...(subPdf ? { subPdf } : {}),
      },
    };
  } finally {
    range?.abort();
    await loading.destroy().catch(() => undefined);
  }
}

async function handleExtractSubPdf(task: Extract<ReaderTask, { op: 'extractSubPdf' }>): Promise<ReaderReply> {
  const { task: loading, range } = await openDoc(task.source, true);
  try {
    const doc = await loading.promise;
    const bytes = await doc.extractPages([{ document: null, includePages: task.pages.map((no) => no - 1) }]);
    return { id: task.id, type: 'bytes', bytes };
  } finally {
    range?.abort();
    await loading.destroy().catch(() => undefined);
  }
}

async function handleMerge(task: Extract<ReaderTask, { op: 'merge' }>): Promise<ReaderReply> {
  const loaders: ReturnType<typeof getDocument>[] = [];
  try {
    const docs: PDFDocumentProxy[] = [];
    for (const bytes of task.datas) {
      const l = getDocument({
        data: new Uint8Array(bytes),
        standardFontDataUrl: assetsPaths().standardFonts,
            disableFontFace: true,
        useSystemFonts: false,
        verbosity: VerbosityLevel.ERRORS,
      });
      loaders.push(l);
      docs.push(await l.promise);
    }
    if (docs.length === 0) throw new Error('nothing to merge');
    const infos = docs.map((d, i) => ({
      document: i === 0 ? null : new Uint8Array(task.datas[i]!),
      includePages: Array.from({ length: d.numPages }, (_, k) => k),
    }));
    const bytes = await docs[0]!.extractPages(infos);
    return { id: task.id, type: 'bytes', bytes };
  } finally {
    await Promise.all(loaders.map((l) => l.destroy().catch(() => undefined)));
  }
}

process.once('disconnect', () => process.exit(0));
const tell = (message: ReaderReply): void => {
  if (process.connected) process.send?.(message);
};

let chain: Promise<void> = Promise.resolve();
process.on('message', (message) => {
  const task = message as ReaderTask | null;
  if (!task || typeof task !== 'object' || typeof task.id !== 'number') return;
  chain = chain
    .then(async () => {
      if (task.op === 'extract') await handleExtract(task, tell);
      else if (task.op === 'plates') tell(await handlePlates(task));
      else if (task.op === 'extractSubPdf') tell(await handleExtractSubPdf(task));
      else if (task.op === 'merge') tell(await handleMerge(task));
    })
    .catch((error: unknown) => {
      const name = (error as Error | null)?.name ?? '';
      tell({ id: task.id, type: 'error', trouble: TROUBLES[name] ?? 'unread' });
    });
});
