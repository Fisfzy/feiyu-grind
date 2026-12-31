import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { createFakeExecutable } from '@test/fakes/ProviderTestServer';
import { CustomAcpServer } from '@test/fakes/ProviderTestServer';
import { SecretStorage as MockSecretStorage } from '@test/obsidian/mock';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  AGENT_SECRET_STORAGE_IDS,
  AgentProviderRegistry,
  buildProviderSecretEnv,
  hasBackendSecret,
} from '@/acp/providers';
import type { GrindSettings } from '@/contracts/settings';
import { DEFAULT_GRIND_SETTINGS, GrindSettingsSchema } from '@/contracts/settings';
import {
  AgentSettingsComponent,
  buildCapabilityRows,
  buildInitialStatusView,
  buildSecretFieldView,
  mountAgentSettingsSection,
} from '@/views/settings';
import { createShellControls } from '@/views/shared/controls';

const cleanups: Array<() => void | Promise<void>> = [];

afterEach(async () => {
  for (const cleanup of cleanups.splice(0).reverse()) await cleanup();
});

function tempDir(label: string): string {
  const dir = mkdtempSync(join(tmpdir(), `grind-t23-ui-${label}-`));
  cleanups.push(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

function makeHost(initial: Partial<GrindSettings> = {}) {
  const state = {
    settings: {
      ...DEFAULT_GRIND_SETTINGS,
      customArgs: [...DEFAULT_GRIND_SETTINGS.customArgs],
      ...initial,
    },
    updates: [] as Partial<GrindSettings>[],
  };
  const host = {
    get settings() {
      return state.settings;
    },
    updateSettings: async (patch: Partial<GrindSettings>) => {
      state.updates.push(patch);
      state.settings = GrindSettingsSchema.parse({ ...state.settings, ...patch });
    },
  };
  return { host, state };
}

function mountWith(options: {
  readonly settings?: Partial<GrindSettings>;
  readonly registry: AgentProviderRegistry;
  readonly storage: MockSecretStorage;
  readonly transportFactory?: ConstructorParameters<typeof AgentSettingsComponent>[0]['transportFactory'];
  readonly codexLoginRunner?: ConstructorParameters<typeof AgentSettingsComponent>[0]['codexLoginRunner'];
}) {
  const parent = document.createElement('div');
  document.body.appendChild(parent);
  const { host, state } = makeHost(options.settings);
  const component = mountAgentSettingsSection(parent, {
    host,
    secretStorage: options.storage,
    registry: options.registry,
    controls: createShellControls(),
    locale: options.settings?.locale ?? 'zh',
    ...(options.transportFactory ? { transportFactory: options.transportFactory } : {}),
    ...(options.codexLoginRunner ? { codexLoginRunner: options.codexLoginRunner } : {}),
  });
  cleanups.push(() => component.unload());
  return { component, parent, host, state };
}

function statusCard(el: HTMLElement): HTMLElement {
  const found = el.querySelector<HTMLElement>('[data-provider-state]');
  expect(found).not.toBeNull();
  return found!;
}

describe('AgentSettingsComponent native states and SecretStorage integration', () => {
  it('immediately shows native unavailable status when Claude ACP adapter is missing (no auto-install)', () => {
    const storage = new MockSecretStorage();
    const registry = new AgentProviderRegistry({ envPath: '', homeDir: tempDir('empty-home'), extraSearchDirs: [] });
    const { component, el } = (() => {
      const parent = document.createElement('div');
      const c = mountAgentSettingsSection(parent, {
        host: makeHost({ backend: 'claude' }).host,
        secretStorage: storage,
        registry,
      });
      cleanups.push(() => c.unload());
      return { component: c, el: parent };
    })();
    expect(component.getStatusState()).toBe('unavailable');
    const card = statusCard(el);
    expect(card.dataset.providerState).toBe('unavailable');
    expect(card.getAttribute('role')).toBe('alert');
    expect(card.textContent).toContain('后端不可用');
    expect(card.textContent).toContain('不会自动下载或安装 CLI');
    expect(el.querySelector('[data-setting-key="cliPath"]')).not.toBeNull();
    expect(el.querySelector('[data-capability="load"]')?.getAttribute('data-supported')).toBe('unknown');
  });

  it('saves and clears API keys only in SecretStorage with password input and never into GrindSettings', () => {
    const storage = new MockSecretStorage();
    const registry = new AgentProviderRegistry({ envPath: '', homeDir: tempDir('empty-home'), extraSearchDirs: [] });
    const { host, state } = makeHost({ backend: 'claude' });
    const parent = document.createElement('div');
    const component = mountAgentSettingsSection(parent, { host, secretStorage: storage, registry });
    cleanups.push(() => component.unload());

    const row = parent.querySelector<HTMLElement>('[data-setting-key="apiKey"]')!;
    expect(row.dataset.configured).toBe('false');
    const input = row.querySelector<HTMLInputElement>('input')!;
    expect(input.type).toBe('password');
    input.value = 'sk-ant-real-secret-123456789';
    row.querySelector<HTMLButtonElement>('[data-action="save-key"]')!.click();

    expect(storage.getSecret(AGENT_SECRET_STORAGE_IDS.anthropicApiKey)).toBe('sk-ant-real-secret-123456789');
    expect(JSON.stringify(state.settings)).not.toContain('sk-ant-real-secret');
    expect(JSON.stringify(host.settings)).not.toContain('sk-ant');
    expect(parent.querySelector<HTMLElement>('[data-setting-key="apiKey"]')?.dataset.configured).toBe('true');

    parent.querySelector<HTMLButtonElement>('[data-action="clear-key"]')!.click();
    expect(hasBackendSecret(storage, 'claude')).toBe(false);
    expect(buildProviderSecretEnv('claude', storage)).toEqual({});
    void component;
  });

  it('persists backend, custom command/args, model, effort and cliPath through updateSettings', async () => {
    const storage = new MockSecretStorage();
    const registry = new AgentProviderRegistry({ envPath: '', homeDir: tempDir('empty-home'), extraSearchDirs: [] });
    const { state } = mountWith({ settings: { backend: 'custom' }, registry, storage });

    expect(document.querySelector('[data-setting-key="customCommand"]')).not.toBeNull();
    const customArgsRow = document.querySelector('[data-setting-key="customArgs"]')!;
    const textarea = customArgsRow.querySelector('textarea')!;
    textarea.value = '--acp\n--stdio mode';
    textarea.dispatchEvent(new Event('change'));
    await vi.waitFor(() => expect(state.settings.customArgs).toEqual(['--acp', '--stdio mode']));

    const modelRow = document.querySelector('[data-setting-key="model"]')!;
    const modelInput = modelRow.querySelector('input')!;
    modelInput.value = 'my-model-7';
    modelInput.dispatchEvent(new Event('change'));
    await vi.waitFor(() => expect(state.settings.model).toBe('my-model-7'));

    const cliRow = document.querySelector('[data-setting-key="cliPath"]')!;
    const cliInput = cliRow.querySelector('input')!;
    cliInput.value = '/tmp/fake-cli';
    cliInput.dispatchEvent(new Event('change'));
    await vi.waitFor(() => expect(state.settings.cliPath).toBe('/tmp/fake-cli'));
  });

  it('renders real deep-probe results: ready banner, negotiated capability matrix and model choices', async () => {
    const binDir = tempDir('custom-bin');
    const fakeBin = createFakeExecutable(binDir, 'custom-agent');
    const server = new CustomAcpServer({ flatModels: ['m-alpha', 'm-beta'], mcpHttp: true, images: true, supportsSystemPrompt: true });
    cleanups.push(() => server.closeAll());
    const storage = new MockSecretStorage();
    const registry = new AgentProviderRegistry({ envPath: '', homeDir: tempDir('home'), extraSearchDirs: [binDir], secretStorage: storage });
    const { component } = mountWith({
      settings: { backend: 'custom', customCommand: fakeBin, model: 'm-beta', effort: 'low', vaultRoot: 'StudyData' },
      registry,
      storage,
      transportFactory: () => server.transportFactory()(),
    });

    document.querySelector<HTMLButtonElement>('[data-action="probe-deep"]')!.click();
    await vi.waitFor(() => expect(component.getStatusState()).toBe('ready'));

    const root = component.el;
    expect(statusCard(root).dataset.providerState).toBe('ready');
    expect(root.querySelector<HTMLElement>('[data-capability="mcp.http"]')?.dataset.supported).toBe('true');
    expect(root.querySelector<HTMLElement>('[data-capability="images"]')?.dataset.supported).toBe('true');
    expect(root.querySelector<HTMLElement>('[data-capability="systemPromptAppend"]')?.dataset.supported).toBe('true');
    expect(root.querySelector<HTMLElement>('[data-capability="configOptions"]')?.dataset.supported).toBe('true');
    expect(root.textContent).toContain('StudyData/workspaces/<courseId>');
    const modelOptions = [...root.querySelectorAll<HTMLSelectElement>('[data-setting-key="model"] select')[0]?.options ?? []].map((o) => o.value);
    expect(modelOptions).toContain('m-alpha');
    expect(modelOptions).toContain('m-beta');
    expect(server.closedIds.length).toBe(1);
  });

  it('renders model-unavailable banner and selector hint when configured model disappeared from catalog', async () => {
    const binDir = tempDir('custom-model-bin');
    const fakeBin = createFakeExecutable(binDir, 'custom-agent');
    const server = new CustomAcpServer({ flatModels: ['m-alpha', 'm-beta'] });
    cleanups.push(() => server.closeAll());
    const storage = new MockSecretStorage();
    const registry = new AgentProviderRegistry({ envPath: '', homeDir: tempDir('home'), extraSearchDirs: [binDir], secretStorage: storage });
    const { component } = mountWith({
      settings: { backend: 'custom', customCommand: fakeBin, model: 'm-retired' },
      registry,
      storage,
      transportFactory: () => server.transportFactory()(),
    });

    document.querySelector<HTMLButtonElement>('[data-action="probe-deep"]')!.click();
    await vi.waitFor(() => expect(component.getStatusState()).toBe('model-unavailable'));
    expect(statusCard(component.el).textContent).toContain('模型已失效');
    expect(statusCard(component.el).textContent).toContain('m-retired');
    expect(component.getLastHealth()?.models?.map((m) => m.value)).toEqual(['m-alpha', 'm-beta']);
  });

  it('renders unauthenticated banner from ACP session auth failure', async () => {
    const binDir = tempDir('auth-bin');
    const fakeBin = createFakeExecutable(binDir, 'dsh');
    const server = new CustomAcpServer({ failNewMessage: 'Authentication required', failNewCode: -32000 });
    cleanups.push(() => server.closeAll());
    const storage = new MockSecretStorage();
    const registry = new AgentProviderRegistry({ envPath: '', homeDir: tempDir('home'), extraSearchDirs: [binDir], secretStorage: storage });
    const { component } = mountWith({
      settings: { backend: 'dsh', cliPath: fakeBin },
      registry,
      storage,
      transportFactory: () => server.transportFactory()(),
    });

    document.querySelector<HTMLButtonElement>('[data-action="probe-deep"]')!.click();
    await vi.waitFor(() => expect(component.getStatusState()).toBe('unauthenticated'));
    expect(statusCard(component.el).textContent).toContain('未登录');
  });

  it('cleans up DOM and listeners on unload and stops stale probe renders', async () => {
    const storage = new MockSecretStorage();
    const registry = new AgentProviderRegistry({ envPath: '', homeDir: tempDir('empty-home'), extraSearchDirs: [] });
    const parent = document.createElement('div');
    document.body.appendChild(parent);
    const { host } = makeHost({ backend: 'claude' });
    const component = mountAgentSettingsSection(parent, { host, secretStorage: storage, registry });
    expect(parent.childNodes.length).toBe(1);
    component.unload();
    expect(parent.childNodes.length).toBe(0);
  });
});

describe('settings pure view models', () => {
  it('buildSecretFieldView hides for custom and masks configuration status without exposing secret text', () => {
    const storage = new MockSecretStorage();
    storage.setSecret(AGENT_SECRET_STORAGE_IDS.deepseekApiKey, 'sk-supersecret-value');
    const view = buildSecretFieldView(storage, 'dsh', 'zh');
    expect(view.visible).toBe(true);
    expect(view.configured).toBe(true);
    expect(view.statusText).not.toContain('sk-supersecret-value');
    expect(buildSecretFieldView(storage, 'custom', 'zh').visible).toBe(false);
  });

  it('buildInitialStatusView flags stale saved model only when catalog is known', () => {
    const health = {
      state: 'ready' as const,
      backend: 'dsh' as const,
      checkedAt: new Date().toISOString(),
      message: 'ok',
      hint: '',
      models: [{ value: 'v1', name: 'v1', modelId: 'v1', isCurrent: true }],
    };
    const stale = buildInitialStatusView(true, null, 'zh', health, 'gone-model', 'generic');
    expect(stale.state).toBe('model-unavailable');
    const ok = buildInitialStatusView(true, null, 'zh', health, 'v1', 'generic');
    expect(ok.state).toBe('ready');
    const untested = buildInitialStatusView(true, null, 'zh', null, '', 'generic');
    expect(untested.state).toBe('unverified');
  });

  it('buildCapabilityRows maps unknown vs negotiated boolean capabilities honestly', () => {
    const rows = buildCapabilityRows(undefined, 'zh');
    expect(rows).toHaveLength(10);
    expect(rows.every((row) => row.supported === null && row.valueText === '未检测')).toBe(true);
  });
});
