import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

import type { Stream } from '@agentclientprotocol/sdk';
import { promptTextOf } from '@test/fakes/FakeACPAgent';
import { CustomAcpServer } from '@test/fakes/ProviderTestServer';
import type { App } from 'obsidian';
import { afterEach, describe, expect, it } from 'vitest';

import {
  ClaudeACPAdapter,
  CourseAgentSessionService,
  createModelDomainController,
  createVaultSessionBindingStore,
  GenericACPAdapter,
  MemorySessionBindingStore,
  ModelUnavailableError,
  resolveCourseAgentWorkspaceDir,
  type SessionBindingStore,
} from '@/acp/providers';
import type { ModelSelection, SessionBinding } from '@/contracts/agent';
import { GrindError } from '@/contracts/errors';
import { asAcpSessionId, asCourseId } from '@/contracts/ids';
import { createVaultPaths } from '@/contracts/paths';
import { DEFAULT_GRIND_SETTINGS, type GrindSettings } from '@/contracts/settings';
import { VaultAgentBindingRepository } from '@/platform/vault/VaultExtendedRepositories';

import { makeMockApp, rawVault } from '../unit/vault/testUtils';

const cleanups: Array<() => void | Promise<void>> = [];

afterEach(async () => {
  for (const cleanup of cleanups.splice(0).reverse()) {
    await cleanup();
  }
});

