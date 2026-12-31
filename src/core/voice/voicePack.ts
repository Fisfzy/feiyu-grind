import { inflateRawSync } from 'node:zlib';

import { detectAudioFormat } from './audio';
import { PackError } from './errors';

export const MAX_ARCHIVE_BYTES = 512 * 1024 * 1024;
const MOST_UNPACKED = 1024 * 1024 * 1024;
const MOST_FILES = 2_000;
const MOST_PICKLE = 16 * 1024 * 1024;
const MOST_ENTRY = 512 * 1024 * 1024;

export interface PackEntry {
  readonly name: string;
  readonly packed: number;
  readonly size: number;
  readonly deflated: boolean;
  readonly at: number;
}

function findEocd(zip: Uint8Array): number {
  const start = Math.max(0, zip.length - 65_557);
  for (let at = zip.length - 22; at >= start; at -= 1) {
    if (
      zip[at] === 0x50 && zip[at + 1] === 0x4b && zip[at + 2] === 0x05 && zip[at + 3] === 0x06
    ) return at;
  }
  throw new PackError('broken-pack', 'not a zip archive');
}

function decodeName(raw: Uint8Array, utf8: boolean): string {
  if (utf8 || raw.every((byte) => byte < 0x80)) return new TextDecoder('utf-8', { fatal: false }).decode(raw);
  try {
    return new TextDecoder('gbk').decode(raw);
  } catch {
    return new TextDecoder('utf-8').decode(raw);
  }
}

export function entriesOfBuffer(zip: Uint8Array): { readonly entries: PackEntry[]; readonly baseOffset: number } {
  if (zip.byteLength < 22 || zip.byteLength > MAX_ARCHIVE_BYTES) throw new PackError('broken-pack', 'archive size out of bounds');
  const eocd = findEocd(zip);
  if (eocd + 22 > zip.length) throw new PackError('broken-pack', 'truncated directory end');
  const view = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
  const count = view.getUint16(eocd + 10, true);
  const dirSize = view.getUint32(eocd + 12, true);
  const dirFrom = view.getUint32(eocd + 16, true);
  if (count === 0xffff || dirSize === 0xffffffff || dirFrom === 0xffffffff) throw new PackError('broken-pack', 'zip64 unsupported');
  if (count > MOST_FILES || dirSize > 8 * 1024 * 1024 || eocd < dirFrom) throw new PackError('broken-pack', 'unexpected zip directory');
  const baseOffset = eocd - (dirFrom + dirSize);
  const listStart = baseOffset + dirFrom;
  if (listStart < 0 || listStart + dirSize > zip.length) throw new PackError('broken-pack', 'directory outside archive');
  const all: PackEntry[] = [];
  let at = listStart;
  for (let i = 0; i < count; i += 1) {
    if (at + 46 > listStart + dirSize || view.getUint32(at, true) !== 0x02014b50) throw new PackError('broken-pack', 'damaged zip directory');
    const flags = view.getUint16(at + 8, true);
    const method = view.getUint16(at + 10, true);
    const nameLen = view.getUint16(at + 28, true);
    const extraLen = view.getUint16(at + 30, true);
    const commentLen = view.getUint16(at + 32, true);
    if (flags & 1 || (method !== 0 && method !== 8)) throw new PackError('broken-pack', 'encrypted or unsupported entry');
    if (at + 46 + nameLen > zip.length) throw new PackError('broken-pack', 'truncated entry header');
    const raw = zip.subarray(at + 46, at + 46 + nameLen);
    const name = decodeName(raw, Boolean(flags & 0x800));
    all.push({
      name,
      packed: view.getUint32(at + 20, true),
      size: view.getUint32(at + 24, true),
      deflated: method === 8,
      at: view.getUint32(at + 42, true) + baseOffset,
    });
    at += 46 + nameLen + extraLen + commentLen;
  }
  return { entries: all, baseOffset };
}

function dataStartOf(zip: Uint8Array, entry: PackEntry): number {
  const at = entry.at;
  if (at < 0 || at + 30 > zip.length) throw new PackError('broken-pack', 'local header outside archive');
  const view = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
  if (view.getUint32(at, true) !== 0x04034b50) throw new PackError('broken-pack', 'bad local header signature');
  const start = at + 30 + view.getUint16(at + 26, true) + view.getUint16(at + 28, true);
  if (start + entry.packed > zip.length) throw new PackError('broken-pack', 'entry data outside archive');
  return start;
}

