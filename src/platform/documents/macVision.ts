import { execFile } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { GrindError } from '../../contracts/errors';
import { type PageRasterizer, type SystemOcrPort,VISION_TIMEOUT_MS } from '../../core/documents/types';
import type { PageLine } from '../../core/model/book/types';

const TOOL = '/usr/bin/osascript';
const TIMEOUT_MS = VISION_TIMEOUT_MS;
const MOST_OUTPUT = 32 * 1024 * 1024;

const READ = String.raw`
ObjC.import('Vision'); ObjC.import('Quartz'); ObjC.import('AppKit')
function run(argv) {
  const doc = $.PDFDocument.alloc.initWithURL($.NSURL.fileURLWithPath(argv[0]))
  const out = $.NSFileHandle.fileHandleWithStandardOutput
  const round = (v) => Math.round(v * 1e4) / 1e4
  const han = (ch) => /[\u2e80-\u9fff\uf900-\ufaff\uff00-\uff60\u3000-\u303f\u2018-\u201d\u2014\u2026]/.test(ch)
  const runsOf = (best, text, x, w) => {
    const runs = []
    let end = x
    for (let i = 0; i < text.length; i += 1) {
      const found = best.boundingBoxForRangeError($.NSMakeRange(i, 1), Ref())
      const box = found.isNil() ? null : found.boundingBox
      const [from, to] = box && box.size.width > 0 ? [box.origin.x, box.origin.x + box.size.width] : [end, end]
      const last = runs[runs.length - 1]
      if (last && (text[i] === ' ' || last.han === han(text[i]))) { last.text += text[i]; last.to = Math.max(last.to, to) } else runs.push({ han: han(text[i]), text: text[i], from, to })
      end = Math.max(end, to)
    }
    return runs.length > 0 && runs.every((one) => one.to > one.from) ? runs.map((one) => [round(one.from), round(one.to - one.from), one.text]) : [[round(x), round(w), text]]
  }
  for (const no of argv.slice(1).map(Number)) {
    const lines = []
    try {
      const page = doc.pageAtIndex(no - 1)
      const box = page.boundsForBox($.kPDFDisplayBoxCropBox).size
      const [w, h] = page.rotation % 180 === 0 ? [box.width, box.height] : [box.height, box.width]
      const wide = w > h ? 2300 : 1700
      const picture = page.thumbnailOfSizeForBox($.NSMakeSize(wide, wide * h / w), $.kPDFDisplayBoxCropBox)
      const request = $.VNRecognizeTextRequest.alloc.init
      request.recognitionLevel = 0
      request.usesLanguageCorrection = true
      request.recognitionLanguages = $(['zh-Hans', 'en-US'])
      $.VNImageRequestHandler.alloc.initWithDataOptions(picture.TIFFRepresentation, $({})).performRequestsError($([request]), Ref())
      const list = request.results
      for (let i = 0; i < list.count; i += 1) {
        const one = list.objectAtIndex(i)
        const { origin, size } = one.boundingBox
        const best = one.topCandidates(1).objectAtIndex(0)
        lines.push({ y: round(1 - origin.y - size.height), h: round(size.height), runs: runsOf(best, ObjC.unwrap(best.string), origin.x, size.width) })
      }
    } catch (error) { }
    out.writeData($(JSON.stringify([no, lines]) + '\n').dataUsingEncoding($.NSUTF8StringEncoding))
  }
}`;

