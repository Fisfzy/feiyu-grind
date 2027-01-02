import { GrindError } from '../../contracts/errors';
import { photoType, seenIn } from './ocrText';
import { MAX_SINGLE_PHOTO_BYTES, type ModelSeen } from './types';

/** Bind the desktop reader and page metadata before handing the callback to the desk. */
export type OcrPageFn = (png: Uint8Array, signal: AbortSignal) => Promise<string | readonly string[] | Pick<ModelSeen, 'lines'>>;

export function cleanStepLines(lines: readonly string[]): string[] {
  return lines.flatMap(line => line.split(/\r\n?|\n/)).map(line => line.trim()).filter(Boolean);
}

export async function recognizeHandwritingPng(png: Uint8Array, {
  ocrPage, signal = new AbortController().signal,
}: { readonly ocrPage: OcrPageFn; readonly signal?: AbortSignal | undefined }): Promise<readonly string[]> {
  signal.throwIfAborted();
  const result = await ocrPage(png, signal);
  signal.throwIfAborted();
  const lines = typeof result === 'string' ? seenIn(result.replace(/\r\n?/g, '\n')).lines : 'lines' in result ? result.lines : result;
  return cleanStepLines(lines);
}

export type HeicConverter = (bytes: Uint8Array, signal?: AbortSignal) => Promise<Uint8Array>;

/** Adapt the desktop byte converter to a single File, with the photo pipeline's size and format checks. */
export async function convertHeicFile(file: File, convertHeic?: HeicConverter, signal?: AbortSignal): Promise<Uint8Array> {
  signal?.throwIfAborted();
  if (!convertHeic) throw new GrindError('unsupported_capability', 'HEIC conversion is unavailable. Use a JPG or PNG.');
  if (file.size > MAX_SINGLE_PHOTO_BYTES) throw new GrindError('validation', 'Photo is too large.');
  const bytes = new Uint8Array(await file.arrayBuffer());
  signal?.throwIfAborted();
  if (photoType(bytes) !== 'heic') throw new GrindError('validation', 'Expected a HEIC or HEIF photo.');
  const converted = await convertHeic(bytes, signal);
  signal?.throwIfAborted();
  const type = photoType(converted);
  if (!type || type === 'heic' || converted.byteLength > MAX_SINGLE_PHOTO_BYTES) {
    throw new GrindError('validation', 'Could not convert this HEIC photo.');
  }
  return converted;
}
