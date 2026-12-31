import { createHash } from 'node:crypto';
import { lstat, readdir, readFile, realpath, stat } from 'node:fs/promises';
import { basename, dirname, isAbsolute, join, relative, resolve } from 'node:path';

import { GrindError } from '@/contracts/errors';

import type { DshFileStat, DshFileSystem } from './types';
import type { DshDomainName } from './types';
import { DSH_DOMAIN_TABLES } from './types';

export const nodeDshFileSystem: DshFileSystem = {
  async readdir(path) {
    return readdir(path);
  },
  async readText(path) {
    return readFile(path, 'utf8');
  },
  async readBinary(path) {
    return new Uint8Array(await readFile(path));
  },
  async stat(path) {
    return toFileStat(await stat(path));
  },
  async lstat(path) {
    return toFileStat(await lstat(path));
  },
  realpath,
};

function toFileStat(info: {
  size: number;
  isDirectory(): boolean;
  isFile(): boolean;
  isSymbolicLink(): boolean;
}): DshFileStat {
  return {
    size: info.size,
    isDirectory: () => info.isDirectory(),
    isFile: () => info.isFile(),
    isSymbolicLink: () => info.isSymbolicLink(),
  };
}

export interface ResolvedDshSource {
  readonly sourceDir: string;
  readonly storagesDir: string;
  readonly dataDir: string | null;
}

export interface RawDshRecord {
  readonly domain: string;
  readonly table: string;
  readonly key: string;
  readonly filePath: string;
  readonly rawText: string;
  readonly version: number;
  readonly value: unknown;
}

export interface RawDshFailure {
  readonly domain: string;
  readonly table: string;
  readonly key: string;
  readonly filePath: string;
  readonly rawText: string;
  readonly reason: string;
  readonly version?: number;
}

const DOMAIN_NAMES = new Set<string>(Object.keys(DSH_DOMAIN_TABLES));

function parseJsonUnknown(raw: string): unknown {
  return JSON.parse(raw) as unknown;
}

async function isDirectory(fs: DshFileSystem, path: string): Promise<boolean> {
  try {
    const info = await fs.lstat(path);
    return !info.isSymbolicLink() && info.isDirectory();
  } catch {
    return false;
  }
}

async function isRegularFile(fs: DshFileSystem, path: string): Promise<boolean> {
  try {
    const info = await fs.lstat(path);
    return !info.isSymbolicLink() && info.isFile();
  } catch {
    return false;
  }
}

async function hasAnyDomainDir(fs: DshFileSystem, dir: string): Promise<boolean> {
  for (const domain of DOMAIN_NAMES) {
    if (await isDirectory(fs, join(dir, domain))) return true;
  }
  return false;
}

export async function resolveDshSource(fs: DshFileSystem, sourceDir: string): Promise<ResolvedDshSource> {
  if (!sourceDir || typeof sourceDir !== 'string' || sourceDir.includes('\0')) {
    throw new GrindError('validation', 'DSH 来源目录路径非法');
  }
  let root: string;
  try {
    root = await fs.realpath(resolve(sourceDir));
    const info = await fs.stat(root);
    if (!info.isDirectory()) throw new Error('not-directory');
  } catch (error) {
    throw new GrindError('validation', `DSH 来源目录不存在或不可读: ${sourceDir}`, { cause: error, details: { status: 400 } });
  }

  const storagesCandidates = [
    join(root, 'storages'),
    root,
    join(root, 'domains'),
    ...(basename(root) === 'diagnostic-tutor' ? [join(dirname(root), 'storages')] : []),
  ];
  let storagesDir: string | undefined;
  for (const candidate of storagesCandidates) {
    if (await hasAnyDomainDir(fs, candidate)) {
      storagesDir = candidate;
      break;
    }
  }
  if (!storagesDir) {
    throw new GrindError('validation', '所选目录不是有效的 DSH 数据目录（未找到 dt* 或 wblecture 存储域）', { details: { status: 400 } });
  }

  const dataCandidates = [
    join(root, 'diagnostic-tutor'),
    ...(basename(root) === 'diagnostic-tutor' ? [root] : []),
    join(root, 'data'),
    ...(await hasNonDomainDataFiles(fs, root) ? [root] : []),
  ];
  let dataDir: string | null = null;
  for (const candidate of dataCandidates) {
    if (await isDirectory(fs, candidate)) {
      dataDir = candidate;
      break;
    }
  }
  return { sourceDir: root, storagesDir, dataDir };
}