const PHOTOS = String.raw`
ObjC.import('Vision'); ObjC.import('CoreImage'); ObjC.import('Quartz'); ObjC.import('AppKit')
const LONGEST = 2600
function filter(name, values) {
  const one = $.CIFilter.filterWithName(name)
  if (!one || one.isNil()) return null
  for (const key of Object.keys(values)) one.setValueForKey(values[key], key)
  return one.valueForKey('outputImage')
}
function paperIn(image) {
  try {
    const request = $.VNDetectDocumentSegmentationRequest.alloc.init
    $.VNImageRequestHandler.alloc.initWithCIImageOptions(image, $({})).performRequestsError($([request]), Ref())
    if (!request.results || request.results.isNil() || request.results.count === 0) return null
    const found = request.results.objectAtIndex(0)
    const corners = [found.topLeft, found.topRight, found.bottomRight, found.bottomLeft]
    const area = Math.abs(corners.reduce((sum, a, i) => { const b = corners[(i + 1) % 4]; return sum + a.x * b.y - b.x * a.y }, 0)) / 2
    return found.confidence > 0.7 && area > 0.2 ? corners : null
  } catch (error) { return null }
}
function leaning(image) {
  const { origin, size } = image.extent
  const scale = Math.min(1, 1500 / Math.max(size.width, size.height))
  const small = image.imageByApplyingTransform($.CGAffineTransformMakeTranslation(-origin.x, -origin.y)).imageByApplyingTransform($.CGAffineTransformMakeScale(scale, scale))
  const request = $.VNRecognizeTextRequest.alloc.init
  request.recognitionLevel = 0
  request.recognitionLanguages = $(['zh-Hans', 'en-US'])
  $.VNImageRequestHandler.alloc.initWithCIImageOptions(small, $({})).performRequestsError($([request]), Ref())
  let [right, up] = [0, 0]
  for (let i = 0; i < Number(request.results.count); i += 1) {
    const { topLeft, topRight } = request.results.objectAtIndex(i)
    right += (topRight.x - topLeft.x) * size.width
    up += (topRight.y - topLeft.y) * size.height
  }
  return { lean: Math.hypot(right, up) < 1 ? 0 : Math.atan2(up, right), rows: Number(request.results.count) }
}
function straight(path) {
  const options = $.NSMutableDictionary.alloc.init
  options.setObjectForKey($.NSNumber.numberWithBool(true), $.kCIImageApplyOrientationProperty)
  let image = $.CIImage.imageWithContentsOfURLOptions($.NSURL.fileURLWithPath(path), options)
  if (!image || image.isNil()) throw new Error('cannot open')
  const { width, height } = image.extent.size
  const corners = paperIn(image)
  let paper = Boolean(corners)
  if (corners) {
    const at = (p) => $.CIVector.vectorWithXY(p.x * width, p.y * height)
    const flat = filter('CIPerspectiveCorrection', { inputImage: image, inputTopLeft: at(corners[0]), inputTopRight: at(corners[1]), inputBottomRight: at(corners[2]), inputBottomLeft: at(corners[3]) })
    if (flat) {
      const { origin, size } = flat.extent
      const edge = size.width * 0.006
      image = flat.imageByCroppingToRect($.CGRectMake(origin.x + edge, origin.y + edge, size.width - edge * 2, size.height - edge * 2))
    }
  }
  const { lean, rows } = leaning(image)
  if (!paper && rows >= 6) {
    const mean = filter('CIAreaAverage', { inputImage: image, inputExtent: $.CIVector.vectorWithCGRect(image.extent) })
    paper = mean !== null && $.NSBitmapImageRep.alloc.initWithCIImage(mean).colorAtXY(0, 0).greenComponent > 0.45
  }
  if (paper) image = filter('CIDocumentEnhancer', { inputImage: image, inputAmount: 1 }) || image
  const square = Math.round(lean / (Math.PI / 2)) * (Math.PI / 2)
  const turn = corners && Math.abs(lean - square) < 0.012 ? square : lean
  if (Math.abs(turn) > 0.005) {
    const turned = image.imageByApplyingTransform($.CGAffineTransformMakeRotation(-turn))
    image = turned.imageByCompositingOverImage($.CIImage.imageWithColor($.CIColor.whiteColor).imageByCroppingToRect(turned.extent))
  }
  const { origin, size } = image.extent
  const scale = Math.min(1, LONGEST / Math.max(size.width, size.height))
  return image.imageByApplyingTransform($.CGAffineTransformMakeTranslation(-origin.x, -origin.y)).imageByApplyingTransform($.CGAffineTransformMakeScale(scale, scale))
}
function run(argv) {
  const context = $.CIContext.context
  const space = $.CGColorSpaceCreateWithName($.kCGColorSpaceSRGB)
  const doc = $.PDFDocument.alloc.init
  for (const path of argv.slice(1)) {
    const jpeg = context.JPEGRepresentationOfImageColorSpaceOptions(straight(path), space, $({}))
    doc.insertPageAtIndex($.PDFPage.alloc.initWithImage($.NSImage.alloc.initWithData(jpeg)), doc.pageCount)
  }
  if (Number(doc.pageCount) !== argv.length - 1 || !doc.writeToFile(argv[0])) throw new Error('cannot write')
}`;

