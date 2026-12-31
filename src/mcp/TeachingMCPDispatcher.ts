import { GrindError } from '@/contracts/errors';
import type { CourseId, RunId } from '@/contracts/ids';
import { createRunId } from '@/contracts/ids';
import { toMcpCallToolResult } from '@/contracts/tools';
import type { TeachingToolRegistry, TeachingToolVisibilityContext } from '@/core/tools/base/TeachingToolRegistry';

import {
  listVisibleMCPTools,
  TEACHING_MCP_SERVER_NAME,
  TEACHING_MCP_SERVER_VERSION,
} from './MCPToolSchemas';

export const MCP_SUPPORTED_PROTOCOL_VERSIONS = [
  '2025-11-25',
  '2025-06-18',
  '2025-03-26',
  '2024-11-05',
  '2024-10-07',
] as const;

const INVALID_REQUEST = -32600;
const METHOD_NOT_FOUND = -32601;
const INVALID_PARAMS = -32602;
const INTERNAL_ERROR = -32603;

export type JSONRPCId = string | number;

export type JSONRPCResponse =
  | { readonly jsonrpc: '2.0'; readonly id: JSONRPCId; readonly result: unknown }
  | { readonly jsonrpc: '2.0'; readonly id: JSONRPCId | null; readonly error: { readonly code: number; readonly message: string } };

export type VisibilityExtras = Omit<TeachingToolVisibilityContext, 'courseId'>;

export interface TeachingMCPDispatcherOptions {
  readonly registry: TeachingToolRegistry;
  readonly courseId: CourseId;
  readonly runId?: RunId;
  readonly visibility?: VisibilityExtras | (() => VisibilityExtras);
  readonly serverName?: string;
  readonly serverVersion?: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isRequestId(value: unknown): value is JSONRPCId {
  return typeof value === 'string' || (typeof value === 'number' && Number.isFinite(value));
}

function errorResponse(id: JSONRPCId | null, code: number, message: string): JSONRPCResponse {
  return { jsonrpc: '2.0', id, error: { code, message } };
}

function requestIdOf(message: unknown): JSONRPCId | null {
  return isRecord(message) && isRequestId(message.id) ? message.id : null;
}

/**
 * Minimal stateless MCP JSON-RPC server bound to one course route. `courseId` and
 * `runId` only come from this route context, never from model-supplied arguments.
 */
export class TeachingMCPDispatcher {
  readonly #registry: TeachingToolRegistry;
  readonly #visibility: TeachingMCPDispatcherOptions['visibility'];
  readonly #serverName: string;
  readonly #serverVersion: string;
  readonly #inFlight = new Map<JSONRPCId, AbortController>();
  #runId: RunId;
  #disposed = false;
  readonly courseId: CourseId;

  constructor(options: TeachingMCPDispatcherOptions) {
    if (typeof options.courseId !== 'string' || options.courseId.trim().length === 0) {
      throw new GrindError('validation', 'MCP dispatcher requires a bound courseId');
    }
    this.#registry = options.registry;
    this.courseId = options.courseId;
    this.#runId = options.runId ?? createRunId();
    this.#visibility = options.visibility;
    this.#serverName = options.serverName ?? TEACHING_MCP_SERVER_NAME;
    this.#serverVersion = options.serverVersion ?? TEACHING_MCP_SERVER_VERSION;
  }

  get runId(): RunId {
    return this.#runId;
  }

  get inFlightCount(): number {
    return this.#inFlight.size;
  }

  get disposed(): boolean {
    return this.#disposed;
  }

  setRunId(runId: RunId): void {
    if (!this.#disposed) this.#runId = runId;
  }

  #visibilityContext(): TeachingToolVisibilityContext {
    const extras = typeof this.#visibility === 'function' ? this.#visibility() : (this.#visibility ?? {});
    return { ...extras, courseId: this.courseId };
  }

