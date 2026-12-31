import { describe, expect, it, vi } from 'vitest';

import type { Jot } from '@/core/model/lecture/jots';
import { eraseJotsAt, JotHistory, jotHits, moveJot } from '@/views/board/jots';
import { defaultDisplacementMap } from '@/whiteboard/glass';
import { defaultGuessFor, guessIsValid } from '@/whiteboard/guess';

const baseJots: Jot[] = [
  { kind: 'pen', id: 'pen1', at: 's1:0', color: 'ink', unit: 800, dots: [10, 10, 100, 10] },
  { kind: 'text', id: 'text1', at: 's1:0', color: 'red', unit: 20, x: 200, y: 50, text: '标记文字' },
];

describe('jot hit testing, moving and undo history', () => {
  it('hits and erases strokes and text, then moves and undoes changes cleanly', () => {
    expect(jotHits(baseJots[0]!, 50, 12, 5)).toBe(true);
    expect(jotHits(baseJots[0]!, 50, 80, 5)).toBe(false);
    expect(jotHits(baseJots[1]!, 215, 55, 5)).toBe(true);

    const erased = eraseJotsAt(baseJots, 50, 10, 5);
    expect(erased.drop).toEqual(['pen1']);
    expect(erased.jots).toHaveLength(1);

    const moved = moveJot(baseJots[1]!, 15, -5);
    expect(moved).toMatchObject({ x: 215, y: 45 });

    const history = new JotHistory();
    const added: Jot = { kind: 'text', id: 'new', at: 's1:0', color: 'blue', unit: 20, x: 1, y: 2, text: '临时' };
    history.record(baseJots, { put: [added], drop: ['pen1'] });
    expect(history.size).toBe(1);
    const undone = history.undo(baseJots);
    expect(undone?.jots.map((j) => j.id).sort()).toEqual(['pen1', 'text1']);
    expect(undone?.change.drop).toEqual(['new']);
  });

  it('provides valid default guesses for supported model kinds and rejects invalid ones', () => {
    const plot = { type: 'plot', id: 'p', fn: 'x', xMin: 0, xMax: 1, guess: '猜一猜' } as const;
    const values = defaultGuessFor(plot);
    expect(values).toHaveLength(41);
    expect(guessIsValid(plot, values)).toBe(true);
    expect(guessIsValid(plot, [1, 2])).toBe(false);
    expect(guessIsValid({ type: 'write', id: 'w', text: 'hi' }, [])).toBe(false);
  });
});

describe('defaultDisplacementMap with canvas context', () => {
  it('computes displacement pixel map from rounded-rectangle edge vectors', () => {
    const put = vi.fn();
    const fakeContext = {
      createImageData: (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }),
      putImageData: put,
    };
    const spy = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(fakeContext as unknown as CanvasRenderingContext2D);
    vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue('data:image/png;base64,AAAA');
    try {
      const url = defaultDisplacementMap(80, 80, 20);
      expect(url).toBe('data:image/png;base64,AAAA');
      expect(put).toHaveBeenCalledTimes(1);
    } finally {
      spy.mockRestore();
    }
  });
});
