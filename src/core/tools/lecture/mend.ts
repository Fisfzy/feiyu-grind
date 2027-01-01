import { mendAction, mendPour, mendQuestion } from '../../lecture/mend';
import { cardWords } from '../../lecture/opening';
import { unwrap } from '../../lecture/tool-spec';
import { mended } from '../../model/lecture/said';
import { struck } from '../../model/text';
export * from '../../lecture/mend';

type Fields = Record<string, unknown>;
const isFields = (value: unknown): value is Fields => typeof value === 'object' && value !== null && !Array.isArray(value);

const whole = (value: unknown): unknown =>
  typeof value === 'string'
    ? struck(value)
    : Array.isArray(value)
      ? value.map(whole)
      : typeof value === 'object' && value !== null
        ? Object.fromEntries(Object.entries(value).map(([key, one]) => [key, whole(one)]))
        : value;

export function tidyTeach(sent: unknown): unknown {
  const raw = whole(sent);
  if (typeof raw !== 'object' || raw === null) return raw;
  const steps = unwrap((raw as { steps?: unknown }).steps);
  if (!Array.isArray(steps)) return raw;
  const { card: written, wonder, notes: sheet } = raw as { card?: unknown; wonder?: unknown; notes?: unknown };
  // Some tools emit null placeholders for unused fields. Only omit empty
  // preparation metadata. Actions, answers, quantities and references stay strict.
  const header = (value: unknown) => {
    const obj = unwrap(value);
    return obj && typeof obj === 'object' && !Array.isArray(obj)
      ? Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== null))
      : obj;
  };
  const [card, notes] = [header(written), header(sheet)];
  return {
    ...raw,
    ...(card == null
      ? { card: undefined }
      : {
          card:
            typeof card === 'object' && 'words' in card
              ? { ...card, words: cardWords(unwrap(card.words)), ...('see' in card ? { see: unwrap(card.see) ?? undefined } : {}) }
              : card,
        }),
    ...(wonder == null ? { wonder: undefined } : { wonder: unwrap(wonder) }),
    ...(notes == null
      ? { notes: undefined }
      : {
          notes:
            typeof notes === 'object' ? Object.fromEntries(Object.entries(notes).map(([key, value]) => [key, unwrap(value)])) : notes,
        }),
    steps: mendPour(
      steps.map((step) => {
        const plain = unwrap(step);
        if (typeof plain !== 'object' || plain === null) return plain;
        const { do: action, ...rest } = plain as Record<string, unknown>;
        if (typeof rest['say'] === 'string') rest['say'] = mended(rest['say']);
        return action === undefined || action === null ? rest : mendQuestion({ ...rest, do: mendAction(unwrap(action)) });
      }),
    ),
  };
}

export function tidyListen(raw: unknown): unknown {
  if (!isFields(raw)) return raw;
  const inner = (value: unknown): unknown => {
    if (Array.isArray(value)) return value.map(inner);
    return isFields(value)
      ? Object.fromEntries(
          Object.entries(value)
            .filter(([, one]) => one !== null && one !== '')
            .map(([key, one]) => [key, key === 'show' ? inner(one) : one]),
        )
      : value;
  };
  return Object.fromEntries(
    Object.entries(raw)
      .filter(([, one]) => one !== null && one !== '')
      .map(([key, one]) => [key, key === 'marks' || key === 'missed' || key === 'hard' ? inner(one) : one]),
  );
}
