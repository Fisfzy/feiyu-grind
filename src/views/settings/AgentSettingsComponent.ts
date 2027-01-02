import { Component } from 'obsidian';

import {
  probeProviderHealth,
  type ProbeProviderHealthOptions,
  type ProviderHealth,
} from '../../acp/providers/healthProbe';
import type { ModelValueStyle, SessionModelInfo } from '../../acp/providers/modelConfig';
import type { AgentProviderRegistry } from '../../acp/providers/registry';
import { createAgentProviderRegistry } from '../../acp/providers/registry';
import type { SecretStorageLike } from '../../acp/providers/secrets';
import { writeBackendSecret } from '../../acp/providers/secrets';
import type { AgentCapabilities } from '../../contracts/agent';
import type { GrindError } from '../../contracts/errors';
import { toGrindError } from '../../contracts/errors';
import type { AgentBackendKind, GrindLocale, GrindSettings } from '../../contracts/settings';
import { isLocalWhisperUrl, ReasoningEffortSchema } from '../../contracts/settings';
import { probeLocalWhisper } from '../../core/voice/localWhisper';
import type { ShellControlFactory } from '../shared/controls';
import { createShellControls } from '../shared/controls';
import { clearChildren, createDiv, grindClass } from '../shared/dom';
import { AGENT_SETTINGS_TEXT, formatTemplate, type SettingsText } from './messages';
import {
  backendSelectOptions,
  buildCapabilityRows,
  buildInitialStatusView,
  buildSecretFieldView,
  type DisplayProviderState,
  modelOptionLabel,
  selectedCatalogValue,
} from './settingsModel';

export interface AgentSettingsHost {
  readonly settings: GrindSettings;
  updateSettings(patch: Partial<GrindSettings>): Promise<void>;
}

export interface AgentSettingsComponentOptions {
  readonly parent: HTMLElement;
  readonly host: AgentSettingsHost;
  readonly secretStorage: SecretStorageLike;
  readonly registry?: AgentProviderRegistry | undefined;
  readonly controls?: ShellControlFactory | undefined;
  readonly locale?: GrindLocale | undefined;
  readonly probeRunner?: ((options: ProbeProviderHealthOptions) => Promise<ProviderHealth>) | undefined;
  readonly transportFactory?: ProbeProviderHealthOptions['transportFactory'];
  readonly codexLoginRunner?: ProbeProviderHealthOptions['codexLoginRunner'];
  readonly deepProbeCwd?: (() => string | undefined) | undefined;
  readonly vaultRootAbsolutePath?: string | undefined;
  readonly externalModels?: (() => readonly SessionModelInfo[] | undefined) | undefined;
  readonly externalCapabilities?: (() => AgentCapabilities | undefined) | undefined;
}

export class AgentSettingsComponent extends Component {
  readonly el: HTMLElement;
  private readonly host: AgentSettingsHost;
  private readonly secretStorage: SecretStorageLike;
  private readonly registry: AgentProviderRegistry;
  private readonly controls: ShellControlFactory;
  private readonly options: AgentSettingsComponentOptions;
  private lastHealth: ProviderHealth | null = null;
  private busy = false;
  private statusOverride: { readonly state: DisplayProviderState; readonly message: string } | null = null;
  private renderScope: Component | null = null;
  private mounted = false;
  private epoch = 0;
  private localWhisperBusy = false;
  private localWhisperStatus = '';

  constructor(options: AgentSettingsComponentOptions) {
    super();
    this.options = options;
    this.host = options.host;
    this.secretStorage = options.secretStorage;
    this.registry = options.registry ?? createAgentProviderRegistry({ secretStorage: options.secretStorage });
    this.controls = options.controls ?? createShellControls();
    this.el = createDiv(
      { className: `${grindClass('agent-settings')} ${grindClass('section')}`, attrs: { 'data-component': 'agent-settings' } },
      options.parent.ownerDocument,
    );
    options.parent.appendChild(this.el);
    this.register(() => {
      this.epoch += 1;
    });
  }

