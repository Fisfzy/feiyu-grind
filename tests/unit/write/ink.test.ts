import { inflateSync } from 'node:zlib';

import { describe, expect, it, vi } from 'vitest';

import { convertHeicFile, recognizeHandwritingPng } from '@/core/documents/handwriting';
import { MAX_SINGLE_PHOTO_BYTES } from '@/core/documents/types';
import { fromBoard } from '@/views/write/from-board';
import { fresh, InkHistory, inkPath, pictureOf, rubbed, strokeOf } from '@/views/write/ink';
import { placed } from '@/views/write/steps';

const stroke = strokeOf([{ x: 0, y: 10 }, { x: 100, y: 10 }]);
const spot = strokeOf([{ x: 50, y: 50 }]);

describe('handwriting geometry', () => {
  it('smooths curved paths, keeps taps and hits the middle of a long segment', () => {
    expect(inkPath(spot.dots)).toContain('h0.01');
    expect(inkPath([...stroke.dots, ...spot.dots])).toContain('Q100 10 75 30');
    expect(rubbed([stroke, spot], { x: 50, y: 14 })).toEqual([stroke]);
    expect(rubbed([stroke, spot], { x: 50, y: 50 })).toEqual([spot]);
    expect(rubbed([stroke], { x: 115, y: 10 })).toEqual([]);
  });

  it('preserves recognition through undo and redo, and branches after undo', () => {
    const history = new InkHistory();
    history.change([stroke]);
    history.change([stroke, spot]);
    history.markRead([stroke]);
    expect(fresh(history.strokes)).toEqual([spot]);
    history.undo();
    expect(fresh(history.strokes)).toEqual([]);
    history.redo();
    expect(fresh(history.strokes)).toEqual([spot]);
    history.clear();
    expect(history.strokes).toEqual([]);
    history.undo();
    history.change([spot]);
    expect(history.canRedo).toBe(false);
    expect(history.strokes).toEqual([spot]);
  });

  it('exports actual ink on white in a cropped grayscale PNG without a canvas', async () => {
    const png = await pictureOf([{ ...spot, read: true }, stroke]);
    const view = new DataView(png.buffer, png.byteOffset);
    expect([...png.slice(0, 8)]).toEqual([137, 80, 78, 71, 13, 10, 26, 10]);
    expect([view.getUint32(16), view.getUint32(20)]).toEqual([296, 96]);
    const pixels = inflateSync(png.slice(41, 41 + view.getUint32(33)));
    expect(pixels[1]).toBe(255);
    expect(pixels[48 * 297 + 149]).toBe(17);
    await expect(pictureOf([])).rejects.toThrow();
  });

  it('fits board notes into the desk without mutating or confusing the problem and typed steps', () => {
    const points = [{ x: -200, y: -5 }, { x: 200, y: 20 }];
    const written = fromBoard({ strokes: [{ points }, [], { dots: [{ x: NaN, y: 0 }] }], text: '  x = 2 ', problem: ' Solve for x ' }, 248);
    expect(written.strokes).toHaveLength(1);
    expect(written.strokes[0]?.dots).toEqual([{ x: 24, y: 24 }, { x: 224, y: 36.5 }]);
    expect(points[0]?.x).toBe(-200);
    expect(written).toMatchObject({ text: 'x = 2', problem: 'Solve for x' });
    expect(fromBoard({ problem: 'Read the graph' })).toEqual({ strokes: [], problem: 'Read the graph' });
  });

  it('fills blank steps or inserts after the current one without deleting later steps', () => {
    expect(placed(['A', '', 'C'], 1, ['B'])).toEqual({ lines: ['A', 'B', 'C'], at: 1 });
    expect(placed(['A', 'D'], 0, ['B', 'C'])).toEqual({ lines: ['A', 'B', 'C', 'D'], at: 2 });
  });
});

describe('desktop recognition adapters', () => {
  const png = new Uint8Array([137, 80, 78, 71]);

  it('passes the original signal and normalizes model text and line results', async () => {
    const signal = new AbortController().signal;
    const ocrPage = vi.fn(async () => 'turn: 0\r\n   x² = 4 \r\n\r\n x = ±2');
    expect(await recognizeHandwritingPng(png, { ocrPage, signal })).toEqual(['x² = 4', 'x = ±2']);
    expect(ocrPage).toHaveBeenCalledWith(png, signal);
    expect(await recognizeHandwritingPng(png, { ocrPage: async () => ({ lines: ['x \r\n y', ''] }) })).toEqual(['x', 'y']);
    expect(await recognizeHandwritingPng(png, { ocrPage: async () => [' a ', ' b '] })).toEqual(['a', 'b']);
  });

  it('checks abort before and after reading, including a provider that ignores cancellation', async () => {
    const controller = new AbortController();
    const ocrPage = vi.fn(async () => { controller.abort(); return ['stale']; });
    const options = { signal: controller.signal, ocrPage };
    await expect(recognizeHandwritingPng(png, options)).rejects.toMatchObject({ name: 'AbortError' });
    await expect(recognizeHandwritingPng(png, options)).rejects.toMatchObject({ name: 'AbortError' });
    expect(ocrPage).toHaveBeenCalledOnce();
  });

  it('adapts a desktop converter and rejects oversized, mismatched and unavailable conversions', async () => {
    const bytes = Uint8Array.from('....ftypheic', char => char.charCodeAt(0));
    const heic = { size: bytes.length, arrayBuffer: async () => bytes.buffer } as File;
    const convert = vi.fn(async () => png);
    expect(await convertHeicFile(heic, convert)).toEqual(png);
    await expect(convertHeicFile(heic)).rejects.toThrow(/HEIC/);
    await expect(convertHeicFile({ size: MAX_SINGLE_PHOTO_BYTES + 1 } as File, convert)).rejects.toThrow();
    await expect(convertHeicFile({ ...heic, arrayBuffer: async () => png.buffer }, convert)).rejects.toThrow();
    await expect(convertHeicFile(heic, async () => bytes)).rejects.toThrow();
    expect(convert).toHaveBeenCalledExactlyOnceWith(bytes, undefined);
  });
});
