import { execFile } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import type { McpServer } from '@agentclientprotocol/sdk';
import { client, methods, PROTOCOL_VERSION } from '@agentclientprotocol/sdk';

import { ACPProcess, type ACPTransportHandle, withDeadline } from '@/acp/core';
import type { AgentCapabilities, AgentLaunchSpec } from '@/contracts/agent';
import { GrindError } from '@/contracts/errors';
import { asCourseId, type CourseId } from '@/contracts/ids';
import { createLogger, type Logger, redactText } from '@/contracts/logger';
import { normalizeAbsolutePath } from '@/contracts/paths';
import type { AgentBackendKind, GrindSettings } from '@/contracts/settings';

import { findBinaryInDirs } from './cliDetection';
import { classifyProviderIssue, normalizeProviderError } from './errors';
import {
  isModelInCatalog,
  listSessionModels,
  listSessionReasoningEfforts,
  resolveModelConfigValue,
  type SessionEffortInfo,
  type SessionModelInfo,
} from './modelConfig';
import { buildProviderSecretEnv, collectProviderSecretValues, type SecretStorageLike } from './secrets';
import type { ProviderAdapter } from './types';

export type ProviderHealthState = 'ready' | 'unavailable' | 'unauthenticated' | 'model-unavailable';

export interface ProviderHealth {
  readonly state: ProviderHealthState;
  readonly backend: AgentBackendKind;
  readonly checkedAt: string;
  readonly message: string;
  readonly hint: string;
  readonly cliCommand?: string | undefined;
  readonly capabilities?: AgentCapabilities | undefined;
  readonly models?: readonly SessionModelInfo[] | undefined;
  readonly reasoningEfforts?: readonly SessionEffortInfo[] | undefined;
  readonly verifiedModel?: boolean | undefined;
}

export interface LoginStatusResult {
  readonly loggedIn: boolean;
  readonly detail: string;
}

export type LoginStatusRunner = (command: string, args: readonly string[]) => Promise<LoginStatusResult>;

export const defaultCodexLoginStatusRunner: LoginStatusRunner = (command, args) =>
  new Promise<LoginStatusResult>((resolve) => {
    execFile(command, [...args], { shell: false, timeout: 8_000, windowsHide: true, maxBuffer: 512 * 1024 }, (error, stdout, stderr) => {
      const output = `${stdout ?? ''}\n${stderr ?? ''}`.trim();
      if (error && /not logged in|logged out|no auth/i.test(output)) {
        resolve({ loggedIn: false, detail: 'Codex CLI 未登录（codex login status 返回 Not logged in）' });
        return;
      }
      if (error) {
        resolve({ loggedIn: false, detail: `无法确认 Codex CLI 登录状态：${redactText(output || error.message).slice(0, 200)}` });
        return;
      }
      resolve({ loggedIn: true, detail: output.split('\n')[0] || 'Codex CLI 已登录' });
    });
  });

export interface ProbeProviderHealthOptions {
  readonly adapter: ProviderAdapter;
  readonly settings: GrindSettings;
  readonly secretStorage?: SecretStorageLike | undefined;
  /** Deep probe creates a temporary ACP session to verify auth/model configOptions, then closes it. */
  readonly deep?: boolean | undefined;
  /** Absolute workspace directory used only for deep session/new; never the Vault root. */
  readonly cwd?: string | undefined;
  readonly mcpServers?: readonly McpServer[] | undefined;
  readonly vaultRootAbsolutePath?: string | undefined;
  readonly transportFactory?: ((context: { readonly courseId: CourseId; readonly launch: AgentLaunchSpec }) => Promise<ACPTransportHandle> | ACPTransportHandle) | undefined;
  readonly codexLoginRunner?: LoginStatusRunner | undefined;
  readonly logger?: Logger | undefined;
  readonly initializeTimeoutMs?: number | undefined;
}

export function formatProviderHealthState(state: ProviderHealthState, locale: 'zh' | 'en' = 'zh'): string {
  if (locale === 'en') {
    switch (state) {
      case 'ready': return 'Ready';
      case 'unavailable': return 'Backend unavailable';
      case 'unauthenticated': return 'Not signed in';
      case 'model-unavailable': return 'Model unavailable';
    }
  }
  switch (state) {
    case 'ready': return '后端可用';
    case 'unavailable': return '后端不可用';
    case 'unauthenticated': return '未登录';
    case 'model-unavailable': return '模型已失效';
  }
}

