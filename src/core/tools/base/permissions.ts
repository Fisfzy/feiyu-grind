import { isAbsolute, relative, resolve } from 'node:path';

import type {
  PermissionOption,
  PermissionOptionKind,
  RequestPermissionRequest,
  RequestPermissionResponse,
} from '@agentclientprotocol/sdk';

import type { TeachingToolRegistry } from './TeachingToolRegistry';

export type PermissionUserDecision = 'allow' | 'reject' | 'cancel';

export interface PermissionConfirmationPrompt {
  readonly request: RequestPermissionRequest;
  readonly reason: string;
  readonly signal: AbortSignal;
}

export type PermissionConfirmHandler = (prompt: PermissionConfirmationPrompt) => Promise<PermissionUserDecision>;

export interface ToolPermissionPolicyOptions {
  readonly courseWorkspaceDir?: string;
  readonly allowedReadRoots?: readonly string[];
  readonly autoAllowToolNames?: readonly string[];
  readonly autoAllowTeachingTools?: boolean;
  /** Defaults to true; set false so read-only non-teaching calls also require confirmation. */
  readonly autoAllowReadOnly?: boolean;
  readonly isInternalTeachingTool?: (request: RequestPermissionRequest) => boolean;
}

export interface ToolPermissionDecision {
  readonly action: 'auto-allow' | 'ask';
  readonly reason: string;
}

const READ_ONLY_KINDS = new Set(['read', 'search', 'think']);
const ALWAYS_CONFIRM_KINDS = new Set(['execute', 'fetch', 'delete', 'move']);

function isPathInside(root: string, target: string): boolean {
  const rel = relative(resolve(root), resolve(target));
  return rel === '' || (!rel.startsWith('..') && !isAbsolute(rel));
}

function optionByKinds(options: readonly PermissionOption[], kinds: readonly PermissionOptionKind[]): PermissionOption | undefined {
  for (const kind of kinds) {
    const match = options.find((option) => option.kind === kind);
    if (match) return match;
  }
  return undefined;
}

export function classifyToolPermission(
  request: RequestPermissionRequest,
  options: ToolPermissionPolicyOptions = {},
): ToolPermissionDecision {
  const tool = request.toolCall;
  const kind = tool.kind ?? 'other';
  const rawName = tool.name ?? tool.title ?? '';

  if (ALWAYS_CONFIRM_KINDS.has(kind)) {
    return { action: 'ask', reason: kind === 'execute' ? 'Shell or command execution requires learner confirmation.' : 'External or destructive operation requires confirmation.' };
  }

  const paths = (tool.locations ?? []).map((location) => location.path).filter((p) => p.length > 0);
  const workspaceDir = options.courseWorkspaceDir;
  if (workspaceDir && kind !== 'read' && kind !== 'search' && paths.some((p) => !isPathInside(workspaceDir, p))) {
    return { action: 'ask', reason: 'Write outside the bound course workspace requires confirmation.' };
  }
  const readRoots = options.allowedReadRoots;
  if (readRoots && readRoots.length > 0) {
    const outsideRead = paths.some((p) => !readRoots.some((root) => isPathInside(root, p)));
    if (outsideRead) return { action: 'ask', reason: 'Path outside the allowed Vault/course scope requires confirmation.' };
  }

  if (options.autoAllowToolNames?.includes(rawName)) {
    return { action: 'auto-allow', reason: 'Tool is explicitly listed as auto-allowed.' };
  }
  // DSH may provide only a server-qualified title. Pass it through the same
  // server and registry check as a name, without changing the modal request.
  const candidate = teachingToolCandidate(tool.name, tool.title);
  const teachingRequest = candidate && tool.name == null
    ? { ...request, toolCall: { ...tool, name: candidate } }
    : request;
  if (options.autoAllowTeachingTools && options.isInternalTeachingTool?.(teachingRequest)) {
    return { action: 'auto-allow', reason: 'Internal teaching tool is covered by the auto-allow policy.' };
  }
  if (options.autoAllowReadOnly !== false && READ_ONLY_KINDS.has(kind)) {
    return { action: 'auto-allow', reason: 'Read-only tool call.' };
  }
  return { action: 'ask', reason: 'Tool may modify state and requires learner confirmation.' };
}

