import { crc32, deflateRawSync, deflateSync, inflateRawSync } from 'node:zlib';

import { GrindError } from '../../../src/contracts/errors';
import { InMemoryArtifactStore } from '../../../src/core/documents/artifacts';
import type { PdfEngine, PdfExtractOptions, PdfExtractOutcome, PdfReadSource } from '../../../src/core/documents/types';
import type { BookPage, PageLine } from '../../../src/core/model/book/types';

export interface TestPdfPageSpec {
  readonly lines?: readonly string[];
  readonly bottomLabel?: string;
  readonly width?: number;
  readonly height?: number;
  readonly image?: { readonly w: number; readonly h: number; readonly rgb: Uint8Array };
}

export interface TestBookmark {
  readonly title: string;
  readonly page: number;
}

const utf16Hex = (text: string): string => {
  let hex = 'feff';
  for (let i = 0; i < text.length; i += 1) hex += text.charCodeAt(i).toString(16).padStart(4, '0');
  return hex.toUpperCase();
};

const escapePdfText = (text: string): string => text.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');

/** Builds a valid PDF 1.4 byte buffer with Helvetica text, FlateDecode images and bookmarks. */
export function buildTestPdf(spec: { pages: readonly TestPdfPageSpec[]; bookmarks?: readonly TestBookmark[] }): Uint8Array {
  const pages = spec.pages;
  const marks = spec.bookmarks ?? [];
  const hasOutlines = marks.length > 0;
  let next = hasOutlines ? 5 : 4;
  const pageObjs = pages.map(() => ({ pageNo: next++, contentNo: next++, imageNo: 0 }));
  pages.forEach((specPage, idx) => {
    if (specPage.image) pageObjs[idx]!.imageNo = next++;
  });
  const outlineStart = next;
  next += marks.length;

  const bodies: { no: number; data: Uint8Array }[] = [];
  const pushTextObj = (no: number, body: string): void => {
    bodies.push({ no, data: new TextEncoder().encode(`${no} 0 obj\n${body}\nendobj\n`) });
  };
  const pushStreamObj = (no: number, dictExtra: string, stream: Uint8Array): void => {
    const head = new TextEncoder().encode(`${no} 0 obj\n<< ${dictExtra} /Length ${String(stream.length)} >>\nstream\n`);
    const tail = new TextEncoder().encode('\nendstream\nendobj\n');
    const all = new Uint8Array(head.length + stream.length + tail.length);
    all.set(head, 0);
    all.set(stream, head.length);
    all.set(tail, head.length + stream.length);
    bodies.push({ no, data: all });
  };
  pushTextObj(1, `<< /Type /Catalog /Pages 2 0 R${hasOutlines ? ' /Outlines 4 0 R' : ''} >>`);
  pushTextObj(2, `<< /Type /Pages /Count ${String(pages.length)} /Kids [${pageObjs.map((p) => `${String(p.pageNo)} 0 R`).join(' ')}] >>`);
  pushTextObj(3, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
  if (hasOutlines) {
    const kids = marks.map((_, i) => `${String(outlineStart + i)} 0 R`);
    pushTextObj(4, `<< /Type /Outlines /Count ${String(marks.length)} /First ${kids[0]} /Last ${kids[kids.length - 1]} >>`);
  }

  pages.forEach((p, i) => {
    const refs = pageObjs[i]!;
    const w = p.width ?? 595;
    const h = p.height ?? 842;
    const resources = p.image ? `<< /Font << /F1 3 0 R >> /XObject << /Im1 ${String(refs.imageNo)} 0 R >> >>` : '<< /Font << /F1 3 0 R >> >>';
    pushTextObj(refs.pageNo, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${String(w)} ${String(h)}] /Resources ${resources} /Contents ${String(refs.contentNo)} 0 R >>`);
    const ops: string[] = [];
    if (p.image) {
      ops.push(`q ${String(w)} 0 0 ${String(h)} 0 0 cm /Im1 Do Q`);
      pushStreamObj(refs.imageNo, `/Type /XObject /Subtype /Image /Width ${String(p.image.w)} /Height ${String(p.image.h)} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /FlateDecode`, new Uint8Array(deflateSync(p.image.rgb)));
    }
    (p.lines ?? []).forEach((line, li) => {
      const y = Math.round(h - 60 - li * 20);
      ops.push(`BT /F1 13 Tf 50 ${String(y)} Td (${escapePdfText(line)}) Tj ET`);
    });
    if (p.bottomLabel !== undefined) {
      ops.push(`BT /F1 10 Tf 280 18 Td (${escapePdfText(p.bottomLabel)}) Tj ET`);
    }
    const content = ops.join('\n');
    const data = new TextEncoder().encode(content);
    const head = new TextEncoder().encode(`${String(refs.contentNo)} 0 obj\n<< /Length ${String(data.length)} >>\nstream\n`);
    const tail = new TextEncoder().encode('\nendstream\nendobj\n');
    const merged = new Uint8Array(head.length + data.length + tail.length);
    merged.set(head, 0);
    merged.set(data, head.length);
    merged.set(tail, head.length + data.length);
    bodies.push({ no: refs.contentNo, data: merged });
  });

  marks.forEach((m, i) => {
    const no = outlineStart + i;
    const prev = i > 0 ? `/Prev ${String(outlineStart + i - 1)} 0 R ` : '';
    const nextRef = i < marks.length - 1 ? `/Next ${String(outlineStart + i + 1)} 0 R ` : '';
    const destPage = pageObjs[Math.max(0, Math.min(pages.length - 1, m.page - 1))]!.pageNo;
    pushTextObj(no, `<< /Title <${utf16Hex(m.title)}> ${prev}${nextRef}/Parent 4 0 R /Dest [${String(destPage)} 0 R /XYZ 0 842 null] >>`);
  });

  const header = new TextEncoder().encode('%PDF-1.4\n%\xe2\xe3\xcf\xd3\n');
  const chunks: Uint8Array[] = [header];
  const offsets = new Map<number, number>();
  let offset = header.length;
  for (const b of bodies.sort((a, b) => a.no - b.no)) {
    offsets.set(b.no, offset);
    chunks.push(b.data);
    offset += b.data.length;
  }
  const maxObj = Math.max(...bodies.map((b) => b.no));
  const xrefStart = offset;
  const lines = [`xref`, `0 ${String(maxObj + 1)}`, '0000000000 65535 f '];
  for (let no = 1; no <= maxObj; no += 1) lines.push(`${String(offsets.get(no) ?? 0).padStart(10, '0')} 00000 n `);
  lines.push(`trailer`, `<< /Size ${String(maxObj + 1)} /Root 1 0 R >>`, 'startxref', String(xrefStart), '%%EOF', '');
  chunks.push(new TextEncoder().encode(lines.join('\n')));

  const total = chunks.reduce((sum, c) => sum + c.length, 0);
  const out = new Uint8Array(total);
  let at = 0;
  for (const c of chunks) {
    out.set(c, at);
    at += c.length;
  }
  return out;
}

export function crc32Of(data: Uint8Array): number {
  return crc32(data);
}

/** Minimal ZIP writer (deflateRaw or store) for Office content-type tests. */
export function buildZip(entries: readonly { readonly name: string; readonly text: string; readonly deflate?: boolean }[]): Uint8Array {
  const locals: Uint8Array[] = [];
  const centrals: Uint8Array[] = [];
  let offset = 0;
  for (const entry of entries) {
    const nameBytes = new TextEncoder().encode(entry.name);
    const raw = new TextEncoder().encode(entry.text);
    const data = entry.deflate === false ? raw : new Uint8Array(deflateRawSync(raw));
    const method = entry.deflate === false ? 0 : 8;
    const crc = crc32(raw);

    const local = new Uint8Array(30 + nameBytes.length + data.length);
    const lv = new DataView(local.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(8, method, true);
    lv.setUint32(14, crc, true);
    lv.setUint32(18, data.length, true);
    lv.setUint32(22, raw.length, true);
    lv.setUint16(26, nameBytes.length, true);
    local.set(nameBytes, 30);
    local.set(data, 30 + nameBytes.length);
    locals.push(local);

    const central = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(central.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(10, method, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, data.length, true);
    cv.setUint32(24, raw.length, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint32(42, offset, true);
    central.set(nameBytes, 46);
    centrals.push(central);
    offset += local.length;
  }
  const cdSize = centrals.reduce((s, c) => s + c.length, 0);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(8, entries.length, true);
  ev.setUint16(10, entries.length, true);
  ev.setUint32(12, cdSize, true);
  ev.setUint32(16, offset, true);
  const out = new Uint8Array(offset + cdSize + 22);
  let at = 0;
  for (const c of locals) {
    out.set(c, at);
    at += c.length;
  }
  for (const c of centrals) {
    out.set(c, at);
    at += c.length;
  }
  out.set(eocd, offset + cdSize);
  return out;
}

/** Reads a named entry from a simple ZIP produced by buildZip (supports deflate or store). */
export function readZipEntry(zip: Uint8Array, targetName: string): { text: string; method: number } | null {
  const view = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
  const u8 = (o: number, n: number) => zip.subarray(o, o + n);
  const decoder = new TextDecoder();
  for (let at = 0; at + 30 <= zip.length;) {
    if (view.getUint32(at, true) !== 0x04034b50) break;
    const method = view.getUint16(at + 8, true);
    const compSize = view.getUint32(at + 18, true);
    const nameLen = view.getUint16(at + 26, true);
    const extraLen = view.getUint16(at + 28, true);
    const name = decoder.decode(u8(at + 30, nameLen));
    const start = at + 30 + nameLen + extraLen;
    if (name === targetName) {
      const data = u8(start, start + compSize);
      const out = method === 8 ? inflateRaw(data) : data;
      return { text: new TextDecoder().decode(out), method };
    }
    at = start + compSize;
  }
  return null;
}

function inflateRaw(data: Uint8Array): Uint8Array {
  return new Uint8Array(inflateRawSync(data));
}

export function makeBookPage(w: number, h: number, lines: readonly PageLine[]): BookPage {
  return { w, h, lines: [...lines] };
}

export function textLine(y: number, text: string, h = 0.03, x = 0.08, w = 0.7): PageLine {
  return { y, h, runs: [[x, w, text]] };
}

export class FakePdfEngine implements PdfEngine {
  readonly extractCalls: { source: PdfReadSource; pages?: readonly number[] }[] = [];
  outcome: PdfExtractOutcome = { ok: true, pages: [], marks: [], labels: null, total: 0 };
  extractImpl?: (source: PdfReadSource, options?: PdfExtractOptions) => Promise<PdfExtractOutcome>;
  plates: ReadonlyMap<number, Uint8Array> = new Map();

  async extract(source: PdfReadSource, options?: PdfExtractOptions): Promise<PdfExtractOutcome> {
    this.extractCalls.push({ source, ...(options?.pages ? { pages: options.pages } : {}) });
    if (this.extractImpl) return this.extractImpl(source, options);
    if (options?.pages && this.outcome.ok) {
      const sourcePages = this.outcome.pages;
      return { ...this.outcome, pages: options.pages.map((n) => sourcePages[n - 1] ?? { w: 595, h: 842, lines: [] }) };
    }
    return this.outcome;
  }

  async renderPlates(_source: PdfReadSource, pages: readonly number[]): Promise<{ plates: ReadonlyMap<number, Uint8Array>; rest: readonly number[] }> {
    const found = new Map<number, Uint8Array>();
    for (const no of pages) {
      const png = this.plates.get(no);
      if (png) found.set(no, png);
    }
    return { plates: found, rest: pages.filter((no) => !found.has(no)) };
  }

  async merge(pdfs: readonly Uint8Array[]): Promise<Uint8Array> {
    const total = pdfs.reduce((s, p) => s + p.length, 0);
    const out = new Uint8Array(total);
    let at = 0;
    for (const p of pdfs) {
      out.set(p, at);
      at += p.length;
    }
    return out;
  }
}

export function memoryRepo() {
  const books = new Map<string, { value: import('../../../src/core/library/types').LibraryBook; revision: number }>();
  const texts = new Map<string, { value: BookPage[]; revision: number }>();
  return {
    books,
    texts,
    async listBooks() {
      return [...books.values()].map((b) => b.value);
    },
    async loadBook(id: string) {
      const b = books.get(id);
      return b ? { value: structuredClone(b.value), revision: b.revision } : null;
    },
    async saveBook(id: string, book: import('../../../src/core/library/types').LibraryBook, rev: number | null) {
      const cur = books.get(id);
      if ((cur?.revision ?? null) !== rev) throw new GrindError('revision_conflict', 'revision conflict');
      const next = { value: structuredClone(book), revision: (cur?.revision ?? 0) + 1 };
      books.set(id, next);
      return { value: structuredClone(next.value), revision: next.revision };
    },
    async loadBookText(id: string) {
      const t = texts.get(id);
      return t ? { value: structuredClone(t.value), revision: t.revision } : null;
    },
    async saveBookText(id: string, pages: BookPage[], rev: number | null) {
      const cur = texts.get(id);
      if ((cur?.revision ?? null) !== rev) throw new GrindError('revision_conflict', 'revision conflict');
      const next = { value: structuredClone(pages), revision: (cur?.revision ?? 0) + 1 };
      texts.set(id, next);
      return { value: structuredClone(next.value), revision: next.revision };
    },
    async deleteBook(id: string, rev: number | null) {
      books.delete(id);
      texts.delete(id);
      void rev;
    },
  };
}

export { InMemoryArtifactStore };

export interface BuiltReaderInfo {
  readonly hash: string;
  readonly sourceBytes: number;
  readonly brotliBase64Bytes: number;
  readonly brotliBase64: string;
  readonly readerMjsPath: string;
}

/** Runs bundlePdfReader inside a plain Node process (esbuild checks same-realm Uint8Array invariant). */
export async function buildReaderViaPlainNode(outDir: string): Promise<BuiltReaderInfo> {
  const { execFile } = await import('node:child_process');
  const { promisify } = await import('node:util');
  const path = await import('node:path');
  const { createRequire } = await import('node:module');
  const req = createRequire(path.join(process.cwd(), 'package.json'));
  const esbuildPath = req.resolve('esbuild');
  const script = `
const fs = require('node:fs');
const path = require('node:path');
const esbuildPath = ${JSON.stringify(esbuildPath)};
const esbuild = require(esbuildPath);
const outDir = ${JSON.stringify(outDir)};
esbuild.buildSync({
  entryPoints: [${JSON.stringify(path.resolve('src/platform/documents/pdfBundle.ts'))}],
  bundle: true, platform: 'node', format: 'cjs',
  outfile: path.join(outDir, 'pdfBundle.cjs'),
  alias: { esbuild: esbuildPath }, external: [esbuildPath],
  logLevel: 'silent',
});
require(path.join(outDir, 'pdfBundle.cjs')).bundlePdfReader({ minify: true }).then(b => {
  const readerMjs = path.join(outDir, 'reader-direct.mjs');
  fs.writeFileSync(readerMjs, b.source);
  process.stdout.write(JSON.stringify({ hash: b.hash, sourceBytes: Buffer.byteLength(b.source, 'utf8'), brotliBase64Bytes: b.sourceBrotliBase64.length, brotliBase64: b.sourceBrotliBase64 }));
}).catch(e => { process.stderr.write(String(e && e.stack || e)); process.exit(1); });
`;
  const exec = promisify(execFile);
  const { stdout } = await exec(process.execPath, ['-e', script], { cwd: process.cwd(), maxBuffer: 32 * 1024 * 1024 });
  const info = JSON.parse(stdout) as { hash: string; sourceBytes: number; brotliBase64Bytes: number; brotliBase64: string };
  return { ...info, readerMjsPath: path.join(outDir, 'reader-direct.mjs') };
}