function makeHealth(
  state: ProviderHealthState,
  settings: GrindSettings,
  message: string,
  hint: string,
  extra: Partial<Omit<ProviderHealth, 'state' | 'backend' | 'checkedAt' | 'message' | 'hint'>> = {},
): ProviderHealth {
  return {
    state,
    backend: settings.backend,
    checkedAt: new Date().toISOString(),
    message,
    hint,
    ...extra,
  };
}

function hintsForIssue(issue: 'unavailable' | 'unauthenticated' | 'model-unavailable', settings: GrindSettings): { message: string; hint: string } {
  const zh = settings.locale === 'zh';
  if (issue === 'unavailable') {
    return zh
      ? { message: formatProviderHealthState(issue, 'zh'), hint: '确认已手动安装对应 CLI/ACP 适配器，或在上方填写正确的可执行文件绝对路径。插件不会自动安装 CLI。' }
      : { message: formatProviderHealthState(issue, 'en'), hint: 'Install the CLI/ACP adapter manually or set the absolute executable path above. The plugin never auto-installs CLIs.' };
  }
  if (issue === 'unauthenticated') {
    return zh
      ? { message: formatProviderHealthState(issue, 'zh'), hint: settings.backend === 'dsh' ? '请在 DSH 中完成登录/配置模型密钥，或在下方 SecretStorage 中保存 DeepSeek API Key。' : '请在下方 SecretStorage 保存 API Key，或先使用对应 CLI 完成登录。' }
      : { message: formatProviderHealthState(issue, 'en'), hint: 'Save an API key into SecretStorage below or sign in with the backend CLI.' };
  }
  const modelLabel = settings.model.trim();
  return zh
    ? { message: modelLabel ? `模型已失效：${modelLabel}` : formatProviderHealthState(issue, 'zh'), hint: '当前配置的模型不在后端可用列表中。请点击“刷新模型”并选择一个可用模型。' }
    : { message: modelLabel ? `Model unavailable: ${modelLabel}` : formatProviderHealthState(issue, 'en'), hint: 'The configured model is not in the backend catalog. Click Refresh models and pick an available model.' };
}

async function runCodexLoginPrecheck(
  settings: GrindSettings,
  detectionDirs: readonly string[],
  storage: SecretStorageLike | undefined,
  runner: LoginStatusRunner,
): Promise<ProviderHealth | null> {
  const codexBin = findBinaryInDirs(['codex'], detectionDirs);
  if (!codexBin) return null;
  if (buildProviderSecretEnv('codex', storage).OPENAI_API_KEY) return null;
  try {
    const status = await runner(codexBin, ['login', 'status']);
    if (!status.loggedIn && /not logged in|未登录/i.test(status.detail)) {
      const copy = hintsForIssue('unauthenticated', settings);
      return makeHealth('unauthenticated', settings, copy.message, `${copy.hint} (${status.detail})`);
    }
  } catch {
    // Advisory precheck only; ACP session probe is authoritative.
  }
  return null;
}

