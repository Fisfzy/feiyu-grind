import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { makeBinaryMockApp } from '@test/unit/vault/testUtils';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { buildCourseMaterials, recognizeScanBook } from '@/app/courseMaterials';
import { GrindEventBus } from '@/app/GrindEvents';
import type { GrindRuntime } from '@/app/GrindRuntime';
import { createGrindRuntime } from '@/app/GrindRuntime';
import { asCourseId, createRunId } from '@/contracts/ids';
import { DEFAULT_GRIND_SETTINGS } from '@/contracts/settings';
import type { PdfEngine } from '@/core/documents/types';
import type { LibraryBook } from '@/core/library';
import type { ComposerBookItem } from '@/views/composer';

const tempDirs: string[] = [];
const runtimes: GrindRuntime[] = [];

afterEach(async () => {
  while (runtimes.length) await runtimes.pop()!.dispose();
  while (tempDirs.length) await rm(tempDirs.pop()!, { recursive: true, force: true });
});

async function tempDir(prefix: string): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

function makeTextBook(id: string, name: string, pages = 10): LibraryBook {
  return {
    v: 1,
    id,
    name,
    kind: 'pdf',
    pages,
    chapters: [{ title: '第一章', level: 1, from: 1, to: 5 }, { title: '第二章', level: 1, from: 6, to: pages }],
    blank: [],
    tall: 1.4,
    addedAt: '2026-12-31T00:00:00.000Z',
    picks: [[1, pages]],
    sourceKind: 'file',
    tags: [],
    links: [],
    origins: [],
    contentHash: id,
  } as LibraryBook;
}