function tempDir(label: string): string {
  const dir = mkdtempSync(join(tmpdir(), `grind-t23-int-${label}-`));
  cleanups.push(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

function makeSettings(patch: Partial<GrindSettings> = {}): GrindSettings {
  return {
    ...DEFAULT_GRIND_SETTINGS,
    customCommand: process.execPath,
    customArgs: [...DEFAULT_GRIND_SETTINGS.customArgs],
    ...patch,
  };
}

function buildServerService(options: {
  readonly server: CustomAcpServer;
  readonly settings: GrindSettings;
  readonly store?: SessionBindingStore;
  readonly vaultRootAbs: string;
}) {
  const service = new CourseAgentSessionService({
    adapter: new GenericACPAdapter({ extraSearchDirs: [] }),
    getSettings: () => options.settings,
    vaultRootAbsolutePath: options.vaultRootAbs,
    bindingStore: options.store ?? new MemorySessionBindingStore(),
    transportFactory: () => options.server.transportFactory()(),
  });
  cleanups.push(() => service.dispose());
  return service;
}

function recordingServerTransport(server: CustomAcpServer, sentSessionNew: Record<string, unknown>[]) {
  return () => {
    const base = server.transportFactory()();
    const stream: Stream = {
      readable: base.stream.readable,
      writable: new WritableStream({
        write: async (msg) => {
          const rec = msg as unknown as Record<string, unknown>;
          if (rec.method === 'session/new') sentSessionNew.push(structuredClone(rec));
          const writer = base.stream.writable.getWriter();
          try {
            await writer.write(msg);
          } finally {
            writer.releaseLock();
          }
        },
      }),
    };
    return { ...base, stream };
  };
}

describe('CourseAgentSessionService over real ACP client/agent streams', () => {
  it('writes AGENTS.md into per-course workspace, rejects Vault root cwd, and persists binding + model domain', async () => {
    const server = new CustomAcpServer({ flatModels: ['model-a', 'model-b'] });
    cleanups.push(() => server.closeAll());
    const vaultBase = tempDir('vault-base');
    const vaultDataRootAbs = join(vaultBase, 'DSH-Grind');
    const settings = makeSettings({ model: 'model-b', effort: 'high', vaultRoot: 'DSH-Grind' });
    const store = new MemorySessionBindingStore();
    const service = buildServerService({ server, settings, store, vaultRootAbs: vaultDataRootAbs });

    const courseId = asCourseId('course-int-1');
    await expect(service.openCourseSession({ courseId, workspaceDir: vaultDataRootAbs, mcpServers: [] }))
      .rejects.toMatchObject({ code: 'validation' });
    expect(server.sessionNewRequests.length).toBe(0);

    const workspaceAbs = resolveCourseAgentWorkspaceDir(vaultBase, 'DSH-Grind', courseId);
    expect(workspaceAbs).toBe(join(vaultBase, createVaultPaths('DSH-Grind').workspaceDir(courseId)));
    const session = await service.openCourseSession({
      courseId,
      workspaceDir: workspaceAbs,
      mcpServers: [],
      protocolText: '协议正文-AGENTS',
    });
    expect(session.state).toBe('idle');
    expect(server.sessionNewRequests[0]?.cwd).toBe(workspaceAbs);
    expect(existsSync(join(workspaceAbs, 'AGENTS.md'))).toBe(true);
    expect(readFileSync(join(workspaceAbs, 'AGENTS.md'), 'utf8')).toContain('协议正文-AGENTS');
    expect(server.setConfigCalls).toEqual(expect.arrayContaining([
      { configId: 'model', value: 'model-b' },
      { configId: 'reasoning_effort', value: 'high' },
    ]));

    expect(await store.get(courseId)).toMatchObject({
      courseId,
      agentId: 'custom',
      acpSessionId: session.acpSessionId,
      model: 'model-b',
      effort: 'high',
    });

    const domain = createModelDomainController(service);
    await domain.setModel(courseId, { modelId: 'model-a' } satisfies ModelSelection);
    await domain.setReasoningEffort(courseId, 'low');
    expect(await store.get(courseId)).toMatchObject({ model: 'model-a', effort: 'low' });
    const abort = new AbortController();
    abort.abort();
    await expect(domain.setModel(courseId, { modelId: 'model-b' }, abort.signal)).rejects.toMatchObject({ code: 'cancelled' });
  });

  it('resumes previous native session after connection loss via session/resume and persists Vault agent.json', async () => {
    const server = new CustomAcpServer({ supportsResume: true, supportsLoad: false, flatModels: ['model-a', 'model-b'] });
    cleanups.push(() => server.closeAll());
    const app: App = makeMockApp();
    const repo = new VaultAgentBindingRepository(app);
    cleanups.push(() => repo.dispose());
    const store = createVaultSessionBindingStore(repo);

    const workspaceAbs = tempDir('resume-ws');
    const courseId = asCourseId('course-resume');
    const settings = makeSettings({ model: 'model-b', effort: 'high' });

    const service1 = buildServerService({ server, settings, store, vaultRootAbs: tempDir('vault-guard-1') });
    const first = await service1.openCourseSession({ courseId, workspaceDir: workspaceAbs, mcpServers: [] });
    const firstId = first.acpSessionId;

    server.closeAll();

    const service2 = buildServerService({ server, settings, store, vaultRootAbs: tempDir('vault-guard-2') });
    const reconnected = await service2.reconnectCourse(courseId, { workspaceDir: workspaceAbs, mcpServers: [], courseSummary: '已学完第一讲' });
    expect(reconnected.acpSessionId).toBe(firstId);
    expect(server.resumedIds).toContain(firstId);
    expect(server.sessionNewRequests.length).toBe(1);
    expect((await repo.getBinding(courseId))?.acpSessionId).toBe(String(firstId));
    expect(rawVault(app).getFileByPath('DSH-Grind/courses/course-resume/agent.json')).not.toBeNull();
  });

  it('falls back to session/load when resume unsupported and session still persisted on agent', async () => {
    const server = new CustomAcpServer({ supportsResume: false, supportsLoad: true, flatModels: ['model-a'] });
    cleanups.push(() => server.closeAll());
    const workspaceAbs = tempDir('load-ws');
    const courseId = asCourseId('course-load-fallback');
    const settings = makeSettings({ model: '' });
    const store = new MemorySessionBindingStore();

    const service1 = buildServerService({ server, settings, store, vaultRootAbs: tempDir('vg-l1') });
    const first = await service1.openCourseSession({ courseId, workspaceDir: workspaceAbs, mcpServers: [] });
    server.closeAll();

    const service2 = buildServerService({ server, settings, store, vaultRootAbs: tempDir('vg-l2') });
    const recovered = await service2.reconnectCourse(courseId, { workspaceDir: workspaceAbs, mcpServers: [], courseSummary: '兜底摘要' });
    expect(recovered.acpSessionId).toBe(first.acpSessionId);
    expect(server.loadedIds).toContain(first.acpSessionId);
  });

  it('recovers to a fresh session with courseSummary when both resume and load are unsupported', async () => {
    const server = new CustomAcpServer({ supportsResume: false, supportsLoad: false, flatModels: ['model-a'] });
    cleanups.push(() => server.closeAll());
    const workspaceAbs = tempDir('fresh-fallback-ws');
    const courseId = asCourseId('course-fresh-fallback');
    const settings = makeSettings({ model: '' });
    const store = new MemorySessionBindingStore();

    const service1 = buildServerService({ server, settings, store, vaultRootAbs: tempDir('vg-f1') });
    const first = await service1.openCourseSession({ courseId, workspaceDir: workspaceAbs, mcpServers: [] });
    server.closeAll();

    const service2 = buildServerService({ server, settings, store, vaultRootAbs: tempDir('vg-f2') });
    const recovered = await service2.reconnectCourse(courseId, { workspaceDir: workspaceAbs, mcpServers: [], courseSummary: '本地进度摘要XYZ' });
    expect(recovered.acpSessionId).not.toBe(first.acpSessionId);
    await recovered.prompt('继续上课');
    expect(server.promptRequests.length).toBe(1);
    expect(promptTextOf(server.promptRequests[0]?.prompt ?? [])).toContain('本地进度摘要XYZ');
    expect(promptTextOf(server.promptRequests[0]?.prompt ?? [])).toContain('继续上课');
  });

  it('reads sessionCapabilities.systemPrompt over wire and sends official systemPrompt payload on session/new', async () => {
    const systemPromptServer = new CustomAcpServer({
      supportsSystemPrompt: true,
      supportsOptions: true,
      flatModels: ['m1'],
    });
    cleanups.push(() => systemPromptServer.closeAll());
    const workspaceAbs = tempDir('sp-ws');
    const sentNew: Record<string, unknown>[] = [];
    const serviceA = new CourseAgentSessionService({
      adapter: new ClaudeACPAdapter({ extraSearchDirs: [] }),
      getSettings: () => makeSettings({ model: '', cliPath: process.execPath }),
      transportFactory: recordingServerTransport(systemPromptServer, sentNew),
    });
    cleanups.push(() => serviceA.dispose());
    const s = await serviceA.openCourseSession({ courseId: asCourseId('c-sp'), workspaceDir: workspaceAbs, mcpServers: [], protocolText: '官方系统提示协议' });
    expect(s.state).toBe('idle');
    expect(sentNew).toHaveLength(1);
    const params = sentNew[0]?.params as Record<string, unknown>;
    const payload = params.systemPrompt as {
      readonly mode?: unknown;
      readonly content?: readonly { readonly type?: unknown; readonly text?: unknown }[];
    } | undefined;
    expect(payload?.mode).toBe('append');
    expect(payload?.content?.[0]?.type).toBe('text');
    expect(String(payload?.content?.[0]?.text)).toContain('官方系统提示协议');
    expect(payload?.content).toHaveLength(1);
    expect(existsSync(join(workspaceAbs, 'CLAUDE.md'))).toBe(false);

    // Incapable response: no sessionCapabilities.systemPrompt -> local CLAUDE.md fallback and no systemPrompt on session/new.
    const noSystemServer = new CustomAcpServer({ supportsSystemPrompt: false, flatModels: ['m1'] });
    cleanups.push(() => noSystemServer.closeAll());
    const noSystemWorkspace = tempDir('no-sp-ws');
    const sentNoSpNew: Record<string, unknown>[] = [];
    const serviceB = new CourseAgentSessionService({
      adapter: new ClaudeACPAdapter({ extraSearchDirs: [] }),
      getSettings: () => makeSettings({ model: '', cliPath: process.execPath }),
      transportFactory: recordingServerTransport(noSystemServer, sentNoSpNew),
    });
    cleanups.push(() => serviceB.dispose());
    await serviceB.openCourseSession({ courseId: asCourseId('c-no-sp'), workspaceDir: noSystemWorkspace, mcpServers: [] });
    expect(sentNoSpNew).toHaveLength(1);
    expect((sentNoSpNew[0]?.params as Record<string, unknown>).systemPrompt).toBeUndefined();
    expect(existsSync(join(noSystemWorkspace, 'CLAUDE.md'))).toBe(true);
  });

  it('falls back to first-prompt prefix when local workspace file policy is disabled by adapter', async () => {
    class FirstPromptOnlyAdapter extends GenericACPAdapter {
      protected override computeCapabilities(response: import('@/contracts/agent').ACPInitializeResponse) {
        return { ...super.computeCapabilities(response), workspaceInstructions: false };
      }
    }
    const server = new CustomAcpServer({ supportsSystemPrompt: false, flatModels: ['m1'] });
    cleanups.push(() => server.closeAll());
    const serviceB = new CourseAgentSessionService({
      adapter: new FirstPromptOnlyAdapter({ extraSearchDirs: [] }),
      getSettings: () => makeSettings({ model: '' }),
      transportFactory: () => server.transportFactory()(),
    });
    cleanups.push(() => serviceB.dispose());
    const sessionB = await serviceB.openCourseSession({ courseId: asCourseId('c-fp'), workspaceDir: tempDir('fp-ws'), mcpServers: [] });
    await sessionB.prompt('第一问');
    await sessionB.prompt('第二问');
    expect(server.promptRequests).toHaveLength(2);
    expect(promptTextOf(server.promptRequests[0]?.prompt ?? [])).toContain('第一问');
    expect(promptTextOf(server.promptRequests[1]?.prompt ?? [])).toBe('第二问');
  });

  it('cleans up failed sessions and surfaces native model-unavailable health when model is invalid', async () => {
    const server = new CustomAcpServer({ flatModels: ['model-a', 'model-b'] });
    cleanups.push(() => server.closeAll());
    const workspaceAbs = tempDir('invalid-model-ws');
    const service = buildServerService({
      server,
      settings: makeSettings({ model: 'retired-ghost-model' }),
      store: new MemorySessionBindingStore(),
      vaultRootAbs: tempDir('vg-invalid'),
    });
    const courseId = asCourseId('c-invalid-model');
    await expect(service.openCourseSession({ courseId, workspaceDir: workspaceAbs, mcpServers: [] })).rejects.toBeInstanceOf(ModelUnavailableError);
    expect(service.getCourseHealth(courseId)?.state).toBe('model-unavailable');
    expect(server.closedIds.length).toBe(1);
    expect(service.getSession(courseId)).toBeUndefined();
  });

  it('ignores persisted binding from a different backend agentId and starts a fresh session', async () => {
    const server = new CustomAcpServer({ flatModels: ['model-a'] });
    cleanups.push(() => server.closeAll());
    const store = new MemorySessionBindingStore([{
      courseId: asCourseId('c-switch'),
      agentId: 'dsh',
      acpSessionId: asAcpSessionId('dsh-native-id'),
    } satisfies SessionBinding]);
    const service = buildServerService({
      server,
      settings: makeSettings({ model: '' }),
      store,
      vaultRootAbs: tempDir('vg-switch'),
    });
    const session = await service.openCourseSession({ courseId: asCourseId('c-switch'), workspaceDir: tempDir('ws-switch'), mcpServers: [] });
    expect(String(session.acpSessionId)).toBe('srv-session-1');
    expect(server.resumedIds).toEqual([]);
  });

  it('spawns a real child process over stdio via default ACPProcess transport and shuts it down cleanly', async () => {
    const workspaceAbs = tempDir('real-sub-ws');
    const scriptPath = resolve('tests/fakes/fakeAcpSubprocess.mjs');
    const adapter = new GenericACPAdapter({ extraSearchDirs: [] });
    const settings = makeSettings({
      backend: 'custom',
      customCommand: process.execPath,
      customArgs: ['--no-warnings', scriptPath],
      model: '',
      effort: 'default',
    });
    const service = new CourseAgentSessionService({
      adapter,
      getSettings: () => settings,
      vaultRootAbsolutePath: join(tempDir('real-vault'), 'DSH-Grind'),
      timeouts: { initializeTimeoutMs: 10_000, requestTimeoutMs: 10_000 },
    });
    cleanups.push(() => service.dispose());
    const courseId = asCourseId('real-sub-course');
    const session = await service.openCourseSession({ courseId, workspaceDir: workspaceAbs, mcpServers: [] });
    expect(String(session.acpSessionId).startsWith('sub-')).toBe(true);
    expect(service.sessionManager.getProcessPid(courseId)).toBeDefined();
    const reply = await session.prompt('ping from integration');
    expect(reply.stopReason).toBe('end_turn');
    await service.closeCourseSession(courseId);
    expect(service.sessionManager.getProcessPid(courseId)).toBeUndefined();
    expect(existsSync(join(workspaceAbs, 'AGENTS.md'))).toBe(true);
  });

  it('propagates typed GrindError instances for callers', () => {
    const err = new GrindError('validation', 'x');
    expect(GrindError.is(err)).toBe(true);
  });
});
