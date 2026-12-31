import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';

import { InMemoryArtifactStore } from '../../../src/core/documents/artifacts';
import { artifactKeys } from '../../../src/core/documents/artifacts';
import { bookShareMetadata, cutToPixelRect } from '../../../src/core/documents/crop';
import { sortPhotosByName } from '../../../src/core/documents/ocrText';
import { jpegSize, photosToPdf } from '../../../src/core/documents/photoPdf';
import { planPhotos, straightenPicture } from '../../../src/core/documents/photoPipeline';
import { DesktopDocumentPipeline } from '../../../src/core/documents/pipeline';
import { PART_ID } from '../../../src/core/model/book/article';
import type { Corners, Picture } from '../../../src/core/model/book/paper';
import { flattened, paperIn, whitened } from '../../../src/core/model/book/paper';
import type { BookPage, PageLine } from '../../../src/core/model/book/types';
import { PdfSubprocessReader } from '../../../src/platform/documents/pdfSubprocessReader';
import { rgbaPicturesToPdf } from '../../../src/platform/documents/photoPdfBuilder';
import { decodePngPicture, nodeImageOps, pngFile } from '../../../src/platform/documents/png';
import { buildReaderViaPlainNode, buildTestPdf, FakePdfEngine } from './helpers';

type Color = readonly [number, number, number];
const WOOD: Color = [138, 90, 51];

function photo(corners: Corners, { w = 270, h = 360, desk = WOOD, white = 235, shade = 0.35 } = {}): Picture {
  const data = new Uint8ClampedArray(w * h * 4);
  const [a, b, c, d] = corners;
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const [px, py] = [(x + 0.5) / w, (y + 0.5) / h];
      let [u, v] = [0.5, 0.5];
      for (let i = 0; i < 12; i += 1) {
        const at = (k: 0 | 1): number => (a[k] * (1 - u) + b[k] * u) * (1 - v) + (d[k] * (1 - u) + c[k] * u) * v;
        const [ex, ey] = [at(0) - px, at(1) - py];
        const [xu, xv, yu, yv] = [
          (b[0] - a[0]) * (1 - v) + (c[0] - d[0]) * v,
          (d[0] - a[0]) * (1 - u) + (c[0] - b[0]) * u,
          (b[1] - a[1]) * (1 - v) + (c[1] - d[1]) * v,
          (d[1] - a[1]) * (1 - u) + (c[1] - b[1]) * u,
        ];
        const by = xu * yv - xv * yu;
        u -= (ex * yv - ey * xv) / by;
        v -= (ey * xu - ex * yu) / by;
      }
      const on = u >= 0 && u <= 1 && v >= 0 && v <= 1;
      const ink = on && u > 0.12 && u < 0.8 && v > 0.1 && v < 0.7 && Math.floor(v * 60) % 4 === 0 && Math.floor(u * 80) % 3 !== 0;
      const red = on && u > 0.03 && u < 0.09 && v > 0.03 && v < 0.07;
      const own = on ? (red ? [200, 40, 40] : ink ? [40, 40, 40] : [white, white, white]).map((one) => one * (1 - shade * (1 - u))) : desk;
      data.set([...own, 255], (y * w + x) * 4);
    }
  }
  return { w, h, data };
}

const TILTED: Corners = [[0.16, 0.12], [0.86, 0.17], [0.92, 0.9], [0.09, 0.84]];
const at = ({ w, h, data }: Picture, x: number, y: number): number[] => [...data.subarray((Math.floor(y * h) * w + Math.floor(x * w)) * 4, (Math.floor(y * h) * w + Math.floor(x * w)) * 4 + 3)];

const row = (y: number, text: string, x = 0.08, w = 0.36, h = 0.018): PageLine => ({ y, h, runs: [[x, w, text]] });
const paperRows = (list: readonly string[]): BookPage => ({
  w: 595,
  h: 842,
  lines: list.map((text, i) => row(0.06 + i * 0.05, text, 0.08, 0.7, i === 0 ? 0.028 : 0.02)),
});

const P2022: BookPage[] = [
  paperRows(['2022 年《热学》期末考试试卷', '考试时间：120 分钟　满分：100 分', '一、选择题（每小题 5 分，共 15 分）', '1．一杯咖啡放在房间里，凉得最快的时候是', 'A．刚倒出来时　B．快到室温时', '2．铁勺放进热汤里，勺柄变烫主要靠', 'A．传导　B．辐射', '3．红细胞放进浓盐水里，它会', 'A．胀大　B．皱起来']),
  paperRows(['二、简答题（共 20 分）', '4．（12 分）为什么曲线前面陡、后面平？说说它最后停在哪里。', '写在下面。', '5．（8 分）保温杯的银色内壁挡住了哪一种传热？']),
  paperRows(['参考答案与解析', '1．A 答案解析略', '2．A 答案解析略', '3．B 答案解析略', '4．答案见评分标准', '5．辐射传热']),
];

