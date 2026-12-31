import { describe, expect, it } from 'vitest';
import { z } from 'zod';

import { asCourseId, asRunId } from '@/contracts/ids';
import { TeachingToolRegistry } from '@/core/tools/base/TeachingToolRegistry';
import { listVisibleMCPTools } from '@/mcp/MCPToolSchemas';
import { TeachingMCPDispatcher } from '@/mcp/TeachingMCPDispatcher';

import { deferred, waitFor } from './testUtils';

const COURSE_A = asCourseId('course-a');

function makeRegistry() {
  const registry = new TeachingToolRegistry();
  const calls: Array<{ topic: string; courseId: string; runId: string }> = [];
  registry.register({
    name: 'course_ask',
    description: 'Ask a question',
    inputSchema: z.object({ question: z.string().min(2).max(20), courseId: z.string().optional() }).strict(),
    async execute(input, context) {
      calls.push({ topic: input.question, courseId: context.courseId, runId: context.runId });
      return { ok: true, questionCount: 1, next: 'Wait for learner' };
    },
  });
  return { registry, calls };
}

function resultOf(response: unknown): Record<string, unknown> {
  if (!response || typeof response !== 'object' || !('result' in response)) throw new Error('Expected JSON-RPC result response');
  return (response as { result: Record<string, unknown> }).result;
}