  override onload(): void {
    this.mounted = true;
    this.render();
  }

  refresh(): void {
    if (this.mounted) this.render();
  }

  getLastHealth(): ProviderHealth | null {
    return this.lastHealth;
  }

  getStatusState(): DisplayProviderState {
    if (this.busy) return 'checking';
    if (this.statusOverride) return this.statusOverride.state;
    const settings = this.host.settings;
    const adapter = this.registry.get(settings.backend);
    const detection = adapter.detectCli(settings);
    return buildInitialStatusView(
      detection.available,
      detection.issue?.message ?? null,
      this.locale(),
      this.lastHealth,
      settings.model,
      adapter.modelValueStyle,
    ).state;
  }

  private locale(): GrindLocale {
    return this.options.locale ?? this.host.settings.locale;
  }

  private text(): SettingsText {
    return AGENT_SETTINGS_TEXT[this.locale()];
  }

  private resetRenderScope(): Component {
    if (this.renderScope) {
      this.removeChild(this.renderScope);
      this.renderScope = null;
    }
    this.renderScope = this.addChild(new Component());
    clearChildren(this.el);
    return this.renderScope;
  }

  private async updateSettingsSafe(patch: Partial<GrindSettings>): Promise<void> {
    try {
      await this.host.updateSettings(patch);
      this.statusOverride = null;
    } catch (error) {
      const normalized: GrindError = toGrindError(error);
      this.statusOverride = {
        state: 'unavailable',
        message: formatTemplate(this.text().operationFailed, { message: normalized.message }),
      };
    }
    if (this.mounted) this.render();
  }

