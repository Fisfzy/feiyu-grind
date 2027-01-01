import { existsSync } from 'node:fs';
import { chmod, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { artifactKeys, InMemoryArtifactStore } from '../../../src/core/documents/artifacts';
import { DesktopDocumentPipeline } from '../../../src/core/documents/pipeline';
import { LibraryDocumentBackendRegistry } from '../../../src/core/library/documents';
import { sha256Hex } from '../../../src/core/library/hash';
import { registerDesktopDocuments } from '../../../src/platform/documents';
import { LibreOfficeConverter } from '../../../src/platform/documents/officeConverter';
import { decodePdfReaderBundle, materializePdfReader, PdfSubprocessReader } from '../../../src/platform/documents/pdfSubprocessReader';
import { nodeImageOps, pngFile } from '../../../src/platform/documents/png';
import { FileArtifactStore } from '../../../src/platform/documents/stores';
import { buildReaderViaPlainNode, buildTestPdf, FakePdfEngine } from './helpers';

const dirs: string[] = [];
afterEach(async () => {
  for (const d of dirs.splice(0)) await rm(d, { recursive: true, force: true, maxRetries: 3 }).catch(() => undefined);
});

async function tempDir(): Promise<string> {
  const d = await mkdtemp(join(tmpdir(), 't31-factory-'));
  dirs.push(d);
  return d;
}

describe('PDF reader 主包内嵌插件与平台装配工厂', () => {
  it('pdfReaderEmbedPlugin 嵌入虚拟模块后主构建只产出一个 JS 产物，运行时解码可物化并解析 PDF', async () => {
    const dir = await tempDir();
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
const outDir = ${JSON.stringify(dir)};
esbuild.buildSync({
  entryPoints: [${JSON.stringify(path.resolve('src/platform/documents/pdfBundle.ts'))}],
  bundle: true, platform: 'node', format: 'cjs',
  outfile: path.join(outDir, 'pdfBundle.cjs'),
  alias: { esbuild: esbuildPath }, external: [esbuildPath],
  logLevel: 'silent',
});
const { pdfReaderEmbedPlugin } = require(path.join(outDir, 'pdfBundle.cjs'));
esbuild.build({
  stdin: {
    contents: "import { PDF_READER_BROTLI_BASE64, PDF_READER_HASH } from 'virtual:grind-pdf-reader'; module.exports = { PDF_READER_BROTLI_BASE64, PDF_READER_HASH };",
    resolveDir: process.cwd(), loader: 'js',
  },
  bundle: true, format: 'cjs', platform: 'node', write: false,
  plugins: [pdfReaderEmbedPlugin()],
}).then(result => {
  fs.writeFileSync(path.join(outDir, 'simulated-main.cjs'), result.outputFiles[0].text);
  process.stdout.write(JSON.stringify({ outputCount: result.outputFiles.length }));
}).catch(e => { process.stderr.write(String(e)); process.exit(1); });
`;
    const { stdout } = await promisify(execFile)(process.execPath, ['-e', script], { cwd: process.cwd(), maxBuffer: 4 * 1024 * 1024 });
    expect(JSON.parse(stdout)).toMatchObject({ outputCount: 1 });

    const filesInDir = await readdir(dir);
    expect(filesInDir).not.toContain('cmaps');
    expect(filesInDir).not.toContain('wasm');

    const evalScript = `const m = require(${JSON.stringify(join(dir, 'simulated-main.cjs'))}); process.stdout.write(m.PDF_READER_BROTLI_BASE64 + '\\n' + m.PDF_READER_HASH);`;
    const { stdout: b64AndHash } = await promisify(execFile)(process.execPath, ['-e', evalScript], { maxBuffer: 32 * 1024 * 1024 });
    const [b64, expectedHash] = b64AndHash.split('\n');
    expect(b64!.length).toBeGreaterThan(500_000);
    const source = decodePdfReaderBundle(b64!);
    const { createHash } = await import('node:crypto');
    expect(createHash('sha256').update(source).digest('hex')).toBe(expectedHash);

    const cacheDir = join(dir, 'desktop-cache-outside-vault');
    const mat = materializePdfReader(source, expectedHash, cacheDir);
    const reader = new PdfSubprocessReader({ readerPath: mat.readerPath });
    try {
      const pdfBytes = buildTestPdf({ pages: [{ lines: ['Embedded in main.js verified', 'Second line of body'] }, { lines: ['Page two only content'] }] });
      const out = await reader.extract({ bytes: pdfBytes });
      expect(out.ok).toBe(true);
      if (!out.ok) throw new Error('extract failed');
      expect(JSON.stringify(out.pages[0])).toContain('Embedded in main.js verified');

      const sub = await reader.extractSubPdf({ bytes: pdfBytes }, [2]);
      const subOut = await reader.extract({ bytes: sub });
      expect(subOut).toMatchObject({ ok: true, total: 1 });
      if (!subOut.ok) throw new Error('expected sub pdf ok');
      expect(JSON.stringify(subOut.pages[0])).toContain('Page two only content');
    } finally {
      await reader.dispose();
    }
  });

  it('FileArtifactStore 原子读写、损坏 JSON 容错、路径穿越拒绝与前缀清理', async () => {
    const rootDir = await tempDir();
    const store = new FileArtifactStore(rootDir);
    await store.writeJson('books/b1/meta.json', { hello: 'world' });
    expect(await store.readJson<{ hello: string }>('books/b1/meta.json')).toEqual({ hello: 'world' });
    await store.writeBinary('books/b1/file.pdf', new Uint8Array([1, 2, 3]));
    expect(await store.readBinary('books/b1/file.pdf')).toEqual(new Uint8Array([1, 2, 3]));
    expect(await store.readBinary('books/b1/missing.pdf')).toBeNull();

    await mkdirPath(rootDir, 'books/b1');
    await writeFile(join(rootDir, 'books/b1/corrupt.json'), '{broken json', 'utf8');
    expect(await store.readJson('books/b1/corrupt.json')).toBeNull();

    await expect(store.writeBinary('../escape.txt', new Uint8Array([1]))).rejects.toMatchObject({ code: 'validation' });
    await expect(store.readBinary('/absolute.txt')).rejects.toMatchObject({ code: 'validation' });

    await store.removePrefix('books/b1/');
    expect(await store.exists('books/b1/file.pdf')).toBe(false);
    expect(await store.exists('books/b1/meta.json')).toBe(false);
  });

  it('createDesktopDocumentBackend + registerDesktopDocuments 注册到 T21 注册表并跑通扫描页导入与页图渲染', async () => {
    const dir = await tempDir();
    const { brotliBase64 } = await buildReaderViaPlainNode(dir);
    const registry = new LibraryDocumentBackendRegistry();
    const { backend, unregister } = registerDesktopDocuments(registry, {
      storeDir: join(dir, 'artifacts'),
      readerSourceBrotliBase64: brotliBase64,
    });
    expect(registry.current).toBe(backend);
    expect(backend.supports('扫描.pdf')).toBe(true);
    expect(backend.supports('讲义.odt')).toBe(true);
    expect(backend.supports('笔记.md')).toBe(false);

    const w = 120;
    const h = 160;
    const rgb = new Uint8Array(w * h * 3).fill(250);
    for (let y = 20; y < 30; y += 1) for (let x = 15; x < 100; x += 1) rgb[(y * w + x) * 3] = 20;
    const pdfBytes = buildTestPdf({ pages: [{ image: { w, h, rgb } }] });
    const out = await backend.importDocument({ name: '扫描.pdf', extension: 'pdf', bytes: pdfBytes });
    expect(out.kind).toBe('pdf');
    expect(out.pages).toHaveLength(1);

    const bookId = 'b' + sha256Hex(pdfBytes).slice(0, 10);
    expect(out.bookId).toBe(bookId);
    const img = await backend.renderPage(bookId, 1);
    expect(img).toBeDefined();
    expect(img?.mimeType).toBe('image/png');
    expect(nodeImageOps.grayOf(img?.data as Uint8Array)).toBeDefined();
    expect(existsSync(join(dir, 'artifacts', 'books', bookId, 'file.pdf'))).toBe(true);

    unregister();
    expect(registry.current).toBeUndefined();
    await backend.dispose();
  });

  it('ODT 与 ODP 经真实 LibreOffice 子进程路径转换后分别映射为 word 和 slides；haltOcr 主动停止当前 OCR', async () => {
    const dir = await tempDir();
    const fakePdfPath = join(dir, 'office-out.pdf');
    await writeFile(fakePdfPath, buildTestPdf({ pages: [{ lines: ['office page text'] }] }));
    const bin = join(dir, 'soffice');
    const logPath = join(dir, 'inputs.log');
    const script = `#!${process.execPath}
const fs = require('node:fs'); const path = require('node:path');
const args = process.argv.slice(2); const outDir = args[args.indexOf('--outdir') + 1];
fs.appendFileSync(${JSON.stringify(logPath)}, path.basename(args[args.length - 1]) + '\\n');
fs.copyFileSync(${JSON.stringify(fakePdfPath)}, path.join(outDir, 'source.pdf'));
`;
    await writeFile(bin, script, { mode: 0o755 });
    await chmod(bin, 0o755);
    const office = new LibreOfficeConverter({ sofficePath: bin });

    const fakeEngine = new FakePdfEngine();
    fakeEngine.outcome = {
      ok: true,
      pages: [{ w: 595, h: 842, lines: [{ y: 0.1, h: 0.03, runs: [[0.1, 0.4, 'office page text']] }] }],
      marks: [],
      labels: null,
      total: 1,
    };
    const store = new InMemoryArtifactStore();
    const pipeline = new DesktopDocumentPipeline({ store, pdf: fakeEngine, office, imageOps: nodeImageOps });
    const odt = await pipeline.importBook({ name: '论文.odt', extension: 'odt', bytes: new Uint8Array(512) });
    const odp = await pipeline.importBook({ name: '演示.odp', extension: 'odp', bytes: new Uint8Array(512) });
    expect(odt.book.kind).toBe('word');
    expect(odp.book.kind).toBe('slides');
    const loggedInputs = await readFile(logPath, 'utf8');
    expect(loggedInputs.trim().split('\n')).toEqual(['source.odt', 'source.odp']);
    await pipeline.dispose();

    // haltOcr on a running job aborts internal controller and keeps already-saved pages.
    const sStore = new InMemoryArtifactStore();
    const pdfEngine = new FakePdfEngine();
    const basePages = Array.from({ length: 8 }, () => ({ w: 400, h: 560, lines: [] }));
    pdfEngine.outcome = { ok: true, pages: basePages, marks: [], labels: null, total: 8 };
    const pPng = pngFile(400, 560, 1, new Uint8Array(400 * 560).fill(250));
    const seed = new DesktopDocumentPipeline({ store: sStore, pdf: pdfEngine, imageOps: nodeImageOps });
    const seeded = await seed.importBook({ name: '扫描8页.pdf', extension: 'pdf', bytes: new Uint8Array(32) });
    await seed.dispose();
    for (let i = 1; i <= 8; i += 1) await sStore.writeBinary(artifactKeys.pageImage(seeded.book.id, i), pPng);

    let calls = 0;
    const modelOcr = {
      choices: async () => ({ chosen: { provider: 'p', model: 'v', name: 'V', sees: true }, others: [] }),
      readPage: async () => {
        calls += 1;
        if (calls === 2) queueMicrotask(() => pipeline2.haltOcr(seeded.book.id));
        await new Promise((r) => setTimeout(r, 15));
        return { turn: 0 as const, lines: [`page line number ${String(calls)}`] };
      },
    };
    const pipeline2 = new DesktopDocumentPipeline({
      store: sStore,
      pdf: pdfEngine,
      modelOcr,
      imageOps: nodeImageOps,
      ocrConcurrency: 1,
    });
    const halted = await pipeline2.recognizePages({
      bookId: seeded.book.id,
      confirmation: { confirmed: true, at: '2026-12-31T00:00:00Z' },
    });
    expect(calls).toBeLessThan(8);
    expect(halted.pages.length).toBeGreaterThanOrEqual(1);
    expect(halted.pages.length + halted.remainingTodo.length).toBe(8);
    await pipeline2.dispose();
  });
});

async function mkdirPath(root: string, rel: string): Promise<void> {
  const { mkdir } = await import('node:fs/promises');
  await mkdir(join(root, ...rel.split('/')), { recursive: true });
}
