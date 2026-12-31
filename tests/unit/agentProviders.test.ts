import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import type { SessionConfigOption } from '@agentclientprotocol/sdk';
import { createFakeExecutable, CustomAcpServer } from '@test/fakes/ProviderTestServer';
import { SecretStorage as MockSecretStorage } from '@test/obsidian/mock';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  AGENT_SECRET_STORAGE_IDS,
  AgentProviderRegistry,
  AgentUnauthenticatedError,
  assertCourseWorkspaceCwd,
  BackendUnavailableError,
  buildInstructionPlan,
  buildProviderSecretEnv,
  classifyProviderIssue,
  ClaudeACPAdapter,
  CodexACPAdapter,
  createVaultSessionBindingStore,
  DSHAdapter,
  findModelSelectOption,
  GenericACPAdapter,
  hasBackendSecret,
  isModelInCatalog,
  listSessionModels,
  ModelUnavailableError,
  normalizeProviderError,
  parseDshModelRoute,
  probeCliVersion,
  probeProviderHealth,
  readSessionConfigOptions,
  resolveCliBinary,
  resolveCourseAgentWorkspaceDir,
  writeBackendSecret,
} from '@/acp/providers';
import type { ACPInitializeResponse, ACPSession, SessionBinding } from '@/contracts/agent';
import { GrindError } from '@/contracts/errors';
import { asAcpSessionId, asCourseId } from '@/contracts/ids';
import { CourseAgentBindingSchema, createVaultPaths } from '@/contracts/paths';
import { DEFAULT_GRIND_SETTINGS, type GrindSettings } from '@/contracts/settings';

const cleanups: Array<() => void | Promise<void>> = [];

afterEach(async () => {
  for (const cleanup of cleanups.splice(0).reverse()) {
    await cleanup();
  }
});