describe('TeachingMCPDispatcher', () => {
  it('negotiates initialize, ping, JSON-RPC errors and notification no-content semantics', async () => {
    const { registry } = makeRegistry();
    const dispatcher = new TeachingMCPDispatcher({ registry, courseId: COURSE_A, runId: asRunId('run-init') });

    const init = resultOf(await dispatcher.handle({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2024-11-05' } }));
    expect(init.protocolVersion).toBe('2024-11-05');
    expect(init.serverInfo).toMatchObject({ name: 'obsidsh-teaching' });

    const fallback = resultOf(await dispatcher.handle({ jsonrpc: '2.0', id: 2, method: 'initialize', params: { protocolVersion: '2099-01-01' } }));
    expect(fallback.protocolVersion).toBe('2025-11-25');

    expect(resultOf(await dispatcher.handle({ jsonrpc: '2.0', id: 3, method: 'ping' }))).toEqual({});
    expect(await dispatcher.handle({ jsonrpc: '2.0', method: 'notifications/initialized' })).toBeUndefined();
    expect(await dispatcher.handle({ jsonrpc: '2.0', id: 9, result: {} })).toBeUndefined();
    expect(await dispatcher.handle({ jsonrpc: '2.0', id: 4, method: 'does/not/exist' })).toMatchObject({ error: { code: -32601 } });
    expect(await dispatcher.handle({ jsonrpc: '1.0', id: 5, method: 'ping' })).toMatchObject({ error: { code: -32600 } });
    expect(await dispatcher.handle({ jsonrpc: '2.0', id: null, method: 'ping' })).toMatchObject({ error: { code: -32600 } });
  });

  it('projects full Zod constraints, omits courseId from advertised schema and filters by course visibility', async () => {
    const { registry } = makeRegistry();
    registry.register({
      name: 'book_read',
      description: 'read',
      inputSchema: z.object({ from: z.number().int().min(1) }),
      async execute() {
        return { text: 'ok' };
      },
    }, { requiredCapabilities: ['books'] });

    let hasBooks = false;
    const dispatcher = new TeachingMCPDispatcher({
      registry,
      courseId: COURSE_A,
      visibility: () => ({ capabilities: hasBooks ? ['books'] : [] }),
    });
    const before = resultOf(await dispatcher.handle({ jsonrpc: '2.0', id: 1, method: 'tools/list' }));
    const namesBefore = (before.tools as Array<{ name: string }>).map((t) => t.name);
    expect(namesBefore).toEqual(['course_ask']);
    const schema = (before.tools as Array<{ inputSchema: Record<string, unknown> }>)[0]?.inputSchema;
    const props = schema?.properties as Record<string, Record<string, unknown>>;
    expect(props.question?.minLength).toBe(2);
    expect(props.question?.maxLength).toBe(20);
    expect(props.courseId).toBeUndefined();

    hasBooks = true;
    const after = listVisibleMCPTools(registry, { courseId: COURSE_A, capabilities: ['books'] });
    expect(after.map((tool) => tool.name)).toContain('book_read');
  });

  it('binds courseId/runId from route, unwraps stringified arguments and returns structured errors with zero writes', async () => {
    const { registry, calls } = makeRegistry();
    const dispatcher = new TeachingMCPDispatcher({ registry, courseId: COURSE_A, runId: asRunId('run-bound') });

    const ok = resultOf(await dispatcher.handle({ jsonrpc: '2.0', id: 'c1', method: 'tools/call', params: { name: 'course_ask', arguments: '{"question":"什么是电路"}' } }));
    expect(ok.isError).toBeUndefined();
    expect(calls[0]).toEqual({ topic: '什么是电路', courseId: 'course-a', runId: 'run-bound' });

    const invalid = resultOf(await dispatcher.handle({ jsonrpc: '2.0', id: 'c2', method: 'tools/call', params: { name: 'course_ask', arguments: { question: '' } } }));
    expect(invalid.isError).toBe(true);
    const text = (invalid.content as Array<{ text: string }>)[0]?.text ?? '';
    expect(text).toContain('validation');
    expect(text).toContain('question');

    const foreign = resultOf(await dispatcher.handle({ jsonrpc: '2.0', id: 'c3', method: 'tools/call', params: { name: 'course_ask', arguments: { question: 'ok', courseId: 'other' } } }));
    expect(foreign.isError).toBe(true);
    expect(JSON.stringify(foreign)).toContain('permission_denied');

    const hidden = await dispatcher.handle({ jsonrpc: '2.0', id: 'c4', method: 'tools/call', params: { name: 'not_registered', arguments: {} } });
    expect(hidden).toMatchObject({ error: { code: -32602 } });
    expect(calls).toHaveLength(1);

    dispatcher.setRunId(asRunId('run-next'));
    await dispatcher.handle({ jsonrpc: '2.0', id: 'c5', method: 'tools/call', params: { name: 'course_ask', arguments: { question: '继续' } } });
    expect(calls[1]?.runId).toBe('run-next');
  });

  it('cancels in-flight tools via notifications/cancelled and outer HTTP signal, rejecting duplicate ids', async () => {
    const registry = new TeachingToolRegistry();
    const started = deferred<AbortSignal>();
    let abortedCount = 0;
    registry.register({
      name: 'slow_tool',
      description: 'slow',
      inputSchema: z.object({}),
      async execute(_input, ctx) {
        started.resolve(ctx.signal);
        await new Promise<void>((resolve) => {
          const timer = setTimeout(resolve, 5_000);
          ctx.signal.addEventListener('abort', () => {
            clearTimeout(timer);
            abortedCount += 1;
            resolve();
          }, { once: true });
        });
        return { ok: true };
      },
    });
    const dispatcher = new TeachingMCPDispatcher({ registry, courseId: COURSE_A });

    const firstPromise = dispatcher.handle({ jsonrpc: '2.0', id: 10, method: 'tools/call', params: { name: 'slow_tool', arguments: {} } });
    const signal = await started.promise;
    const duplicate = await dispatcher.handle({ jsonrpc: '2.0', id: 10, method: 'tools/call', params: { name: 'slow_tool', arguments: {} } });
    expect(duplicate).toMatchObject({ error: { code: -32600 } });

    await dispatcher.handle({ jsonrpc: '2.0', method: 'notifications/cancelled', params: { requestId: 10 } });
    expect(await firstPromise).toBeUndefined();
    expect(signal.aborted).toBe(true);
    expect(dispatcher.inFlightCount).toBe(0);

    const startedSecond = deferred<void>();
    registry.register({
      name: 'slow_tool_2',
      description: 'slow 2',
      inputSchema: z.object({}),
      async execute(_i, ctx) {
        startedSecond.resolve();
        await new Promise<void>((resolve) => ctx.signal.addEventListener('abort', () => resolve(), { once: true }));
        return { ok: true };
      },
    });
    const outer = new AbortController();
    const secondPromise = dispatcher.handle({ jsonrpc: '2.0', id: 11, method: 'tools/call', params: { name: 'slow_tool_2' } }, outer.signal);
    await startedSecond.promise;
    outer.abort();
    expect(await secondPromise).toBeUndefined();
    await waitFor(() => abortedCount >= 1);
    dispatcher.dispose();
    expect(dispatcher.disposed).toBe(true);
  });

  it('supports JSON-RPC batches and abortAll on dispose', async () => {
    const { registry } = makeRegistry();
    const dispatcher = new TeachingMCPDispatcher({ registry, courseId: COURSE_A });
    const batch = await dispatcher.handle([
      { jsonrpc: '2.0', id: 1, method: 'ping' },
      { jsonrpc: '2.0', method: 'notifications/initialized' },
      { jsonrpc: '2.0', id: 2, method: 'tools/list' },
    ]);
    expect(Array.isArray(batch) ? batch.length : 0).toBe(2);
    expect(await dispatcher.handle([])).toMatchObject({ error: { code: -32600 } });
    dispatcher.dispose();
    expect(await dispatcher.handle({ jsonrpc: '2.0', id: 3, method: 'ping' })).toMatchObject({ error: { code: -32600 } });
  });
});
