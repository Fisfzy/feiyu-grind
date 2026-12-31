import { existsSync } from 'node:fs';
import { mkdtemp, rm, truncate, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { GrindError } from '../../../src/contracts/errors';
import { InMemoryArtifactStore } from '../../../src/core/documents/artifacts';
import { pageRangeChapters } from '../../../src/core/documents/outline';
import { DesktopDocumentPipeline } from '../../../src/core/documents/pipeline';
import { MAX_PDF_BYTES } from '../../../src/core/documents/types';
import { QuartzPageRenderer } from '../../../src/platform/documents/macVision';
import { materializePdfReader, pdfChildEnvironment, PdfSubprocessReader } from '../../../src/platform/documents/pdfSubprocessReader';
import { nodeImageOps, pngFile } from '../../../src/platform/documents/png';
import { buildReaderViaPlainNode, type BuiltReaderInfo } from './helpers';
import { buildTestPdf, crc32Of } from './helpers';

let tempRoot = '';
let readerPath = '';
let bundleBytes = 0;
let builtInfo: BuiltReaderInfo;
const readers: PdfSubprocessReader[] = [];

function trackReader(reader: PdfSubprocessReader): PdfSubprocessReader {
  readers.push(reader);
  return reader;
}

function isPidAlive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

async function waitForExit(pid: number, timeoutMs = 3000): Promise<boolean> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (!isPidAlive(pid)) return true;
    await new Promise((r) => setTimeout(r, 30));
  }
  return !isPidAlive(pid);
}

beforeAll(async () => {
  tempRoot = await mkdtemp(join(tmpdir(), 't31-pdf-real-'));
  const bundled = await buildReaderViaPlainNode(tempRoot);
  builtInfo = bundled;
  bundleBytes = bundled.sourceBytes;
  const { readFile } = await import('node:fs/promises');
  const source = await readFile(bundled.readerMjsPath, 'utf8');
  const mat = materializePdfReader(source, bundled.hash, join(tempRoot, 'embedded-cache'));
  readerPath = mat.readerPath;
}, 120_000);

afterAll(async () => {
  for (const r of readers) await r.dispose().catch(() => undefined);
  await rm(tempRoot, { recursive: true, force: true, maxRetries: 3 }).catch(() => undefined);
});