  render(): void {
    const scope = this.resetRenderScope();
    const locale = this.locale();
    const text = AGENT_SETTINGS_TEXT[locale];
    const settings = this.host.settings;
    const adapter = this.registry.get(settings.backend);
    const detection = adapter.detectCli(settings);

    this.el.setAttribute('data-backend', settings.backend);

    let statusView: { readonly state: DisplayProviderState; readonly message: string; readonly hint: string };
    if (this.busy) {
      statusView = { state: 'checking', message: text.checkingMessage, hint: '' };
    } else if (this.statusOverride) {
      statusView = { state: this.statusOverride.state, message: this.statusOverride.message, hint: '' };
    } else {
      const built = buildInitialStatusView(
        detection.available,
        detection.issue?.message ?? null,
        locale,
        this.lastHealth,
        settings.model,
        adapter.modelValueStyle,
      );
      statusView = { state: built.state, message: built.message, hint: built.hint };
    }
    this.renderStatusCard(statusView.state, statusView.message, statusView.hint, locale);

    const backendRow = this.controls.row(this.el, { name: text.backendLabel, description: text.backendDesc, className: grindClass('setting') });
    backendRow.el.dataset.settingKey = 'backend';
    this.controls.select(backendRow.controlEl, scope, {
      options: backendSelectOptions(locale),
      value: settings.backend,
      ariaLabel: text.backendLabel,
      onChange: (value) => {
        void this.handleBackendChange(value);
      },
    });

    const cliRow = this.controls.row(this.el, { name: text.cliPathLabel, description: text.cliPathDesc, className: grindClass('setting') });
    cliRow.el.dataset.settingKey = 'cliPath';
    const cliInput = this.controls.text(cliRow.controlEl, scope, {
      value: settings.cliPath,
      placeholder: text.cliPathPlaceholder,
      ariaLabel: text.cliPathLabel,
    });
    scope.registerDomEvent(cliInput.el, 'change', () => {
      void this.updateSettingsSafe({ cliPath: cliInput.getValue().trim() });
    });
    cliRow.descEl.appendChild(
      createDiv(
        {
          className: grindClass('cli-detected'),
          text: detection.command ? formatTemplate(text.autoDetected, { path: detection.command }) : text.autoNotDetected,
        },
        cliRow.descEl.ownerDocument,
      ),
    );

    const cliButtons = cliRow.controlEl.appendChild(createDiv({ className: grindClass('provider-actions') }, cliRow.controlEl.ownerDocument));
    const probeButton = this.controls.button(cliButtons, scope, {
      text: text.probeConnection,
      ariaLabel: text.probeConnection,
      disabled: this.busy,
      onClick: () => {
        void this.runProbe(false);
      },
    });
    probeButton.el.dataset.action = 'probe';
    const deepButton = this.controls.button(cliButtons, scope, {
      text: text.probeDeep,
      cta: true,
      ariaLabel: text.probeDeep,
      disabled: this.busy,
      onClick: () => {
        void this.runProbe(true);
      },
    });
    deepButton.el.dataset.action = 'probe-deep';

    if (settings.backend === 'custom') {
      this.renderCustomRows(scope, text, settings);
    }

    const secretView = buildSecretFieldView(this.secretStorage, settings.backend, locale);
    if (secretView.visible) {
      const secretRow = this.controls.row(this.el, {
        name: secretView.label,
        description: `${secretView.statusText}。${text.secretDesc}`,
        className: grindClass('setting'),
      });
      secretRow.el.dataset.settingKey = 'apiKey';
      secretRow.el.dataset.configured = secretView.configured ? 'true' : 'false';
      const secretInput = this.controls.text(secretRow.controlEl, scope, { placeholder: secretView.placeholder, ariaLabel: secretView.label });
      secretInput.el.type = 'password';
      secretInput.el.setAttribute('autocomplete', 'off');
      const saveBtn = this.controls.button(secretRow.controlEl, scope, {
        text: text.saveSecret,
        ariaLabel: text.saveSecret,
        onClick: () => {
          const value = secretInput.getValue();
          if (value.trim().length === 0) return;
          writeBackendSecret(this.secretStorage, settings.backend, value);
          this.render();
          this.setStatusNote(text.secretSavedHint);
        },
      });
      saveBtn.el.dataset.action = 'save-key';
      const clearBtn = this.controls.button(secretRow.controlEl, scope, {
        text: text.clearSecret,
        ariaLabel: text.clearSecret,
        onClick: () => {
          writeBackendSecret(this.secretStorage, settings.backend, '');
          this.render();
          this.setStatusNote(text.secretClearedHint);
        },
      });
      clearBtn.el.dataset.action = 'clear-key';
    }

    this.renderModelAndEffort(scope, text, settings, adapter.modelValueStyle);
    this.renderLocalWhisper(scope, settings, locale);
    this.renderCapabilities(text, locale);
  }