function extractEntry(zip: Uint8Array, entry: PackEntry, maxBytes = MOST_ENTRY): Uint8Array {
  if (entry.size > maxBytes || entry.packed > maxBytes) throw new PackError('pack-too-big', `${entry.name} too large`);
  const start = dataStartOf(zip, entry);
  const raw = zip.subarray(start, start + entry.packed);
  try {
    if (!entry.deflated) {
      if (raw.byteLength !== entry.size) throw new PackError('broken-pack', 'size mismatch');
      return raw;
    }
    const out = inflateRawSync(raw, { maxOutputLength: Math.max(1, entry.size + 1) });
    if (out.byteLength !== entry.size) throw new PackError('broken-pack', 'inflated size mismatch');
    return out;
  } catch (error) {
    if (error instanceof PackError) throw error;
    throw new PackError('broken-pack', 'cannot inflate entry');
  }
}

const KNOWN_GLOBALS = new Set([
  'collections OrderedDict',
  'torch._utils _rebuild_tensor',
  'torch._utils _rebuild_tensor_v2',
  'torch._utils _rebuild_parameter',
  'utils HParams',
  ...['Float', 'Half', 'BFloat16', 'Double', 'Long', 'Int', 'Short', 'Char', 'Byte', 'Bool', 'ComplexFloat', 'ComplexDouble'].map(
    (kind) => `torch ${kind}Storage`,
  ),
]);

/** Fixed operand byte counts for pickle opcodes allowed in pure weight archives. */
const FIXED_OPS: Readonly<Record<number, number>> = {
  0x80: 1, 0x71: 1, 0x72: 4, 0x68: 1, 0x6a: 4, 0x4a: 4, 0x4b: 1, 0x4d: 2, 0x47: 8, 0x67: 4, 0x70: 4,
  0x28: 0, 0x88: 0, 0x89: 0, 0x4e: 0, 0x7d: 0, 0x5d: 0, 0x29: 0, 0x74: 0, 0x85: 0, 0x86: 0, 0x87: 0,
  0x73: 0, 0x75: 0, 0x61: 0, 0x65: 0, 0x52: 0, 0x81: 0, 0x62: 0, 0x51: 0, 0x30: 0, 0x31: 0, 0x32: 0,
  0x64: 0, 0x6c: 0, 0x94: 0, 0x95: 8,
};

/**
 * Statically walks pickle opcodes without executing anything and collects referenced globals.
 * STACK_GLOBAL is resolved only from literal strings already on the operand stack.
 */
export function globalsOf(pickle: Uint8Array): string[] {
  const used = new Set<string>();
  const view = new DataView(pickle.buffer, pickle.byteOffset, pickle.byteLength);
  const strings: string[] = [];
  const line = (at: number): [string, number] => {
    const end = pickle.indexOf(0x0a, at);
    if (end < 0) throw new PackError('unsafe-weights', 'unfinished name');
    return [new TextDecoder().decode(pickle.subarray(at, end)), end + 1];
  };
  for (let at = 0; at < pickle.length; ) {
    const op = pickle[at]!;
    at += 1;
    if (op === 0x2e) return [...used];
    if (op === 0x63) {
      const [module, next] = line(at);
      const [name, after] = line(next);
      strings.push(`${module} ${name}`);
      used.add(`${module} ${name}`);
      at = after;
    } else if (op === 0x93) {
      const name = strings.pop();
      const module = strings.pop();
      if (!module || !name || module.includes('\n') || name.includes('\n')) throw new PackError('unsafe-weights', 'unverified STACK_GLOBAL');
      used.add(`${module} ${name}`);
      strings.push(`${module} ${name}`);
    } else if (op === 0x58) {
      if (at + 4 > pickle.length) throw new PackError('unsafe-weights', 'truncated unicode');
      const len = view.getUint32(at, true);
      strings.push(new TextDecoder().decode(pickle.subarray(at + 4, at + 4 + len)));
      at += 4 + len;
    } else if (op === 0x55 || op === 0x8a || op === 0x8c) {
      const len = pickle[at]!;
      strings.push(new TextDecoder().decode(pickle.subarray(at + 1, at + 1 + len)));
      at += 1 + len;
    } else if (FIXED_OPS[op] !== undefined) {
      at += FIXED_OPS[op];
      if (strings.length > 256) strings.length = 0;
    } else {
      throw new PackError('unsafe-weights', `unknown instruction 0x${op.toString(16)}`);
    }
  }
  throw new PackError('unsafe-weights', 'no end marker');
}