const P2023: BookPage[] = [
  paperRows(['2023 年《热学》期末考试试卷', '一、简答题（每小题 10 分，共 30 分）', '1．急着喝咖啡，牛奶现在加还是等五分钟再加？', '2．冬天摸铁栏杆比摸木头凉，这是为什么？', '3．腌黄瓜时加盐，黄瓜为什么会出水？']),
  paperRows(['参考答案', '1．等五分钟', '2．铁导热快', '3．盐使细胞失水']),
];

// Compact article fixture with title, abstract, sections, formula (1), Figure 1 and Table 1.
const ART_W = 612;
const ART_H = 792;
const H = 0.013;
const aRow = (y: number, text: string, left: boolean): PageLine => row(y, text, left ? 0.08 : 0.52, 0.4, H);
const aShort = (y: number, text: string, left: boolean, w = 0.25): PageLine => row(y, text, left ? 0.08 : 0.52, w, H);
const SAYS = ['We compare every word with every other word and keep what matters', 'so that a word far away can still change how this one is read', 'and the cost grows with the square of the length of the input', 'which is why the step is kept as small as it can possibly be'];
const body = (from: number, to: number, left: boolean): PageLine[] => Array.from({ length: Math.round((to - from) / 0.016) }, (_, i) => aRow(from + i * 0.016, SAYS[i % SAYS.length]!, left));
const apage = (...lines: PageLine[]): BookPage => ({ w: ART_W, h: ART_H, lines: [...lines].sort((a, b) => (a.runs[0]![0] < 0.5 ? 0 : 1) - (b.runs[0]![0] < 0.5 ? 0 : 1) || a.y - b.y) });
const wideLine = (y: number, text: string, h: number): PageLine => row(y, text, 0.2, 0.6, h);
const TITLE = 'Reading Far Away Words Without Paying For All of Them';
const ARTICLE_PAGES: BookPage[] = [
  apage(wideLine(0.06, TITLE, 0.024), wideLine(0.1, 'A. Tester and B. Tester', H), aShort(0.14, 'Abstract', true, 0.1), ...body(0.17, 0.4, true), aShort(0.42, '1 Introduction', true), ...body(0.45, 0.92, true), ...body(0.17, 0.92, false)),
  apage(
    ...body(0.06, 0.2, true), aShort(0.23, '2 The comparison step', true), ...body(0.26, 0.4, true),
    { y: 0.43, h: H, runs: [[0.16, 0.2, 'y = softmax(QK / d) V'], [0.455, 0.025, '(1)']] }, ...body(0.47, 0.92, true),
    aShort(0.3, 'Figure 1: One word looks at all the others.', false, 0.36), ...body(0.34, 0.92, false),
  ),
  apage(
    aShort(0.06, '3 Results', true), ...body(0.09, 0.4, true), aShort(0.43, 'Table 1: How often each model was right.', true, 0.36),
    { y: 0.46, h: H, runs: [[0.1, 0.08, 'Model'], [0.3, 0.08, 'Right']] }, { y: 0.48, h: H, runs: [[0.1, 0.08, 'Before'], [0.3, 0.05, '71.2']] },
    ...body(0.55, 0.92, true), ...body(0.06, 0.6, false), aShort(0.63, '4 Conclusion', false), ...body(0.66, 0.92, false),
  ),
  apage(aShort(0.06, 'References', true), ...Array.from({ length: 12 }, (_, i) => aRow(0.09 + i * 0.03, `[${String(i + 1)}] A. Tester. A study that does not exist, number ${String(i + 1)}. 2020.`, true)), ...Array.from({ length: 12 }, (_, i) => aRow(0.09 + i * 0.03, `[${String(i + 13)}] B. Tester. Another one that does not exist. 2021.`, false))),
];

let tempRoot = '';
let readerPath = '';
const readers: PdfSubprocessReader[] = [];

beforeAll(async () => {
  tempRoot = await mkdtemp(join(tmpdir(), 't31-photo-article-'));
  const built = await buildReaderViaPlainNode(tempRoot);
  readerPath = built.readerMjsPath;
}, 120_000);