describe('T50 review: tray course materials reach prompt context, ACL and book_read', () => {
  it('builds deduplicated CourseBook picks, paper articles and exam papers with global question ids', async () => {
    const b1 = makeTextBook('b1111111111', '高数教材');
    const b2 = makeTextBook('b2222222222', '往年卷A', 8);
    const b3 = makeTextBook('b3333333333', '往年卷B', 6);
    const map = new Map<string, LibraryBook>([[b1.id, b1], [b2.id, b2], [b3.id, b3]]);
    const items: ComposerBookItem[] = [
      { id: b1.id, name: b1.name, kind: 'pdf', status: 'ready', pages: b1.pages, selectedPages: [[2, 4]] },
      { id: b1.id, name: b1.name, kind: 'pdf', status: 'ready', pages: b1.pages, selectedPages: [[9, 9]] },
      { id: b2.id, name: b2.name, kind: 'pdf', role: 'exam', status: 'ready', pages: b2.pages },
      { id: b3.id, name: b3.name, kind: 'pdf', role: 'exam', status: 'ready', pages: b3.pages },
    ];
    const built = await buildCourseMaterials(items, {
      getBook: async (id) => map.get(id) ?? null,
      splitExam: async (bookId) => ({
        likely: true,
        papers: [{
          name: bookId === b2.id ? '2025 真题' : '2024 真题',
          from: 1,
          to: 2,
          questions: [
            { no: '1', at: [1, 0], start: '计算极限', marks: 5, cuts: [{ page: 1, x: 0.1, y: 0.1, w: 0.8, h: 0.1 }] },
            { no: '2', at: [2, 3], start: '求导数', cuts: [{ page: 2, x: 0.1, y: 0.2, w: 0.8, h: 0.1 }] },
          ],
        }],
      }),
    });

    expect(built.books).toHaveLength(1);
    expect(built.books?.[0]?.id).toBe(b1.id);
    expect(built.books?.[0]?.picks).toEqual([[2, 4]]);
    expect(built.exam?.papers.map((p) => p.key)).toEqual(['a', 'b']);
    expect(built.exam?.papers[0]?.questions.map((q) => q.id)).toEqual(['a1', 'a2']);
    expect(built.exam?.papers[1]?.questions.map((q) => q.id)).toEqual(['b1', 'b2']);
    expect(built.exam?.files.map((f) => f.id).sort()).toEqual([b2.id, b3.id].sort());
  });

  it('grants ACL before the initial model prompt and persists course.books so book_read works on turn 1', async () => {
    const app = makeBinaryMockApp();
    const appSupportDir = await tempDir('t50-mat-support-');
    const observed: { grantsDuringPrompt: number; booksInVaultAtPrompt: number; promptText: string } = {
      grantsDuringPrompt: -1,
      booksInVaultAtPrompt: -1,
      promptText: '',
    };
    const importedBookIdRef = { id: '' };

    const runtime: GrindRuntime = createGrindRuntime({
      app,
      getSettings: () => ({ ...DEFAULT_GRIND_SETTINGS, picturesEnabled: false, vaultRoot: 'DSH-Grind' }),
      events: new GrindEventBus(),
      appSupportDir,
      promptBridge: async (courseId, text) => {
        observed.grantsDuringPrompt = (await runtime.shelf.access.grantsFor(courseId)).length;
        const snap = await runtime.repos.courses.load(courseId).catch(() => null);
        observed.booksInVaultAtPrompt = snap?.value.books?.length ?? 0;
        observed.promptText = text;
        return { prompted: true };
      },
    });
    runtimes.push(runtime);
    await runtime.ready;

    const text = '欧姆定律：在同一电路中，通过某段导体的电流跟这段导体两端的电压成正比。电流等于电压除以电阻。'.repeat(3);
    const imported = await runtime.shelf.importTextFile({ name: 'ohm.txt', bytes: new TextEncoder().encode(text) });
    importedBookIdRef.id = imported.book.id;

    const courseBook = {
      id: imported.book.id,
      name: imported.book.name,
      kind: imported.book.kind,
      pages: imported.book.pages,
      chapters: imported.book.chapters.map((c) => ({ ...c })),
      picks: [[1, imported.book.pages]] as [number, number][],
    };
    const courseId = asCourseId('11111111-1111-4111-8111-111111111111');
    await runtime.servicePorts.createCourse(
      { goal: '欧姆定律', kind: 'short', locale: 'zh', books: [courseBook] },
      { courseId, runId: createRunId(), signal: new AbortController().signal },
    );

    expect(observed.grantsDuringPrompt).toBe(1);
    expect(observed.booksInVaultAtPrompt).toBe(1);
    expect(observed.promptText).toContain('欧姆定律');
    const detail = await runtime.module.store.needDetail(courseId);
    expect(detail.course.books?.[0]?.id).toBe(imported.book.id);

    const bookRead = runtime.registry.get('book_read');
    expect(bookRead).toBeDefined();
    const out = await bookRead!.execute(
      { book: imported.book.id, from: 1, to: 1 },
      { courseId, runId: createRunId(), signal: new AbortController().signal },
    );
    const serialized = JSON.stringify(out);
    expect(serialized).toContain('欧姆定律');
  });

  it('recognizes a scanned blank PDF via confirmed mac engine and persists text for book_read', async () => {
    const blankPdf: PdfEngine = {
      extract: async () => ({
        ok: true,
        total: 2,
        pages: [
          { w: 600, h: 800, lines: [] },
          { w: 600, h: 800, lines: [] },
        ],
        marks: [{ title: '实验目的', page: 1, level: 0 }, { title: '实验步骤', page: 2, level: 0 }],
        labels: null,
      }),
      renderPlates: async () => ({ plates: new Map(), rest: [] }),
      extractSubPdf: async () => new Uint8Array([0x25, 0x50, 0x44, 0x46]),
      merge: async () => new Uint8Array([0x25, 0x50, 0x44, 0x46]),
      dispose: async () => undefined,
    };
    const systemOcr = {
      ready: () => true,
      readPdfFile: vi.fn(async (_path: string, pages: readonly number[]) =>
        new Map<number, readonly { y: number; h: number; runs: [number, number, string][] }[]>(pages.map((no) => [
          no,
          [{ y: 0.1, h: 0.04, runs: [[0.1, 0.8, no === 1 ? '测量电源电动势与内阻实验目的' : '闭合开关并记录电流表读数步骤'] as [number, number, string]] }],
        ])),
      ),
    };

    const app = makeBinaryMockApp();
    const runtime = createGrindRuntime({
      app,
      getSettings: () => ({ ...DEFAULT_GRIND_SETTINGS, picturesEnabled: false, vaultRoot: 'DSH-Grind' }),
      events: new GrindEventBus(),
      appSupportDir: await tempDir('t50-ocr-support-'),
      documentOptions: { pdf: blankPdf, systemOcr },
      promptBridge: async () => ({ prompted: true }),
    });
    runtimes.push(runtime);
    await runtime.ready;

    const pdfBytes = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34, 0x0a]);
    const imported = await runtime.shelf.importTextFile({ name: 'scan.pdf', bytes: pdfBytes });
    const blankPages = imported.book.blank;
    expect(blankPages.length).toBeGreaterThanOrEqual(imported.book.pages);

    const scanItem: ComposerBookItem = {
      id: imported.book.id,
      name: imported.book.name,
      kind: imported.book.kind,
      status: 'scan',
      pages: imported.book.pages,
    };
    const readyItem = await recognizeScanBook(runtime.documentBackend, runtime.shelf, scanItem);
    expect(systemOcr.readPdfFile).toHaveBeenCalled();
    expect(readyItem.status).toBe('ready');
    expect(readyItem.progress).toBeUndefined();
    expect(readyItem.selectedPages?.length || readyItem.toc?.length).toBeGreaterThan(0);

    const pageText = await runtime.shelf.readPageText(imported.book.id, 1);
    expect(pageText).toContain('测量电源电动势');

    const materials = await buildCourseMaterials([readyItem], { getBook: (id) => runtime.shelf.getBook(id) });
    expect(materials.books?.[0]?.id).toBe(imported.book.id);
  });
});