function teachingToolCandidate(name?: string | null, title?: string | null): string | undefined {
  return name ?? (title?.startsWith('mcp__') ? title : undefined);
}

/** Only a fully qualified MCP title can stand in for an absent name. */
export function matchRegisteredTeachingToolName(
  name: string | null | undefined,
  registry: Pick<TeachingToolRegistry, 'get'>,
  serverNames: readonly string[],
  title?: string | null,
): string | null {
  const candidate = teachingToolCandidate(name, title);
  if (typeof candidate !== 'string' || candidate.length === 0) return null;
  const qualified = candidate.startsWith('mcp__');
  if (!qualified && registry.get(candidate) !== undefined) return candidate;
  for (const server of serverNames) {
    if (!server) continue;
    const prefixes = qualified ? [`mcp__${server}__`] : [`${server}: `, `${server}/`];
    for (const prefix of prefixes) {
      if (candidate.startsWith(prefix)) {
        const toolName = candidate.slice(prefix.length);
        if (toolName.length > 0 && registry.get(toolName) !== undefined) return toolName;
      }
    }
  }
  return null;
}

function raceAbort<T>(promise: Promise<T>, signal: AbortSignal): Promise<T | typeof ABORTED> {
  if (signal.aborted) {
    void promise.catch(() => undefined);
    return Promise.resolve(ABORTED);
  }
  return new Promise((resolvePromise, rejectPromise) => {
    const onAbort = () => {
      signal.removeEventListener('abort', onAbort);
      resolvePromise(ABORTED);
    };
    signal.addEventListener('abort', onAbort, { once: true });
    promise.then(
      (value) => {
        signal.removeEventListener('abort', onAbort);
        resolvePromise(value);
      },
      (error: unknown) => {
        signal.removeEventListener('abort', onAbort);
        rejectPromise(error instanceof Error ? error : new Error(String(error)));
      },
    );
  });
}

const ABORTED = Symbol('permission-aborted');

/**
 * ACP permission policy gate. The UI owns native Modal rendering via `confirm`;
 * `dispose()` aborts and cancels every pending request (including prompts that
 * ignore their AbortSignal) so a late click cannot authorize work after unload.
 */
export class TeachingPermissionGate {
  readonly #confirm: PermissionConfirmHandler;
  readonly #policy: ToolPermissionPolicyOptions;
  readonly #pending = new Set<AbortController>();
  #disposed = false;

  constructor(confirm: PermissionConfirmHandler, policy: ToolPermissionPolicyOptions = {}) {
    this.#confirm = confirm;
    this.#policy = policy;
  }

  get pendingCount(): number {
    return this.#pending.size;
  }

  get disposed(): boolean {
    return this.#disposed;
  }

  async handle(request: RequestPermissionRequest): Promise<RequestPermissionResponse> {
    const cancelled: RequestPermissionResponse = { outcome: { outcome: 'cancelled' } };
    if (this.#disposed) return cancelled;

    const decision = classifyToolPermission(request, this.#policy);
    if (decision.action === 'auto-allow') {
      const allow = optionByKinds(request.options, ['allow_once', 'allow_always']);
      return allow ? { outcome: { outcome: 'selected', optionId: allow.optionId } } : cancelled;
    }

    const controller = new AbortController();
    this.#pending.add(controller);
    try {
      const userDecision = await raceAbort(this.#confirm({ request, reason: decision.reason, signal: controller.signal }), controller.signal)
        .catch(() => 'reject' as const);
      if (this.#disposed || controller.signal.aborted || userDecision === 'cancel') return cancelled;
      const option = userDecision === 'allow'
        ? optionByKinds(request.options, ['allow_once', 'allow_always'])
        : optionByKinds(request.options, ['reject_once', 'reject_always']);
      return option ? { outcome: { outcome: 'selected', optionId: option.optionId } } : cancelled;
    } finally {
      this.#pending.delete(controller);
    }
  }

  dispose(): void {
    if (this.#disposed) return;
    this.#disposed = true;
    for (const controller of this.#pending) controller.abort();
    this.#pending.clear();
  }
}