afterEach(async () => {
  for (const r of readers.splice(0)) await r.dispose().catch(() => undefined);
});

afterAll(async () => {
  await rm(tempRoot, { recursive: true, force: true, maxRetries: 3 }).catch(() => undefined);
});

describe('照片整理、数字排序、纸面矫正与补拍', () => {
  it('文件名数字排序：2.jpg 在 10.jpg 之前，并透传给照片 PDF 构建器', async () => {
    expect(sortPhotosByName([{ name: '10.jpg' }, { name: '2.jpg' }]).map((f) => f.name)).toEqual(['2.jpg', '10.jpg']);

    let order: string[] = [];
    const png2 = pngFile(40, 60, 1, new Uint8Array(2400).fill(100));
    const png10 = pngFile(40, 60, 1, new Uint8Array(2400).fill(200));
    const fakePdf = new FakePdfEngine();
    fakePdf.outcome = { ok: true, pages: [{ w: 595, h: 842, lines: [] }, { w: 595, h: 842, lines: [] }], marks: [], labels: null, total: 2 };
    const pipeline = new DesktopDocumentPipeline({
      store: new InMemoryArtifactStore(),
      pdf: fakePdf,
      imageOps: nodeImageOps,
      buildPhotosPdf: async (items) => {
        order = items.map((i) => i.name);
        return buildTestPdf({ pages: [{ lines: ['p1'] }, { lines: ['p2'] }] });
      },
    });
    const out = await pipeline.importPhotos([
      { name: '10.png', bytes: png10 },
      { name: '2.png', bytes: png2 },
    ]);
    expect(order).toEqual(['2.png', '10.png']);
    expect(out.added).toBe(2);
    expect(out.pages).toBe(2);
    await pipeline.dispose();
  });

  it('照片纸面矫正核心断言：四角找得准、拉正去阴影、不乱裁满幅/无边/纯色，黑板不提亮；straightenPicture 本地完成', () => {
    const found = paperIn(photo(TILTED))!;
    found.forEach(([x, y], i) => {
      expect(Math.hypot(x - TILTED[i]![0], y - TILTED[i]![1])).toBeLessThan(0.008);
    });

    const flat = whitened(flattened(photo(TILTED, { w: 810, h: 1080 }), TILTED));
    expect(flat.h / flat.w).toBeCloseTo(1.17, 1);
    const [r, g] = at(flat, 0.06, 0.05);
    expect(r! - g!).toBeGreaterThan(80);
    for (const [x, y] of [[0.01, 0.3], [0.99, 0.3], [0.5, 0.01], [0.5, 0.99], [0.04, 0.9], [0.95, 0.9]] as const) {
      expect(Math.min(...at(flat, x, y))).toBeGreaterThan(228);
    }

    expect(paperIn(photo([[-0.1, -0.1], [1.1, -0.1], [1.1, 1.1], [-0.1, 1.1]]))).toBeUndefined();
    expect(paperIn(photo(TILTED, { desk: [226, 226, 222], shade: 0 }))).toBeUndefined();
    expect(paperIn(photo([[0.2, -0.4], [1.3, -0.2], [1.2, 0.8], [0.1, 0.7]]))).toBeUndefined();
    expect(paperIn(photo([[2, 2], [3, 2], [3, 3], [2, 3]]))).toBeUndefined();

    const board: Picture = { w: 200, h: 100, data: new Uint8ClampedArray(200 * 100 * 4).fill(60) };
    expect(at(whitened(board), 0.5, 0.5)).toEqual([60, 60, 60]);

    const viaService = straightenPicture(photo(TILTED, { w: 810, h: 1080 }));
    expect(viaService.corrected).toBe(true);
    expect(viaService.picture.h / viaService.picture.w).toBeCloseTo(1.17, 1);
  });

  it('照片格式按文件头识别；非 Mac 平台 HEIC 明确提示先转 JPG，0 转换调用', () => {
    const heic = Buffer.concat([Buffer.from('000000186674797068656963', 'hex'), Buffer.from('0123456789abcdef', 'hex')]);
    expect(planPhotos([{ name: 'a.heic', bytes: new Uint8Array(heic) }], { platform: 'darwin', canHandleHeic: true }).items).toHaveLength(1);
    const err = (() => {
      try {
        planPhotos([{ name: 'a.jpg', bytes: new Uint8Array(heic) }], { platform: 'linux', canHandleHeic: false });
        return null;
      } catch (e) {
        return e as Error;
      }
    })();
    expect(err).toMatchObject({ code: 'unsupported_capability', details: { reason: 'heic-needs-jpg' } });
    expect(err?.message).toContain('JPG');

    const jpeg = Buffer.concat([Buffer.from('ffd8ffe00004abcdffc0000b08', 'hex'), Buffer.from([4, 0, 3, 0]), Buffer.from('03011100ffd9', 'hex')]);
    expect(jpegSize(jpeg)).toEqual({ w: 768, h: 1024, gray: false });
    expect(jpegSize(Buffer.from('89504e47', 'hex'))).toBeUndefined();
    const pdf = Buffer.from(photosToPdf([jpeg, jpeg])).toString('latin1');
    expect(pdf.match(/\/Type \/Page /g)).toHaveLength(2);
    expect(pdf).toContain('/MediaBox [0 0 595 793]');
    const start = Number(/startxref\n(\d+)/.exec(pdf)![1]);
    expect(pdf.slice(start, start + 4)).toBe('xref');
    expect(() => photosToPdf([new Uint8Array([120])])).toThrow();
  });

  it('漏拍补图只追加新页：已有 OCR 识别文字与进度保留，合并后的 PDF 页数真实增加，重复照片跳过', async () => {
    const pdf = new PdfSubprocessReader({ readerPath });
    readers.push(pdf);
    const pngFor = (tone: number): Uint8Array => {
      const w = 30;
      const h = 40;
      const rgb = new Uint8Array(w * h * 3).fill(tone);
      for (let y = 10; y < 20; y += 1) for (let x = 5; x < 25; x += 1) rgb[(y * w + x) * 3] = 20;
      return pngFile(w, h, 3, rgb);
    };
    const store = new InMemoryArtifactStore();
    const buildPhotosPdf = async (items: readonly { readonly bytes: Uint8Array }[]) =>
      rgbaPicturesToPdf(items.map((i) => decodePngPicture(i.bytes)!));
    const pipeline = new DesktopDocumentPipeline({
      store,
      pdf,
      imageOps: nodeImageOps,
      buildPhotosPdf,
      ocrConcurrency: 1,
    });

    const pA = { name: '1.png', bytes: pngFor(230) };
    const pB = { name: '2.png', bytes: pngFor(220) };
    const pC = { name: '3.png', bytes: pngFor(210) };
    const first = await pipeline.importPhotos([pA, pB], { name: '课堂板书照片' });
    expect(first.pages).toBe(2);

    // Simulate page 1 already OCR'd.
    const page1 = (await store.readJson<BookPage>(artifactKeys.pageText(first.bookId, 1)))!;
    const ocrLine: PageLine = { y: 0.2, h: 0.03, runs: [[0.1, 0.4, '第一页已识别文字保留标记']] };
    await store.writeJson(artifactKeys.pageText(first.bookId, 1), { ...page1, lines: [ocrLine] });
    await store.writeJson(artifactKeys.ocrState(first.bookId), { done: [1], by: 'V', updatedAt: new Date().toISOString() });

    const appended = await pipeline.appendPhotos(first.bookId, [pB, { name: '2-copy.png', bytes: pB.bytes }, pC, { name: '3.png', bytes: pC.bytes }]);
    expect(appended.added).toBe(1); // pB already present (duplicate content skipped), only pC appended once
    expect(appended.pages).toBe(3);

    const mergedBytes = await store.readBinary(artifactKeys.pdf(first.bookId));
    const mergedExtract = await pdf.extract({ bytes: mergedBytes! });
    expect(mergedExtract).toMatchObject({ ok: true, total: 3 });

    const keptPage1 = (await store.readJson<BookPage>(artifactKeys.pageText(first.bookId, 1)))!;
    expect(keptPage1.lines[0]?.runs[0]?.[2]).toBe('第一页已识别文字保留标记');
    const ocrState = await store.readJson<{ done: number[] }>(artifactKeys.ocrState(first.bookId));
    expect(ocrState?.done).toEqual([1]);

    const again = await pipeline.appendPhotos(first.bookId, [pA, pB, pC]);
    expect(again.added).toBe(0);
    expect(again.pages).toBe(3);
    await pipeline.dispose();
  });
});

