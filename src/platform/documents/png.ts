import { crc32, deflateSync, inflateSync } from 'node:zlib';

import type { ImageOpsPort, PixelRect } from '../../core/documents/types';
import type { Gray } from '../../core/model/book/ink';
import type { Picture } from '../../core/model/book/paper';

const CHANNELS: Readonly<Record<number, number>> = { 0: 1, 2: 3, 4: 2, 6: 4 };
const KINDS: Readonly<Record<number, number>> = { 1: 0, 2: 4, 3: 2, 4: 6 };
const MOST_PIXELS = 24_000_000;

interface Pixels {
  readonly w: number;
  readonly h: number;
  readonly step: number;
  readonly data: Uint8Array;
}

export function pixelsOf(png: Uint8Array): Pixels | undefined {
  const file = Buffer.from(png.buffer, png.byteOffset, png.byteLength);
  if (file.length < 33 || file.toString('latin1', 1, 4) !== 'PNG' || file.toString('latin1', 12, 16) !== 'IHDR') return undefined;
  const w = file.readUInt32BE(16);
  const h = file.readUInt32BE(20);
  const depth = file[24]!;
  const kind = file[25]!;
  const laced = file[28]!;
  const step = CHANNELS[kind];
  if (depth !== 8 || laced !== 0 || step === undefined || w < 1 || h < 1 || w * h > MOST_PIXELS) return undefined;
  const packed: Buffer[] = [];
  for (let at = 8; at + 12 <= file.length;) {
    const size = file.readUInt32BE(at);
    if (at + 12 + size > file.length) return undefined;
    if (file.toString('latin1', at + 4, at + 8) === 'IDAT') packed.push(file.subarray(at + 8, at + 8 + size));
    at += size + 12;
  }
  const wide = w * step;
  let raw: Buffer;
  try {
    raw = inflateSync(Buffer.concat(packed), { maxOutputLength: (wide + 1) * h });
  } catch {
    return undefined;
  }
  if (raw.length !== (wide + 1) * h) return undefined;
  const data = new Uint8Array(wide * h);
  for (let y = 0; y < h; y += 1) {
    const from = y * (wide + 1) + 1;
    const to = y * wide;
    const way = raw[y * (wide + 1)]!;
    for (let i = 0; i < wide; i += 1) {
      const left = i >= step ? data[to + i - step]! : 0;
      const up = y > 0 ? data[to + i - wide]! : 0;
      let guess = 0;
      if (way === 1) guess = left;
      else if (way === 2) guess = up;
      else if (way === 3) guess = (left + up) >> 1;
      else if (way === 4) {
        const corner = i >= step && y > 0 ? data[to + i - wide - step]! : 0;
        const [a, b, c] = [Math.abs(up - corner), Math.abs(left - corner), Math.abs(left + up - 2 * corner)];
        guess = a <= b && a <= c ? left : b <= c ? up : corner;
      }
      data[to + i] = (raw[from + i]! + guess) & 0xff;
    }
  }
  return { w, h, step, data };
}

export function grayOf(png: Uint8Array): Gray | undefined {
  const own = pixelsOf(png);
  if (!own) return undefined;
  const { w, h, step, data } = own;
  const light = new Uint8Array(w * h);
  for (let at = 0, i = 0; at < light.length; at += 1, i += step) {
    const tone = step >= 3 ? (data[i]! * 77 + data[i + 1]! * 150 + data[i + 2]! * 29) >> 8 : data[i]!;
    const solid = step === 4 ? data[i + 3]! : step === 2 ? data[i + 1]! : 255;
    light[at] = solid === 255 ? tone : Math.round(255 - ((255 - tone) * solid) / 255);
  }
  return { w, h, light };
}

const chunk = (name: string, body: Uint8Array): Uint8Array => {
  const out = Buffer.alloc(body.length + 12);
  out.writeUInt32BE(body.length, 0);
  out.write(name, 4, 'latin1');
  out.set(body, 8);
  out.writeUInt32BE(crc32(out.subarray(4, body.length + 8)), body.length + 8);
  return out;
};

