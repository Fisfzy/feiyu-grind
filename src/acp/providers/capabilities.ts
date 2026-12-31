import type { SessionCapabilities } from '@agentclientprotocol/sdk';

import { assertACPProtocolV1 } from '@/acp/core';
import type { ACPInitializeResponse, AgentCapabilities } from '@/contracts/agent';

interface SessionCapabilitiesWire extends SessionCapabilities {
  // Newer ACP v1 fields beyond SDK 1.4.0's generated type; client() preserves them at runtime.
  readonly systemPrompt?: unknown;
  readonly options?: unknown;
}

export function isCapabilityObject(value: unknown): boolean {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Reads official ACP v1 session capabilities without _meta guesses.
 * - sessionCapabilities.systemPrompt `{}` advertises append (`mode.override` is separate and unused).
 * - sessionCapabilities.options `{}` advertises session/options and setup/set_config_option state.
 * - workspaceInstructions is our local desktop file fallback policy, not a protocol advertisement.
 */
export function readStandardSessionCapabilities(
  response: ACPInitializeResponse,
  localWorkspaceInstructionFallback = true,
): AgentCapabilities {
  assertACPProtocolV1(response);
  const agent = response.agentCapabilities;
  const sessions = agent?.sessionCapabilities as SessionCapabilitiesWire | undefined;
  return {
    protocolVersion: 1,
    mcp: {
      stdio: true,
      http: agent?.mcpCapabilities?.http === true,
    },
    load: agent?.loadSession === true,
    resume: sessions?.resume != null,
    list: sessions?.list != null,
    close: sessions?.close != null,
    images: agent?.promptCapabilities?.image === true,
    systemPromptAppend: isCapabilityObject(sessions?.systemPrompt),
    workspaceInstructions: localWorkspaceInstructionFallback,
    configOptions: isCapabilityObject(sessions?.options),
  };
}
