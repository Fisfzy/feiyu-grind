import { App as MockAppClass } from '@test/obsidian/mock';
import type { App, CachedMetadata, TFile } from 'obsidian';
import { vi } from 'vitest';

import type { LibraryShelfOptions } from '@/core/library/LibraryShelf';
import { LibraryShelf } from '@/core/library/LibraryShelf';

export interface TestMetaSpec {
  readonly frontmatter?: Record<string, unknown>;
  readonly headings?: readonly { readonly heading: string; readonly level: number; readonly line: number }[];
  readonly tags?: readonly string[];
  readonly links?: readonly string[];
}

export interface TestEnv {
  readonly app: App;
  readonly rawApp: MockAppClass;
  readonly metas: Map<string, TestMetaSpec>;
  readonly setMeta: (path: string, spec: TestMetaSpec) => void;
  readonly refreshResolvedLinks: () => void;
}

export function makeTestApp(): TestEnv {
  const rawApp = new MockAppClass();
  const app = rawApp as unknown as App;
  const metas = new Map<string, TestMetaSpec>();

  const pos = (line: number) => ({ start: { line, col: 0, offset: line * 10 }, end: { line, col: 5, offset: line * 10 + 5 } });

  const linktextFor = (file: TFile): string => {
    const files = app.vault.getFiles();
    const base = file.basename;
    const sameBase = files.filter((f) => f.basename === base);
    return sameBase.length <= 1 ? base : file.path.replace(/\.md$/i, '');
  };

  const metadata = app.metadataCache;
  metadata.getFileCache = (file: TFile): CachedMetadata | null => {
    const spec = metas.get(file.path);
    if (!spec) return null;
    return {
      ...(spec.frontmatter ? { frontmatter: spec.frontmatter } : {}),
      headings: (spec.headings ?? []).map((h) => ({ heading: h.heading, level: h.level, position: pos(h.line) })),
      tags: (spec.tags ?? []).map((tag) => ({ tag: tag.startsWith('#') ? tag : `#${tag}`, position: pos(0) })),
      links: (spec.links ?? []).map((link) => ({ link, original: `[[${link}]]`, position: pos(0) })),
    } as CachedMetadata;
  };
  metadata.getCache = (path: string): CachedMetadata | null => {
    const file = app.vault.getAbstractFileByPath(path);
    return file && 'basename' in file ? metadata.getFileCache(file as TFile) : null;
  };
  metadata.fileToLinktext = (file: TFile): string => linktextFor(file);
  metadata.getFirstLinkpathDest = (linkpath: string): TFile | null => {
    const clean = linkpath.split('#')[0]!;
    const files = app.vault.getFiles();
    return (
      files.find((f) => f.path.replace(/\.md$/i, '') === clean) ??
      files.find((f) => f.basename === clean) ??
      app.vault.getFileByPath(`${clean}.md`)
    );
  };

  const refreshResolvedLinks = (): void => {
    const resolved: Record<string, Record<string, number>> = {};
    for (const file of app.vault.getFiles()) {
      const spec = metas.get(file.path);
      if (!spec?.links) continue;
      const targets: Record<string, number> = {};
      for (const link of spec.links) {
        const dest = metadata.getFirstLinkpathDest(link, file.path);
        if (dest) targets[dest.path] = (targets[dest.path] ?? 0) + 1;
      }
      resolved[file.path] = targets;
    }
    metadata.resolvedLinks = resolved;
  };

  return {
    app,
    rawApp,
    metas,
    setMeta(path, spec) {
      metas.set(path, spec);
      refreshResolvedLinks();
    },
    refreshResolvedLinks,
  };
}

export function makeShelf(env: TestEnv, extra: Partial<LibraryShelfOptions> = {}): LibraryShelf {
  return new LibraryShelf({
    app: env.app,
    now: () => new Date('2026-12-31T08:00:00.000Z'),
    ...extra,
  });
}

export function spyVaultRead(app: App) {
  return vi.spyOn(app.vault, 'read');
}
