import type { ACPInitializeResponse, AgentCapabilities, AgentLaunchSpec } from '@/contracts/agent';
import type { AgentBackendKind, GrindSettings } from '@/contracts/settings';
import { validateCustomBackend } from '@/contracts/settings';

import { BaseACPAdapter } from './BaseACPAdapter';
import { readStandardSessionCapabilities } from './capabilities';
import { BackendUnavailableError } from './errors';
import type { ModelValueStyle } from './modelConfig';
import type { ProviderAdapterOptions } from './types';

export interface GenericACPAdapterOptions extends ProviderAdapterOptions {
  readonly id?: string;
  readonly displayName?: string;
  readonly instructionFileName?: string;
}

export class GenericACPAdapter extends BaseACPAdapter {
  override readonly id: string;
  override readonly displayName: string;
  override readonly backend: AgentBackendKind = 'custom';
  override readonly instructionFileName: string;
  override readonly modelValueStyle: ModelValueStyle = 'generic';

  constructor(options: GenericACPAdapterOptions = {}) {
    super(options);
    this.id = options.id ?? 'custom';
    this.displayName = options.displayName ?? '自定义 ACP Agent';
    this.instructionFileName = options.instructionFileName ?? 'AGENTS.md';
  }

  protected override resolveCommandCandidates(settings: GrindSettings): { binaryNames: readonly string[]; configuredPath: string; isCustomCommand: boolean } {
    const command = settings.customCommand.trim();
    return {
      binaryNames: command ? [command] : ['custom-acp'],
      configuredPath: command,
      isCustomCommand: true,
    };
  }

  override detectCli(settings: GrindSettings) {
    if (settings.customCommand.trim().length === 0) {
      return {
        backend: this.backend,
        adapterId: this.id,
        available: false,
        command: null,
        configuredPath: '',
        source: 'not-found' as const,
        binaryName: settings.customCommand.trim() || 'custom-acp',
        searchedDirs: [],
        issue: new BackendUnavailableError('自定义后端需要填写启动命令', { details: { missingCustomCommand: true } }),
      };
    }
    return super.detectCli(settings);
  }

  override async resolveLaunch(settings: GrindSettings): Promise<AgentLaunchSpec> {
    validateCustomBackend(settings);
    return super.resolveLaunch(settings);
  }

  protected override launchArgs(settings: GrindSettings): readonly string[] {
    return [...settings.customArgs];
  }

  protected override resolveLaunchEnv(_settings: GrindSettings): Record<string, string> {
    // Generic agents never receive provider-specific API keys implicitly.
    return {};
  }

  protected override buildDefaultCapabilities(): AgentCapabilities {
    return {
      protocolVersion: 1,
      mcp: { stdio: true, http: false },
      load: false,
      resume: false,
      list: false,
      close: false,
      images: false,
      systemPromptAppend: false,
      workspaceInstructions: true,
      configOptions: false,
    };
  }

  protected override computeCapabilities(response: ACPInitializeResponse): AgentCapabilities {
    return readStandardSessionCapabilities(response, true);
  }
}