/** Quartz native PDF page -> PNG rasterizer (vector text, lines and formulas rendered locally on macOS). */
const QUARTZ_RENDER = String.raw`
ObjC.import('Quartz'); ObjC.import('AppKit')
function run(argv) {
  const doc = $.PDFDocument.alloc.initWithURL($.NSURL.fileURLWithPath(argv[0]))
  const longEdge = Number(argv[1])
  const outDir = argv[2]
  const out = $.NSFileHandle.fileHandleWithStandardOutput
  if (!doc || doc.isNil()) throw new Error('cannot open pdf')
  for (const no of argv.slice(3).map(Number)) {
    try {
      const page = doc.pageAtIndex(no - 1)
      const box = page.boundsForBox($.kPDFDisplayBoxCropBox).size
      const wide = Math.max(1, Math.round(longEdge))
      const high = Math.max(1, Math.round(longEdge * box.height / Math.max(1, box.width)))
      const image = page.thumbnailOfSizeForBox($.NSMakeSize(wide, high), $.kPDFDisplayBoxCropBox)
      const rep = $.NSBitmapImageRep.imageRepWithData(image.TIFFRepresentation)
      const png = rep.representationUsingTypeProperties($.NSBitmapImageFileTypePNG, $({}))
      const target = outDir + '/p' + no + '.png'
      const ok = png.writeToFileAtomically(target, true)
      out.writeData($(JSON.stringify({ no, ok: !!ok, w: Number(rep.pixelsWide), h: Number(rep.pixelsHigh) }) + '\n').dataUsingEncoding($.NSUTF8StringEncoding))
    } catch (error) {
      out.writeData($(JSON.stringify({ no, ok: false }) + '\n').dataUsingEncoding($.NSUTF8StringEncoding))
    }
  }
}`;

export type OsaRunner = (script: string, args: readonly string[], signal?: AbortSignal) => Promise<string>;

export function runJxa(script: string, args: readonly string[], signal?: AbortSignal, timeoutMs = TIMEOUT_MS): Promise<string> {
  return new Promise((resolve, reject) => {
    execFile(
      TOOL,
      ['-l', 'JavaScript', '-e', script, ...args],
      { timeout: timeoutMs, maxBuffer: MOST_OUTPUT, encoding: 'utf8', killSignal: 'SIGKILL', ...(signal ? { signal } : {}) },
      (error, stdout) => {
        if (error) {
          if (signal?.aborted) reject(new GrindError('cancelled', '操作已取消', { cause: error }));
          else reject(new GrindError('service_unavailable', 'macOS 本地视觉服务执行失败（未联网）', { cause: error }));
          return;
        }
        resolve(stdout);
      },
    );
  });
}

const isLine = (one: unknown): one is PageLine => {
  const { y, h, runs } = (one ?? {}) as Partial<PageLine>;
  return (
    Number.isFinite(y) &&
    Number.isFinite(h) &&
    Array.isArray(runs) &&
    runs.every((r) => Array.isArray(r) && r.length === 3 && Number.isFinite(r[0]) && Number.isFinite(r[1]) && typeof r[2] === 'string')
  );
};

export interface MacEyesOptions {
  readonly platform?: string;
  readonly runner?: OsaRunner;
  readonly toolPath?: string;
}

export class MacVisionOcr implements SystemOcrPort {
  private readonly platform: string;
  private readonly runner: OsaRunner;
  private readonly toolPath: string;

  constructor(options: MacEyesOptions = {}) {
    this.platform = options.platform ?? process.platform;
    this.runner = options.runner ?? ((script, args, signal) => runJxa(script, args, signal));
    this.toolPath = options.toolPath ?? TOOL;
  }

