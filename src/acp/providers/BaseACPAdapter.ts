import type { ACPInitializeResponse, ACPSession,AgentCapabilities, AgentLaunchSpec, InstructionContext, InstructionPlan, ModelSelection } from '@/contracts/agent';
import type { AgentBackendKind, GrindSettings } from '@/contracts/settings';

import { cliLaunchPath, type CliResolveOptions, resolveCliBinary } from './cliDetection';
import { BackendUnavailableError } from './errors';
import { buildInstructionPlan } from './instructions';
import { type ModelValueStyle,selectSessionModelAndEffort } from './modelConfig';
import { buildProviderSecretEnv, type SecretStorageLike } from './secrets';
import type { CliDetectionResult, ProviderAdapter, ProviderAdapterOptions } from './types';

export abstract class BaseACPAdapter implements ProviderAdapter {
  abstract readonly id: string;
  abstract readonly displayName: string;
  abstract readonly backend: AgentBackendKind;
  abstract readonly instructionFileName: string;
  abstract readonly modelValueStyle: ModelValueStyle;

  protected readonly secretStorage: SecretStorageLike | undefined;
  protected readonly extraSearchDirs: readonly string[] | undefined;
  protected readonly envPath: string | undefined;
  protected readonly homeDir: string | undefined;
  protected lastCapabilities: AgentCapabilities | null = null;

  constructor(options: ProviderAdapterOptions = {}) {
    this.secretStorage = options.secretStorage;
    this.extraSearchDirs = options.extraSearchDirs;
    this.envPath = options.envPath;
    this.homeDir = options.homeDir;
  }

  get defaultCapabilities(): AgentCapabilities {
    return this.buildDefaultCapabilities();
  }

  protected abstract buildDefaultCapabilities(): AgentCapabilities;

  protected abstract launchArgs(settings: GrindSettings): readonly string[];

  protected abstract resolveCommandCandidates(settings: GrindSettings): { readonly binaryNames: readonly string[]; readonly configuredPath: string; readonly isCustomCommand: boolean };

  protected resolveLaunchEnv(_settings: GrindSettings, command: string): Record<string, string> {
    return {
      ...buildProviderSecretEnv(this.backend, this.secretStorage),
      PATH: cliLaunchPath(command, this.envPath, this.homeDir),
    };
  }

  private makeResolveOptions(settings: GrindSettings): CliResolveOptions {
    const { binaryNames, configuredPath } = this.resolveCommandCandidates(settings);
    return {
      binaryNames,
      cliPath: configuredPath,
      ...(this.extraSearchDirs !== undefined ? { extraSearchDirs: this.extraSearchDirs } : {}),
      ...(this.envPath !== undefined ? { envPath: this.envPath } : {}),
      ...(this.homeDir !== undefined ? { homeDir: this.homeDir } : {}),
    };
  }

  detectCli(settings: GrindSettings): CliDetectionResult {
    const candidates = this.resolveCommandCandidates(settings);
    const resolved = resolveCliBinary(this.makeResolveOptions(settings));
    const command = resolved.command;
    const binaryName = candidates.binaryNames[0] ?? command ?? 'agent-acp';
    const locale = settings.locale;
    const issue = command
      ? null
      : new BackendUnavailableError(
          locale === 'zh'
            ? candidates.configuredPath
              ? `指定的 CLI 路径不可用或不可执行：${candidates.configuredPath}`
              : `未检测到 ${binaryName}（${this.displayName}）。请安装对应 ACP 适配器或在设置中填写可执行文件路径。插件不会自动下载或安装 CLI。`
            : candidates.configuredPath
              ? `Configured CLI path is missing or not executable: ${candidates.configuredPath}`
              : `${binaryName} for ${this.displayName} was not found. Install the ACP adapter manually or set a custom executable path. The plugin never installs CLIs automatically.`,
        );

    return {
      backend: this.backend,
      adapterId: this.id,
      available: command !== null,
      command,
      configuredPath: resolved.configuredPath,
      source: resolved.source,
      binaryName,
      searchedDirs: resolved.searchedDirs,
      issue,
    };
  }

  resolveLaunch(settings: GrindSettings): Promise<AgentLaunchSpec> {
    const detection = this.detectCli(settings);
    if (!detection.available || !detection.command) {
      return Promise.reject(
        detection.issue ?? new BackendUnavailableError(`${this.displayName} 后端不可用`),
      );
    }
    const env = this.resolveLaunchEnv(settings, detection.command);
    const spec: AgentLaunchSpec = {
      command: detection.command,
      args: [...this.launchArgs(settings)],
      ...(Object.keys(env).length > 0 ? { env } : {}),
    };
    return Promise.resolve(spec);
  }

  readCapabilities(response: ACPInitializeResponse): AgentCapabilities {
    this.lastCapabilities = this.computeCapabilities(response);
    return this.lastCapabilities;
  }

  protected abstract computeCapabilities(response: ACPInitializeResponse): AgentCapabilities;

  async selectModel(session: ACPSession, selection: ModelSelection): Promise<void> {
    await selectSessionModelAndEffort(session, selection, this.modelValueStyle, this.displayName);
  }

  modelSupportsImages(_session: ACPSession): Promise<boolean> {
    return Promise.resolve((this.lastCapabilities ?? this.buildDefaultCapabilities()).images);
  }

  prepareInstructions(context: InstructionContext): Promise<InstructionPlan> {
    const capabilities = this.lastCapabilities ?? this.buildDefaultCapabilities();
    return Promise.resolve(buildInstructionPlan(capabilities, context, this.instructionFileName));
  }
}
