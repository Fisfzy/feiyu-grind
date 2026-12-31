import type {
  ContentBlock,
  InitializeResponse,
  PromptResponse,
  RequestPermissionRequest,
  RequestPermissionResponse,
  SessionConfigOption,
  SessionUpdate,
} from '@agentclientprotocol/sdk';

import type { AcpSessionId, CourseId } from './ids';
import type { GrindLocale, GrindSettings } from './settings';

export type ACPInitializeResponse = InitializeResponse;
export type { ContentBlock, PromptResponse, RequestPermissionRequest, RequestPermissionResponse, SessionConfigOption, SessionUpdate };

export const ACP_PROTOCOL_VERSION = 1 as const;

export interface AgentLaunchSpec {
  readonly command: string;
  readonly args: readonly string[];
  readonly cwd?: string | undefined;
  readonly env?: Readonly<Record<string, string>> | undefined;
}

export interface AgentCapabilities {
  readonly protocolVersion: 1;
  readonly mcp: { readonly stdio: boolean; readonly http: boolean };
  readonly resume: boolean;
  readonly close: boolean;
  readonly images: boolean;
  readonly systemPromptAppend: boolean;
  readonly workspaceInstructions: boolean;
  readonly configOptions: boolean;
}

export type ModelSelection = {
  readonly modelId: string;
  readonly configId?: string | undefined;
  readonly thoughtLevel?: string | undefined;
};

export type ACPSessionState = 'starting' | 'idle' | 'prompting' | 'closed' | 'error';

export interface ACPSession {
  readonly courseId: CourseId;
  readonly acpSessionId: AcpSessionId;
  readonly agentId: string;
  readonly state: ACPSessionState;
  prompt(input: string | readonly ContentBlock[], options?: { signal?: AbortSignal }): Promise<PromptResponse>;
  cancel(): Promise<void>;
  close(): Promise<void>;
  setConfigOption(configId: string, value: string | boolean): Promise<readonly SessionConfigOption[]>;
}

export interface InstructionContext {
  readonly courseId: CourseId;
  readonly workspaceDir: string;
  readonly locale: GrindLocale;
  readonly courseSummary?: string | undefined;
  readonly protocolText?: string | undefined;
}

export interface InstructionPlan {
  readonly systemPromptAppend?: string | undefined;
  readonly workspaceInstructions?: { readonly relativePath: string; readonly content: string } | undefined;
  readonly initialPromptPrefix?: string | undefined;
}

export type InstructionDeliveryMode = 'system-prompt-append' | 'workspace-file' | 'first-prompt';

export function selectInstructionDelivery(capabilities: AgentCapabilities): InstructionDeliveryMode {
  if (capabilities.systemPromptAppend) return 'system-prompt-append';
  if (capabilities.workspaceInstructions) return 'workspace-file';
  return 'first-prompt';
}

export interface AgentAdapter {
  readonly id: string;
  readonly displayName: string;
  resolveLaunch(settings: GrindSettings): Promise<AgentLaunchSpec>;
  readCapabilities(response: ACPInitializeResponse): AgentCapabilities;
  selectModel(session: ACPSession, selection: ModelSelection): Promise<void>;
  prepareInstructions(context: InstructionContext): Promise<InstructionPlan>;
}

export type PermissionRequestHandler = (request: RequestPermissionRequest) => Promise<RequestPermissionResponse>;