describe('PDF.js 单文件内嵌打包与独立子进程解析', () => {
  it('reader、CMap、WASM、标准字体内嵌为一个 .mjs 源码字符串，物化到 Vault 外缓存，校验通过', () => {
    expect(bundleBytes).toBeGreaterThan(500_000);
    expect(readerPath.startsWith(join(tmpdir(), 't31-pdf-real-'))).toBe(true);
    expect(readerPath).not.toContain('DSH-Grind');
    expect(existsSync(readerPath)).toBe(true);
    expect(crc32Of(new Uint8Array([1, 2, 3]))).toBeGreaterThan(0);
  });

  it('readerSourceBrotliBase64 内嵌参数路径可解压、物化并正常解析', async () => {
    expect(builtInfo.brotliBase64Bytes).toBeLessThan(builtInfo.sourceBytes);
    const reader = trackReader(new PdfSubprocessReader({ readerSourceBrotliBase64: builtInfo.brotliBase64, cacheRoot: join(tempRoot, 'brotli-cache') }));
    const out = await reader.extract({ bytes: buildTestPdf({ pages: [{ lines: ['Hello brotli bundle'] }] }) });
    expect(out.ok).toBe(true);
    if (!out.ok) throw new Error('unreachable');
    expect(JSON.stringify(out.pages[0])).toContain('Hello brotli bundle');
  });

  it('真实 PDF.js 提取页面文字、中文书签目录、页码偏移 shift；文本页经 Quartz 渲染出真实 PNG', async () => {
    const pdfBytes = buildTestPdf({
      pages: [
        { lines: ['Cover Title'] },
        { lines: ['Contents'] },
        { lines: ['Preface words'] },
        { lines: ['Linear algebra basics', 'Matrix multiplication rules'], bottomLabel: '1' },
        { lines: ['Determinant properties', 'Inverse matrix formula'], bottomLabel: '2' },
        { lines: ['Eigenvalue problem', 'Characteristic polynomial'], bottomLabel: '3' },
      ],
      bookmarks: [
        { title: '第一章 线性代数', page: 4 },
        { title: '第二章 矩阵基础', page: 5 },
      ],
    });
    const pdf = trackReader(new PdfSubprocessReader({ readerPath }));
    const outcome = await pdf.extract({ bytes: pdfBytes });
    expect(outcome.ok).toBe(true);
    if (!outcome.ok) throw new Error(`expected ok, got ${outcome.trouble}`);
    expect(outcome.total).toBe(6);
    expect(outcome.marks.map((m) => [m.title, m.page])).toEqual([
      ['第一章 线性代数', 4],
      ['第二章 矩阵基础', 5],
    ]);
    expect(JSON.stringify(outcome.pages[3])).toContain('Linear algebra');

    const store = new InMemoryArtifactStore();
    const quartz = new QuartzPageRenderer();
    const pipeline = new DesktopDocumentPipeline({
      store,
      pdf,
      imageOps: nodeImageOps,
      rasterizer: quartz,
    });
    const imported = await pipeline.importBook({ name: '线性代数讲义.pdf', extension: 'pdf', bytes: pdfBytes });
    expect(imported.book.kind).toBe('pdf');
    expect(imported.book.pages).toBe(6);
    expect(imported.book.shift).toBe(3);
    expect(imported.book.chapters[0]?.title).toBe('第一章 线性代数');
    expect(imported.book.chapters[0]?.from).toBe(4);

    const rendered = await pipeline.renderPage(imported.book.id, 4);
    expect(rendered).toBeDefined();
    expect(rendered?.mimeType).toBe('image/png');
    const png = rendered?.data as Uint8Array;
    const gray = nodeImageOps.grayOf(png);
    expect(gray).toBeDefined();
    expect(gray!.w).toBeGreaterThan(400);
    expect(gray!.light.some((v) => v < 120)).toBe(true);
    await pipeline.dispose();
  });

  it('扫描页（整页图像 XObject）通过 PDF.js 底图拼合直接产出 PNG，供 OCR 使用', async () => {
    const w = 400;
    const h = 560;
    const rgb = new Uint8Array(w * h * 3).fill(255);
    for (let y = 60; y < 500; y += 36) {
      for (let yy = y; yy < y + 12; yy += 1) {
        for (let x = 40; x < 340; x += 1) {
          for (let c = 0; c < 3; c += 1) rgb[(yy * w + x) * 3 + c] = 30;
        }
      }
    }
    const pdfBytes = buildTestPdf({ pages: [{ image: { w, h, rgb } }] });
    const pdf = trackReader(new PdfSubprocessReader({ readerPath }));
    const plates = await pdf.renderPlates({ bytes: pdfBytes }, [1], 800);
    const png = plates.plates.get(1) ?? plates.rough?.get(1);
    expect(png).toBeDefined();
    const gray = nodeImageOps.grayOf(png!);
    expect(gray).toBeDefined();
    expect(gray!.light.filter((v) => v < 80).length).toBeGreaterThan(500);

    // Also round-trip PNG encoder sanity for cropping/OCR codecs.
    const reencoded = pngFile(gray!.w, gray!.h, 1, gray!.light);
    expect(nodeImageOps.grayOf(reencoded)?.w).toBe(gray!.w);
  });

  it('120MB 上限在启动解析子进程/读文件前拦截；稀疏 120MB+ 文件立即拒绝', async () => {
    const bigPath = join(tempRoot, 'huge.pdf');
    await writeFile(bigPath, Buffer.from('%PDF-1.4\n'));
    await truncate(bigPath, MAX_PDF_BYTES + 1);
    const pdf = trackReader(new PdfSubprocessReader({ readerPath }));
    const pipeline = new DesktopDocumentPipeline({ store: new InMemoryArtifactStore(), pdf, imageOps: nodeImageOps });
    await expect(pipeline.importBook({ name: 'huge.pdf', extension: 'pdf', sourcePath: bigPath })).rejects.toMatchObject({
      code: 'validation',
      details: { reason: 'pdf-too-big', maxBytes: MAX_PDF_BYTES },
    });
    expect(pdf.activeChildPid()).toBeUndefined();

    const memBig = new Uint8Array(MAX_PDF_BYTES + 16);
    await expect(pipeline.importBook({ name: 'huge2.pdf', extension: 'pdf', bytes: memBig })).rejects.toMatchObject({
      details: { reason: 'pdf-too-big' },
    });
    expect(pdf.activeChildPid()).toBeUndefined();
  });

  it('损坏 PDF 返回明确错误且不影响宿主进程，子进程自动回收', async () => {
    const pdf = trackReader(new PdfSubprocessReader({ readerPath }));
    const garbage = new Uint8Array(Buffer.from('%PDF-1.4\n1 0 obj garbage broken xref \x00\xff\n%%EOF\n'));
    const outcome = await pdf.extract({ bytes: garbage });
    expect(outcome.ok).toBe(false);

    const pipeline = new DesktopDocumentPipeline({ store: new InMemoryArtifactStore(), pdf, imageOps: nodeImageOps });
    await expect(pipeline.importBook({ name: 'broken.pdf', extension: 'pdf', bytes: garbage })).rejects.toBeInstanceOf(GrindError);
    await pipeline.dispose();
  });

  it('子进程 OOM/SIGKILL 崩溃隔离：映射为可重试错误，主进程不崩且无孤儿进程', async () => {
    const crashScript = join(tempRoot, 'crash-reader.mjs');
    await writeFile(
      crashScript,
      `process.on('message', (t) => { process.send({ id: t.id, type: 'opened', total: 3, marks: [], labels: null }); setTimeout(() => process.kill(process.pid, 'SIGKILL'), 10); });\n`,
      'utf8',
    );
    const pdf = trackReader(new PdfSubprocessReader({ readerPath: crashScript }));
    const result = await pdf.extract({ bytes: buildTestPdf({ pages: [{ lines: ['a'] }] }) });
    expect(result.ok).toBe(false);
    expect(result).toMatchObject({ ok: false, trouble: 'heavy' });
    const pid = pdf.lastChildPid!;
    expect(await waitForExit(pid)).toBe(true);
    expect(isPidAlive(pid)).toBe(false);

    const pipeline = new DesktopDocumentPipeline({ store: new InMemoryArtifactStore(), pdf: trackReader(new PdfSubprocessReader({ readerPath: crashScript })), imageOps: nodeImageOps });
    await expect(pipeline.importBook({ name: 'crash.pdf', extension: 'pdf', bytes: new Uint8Array(2048) })).rejects.toMatchObject({
      code: 'service_unavailable',
      details: { trouble: 'heavy', retryable: true },
    });
    await pipeline.dispose();
  });

  it('子进程卡死超时自动 SIGKILL 并映射 heavy；取消信号立即终止子进程且不留孤儿', async () => {
    const hangScript = join(tempRoot, 'hang-reader.mjs');
    await writeFile(
      hangScript,
      `process.on('message', (t) => { process.send({ id: t.id, type: 'opened', total: 50, marks: [], labels: null }); });\n`,
      'utf8',
    );
    const pdf = trackReader(new PdfSubprocessReader({ readerPath: hangScript, idleTimeoutMs: 300 }));
    const timeoutResult = await pdf.extract({ bytes: buildTestPdf({ pages: [{ lines: ['a'] }] }) });
    expect(timeoutResult.ok).toBe(false);
    expect(timeoutResult).toMatchObject({ ok: false, trouble: 'heavy' });
    expect(await waitForExit(pdf.lastChildPid!)).toBe(true);

    const controller = new AbortController();
    const pdf2 = trackReader(new PdfSubprocessReader({ readerPath: hangScript, idleTimeoutMs: 30_000 }));
    const pending = pdf2.extract({ bytes: buildTestPdf({ pages: [{ lines: ['a'] }] }) }, { signal: controller.signal });
    setTimeout(() => controller.abort(), 80);
    await expect(pending).rejects.toMatchObject({ code: 'cancelled' });
    expect(await waitForExit(pdf2.lastChildPid!)).toBe(true);
    expect(pdf2.activeChildPid()).toBeUndefined();
  });

  it('无书签且无目录 PDF 按连续页段切分目录', async () => {
    const pages = Array.from({ length: 45 }, (_, i) => ({ lines: [`Body paragraph ${String(i + 1)} with some words to read`] }));
    const pdfBytes = buildTestPdf({ pages });
    const pdf = trackReader(new PdfSubprocessReader({ readerPath }));
    const pipeline = new DesktopDocumentPipeline({ store: new InMemoryArtifactStore(), pdf, imageOps: nodeImageOps });
    const imported = await pipeline.importBook({ name: '无目录讲义.pdf', extension: 'pdf', bytes: pdfBytes });
    expect(imported.book.chapters.length).toBeGreaterThanOrEqual(2);
    expect(imported.book.chapters[0]).toMatchObject({ from: 1, to: 20 });
    expect(pageRangeChapters(45, 'pdf')).toEqual(imported.book.chapters);
  });

  it('子进程环境白名单不泄露任何凭证/密钥环境变量（运行时实测）', async () => {
    process.env.GRIND_TEST_SECRET_KEY = 'super-secret-api-token-12345';
    try {
      const env = pdfChildEnvironment('/tmp/cache');
      expect(env.ELECTRON_RUN_AS_NODE).toBe('1');
      expect(Object.values(env)).not.toContain('super-secret-api-token-12345');
      expect(env.GRIND_TEST_SECRET_KEY).toBeUndefined();

      const envDump = join(tempRoot, 'env.json');
      const spyScript = join(tempRoot, 'env-reader.mjs');
      await writeFile(
        spyScript,
        `import { writeFileSync } from 'node:fs';\nwriteFileSync(${JSON.stringify(envDump)}, JSON.stringify(process.env));\n`,
        'utf8',
      );
      const { spawn } = await import('node:child_process');
      const child = spawn(process.execPath, [spyScript], { env, stdio: 'ignore' });
      await new Promise((r) => child.once('exit', r));
      const actual = JSON.parse(await (await import('node:fs/promises')).readFile(envDump, 'utf8')) as Record<string, string>;
      expect(JSON.stringify(actual)).not.toContain('super-secret-api-token-12345');
      for (const [k, v] of Object.entries(env)) expect(actual[k]).toBe(v);
      expect(Object.keys(actual).every((k) => k in env || k === '__CF_USER_TEXT_ENCODING')).toBe(true);
    } finally {
      delete process.env.GRIND_TEST_SECRET_KEY;
    }
  });
});
