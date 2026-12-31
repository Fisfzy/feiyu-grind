import { createHash } from 'node:crypto';

export function sha256Hex(input: string | Uint8Array): string {
  return createHash('sha256').update(input).digest('hex');
}

export function contentHashOf(input: string | Uint8Array): string {
  return sha256Hex(input);
}

export function notesId(text: string): string {
  return `b${sha256Hex(text).slice(0, 10)}`;
}

export const contentHashBookId = notesId;
