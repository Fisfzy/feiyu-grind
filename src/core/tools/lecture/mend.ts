import { mended } from '../../model/lecture/said';
import { bareOptions, questionFor, tidied } from '../../model/options';
import { struck } from '../../model/text';

const GOOD = /^[A-Za-z][A-Za-z0-9_-]{0,31}$/;
const NAMES = new Set(['id', 'target', 'name', 'node', 'of', 'from', 'to', 'on', 'about', 'by']);
const STYLES = new Set(['circle', 'highlight', 'underline']);
type Fields = Record<string, unknown>;
const isFields = (value: unknown): value is Fields => typeof value === 'object' && value !== null && !Array.isArray(value);
const isStringArray = (value: unknown): value is string[] => Array.isArray(value) && value.every((one) => typeof one === 'string');

export function idFor(text: string): string {
  const plain = text.trim();
  if (plain === '' || GOOD.test(plain)) return plain;
  let hash = 5381;
  for (const ch of plain) hash = (hash * 33 + (ch.codePointAt(0) ?? 0)) >>> 0;
  return ['n', plain.replace(/[^A-Za-z0-9]+/g, '').slice(0, 16), hash.toString(36)].filter((part) => part !== '').join('-');
}

function renamed(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(renamed);
  if (!isFields(value)) return value;
  const out: Fields = Object.fromEntries(Object.entries(value).map(([key, inner]) => {
    const quote = value.type === 'clip' && (key === 'from' || key === 'to');
    return [key, !quote && NAMES.has(key) && typeof inner === 'string' ? idFor(inner) : renamed(inner)];
  }));
  const { name, label } = value;
  return typeof name === 'string' && name.trim() !== out.name && label === undefined ? { ...out, label: name.trim().slice(0, 40) } : out;
}

export function mendQuestion(step: Fields): Fields {
  const { say, do: action } = step;
  if (typeof say !== 'string' || !isFields(action) || action.type !== 'ask') return step;
  const { question, options } = action;
  if (typeof question !== 'string' || !isStringArray(options)) return step;
  return { ...step, do: { ...action, question: questionFor(say, question, options) } };
}

export function mendAction(raw: unknown): unknown {
  if (!isFields(raw)) return raw;
  if (raw.type === 'clip') return typeof raw.id === 'string' ? { ...raw, id: idFor(raw.id) } : raw;
  const next = renamed(raw);
  if (!isFields(next)) return raw;
  const action: Fields = next;
  if (action.type === 'ask' && isStringArray(action.options)) {
    const options = action.options;
    return {
      ...action,
      ...(typeof action.answer === 'string'
        ? tidied({ options, answer: action.answer })
        : { options: bareOptions(options) }),
    };
  }
  if (action.type === 'mark' && (typeof action.style !== 'string' || !STYLES.has(action.style))) return { ...action, style: 'circle' };
  const { type, id, lines } = action;
  const line: unknown = type === 'derive' && Array.isArray(lines) && lines.length === 1 ? lines[0] : undefined;
  if (isFields(line) && typeof line.tex === 'string') {
    const why = typeof line.why === 'string' ? line.why.trim() : '';
    return { type: 'write', id, text: `$$${line.tex.trim().replace(/^\$+|\$+$/g, '')}$$${why === '' ? '' : `\n${why}`}` };
  }
  return action;
}

function whole(value: unknown): unknown {
  if (typeof value === 'string') return struck(value);
  if (Array.isArray(value)) return value.map(whole);
  if (isFields(value)) return Object.fromEntries(Object.entries(value).map(([key, inner]) => [key, whole(inner)]));
  return value;
}

export function tidyTeach(raw: unknown): unknown {
  const input = whole(raw);
  if (!isFields(input)) return input;
  const { steps, card: written, wonder, notes: sheet } = input;
  if (!Array.isArray(steps)) return input;
  const stepItems: readonly unknown[] = steps;
  const card = written;
  const notes = sheet;
  const cleanedCard = isFields(card) ? { ...card, words: card.words, ...(card.see !== undefined ? { see: card.see } : {}) } : card;
  const cleanedNotes = isFields(notes)
    ? Object.fromEntries(Object.entries(notes).map(([key, value]) => [key, value]))
    : notes;
  return {
    ...input,
    ...(card == null ? { card: undefined } : { card: cleanedCard }),
    ...(wonder == null ? { wonder: undefined } : { wonder }),
    ...(notes == null ? { notes: undefined } : { notes: cleanedNotes }),
    steps: stepItems.map((step: unknown): unknown => {
      if (!isFields(step)) return step;
      const { do: action, ...rest } = step;
      const say = rest.say;
      if (typeof say === 'string') rest.say = mended(say);
      return action === undefined || action === null ? rest : mendQuestion({ ...rest, do: mendAction(action) });
    }),
  };
}

export function tidyListen(raw: unknown): unknown {
  if (!isFields(raw)) return raw;
  const inner = (value: unknown): unknown => {
    if (Array.isArray(value)) return value.map(inner);
    return isFields(value)
      ? Object.fromEntries(Object.entries(value).filter(([, one]) => one !== null && one !== '').map(([key, one]) => [key, key === 'show' ? inner(one) : one]))
      : value;
  };
  return Object.fromEntries(Object.entries(raw)
    .filter(([, one]) => one !== null && one !== '')
    .map(([key, one]) => [key, key === 'marks' || key === 'missed' || key === 'hard' ? inner(one) : one]));
}
