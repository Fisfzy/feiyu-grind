import type { CallToolResult, ContentBlock as McpContentBlock, ImageContent, TextContent } from '@modelcontextprotocol/sdk/types.js';
import type { ZodType } from 'zod';

import type { GrindErrorCode } from './errors';
import { GrindError, toGrindError } from './errors';
import type { CourseId, RunId } from './ids';
import { redactText } from './logger';

export type ToolContentBlock = McpContentBlock;
export type ToolTextContent = TextContent;
export type ToolImageContent = ImageContent;
export type McpToolCallResult = CallToolResult;

export interface ToolContentOutput {
  readonly content: readonly ToolContentBlock[];
  readonly structuredContent?: Record<string, unknown> | undefined;
}

export interface TeachingToolContext {
  readonly courseId: CourseId;
  readonly runId: RunId;
  readonly signal: AbortSignal;
}

/**
 * A course-bound MCP teaching tool. Input is unwrapped (stringified JSON fields)
 * and validated by inputSchema before execute runs. Outputs are NOT forced into
 * a uniform `{ ok, next }` wrapper: plain JSON objects pass through as-is (e.g.
 * `tutor_state` has `next` without `ok`, `whiteboard_pictures` has `ok`+`note`
 * without `next`), while content-block tools (e.g. `book_read`) either return
 * `{ content }` directly or define `render()` to produce text/image blocks.
 */
export interface TeachingTool<I, O = unknown> {
  readonly name: string;
  readonly description: string;
  readonly inputSchema: ZodType<I>;
  execute(input: I, context: TeachingToolContext): Promise<O>;
  render?(output: O): readonly ToolContentBlock[] | ToolContentOutput;
}

export type TeachingToolExecutionResult =
  | { readonly kind: 'json'; readonly data: Record<string, unknown> }
  | ({ readonly kind: 'content' } & ToolContentOutput)
  | { readonly kind: 'error'; readonly code: GrindErrorCode; readonly message: string; readonly next: string };

export function isToolContentOutput(value: unknown): value is { content: readonly ToolContentBlock[] } {
  return typeof value === 'object' && value !== null && 'content' in value && Array.isArray((value as { content?: unknown }).content);
}

/** Recursively restores nested fields that the model serialized as JSON strings. */
export function unwrapToolInput(value: unknown, depth = 0): unknown {
  if (depth > 8) return value;
  if (typeof value === 'string') {
    const trimmed = value.trim();
    const looksJson =
      (trimmed.startsWith('{') && trimmed.endsWith('}')) || (trimmed.startsWith('[') && trimmed.endsWith(']'));
    if (!looksJson) return value;
    try {
      return unwrapToolInput(JSON.parse(trimmed) as unknown, depth + 1);
    } catch {
      return value;
    }
  }
  if (Array.isArray(value)) return value.map((item) => unwrapToolInput(item, depth + 1));
  if (typeof value === 'object' && value !== null) {
    const out: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value)) out[key] = unwrapToolInput(entry, depth + 1);
    return out;
  }
  return value;
}

export async function executeTeachingTool<I, O>(
  tool: TeachingTool<I, O>,
  rawInput: unknown,
  context: TeachingToolContext,
): Promise<TeachingToolExecutionResult> {
  if (context.signal.aborted) {
    return {
      kind: 'error',
      code: 'cancelled',
      message: '本次工具调用已被取消',
      next: 'Stop retrying this call and wait for the next user instruction.',
    };
  }
  const unwrapped = unwrapToolInput(rawInput);
  if (hasForeignCourseId(unwrapped, context.courseId) || hasForeignCourseId(rawInput, context.courseId)) {
    return {
      kind: 'error',
      code: 'permission_denied',
      message: 'Tool argument courseId does not match the course bound to this MCP route',
      next: 'Remove courseId from arguments. The tool only operates on the bound course.',
    };
  }

  const parsed = tool.inputSchema.safeParse(unwrapped);
  if (!parsed.success) {
    const detail = parsed.error.issues
      .slice(0, 8)
      .map((issue) => `${issue.path.join('.') || '(root)'}: ${issue.message}`)
      .join('; ');
    return {
      kind: 'error',
      code: 'validation',
      message: redactText(`Argument validation failed (nothing was written): ${detail}`),
      next: 'Rejected, nothing was shown to the learner. Fix all listed fields and send the full argument object again.',
    };
  }
  if (hasForeignCourseId(parsed.data, context.courseId)) {
    return {
      kind: 'error',
      code: 'permission_denied',
      message: 'Tool argument attempts to access a different course',
      next: 'Remove courseId and operate only on the bound course.',
    };
  }

  try {
    const output = await tool.execute(parsed.data, context);
    if (tool.render) {
      const rendered = tool.render(output);
      if (isToolContentOutput(rendered)) return { kind: 'content', content: rendered.content };
      return { kind: 'content', content: rendered };
    }
    if (isToolContentOutput(output)) {
      const structured = (output as ToolContentOutput).structuredContent;
      return {
        kind: 'content',
        content: output.content,
        ...(structured !== undefined ? { structuredContent: structured } : {}),
      };
    }
    const implicit = implicitContentBlocks(output);
    if (implicit) return { kind: 'content', content: implicit };
    const data: Record<string, unknown> =
      typeof output === 'object' && output !== null && !Array.isArray(output)
        ? { ...(output as Record<string, unknown>) }
        : { result: output };
    return { kind: 'json', data };
  } catch (error) {
    const normalized = toGrindError(error);
    const message = error instanceof GrindError ? error.message : 'Tool execution failed; inspect current course state before retrying';
    return {
      kind: 'error',
      code: normalized.code,
      message: redactText(message),
      next:
        normalized.code === 'cancelled'
          ? 'The call was cancelled; do not retry automatically.'
          : 'Check the latest course state with a read-only call, then retry with corrected arguments if appropriate.',
    };
  }
}