async function hasNonDomainDataFiles(fs: DshFileSystem, dir: string): Promise<boolean> {
  for (const name of ['model.json', 'settings.json', 'tts.json', 'books', 'pictures']) {
    const full = join(dir, name);
    if (await isDirectory(fs, full) || await isRegularFile(fs, full)) {
      if (name !== 'books' && name !== 'pictures') return true;
      if (name === 'books' && await isDirectory(fs, full)) return true;
    }
  }
  return false;
}

export function isSafeRelativeChild(parent: string, child: string): boolean {
  const rel = relative(resolve(parent), resolve(child));
  return rel !== '' && !rel.startsWith('..') && !isAbsolute(rel);
}

export function isIgnoredStorageEntry(name: string): boolean {
  return (
    name.startsWith('.') ||
    name.includes('.bak.') ||
    name.endsWith('.bak') ||
    name.endsWith('.part') ||
    name.endsWith('.tmp') ||
    name.endsWith('.lock') ||
    name.includes('.corrupt')
  );
}

function unwrapRecord(parsed: unknown): { version: number; value: unknown } {
  if (!isPlainRecord(parsed)) return { version: 0, value: parsed };
  if ('schemaVersion' in parsed && 'data' in parsed) {
    const version = parsed.schemaVersion;
    if (typeof version !== 'number' || !Number.isInteger(version) || version < 0) throw new Error('invalid-schema-version');
    return { version, value: parsed.data };
  }
  if ('record' in parsed) {
    const version = parsed.version;
    if (typeof version !== 'number' || !Number.isInteger(version) || version < 0) throw new Error('invalid-record-version');
    return { version, value: parsed.record };
  }
  if ('version' in parsed && typeof parsed.version === 'number') {
    throw new Error('missing-record-field');
  }
  return { version: 0, value: parsed };
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export interface ReadTablesResult {
  readonly records: readonly RawDshRecord[];
  readonly failures: readonly RawDshFailure[];
}

export async function readDshTables(
  fs: DshFileSystem,
  storagesDir: string,
  maxRecordBytes: number,
): Promise<ReadTablesResult> {
  const records: RawDshRecord[] = [];
  const failures: RawDshFailure[] = [];

  const pushParsed = (domain: string, table: string, key: string, filePath: string, rawText: string, parsed: unknown): void => {
    try {
      const { version, value } = unwrapRecord(parsed);
      records.push({ domain, table, key, filePath, rawText, version, value });
    } catch {
      failures.push({ domain, table, key, filePath, rawText, reason: 'invalid-version-envelope' });
    }
  };

  for (const domain of Object.keys(DSH_DOMAIN_TABLES) as DshDomainName[]) {
    const domainDir = join(storagesDir, domain);
    if (!await isDirectory(fs, domainDir)) continue;

    for (const table of DSH_DOMAIN_TABLES[domain]) {
      const tableDir = join(domainDir, table);
      if (await isDirectory(fs, tableDir)) {
        const entries = (await fs.readdir(tableDir)).slice().sort();
        for (const name of entries) {
          if (isIgnoredStorageEntry(name) || !name.endsWith('.json')) continue;
          const key = name.slice(0, -5);
          const filePath = join(tableDir, name);
          if (!isSafeRelativeChild(tableDir, filePath)) {
            failures.push({ domain, table, key, filePath, rawText: '', reason: 'unsafe-path' });
            continue;
          }
          if (!await isRegularFile(fs, filePath)) continue;
          const info = await fs.lstat(filePath);
          if (info.size > maxRecordBytes) {
            failures.push({ domain, table, key, filePath, rawText: '', reason: 'record-too-large' });
            continue;
          }
          let rawText = '';
          try {
            rawText = await fs.readText(filePath);
          } catch {
            failures.push({ domain, table, key, filePath, rawText: '', reason: 'unreadable-file' });
            continue;
          }
          try {
            pushParsed(domain, table, key, filePath, rawText, parseJsonUnknown(rawText));
          } catch {
            failures.push({ domain, table, key, filePath, rawText, reason: 'invalid-json' });
          }
        }
        continue;
      }

      const tableFile = `${tableDir}.json`;
      if (!await isRegularFile(fs, tableFile)) continue;
      const info = await fs.lstat(tableFile);
      if (info.size > maxRecordBytes * 4) {
        failures.push({ domain, table, key: table, filePath: tableFile, rawText: '', reason: 'table-file-too-large' });
        continue;
      }
      const rawText = await fs.readText(tableFile).catch(() => '');
      let parsed: unknown;
      try {
        parsed = parseJsonUnknown(rawText);
      } catch {
        failures.push({ domain, table, key: table, filePath: tableFile, rawText, reason: 'invalid-json' });
        continue;
      }
      if (Array.isArray(parsed)) {
        parsed.forEach((item: unknown, index: number) => {
          const recordObj = isPlainRecord(item) && 'record' in item && isPlainRecord(item.record) ? item.record : item;
          const key = isPlainRecord(recordObj) && typeof recordObj.sessionId === 'string'
            ? recordObj.sessionId
            : isPlainRecord(recordObj) && typeof recordObj.id === 'string'
              ? recordObj.id
              : `${table}-${String(index + 1)}`;
          pushParsed(domain, table, key, tableFile, JSON.stringify(item), item);
        });
      } else if (isPlainRecord(parsed)) {
        for (const [key, item] of Object.entries(parsed)) {
          if (isIgnoredStorageEntry(key)) continue;
          pushParsed(domain, table, key, tableFile, JSON.stringify(item), item);
        }
      } else {
        failures.push({ domain, table, key: table, filePath: tableFile, rawText, reason: 'invalid-table-file' });
      }
    }
  }

  return { records, failures };
}

export async function computeDshSourceHashes(
  fs: DshFileSystem,
  resolved: ResolvedDshSource,
): Promise<Record<string, string>> {
  const files: string[] = [];
  const collectTree = async (dir: string, depth: number): Promise<void> => {
    if (depth > 4) return;
    let names: string[];
    try {
      names = await fs.readdir(dir);
    } catch {
      return;
    }
    for (const name of names.sort()) {
      const full = join(dir, name);
      if (!isSafeRelativeChild(resolved.sourceDir, full)) continue;
      const info = await fs.lstat(full).catch(() => null);
      if (!info || info.isSymbolicLink()) continue;
      if (info.isDirectory()) await collectTree(full, depth + 1);
      else if (info.isFile() && info.size <= 128 * 1024 * 1024) files.push(full);
    }
  };

  for (const domain of DOMAIN_NAMES) {
    const dir = join(resolved.storagesDir, domain);
    if (await isDirectory(fs, dir)) await collectTree(dir, 0);
  }
  if (resolved.dataDir) {
    for (const name of ['books', 'pictures']) {
      const dir = join(resolved.dataDir, name);
      if (await isDirectory(fs, dir)) await collectTree(dir, 0);
    }
    for (const name of ['model.json', 'settings.json', 'tts.json']) {
      const file = join(resolved.dataDir, name);
      if (await isRegularFile(fs, file)) files.push(file);
    }
  }

  const hashes: Record<string, string> = {};
  for (const file of [...new Set(files)].sort()) {
    const rel = relative(resolved.sourceDir, file).split('\\').join('/');
    try {
      const bytes = await fs.readBinary(file);
      hashes[rel] = createHash('sha256').update(bytes).digest('hex');
    } catch {
      hashes[rel] = 'unreadable';
    }
  }
  return hashes;
}
