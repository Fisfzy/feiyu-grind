import type { Step } from '../../model/lecture/types';
import { keepsOrder } from '../../model/options';

export function mixAsk(
  steps: readonly Step[],
  random: () => number = Math.random,
): Step[] {
  const last = steps.at(-1);
  const ask = last?.do;
  if (!last || ask?.type !== 'ask' || !ask.options) return [...steps];
  const { options: given, replies } = ask;
  if (keepsOrder({ question: `${last.say}\n${ask.question}`, options: given, why: (replies ?? []).join('\n') })) return [...steps];
  const options = shuffle(given, random);
  return [
    ...steps.slice(0, -1),
    {
      ...last,
      do: {
        ...ask,
        options,
        ...(replies ? { replies: [...options.map((option) => replies[given.indexOf(option)] ?? ''), ...replies.slice(given.length)] } : {}),
      },
    },
  ];
}

function shuffle(values: readonly string[], random: () => number): string[] {
  const out = [...values];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.min(i, Math.max(0, Math.floor(random() * (i + 1))));
    const a = out[i]!;
    out[i] = out[j]!;
    out[j] = a;
  }
  return out;
}