  private renderLocalWhisper(scope: Component, settings: GrindSettings, locale: GrindLocale): void {
    const zh = locale === 'zh';
    const row = this.controls.row(this.el, {
      name: zh ? '本机 Whisper 语音识别地址' : 'Local Whisper ASR URL',
      description: zh
        ? '仅允许 http://127.0.0.1、localhost 或 [::1]。留空时可使用环境变量 GRIND_LOCAL_WHISPER_URL。'
        : 'Only http://127.0.0.1, localhost, or [::1] is allowed. Leave empty to use GRIND_LOCAL_WHISPER_URL.',
      className: grindClass('setting'),
    });
    row.el.dataset.settingKey = 'localWhisperUrl';
    const input = this.controls.text(row.controlEl, scope, {
      value: settings.localWhisperUrl,
      placeholder: 'http://127.0.0.1:8080',
      ariaLabel: zh ? '本机 Whisper 语音识别地址' : 'Local Whisper ASR URL',
    });
    input.el.dataset.field = 'local-whisper-url';
    scope.registerDomEvent(input.el, 'change', () => {
      const value = input.getValue().trim();
      if (!isLocalWhisperUrl(value)) {
        this.localWhisperStatus = zh ? '地址必须为空或指向本机 loopback。' : 'Use an empty value or a loopback URL.';
        this.render();
        return;
      }
      this.localWhisperStatus = '';
      void this.updateSettingsSafe({ localWhisperUrl: value });
    });
    const probe = this.controls.button(row.controlEl, scope, {
      text: this.localWhisperBusy ? (zh ? '检测中…' : 'Testing…') : (zh ? '测试连接' : 'Test connection'),
      ariaLabel: zh ? '测试本机 Whisper 连接' : 'Test local Whisper connection',
      disabled: this.localWhisperBusy || !settings.localWhisperUrl.trim(),
      onClick: () => { void this.probeLocalWhisper(settings.localWhisperUrl, locale); },
    });
    probe.el.dataset.action = 'probe-local-whisper';
    const cloudReady = this.secretStorage.getSecret('deepseek-api-key')?.trim().length ? true : false;
    row.descEl.appendChild(createDiv({
      className: `${grindClass('status')} ${grindClass('local-whisper-status')}`,
      text: this.localWhisperStatus || (cloudReady
        ? (zh ? 'DeepSeek 云端 ASR 已配置，可在本机服务不可用时使用。' : 'DeepSeek cloud ASR is configured and available as a fallback.')
        : (zh ? 'DeepSeek 云端 ASR 未配置密钥。' : 'DeepSeek cloud ASR key is not configured.')),
    }, row.descEl.ownerDocument));
  }

  private async probeLocalWhisper(raw: string, locale: GrindLocale): Promise<void> {
    if (this.localWhisperBusy) return;
    this.localWhisperBusy = true;
    this.localWhisperStatus = locale === 'zh' ? '正在检测本机服务…' : 'Testing local service…';
    this.render();
    try {
      const result = await probeLocalWhisper(raw);
      this.localWhisperStatus = result.ok
        ? (locale === 'zh' ? `本机 Whisper 已连接（${result.ms} ms）` : `Local Whisper connected (${result.ms} ms)`)
        : (locale === 'zh' ? '未连接到本机 Whisper 服务。' : 'Local Whisper service is unreachable.');
    } catch (error) {
      this.localWhisperStatus = formatTemplate(this.text().operationFailed, { message: toGrindError(error).message });
    } finally {
      this.localWhisperBusy = false;
      if (this.mounted) this.render();
    }
  }

  private renderCustomRows(scope: Component, text: SettingsText, settings: GrindSettings): void {
    const commandRow = this.controls.row(this.el, { name: text.customCommandLabel, description: text.customCommandDesc, className: grindClass('setting') });
    commandRow.el.dataset.settingKey = 'customCommand';
    const commandInput = this.controls.text(commandRow.controlEl, scope, {
      value: settings.customCommand,
      placeholder: text.customCommandPlaceholder,
      ariaLabel: text.customCommandLabel,
    });
    scope.registerDomEvent(commandInput.el, 'change', () => {
      void this.updateSettingsSafe({ customCommand: commandInput.getValue().trim() });
    });

    const argsRow = this.controls.row(this.el, { name: text.customArgsLabel, description: text.customArgsDesc, className: grindClass('setting') });
    argsRow.el.dataset.settingKey = 'customArgs';
    const argsInput = this.controls.textarea(argsRow.controlEl, scope, {
      value: settings.customArgs.join('\n'),
      placeholder: '--acp\n--stdio',
      ariaLabel: text.customArgsLabel,
    });
    scope.registerDomEvent(argsInput.el, 'change', () => {
      const customArgs = argsInput.getValue().split('\n').map((line) => line.trim()).filter((line) => line.length > 0);
      void this.updateSettingsSafe({ customArgs });
    });
  }

