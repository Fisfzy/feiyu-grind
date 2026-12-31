import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { deflateSync } from 'node:zlib';

import { GrindError } from '../../contracts/errors';
import { photoType } from '../../core/documents/ocrText';
import { photosToPdf } from '../../core/documents/photoPdf';
import { straightenPicture } from '../../core/documents/photoPipeline';
import type { PhotoCodecPort } from '../../core/documents/types';
import type { PhotoInput } from '../../core/documents/types';

const WIDE = 595;

const ascii = (text: string): Uint8Array => {
  const out = new Uint8Array(text.length);
  for (let i = 0; i < text.length; i += 1) out[i] = text.charCodeAt(i) & 0xff;
  return out;
};

const concatBytes = (parts: readonly Uint8Array[]): Uint8Array => {
  const total = parts.reduce((sum, part) => sum + part.byteLength, 0);
  const out = new Uint8Array(total);
  let at = 0;
  for (const part of parts) {
    out.set(part, at);
    at += part.byteLength;
  }
  return out;
};

/** Lossless FlateDecode PDF from straightened RGBA pictures (no JPEG recompression). */
export function rgbaPicturesToPdf(pictures: readonly { readonly w: number; readonly h: number; readonly data: Uint8ClampedArray }[]): Uint8Array {
  if (pictures.length === 0) throw new Error('no pictures');
  const header = concatBytes([ascii('%PDF-1.4\n%'), new Uint8Array([0xe2, 0xe3, 0xcf, 0xd3, 0x0a])]);
  const parts: Uint8Array[] = [header];
  const starts: number[] = [];
  let size = header.byteLength;
  const put = (no: number, head: string, body?: Uint8Array): void => {
    starts[no] = size;
    const pieces = [ascii(`${String(no)} 0 obj\n${head}\n`), ...(body ? [ascii('stream\n'), body, ascii('\nendstream\n')] : []), ascii('endobj\n')];
    for (const piece of pieces) {
      parts.push(piece);
      size += piece.byteLength;
    }
  };
  put(1, '<< /Type /Catalog /Pages 2 0 R >>');
  put(2, `<< /Type /Pages /Count ${String(pictures.length)} /Kids [${pictures.map((_, i) => `${String(3 + i * 3)} 0 R`).join(' ')}] >>`);
  pictures.forEach(({ w, h, data }, i) => {
    const rgb = new Uint8Array(w * h * 3);
    for (let p = 0, q = 0; p < w * h; p += 1, q += 3) {
      const from = p * 4;
      const alpha = data[from + 3]! / 255;
      rgb[q] = Math.round(data[from]! * alpha + 255 * (1 - alpha));
      rgb[q + 1] = Math.round(data[from + 1]! * alpha + 255 * (1 - alpha));
      rgb[q + 2] = Math.round(data[from + 2]! * alpha + 255 * (1 - alpha));
    }
    const compressed = new Uint8Array(deflateSync(rgb, { level: 5 }));
    const high = Math.round((WIDE * h) / w);
    const draw = ascii(`q ${String(WIDE)} 0 0 ${String(high)} 0 0 cm /P Do Q`);
    const no = 3 + i * 3;
    put(no, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${String(WIDE)} ${String(high)}] /Contents ${String(no + 1)} 0 R /Resources << /XObject << /P ${String(no + 2)} 0 R >> >> >>`);
    put(no + 1, `<< /Length ${String(draw.length)} >>`, draw);
    put(no + 2, `<< /Type /XObject /Subtype /Image /Width ${String(w)} /Height ${String(h)} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /FlateDecode /Length ${String(compressed.length)} >>`, compressed);
  });
  const count = 3 + pictures.length * 3;
  let xref = `xref\n0 ${String(count)}\n0000000000 65535 f \n`;
  for (let i = 1; i < count; i += 1) xref += `${String(starts[i]!).padStart(10, '0')} 00000 n \n`;
  xref += `trailer\n<< /Size ${String(count)} /Root 1 0 R >>\nstartxref\n${String(size)}\n%%EOF\n`;
  parts.push(ascii(xref));
  return concatBytes(parts);
}

export interface PhotoPdfBuilderDeps {
  readonly systemPhotosToPdf?: ((files: readonly string[], outPdf: string, signal?: AbortSignal) => Promise<void>) | undefined;
  readonly systemReady?: (() => boolean) | undefined;
  readonly photoCodec?: PhotoCodecPort | undefined;
}

const extOf = (type: ReturnType<typeof photoType>): string => (type === 'jpg' ? 'jpg' : (type ?? 'jpg'));

/**
 * Default local-only photo PDF pipeline:
 * 1. macOS CoreImage/Vision document straightening for all photo formats (offline, never network).
 * 2. Pure-JS corner straightening + shadow removal via PhotoCodecPort (PNG built-in; JPEG via canvas decoder if supplied).
 * 3. Direct JPEG passthrough into PDF when decoding is unavailable.
 */
export function createDefaultPhotoPdfBuilder(deps: PhotoPdfBuilderDeps): (items: readonly PhotoInput[], signal?: AbortSignal) => Promise<Uint8Array> {
  return async (items, signal) => {
    if (signal?.aborted) throw new GrindError('cancelled', '操作已取消');
    if (deps.systemPhotosToPdf && (deps.systemReady ? deps.systemReady() : true)) {
      const dir = await mkdtemp(join(tmpdir(), 'grind-photos-'));
      try {
        const outPdf = join(dir, 'all.pdf');
        const paths = items.map((item, i) => join(dir, `${String(i + 1)}.${extOf(photoType(item.bytes))}`));
        await Promise.all(items.map(async (item, i) => writeFile(paths[i]!, item.bytes, { mode: 0o600 })));
        await deps.systemPhotosToPdf(paths, outPdf, signal);
        const pdf = new Uint8Array(await readFile(outPdf));
        if (pdf.length > 5 && pdf[0] === 0x25 && pdf[1] === 0x50 && pdf[2] === 0x44 && pdf[3] === 0x46) return pdf;
        throw new Error('invalid PDF from system photo pipeline');
      } catch (error) {
        if (signal?.aborted || GrindError.is(error) && error.code === 'cancelled') throw error;
        if (items.some((item) => photoType(item.bytes) === 'heic')) {
          throw new GrindError('validation', 'HEIC/照片文件损坏，系统无法读取，未生成资料', { cause: error, details: { reason: 'bad-photo' } });
        }
      } finally {
        await rm(dir, { recursive: true, force: true, maxRetries: 3 }).catch(() => undefined);
      }
    }

    if (deps.photoCodec) {
      const decoded = await Promise.all(items.map((item) => deps.photoCodec!.decode(item.bytes).catch(() => undefined)));
      if (decoded.every((pic): pic is NonNullable<typeof pic> => pic !== undefined)) {
        const straightened = decoded.map((pic) => straightenPicture(pic).picture);
        return rgbaPicturesToPdf(straightened);
      }
    }

    if (items.every((item) => photoType(item.bytes) === 'jpg')) {
      try {
        return photosToPdf(items.map((i) => i.bytes));
      } catch (error) {
        throw new GrindError('validation', '照片文件不是有效的 JPEG，未生成资料', { cause: error, details: { reason: 'bad-photo' } });
      }
    }
    throw new GrindError('unsupported_capability', '缺少照片解码组件，无法处理该照片格式', { details: { reason: 'photo-codec-missing' } });
  };
}
