import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, normalize } from 'node:path';

import { TAbstractFile, TFile, TFolder, Vault as MockVault } from '@test/obsidian/mock';
import { FileSystemAdapter as MockFileSystemAdapter } from '@test/obsidian/mock';
import type { Vault } from 'obsidian';

class DiskVaultAdapter extends MockFileSystemAdapter {
  override async exists(path: string): Promise<boolean> {
    return existsSync(this.getFullPath(path));
  }
}

/**
 * Obsidian mock Vault mirrored onto a real directory on disk. Metadata and binary
 * reads stay available to services while JSON/Markdown writes hit real files.
 */
export class DiskVault extends MockVault {
  private readonly diskBase: string;
  private hydrating = false;
  private readonly binaries = new Map<string, Uint8Array>();

  private constructor(baseDir: string) {
    super();
    this.diskBase = baseDir;
    this.adapter = new DiskVaultAdapter(baseDir);
  }

  static async open(baseDir: string): Promise<DiskVault> {
    mkdirSync(baseDir, { recursive: true });
    const vault = new DiskVault(normalize(baseDir));
    vault.hydrating = true;
    await vault.hydrateDirectory('', '');
    vault.hydrating = false;
    return vault;
  }

  asObsidianVault(): Vault {
    return this as unknown as Vault;
  }

  basePath(): string {
    return this.diskBase;
  }

  private abs(rel: string): string {
    return join(this.diskBase, normalize(rel));
  }

  private async hydrateDirectory(relDir: string, fsDir: string): Promise<void> {
    const entries = readdirSync(join(this.diskBase, fsDir), { withFileTypes: true }).sort((a, b) =>
      a.name.localeCompare(b.name),
    );
    for (const entry of entries) {
      if (entry.name.startsWith('.')) continue;
      const rel = relDir ? `${relDir}/${entry.name}` : entry.name;
      if (rel === 'DSH-Grind/workspaces') continue;
      const childFs = fsDir ? `${fsDir}/${entry.name}` : entry.name;
      if (entry.isDirectory()) {
        await super.createFolder(rel);
        await this.hydrateDirectory(rel, childFs);
      } else if (entry.isFile() && (entry.name.endsWith('.json') || entry.name.endsWith('.md') || entry.name.endsWith('.txt'))) {
        await super.create(rel, readFileSync(join(this.diskBase, childFs), 'utf8'));
      }
    }
  }

  override async createFolder(path: string): Promise<TFolder> {
    if (!this.hydrating) mkdirSync(this.abs(path), { recursive: true });
    return super.createFolder(path);
  }

  override async create(path: string, data: string): Promise<TFile> {
    const file = await super.create(path, data);
    if (!this.hydrating) {
      const abs = this.abs(path);
      mkdirSync(dirname(abs), { recursive: true });
      writeFileSync(abs, data, 'utf8');
    }
    return file;
  }

  override async modify(file: TFile, data: string): Promise<void> {
    await super.modify(file, data);
    if (!this.hydrating) writeFileSync(this.abs(file.path), data, 'utf8');
  }

  async createBinary(path: string, data: ArrayBuffer): Promise<TFile> {
    const file = await this.create(path, '');
    const bytes = new Uint8Array(data);
    this.binaries.set(path, bytes);
    if (!this.hydrating) writeFileSync(this.abs(path), bytes);
    return file;
  }

  async readBinary(file: TFile): Promise<ArrayBuffer> {
    const cached = this.binaries.get(file.path);
    if (cached) return cached.buffer.slice(cached.byteOffset, cached.byteOffset + cached.byteLength) as ArrayBuffer;
    const buf = readFileSync(this.abs(file.path));
    this.binaries.set(file.path, buf);
    return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer;
  }

  async modifyBinary(file: TFile, data: ArrayBuffer): Promise<void> {
    const bytes = new Uint8Array(data);
    this.binaries.set(file.path, bytes);
    writeFileSync(this.abs(file.path), bytes);
  }

  override async rename(file: TAbstractFile, newPath: string): Promise<void> {
    const oldAbs = this.abs(file.path);
    const newAbs = this.abs(newPath);
    await super.rename(file, newPath);
    if (!this.hydrating) {
      mkdirSync(dirname(newAbs), { recursive: true });
      if (existsSync(oldAbs)) renameSync(oldAbs, newAbs);
    }
  }

  override async delete(file: TAbstractFile, force?: boolean): Promise<void> {
    const abs = this.abs(file.path);
    await super.delete(file, force);
    if (!this.hydrating && existsSync(abs)) rmSync(abs, { recursive: true, force: true });
  }
}
