import type { ZodType } from 'zod';

import { GrindError } from '@/contracts/errors';
import type { CourseId, RunId } from '@/contracts/ids';
import type { TeachingTool, TeachingToolContext, TeachingToolExecutionResult } from '@/contracts/tools';
import { executeTeachingTool } from '@/contracts/tools';

export interface TeachingToolVisibilityContext {
  readonly courseId: CourseId;
  readonly capabilities?: ReadonlySet<string> | readonly string[];
  readonly attributes?: Readonly<Record<string, unknown>>;
}

export interface TeachingToolAuthorizationContext {
  readonly courseId: CourseId;
  readonly runId: RunId;
  readonly signal: AbortSignal;
  readonly input: unknown;
}

/** Returns true to allow, false to deny, or a string denial reason for the model. */
export type TeachingToolAuthorizer = (
  context: TeachingToolAuthorizationContext,
) => boolean | string | Promise<boolean | string>;

export interface TeachingToolRegistrationOptions {
  readonly requiredCapabilities?: readonly string[];
  readonly visibleWhen?: (context: TeachingToolVisibilityContext) => boolean;
  readonly authorize?: TeachingToolAuthorizer;
}

export interface RegisteredTeachingTool {
  readonly name: string;
  readonly description: string;
  readonly inputSchema: ZodType;
  readonly isVisible: (context: TeachingToolVisibilityContext) => boolean;
  readonly execute: (rawInput: unknown, context: TeachingToolContext) => Promise<TeachingToolExecutionResult>;
}

const TOOL_NAME_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;

function hasCapability(context: TeachingToolVisibilityContext, capability: string): boolean {
  const caps = context.capabilities;
  if (!caps) return false;
  if (Array.isArray(caps)) return (caps as readonly string[]).includes(capability);
  return (caps as ReadonlySet<string>).has(capability);
}

export class TeachingToolRegistry {
  readonly #entries = new Map<string, RegisteredTeachingTool>();

  get size(): number {
    return this.#entries.size;
  }

  register<I, O>(
    tool: TeachingTool<I, O>,
    options: TeachingToolRegistrationOptions = {},
  ): () => void {
    if (!TOOL_NAME_PATTERN.test(tool.name)) {
      throw new GrindError('validation', `Invalid teaching tool name: ${tool.name}`);
    }
    if (typeof tool.description !== 'string' || tool.description.trim().length === 0) {
      throw new GrindError('validation', `Teaching tool ${tool.name} must have a description`);
    }
    if (!tool.inputSchema || typeof tool.inputSchema.safeParse !== 'function') {
      throw new GrindError('validation', `Teaching tool ${tool.name} must provide a Zod inputSchema`);
    }
    if (this.#entries.has(tool.name)) {
      throw new GrindError('conflict', `Teaching tool already registered: ${tool.name}`);
    }

    const requiredCapabilities = [...(options.requiredCapabilities ?? [])];
    const visibleWhen = options.visibleWhen;
    const authorize = options.authorize;
    const entry: RegisteredTeachingTool = {
      name: tool.name,
      description: tool.description,
      inputSchema: tool.inputSchema,
      isVisible: (context) => {
        if (!requiredCapabilities.every((cap) => hasCapability(context, cap))) return false;
        return visibleWhen ? visibleWhen(context) : true;
      },
      execute: async (rawInput, context) => {
        if (authorize) {
          let decision: boolean | string;
          try {
            decision = await authorize({ courseId: context.courseId, runId: context.runId, signal: context.signal, input: rawInput });
          } catch {
            return {
              kind: 'error',
              code: 'permission_denied',
              message: 'Tool authorization check failed.',
              next: 'Ask the learner to check course state and permissions before retrying.',
            };
          }
          if (decision !== true) {
            return {
              kind: 'error',
              code: 'permission_denied',
              message: typeof decision === 'string' && decision.length > 0 ? decision : 'This tool is not permitted in the current course state.',
              next: 'Do not retry with the same arguments. Use an allowed tool or ask the learner for permission.',
            };
          }
        }
        if (context.signal.aborted) {
          return {
            kind: 'error',
            code: 'cancelled',
            message: 'Tool call was cancelled before execution.',
            next: 'Do not retry automatically.',
          };
        }
        return executeTeachingTool(tool, rawInput, context);
      },
    };
    this.#entries.set(tool.name, entry);
    return () => {
      if (this.#entries.get(tool.name) === entry) this.#entries.delete(tool.name);
    };
  }

  get(name: string): RegisteredTeachingTool | undefined {
    return this.#entries.get(name);
  }

  list(visibility: TeachingToolVisibilityContext): readonly RegisteredTeachingTool[] {
    return [...this.#entries.values()].filter((entry) => entry.isVisible(visibility));
  }

  clear(): void {
    this.#entries.clear();
  }
}