export async function probeProviderHealth(options: ProbeProviderHealthOptions): Promise<ProviderHealth> {
  const { adapter, settings } = options;
  const locale = settings.locale;
  const logger = (options.logger ?? createLogger()).child('provider-probe');

  if (
    options.cwd &&
    options.vaultRootAbsolutePath &&
    normalizeAbsolutePath(options.cwd) === normalizeAbsolutePath(options.vaultRootAbsolutePath)
  ) {
    throw new GrindError('validation', '后端探测会话 cwd 不能是整个 Vault 根目录');
  }

  const detection = adapter.detectCli(settings);
  if (!detection.available || !detection.command) {
    const copy = hintsForIssue('unavailable', settings);
    return makeHealth('unavailable', settings, detection.issue?.message ?? copy.message, copy.hint);
  }

  if (settings.backend === 'codex') {
    const codexIssue = await runCodexLoginPrecheck(
      settings,
      detection.searchedDirs,
      options.secretStorage,
      options.codexLoginRunner ?? defaultCodexLoginStatusRunner,
    );
    if (codexIssue) return codexIssue;
  }

  const baseLaunch = await adapter.resolveLaunch(settings);
  const mergedEnv = { ...buildProviderSecretEnv(settings.backend, options.secretStorage), ...baseLaunch.env };
  const launch: AgentLaunchSpec = {
    command: baseLaunch.command,
    args: [...baseLaunch.args],
    ...(Object.keys(mergedEnv).length > 0 ? { env: mergedEnv } : {}),
  };

  if (!options.deep) {
    return runInitializeOnlyProbe(adapter, settings, launch, detection.command, options, logger);
  }

  const tempDir = options.cwd ? null : mkdtempSync(join(tmpdir(), 'grind-acp-probe-'));
  const probeCwd = options.cwd ?? tempDir ?? tmpdir();
  const createdProbeDir = tempDir !== null;

  let transport: ACPTransportHandle | null = null;
  let conn: ReturnType<ReturnType<typeof client>['connect']> | null = null;
  let createdSessionId: string | null = null;
  let closeSupported = false;

  try {
    transport = await openProbeTransport(launch, options, probeCwd);
    const transportRef = transport;
    const app = client({ name: 'feiyu-grind-probe' })
      .onRequest(methods.client.session.requestPermission, () => ({ outcome: { outcome: 'cancelled' as const } }));
    conn = app.connect(transportRef.stream);

    const init = await withDeadline(
      conn.agent.request(methods.agent.initialize, {
        protocolVersion: PROTOCOL_VERSION,
        clientCapabilities: {
          fs: { readTextFile: false, writeTextFile: false },
          terminal: false,
          session: { configOptions: { boolean: {} } },
        },
        clientInfo: { name: 'feiyu-grind', version: '0.1.0' },
      }),
      options.initializeTimeoutMs ?? 20_000,
      'ACP initialize 超时',
    );
    const capabilities = adapter.readCapabilities(init);
    closeSupported = capabilities.close;

    const created = await withDeadline(
      conn.agent.request(methods.agent.session.new, {
        cwd: probeCwd,
        mcpServers: [...(options.mcpServers ?? [])],
      }),
      options.initializeTimeoutMs ?? 20_000,
      'session/new 超时',
    );
    createdSessionId = created.sessionId;
    const configOptions = created.configOptions ?? [];
    const models = listSessionModels(configOptions, adapter.modelValueStyle);
    const reasoningEfforts = listSessionReasoningEfforts(configOptions);

    const requestedModel = settings.model.trim();
    if (requestedModel && models.length > 0 && !isModelInCatalog(requestedModel, models, adapter.modelValueStyle)) {
      const copy = hintsForIssue('model-unavailable', settings);
      return makeHealth('model-unavailable', settings, copy.message, copy.hint, {
        cliCommand: detection.command,
        capabilities,
        models,
        reasoningEfforts,
        verifiedModel: false,
      });
    }

    if (requestedModel && models.length > 0 && capabilities.configOptions) {
      const modelOption = configOptions.find((o) => o.type === 'select' && (o.category === 'model' || o.id === 'model'));
      if (modelOption && modelOption.type === 'select') {
        const preferAccount = adapter.backend === 'dsh' && !mergedEnv.DEEPSEEK_API_KEY?.trim() && !process.env.DEEPSEEK_API_KEY?.trim();
        const resolvedValue = resolveModelConfigValue(modelOption, requestedModel, adapter.modelValueStyle, preferAccount);
        if (modelOption.currentValue !== resolvedValue) {
          await conn.agent.request(methods.agent.session.setConfigOption, {
            sessionId: created.sessionId,
            configId: modelOption.id,
            value: resolvedValue,
          });
        }
      }
    }

    return makeHealth('ready', settings, locale === 'zh' ? '后端连接正常，模型配置已验证。' : 'Backend connected and model configuration verified.', '', {
      cliCommand: detection.command,
      capabilities,
      models,
      reasoningEfforts,
      verifiedModel: requestedModel.length > 0,
    });
  } catch (error) {
    logger.warn('Provider health probe failed', { backend: settings.backend, error: redactText(error instanceof Error ? error.message : String(error)) });
    const issue = classifyProviderIssue(error);
    if (issue === 'unauthenticated') {
      const copy = hintsForIssue('unauthenticated', settings);
      return makeHealth('unauthenticated', settings, copy.message, copy.hint, { cliCommand: detection.command });
    }
    if (issue === 'model-unavailable') {
      const copy = hintsForIssue('model-unavailable', settings);
      return makeHealth('model-unavailable', settings, copy.message, copy.hint, { cliCommand: detection.command, verifiedModel: false });
    }
    const normalized = normalizeProviderError(error, adapter.displayName, locale);
    const copy = hintsForIssue('unavailable', settings);
    return makeHealth('unavailable', settings, `${formatProviderHealthState('unavailable', locale)}：${normalized.message}`, copy.hint, {
      cliCommand: detection.command,
    });
  } finally {
    if (conn) {
      if (createdSessionId && closeSupported) {
        try {
          await withDeadline(
            conn.agent.request(methods.agent.session.close, { sessionId: createdSessionId }),
            3_000,
            'session/close timeout',
          );
        } catch {
          // Process shutdown below still cleans up.
        }
      }
      try {
        conn.close(new Error('health probe finished'));
      } catch {
        // Already closed.
      }
    }
    if (transport) await transport.close().catch(() => undefined);
    if (createdProbeDir && tempDir) {
      try {
        rmSync(tempDir, { recursive: true, force: true });
      } catch {
        // Best-effort temp cleanup.
      }
    }
  }
}

