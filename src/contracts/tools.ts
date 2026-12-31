import type { ZodType } from 'zod';

import type { GrindErrorCode } from './errors';
import { GrindError, toGrindError } from './errors';
import type { CourseId, RunId } from './ids';
import { redactText } from './logger';

export interface TeachingToolContext {
  readonly courseId: CourseId;
  readonly runId: RunId;
  readonly signal: AbortSignal;
}

export interface TeachingTool<I, O> {
  readonly name: string;
  readonly description: string;
  readonly inputSchema: ZodType<I>;
  execute(input: I, context: TeachingToolContext): Promise<O>;
}

export type TeachingToolFailure = {
  readonly ok: false;
  readonly code: GrindErrorCode;
  readonly error: string;
  readonly next: string;
};

export type TeachingToolResult = (Record<string, unknown> & { readonly ok: true; readonly next: string }) | TeachingToolFailure;

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function failure(code: GrindErrorCode, error: string, next: string): TeachingToolFailure {
  return { ok: false, code, error: redactText(error), next };
}

export async function executeTeachingTool<I, O>(
  tool: TeachingTool<I, O>,
  rawInput: unknown,
  context: TeachingToolContext,
): Promise<TeachingToolResult> {
  if (context.signal.aborted) {
    return failure('cancelled', '本次工具调用已被取消', '停止当前重试，等待下一次指令。');
  }
  if (isPlainObject(rawInput) && 'courseId' in rawInput && rawInput.courseId !== context.courseId) {
    return failure(
      'permission_denied',
      '工具参数中的 courseId 与当前 MCP 路由绑定的课程不一致',
      '移除参数中的 courseId；工具只会操作当前绑定课程。',
    );
  }
  const parsed = tool.inputSchema.safeParse(rawInput);
  if (!parsed.success) {
    const detail = parsed.error.issues
      .slice(0, 5)
      .map((issue) => `${issue.path.join('.') || '(root)'}: ${issue.message}`)
      .join('; ');
    return failure('validation', `参数校验失败：${detail}`, '根据错误说明修正整份参数后重新调用该工具。');
  }
  if (isPlainObject(parsed.data) && 'courseId' in parsed.data && parsed.data.courseId !== context.courseId) {
    return failure('permission_denied', '参数试图访问其他课程', '移除参数中的 courseId，仅操作当前绑定课程。');
  }
  try {
    const output = await tool.execute(parsed.data, context);
    const body: Record<string, unknown> = isPlainObject(output) ? { ...output } : { result: output };
    const next = typeof body.next === 'string' ? body.next : '读取最新课程状态后继续教学。';
    return { ...body, ok: true, next };
  } catch (error) {
    const normalized = toGrindError(error);
    const message =
      error instanceof GrindError ? error.message : '工具执行失败，请检查课程当前状态';
    return failure(normalized.code, message || normalized.message, '先调用只读状态工具确认课程状态，再重试。');
  }
}
