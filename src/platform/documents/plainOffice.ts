import { crc32, inflateRawSync } from 'node:zlib';

const TYPES = '[Content_Types].xml';
const PLAIN: readonly (readonly [RegExp, string])[] = [
  [
    /application\/vnd\.(?:openxmlformats-officedocument\.presentationml\.slideshow|ms-powerpoint\.(?:presentation|slideshow)\.macroEnabled)\.main\+xml/g,
    'application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml',
  ],
  [/application\/vnd\.ms-word\.document\.macroEnabled\.main\+xml/g, 'application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml'],
];
const MOST = 4 * 1024 ** 2;

interface Entry {
  readonly at: number;
  readonly name: string;
  readonly local: number;
}

function listOf(zip: Buffer, from: number, size: number): Entry[] {
  const all: Entry[] = [];
  for (let at = from; at + 46 <= from + size && zip.readUInt32LE(at) === 0x02014b50;) {
    const name = zip.readUInt16LE(at + 28);
    all.push({ at, name: zip.toString('utf8', at + 46, at + 46 + name), local: zip.readUInt32LE(at + 42) });
    at += 46 + name + zip.readUInt16LE(at + 30) + zip.readUInt16LE(at + 32);
  }
  return all;
}

/**
 * Rewrites macro-enabled / slideshow content types to plain docx/pptx inside a ZIP in place (in memory).
 * Offsets in the central directory are shifted accordingly so LibreOffice does not treat it as corrupt.
 */
export function plainOffice(bytes: Uint8Array): Uint8Array {
  const zip = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const end = zip.lastIndexOf(Buffer.from('504b0506', 'hex'));
  if (end < 0 || end + 22 > zip.length) return bytes;
  const size = zip.readUInt32LE(end + 12);
  const from = zip.readUInt32LE(end + 16);
  if (from + size > end) return bytes;
  const all = listOf(zip, from, size);
  const own = all.find(({ name }) => name === TYPES);
  if (!own || own.local + 30 > from) return bytes;
  const start = own.local + 30 + zip.readUInt16LE(own.local + 26) + zip.readUInt16LE(own.local + 28);
  let old: string;
  try {
    const compressed = zip.readUInt16LE(own.at + 10) === 8;
    const raw = zip.subarray(start, start + zip.readUInt32LE(own.at + 20));
    old = (compressed ? inflateRawSync(raw, { maxOutputLength: MOST }) : raw).toString('utf8');
  } catch {
    return bytes;
  }
  const text = PLAIN.reduce((now, [odd, usual]) => now.replace(odd, usual), old);
  if (text === old) return bytes;
  const xml = Buffer.from(text, 'utf8');
  const next = Math.min(from, ...all.map(({ local }) => local).filter((local) => local > own.local));
  const about = (into: Buffer, to: number): void => {
    into.writeUInt16LE(0, to);
    into.writeUInt32LE(crc32(xml), to + 6);
    into.writeUInt32LE(xml.length, to + 10);
    into.writeUInt32LE(xml.length, to + 14);
  };
  const head = Buffer.alloc(30);
  head.writeUInt32LE(0x04034b50, 0);
  head.writeUInt16LE(20, 4);
  about(head, 8);
  head.writeUInt16LE(TYPES.length, 26);
  const added = Buffer.concat([head, Buffer.from(TYPES), xml]);
  const moved = added.length - (next - own.local);
  const list = Buffer.from(zip.subarray(from, from + size));
  for (const { at, local } of all) if (local > own.local) list.writeUInt32LE(local + moved, at - from + 42);
  const entry = own.at - from;
  list.writeUInt16LE(list.readUInt16LE(entry + 8) & ~8, entry + 8);
  about(list, entry + 10);
  const tail = Buffer.from(zip.subarray(end));
  tail.writeUInt32LE(from + moved, 16);
  return new Uint8Array(Buffer.concat([zip.subarray(0, own.local), added, zip.subarray(next, from), list, tail]));
}