const HEADS: Readonly<Record<string, string>> = { '03': 'v3', '04': 'v4', '05': 'v2Pro', '06': 'v2ProPlus', '07': 'v5dev', '08': 'v5turbo' };

export function checkWeightsBytes(bytes: Uint8Array): { readonly version?: string | undefined; readonly globals: readonly string[] } {
  if (bytes.byteLength < 22) throw new PackError('unsafe-weights', 'weight file too small');
  const mark = String.fromCharCode(bytes[0]!, bytes[1]!);
  if (mark !== 'PK' && !HEADS[mark]) throw new PackError('unsafe-weights', 'not a PyTorch weight file');
  let parsed: ReturnType<typeof entriesOfBuffer>;
  try {
    parsed = entriesOfBuffer(bytes);
  } catch (error) {
    throw new PackError('unsafe-weights', error instanceof Error ? error.message : 'unreadable weight archive');
  }
  const { entries } = parsed;
  const top = entries[0]?.name.split('/')[0] ?? '';
  if (!top) throw new PackError('unsafe-weights', 'empty weight archive');
  const allowedTail = /^(data\.pkl|byteorder|version|\.format_version|\.storage_alignment|data\/\d+|\.data\/serialization_id)$/;
  const odd = entries.find((entry) => !entry.name.startsWith(`${top}/`) || !allowedTail.test(entry.name.slice(top.length + 1)));
  const names = new Set(entries.map((entry) => entry.name));
  if (odd || names.size !== entries.length) throw new PackError('unsafe-weights', `unexpected content: ${odd?.name ?? 'duplicate names'}`);
  const main = entries.find((entry) => entry.name === `${top}/data.pkl`);
  if (!main || main.size > MOST_PICKLE || main.packed > MOST_PICKLE) throw new PackError('unsafe-weights', 'no readable structure');
  const raw = extractEntry(bytes, main, MOST_PICKLE);
  const globals = globalsOf(raw);
  const strange = globals.filter((name) => !KNOWN_GLOBALS.has(name));
  if (strange.length > 0) throw new PackError('unsafe-weights', `unexpected: ${strange.join(', ')}`);
  return { ...(HEADS[mark] ? { version: HEADS[mark] } : {}), globals };
}

export function isSafeRepoPath(path: string): boolean {
  if (path.length === 0 || path.length > 400 || path.startsWith('/') || path.includes('\\') || path.includes('\0')) return false;
  if (/^[A-Za-z]:/.test(path)) return false;
  return !path.split('/').some((seg) => seg === '..' || seg === '.');
}

const SCRIPTS = /\.(py|pyw|pyc|pyo|sh|bash|zsh|bat|cmd|ps1|vbs|js|mjs|cjs|exe|msi|dll|so|dylib|com|scr|jar|pkl|pickle|lnk)$/i;
const ALLOWED_EXTRA = /\.(txt|json|md|yaml|yml)$/i;
const WEIGHT_KINDS = new Set(['ckpt', 'pth']);
const AUDIO_KINDS = new Set(['wav', 'mp3', 'flac', 'ogg', 'm4a']);

const lastSegment = (name: string): string => name.split('/').at(-1) ?? '';
const extOf = (name: string): string => /\.([a-z0-9]+)$/i.exec(name)?.[1]?.toLowerCase() ?? '';

export function lineIn(fileName: string): string {
  const stem = fileName
    .replace(/\.[a-z0-9]+$/i, '')
    .replace(/^(?:[[【][^\]】]*[\]】]\s*)+/, '')
    .replaceAll('_', ' ')
    .trim();
  return stem.length < 4 || /^(ref|sample|audio|prompt|voice|default)?[-\s0-9]*$/i.test(stem) ? '' : stem.slice(0, 300);
}

