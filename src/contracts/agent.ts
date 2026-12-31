import type {
  ContentBlock,
  InitializeResponse,
  McpServer,
  PromptResponse,
  RequestPermissionRequest,
  RequestPermissionResponse,
  SessionConfigOption,
  SessionUpdate,
} from '@agentclientprotocol/sdk';

import type { AcpSessionId, CourseId } from './ids';
import type { GrindLocale, GrindSettings, ReasoningEffort } from './settings';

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
  /** Supports `session/load` (history replay) per migration-plan §4.5 fallback step 2. */
  readonly load: boolean;
  /** Supports `session/resume` without replay per migration-plan §4.5 fallback step 1. */
  readonly resume: boolean;
  /** Supports `session/list` for discovering persistent agent sessions. */
  readonly list: boolean;
  readonly close: boolean;
  /** Backend-level image protocol support. Does NOT prove the selected model accepts image input. */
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

export interface SessionBinding {
  readonly courseId: CourseId;
  readonly agentId: string;
  readonly acpSessionId: AcpSessionId;
  readonly model?: string | undefined;
  readonly effort?: ReasoningEffort | undefined;
}

export interface OpenSessionRequest {
  readonly courseId: CourseId;
  readonly agentId: string;
  /** Absolute per-course workspace directory; never the Vault root. */
  readonly cwd: string;
  readonly mcpServers: readonly McpServer[];
  /** Resolves MCP servers after initialize using negotiated capabilities (e.g. HTTP vs stdio bridge). */
  readonly resolveMcpServers?: ((capabilities: AgentCapabilities) => readonly McpServer[]) | undefined;
  readonly model?: string | undefined;
  readonly effort?: ReasoningEffort | undefined;
  /** Persisted binding from a previous run when restoring after restart. */
  readonly previousBinding?: SessionBinding | undefined;
  /** Local summary injected when resuming by starting a fresh session. */
  readonly courseSummary?: string | undefined;
}

/**
 * Per-course ACP session manager contract (one managed process per course in v0.1,
 * serial prompts, cancel waits for terminal state, resume -> load -> fresh-session
 * recovery order, close=false falls back to process exit).
 */
export interface ACPSessionManager {
  openSession(request: OpenSessionRequest, signal?: AbortSignal): Promise<ACPSession>;
  getSession(courseId: CourseId): ACPSession | undefined;
  listBindings(): readonly SessionBinding[];
  cancel(courseId: CourseId): Promise<void>;
  closeSession(courseId: CourseId): Promise<void>;
  closeAll(): Promise<void>;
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
  /** Optional model-level modality check for `book_read look:true` (AgentCapabilities.images is protocol-only). */
  modelSupportsImages?(session: ACPSession): Promise<boolean>;
  prepareInstructions(context: InstructionContext): Promise<InstructionPlan>;
}

export type PermissionRequestHandler = (request: RequestPermissionRequest) => Promise<RequestPermissionResponse>;
