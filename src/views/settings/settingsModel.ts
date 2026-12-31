import { formatProviderHealthState, type ProviderHealth, type ProviderHealthState } from '../../acp/providers/healthProbe';
import { isModelInCatalog, type ModelValueStyle, type SessionModelInfo } from '../../acp/providers/modelConfig';
import { hasBackendSecret, primarySecretIdForBackend, type SecretStorageLike } from '../../acp/providers/secrets';
import type { AgentCapabilities } from '../../contracts/agent';
import type { AgentBackendKind, GrindLocale } from '../../contracts/settings';
import { AGENT_SETTINGS_TEXT, CAPABILITY_LABELS } from './messages';

export type DisplayProviderState = ProviderHealthState | 'unverified' | 'checking';

export interface ProviderStatusView {
  readonly state: DisplayProviderState;
  readonly title: string;
  readonly message: string;
  readonly hint: string;
}

export function statusLabelForState(state: ProviderHealthState, locale: GrindLocale): string {
  return formatProviderHealthState(state, locale);
}

export function buildInitialStatusView(
  cliAvailable: boolean,
  detectionIssueMessage: string | null,
  locale: GrindLocale,
  lastHealth: ProviderHealth | null,
  configuredModel: string,
  modelStyle: ModelValueStyle,
): ProviderStatusView {
  const text = AGENT_SETTINGS_TEXT[locale];
  if (lastHealth) {
    const base = buildHealthStatusView(lastHealth, locale);
    if (lastHealth.state === 'ready' && configuredModel.trim().length > 0 && lastHealth.models && lastHealth.models.length > 0) {
      if (!isModelInCatalog(configuredModel, lastHealth.models, modelStyle)) {
        return {
          state: 'model-unavailable',
          title: formatProviderHealthState('model-unavailable', locale),
          message: formatTemplate(text.invalidModelMessage, { model: configuredModel }),
          hint: text.invalidModelHint,
        };
      }
    }
    return base;
  }
  if (!cliAvailable) {
    return {
      state: 'unavailable',
      title: formatProviderHealthState('unavailable', locale),
      message: detectionIssueMessage ?? formatProviderHealthState('unavailable', locale),
      hint: locale === 'zh'
        ? '请手动安装对应 CLI/ACP 适配器或在下方填写绝对路径，插件不会自动下载安装。'
        : 'Install the CLI/ACP adapter manually or set the absolute executable path below. The plugin never auto-installs.',
    };
  }
  return {
    state: 'unverified',
    title: formatProviderHealthState('ready', locale),
    message: text.unverifiedMessage,
    hint: text.unverifiedHint,
  };
}

function formatTemplate(template: string, params: Readonly<Record<string, string>>): string {
  return template.replace(/\{([A-Za-z0-9_]+)\}/g, (match, key: string) => params[key] ?? match);
}

export function buildHealthStatusView(health: ProviderHealth, locale: GrindLocale): ProviderStatusView {
  const title = formatProviderHealthState(health.state, locale);
  const message = health.message || title;
  return {
    state: health.state,
    title,
    message,
    hint: health.hint,
  };
}

export interface SecretFieldView {
  readonly visible: boolean;
  readonly label: string;
  readonly secretId: string | null;
  readonly configured: boolean;
  readonly statusText: string;
  readonly placeholder: string;
}

export function buildSecretFieldView(
  storage: SecretStorageLike | undefined,
  backend: AgentBackendKind,
  locale: GrindLocale,
): SecretFieldView {
  const text = AGENT_SETTINGS_TEXT[locale];
  const secretId = primarySecretIdForBackend(backend);
  if (!secretId) {
    return {
      visible: false,
      label: '',
      secretId: null,
      configured: false,
      statusText: '',
      placeholder: '',
    };
  }
  const configured = hasBackendSecret(storage, backend);
  const label = backend === 'dsh' ? 'DeepSeek API Key' : backend === 'claude' ? 'Anthropic API Key' : 'OpenAI API Key';
  const statusText = configured ? text.secretConfigured : text.secretNotConfigured;
  return {
    visible: true,
    label,
    secretId,
    configured,
    statusText,
    placeholder: configured ? text.secretPlaceholderSet : text.secretPlaceholderEmpty,
  };
}

export interface CapabilityRowView {
  readonly key: string;
  readonly label: string;
  readonly supported: boolean | null;
  readonly valueText: string;
}

export function buildCapabilityRows(capabilities: AgentCapabilities | undefined, locale: GrindLocale): CapabilityRowView[] {
  const text = AGENT_SETTINGS_TEXT[locale];
  const entries: Array<{ key: string; label: string; supported: boolean | null }> = [
    { key: 'mcp.stdio', label: CAPABILITY_LABELS.mcpStdio[locale], supported: capabilities ? capabilities.mcp.stdio : null },
    { key: 'mcp.http', label: CAPABILITY_LABELS.mcpHttp[locale], supported: capabilities ? capabilities.mcp.http : null },
    { key: 'resume', label: CAPABILITY_LABELS.resume[locale], supported: capabilities ? capabilities.resume : null },
    { key: 'load', label: CAPABILITY_LABELS.load[locale], supported: capabilities ? capabilities.load : null },
    { key: 'list', label: CAPABILITY_LABELS.list[locale], supported: capabilities ? capabilities.list : null },
    { key: 'close', label: CAPABILITY_LABELS.close[locale], supported: capabilities ? capabilities.close : null },
    { key: 'images', label: CAPABILITY_LABELS.images[locale], supported: capabilities ? capabilities.images : null },
    { key: 'systemPromptAppend', label: CAPABILITY_LABELS.systemPromptAppend[locale], supported: capabilities ? capabilities.systemPromptAppend : null },
    { key: 'workspaceInstructions', label: CAPABILITY_LABELS.workspaceInstructions[locale], supported: capabilities ? capabilities.workspaceInstructions : null },
    { key: 'configOptions', label: CAPABILITY_LABELS.configOptions[locale], supported: capabilities ? capabilities.configOptions : null },
  ];
  return entries.map((entry) => ({
    ...entry,
    valueText: entry.supported === null ? text.capUnknown : entry.supported ? text.capSupported : text.capUnsupported,
  }));
}

export function modelOptionLabel(model: SessionModelInfo, style: ModelValueStyle): string {
  if (style === 'dsh' && model.group) return `${model.group} / ${model.name}`;
  return model.name === model.value ? model.name : `${model.name} (${model.value})`;
}

export function selectedCatalogValue(configuredModel: string, models: readonly SessionModelInfo[]): string {
  const requested = configuredModel.trim();
  if (!requested) return '';
  const exact = models.find((m) => m.value === requested);
  if (exact) return exact.value;
  const fuzzy = models.find((m) => m.name === requested || m.modelId === requested || m.value.toLowerCase() === requested.toLowerCase() || m.name.toLowerCase() === requested.toLowerCase());
  return fuzzy?.value ?? '';
}

export function backendSelectOptions(locale: GrindLocale): { value: AgentBackendKind; label: string }[] {
  return [
    { value: 'dsh', label: 'DeepSeek Harness (DSH)' },
    { value: 'claude', label: 'Claude Code' },
    { value: 'codex', label: 'Codex' },
    { value: 'custom', label: locale === 'zh' ? '自定义 ACP 命令' : 'Custom ACP command' },
  ];
}
