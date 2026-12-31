import { createHash } from 'node:crypto';

import { GrindError } from '../../contracts/errors';
import type { Picture } from '../model/book/paper';
import { flattened, paperIn, SMALL, whitened } from '../model/book/paper';
import type { PhotoFileType } from './ocrText';
import { photoType, sortPhotosByName } from './ocrText';
import { MAX_PHOTO_TOTAL_BYTES } from './types';

export const PHOTO_LONGEST_EDGE = 2600;

export function sha256Of(bytes: Uint8Array): string {
  return createHash('sha256').update(bytes).digest('hex');
}

/** Downscales an RGBA picture by nearest sampling so its longest edge is at most `longest`. */
export function downscalePicture(picture: Picture, longest: number): Picture {
  const { w, h, data } = picture;
  const long = Math.max(w, h);
  if (long <= longest || long === 0) return { w, h, data: new Uint8ClampedArray(data) };
  const scale = longest / long;
  const outW = Math.max(1, Math.round(w * scale));
  const outH = Math.max(1, Math.round(h * scale));
  const out = new Uint8ClampedArray(outW * outH * 4);
  for (let y = 0; y < outH; y += 1) {
    const srcY = Math.min(h - 1, Math.floor(((y + 0.5) * h) / outH));
    for (let x = 0; x < outW; x += 1) {
      const srcX = Math.min(w - 1, Math.floor(((x + 0.5) * w) / outW));
      const from = (srcY * w + srcX) * 4;
      const to = (y * outW + x) * 4;
      out[to] = data[from]!;
      out[to + 1] = data[from + 1]!;
      out[to + 2] = data[from + 2]!;
      out[to + 3] = 255;
    }
  }
  return { w: outW, h: outH, data: out };
}

/** Local paper detection, perspective straightening and shadow removal. Never uploads photos. */
export function straightenPicture(input: Picture): { readonly picture: Picture; readonly corrected: boolean } {
  const bounded = downscalePicture(input, PHOTO_LONGEST_EDGE);
  const sample = downscalePicture(bounded, SMALL);
  const corners = paperIn(sample);
  if (!corners) {
    return { picture: { w: bounded.w, h: bounded.h, data: new Uint8ClampedArray(bounded.data) }, corrected: false };
  }
  const flat = flattened(bounded, corners);
  const clean = whitened({ w: flat.w, h: flat.h, data: new Uint8ClampedArray(flat.data) });
  return { picture: clean, corrected: true };
}

export interface PhotoPlanItem {
  readonly name: string;
  readonly bytes: Uint8Array;
  readonly type: PhotoFileType;
  readonly hash: string;
}

export interface PhotoPlanOptions {
  readonly platform?: string | undefined;
  readonly maxTotalBytes?: number | undefined;
  readonly canHandleHeic?: boolean | undefined;
  /** Existing SHA-256 hashes of photos already on the book (for append-only behavior). */
  readonly existingHashes?: readonly string[] | undefined;
}

/** Validates, numeric-sorts and deduplicates incoming photos. Pure in-memory checks before conversion. */
export function planPhotos(files: readonly { readonly name: string; readonly bytes: Uint8Array }[], options: PhotoPlanOptions = {}): {
  readonly items: PhotoPlanItem[];
  readonly skippedExisting: readonly string[];
  readonly newHashes: readonly string[];
} {
  if (files.length === 0) throw new GrindError('validation', '没有选择照片', { details: { reason: 'empty-photos' } });
  const maxTotal = options.maxTotalBytes ?? MAX_PHOTO_TOTAL_BYTES;
  const sorted = sortPhotosByName(files);
  let total = 0;
  const all: PhotoPlanItem[] = sorted.map((file) => {
    total += file.bytes.byteLength;
    if (total > maxTotal) {
      throw new GrindError('validation', `照片合计超过 ${String(maxTotal)} 字节上限，未开始转换`, { details: { reason: 'photos-too-big', maxBytes: maxTotal } });
    }
    const type = photoType(file.bytes);
    if (!type) {
      throw new GrindError('validation', `无法识别照片格式（支持 JPG/PNG/HEIC/WebP）：${file.name}`, { details: { reason: 'bad-photo', name: file.name } });
    }
    return { name: file.name, bytes: file.bytes, type, hash: sha256Of(file.bytes) };
  });
  const platform = options.platform ?? process.platform;
  const canHeic = options.canHandleHeic ?? platform === 'darwin';
  if (!canHeic && all.some((item) => item.type === 'heic')) {
    throw new GrindError('unsupported_capability', 'HEIC 照片在非 Mac 平台无法本地解码，请先将照片转换为 JPG 后再导入', {
      details: { reason: 'heic-needs-jpg' },
    });
  }
  const existing = new Set(options.existingHashes ?? []);
  const seenBatch = new Set<string>();
  const items: PhotoPlanItem[] = [];
  const skippedExisting: string[] = [];
  for (const item of all) {
    if (existing.has(item.hash) || seenBatch.has(item.hash)) {
      skippedExisting.push(item.name);
      continue;
    }
    seenBatch.add(item.hash);
    items.push(item);
  }
  return { items, skippedExisting, newHashes: all.map((item) => item.hash) };
}
