import { mkdirSync, mkdtempSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, join } from 'node:path';

import { afterEach, describe, expect, it, vi } from 'vitest';

import { ACPProcess } from '@/acp/core';
import { defaultCliSearchDirs, defaultCliVersionRunner, DSHAdapter } from '@/acp/providers';
import { DEFAULT_GRIND_SETTINGS } from '@/contracts/settings';

const minimalPath = '/usr/bin:/bin:/usr/sbin:/sbin';

describe.skipIf(process.platform === 'win32')('GUI-launched ACP tools', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('runs a real env-node CLI for version checks and direct ACP launches on a minimal PATH', async () => {
    const home = realpathSync(mkdtempSync(join(tmpdir(), 'acp gui ')));
    const bin = join(home, 'Library', 'pnpm');
    const command = join(bin, 'dsh');
    const proc = new ACPProcess({ launch: { command, args: [] } });
    try {
      mkdirSync(bin, { recursive: true });
      symlinkSync(process.execPath, join(bin, 'node'));
      writeFileSync(command, [
        '#!/usr/bin/env node',
        'if (process.env.PATH.split(":")[0] !== __dirname) process.exit(127);',
        'if (process.argv.includes("--version")) console.log("gui-test");',
      ].join('\n'), { mode: 0o755 });
      vi.stubEnv('PATH', minimalPath);
      await expect(defaultCliVersionRunner(command, ['--version'])).resolves.toBe('gui-test');
      const launch = await new DSHAdapter({ homeDir: home }).resolveLaunch({ ...DEFAULT_GRIND_SETTINGS, cliPath: command });
      expect(launch.command).toBe(command);
      const dirs = launch.env?.PATH?.split(delimiter) ?? [];
      expect(dirs[0]).toBe(bin);
      expect(dirs).toEqual([...new Set(dirs)]);
      expect(dirs).toEqual(expect.arrayContaining(minimalPath.split(delimiter)));
      proc.start();
      const exit = await new Promise<number | null>((resolve) => proc.onExit(({ code }) => resolve(code)));
      expect(exit).toBe(0);
      expect(process.env.PATH).toBe(minimalPath);
    } finally {
      await proc.shutdown();
      rmSync(home, { recursive: true, force: true });
    }
  });

  it('includes user shims and orders nvm versions numerically', () => {
    const home = mkdtempSync(join(tmpdir(), 'acp-nvm-'));
    try {
      const nvm = join(home, '.nvm/versions/node');
      for (const version of ['v9.0.0', 'v22.9.0', 'v22.10.0']) mkdirSync(join(nvm, version), { recursive: true });
      const dirs = defaultCliSearchDirs(minimalPath, home, 'darwin');
      expect(dirs.filter((dir) => dir.startsWith(nvm))).toEqual(
        ['v22.10.0', 'v22.9.0', 'v9.0.0'].map((version) => join(nvm, version, 'bin')),
      );
      for (const path of ['.fnm/aliases/default/bin', '.asdf/shims', '.local/share/mise/shims', 'Library/pnpm', '.cargo/bin', '.nodenv/shims']) {
        expect(dirs).toContain(join(home, path));
      }
    } finally {
      rmSync(home, { recursive: true, force: true });
    }
  });
});
