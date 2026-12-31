import { GrindError } from '../../contracts/errors';
import type { ArtifactStore } from './types';

const SAFE_ID = /^[A-Za-z0-9_-]{1,128}$/;

export function safeArtifactId(value: string): string {
  if (!SAFE_ID.test(value) || value === '.' || value === '..') {
    throw new GrindError('validation', '非法的资料标识，拒绝构造存储路径', { details: { reason: 'unsafe-id' } });
  }
  return value;
}

export function assertSafeKey(key: string): string {
  if (!key || key.startsWith('/') || key.includes('\\') || key.includes('\0')) {
    throw new GrindError('validation', '非法的存储路径', { details: { reason: 'unsafe-path' } });
  }
  for (const part of key.split('/')) {
    if (!part || part === '.' || part === '..' || part.startsWith('.')) {
      throw new GrindError('validation', '非法的存储路径分段', { details: { reason: 'unsafe-path' } });
    }
  }
  return key;
}

export const artifactKeys = {
  pdf: (bookId: string): string => `books/${safeArtifactId(bookId)}/file.pdf`,
  meta: (bookId: string): string => `books/${safeArtifactId(bookId)}/meta.json`,
  pageText: (bookId: string, page: number): string => {
    if (!Number.isSafeInteger(page) || page < 1) throw new GrindError('validation', '页码必须是从 1 开始的整数');
    return `books/${safeArtifactId(bookId)}/text-${String(page)}.json`;
  },
  pageImage: (bookId: string, page: number): string => {
    if (!Number.isSafeInteger(page) || page < 1) throw new GrindError('validation', '页码必须是从 1 开始的整数');
    return `books/${safeArtifactId(bookId)}/pages/p${String(page)}.png`;
  },
  ocrState: (bookId: string): string => `books/${safeArtifactId(bookId)}/ocr-state.json`,
  indexState: (bookId: string): string => `books/${safeArtifactId(bookId)}/index-state.json`,
  photoHashes: (bookId: string): string => `books/${safeArtifactId(bookId)}/photo-hashes.json`,
} as const;

export class InMemoryArtifactStore implements ArtifactStore {
  private readonly binary = new Map<string, Uint8Array>();
  private readonly json = new Map<string, string>();

  readBinary(key: string): Promise<Uint8Array | null> {
    assertSafeKey(key);
    const found = this.binary.get(key);
    return Promise.resolve(found ? new Uint8Array(found) : null);
  }

  writeBinary(key: string, data: Uint8Array): Promise<void> {
    assertSafeKey(key);
    this.binary.set(key, new Uint8Array(data));
    return Promise.resolve();
  }

  readJson<T>(key: string): Promise<T | null> {
    assertSafeKey(key);
    const raw = this.json.get(key);
    return Promise.resolve(raw === undefined ? null : (JSON.parse(raw) as T));
  }

  writeJson(key: string, value: unknown): Promise<void> {
    assertSafeKey(key);
    this.json.set(key, JSON.stringify(value));
    return Promise.resolve();
  }

  exists(key: string): Promise<boolean> {
    assertSafeKey(key);
    return Promise.resolve(this.binary.has(key) || this.json.has(key));
  }

  remove(key: string): Promise<void> {
    assertSafeKey(key);
    this.binary.delete(key);
    this.json.delete(key);
    return Promise.resolve();
  }

  removePrefix(prefix: string): Promise<void> {
    assertSafeKey(prefix.endsWith('/') ? `${prefix}placeholder` : prefix);
    for (const key of [...this.binary.keys()]) if (key.startsWith(prefix)) this.binary.delete(key);
    for (const key of [...this.json.keys()]) if (key.startsWith(prefix)) this.json.delete(key);
    return Promise.resolve();
  }
}
