import { readdirSync,readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

function collectTsFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...collectTsFiles(full));
    else if (entry.name.endsWith('.ts')) out.push(full);
  }
  return out;
}

describe('static project and security guards', () => {
  const root = process.cwd();
  const srcFiles = collectTsFiles(resolve(root, 'src'));

  it('has TypeScript production sources and forbids dangerous DOM, native fetch, console and activeLeaf', () => {
    expect(srcFiles.length).toBeGreaterThan(10);
    const patterns: { label: string; pattern: RegExp }[] = [
      { label: 'innerHTML', pattern: /\binnerHTML\b/ },
      { label: 'outerHTML', pattern: /\bouterHTML\b/ },
      { label: 'insertAdjacentHTML', pattern: /\binsertAdjacentHTML\b/ },
      { label: 'eval(', pattern: /\beval\s*\(/ },
      { label: 'native fetch(', pattern: /\bfetch\s*\(/ },
      { label: 'console.*', pattern: /\bconsole\s*\./ },
      { label: 'activeLeaf', pattern: /\bactiveLeaf\b/ },
    ];
    for (const file of srcFiles) {
      const content = readFileSync(file, 'utf8');
      for (const { label, pattern } of patterns) {
        expect(pattern.test(content), `${file} must not contain ${label}`).toBe(false);
      }
    }
  });

  it('locks manifest, package and strict TypeScript baseline settings', () => {
    const manifest = JSON.parse(readFileSync(resolve(root, 'manifest.json'), 'utf8'));
    const versions = JSON.parse(readFileSync(resolve(root, 'versions.json'), 'utf8'));
    const pkg = JSON.parse(readFileSync(resolve(root, 'package.json'), 'utf8'));
    const tsconfig = JSON.parse(readFileSync(resolve(root, 'tsconfig.json'), 'utf8'));

    expect(manifest.id).toBe('feiyu-grind');
    expect(manifest.id).not.toMatch(/obsi|obsidian|plugin$/i);
    expect(manifest.isDesktopOnly).toBe(true);
    expect(manifest.minAppVersion).toBe('1.13.0');
    expect(manifest.version).toBe(pkg.version);
    expect(versions[manifest.version]).toBe(manifest.minAppVersion);
    expect(readFileSync(resolve(root, 'LICENSE'), 'utf8')).toContain('MIT License');
    expect(readFileSync(resolve(root, 'NOTICE'), 'utf8')).toContain('CC BY-NC-SA 4.0');
    expect(pkg.version).toBe('0.1.0');
    expect(pkg.engines.node).toBe('>=24 <25');
    expect(pkg.packageManager.startsWith('pnpm@')).toBe(true);
    for (const script of ['typecheck', 'lint', 'test', 'build']) {
      expect(typeof pkg.scripts[script]).toBe('string');
    }
    expect(pkg.dependencies.zod).toBe('4.6.7');
    expect(pkg.dependencies['@agentclientprotocol/sdk']).toBe('1.4.0');
    expect(pkg.dependencies['@modelcontextprotocol/sdk']).toBe('1.32.1');

    expect(tsconfig.compilerOptions.strict).toBe(true);
    expect(tsconfig.compilerOptions.noUncheckedIndexedAccess).toBe(true);
    expect(tsconfig.compilerOptions.exactOptionalPropertyTypes).toBe(true);
    expect(tsconfig.compilerOptions.noImplicitOverride).toBe(true);
  });
});