export interface UnpackedVoiceData {
  readonly refBytes: Uint8Array;
  readonly refExt: string;
  readonly refName: string;
  readonly promptText: string;
  readonly gptWeights?: Uint8Array | undefined;
  readonly sovitsWeights?: Uint8Array | undefined;
  readonly version?: string | undefined;
}

/** Validates the whole archive in memory and returns verified payloads. Nothing is written to disk here. */
export function unpackVoiceBuffer(zipBytes: Uint8Array): UnpackedVoiceData {
  if (zipBytes.byteLength > MAX_ARCHIVE_BYTES) throw new PackError('pack-too-big', 'pack archive exceeds limit');
  const { entries } = entriesOfBuffer(zipBytes);
  for (const entry of entries) {
    if (SCRIPTS.test(entry.name)) throw new PackError('unsafe-weights', `script or executable inside pack: ${lastSegment(entry.name)}`);
  }
  const files = entries.filter(
    ({ name }) => !name.endsWith('/') && !name.split('/').some((part) => part.startsWith('.') || part === '__MACOSX'),
  );
  for (const entry of files) {
    if (!isSafeRepoPath(entry.name)) throw new PackError('unsafe-weights', `unsafe entry path: ${entry.name}`);
    if ([...entry.name].some((ch) => ch.charCodeAt(0) < 32)) throw new PackError('unsafe-weights', 'control character in entry name');
  }
  const gpts = files.filter(({ name }) => extOf(name) === 'ckpt');
  const sovits = files.filter(({ name }) => extOf(name) === 'pth');
  const sounds = files.filter(({ name }) => AUDIO_KINDS.has(extOf(name)));
  const oddWeights = files.filter((entry) => {
    const ext = extOf(entry.name);
    return !WEIGHT_KINDS.has(ext) && !AUDIO_KINDS.has(ext) && !ALLOWED_EXTRA.test(entry.name);
  });
  if (oddWeights.length > 0) throw new PackError('unsafe-weights', `unexpected file type: ${lastSegment(oddWeights[0]!.name)}`);
  if (gpts.length > 1 || sovits.length > 1) throw new PackError('unsafe-weights', 'ambiguous multiple weight files');
  for (const entry of [...gpts, ...sovits]) {
    if (lastSegment(entry.name).startsWith('.') || entry.size === 0) throw new PackError('unsafe-weights', 'malformed weight entry');
  }

  const ref =
    sounds.find(({ name }) => /默认|中立|default|neutral/i.test(lastSegment(name))) ??
    sounds.find(({ name }) => /ref|prompt|sample/i.test(lastSegment(name))) ??
    sounds[0];
  if (!ref) throw new PackError('no-reference', 'no reference recording in this pack');
  const picked = [gpts[0], sovits[0], ref].filter((one): one is PackEntry => one !== undefined);
  if (picked.reduce((sum, { size }) => sum + size, 0) > MOST_UNPACKED) throw new PackError('pack-too-big', 'unpacked size too big');

  const gptBytes = gpts[0] ? extractEntry(zipBytes, gpts[0]) : undefined;
  const sovitsBytes = sovits[0] ? extractEntry(zipBytes, sovits[0]) : undefined;
  const refBytes = extractEntry(zipBytes, ref);
  const audioFormat = detectAudioFormat(refBytes);
  if (!audioFormat || !AUDIO_KINDS.has(audioFormat.ext)) throw new PackError('no-reference', 'reference file is not valid audio');

  if (gptBytes) checkWeightsBytes(gptBytes);
  const sovitsCheck = sovitsBytes ? checkWeightsBytes(sovitsBytes) : undefined;
  const version = sovitsCheck?.version;
  const promptText = lineIn(lastSegment(ref.name));
  if (!promptText && (version === 'v4' || version === 'v5turbo')) throw new PackError('no-line', 'recording comes without its words');

  return {
    refBytes,
    refExt: audioFormat.ext,
    refName: lastSegment(ref.name).slice(-160),
    promptText,
    ...(gptBytes ? { gptWeights: gptBytes } : {}),
    ...(sovitsBytes ? { sovitsWeights: sovitsBytes } : {}),
    ...(version ? { version } : {}),
  };
}
