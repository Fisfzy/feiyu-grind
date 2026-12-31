import { existsSync, mkdirSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

import { findBinaryInDirs } from '@/acp/providers';

import { type GateCBackend, type GateCLoopReport,runGateCLoop } from '../helpers/gateCRunner';

const REAL_ENABLED = process.env.OBSIDSH_GATE_C_REAL === '1';
const selectedBackends = (process.env.OBSIDSH_GATE_C_BACKENDS ?? 'dsh')
  .split(',')
  .map((item) => item.trim())
  .filter((item): item is GateCBackend => item === 'dsh' || item === 'claude' || item === 'codex');

const reportDir = process.env.OBSIDSH_GATE_C_REPORT_DIR ?? join(tmpdir(), 'obsidsh-gate-c-reports');
const vaultRootDir = process.env.OBSIDSH_GATE_C_VAULT_ROOT ?? join(tmpdir(), 'obsidsh-gate-c-vaults');
const mainJsPath = resolve(process.cwd(), 'main.js');

function resolveCli(kind: GateCBackend): string {
  if (kind === 'dsh') {
    const explicit = process.env.OBSIDSH_DSH_CLI;
    const found = explicit ?? findBinaryInDirs(['dsh'], [join(homedir(), '.local', 'bin'), '/opt/homebrew/bin', '/usr/local/bin']);
    if (!found) throw new Error('Real dsh CLI not found');
    return found;
  }
  if (kind === 'codex') {
    const explicit = process.env.OBSIDSH_CODEX_ACP;
    const found = explicit ?? findBinaryInDirs(['codex-acp'], [
      '/tmp/obsidsh-gate-c-tools/node_modules/.bin',
      join(homedir(), '.local', 'bin'),
      '/opt/homebrew/bin',
    ]);
    if (!found) throw new Error('Real codex-acp binary not found');
    return found;
  }
  const explicit = process.env.OBSIDSH_CLAUDE_ACP;
  const found = explicit ?? findBinaryInDirs(['claude-agent-acp', 'claude-code-acp'], [
    '/tmp/obsidsh-gate-c-tools/node_modules/.bin',
    join(homedir(), '.local', 'bin'),
    '/opt/homebrew/bin',
  ]);
  if (!found) throw new Error('Real claude-agent-acp binary not found');
  return found;
}

function configFor(kind: GateCBackend): { cliPath: string; model: string; effort: 'low' | 'default'; expectAuthBlock: boolean } {
  if (kind === 'dsh') {
    return {
      cliPath: resolveCli('dsh'),
      model: process.env.OBSIDSH_DSH_MODEL ?? '["deepseek-account","deepseek-flash"]',
      effort: 'low',
      expectAuthBlock: false,
    };
  }
  if (kind === 'codex') {
    return {
      cliPath: resolveCli('codex'),
      model: process.env.OBSIDSH_CODEX_MODEL ?? 'gpt-6.3-astra',
      effort: 'low',
      expectAuthBlock: false,
    };
  }
  return {
    cliPath: resolveCli('claude'),
    model: process.env.OBSIDSH_CLAUDE_MODEL ?? '',
    effort: 'default',
    expectAuthBlock: process.env.OBSIDSH_CLAUDE_EXPECT_AUTH_BLOCK !== '0',
  };
}

describe('Gate C REAL ACP end-to-end verification (billable model calls; opt-in via OBSIDSH_GATE_C_REAL=1, never fake-substituted)', () => {
  for (const backend of ['dsh', 'codex', 'claude'] as const) {
    const enabled = REAL_ENABLED && selectedBackends.includes(backend);
    it.skipIf(!enabled)(
      `real ${backend} ACP Gate C closed loop (OBSIDSH_GATE_C_REAL=1 opt-in, real model turns)`,
      async () => {
        mkdirSync(reportDir, { recursive: true });
        if (!existsSync(mainJsPath)) throw new Error(`Built main.js missing at ${mainJsPath}; run pnpm build first`);
        const cfg = configFor(backend);
        const vaultDir = join(vaultRootDir, `${backend}-${Date.now()}`);
        const reportPath = join(reportDir, `${backend}.json`);
        const report: GateCLoopReport = await runGateCLoop({
          backend,
          vaultDir,
          cliPath: cfg.cliPath,
          model: cfg.model,
          effort: cfg.effort,
          reportPath,
          mainJsPath,
          expectAuthBlock: cfg.expectAuthBlock,
        });

        if (!report.accepted && backend === 'claude' && cfg.expectAuthBlock) {
          const authText = report.blockedReason ?? '';
          if (!authText.includes('Authentication required') || report.secretsLeaked) {
            throw new Error(`Claude failed for a reason other than expected auth block: ${JSON.stringify(report.stages)}`);
          }
          return;
        }

        if (!report.accepted) {
          throw new Error(`Real ${backend} Gate C loop failed (report at ${reportPath}):\n${JSON.stringify(report.stages.filter((s) => s.status !== 'passed'), null, 2)}`);
        }
        expect(report.accepted).toBe(true);
      },
      1_500_000,
    );
  }
});
