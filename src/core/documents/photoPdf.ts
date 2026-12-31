const WIDE = 595;

const concatBytes = (parts: readonly Uint8Array[]): Uint8Array => {
  const total = parts.reduce((sum, part) => sum + part.byteLength, 0);
  const out = new Uint8Array(total);
  let at = 0;
  for (const part of parts) {
    out.set(part, at);
    at += part.byteLength;
  }
  return out;
};

const ascii = (text: string): Uint8Array => {
  const out = new Uint8Array(text.length);
  for (let i = 0; i < text.length; i += 1) out[i] = text.charCodeAt(i) & 0xff;
  return out;
};

export function jpegSize(bytes: Uint8Array): { readonly w: number; readonly h: number; readonly gray: boolean } | undefined {
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8) return undefined;
  for (let at = 2; at + 9 < bytes.length;) {
    if (bytes[at] !== 0xff) return undefined;
    const mark = bytes[at + 1]!;
    if (mark === 0xff) {
      at += 1;
      continue;
    }
    if (mark >= 0xc0 && mark <= 0xcf && mark !== 0xc4 && mark !== 0xc8 && mark !== 0xcc) {
      const h = bytes[at + 5]! * 256 + bytes[at + 6]!;
      const w = bytes[at + 7]! * 256 + bytes[at + 8]!;
      const parts = bytes[at + 9]!;
      return w > 0 && h > 0 && (parts === 1 || parts === 3) ? { w, h, gray: parts === 1 } : undefined;
    }
    at += 2 + bytes[at + 2]! * 256 + bytes[at + 3]!;
  }
  return undefined;
}

/** Embeds JPEG photos into a one-image-per-page A4-width PDF without re-encoding the JPEG stream. */
export function photosToPdf(photos: readonly Uint8Array[]): Uint8Array {
  if (photos.length === 0) throw new Error('no photos');
  const header = concatBytes([ascii('%PDF-1.4\n%'), new Uint8Array([0xe2, 0xe3, 0xcf, 0xd3, 0x0a])]);
  const parts: Uint8Array[] = [header];
  const starts: number[] = [];
  let size = header.byteLength;
  const put = (no: number, head: string, body?: Uint8Array): void => {
    starts[no] = size;
    const pieces = [
      ascii(`${String(no)} 0 obj\n${head}\n`),
      ...(body ? [ascii('stream\n'), body, ascii('\nendstream\n')] : []),
      ascii('endobj\n'),
    ];
    for (const piece of pieces) {
      parts.push(piece);
      size += piece.byteLength;
    }
  };
  put(1, '<< /Type /Catalog /Pages 2 0 R >>');
  put(2, `<< /Type /Pages /Count ${String(photos.length)} /Kids [${photos.map((_, i) => `${String(3 + i * 3)} 0 R`).join(' ')}] >>`);
  photos.forEach((bytes, i) => {
    const own = jpegSize(bytes);
    if (!own) throw new Error('not a valid JPEG photo');
    const high = Math.round((WIDE * own.h) / own.w);
    const draw = ascii(`q ${String(WIDE)} 0 0 ${String(high)} 0 0 cm /P Do Q`);
    const no = 3 + i * 3;
    put(no, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${String(WIDE)} ${String(high)}] /Contents ${String(no + 1)} 0 R /Resources << /XObject << /P ${String(no + 2)} 0 R >> >> >>`);
    put(no + 1, `<< /Length ${String(draw.length)} >>`, draw);
    put(no + 2, `<< /Type /XObject /Subtype /Image /Width ${String(own.w)} /Height ${String(own.h)} /ColorSpace /${own.gray ? 'DeviceGray' : 'DeviceRGB'} /BitsPerComponent 8 /Filter /DCTDecode /Length ${String(bytes.length)} >>`, bytes);
  });
  const count = 3 + photos.length * 3;
  let xref = `xref\n0 ${String(count)}\n0000000000 65535 f \n`;
  for (let i = 1; i < count; i += 1) xref += `${String(starts[i]!).padStart(10, '0')} 00000 n \n`;
  xref += `trailer\n<< /Size ${String(count)} /Root 1 0 R >>\nstartxref\n${String(size)}\n%%EOF\n`;
  parts.push(ascii(xref));
  return concatBytes(parts);
}