export function pngFile(w: number, h: number, step: number, data: Uint8Array): Uint8Array {
  const wide = w * step;
  const raw = Buffer.alloc((wide + 1) * h);
  for (let y = 0; y < h; y += 1) {
    const row = y * (wide + 1);
    const from = y * wide;
    raw[row] = 1;
    for (let i = 0; i < wide; i += 1) raw[row + 1 + i] = (data[from + i]! - (i >= step ? data[from + i - step]! : 0)) & 0xff;
  }
  const head = Buffer.alloc(13);
  head.writeUInt32BE(w, 0);
  head.writeUInt32BE(h, 4);
  head.set([8, KINDS[step]!, 0, 0, 0], 8);
  const idat = deflateSync(raw, { level: 5 });
  return new Uint8Array(Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), chunk('IHDR', head), chunk('IDAT', idat), chunk('IEND', new Uint8Array())]));
}

export function turnedPng(png: Uint8Array, turn: 90 | 180 | 270): Uint8Array | undefined {
  const own = pixelsOf(png);
  if (!own) return undefined;
  const { w, h, step, data } = own;
  const wide = turn === 180 ? w : h;
  const high = turn === 180 ? h : w;
  const out = new Uint8Array(wide * high * step);
  for (let y = 0; y < high; y += 1) {
    for (let x = 0; x < wide; x += 1) {
      const [fromX, fromY] =
        turn === 90 ? [y, h - 1 - x] : turn === 180 ? [w - 1 - x, h - 1 - y] : [w - 1 - y, x];
      const from = (fromY * w + fromX) * step;
      const to = (y * wide + x) * step;
      for (let i = 0; i < step; i += 1) out[to + i] = data[from + i]!;
    }
  }
  return pngFile(wide, high, step, out);
}

export function cropPng(png: Uint8Array, rect: PixelRect): Uint8Array | undefined {
  const own = pixelsOf(png);
  if (!own) return undefined;
  const x0 = Math.max(0, Math.min(own.w, Math.floor(rect.x)));
  const y0 = Math.max(0, Math.min(own.h, Math.floor(rect.y)));
  const x1 = Math.max(x0, Math.min(own.w, Math.ceil(rect.x + rect.width)));
  const y1 = Math.max(y0, Math.min(own.h, Math.ceil(rect.y + rect.height)));
  if (x1 <= x0 || y1 <= y0) return undefined;
  const cw = x1 - x0;
  const ch = y1 - y0;
  const out = new Uint8Array(cw * ch * own.step);
  for (let row = 0; row < ch; row += 1) {
    const from = ((y0 + row) * own.w + x0) * own.step;
    out.set(own.data.subarray(from, from + cw * own.step), row * cw * own.step);
  }
  return pngFile(cw, ch, own.step, out);
}

export function decodePngPicture(png: Uint8Array): Picture | undefined {
  const own = pixelsOf(png);
  if (!own) return undefined;
  const { w, h, step, data } = own;
  const out = new Uint8ClampedArray(w * h * 4);
  for (let i = 0, to = 0; i < data.length; i += step, to += 4) {
    if (step === 1 || step === 2) {
      const v = data[i]!;
      out[to] = v;
      out[to + 1] = v;
      out[to + 2] = v;
      out[to + 3] = step === 2 ? data[i + 1]! : 255;
    } else {
      out[to] = data[i]!;
      out[to + 1] = data[i + 1]!;
      out[to + 2] = data[i + 2]!;
      out[to + 3] = step === 4 ? data[i + 3]! : 255;
    }
  }
  return { w, h, data: out };
}

export function encodeRgbaPicture(picture: Picture): Uint8Array {
  return pngFile(picture.w, picture.h, 4, new Uint8Array(picture.data.buffer, picture.data.byteOffset, picture.data.byteLength));
}

export const nodeImageOps: ImageOpsPort = {
  grayOf,
  turnedPng,
  cropPng,
  encodeRgba: encodeRgbaPicture,
};

export const pngPhotoCodec = {
  decode: async (bytes: Uint8Array): Promise<Picture | undefined> => decodePngPicture(bytes),
};
