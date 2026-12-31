import { describe, expect, it } from 'vitest';
import { z } from 'zod';

import { GrindError } from '@/contracts/errors';
import { asCourseId, asRunId } from '@/contracts/ids';
import type { TeachingTool, TeachingToolContext } from '@/contracts/tools';
import { executeTeachingTool } from '@/contracts/tools';

interface WrittenItem {
  readonly topic: string;
  readonly courseId: string;
}

function setupTool(overrides?: Partial<TeachingTool<{ topic: string }, { added: number; topic: string }>>) {
  const written: WrittenItem[] = [];
  const contexts: TeachingToolContext[] = [];
  const schema = z.object({ topic: z.string().min(1) }).strict();
  const tool: TeachingTool<{ topic: string }, { added: number; topic: string }> = {
    name: 'course_ask_test',
    description: 'test tool',
    inputSchema: schema,
    async execute(input, context) {
      contexts.push(context);
      written.push({ topic: input.topic, courseId: context.courseId });
      return { added: written.length, topic: input.topic, next: '等待用户回答后再继续' };
    },
    ...overrides,
  };
  const courseId = asCourseId('course-bound');
  const context: TeachingToolContext = {
    courseId,
    runId: asRunId('run-1'),
    signal: new AbortController().signal,
  };
  return { tool, context, written, contexts, courseId };
}

describe('executeTeachingTool and TeachingTool contract', () => {
  it('returns { ok: true, ...result, next } and passes route-bound context to execute', async () => {
    const { tool, context, courseId } = setupTool();
    const result = await executeTeachingTool(tool, { topic: '电路' }, context);
    expect(result).toEqual({ ok: true, added: 1, topic: '电路', next: '等待用户回答后再继续' });
    expect(context.courseId).toBe(courseId);
  });

  it('validates input via Zod before execute and produces zero partial writes on failure', async () => {
    const { tool, context, written } = setupTool();
    const result = await executeTeachingTool(tool, { topic: '' }, context);
    const failure = expectFailure(result);
    expect(failure.code).toBe('validation');
    expect(failure.next.length).toBeGreaterThan(0);
    expect(failure.error).toContain('topic');
    expect(written).toHaveLength(0);
  });

  it('rejects model-supplied foreign courseId even when input schema strips unknown keys', async () => {
    const writes: unknown[] = [];
    const schema = z.object({ title: z.string() });
    const tool: TeachingTool<{ title: string }, { saved: boolean }> = {
      name: 'course_plan_test',
      description: 'plan',
      inputSchema: schema,
      async execute() {
        writes.push(1);
        return { saved: true };
      },
    };
    const context: TeachingToolContext = { courseId: asCourseId('owner-course'), runId: asRunId('r2'), signal: new AbortController().signal };
    const foreign = await executeTeachingTool(tool, { title: 'x', courseId: 'other-course' }, context);
    expect(expectFailure(foreign).code).toBe('permission_denied');
    expect(writes).toHaveLength(0);
  });

  it('rejects execution when signal is already aborted', async () => {
    const { tool, written } = setupTool();
    const aborted = new AbortController();
    aborted.abort();
    const result = await executeTeachingTool(tool, { topic: 'ok' }, { ...makeContext(), signal: aborted.signal });
    expect(expectFailure(result).code).toBe('cancelled');
    expect(written).toHaveLength(0);
  });

  it('converts thrown errors to actionable MCP envelopes with redacted messages', async () => {
    const { tool, context } = setupTool({
      async execute() {
        throw new GrindError('conflict', '存在未回答的摸底批次 apiKey=sk-secretkey123456');
      },
    });
    const result = await executeTeachingTool(tool, { topic: 'ok' }, context);
    expect(result.ok).toBe(false);
    expect(JSON.stringify(result)).not.toContain('sk-secretkey123456');
    const failure = expectFailure(result);
    expect(failure.code).toBe('conflict');
    expect(failure.next.length).toBeGreaterThan(0);
  });
});

function expectFailure(result: import('@/contracts/tools').TeachingToolResult): import('@/contracts/tools').TeachingToolFailure {
  if (result.ok) throw new Error('Expected failure envelope');
  return result;
}

function makeContext(): TeachingToolContext {
  return { courseId: asCourseId('course-bound'), runId: asRunId('r'), signal: new AbortController().signal };
}
