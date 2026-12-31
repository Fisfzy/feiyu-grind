import { PROTOCOL_VERSION } from '@agentclientprotocol/sdk';

import type { ACPInitializeResponse, AgentCapabilities } from '@/contracts/agent';
import { ACP_PROTOCOL_VERSION } from '@/contracts/agent';
import { GrindError } from '@/contracts/errors';

export function assertACPProtocolV1(response: ACPInitializeResponse): void {
  if (response.protocolVersion !== ACP_PROTOCOL_VERSION) {
    throw new GrindError(
      'protocol',
      `ACP 协议版本不兼容：期望 ${String(ACP_PROTOCOL_VERSION)}，后端返回 ${String(response.protocolVersion)}`,
      { details: { expected: ACP_PROTOCOL_VERSION, received: response.protocolVersion } },
    );
  }
}

export function readACPAgentCapabilities(response: ACPInitializeResponse): AgentCapabilities {
  assertACPProtocolV1(response);
  const agent = response.agentCapabilities;
  const sessions = agent?.sessionCapabilities;
  return {
    protocolVersion: PROTOCOL_VERSION,
    mcp: {
      stdio: true,
      http: Boolean(agent?.mcpCapabilities?.http),
    },
    load: agent?.loadSession === true,
    resume: sessions?.resume != null,
    list: sessions?.list != null,
    close: sessions?.close != null,
    images: agent?.promptCapabilities?.image === true,
    systemPromptAppend: agent?._meta?.systemPromptAppend === true,
    workspaceInstructions: agent?._meta?.workspaceInstructions !== false,
    configOptions: agent?._meta?.configOptions !== false,
  };
}