function tempDir(label: string): string {
  const dir = mkdtempSync(join(tmpdir(), `grind-t23-${label}-`));
  cleanups.push(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

function isolatedAdapterOptions(binDir?: string, storage?: MockSecretStorage) {
  const homeDir = tempDir('home');
  return {
    envPath: '',
    homeDir,
    extraSearchDirs: binDir ? [binDir] : [],
    ...(storage ? { secretStorage: storage } : {}),
  };
}

function settingsFor(patch: Partial<GrindSettings>): GrindSettings {
  return { ...DEFAULT_GRIND_SETTINGS, customArgs: [...DEFAULT_GRIND_SETTINGS.customArgs], ...patch };
}

function makeMockSession(initialOptions: readonly SessionConfigOption[], rejectModel = false): ACPSession & { configOptionList: SessionConfigOption[] } {
  const options = initialOptions.map((o) => structuredClone(o));
  return {
    courseId: asCourseId('unit-course'),
    acpSessionId: asAcpSessionId('native-1'),
    agentId: 'test',
    state: 'idle',
    get configOptionList() {
      return options;
    },
    prompt: async () => ({ stopReason: 'end_turn' as const }),
    cancel: async () => undefined,
    close: async () => undefined,
    setConfigOption: async (configId: string, value: string | boolean) => {
      if (rejectModel && configId === 'model') {
        throw new GrindError('validation', `Invalid params: unknown model option: ${String(value)}`);
      }
      const idx = options.findIndex((o) => o.id === configId);
      if (idx === -1) throw new GrindError('validation', `unknown config ${configId}`);
      const target = options[idx];
      if (target && target.type === 'select' && typeof value === 'string') {
        options[idx] = { ...target, currentValue: value };
      }
      return [...options];
    },
  };
}

function currentSelectValue(session: ACPSession & { configOptionList: SessionConfigOption[] }, id: string): string | undefined {
  const option = session.configOptionList.find((o) => o.id === id);
  return option && option.type === 'select' ? option.currentValue : undefined;
}

const dshInitResponse: ACPInitializeResponse = {
  protocolVersion: 1,
  agentInfo: { name: 'deepseek-harness-acp', version: '0.0.1' },
  agentCapabilities: {
    mcpCapabilities: { http: true },
    promptCapabilities: { image: false, audio: false, embeddedContext: false },
    sessionCapabilities: { close: {}, list: {}, resume: {} },
  },
  authMethods: [],
};

describe('CLI detection and custom path boundaries', () => {
  it('expands ~ and quotes, resolves executable files on search dirs and rejects non-executables', async () => {
    const homeDir = tempDir('expand');
    const localBin = join(homeDir, '.local', 'bin');
    mkdirSync(localBin, { recursive: true });
    const dshBin = createFakeExecutable(localBin, 'dsh', 'dsh 0.4.0-rc.1');
    const nonExec = join(localBin, 'not-exec');
    writeFileSync(nonExec, '#!/bin/sh\n', { mode: 0o644 });

    const adapter = new DSHAdapter({ ...isolatedAdapterOptions(), homeDir });
    const expanded = adapter.detectCli(settingsFor({ cliPath: `'~/.local/bin/dsh'` }));
    expect(expanded.available).toBe(true);
    expect(expanded.command).toBe(dshBin);

    const missing = adapter.detectCli(settingsFor({ cliPath: join(homeDir, 'missing', 'dsh') }));
    expect(missing.available).toBe(false);
    expect(missing.issue?.code).toBe('agent_unavailable');
    await expect(adapter.resolveLaunch(settingsFor({ cliPath: nonExec }))).rejects.toBeInstanceOf(BackendUnavailableError);
  });

  it('never auto-installs missing Claude or Codex adapters and distinguishes codex from codex-acp', async () => {
    const binDir = tempDir('bin');
    createFakeExecutable(binDir, 'codex');

    const claude = new ClaudeACPAdapter(isolatedAdapterOptions(binDir));
    await expect(claude.resolveLaunch(settingsFor({ backend: 'claude' }))).rejects.toThrowError(/不会自动下载或安装 CLI/);

    const codex = new CodexACPAdapter(isolatedAdapterOptions(binDir));
    const detection = codex.detectCli(settingsFor({ backend: 'codex' }));
    expect(detection.available).toBe(false);
    expect(detection.binaryName).toBe('codex-acp');
    await expect(codex.resolveLaunch(settingsFor({ backend: 'codex' }))).rejects.toMatchObject({ code: 'agent_unavailable' });
  });

  it('resolves bare command names from search directories without shell strings', () => {
    const binDir = tempDir('bare');
    const agentBin = createFakeExecutable(binDir, 'my-acp-agent');
    const resolution = resolveCliBinary({
      binaryNames: ['my-acp-agent'],
      cliPath: 'my-acp-agent',
      extraSearchDirs: [binDir],
      envPath: '',
      homeDir: tempDir('empty-home'),
    });
    expect(resolution).toMatchObject({ command: agentBin, source: 'custom-path' });
  });

  it('runs --version through direct execFile (no shell) on fake CLI scripts', async () => {
    const dir = tempDir('version');
    const script = createFakeExecutable(dir, 'fake-acp', 'fake-acp 2.3.4');
    expect(await probeCliVersion(script)).toBe('fake-acp 2.3.4');
    expect(await probeCliVersion(join(dir, 'missing'))).toBeNull();
  });
});

describe('SecretStorage key isolation and provider env mapping', () => {
  it('uses only valid SecretStorage ids and maps env per backend', () => {
    const storage = new MockSecretStorage();
    const dsh = new DSHAdapter(isolatedAdapterOptions(undefined, storage));
    expect(buildProviderSecretEnv('dsh', storage)).toEqual({});
    writeBackendSecret(storage, 'dsh', 'sk-dsh-secret-value-123456');
    expect(buildProviderSecretEnv('dsh', storage)).toEqual({ DEEPSEEK_API_KEY: 'sk-dsh-secret-value-123456' });

    writeBackendSecret(storage, 'claude', 'sk-ant-key-123456789');
    writeBackendSecret(storage, 'codex', 'sk-openai-key-123456');
    expect(buildProviderSecretEnv('claude', storage)).toEqual({ ANTHROPIC_API_KEY: 'sk-ant-key-123456789' });
    expect(buildProviderSecretEnv('codex', storage)).toEqual({ OPENAI_API_KEY: 'sk-openai-key-123456' });
    expect(buildProviderSecretEnv('custom', storage)).toEqual({});

    writeBackendSecret(storage, 'dsh', '   ');
    expect(hasBackendSecret(storage, 'dsh')).toBe(false);

    const legacy = new MockSecretStorage();
    legacy.setSecret('dsh-api-key', 'sk-legacy-dsh-secret');
    expect(buildProviderSecretEnv('dsh', legacy).DEEPSEEK_API_KEY).toBe('sk-legacy-dsh-secret');

    for (const id of Object.values(AGENT_SECRET_STORAGE_IDS)) {
      expect(id).toMatch(/^[a-z0-9-]+$/);
    }
    expect(dsh).toBeDefined();
  });

  it('injects provider secrets via launch env only for that provider, never into args or generic env', async () => {
    const binDir = tempDir('secret-launch');
    const dshBin = createFakeExecutable(binDir, 'dsh');
    const storage = new MockSecretStorage();
    storage.setSecret(AGENT_SECRET_STORAGE_IDS.deepseekApiKey, 'sk-live-dsh-987654321');
    const adapter = new DSHAdapter(isolatedAdapterOptions(binDir, storage));
    const launch = await adapter.resolveLaunch(settingsFor({ backend: 'dsh', cliPath: dshBin }));
    expect(launch.command).toBe(dshBin);
    expect(launch.args).toEqual(['--profile', 'acp']);
    expect(launch.cwd).toBeUndefined();
    expect(launch.env?.DEEPSEEK_API_KEY).toBe('sk-live-dsh-987654321');
    expect(JSON.stringify(launch.args)).not.toContain('sk-live-dsh');

    const genericBin = createFakeExecutable(binDir, 'custom-agent');
    const generic = new GenericACPAdapter(isolatedAdapterOptions(binDir, storage));
    const genericLaunch = await generic.resolveLaunch(settingsFor({
      backend: 'custom',
      customCommand: genericBin,
      customArgs: ['--acp', 'arg with spaces', 'semi;colon'],
    }));
    expect(genericLaunch).toEqual({ command: genericBin, args: ['--acp', 'arg with spaces', 'semi;colon'] });
    await expect(generic.resolveLaunch(settingsFor({ backend: 'custom', customCommand: '  ' }))).rejects.toMatchObject({ code: 'validation' });
  });
});

describe('Capability matrices against official and negotiated responses', () => {
  it('DSH matches official dsh-acp boundaries and never fabricates load or systemPrompt', () => {
    const dsh = new DSHAdapter();
    const spoofed: ACPInitializeResponse = {
      ...dshInitResponse,
      agentCapabilities: {
        ...dshInitResponse.agentCapabilities!,
        loadSession: true,
        promptCapabilities: { image: true, audio: false, embeddedContext: false },
        _meta: { systemPromptAppend: true },
      },
    };
    expect(dsh.readCapabilities(spoofed)).toMatchObject({
      protocolVersion: 1,
      load: false,
      resume: true,
      list: true,
      close: true,
      images: true,
      systemPromptAppend: false,
      workspaceInstructions: true,
      configOptions: true,
      mcp: { stdio: true, http: true },
    });
  });

  it('DSH negotiated defaults reflect official initialize and enforces ACP v1', () => {
    const dsh = new DSHAdapter();
    expect(dsh.readCapabilities(dshInitResponse)).toMatchObject({ load: false, resume: true, list: true, close: true, images: false, systemPromptAppend: false });
    expect(() => dsh.readCapabilities({ ...dshInitResponse, protocolVersion: 2 })).toThrowError(GrindError);
  });

function sessionCapsInit(sessionCaps: Record<string, unknown>, meta?: Record<string, unknown>): ACPInitializeResponse {
  const extraCaps: Record<string, unknown> = { sessionCapabilities: sessionCaps };
  return {
    protocolVersion: 1,
    agentCapabilities: {
      ...(meta ? { _meta: meta } : {}),
      ...extraCaps,
    },
  };
}

  it('Claude/Codex/Generic read sessionCapabilities.systemPrompt and options (capable {} and override variants)', () => {
    for (const systemPromptCap of [{}, { mode: { override: {} } }]) {
      const response = sessionCapsInit(
        { resume: {}, close: {}, list: {}, systemPrompt: systemPromptCap, options: {} },
        { workspaceInstructions: false },
      );
      response.agentCapabilities = {
        ...response.agentCapabilities,
        loadSession: true,
        mcpCapabilities: { http: false },
        promptCapabilities: { image: true },
      };
      for (const adapter of [new ClaudeACPAdapter(), new CodexACPAdapter(), new GenericACPAdapter()]) {
        const caps = adapter.readCapabilities(response);
        expect(caps.systemPromptAppend).toBe(true);
        expect(caps.configOptions).toBe(true);
        expect(caps.load).toBe(true);
        expect(caps.resume).toBe(true);
        expect(caps.close).toBe(true);
        expect(caps.images).toBe(true);
        // workspaceInstructions is local desktop fallback policy, never a negotiated _meta flag.
        expect(caps.workspaceInstructions).toBe(true);
      }
    }
  });

  it('Claude/Codex/Generic report false when systemPrompt or options are omitted or null and never fall back to _meta', () => {
    const withoutSystemPrompt = sessionCapsInit(
      { resume: {}, options: {}, systemPrompt: null },
      { systemPromptAppend: true, configOptions: true, workspaceInstructions: false },
    );
    const withoutOptions = sessionCapsInit({ resume: {}, systemPrompt: {} });
    const emptySessionCaps = sessionCapsInit({}, { systemPromptAppend: true, configOptions: true });

    const claudeWithoutSp = new ClaudeACPAdapter().readCapabilities(withoutSystemPrompt);
    expect(claudeWithoutSp.systemPromptAppend).toBe(false);
    expect(claudeWithoutSp.configOptions).toBe(true);
    expect(claudeWithoutSp.workspaceInstructions).toBe(true);

    const codexWithoutOpts = new CodexACPAdapter().readCapabilities(withoutOptions);
    expect(codexWithoutOpts.systemPromptAppend).toBe(true);
    expect(codexWithoutOpts.configOptions).toBe(false);

    expect(new GenericACPAdapter().readCapabilities(emptySessionCaps)).toMatchObject({
      systemPromptAppend: false,
      configOptions: false,
      workspaceInstructions: true,
    });
    expect(new ClaudeACPAdapter().readCapabilities({ protocolVersion: 1 })).toMatchObject({
      systemPromptAppend: false,
      configOptions: false,
      load: false,
      resume: false,
    });
  });

  it('prepareInstructions picks systemPrompt, CLAUDE.md, AGENTS.md or first-prompt by capabilities', async () => {
    const context = { courseId: asCourseId('c-instr'), workspaceDir: '/tmp/ws-instr', locale: 'zh' as const, protocolText: '自定义教学协议' };
    const dsh = new DSHAdapter();
    dsh.readCapabilities(dshInitResponse);
    const dshPlan = await dsh.prepareInstructions(context);
    expect(dshPlan.workspaceInstructions?.relativePath).toBe('AGENTS.md');
    expect(dshPlan.workspaceInstructions?.content).toContain('自定义教学协议');
    expect(dshPlan.workspaceInstructions?.content).toContain('请使用中文');

    const claude = new ClaudeACPAdapter();
    expect((await claude.prepareInstructions({ ...context, locale: 'en' })).workspaceInstructions?.relativePath).toBe('CLAUDE.md');
    claude.readCapabilities(sessionCapsInit({ systemPrompt: {} }));
    const claudePlan = await claude.prepareInstructions({ ...context, locale: 'en' });
    expect(claudePlan.systemPromptAppend).toContain('自定义教学协议');
    expect(claudePlan.workspaceInstructions).toBeUndefined();

    const fallback = buildInstructionPlan(
      { ...dsh.readCapabilities(dshInitResponse), systemPromptAppend: false, workspaceInstructions: false },
      context,
      'AGENTS.md',
    );
    expect(fallback.initialPromptPrefix).toContain('自定义教学协议');
  });
});

describe('Model and reasoning effort selection', () => {
  it('maps DSH model names/routes to JSON tuple config values accepted by strict DSH validation', async () => {
    const server = new CustomAcpServer({ groupedDshModels: true, reasoningValues: ['off', 'low', 'high', 'max'] });
    const session = makeMockSession(server.makeSessionOptions());
    // Simulate strict DSH server-side validation of opaque tuple values.
    const strictSession: typeof session = {
      ...session,
      get configOptionList() {
        return session.configOptionList;
      },
      setConfigOption: async (configId, value) => {
        const opt = findModelSelectOption(session.configOptionList);
        if (configId === 'model' && typeof value === 'string') {
          const valid = JSON.stringify(['deepseek-official', 'deepseek-v4-flash']) === value || JSON.stringify(['deepseek-account', 'deepseek-v4-pro']) === value;
          if (!valid) throw new GrindError('validation', `Invalid params: unknown model option: ${value}`);
        }
        void opt;
        return session.setConfigOption(configId, value);
      },
    };
    const dsh = new DSHAdapter();
    await dsh.selectModel(strictSession, { modelId: 'deepseek-v4-pro', thoughtLevel: 'low' });
    expect(currentSelectValue(session, 'model')).toBe('["deepseek-account","deepseek-v4-pro"]');

    await dsh.selectModel(session, { modelId: 'deepseek-official/deepseek-v4-flash' });
    expect(currentSelectValue(session, 'model')).toBe('["deepseek-official","deepseek-v4-flash"]');
    expect(parseDshModelRoute('["a","b"]')).toEqual({ provider: 'a', model: 'b' });
    expect(readSessionConfigOptions(session)).toHaveLength(2);
  });

  it('handles default effort when provider-default empty value exists or is absent, and reports unsupported effort', async () => {
    const server = new CustomAcpServer({ reasoningValues: ['low', 'high'], includeProviderDefaultEffort: true });
    const session = makeMockSession(server.makeSessionOptions());
    const codex = new CodexACPAdapter();
    await codex.selectModel(session, { modelId: 'model-b', thoughtLevel: 'default' });
    expect(currentSelectValue(session, 'reasoning_effort')).toBe('');
    await expect(codex.selectModel(session, { modelId: 'model-b', thoughtLevel: 'high' })).resolves.toBeUndefined();

    const noDefault = makeMockSession(new CustomAcpServer({ reasoningValues: ['low', 'max'] }).makeSessionOptions());
    await new DSHAdapter().selectModel(noDefault, { modelId: 'model-a', thoughtLevel: 'default' });
    await expect(new DSHAdapter().selectModel(noDefault, { modelId: '', thoughtLevel: 'medium' })).rejects.toMatchObject({ code: 'unsupported_capability' });
  });

  it('wraps backend unknown model errors into ModelUnavailableError and validates catalog staleness', async () => {
    const server = new CustomAcpServer({ groupedDshModels: true });
    const session = makeMockSession(server.makeSessionOptions(), true);
    const dsh = new DSHAdapter();
    await expect(dsh.selectModel(session, { modelId: 'ghost-model' })).rejects.toBeInstanceOf(ModelUnavailableError);
    await expect(dsh.selectModel(session, { modelId: 'ghost-model' })).rejects.toMatchObject({ details: { providerIssue: 'model-unavailable' } });

    const catalog = listSessionModels(server.makeSessionOptions(), 'dsh');
    expect(isModelInCatalog('deepseek-v4-flash', catalog, 'dsh')).toBe(true);
    expect(isModelInCatalog('retired-model-9', catalog, 'dsh')).toBe(false);
  });

  it('supports model category ids and thought_level reasoning options (Claude/Codex style)', async () => {
    const options: SessionConfigOption[] = [
      { id: 'model_selector', name: 'Model', category: 'model', type: 'select', currentValue: 'sonnet', options: [{ value: 'sonnet', name: 'Sonnet' }, { value: 'opus', name: 'Opus' }] },
      { id: 'effort', name: 'Effort', category: 'thought_level', type: 'select', currentValue: 'low', options: [{ value: 'low', name: 'Low' }, { value: 'high', name: 'High' }] },
    ];
    const session = makeMockSession(options);
    await new ClaudeACPAdapter().selectModel(session, { modelId: 'opus', thoughtLevel: 'high' });
    expect(currentSelectValue(session, 'model_selector')).toBe('opus');
    expect(currentSelectValue(session, 'effort')).toBe('high');
  });

  it('registry maps every AgentBackendKind to its dedicated adapter', () => {
    const registry = new AgentProviderRegistry(isolatedAdapterOptions());
    expect(registry.get('dsh')).toBeInstanceOf(DSHAdapter);
    expect(registry.get('claude')).toBeInstanceOf(ClaudeACPAdapter);
    expect(registry.get('codex')).toBeInstanceOf(CodexACPAdapter);
    expect(registry.get('custom')).toBeInstanceOf(GenericACPAdapter);
  });
});

describe('Native error classification and secret redaction', () => {
  it('classifies unavailable, unauthenticated and model-unavailable and redacts sk- secrets', () => {
    expect(classifyProviderIssue(new Error('spawn dsh ENOENT'))).toBe('unavailable');
    expect(classifyProviderIssue(new Error('401 unauthorized: invalid api key sk-1234567890abcdef'))).toBe('unauthenticated');
    expect(classifyProviderIssue(new Error('Invalid params: unknown model option: foo'))).toBe('model-unavailable');

    const normalized = normalizeProviderError(new Error('authentication failed apiKey=sk-abcdefghijklmnop1234'), 'DSH');
    expect(normalized).toBeInstanceOf(AgentUnauthenticatedError);
    expect(normalized.message).not.toContain('sk-abcdefghijklmnop1234');
  });
});

describe('Binding stores and cwd guards', () => {
  it('round-trips CourseAgentBinding schema strictly without extra keys or secrets', async () => {
    const repo = fakeVaultBindingRepo();
    const store = createVaultSessionBindingStore(repo);
    const courseId = asCourseId('course-bind-1');
    const binding: SessionBinding = {
      courseId,
      agentId: 'dsh',
      acpSessionId: asAcpSessionId('native-uuid-1'),
      model: 'deepseek-v4-flash',
      effort: 'high',
    };
    await store.set(binding);
    expect(await store.get(courseId)).toEqual(binding);
    expect(CourseAgentBindingSchema.safeParse(repo.records.get(courseId)?.value).success).toBe(true);

    await store.delete?.(courseId);
    expect(await store.get(courseId)).toBeNull();
  });

  it('rejects Vault root and relative cwd and computes dedicated workspaces/<courseId> dir', () => {
    const vaultAbs = '/Users/test/Vault';
    expect(() => assertCourseWorkspaceCwd(vaultAbs, vaultAbs)).toThrowError(GrindError);
    expect(() => assertCourseWorkspaceCwd('/')).toThrowError(GrindError);
    expect(() => assertCourseWorkspaceCwd('relative/path', vaultAbs)).toThrowError(GrindError);
    const paths = createVaultPaths('DSH-Grind');
    const courseId = asCourseId('course-ws');
    expect(resolveCourseAgentWorkspaceDir(vaultAbs, 'DSH-Grind', courseId)).toBe(join(vaultAbs, paths.workspaceDir(courseId)));
  });
});

function fakeVaultBindingRepo() {
  const records = new Map<string, { value: ReturnType<typeof CourseAgentBindingSchema.parse>; revision: number }>();
  return {
    records,
    async load(courseId: ReturnType<typeof asCourseId>) {
      const found = records.get(courseId);
      return found ? { value: found.value, revision: found.revision } : null;
    },
    async save(courseId: ReturnType<typeof asCourseId>, value: ReturnType<typeof CourseAgentBindingSchema.parse>, expectedRevision: number | null) {
      const current = records.get(courseId);
      if ((current?.revision ?? null) !== expectedRevision) throw new GrindError('revision_conflict', 'conflict');
      const next = { value: structuredClone(value), revision: (current?.revision ?? 0) + 1 };
      records.set(courseId, next);
      return { value: next.value, revision: next.revision };
    },
    async delete(courseId: ReturnType<typeof asCourseId>) {
      records.delete(courseId);
    },
  };
}

describe('probeProviderHealth native states', () => {
  it('reports unavailable without spawning when adapter binary is absent', async () => {
    const adapter = new ClaudeACPAdapter(isolatedAdapterOptions());
    const factory = vi.fn();
    const health = await probeProviderHealth({
      adapter,
      settings: settingsFor({ backend: 'claude' }),
      transportFactory: factory,
    });
    expect(health.state).toBe('unavailable');
    expect(factory).not.toHaveBeenCalled();
  });

  it('reports unauthenticated for codex when codex CLI is not logged in and no OPENAI_API_KEY secret exists', async () => {
    const binDir = tempDir('codex-auth');
    createFakeExecutable(binDir, 'codex');
    createFakeExecutable(binDir, 'codex-acp');
    const adapter = new CodexACPAdapter(isolatedAdapterOptions(binDir));
    const health = await probeProviderHealth({
      adapter,
      settings: settingsFor({ backend: 'codex' }),
      codexLoginRunner: async () => ({ loggedIn: false, detail: 'Not logged in' }),
    });
    expect(health.state).toBe('unauthenticated');
    expect(health.hint).toBeTruthy();
  });

  it('deep probe verifies real ACP session config, closes temp session and maps model/auth failures', async () => {
    const goodServer = new CustomAcpServer({ groupedDshModels: true });
    cleanups.push(() => goodServer.closeAll());
    const binDir = tempDir('deep-probe-bin');
    createFakeExecutable(binDir, 'dsh');
    const storage = new MockSecretStorage();

    const okHealth = await probeProviderHealth({
      adapter: new DSHAdapter(isolatedAdapterOptions(binDir, storage)),
      settings: settingsFor({ backend: 'dsh', model: 'deepseek-v4-pro' }),
      deep: true,
      transportFactory: () => goodServer.transportFactory()(),
    });
    expect(okHealth.state).toBe('ready');
    expect(okHealth.models?.length).toBe(3);
    expect(okHealth.capabilities?.load).toBe(false);
    expect(goodServer.closedIds.length).toBe(1);

    const badModelServer = new CustomAcpServer({ groupedDshModels: true });
    cleanups.push(() => badModelServer.closeAll());
    const badModel = await probeProviderHealth({
      adapter: new DSHAdapter(isolatedAdapterOptions(binDir, storage)),
      settings: settingsFor({ backend: 'dsh', model: 'deepseek-v1-retired' }),
      deep: true,
      transportFactory: () => badModelServer.transportFactory()(),
    });
    expect(badModel.state).toBe('model-unavailable');
    expect(badModel.models?.length).toBe(3);

    const authServer = new CustomAcpServer({ failNewMessage: 'Authentication required', failNewCode: -32000 });
    cleanups.push(() => authServer.closeAll());
    const authHealth = await probeProviderHealth({
      adapter: new DSHAdapter(isolatedAdapterOptions(binDir, storage)),
      settings: settingsFor({ backend: 'dsh', model: '' }),
      deep: true,
      transportFactory: () => authServer.transportFactory()(),
    });
    expect(authHealth.state).toBe('unauthenticated');
  });
});
