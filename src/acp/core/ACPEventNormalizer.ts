import type {
  ContentBlock,
  SessionUpdate,
  ToolCallContent,
  ToolCallStatus,
} from '@agentclientprotocol/sdk';

export type ACPToolUIStatus = 'pending' | 'in_progress' | 'completed' | 'failed';
export type ACPToolPhase = 'started' | 'progress' | 'completed' | 'failed';

type NormalizedACPEventBody =
  | {
      readonly kind: 'message_chunk';
      readonly role: 'assistant' | 'user' | 'thought';
      readonly text: string;
      readonly content: ContentBlock;
      readonly messageId: string | null;
      readonly isFirstChunk: boolean;
      readonly update: SessionUpdate;
    }
  | {
      readonly kind: 'tool';
      readonly toolUpdateKind: 'tool_call' | 'tool_call_update';
      readonly toolCallId: string;
      readonly title: string;
      readonly toolName: string;
      readonly toolKind: string | null;
      readonly status: ToolCallStatus;
      readonly uiStatus: ACPToolUIStatus;
      readonly phase: ACPToolPhase;
      readonly input: Record<string, unknown>;
      readonly outputText?: string | undefined;
      readonly hasRawOutput: boolean;
      readonly progressOnly: true;
      readonly update: SessionUpdate;
    }
  | { readonly kind: 'plan'; readonly entries: Extract<SessionUpdate, { sessionUpdate: 'plan' }>['entries']; readonly update: SessionUpdate }
  | { readonly kind: 'available_commands'; readonly commands: Extract<SessionUpdate, { sessionUpdate: 'available_commands_update' }>['availableCommands']; readonly update: SessionUpdate }
  | { readonly kind: 'current_mode'; readonly modeId: string; readonly update: SessionUpdate }
  | { readonly kind: 'config_options'; readonly configOptions: Extract<SessionUpdate, { sessionUpdate: 'config_option_update' }>['configOptions']; readonly update: SessionUpdate }
  | { readonly kind: 'session_info'; readonly title?: string | null | undefined; readonly updatedAt?: string | null | undefined; readonly update: SessionUpdate }
  | { readonly kind: 'usage'; readonly update: SessionUpdate }
  | { readonly kind: 'other'; readonly sessionUpdate: string; readonly update: SessionUpdate };

export type NormalizedACPEvent = NormalizedACPEventBody & { readonly duplicate: boolean };

interface ToolSnapshot {
  title: string;
  toolName: string;
  toolKind: string | null;
  status: ToolCallStatus;
  input: Record<string, unknown>;
  outputText?: string | undefined;
}

export interface NormalizeOptions {
  readonly replay?: boolean;
}

export class ACPEventNormalizer {
  private readonly seenMessageStarts = new Set<string>();
  private readonly seenReplayKeys = new Set<string>();
  private readonly tools = new Map<string, ToolSnapshot>();

  get hasOpenTools(): boolean {
    for (const tool of this.tools.values()) {
      if (tool.status !== 'completed' && tool.status !== 'failed') return true;
    }
    return false;
  }

  reset(): void {
    this.seenMessageStarts.clear();
    this.seenReplayKeys.clear();
    this.tools.clear();
  }

  normalize(update: SessionUpdate, options: NormalizeOptions = {}): NormalizedACPEvent {
    const body = this.normalizeBody(update);
    let duplicate = false;
    if (options.replay) {
      const key = replayKeyOf(update);
      if (key !== null) {
        duplicate = this.seenReplayKeys.has(key);
        this.seenReplayKeys.add(key);
      }
    }
    return { ...body, duplicate };
  }

  private normalizeBody(update: SessionUpdate): NormalizedACPEventBody {
    switch (update.sessionUpdate) {
      case 'user_message_chunk':
        return this.messageBody('user', update);
      case 'agent_message_chunk':
        return this.messageBody('assistant', update);
      case 'agent_thought_chunk':
        return this.messageBody('thought', update);
      case 'tool_call': {
        const status = update.status ?? 'pending';
        const title = nonEmpty(update.title) ?? nonEmpty(update.kind) ?? 'tool';
        const toolKind = nonEmpty(update.kind);
        const input = normalizeToolInput(update.rawInput);
        const outputText = renderToolOutput(update.content, update.rawOutput);
        const previous = this.tools.get(update.toolCallId);
        this.tools.set(update.toolCallId, {
          title,
          toolName: title,
          toolKind: toolKind ?? previous?.toolKind ?? null,
          status,
          input,
          ...(outputText !== undefined ? { outputText } : previous?.outputText !== undefined ? { outputText: previous.outputText } : {}),
        });
        return this.toolBody(update.toolCallId, this.tools.get(update.toolCallId), 'tool_call', !previous, update);
      }
      case 'tool_call_update': {
        const previous = this.tools.get(update.toolCallId);
        const toolKind = nonEmpty(update.kind) ?? previous?.toolKind ?? null;
        const title = nonEmpty(update.title) ?? previous?.title ?? toolKind ?? 'tool';
        const status = update.status ?? previous?.status ?? 'pending';
        const input = update.rawInput !== undefined && update.rawInput !== null ? normalizeToolInput(update.rawInput) : (previous?.input ?? {});
        const outputText = renderToolOutput(update.content ?? undefined, update.rawOutput ?? undefined) ?? previous?.outputText;
        const snapshot: ToolSnapshot = {
          title,
          toolName: title,
          toolKind,
          status,
          input,
          ...(outputText !== undefined ? { outputText } : {}),
        };
        this.tools.set(update.toolCallId, snapshot);
        return this.toolBody(update.toolCallId, snapshot, 'tool_call_update', !previous, update);
      }
      case 'plan':
        return { kind: 'plan', entries: update.entries, update };
      case 'available_commands_update':
        return { kind: 'available_commands', commands: update.availableCommands, update };
      case 'current_mode_update':
        return { kind: 'current_mode', modeId: update.currentModeId, update };
      case 'config_option_update':
        return { kind: 'config_options', configOptions: update.configOptions, update };
      case 'session_info_update':
        return {
          kind: 'session_info',
          ...(update.title !== undefined ? { title: update.title } : {}),
          ...(update.updatedAt !== undefined ? { updatedAt: update.updatedAt } : {}),
          update,
        };
      case 'usage_update':
        return { kind: 'usage', update };
      default: {
        const raw: { readonly sessionUpdate?: unknown } = update;
        return {
          kind: 'other',
          sessionUpdate: typeof raw.sessionUpdate === 'string' ? raw.sessionUpdate : 'unknown',
          update,
        };
      }
    }
  }

