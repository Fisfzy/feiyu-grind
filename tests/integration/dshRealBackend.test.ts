import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import {
  CourseAgentSessionService,
  DSHAdapter,
  findBinaryInDirs,
  probeProviderHealth,
  resolveCourseAgentWorkspaceDir,
} from '@/acp/providers';
import { asCourseId } from '@/contracts/ids';
import { DEFAULT_GRIND_SETTINGS } from '@/contracts/settings';

const homeDir = homedir();
const realDsh = findBinaryInDirs(['dsh'], [
  join(homeDir, '.local', 'bin'),
  '/opt/homebrew/bin',
  '/usr/local/bin',
]);
const hasDshAcp = Boolean(realDsh && existsSync(join(homeDir, '.dsh', 'profiles', 'acp')));

const cleanups: Array<() => void | Promise<void>> = [];

afterEach(async () => {
  for (const cleanup of cleanups.splice(0).reverse()) {
    await cleanup();
  }
});

function tempDir(label: string): string {
  const dir = mkdtempSync(join(tmpdir(), `grind-real-dsh-${label}-`));
  cleanups.push(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

describe('Official DSH ACP real control-plane verification (no billable model prompt sent)', () => {
  it.skipIf(!hasDshAcp)('detects installed dsh, runs real ACP initialize/session/new/close and verifies official capabilities', async () => {
    const adapter = new DSHAdapter();
    const settings = { ...DEFAULT_GRIND_SETTINGS, backend: 'dsh' as const, cliPath: realDsh ?? '', model: '' };
    const detection = adapter.detectCli(settings);
    expect(detection.available).toBe(true);
    expect(detection.command).toBe(realDsh);

    const health = await probeProviderHealth({ adapter, settings, deep: true });
    expect(health.state).toBe('ready');
    expect(health.capabilities).toMatchObject({
      protocolVersion: 1,
      load: false,
      resume: true,
      list: true,
      close: true,
      systemPromptAppend: false,
      workspaceInstructions: true,
      configOptions: true,
      mcp: { stdio: true, http: true },
    });
    expect((health.models?.length ?? 0) > 0).toBe(true);
  }, 60_000);

  it.skipIf(!hasDshAcp)('opens real DSH course session in dedicated workspace, maps model name to tuple and selects effort', async () => {
    const vaultBase = tempDir('dsh-vault');
    const vaultDataRoot = join(vaultBase, 'DSH-Grind');
    const settings = {
      ...DEFAULT_GRIND_SETTINGS,
      backend: 'dsh' as const,
      cliPath: realDsh ?? '',
      model: 'deepseek-v4-flash',
      effort: 'low' as const,
    };
    const service = new CourseAgentSessionService({
      adapter: new DSHAdapter(),
      getSettings: () => settings,
      vaultRootAbsolutePath: vaultDataRoot,
      timeouts: { initializeTimeoutMs: 45_000, requestTimeoutMs: 45_000 },
    });
    cleanups.push(() => service.dispose());

    const courseId = asCourseId('real-dsh-t23');
    const workspaceDir = resolveCourseAgentWorkspaceDir(vaultBase, 'DSH-Grind', courseId);
    const session = await service.openCourseSession({ courseId, workspaceDir, mcpServers: [] });
    expect(session.state).toBe('idle');
    expect(session.acpSessionId.length).toBeGreaterThan(10);

    const options = (session as unknown as { configOptionList?: readonly { id: string; currentValue?: string }[] }).configOptionList ?? [];
    const modelOpt = options.find((o) => o.id === 'model');
    expect(String(modelOpt?.currentValue)).toContain('deepseek-v4-flash');
    expect(existsSync(join(workspaceDir, 'AGENTS.md'))).toBe(true);
    expect(readFileSync(join(workspaceDir, 'AGENTS.md'), 'utf8')).toContain(String(courseId));

    const persisted = await service.getPersistedBinding(courseId);
    expect(persisted).toMatchObject({ agentId: 'dsh', model: 'deepseek-v4-flash', effort: 'low' });
    await service.closeCourseSession(courseId);
    expect(service.getSession(courseId)).toBeUndefined();
  }, 90_000);
});
