import type { Component } from 'obsidian';

import { photoType } from '@/core/documents/ocrText';
import { PHOTO_LONGEST_EDGE, straightenPicture } from '@/core/documents/photoPipeline';
import { MAX_SINGLE_PHOTO_BYTES } from '@/core/documents/types';

import type { HandTrouble } from './text';

export type ConvertHeic = (file: File, signal?: AbortSignal) => Promise<Uint8Array | Blob>;

const isHeic = ({ name, type }: File): boolean => /\.hei[cf]$/i.test(name) || /^image\/hei[cf]/i.test(type);
const isImage = (file: File): boolean => file.type.startsWith('image/') || /\.(?:jpe?g|png|webp|hei[cf])$/i.test(file.name);

export function imageIn(data: DataTransfer | null): File | undefined {
  const file = Array.from(data?.files ?? []).find(isImage);
  if (file) return file;
  for (const item of Array.from(data?.items ?? [])) {
    if (item.kind !== 'file') continue;
    const image = item.getAsFile();
    if (image && isImage(image)) return image;
  }
  return undefined;
}

export function registerPhotoInput(component: Component, el: HTMLElement, take: (file: File) => void): void {
  const receive = (event: Event, data: DataTransfer | null): void => {
    const file = imageIn(data);
    if (!file) return;
    event.preventDefault();
    event.stopPropagation();
    take(file);
  };
  component.registerDomEvent(el, 'paste', event => receive(event, event.clipboardData));
  component.registerDomEvent(el, 'drop', event => receive(event, event.dataTransfer));
  component.registerDomEvent(el, 'dragover', event => {
    if (!event.dataTransfer?.types.includes('Files')) return;
    event.preventDefault();
    event.stopPropagation();
  });
}

export class PhotoError extends Error {
  constructor(readonly reason: HandTrouble) { super(reason); }
}

async function bytesOf(blob: Blob, scope: Component): Promise<Uint8Array> {
  if (blob.size > MAX_SINGLE_PHOTO_BYTES) throw new PhotoError('too-big');
  if (blob.arrayBuffer) return new Uint8Array(await blob.arrayBuffer());
  // Older DOM implementations only expose FileReader.
  const reader = new FileReader();
  return new Promise((resolve, reject) => {
    reader.onloadend = () => {
      reader.onloadend = null;
      const result = reader.result;
      if (!result || typeof result === 'string') reject(new PhotoError('bad-photo'));
      else resolve(new Uint8Array(result));
    };
    scope.register(() => reader.abort());
    reader.readAsArrayBuffer(blob);
  });
}

/** Decode locally and bound the working canvas before detecting the paper and removing shadows. */
export async function openPhoto(file: File, convert: ConvertHeic | undefined, signal: AbortSignal,
  doc: Document, scope: Component): Promise<Uint8Array> {
  if (file.size > MAX_SINGLE_PHOTO_BYTES) throw new PhotoError('too-big');
  let bytes: Uint8Array | undefined;
  if (!isHeic(file)) bytes = await bytesOf(file, scope);
  signal.throwIfAborted();
  if (!bytes || photoType(bytes) === 'heic') {
    if (!convert) throw new PhotoError('heic');
    try {
      const output = await convert(file, signal);
      signal.throwIfAborted();
      bytes = ArrayBuffer.isView(output) ? output : await bytesOf(output, scope);
    } catch {
      throw new PhotoError('heic');
    }
  }
  signal.throwIfAborted();
  if (bytes.byteLength > MAX_SINGLE_PHOTO_BYTES) throw new PhotoError('too-big');
  const type = photoType(bytes);
  if (!type || type === 'heic') throw new PhotoError('bad-photo');
  if (typeof createImageBitmap === 'undefined') {
    if (type === 'png') return bytes;
    throw new PhotoError('bad-photo');
  }
  const bitmap = await createImageBitmap(new Blob([new Uint8Array(bytes)]));
  try {
    signal.throwIfAborted();
    const scale = Math.min(1, PHOTO_LONGEST_EDGE / Math.max(bitmap.width, bitmap.height));
    const canvas = doc.createElement('canvas');
    const w = canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    const h = canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const pen = canvas.getContext('2d');
    if (!pen) throw new PhotoError('bad-photo');
    pen.fillStyle = '#fff';
    pen.fillRect(0, 0, w, h);
    pen.drawImage(bitmap, 0, 0, w, h);
    const { picture, corrected } = straightenPicture({ w, h, data: pen.getImageData(0, 0, w, h).data });
    if (corrected) {
      canvas.width = picture.w;
      canvas.height = picture.h;
      const image = pen.createImageData(picture.w, picture.h);
      image.data.set(picture.data);
      pen.putImageData(image, 0, 0);
    }
    const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/png'));
    signal.throwIfAborted();
    if (!blob) throw new PhotoError('bad-photo');
    return await bytesOf(blob, scope);
  } finally {
    bitmap.close();
  }
}