  async handle(message: unknown, signal?: AbortSignal): Promise<JSONRPCResponse | readonly JSONRPCResponse[] | undefined> {
    if (this.#disposed) {
      return Array.isArray(message)
        ? [errorResponse(null, INVALID_REQUEST, 'MCP dispatcher is disposed')]
        : errorResponse(requestIdOf(message), INVALID_REQUEST, 'MCP dispatcher is disposed');
    }

    if (Array.isArray(message)) {
      if (message.length === 0) return errorResponse(null, INVALID_REQUEST, 'Empty JSON-RPC batch');
      const results = await Promise.all(message.map((item) => this.#handleSingle(item, signal)));
      const responses = results.flatMap((item) => item === undefined ? [] : Array.isArray(item) ? item : [item]);
      return responses.length > 0 ? responses : undefined;
    }
    return this.#handleSingle(message, signal);
  }

  async #handleSingle(message: unknown, signal?: AbortSignal): Promise<JSONRPCResponse | undefined> {
    if (!isRecord(message) || message.jsonrpc !== '2.0') {
      return errorResponse(null, INVALID_REQUEST, 'Invalid JSON-RPC message');
    }
    const { id, method } = message;
    if (typeof method !== 'string') {
      if ('result' in message || 'error' in message) return undefined;
      return errorResponse(null, INVALID_REQUEST, 'Invalid JSON-RPC method');
    }

    if (id === undefined) {
      if (method === 'notifications/cancelled' && isRecord(message.params)) {
        const requestId = message.params.requestId;
        if (isRequestId(requestId)) this.#inFlight.get(requestId)?.abort();
      }
      return undefined;
    }
    if (!isRequestId(id)) return errorResponse(null, INVALID_REQUEST, 'Invalid JSON-RPC request id');

    const params = message.params === undefined ? {} : message.params;
    if (!isRecord(params)) return errorResponse(id, INVALID_PARAMS, 'Expected an object for params');
    if (signal?.aborted) return errorResponse(id, INTERNAL_ERROR, 'Request was cancelled before execution');

    switch (method) {
      case 'initialize': {
        const requested = params.protocolVersion;
        const protocolVersion = typeof requested === 'string' && (MCP_SUPPORTED_PROTOCOL_VERSIONS as readonly string[]).includes(requested)
          ? requested
          : MCP_SUPPORTED_PROTOCOL_VERSIONS[0];
        return {
          jsonrpc: '2.0',
          id,
          result: {
            protocolVersion,
            capabilities: { tools: { listChanged: false } },
            serverInfo: { name: this.#serverName, version: this.#serverVersion },
          },
        };
      }
      case 'ping':
        return { jsonrpc: '2.0', id, result: {} };
      case 'tools/list':
        try {
          return {
            jsonrpc: '2.0',
            id,
            result: { tools: listVisibleMCPTools(this.#registry, this.#visibilityContext()) },
          };
        } catch {
          return errorResponse(id, INTERNAL_ERROR, 'Unable to project tool schemas');
        }
      case 'tools/call':
        return this.#callTool(id, params, signal);
      default:
        return errorResponse(id, METHOD_NOT_FOUND, `Method not found: ${method}`);
    }
  }

  async #callTool(id: JSONRPCId, params: Record<string, unknown>, outerSignal?: AbortSignal): Promise<JSONRPCResponse | undefined> {
    const name = params.name;
    if (typeof name !== 'string' || name.length === 0) return errorResponse(id, INVALID_PARAMS, 'Tool name is required');
    if (this.#inFlight.has(id)) return errorResponse(id, INVALID_REQUEST, `Duplicate in-flight request id: ${String(id)}`);

    const entry = this.#registry.get(name);
    if (!entry || !entry.isVisible(this.#visibilityContext())) {
      return errorResponse(id, INVALID_PARAMS, `Unknown or unavailable tool for this course: ${name}`);
    }

    const controller = new AbortController();
    const forwardAbort = () => controller.abort();
    if (outerSignal?.aborted) controller.abort();
    else outerSignal?.addEventListener('abort', forwardAbort, { once: true });
    this.#inFlight.set(id, controller);

    try {
      const rawArguments = params.arguments === undefined ? {} : params.arguments;
      const result = await entry.execute(rawArguments, {
        courseId: this.courseId,
        runId: this.#runId,
        signal: controller.signal,
      });
      if (controller.signal.aborted) return undefined;
      return { jsonrpc: '2.0', id, result: toMcpCallToolResult(result) };
    } finally {
      outerSignal?.removeEventListener('abort', forwardAbort);
      if (this.#inFlight.get(id) === controller) this.#inFlight.delete(id);
    }
  }

  abortAll(): void {
    for (const controller of this.#inFlight.values()) controller.abort();
  }

  dispose(): void {
    if (this.#disposed) return;
    this.#disposed = true;
    this.abortAll();
    this.#inFlight.clear();
  }
}
