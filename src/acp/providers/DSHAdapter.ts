import { assertACPProtocolV1 } from '@/acp/core';
import type { ACPInitializeResponse, AgentCapabilities } from '@/contracts/agent';
import type { AgentBackendKind, GrindSettings } from '@/contracts/settings';

import { BaseACPAdapter } from './BaseACPAdapter';
import type { ModelValueStyle } from './modelConfig';

export class DSHAdapter extends BaseACPAdapter {
  override readonly id = 'dsh';
  override readonly displayName = 'DeepSeek Harness (DSH)';
  override readonly backend: AgentBackendKind = 'dsh';
  override readonly instructionFileName = 'AGENTS.md';
  override readonly modelValueStyle: ModelValueStyle = 'dsh';

  protected override resolveCommandCandidates(settings: GrindSettings): { binaryNames: readonly string[]; configuredPath: string; isCustomCommand: boolean } {
    return { binaryNames: ['dsh'], configuredPath: settings.cliPath, isCustomCommand: false };
  }

  protected override launchArgs(_settings: GrindSettings): readonly string[] {
    return ['--profile', 'acp'];
  }

  protected override buildDefaultCapabilities(): AgentCapabilities {
    return {
      protocolVersion: 1,
      mcp: { stdio: true, http: true },
      load: false,
      resume: true,
      list: true,
      close: true,
      images: false,
      systemPromptAppend: false,
      workspaceInstructions: true,
      configOptions: true,
    };
  }

  protected override computeCapabilities(response: ACPInitializeResponse): AgentCapabilities {
    assertACPProtocolV1(response);
    const agent = response.agentCapabilities;
    const sessions = agent?.sessionCapabilities;
    return {
      protocolVersion: 1,
      mcp: {
        stdio: true,
        http: agent?.mcpCapabilities?.http === true,
      },
      // Official @deepseek-ai/dsh-acp explicitly omits session/load and _meta extensions.
      load: false,
      resume: sessions?.resume != null,
      list: sessions?.list != null,
      close: sessions?.close != null,
      images: agent?.promptCapabilities?.image === true,
      systemPromptAppend: false,
      workspaceInstructions: true,
      configOptions: true,
    };
  }
}
