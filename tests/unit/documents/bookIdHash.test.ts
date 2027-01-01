import { createHash } from 'node:crypto';

import { describe, expect, it, vi } from 'vitest';

import { artifactKeys, InMemoryArtifactStore } from '@/core/documents/artifacts';
import { DesktopDocumentPipeline } from '@/core/documents/pipeline';
import { LibraryShelf } from '@/core/library/LibraryShelf';
import { nodeImageOps, pngFile } from '@/platform/documents/png';

import { makeTestApp } from '../library/helpers';
import { buildTestPdf, FakePdfEngine, textLine } from './helpers';

const blank = { w: 595, h: 842, lines: [] };
const hash = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex');

function setup() {
  const pdf = new FakePdfEngine();
  pdf.outcome = { ok: true, pages: [blank], marks: [], labels: null, total: 1 };
  const store = new InMemoryArtifactStore();
  const converted = buildTestPdf({ pages: [{ lines: [] }] });
  const pipeline = new DesktopDocumentPipeline({
    store, pdf, imageOps: nodeImageOps, buildPhotosPdf: async () => converted,
    office: { ready: async () => true, toPdf: async () => converted },
  });
  const shelf = new LibraryShelf({ app: makeTestApp().app, documentBackend: pipeline });
  return { pipeline, shelf, store, pdf, converted };
}

describe('original document identity', () => {
  it('keeps two same-size, textless PDFs separate on the shelf and in the artifact store', async () => {
    const { shelf, store, pipeline, converted } = setup();
    const spy = vi.spyOn(pipeline, 'importDocument');
    const { signal } = new AbortController();
    try {
      const bytesA = new Uint8Array([...converted, 37, 65]);
      const bytesB = new Uint8Array([...converted, 37, 66]);
      const a = await shelf.importTextFile({ name: 'scan.pdf', bytes: bytesA }, { signal });
      const b = await shelf.importTextFile({ name: 'scan.pdf', bytes: bytesB });
      expect(spy.mock.calls[0]?.[0].signal).toBe(signal);
      expect(a.book.id).not.toBe(b.book.id);
      expect(await shelf.listBooks()).toHaveLength(2);
      for (const [result, bytes] of [[a, bytesA], [b, bytesB]] as const) {
        expect(result.existed).toBe(false);
        expect(result.book.id).toBe('b' + hash(bytes).slice(0, 10));
        expect(await store.readBinary(artifactKeys.pdf(result.book.id))).toEqual(bytes);
        expect((await shelf.requireBook(result.book.id)).scan).toEqual({ all: [1], todo: [1] });
      }
      expect((await shelf.importTextFile({ name: 'renamed.pdf', bytes: bytesA })).existed).toBe(true);
    } finally {
      shelf.dispose();
    }
  });

  it('uses original photo and Office bytes even when conversion returns the same PDF', async () => {
    const { shelf, store, converted } = setup();
    try {
      for (const tone of [120, 230]) {
        const bytes = pngFile(40, 60, 1, new Uint8Array(2400).fill(tone));
        const { book } = await shelf.importTextFile({ name: 'photo.png', bytes });
        expect(book).toMatchObject({
          id: 'b' + hash(bytes).slice(0, 10), kind: 'photos', blank: [], scanAll: [1], scan: { all: [1], todo: [1] },
        });
        expect(await store.readBinary(artifactKeys.pdf(book.id))).toEqual(converted);
      }
      const bytes = new Uint8Array([65, 66, 67]);
      const { book } = await shelf.importTextFile({ name: 'notes.docx', bytes });
      expect(book.id).toBe('b' + hash(bytes).slice(0, 10));
      expect(await shelf.listBooks()).toHaveLength(3);
    } finally {
      shelf.dispose();
    }
  });

  it('keeps partial OCR and role metadata returned by the backend', async () => {
    const { pipeline, pdf, shelf, converted } = setup();
    const page = { ...blank, lines: [textLine(0.1, 'A sufficiently long paragraph of machine readable text. '.repeat(10))] };
    pdf.outcome = { ok: true, pages: [page, blank], marks: [], labels: null, total: 2 };
    try {
      const out = await pipeline.importDocument({ name: 'partial.pdf', extension: 'pdf', bytes: converted });
      expect(out.scanAll).toEqual([2]);
      expect(out.scan).toEqual({ all: [2], todo: [2] });
      const exam = { likely: true, papers: [] };
      const article = { likely: true, parts: [] };
      vi.spyOn(pipeline, 'importDocument').mockResolvedValueOnce({ ...out, exam, article });
      const { book } = await shelf.importTextFile({ name: 'partial.pdf', bytes: converted });
      expect(book).toMatchObject({ exam, article, scan: out.scan, scanAll: [2] });
      expect(book.id).toBe(out.bookId);
    } finally {
      shelf.dispose();
    }
  });
});