  private messageBody(
    role: 'assistant' | 'user' | 'thought',
    update: Extract<SessionUpdate, { sessionUpdate: 'agent_message_chunk' | 'user_message_chunk' | 'agent_thought_chunk' }>,
  ): NormalizedACPEventBody {
    const messageId = update.messageId ?? null;
    const key = `${role}:${messageId ?? '\u0000anonymous'}`;
    const isFirstChunk = !this.seenMessageStarts.has(key);
    this.seenMessageStarts.add(key);
    return {
      kind: 'message_chunk',
      role,
      text: renderACPContentBlock(update.content),
      content: update.content,
      messageId,
      isFirstChunk,
      update,
    };
  }

  private toolBody(
    toolCallId: string,
    snapshot: ToolSnapshot | undefined,
    toolUpdateKind: 'tool_call' | 'tool_call_update',
    isNew: boolean,
    update: SessionUpdate,
  ): NormalizedACPEventBody {
    const current: ToolSnapshot = snapshot ?? { title: 'tool', toolName: 'tool', toolKind: null, status: 'pending', input: {} };
    const phase: ACPToolPhase =
      current.status === 'completed'
        ? 'completed'
        : current.status === 'failed'
          ? 'failed'
          : toolUpdateKind === 'tool_call' && isNew
            ? 'started'
            : 'progress';
    return {
      kind: 'tool',
      toolUpdateKind,
      toolCallId,
      title: current.title,
      toolName: current.toolName,
      toolKind: current.toolKind,
      status: current.status,
      uiStatus: current.status,
      phase,
      input: current.input,
      ...(current.outputText !== undefined ? { outputText: current.outputText } : {}),
      hasRawOutput: update.sessionUpdate === 'tool_call'
        ? update.rawOutput !== undefined && update.rawOutput !== null
        : update.sessionUpdate === 'tool_call_update' && update.rawOutput !== undefined && update.rawOutput !== null,
      progressOnly: true,
      update,
    };
  }
}

function nonEmpty(value: string | null | undefined): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function replayKeyOf(update: SessionUpdate): string | null {
  if (update.sessionUpdate === 'agent_message_chunk' || update.sessionUpdate === 'user_message_chunk' || update.sessionUpdate === 'agent_thought_chunk') {
    return JSON.stringify([update.sessionUpdate, update.messageId ?? null, update.content]);
  }
  return null;
}

export function normalizeToolInput(rawInput: unknown): Record<string, unknown> {
  if (rawInput !== null && typeof rawInput === 'object' && !Array.isArray(rawInput)) {
    return rawInput as Record<string, unknown>;
  }
  return rawInput === undefined ? {} : { value: rawInput };
}

export function renderACPContentBlock(content: ContentBlock): string {
  switch (content.type) {
    case 'text':
      return content.text;
    case 'image':
      return content.uri ? `[image: ${content.uri}]` : `[image: ${content.mimeType}]`;
    case 'audio':
      return `[audio: ${content.mimeType}]`;
    case 'resource_link':
      return content.title || content.name || content.uri;
    case 'resource':
      return 'text' in content.resource ? content.resource.text : `[resource: ${content.resource.uri}]`;
  }
}

function renderToolOutput(content: readonly ToolCallContent[] | undefined, rawOutput: unknown): string | undefined {
  if (content && content.length > 0) {
    const rendered = content
      .map((entry) => {
        switch (entry.type) {
          case 'content':
            return renderACPContentBlock(entry.content);
          case 'diff':
            return `Diff: ${entry.path}`;
          case 'terminal':
            return `Terminal: ${entry.terminalId}`;
        }
      })
      .filter((text) => text.length > 0);
    if (rendered.length > 0) return rendered.join('\n\n');
  }
  if (rawOutput === undefined || rawOutput === null) return undefined;
  if (typeof rawOutput === 'string') return rawOutput;
  if (typeof rawOutput === 'number' || typeof rawOutput === 'boolean') return String(rawOutput);
  try {
    return JSON.stringify(rawOutput) ?? '[unserializable]';
  } catch {
    return '[unserializable]';
  }
}
