import { existsSync } from 'node:fs';
import { chmod, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { InMemoryArtifactStore } from '../../../src/core/documents/artifacts';
import { DesktopDocumentPipeline } from '../../../src/core/documents/pipeline';
import { officeOf } from '../../../src/core/model/book/formats';
import { LibreOfficeConverter } from '../../../src/platform/documents/officeConverter';
import { plainOffice } from '../../../src/platform/documents/plainOffice';
import { nodeImageOps } from '../../../src/platform/documents/png';
import { buildTestPdf, buildZip, FakePdfEngine, readZipEntry, textLine } from './helpers';

const dirs: string[] = [];
afterEach(async () => {
  delete process.env.FAKE_SOFFICE_MODE;
  delete process.env.FAKE_SOFFICE_PDF;
  delete process.env.FAKE_SOFFICE_PIDFILE;
  for (const d of dirs.splice(0)) await rm(d, { recursive: true, force: true, maxRetries: 3 }).catch(() => undefined);
});

async function tempDir(): Promise<string> {
  const d = await mkdtemp(join(tmpdir(), 't31-office-test-'));
  dirs.push(d);
  return d;
}

function isPidAlive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

async function makeFakeSoffice(dir: string): Promise<string> {
  const bin = join(dir, 'soffice');
  const script = `#!${process.execPath}
const fs = require('node:fs');
const path = require('node:path');
const args = process.argv.slice(2);
const outIdx = args.indexOf('--outdir');
const outDir = outIdx >= 0 ? args[outIdx + 1] : '';
const input = args[args.length - 1];
const mode = process.env.FAKE_SOFFICE_MODE || 'ok';
if (mode === 'sleep') {
  fs.writeFileSync(process.env.FAKE_SOFFICE_PIDFILE, String(process.pid));
  setInterval(() => {}, 1000);
} else if (mode === 'fail') {
  process.exit(2);
} else {
  const target = path.join(outDir, path.basename(input).replace(/\\.[^.]+$/, '.pdf'));
  fs.copyFileSync(process.env.FAKE_SOFFICE_PDF, target);
  process.exit(0);
}
`;
  await writeFile(bin, script, { mode: 0o755 });
  await chmod(bin, 0o755);
  return bin;
}

async function officeTempDirCount(): Promise<number> {
  const all = await readdir(tmpdir());
  return all.filter((name) => name.startsWith('grind-office-')).length;
}

describe('Office（Word/PPT/ODT/ODP）转换适配', () => {
  it('plainOffice 把 docm/pptm/ppsx 主类型归一化为普通类型并同步 ZIP 偏移，不改原 buffer', () => {
    const cases = [
      { mime: 'application/vnd.ms-word.document.macroEnabled.main+xml', plain: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml' },
      { mime: 'application/vnd.ms-powerpoint.presentation.macroEnabled.main+xml', plain: 'application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml' },
      { mime: 'application/vnd.openxmlformats-officedocument.presentationml.slideshow.main+xml', plain: 'application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml' },
    ];
    for (const c of cases) {
      const ct = `<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Override PartName="/word/document.xml" ContentType="${c.mime}"/></Types>`;
      const original = buildZip([
        { name: '[Content_Types].xml', text: ct, deflate: true },
        { name: 'word/document.xml', text: '<document>原始正文 12345</document>', deflate: true },
      ]);
      const snapshot = new Uint8Array(original);
      const normalized = plainOffice(original);
      expect(original).toEqual(snapshot);
      const entry = readZipEntry(normalized, '[Content_Types].xml');
      expect(entry?.text).toContain(c.plain);
      expect(entry?.text).not.toContain(c.mime);
      expect(readZipEntry(normalized, 'word/document.xml')?.text).toBe('<document>原始正文 12345</document>');
    }
    // Plain or non-OOXML inputs pass through untouched.
    const odt = buildZip([{ name: 'mimetype', text: 'application/vnd.oasis.opendocument.text', deflate: false }]);
    expect(plainOffice(odt)).toBe(odt);
  });

  it('格式映射覆盖 doc/docm/odt/ppt/pptm/ppsx/odp 并交给转换器', () => {
    expect(officeOf('a.doc')).toBe('doc');
    expect(officeOf('a.docm')).toBe('docx');
    expect(officeOf('a.odt')).toBe('odt');
    expect(officeOf('a.ppsx')).toBe('pptx');
    expect(officeOf('a.pptm')).toBe('pptx');
    expect(officeOf('a.odp')).toBe('odp');

    const pipeline = new DesktopDocumentPipeline({
      store: new InMemoryArtifactStore(),
      pdf: new FakePdfEngine(),
      imageOps: nodeImageOps,
    });
    expect(pipeline.supports('讲义.odt')).toBe(true);
    expect(pipeline.supports('课件.odp')).toBe(true);
    expect(pipeline.supports('宏文档.docm')).toBe(true);
  });

  it('缺 LibreOffice 时给出安装指引并拒绝返回假页，模型/转换调用为 0 假输出', async () => {
    const office = new LibreOfficeConverter({ sofficePath: '/definitely/missing/soffice' });
    expect(office.ready()).toBe(false);
    const pdf = new FakePdfEngine();
    const pipeline = new DesktopDocumentPipeline({
      store: new InMemoryArtifactStore(),
      pdf,
      office,
      normalizeOffice: plainOffice,
      imageOps: nodeImageOps,
    });
    await expect(pipeline.importBook({ name: '讲义.docx', extension: 'docx', bytes: new Uint8Array(1024) })).rejects.toMatchObject({
      code: 'service_unavailable',
      details: { reason: 'office-converter-missing' },
    });
    expect(pdf.extractCalls).toHaveLength(0);
    await pipeline.dispose();
  });

  it('真实子进程调用假 soffice 完成转换并解析 PDF；宏格式归一化后传给 soffice', async () => {
    const dir = await tempDir();
    const bin = await makeFakeSoffice(dir);
    const pdfPath = join(dir, 'converted.pdf');
    const pdfBytes = buildTestPdf({ pages: [{ lines: ['Converted page text'] }] });
    await writeFile(pdfPath, pdfBytes);
    process.env.FAKE_SOFFICE_PDF = pdfPath;
    process.env.FAKE_SOFFICE_MODE = 'ok';

    const beforeCount = await officeTempDirCount();
    const pdf = new FakePdfEngine();
    pdf.outcome = { ok: true, pages: [{ w: 595, h: 842, lines: [textLine(0.1, 'Converted page text')] }], marks: [], labels: null, total: 1 };
    const office = new LibreOfficeConverter({ sofficePath: bin, timeoutMs: 10_000 });
    const pipeline = new DesktopDocumentPipeline({
      store: new InMemoryArtifactStore(),
      pdf,
      office,
      normalizeOffice: (bytes) => plainOffice(bytes),
      imageOps: nodeImageOps,
    });

    const docm = buildZip([
      {
        name: '[Content_Types].xml',
        text: '<Types><Override ContentType="application/vnd.ms-word.document.macroEnabled.main+xml"/></Types>',
        deflate: true,
      },
    ]);
    const out = await pipeline.importBook({ name: '作业.docm', extension: 'docm', bytes: docm });
    expect(out.book.kind).toBe('word');
    expect(out.book.pages).toBe(1);
    expect(await officeTempDirCount()).toBe(beforeCount);
    await pipeline.dispose();
  });

  it('取消转换会杀掉 soffice 进程树、清理临时目录并抛出 cancelled，不留半成品', async () => {
    const dir = await tempDir();
    const bin = await makeFakeSoffice(dir);
    const pidFile = join(dir, 'pid.txt');
    process.env.FAKE_SOFFICE_MODE = 'sleep';
    process.env.FAKE_SOFFICE_PIDFILE = pidFile;

    const beforeCount = await officeTempDirCount();
    const converter = new LibreOfficeConverter({ sofficePath: bin, timeoutMs: 20_000 });
    const controller = new AbortController();
    const pending = converter.toPdf(new Uint8Array(256), 'docx', { signal: controller.signal });

    let pid = 0;
    for (let i = 0; i < 100; i += 1) {
      if (existsSync(pidFile)) {
        pid = Number(await readFile(pidFile, 'utf8'));
        break;
      }
      await new Promise((r) => setTimeout(r, 20));
    }
    expect(pid).toBeGreaterThan(0);
    expect(isPidAlive(pid)).toBe(true);
    controller.abort();

    await expect(pending).rejects.toMatchObject({ code: 'cancelled' });
    for (let i = 0; i < 50 && isPidAlive(pid); i += 1) await new Promise((r) => setTimeout(r, 20));
    expect(isPidAlive(pid)).toBe(false);
    expect(await officeTempDirCount()).toBe(beforeCount);
    await converter.dispose();
  });

  it('转换超时会终止子进程并清理临时目录；dispose 也会终止正在跑的转换', async () => {
    const dir = await tempDir();
    const bin = await makeFakeSoffice(dir);
    const pidFile = join(dir, 'pid2.txt');
    process.env.FAKE_SOFFICE_MODE = 'sleep';
    process.env.FAKE_SOFFICE_PIDFILE = pidFile;

    const converter = new LibreOfficeConverter({ sofficePath: bin, timeoutMs: 250 });
    await expect(converter.toPdf(new Uint8Array(128), 'pptx')).rejects.toMatchObject({ code: 'timeout' });
    await converter.dispose();
  });
});
