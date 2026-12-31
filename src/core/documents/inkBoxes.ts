import type { InkBox } from '../model/book/split';
import { headerBottoms } from '../model/book/split';
import type { BookPage } from '../model/book/types';
import type { ImageOpsPort } from './types';

const GRID = 200;
const DARK_THRESHOLD = 220;
const CELL_FILL = 0.02;
const FRAME_ROW_SHARE = 0.72;
const FRAME_COL_SHARE = 0.65;

/** Extracts normalized ink blocks from a rendered PNG to anchor figure/table/formula cuts. */
export function inkBoxesOfPng(png: Uint8Array, imageOps: ImageOpsPort, skipYTop = 0): InkBox[] {
  const gray = imageOps.grayOf(png);
  if (!gray) return [];
  const { w, h, light } = gray;
  const grid = new Uint8Array(GRID * GRID);
  for (let gy = 0; gy < GRID; gy += 1) {
    const y0 = Math.floor((gy * h) / GRID);
    const y1 = Math.max(y0 + 1, Math.floor(((gy + 1) * h) / GRID));
    const sy = Math.max(1, Math.floor((y1 - y0) / 3));
    for (let gx = 0; gx < GRID; gx += 1) {
      const x0 = Math.floor((gx * w) / GRID);
      const x1 = Math.max(x0 + 1, Math.floor(((gx + 1) * w) / GRID));
      const sx = Math.max(1, Math.floor((x1 - x0) / 3));
      let dark = 0;
      let total = 0;
      for (let y = y0; y < y1; y += sy) {
        const row = y * w;
        for (let x = x0; x < x1; x += sx) {
          total += 1;
          if (light[row + x]! < DARK_THRESHOLD) dark += 1;
        }
      }
      if (total > 0 && dark / total > CELL_FILL) grid[gy * GRID + gx] = 1;
    }
  }
  for (let r = 0; r < GRID; r += 1) {
    let sum = 0;
    for (let c = 0; c < GRID; c += 1) sum += grid[r * GRID + c]!;
    if (sum > GRID * FRAME_ROW_SHARE) grid.fill(0, r * GRID, (r + 1) * GRID);
  }
  for (let c = 0; c < GRID; c += 1) {
    let sum = 0;
    for (let r = 0; r < GRID; r += 1) sum += grid[r * GRID + c]!;
    if (sum > GRID * FRAME_COL_SHARE) {
      for (let r = 0; r < GRID; r += 1) grid[r * GRID + c] = 0;
    }
  }
  if (skipYTop > 0) {
    const cut = Math.min(GRID, Math.ceil(skipYTop * GRID));
    grid.fill(0, 0, cut * GRID);
  }
  const dil = new Uint8Array(GRID * GRID);
  for (let r = 0; r < GRID; r += 1) {
    for (let c = 0; c < GRID; c += 1) {
      if (!grid[r * GRID + c]) continue;
      for (let nr = Math.max(0, r - 1); nr <= Math.min(GRID - 1, r + 1); nr += 1) {
        for (let nc = Math.max(0, c - 1); nc <= Math.min(GRID - 1, c + 1); nc += 1) dil[nr * GRID + nc] = 1;
      }
    }
  }
  const seen = new Uint8Array(GRID * GRID);
  const boxes: InkBox[] = [];
  const round = (v: number): number => Math.round(v * 1e4) / 1e4;
  for (let r = 0; r < GRID; r += 1) {
    for (let c = 0; c < GRID; c += 1) {
      const start = r * GRID + c;
      if (!dil[start] || seen[start]) continue;
      const stack = [start];
      seen[start] = 1;
      let r0 = r;
      let r1 = r;
      let c0 = c;
      let c1 = c;
      let area = 0;
      while (stack.length > 0) {
        const cur = stack.pop()!;
        const cr = Math.floor(cur / GRID);
        const cc = cur % GRID;
        area += grid[cur]!;
        if (cr < r0) r0 = cr;
        if (cr > r1) r1 = cr;
        if (cc < c0) c0 = cc;
        if (cc > c1) c1 = cc;
        if (cr > 0 && dil[cur - GRID] && !seen[cur - GRID]) {
          seen[cur - GRID] = 1;
          stack.push(cur - GRID);
        }
        if (cr + 1 < GRID && dil[cur + GRID] && !seen[cur + GRID]) {
          seen[cur + GRID] = 1;
          stack.push(cur + GRID);
        }
        if (cc > 0 && dil[cur - 1] && !seen[cur - 1]) {
          seen[cur - 1] = 1;
          stack.push(cur - 1);
        }
        if (cc + 1 < GRID && dil[cur + 1] && !seen[cur + 1]) {
          seen[cur + 1] = 1;
          stack.push(cur + 1);
        }
      }
      if (area >= 2) boxes.push([round(c0 / GRID), round(r0 / GRID), round((c1 + 1) / GRID), round((r1 + 1) / GRID)]);
    }
  }
  return boxes;
}

/** Collects ink boxes from already cached page PNGs (never forces drawing every page of a book). */
export async function inkPagesFromCache(
  pages: readonly BookPage[],
  readPng: (page: number) => Promise<Uint8Array | null>,
  imageOps: ImageOpsPort,
): Promise<readonly (readonly InkBox[])[] | undefined> {
  const tops = headerBottoms(pages);
  const out: InkBox[][] = [];
  for (let i = 0; i < pages.length; i += 1) {
    const png = await readPng(i + 1);
    out.push(png ? inkBoxesOfPng(png, imageOps, tops[i] ?? 0) : []);
  }
  const same = (a: InkBox, b: InkBox): boolean => a.every((value, k) => Math.abs(value - b[k]!) < 0.012);
  const own = out.map((boxes, i) => boxes.filter((box) => box[3] > 0.14 || !out.some((other, j) => j !== i && other.some((one) => same(one, box)))));
  return own.some((boxes) => boxes.length > 0) ? own : undefined;
}
