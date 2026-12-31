import { describe, expect, it } from 'vitest';
import { z } from 'zod';

import { GrindError } from '@/contracts/errors';
import { asCourseId, asRunId } from '@/contracts/ids';
import type {
  TeachingTool,
  TeachingToolContext,
  TeachingToolExecutionResult,
  ToolContentBlock,
} from '@/contracts/tools';
import { executeTeachingTool, executeToolToMcp, toMcpCallToolResult, unwrapToolInput } from '@/contracts/tools';

interface WrittenItem {
  readonly topic: string;
  readonly courseId: string;
}

function setupTool(overrides?: Partial<TeachingTool<{ topic: string }, { added: number; topic: string; next: string }>>) {
  const written: WrittenItem[] = [];
  const contexts: TeachingToolContext[] = [];
  const schema = z.object({ topic: z.string().min(1) }).strict();
  const tool: TeachingTool<{ topic: string }, { added: number; topic: string; next: string }> = {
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

function expectError(result: TeachingToolExecutionResult) {
  if (result.kind !== 'error') throw new Error(`Expected error result, got ${result.kind}`);
  return result;
}

describe('executeTeachingTool and MCP result contracts', () => {
  it('passes conventional {ok,next} JSON results and route-bound context through execute', async () => {
    const { tool, context } = setupTool();
    const toolWithOk = { ...tool, execute: async (i: { topic: string }, c: TeachingToolContext) => ({ ok: true as const, ...(await tool.execute(i, c)) }) };
    const result = await executeTeachingTool(toolWithOk, { topic: '电路' }, context);
    expect(result).toEqual({ kind: 'json', data: { ok: true, added: 1, topic: '电路', next: '等待用户回答后再继续' } });
    const mcp = toMcpCallToolResult(result);
    expect(mcp.isError).toBeUndefined();
    if (result.kind !== 'json') throw new Error('Expected json result');
    expect(mcp.structuredContent).toEqual(result.data);
    expect(mcp.content[0]).toEqual({ type: 'text', text: JSON.stringify(result.data) });
  });

  it('supports JSON results without ok (tutor_state) and without next (whiteboard_pictures) unchanged', async () => {
    const stateTool: TeachingTool<Record<string, never>, { goalId: string; phase: string; next: string }> = {
      name: 'tutor_state',
      description: 'compact state',
      inputSchema: z.object({}),
      async execute() {
        return { goalId: 'g1', phase: 'diagnosing', next: 'ask probe' };
      },
    };
    const ctx = { courseId: asCourseId('c1'), runId: asRunId('r1'), signal: new AbortController().signal };
    const state = await executeTeachingTool(stateTool, {}, ctx);
    expect(state).toEqual({ kind: 'json', data: { goalId: 'g1', phase: 'diagnosing', next: 'ask probe' } });

    const picturesTool: TeachingTool<{ query: string }, { ok: false; results: string[]; note: string }> = {
      name: 'whiteboard_pictures',
      description: 'photos',
      inputSchema: z.object({ query: z.string().min(2) }),
      async execute() {
        return { ok: false, results: [], note: '图源暂不可用，请改用画图' };
      },
    };
    const pictures = await executeTeachingTool(picturesTool, { query: 'photos' }, ctx);
    expect(pictures).toEqual({ kind: 'json', data: { ok: false, results: [], note: '图源暂不可用，请改用画图' } });
  });

  it('preserves text and image content blocks for book_read-style render output', async () => {
    const bookTool: TeachingTool<
      { from: number },
      { text: string; image?: { data: string; mimeType: string } }
    > = {
      name: 'book_read',
      description: 'read pages',
      inputSchema: z.object({ from: z.number().int().min(1) }),
      async execute() {
        return { text: '第 1 页正文', image: { data: 'iVBORw0KGgoAAA==', mimeType: 'image/png' } };
      },
      render(output) {
        const blocks: ToolContentBlock[] = [{ type: 'text', text: output.text }];
        if (output.image) blocks.push({ type: 'image', data: output.image.data, mimeType: output.image.mimeType });
        return blocks;
      },
    };
    const ctx = { courseId: asCourseId('c-book'), runId: asRunId('r-book'), signal: new AbortController().signal };
    const result = await executeTeachingTool(bookTool, { from: 1 }, ctx);
    expect(result.kind).toBe('content');
    const mcp = toMcpCallToolResult(result);
    expect(mcp.content).toEqual([
      { type: 'text', text: '第 1 页正文' },
      { type: 'image', data: 'iVBORw0KGgoAAA==', mimeType: 'image/png' },
    ]);
    expect('isError' in mcp ? mcp.isError : undefined).not.toBe(true);

    const directMcp = await executeToolToMcp(bookTool, { from: 1 }, ctx);
    expect(directMcp.content[1]).toMatchObject({ type: 'image', mimeType: 'image/png' });
  });

  it('supports tools returning { content } directly and optional structuredContent', async () => {
    const directTool: TeachingTool<{ text: string }, { content: ToolContentBlock[]; structuredContent: Record<string, unknown> }> = {
      name: 'echo_blocks',
      description: 'returns content blocks directly',
      inputSchema: z.object({ text: z.string() }),
      async execute(input) {
        return { content: [{ type: 'text', text: input.text }], structuredContent: { echoed: input.text } };
      },
    };
    const ctx = { courseId: asCourseId('c'), runId: asRunId('r'), signal: new AbortController().signal };
    const mcp = await executeToolToMcp(directTool, { text: 'hello' }, ctx);
    expect(mcp.content).toEqual([{ type: 'text', text: 'hello' }]);
    expect(mcp.structuredContent).toEqual({ echoed: 'hello' });
  });

  it('unwraps stringified JSON input fields and still validates before execute with zero partial writes', async () => {
    const { tool, context, written } = setupTool();
    const unwrapped = unwrapToolInput({ nested: '{"topic":"电路"}', list: '["a"]' });
    expect(unwrapped).toEqual({ nested: { topic: '电路' }, list: ['a'] });

    const bad = await executeTeachingTool(tool, { topic: '' }, context);
    const failure = expectError(bad);
    expect(failure.code).toBe('validation');
    expect(failure.message).toContain('topic');
    expect(failure.next.length).toBeGreaterThan(0);
    expect(written).toHaveLength(0);

    const jsonTool: TeachingTool<{ items: string[] }, { count: number }> = {
      name: 'items',
      description: 'accept array',
      inputSchema: z.object({ items: z.array(z.string()).min(1) }),
      async execute(input) {
        return { count: input.items.length };
      },
    };
    const ok = await executeTeachingTool(jsonTool, { items: '["a","b"]' }, context);
    expect(ok).toEqual({ kind: 'json', data: { count: 2 } });
  });

  it('caps validation issue reporting at 8 readable paths', async () => {
    const manyTool: TeachingTool<Record<string, string>, { ok: true }> = {
      name: 'many',
      description: 'many fields',
      inputSchema: z.object(Object.fromEntries(Array.from({ length: 20 }, (_, i) => [`f${i}`, z.string().min(3)]))),
      async execute() {
        return { ok: true };
      },
    };
    const ctx = { courseId: asCourseId('c'), runId: asRunId('r'), signal: new AbortController().signal };
    const result = expectError(await executeTeachingTool(manyTool, {}, ctx));
    expect(result.message.split(';')).toHaveLength(8);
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
    const foreign = expectError(await executeTeachingTool(tool, { title: 'x', courseId: 'other-course' }, context));
    expect(foreign.code).toBe('permission_denied');
    expect(writes).toHaveLength(0);
  });

  it('rejects execution when signal is already aborted and converts MCP error envelope with isError', async () => {
    const { tool, written } = setupTool();
    const aborted = new AbortController();
    aborted.abort();
    const result = await executeTeachingTool(tool, { topic: 'ok' }, { courseId: asCourseId('course-bound'), runId: asRunId('r'), signal: aborted.signal });
    expect(expectError(result).code).toBe('cancelled');
    const mcp = toMcpCallToolResult(result);
    expect(mcp.isError).toBe(true);
    expect(written).toHaveLength(0);
  });

  it('converts thrown errors to actionable envelopes with redacted messages', async () => {
    const { tool, context } = setupTool({
      async execute() {
        throw new GrindError('conflict', '存在未回答的摸底批次 apiKey=sk-secretkey123456');
      },
    });
    const result = expectError(await executeTeachingTool(tool, { topic: 'ok' }, context));
    expect(JSON.stringify(result)).not.toContain('sk-secretkey123456');
    expect(result.code).toBe('conflict');
    expect(result.next.length).toBeGreaterThan(0);
  });
});

describe('book_read implicit content-block conversion without render or ok/next', () => {
  it('converts { text, image: { data, mimeType } } to MCP text+image blocks automatically', async () => {
    const bookTool: TeachingTool<{ from: number }, { text: string; image?: { data: string; mimeType: string } }> = {
      name: 'book_read',
      description: 'read pages without custom render',
      inputSchema: z.object({ from: z.number().int().min(1) }),
      async execute() {
        return { text: '第 2 页内容', image: { data: 'QUJDRA==', mimeType: 'image/png' } };
      },
    };
    const ctx = { courseId: asCourseId('c-book2'), runId: asRunId('r-book2'), signal: new AbortController().signal };
    const result = await executeTeachingTool(bookTool, { from: 2 }, ctx);
    expect(result.kind).toBe('content');
    const mcp = toMcpCallToolResult(result);
    expect(mcp.content).toEqual([
      { type: 'text', text: '第 2 页内容' },
      { type: 'image', data: 'QUJDRA==', mimeType: 'image/png' },
    ]);
    expect(JSON.stringify(mcp)).not.toContain('"next"');
  });

  it('parses data: URL image strings and never drops unknown image shapes silently', async () => {
    const dataUrlTool: TeachingTool<{ from: number }, { text: string; image: string }> = {
      name: 'book_read',
      description: 'data url image',
      inputSchema: z.object({ from: z.number() }),
      async execute() {
        return { text: '页文本', image: 'data:image/jpeg;base64,QUJDRA==' };
      },
    };
    const ctx = { courseId: asCourseId('c'), runId: asRunId('r'), signal: new AbortController().signal };
    const mcp = await executeToolToMcp(dataUrlTool, { from: 1 }, ctx);
    expect(mcp.content).toEqual([
      { type: 'text', text: '页文本' },
      { type: 'image', data: 'QUJDRA==', mimeType: 'image/jpeg' },
    ]);

    const unusualImageTool: TeachingTool<{ from: number }, { text: string; image: { uri: string } }> = {
      ...dataUrlTool,
      inputSchema: z.object({ from: z.number() }),
      async execute() {
        return { text: '页文本', image: { uri: 'file:///tmp/p1.png' } };
      },
    } as unknown as TeachingTool<{ from: number }, { text: string; image: { uri: string } }>;
    const fallback = await executeToolToMcp(unusualImageTool, { from: 1 }, ctx);
    expect(fallback.content[0]).toBeDefined();
    expect(JSON.stringify(fallback)).toContain('file:///tmp/p1.png');
  });
});
