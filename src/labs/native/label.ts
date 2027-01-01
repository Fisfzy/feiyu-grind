import { piecesOf, SMALL } from '@/core/model/lecture/labels';

import { createElement } from '../runtime';

const offset = { [-1]: 0.22, 0: 0, 1: -0.38 } as const;

/** Each tspan moves relative to the preceding baseline, in its own font units. */
export function labelSpans(text: string) {
  const pieces = piecesOf(text);
  if (pieces.every(({ shift }) => shift === 0)) return undefined;
  let at = 0;
  return pieces.map((piece) => {
    const move = offset[piece.shift] - at;
    at = offset[piece.shift];
    const small = piece.shift !== 0;
    return {
      text: piece.text,
      fontSize: small ? `${SMALL * 100}%` : undefined,
      dy: move === 0 ? undefined : `${Number((move / (small ? SMALL : 1)).toFixed(3))}em`,
    };
  });
}

export function Label({ text }: { text: string }): unknown {
  return labelSpans(text)?.map(({ text: value, ...props }, key) =>
    createElement('tspan', { key, ...props }, value)) ?? text;
}
