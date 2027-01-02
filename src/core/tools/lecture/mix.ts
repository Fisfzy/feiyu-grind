import { salvageFixes } from '../../model/lecture/ask';
import type { AskAction, Step } from '../../model/lecture/types';
import { keepsOrder } from '../../model/options';

export function mixAsk(
  steps: readonly Step[],
  random: () => number = Math.random,
): Step[] {
  const last = steps.at(-1);
  const ask = last?.do;
  if (!last || ask?.type !== 'ask' || !ask.options) return [...steps];
  const remix = <T extends { options: string[]; replies?: string[] | undefined }>(item: T, question: string): T => {
    const given = item.options;
    if (keepsOrder({ question, options: given, why: (item.replies ?? []).join('\n') })) return item;
    const options = shuffle(given, random);
    return {
      ...item,
      options,
      ...(item.replies ? { replies: [...options.map((option) => item.replies![given.indexOf(option)] ?? ''), ...item.replies.slice(given.length)] } : {}),
    };
  };
  const own = remix(ask as AskAction & { options: string[] }, `${last.say}\n${ask.question}`) as AskAction;
  const fixes = salvageFixes(ask, ask.fixes)?.map((fix) => ({ ...fix, follow: remix(fix.follow, fix.follow.question) }));
  const next: AskAction = { ...own, ...(fixes ? { fixes } : {}) };
  if (own === ask && !ask.fixes) return [...steps];
  return [...steps.slice(0, -1), { ...last, do: next }];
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