  private renderModelAndEffort(
    scope: Component,
    text: SettingsText,
    settings: GrindSettings,
    modelStyle: ModelValueStyle,
  ): void {
    const modelRow = this.controls.row(this.el, { name: text.modelLabel, description: text.modelDesc, className: grindClass('setting') });
    modelRow.el.dataset.settingKey = 'model';
    const modelInput = this.controls.text(modelRow.controlEl, scope, {
      value: settings.model,
      placeholder: text.modelPlaceholder,
      ariaLabel: text.modelLabel,
    });
    scope.registerDomEvent(modelInput.el, 'change', () => {
      void this.updateSettingsSafe({ model: modelInput.getValue().trim() });
    });

    const models = this.options.externalModels?.() ?? this.lastHealth?.models;
    if (models && models.length > 0) {
      const choices = [
        { value: '', label: text.modelDefault },
        ...models.map((m) => ({ value: m.value, label: modelOptionLabel(m, modelStyle) })),
      ];
      this.controls.select(modelRow.controlEl, scope, {
        options: choices,
        value: selectedCatalogValue(settings.model, models),
        ariaLabel: text.modelLabel,
        onChange: (value) => {
          void this.updateSettingsSafe({ model: value });
        },
      });
    }
    const refreshBtn = this.controls.button(modelRow.controlEl, scope, {
      text: text.refreshModels,
      ariaLabel: text.refreshModels,
      disabled: this.busy,
      onClick: () => {
        void this.runProbe(true);
      },
    });
    refreshBtn.el.dataset.action = 'refresh-models';

    const effortRow = this.controls.row(this.el, { name: text.effortLabel, description: text.effortDesc, className: grindClass('setting') });
    effortRow.el.dataset.settingKey = 'effort';
    this.controls.select(effortRow.controlEl, scope, {
      options: [
        { value: 'default', label: text.effortDefault },
        { value: 'low', label: text.effortLow },
        { value: 'medium', label: text.effortMedium },
        { value: 'high', label: text.effortHigh },
      ],
      value: settings.effort,
      ariaLabel: text.effortLabel,
      onChange: (value) => {
        const parsed = ReasoningEffortSchema.safeParse(value);
        if (parsed.success) void this.updateSettingsSafe({ effort: parsed.data });
      },
    });
    const efforts = this.lastHealth?.reasoningEfforts;
    if (efforts && efforts.length > 0) {
      effortRow.descEl.appendChild(createDiv({
        className: grindClass('effort-hint'),
        text: formatTemplate(text.effortDiscovered, { levels: efforts.map((item) => item.value || item.name).join(', ') }),
      }, effortRow.descEl.ownerDocument));
    }
  }

  private renderCapabilities(text: SettingsText, locale: GrindLocale): void {
    this.el.appendChild(createDiv({ className: grindClass('section-title'), text: text.capabilitiesTitle }, this.el.ownerDocument));
    const capBox = this.el.appendChild(createDiv({ className: grindClass('capability-matrix') }, this.el.ownerDocument));
    const capabilities = this.lastHealth?.capabilities ?? this.options.externalCapabilities?.();
    for (const row of buildCapabilityRows(capabilities, locale)) {
      capBox.appendChild(createDiv({
        className: grindClass('capability-row'),
        attrs: { 'data-capability': row.key, 'data-supported': row.supported === null ? 'unknown' : String(row.supported) },
        text: `${row.label}: ${row.valueText}`,
      }, this.el.ownerDocument));
    }
    this.el.appendChild(createDiv({
      className: `${grindClass('workspace-cwd-note')} ${grindClass('status')}`,
      text: formatTemplate(text.workspaceRule, { root: settingsVaultRoot(this.host.settings) }),
    }, this.el.ownerDocument));
  }

