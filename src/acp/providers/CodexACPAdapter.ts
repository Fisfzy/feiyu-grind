import type { ACPInitializeResponse, AgentCapabilities } from '@/contracts/agent';
import type { AgentBackendKind, GrindSettings } from '@/contracts/settings';

import { BaseACPAdapter } from './BaseACPAdapter';
import { readStandardSessionCapabilities } from './capabilities';
import type { ModelValueStyle } from './modelConfig';

export class CodexACPAdapter extends BaseACPAdapter {
  override readonly id = 'codex';
  override readonly displayName = 'Codex';
  override readonly backend: AgentBackendKind = 'codex';
  override readonly instructionFileName = 'AGENTS.md';
  override readonly modelValueStyle: ModelValueStyle = 'generic';

  protected override resolveCommandCandidates(settings: GrindSettings): { binaryNames: readonly string[]; configuredPath: string; isCustomCommand: boolean } {
    return { binaryNames: ['codex-acp'], configuredPath: settings.cliPath, isCustomCommand: false };
  }

  protected override launchArgs(_settings: GrindSettings): readonly string[] {
    return [];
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
