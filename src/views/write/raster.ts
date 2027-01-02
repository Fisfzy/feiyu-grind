import type { Dot } from './ink';

/** Canvas-free grayscale PNG for DOM hosts without a 2D context. */
function chunk(name: string, data: Uint8Array): Uint8Array<ArrayBuffer> {
  const bytes = new Uint8Array(data.length + 12);
  const view = new DataView(bytes.buffer);
  view.setUint32(0, data.length);
  bytes.set(new TextEncoder().encode(name), 4);
  bytes.set(data, 8);
  let crc = -1;
  for (const value of bytes.subarray(4, -4)) {
    crc ^= value;
    for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
  }
  view.setUint32(bytes.length - 4, ~crc);
  return bytes;
}

export async function rasterPng(lines: readonly (readonly Dot[])[], {
  width, height, left, top, scale,
}: { width: number; height: number; left: number; top: number; scale: number }): Promise<Uint8Array> {
  const stride = width + 1;
  const pixels = new Uint8Array(height * stride).fill(255);
  for (let i = 0; i < pixels.length; i += stride) pixels[i] = 0; // PNG filter byte
  const radius = Math.max(0.75, 1.3 * scale);
  for (const dots of lines) {
    for (const [i, end] of dots.entries()) {
      const start = dots[i - 1] ?? end;
      const dx = (end.x - start.x) * scale;
      const dy = (end.y - start.y) * scale;
      const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy)));
      for (let step = 0; step <= steps; step++) {
        const x = (start.x + left) * scale + dx * step / steps;
        const y = (start.y + top) * scale + dy * step / steps;
        for (let row = Math.max(0, Math.ceil(y - radius)); row <= Math.min(height - 1, y + radius); row++) {
          for (let col = Math.max(0, Math.ceil(x - radius)); col <= Math.min(width - 1, x + radius); col++) {
            if ((row - y) ** 2 + (col - x) ** 2 <= radius ** 2) pixels[row * stride + col + 1] = 17;
          }
        }
      }
    }
  }
  const header = new Uint8Array(13);
  const view = new DataView(header.buffer);
  view.setUint32(0, width);
  view.setUint32(4, height);
  header[8] = 8; // 8-bit grayscale
  const compressed = new Response(pixels).body!.pipeThrough(new CompressionStream('deflate'));
  const data = new Uint8Array(await new Response(compressed).arrayBuffer());
  const png = new Uint8Array(data.length + 57);
  png.set([137, 80, 78, 71, 13, 10, 26, 10]);
  png.set(chunk('IHDR', header), 8);
  png.set(chunk('IDAT', data), 33);
  png.set(chunk('IEND', new Uint8Array()), 45 + data.length);
  return png;
}