describe('试卷拆题与论文图表/公式裁切', () => {
  it('往年卷拆题不含参考答案页；补漏题 extra 参数生效', async () => {
    const pdf = new FakePdfEngine();
    pdf.outcome = { ok: true, pages: P2022, marks: [], labels: null, total: P2022.length };
    const pipeline = new DesktopDocumentPipeline({ store: new InMemoryArtifactStore(), pdf, imageOps: nodeImageOps });
    const imported = await pipeline.importBook({ name: '热学 2022 期末.pdf', extension: 'pdf', bytes: buildTestPdf({ pages: [{ lines: ['x'] }] }) });
    const found = await pipeline.splitExamForBook(imported.book.id);
    expect(found.papers.length).toBeGreaterThan(0);
    const questions = found.papers.flatMap((p) => p.questions);
    expect(questions.length).toBe(5);
    expect(questions.every((q) => q.at[0] !== 3)).toBe(true);
    expect(questions.map((q) => q.no)).toEqual(['1', '2', '3', '4', '5']);
    await pipeline.dispose();

    const pdf2 = new FakePdfEngine();
    pdf2.outcome = { ok: true, pages: P2023, marks: [], labels: null, total: P2023.length };
    const p2 = new DesktopDocumentPipeline({ store: new InMemoryArtifactStore(), pdf: pdf2, imageOps: nodeImageOps });
    const imported2 = await p2.importBook({ name: '热学 2023 期末.pdf', extension: 'pdf', bytes: buildTestPdf({ pages: [{ lines: ['x'] }] }) });
    const found2 = await p2.splitExamForBook(imported2.book.id);
    expect(found2.papers.flatMap((p) => p.questions).length).toBe(3);
    await p2.dispose();
  });

  it('论文识别 f1/t1/e1 部件，图表剪块 PNG 尺寸与 Cut 一致，伪造 id 被拒，分享元数据不含原图/PDF', async () => {
    const store = new InMemoryArtifactStore();
    const pdf = new FakePdfEngine();
    pdf.outcome = { ok: true, pages: ARTICLE_PAGES, marks: [], labels: null, total: ARTICLE_PAGES.length };
    // Figure clip PNG is rendered on demand for page 2; make a 612x792 PNG with dark figure pixels.
    const page2Light = new Uint8Array(ART_W * ART_H).fill(255);
    for (let y = Math.round(ART_H * 0.12); y < Math.round(ART_H * 0.28); y += 1) {
      for (let x = Math.round(ART_W * 0.54); x < Math.round(ART_W * 0.88); x += 1) page2Light[y * ART_W + x] = 40;
    }
    const page2Png = pngFile(ART_W, ART_H, 1, page2Light);
    const rasterizer = {
      renderPages: async (_src: unknown, pages: readonly number[]) => new Map(pages.map((no) => [no, page2Png])),
    };
    const pipeline = new DesktopDocumentPipeline({ store, pdf, imageOps: nodeImageOps, rasterizer });
    const imported = await pipeline.importBook({ name: '1706.00000v7.pdf', extension: 'pdf', bytes: new Uint8Array([0x25, 0x50, 0x44, 0x46]) });
    const info = await pipeline.articleForBook(imported.book.id);
    expect(info?.found.likely).toBe(true);
    const ids = info?.found.parts.map((p) => p.id) ?? [];
    expect(ids).toContain('f1');
    expect(ids).toContain('t1');
    expect(ids).toContain('e1');
    expect(ids.every((id) => PART_ID.test(id))).toBe(true);

    const part = info?.found.parts.find((p) => p.id === 'f1');
    expect(part?.cuts.length).toBeGreaterThan(0);
    const clip = await pipeline.renderPartClip(imported.book.id, 'f1');
    expect(clip).toBeDefined();
    expect(clip?.page).toBe(2);
    const expectedRect = cutToPixelRect(part!.cuts[0]!, ART_W, ART_H)!;
    expect(clip?.rect).toEqual(expectedRect);
    const gray = nodeImageOps.grayOf(clip!.png)!;
    expect(gray.w).toBe(expectedRect.width);
    expect(gray.h).toBe(expectedRect.height);

    expect(await pipeline.renderPartClip(imported.book.id, 'f999')).toBeUndefined();
    expect(await pipeline.renderPartClip(imported.book.id, '../../etc/passwd')).toBeUndefined();
    expect(await pipeline.renderPartClips(imported.book.id, 'not-an-id')).toEqual([]);

    const meta = bookShareMetadata(imported.book, info?.found);
    const serialized = JSON.stringify(meta);
    expect(serialized).not.toContain(Buffer.from(page2Png).toString('base64').slice(0, 32));
    expect(serialized).not.toContain('JVBERi0');
    expect(meta.article?.parts.every((p) => Object.keys(p).sort().join(',') === 'id,kind,no,text')).toBe(true);
    await pipeline.dispose();
  });
});