async function runInitializeOnlyProbe(
  adapter: ProviderAdapter,
  settings: GrindSettings,
  launch: AgentLaunchSpec,
  cliCommand: string,
  options: ProbeProviderHealthOptions,
  logger: Logger,
): Promise<ProviderHealth> {
  let transport: ACPTransportHandle | null = null;
  let conn: ReturnType<ReturnType<typeof client>['connect']> | null = null;
  try {
    transport = await openProbeTransport(launch, options, launch.cwd);
    conn = client({ name: 'feiyu-grind-probe' }).connect(transport.stream);
    const init = await withDeadline(
      conn.agent.request(methods.agent.initialize, {
        protocolVersion: PROTOCOL_VERSION,
        clientCapabilities: {
          fs: { readTextFile: false, writeTextFile: false },
          terminal: false,
          session: { configOptions: { boolean: {} } },
        },
        clientInfo: { name: 'feiyu-grind', version: '0.1.0' },
      }),
      options.initializeTimeoutMs ?? 20_000,
      'ACP initialize 超时',
    );
    const capabilities = adapter.readCapabilities(init);
    return makeHealth(
      'ready',
      settings,
      settings.locale === 'zh' ? 'ACP 握手成功（未验证登录与模型调用）。' : 'ACP handshake succeeded (sign-in and model calls not verified yet).',
      settings.locale === 'zh' ? '运行深度检测可创建临时会话验证模型与登录状态。' : 'Run the deep model check to verify sign-in and model selection.',
      { cliCommand, capabilities },
    );
  } catch (error) {
    const issue = classifyProviderIssue(error);
    if (issue === 'unauthenticated') {
      const copy = hintsForIssue('unauthenticated', settings);
      return makeHealth('unauthenticated', settings, copy.message, copy.hint, { cliCommand });
    }
    const message = error instanceof Error ? redactText(error.message) : String(error);
    logger.warn('ACP initialize probe failed', { error: message });
    return makeHealth('unavailable', settings, `${formatProviderHealthState('unavailable', settings.locale)}：${message}`, hintsForIssue('unavailable', settings).hint, { cliCommand });
  } finally {
    if (conn) {
      try {
        conn.close(new Error('probe finished'));
      } catch {
        // Already closed.
      }
    }
    if (transport) await transport.close().catch(() => undefined);
  }
}

async function openProbeTransport(
  launch: AgentLaunchSpec,
  options: ProbeProviderHealthOptions,
  probeCwd: string | undefined,
): Promise<ACPTransportHandle> {
  if (options.transportFactory) {
    return options.transportFactory({
      courseId: asCourseId('health-probe'),
      launch,
    });
  }
  const proc = new ACPProcess({
    launch: { ...launch, ...(probeCwd !== undefined ? { cwd: probeCwd } : {}) },
    ...(options.logger ? { logger: options.logger } : {}),
    secrets: collectProviderSecretValues(options.secretStorage),
  });
  const stream = proc.start();
  return {
    stream,
    ...(proc.pid !== undefined ? { pid: proc.pid } : {}),
    close: () => proc.shutdown(),
    onClose: (listener) => proc.onExit((exit) => listener(exit.error ?? new Error(`probe exited (${String(exit.code)})`))),
    getStderrSnapshot: () => proc.getStderrSnapshot(),
  };
}
