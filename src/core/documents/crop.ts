import type { FoundArticle } from '../model/book/article';
import type { Cut } from '../model/book/exam';
import type { Book, Chapter } from '../model/book/types';
import type { PixelRect } from './types';

/** Converts normalized PDF-page coordinates (Cut x,y,w,h and optional low) into clamped PNG pixel rect. */
export function cutToPixelRect(cut: Cut, imageWidth: number, imageHeight: number): PixelRect | undefined {
  if (imageWidth < 1 || imageHeight < 1) return undefined;
  const bottomNorm = cut.low !== undefined && cut.low > cut.y ? cut.low : cut.y + cut.h;
  const x0 = Math.max(0, Math.min(imageWidth, Math.floor(cut.x * imageWidth)));
  const y0 = Math.max(0, Math.min(imageHeight, Math.floor(cut.y * imageHeight)));
  const x1 = Math.max(0, Math.min(imageWidth, Math.ceil((cut.x + cut.w) * imageWidth)));
  const y1 = Math.max(0, Math.min(imageHeight, Math.ceil(bottomNorm * imageHeight)));
  if (x1 <= x0 || y1 <= y0) return undefined;
  return { x: x0, y: y0, width: x1 - x0, height: y1 - y0 };
}

export function pngDimensions(png: Uint8Array): { readonly w: number; readonly h: number } | undefined {
  if (png.length < 24 || png[0] !== 0x89 || png[1] !== 0x50 || png[2] !== 0x4e || png[3] !== 0x47) return undefined;
  const w = ((png[16]! << 24) | (png[17]! << 16) | (png[18]! << 8) | png[19]!) >>> 0;
  const h = ((png[20]! << 24) | (png[21]! << 16) | (png[22]! << 8) | png[23]!) >>> 0;
  return w > 0 && h > 0 ? { w, h } : undefined;
}

export function groupCutsByPage(cuts: readonly Cut[]): { readonly page: number; readonly cuts: Cut[] }[] {
  const order: number[] = [];
  const map = new Map<number, Cut[]>();
  for (const cut of cuts) {
    if (!Number.isSafeInteger(cut.page) || cut.page < 1) continue;
    const list = map.get(cut.page);
    if (list) list.push(cut);
    else {
      map.set(cut.page, [cut]);
      order.push(cut.page);
    }
  }
  return order.map((page) => ({ page, cuts: map.get(page)! }));
}

export interface BookShareMetadata {
  readonly id: string;
  readonly name: string;
  readonly kind: Book['kind'];
  readonly pages: number;
  readonly chapters: readonly Chapter[];
  readonly article?: {
    readonly title?: string | undefined;
    readonly parts: readonly { readonly id: string; readonly kind: string; readonly no: string; readonly text: string }[];
  };
}

/**
 * Metadata-only export for sharing: never embeds original PDF bytes, page PNGs, or cropped page images.
 */
export function bookShareMetadata(book: Book, article?: FoundArticle): BookShareMetadata {
  const found = article ?? book.article;
  return {
    id: book.id,
    name: book.name,
    kind: book.kind,
    pages: book.pages,
    chapters: book.chapters.map(({ title, level, from, to }) => ({ title, level, from, to })),
    ...(found && found.parts.length > 0
      ? {
          article: {
            ...(found.title !== undefined ? { title: found.title } : {}),
            parts: found.parts.map(({ id, kind, no, text }) => ({ id, kind, no, text })),
          },
        }
      : {}),
  };
}