  private renderStatusCard(state: DisplayProviderState, message: string, hint: string, locale: GrindLocale): void {
    const isError = state === 'unavailable' || state === 'unauthenticated' || state === 'model-unavailable';
    const card = createDiv(
      {
        className: `${grindClass('provider-status')} ${grindClass('agent-status')}${isError ? ` ${grindClass('is-error')}` : ''}`,
        attrs: {
          'data-provider-state': state,
          role: isError ? 'alert' : 'status',
        },
      },
      this.el.ownerDocument,
    );
    card.setAttribute('data-agent-status', state === 'ready' ? 'idle' : state === 'checking' ? 'starting' : state);
    card.appendChild(createDiv({ className: grindClass('status-title'), text: stateTitleForState(state, locale) }, card.ownerDocument));
    card.appendChild(createDiv({ className: grindClass('status-message'), text: message }, card.ownerDocument));
    if (hint) card.appendChild(createDiv({ className: grindClass('status-hint'), text: hint }, card.ownerDocument));
    this.el.appendChild(card);
  }

  private setStatusNote(note: string): void {
    const card = this.el.querySelector('[data-provider-state]');
    if (!card) return;
    card.appendChild(createDiv({ className: grindClass('status-hint'), text: note }, this.el.ownerDocument));
  }

  private async handleBackendChange(value: string): Promise<void> {
    if (!['dsh', 'claude', 'codex', 'custom'].includes(value)) return;
    this.lastHealth = null;
    this.statusOverride = null;
    await this.updateSettingsSafe({ backend: value as AgentBackendKind });
  }

  private async runProbe(deep: boolean): Promise<void> {
    const myEpoch = ++this.epoch;
    this.busy = true;
    this.statusOverride = null;
    this.render();
    const settings = this.host.settings;
    const adapter = this.registry.get(settings.backend);
    const deepCwd = deep ? this.options.deepProbeCwd?.() : undefined;
    try {
      const health = await (this.options.probeRunner ?? probeProviderHealth)({
        adapter,
        settings,
        secretStorage: this.secretStorage,
        deep,
        ...(deepCwd !== undefined ? { cwd: deepCwd } : {}),
        ...(this.options.vaultRootAbsolutePath !== undefined ? { vaultRootAbsolutePath: this.options.vaultRootAbsolutePath } : {}),
        ...(this.options.transportFactory !== undefined ? { transportFactory: this.options.transportFactory } : {}),
        ...(this.options.codexLoginRunner !== undefined ? { codexLoginRunner: this.options.codexLoginRunner } : {}),
      });
      if (myEpoch !== this.epoch) return;
      this.lastHealth = health;
    } catch (error) {
      if (myEpoch !== this.epoch) return;
      this.statusOverride = {
        state: 'unavailable',
        message: formatTemplate(this.text().operationFailed, { message: toGrindError(error).message }),
      };
    } finally {
      if (myEpoch === this.epoch) {
        this.busy = false;
        this.render();
      }
    }
  }

  override onunload(): void {
    this.mounted = false;
    this.epoch += 1;
    this.renderScope = null;
    this.el.remove();
    super.onunload();
  }
}

function settingsVaultRoot(settings: GrindSettings): string {
  return settings.vaultRoot;
}

function stateTitleForState(state: DisplayProviderState, locale: GrindLocale): string {
  if (state === 'checking') return locale === 'zh' ? '检测中' : 'Checking';
  if (state === 'unverified') return locale === 'zh' ? '未验证连接' : 'Not tested';
  return locale === 'zh'
    ? state === 'ready' ? '后端可用' : state === 'unavailable' ? '后端不可用' : state === 'unauthenticated' ? '未登录' : '模型已失效'
    : state === 'ready' ? 'Ready' : state === 'unavailable' ? 'Backend unavailable' : state === 'unauthenticated' ? 'Not signed in' : 'Model unavailable';
}

export function mountAgentSettingsSection(
  parent: HTMLElement,
  options: Omit<AgentSettingsComponentOptions, 'parent'>,
): AgentSettingsComponent {
  const component = new AgentSettingsComponent({ ...options, parent });
  component.load();
  return component;
}