  ready(): boolean {
    return this.platform === 'darwin' && existsSync(this.toolPath);
  }

  async readPdfFile(pdfPath: string, pages: readonly number[], signal?: AbortSignal): Promise<ReadonlyMap<number, readonly PageLine[]>> {
    if (!this.ready()) throw new GrindError('unsupported_capability', '系统离线 OCR 仅在 macOS 可用', { details: { reason: 'mac-ocr-unavailable' } });
    if (pages.length === 0) return new Map();
    const out = await this.runner(READ, [pdfPath, ...pages.map(String)], signal);
    const map = new Map<number, readonly PageLine[]>();
    for (const line of out.split('\n')) {
      if (!line.trim()) continue;
      try {
        const parsed = JSON.parse(line) as [number, unknown[]];
        if (Array.isArray(parsed) && typeof parsed[0] === 'number' && Array.isArray(parsed[1])) {
          map.set(parsed[0], parsed[1].filter(isLine));
        }
      } catch {
        // Skip malformed stdout line from a broken page.
      }
    }
    return map;
  }

  async photosToPdf(files: readonly string[], outPdf: string, signal?: AbortSignal): Promise<void> {
    if (!this.ready()) throw new GrindError('unsupported_capability', '系统照片矫正仅在 macOS 可用');
    await this.runner(PHOTOS, [outPdf, ...files], signal);
  }
}

/** Renders vector/text PDF pages to PNG offline via macOS Quartz thumbnails. */
export class QuartzPageRenderer implements PageRasterizer {
  private readonly platform: string;
  private readonly runner: OsaRunner;

  constructor(options: { readonly platform?: string; readonly runner?: OsaRunner } = {}) {
    this.platform = options.platform ?? process.platform;
    this.runner = options.runner ?? ((script, args, signal) => runJxa(script, args, signal));
  }

  ready(): boolean {
    return this.platform === 'darwin' && existsSync(TOOL);
  }

  async renderPages(
    source: { readonly pdfBytes?: Uint8Array; readonly pdfPath?: string },
    pages: readonly number[],
    options: { readonly longEdge?: number; readonly signal?: AbortSignal } = {},
  ): Promise<ReadonlyMap<number, Uint8Array>> {
    if (!this.ready() || pages.length === 0) return new Map();
    const dir = await mkdtemp(join(tmpdir(), 'grind-quartz-'));
    try {
      const pdfPath = source.pdfPath ?? join(dir, 'input.pdf');
      if (!source.pdfPath) await writeFile(pdfPath, source.pdfBytes ?? new Uint8Array(), { mode: 0o600 });
      const longEdge = Math.max(200, Math.min(4096, Math.round(options.longEdge ?? 1754)));
      const out = await this.runner(QUARTZ_RENDER, [pdfPath, String(longEdge), dir, ...pages.map(String)], options.signal);
      const result = new Map<number, Uint8Array>();
      const okPages: number[] = [];
      for (const line of out.split('\n')) {
        if (!line.trim()) continue;
        try {
          const row = JSON.parse(line) as { no?: number; ok?: boolean };
          if (row.ok && typeof row.no === 'number') okPages.push(row.no);
        } catch {
          // Ignore bad status line.
        }
      }
      await Promise.all(
        okPages.map(async (no) => {
          try {
            const png = new Uint8Array(await readFile(join(dir, `p${String(no)}.png`)));
            if (png[0] === 0x89 && png[1] === 0x50) result.set(no, png);
          } catch {
            // Page render failed: leave out of map.
          }
        }),
      );
      return result;
    } catch (error) {
      if (options.signal?.aborted) throw new GrindError('cancelled', '操作已取消');
      throw error instanceof Error ? error : new Error(String(error));
    } finally {
      await rm(dir, { recursive: true, force: true, maxRetries: 3 }).catch(() => undefined);
    }
  }
}

export const noEyes: SystemOcrPort = {
  ready: () => false,
  readPdfFile: async () => new Map(),
};