export function toMcpCallToolResult(result: TeachingToolExecutionResult): McpToolCallResult {
  if (result.kind === 'content') {
    return {
      content: [...result.content],
      ...(result.structuredContent !== undefined ? { structuredContent: result.structuredContent } : {}),
    };
  }
  if (result.kind === 'json') {
    return {
      content: [{ type: 'text', text: JSON.stringify(result.data) }],
      structuredContent: result.data,
    };
  }
  return {
    isError: true,
    content: [
      {
        type: 'text',
        text: JSON.stringify({ ok: false, code: result.code, error: result.message, next: result.next }),
      },
    ],
  };
}

export async function executeToolToMcp<I, O>(
  tool: TeachingTool<I, O>,
  rawInput: unknown,
  context: TeachingToolContext,
): Promise<McpToolCallResult> {
  return toMcpCallToolResult(await executeTeachingTool(tool, rawInput, context));
}

/**
 * Automatic content-block conversion for book_read-style outputs `{ text, image? }`
 * so callers do not need to wire render() just to avoid losing page images. Only
 * pure `{ text, image? }` shapes qualify; objects with extra JSON fields stay JSON.
 */
export function implicitContentBlocks(output: unknown): ToolContentBlock[] | undefined {
  if (typeof output !== 'object' || output === null || Array.isArray(output)) return undefined;
  const record = output as Record<string, unknown>;
  if (typeof record.text !== 'string') return undefined;
  if (!('image' in record) && Object.keys(record).some((key) => key !== 'text')) return undefined;
  const blocks: ToolContentBlock[] = [{ type: 'text', text: record.text }];
  if (record.image !== undefined && record.image !== null) {
    const image = toImageContentBlock(record.image);
    if (!image) return undefined;
    blocks.push(image);
  }
  return blocks;
}

function toImageContentBlock(value: unknown): ToolImageContent | undefined {
  if (typeof value === 'string') {
    const parsed = parseDataUrl(value);
    return parsed ? { type: 'image', data: parsed.data, mimeType: parsed.mimeType } : undefined;
  }
  if (typeof value !== 'object' || value === null) return undefined;
  const rec = value as Record<string, unknown>;
  if (typeof rec.data === 'string' && typeof rec.mimeType === 'string') {
    const parsed = parseDataUrl(rec.data);
    return { type: 'image', data: parsed ? parsed.data : rec.data, mimeType: rec.mimeType };
  }
  if (typeof rec.dataBase64 === 'string' && typeof rec.mimeType === 'string') {
    return { type: 'image', data: rec.dataBase64, mimeType: rec.mimeType };
  }
  if (typeof rec.base64 === 'string' && typeof rec.mimeType === 'string') {
    return { type: 'image', data: rec.base64, mimeType: rec.mimeType };
  }
  return undefined;
}

function parseDataUrl(value: string): { mimeType: string; data: string } | undefined {
  const match = /^data:([^;,]+);base64,([A-Za-z0-9+/=\s]+)$/.exec(value);
  if (!match || match[1] === undefined || match[2] === undefined) return undefined;
  return { mimeType: match[1], data: match[2].replace(/\s+/g, '') };
}

function hasForeignCourseId(value: unknown, bound: CourseId): boolean {
  return typeof value === 'object' && value !== null && 'courseId' in value && (value as { courseId?: unknown }).courseId !== bound;
}
