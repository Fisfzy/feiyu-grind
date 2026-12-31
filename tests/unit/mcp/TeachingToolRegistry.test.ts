import type { RequestPermissionRequest, ToolKind } from '@agentclientprotocol/sdk';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';

import { GrindError } from '@/contracts/errors';
import { asCourseId, asRunId } from '@/contracts/ids';
import type { TeachingToolContext } from '@/contracts/tools';
import { toMcpCallToolResult } from '@/contracts/tools';
import { TeachingPermissionGate } from '@/core/tools/base/permissions';
import { defineTeachingTool } from '@/core/tools/base/TeachingTool';
import { TeachingToolRegistry } from '@/core/tools/base/TeachingToolRegistry';

import { deferred } from './testUtils';

const COURSE_A = asCourseId('course-a');
const COURSE_B = asCourseId('course-b');

function contextFor(courseId = COURSE_A, signal = new AbortController().signal): TeachingToolContext {
  return { courseId, runId: asRunId('run-1'), signal };
}

function permissionRequest(kind: string, name: string, locations?: string[]): RequestPermissionRequest {
  return {
    sessionId: 'session-1',
    toolCall: {
      toolCallId: 'tc-1',
      title: name,
      kind: kind as ToolKind,
      ...(locations !== undefined ? { locations: locations.map((path) => ({ path })) } : {}),
    },
    options: [
      { optionId: 'opt-allow-once', name: 'Allow once', kind: 'allow_once' },
      { optionId: 'opt-allow-always', name: 'Always allow', kind: 'allow_always' },
      { optionId: 'opt-reject-once', name: 'Reject', kind: 'reject_once' },
    ],
  };
}

describe('TeachingToolRegistry', () => {
  it('registers, rejects duplicates, returns a scoped disposer and clears on unload', () => {
    const registry = new TeachingToolRegistry();
    const tool = defineTeachingTool<{ topic: string }, { ok: true }>({
      name: 'course_ask',
      description: 'ask learner',
      inputSchema: z.object({ topic: z.string().min(1) }),
      async execute() {
        return { ok: true };
      },
    });
    const unregister = registry.register(tool);
    expect(registry.size).toBe(1);
    expect(() => registry.register(tool)).toThrow(GrindError);
    unregister();
    expect(registry.size).toBe(0);

    const disposeStale = registry.register(tool);
    registry.clear();
    registry.register(tool);
    disposeStale();
    expect(registry.get('course_ask')).toBeDefined();
    registry.clear();
    expect(registry.size).toBe(0);
  });

  it('filters tools by capabilities and course state attributes dynamically', () => {
    const registry = new TeachingToolRegistry();
    registry.register(defineTeachingTool({
      name: 'book_read',
      description: 'read selected pages',
      inputSchema: z.object({}),
      async execute() {
        return { text: 'page' };
      },
    }), { requiredCapabilities: ['books'] });
    registry.register(defineTeachingTool({
      name: 'course_gauge',
      description: 'gauge for review courses',
      inputSchema: z.object({}),
      async execute() {
        return { ok: true };
      },
    }), {
      visibleWhen: (ctx) => ctx.attributes?.mode === 'review',
    });

    const noBooks = { courseId: COURSE_A, capabilities: new Set<string>(), attributes: { mode: 'review' } };
    const withBooks = { courseId: COURSE_A, capabilities: ['books'], attributes: { mode: 'course' } };
    expect(registry.list(noBooks).map((entry) => entry.name)).toEqual(['course_gauge']);
    expect(registry.list(withBooks).map((entry) => entry.name)).toEqual(['book_read']);
  });

  it('enforces authorization before execute and returns permission_denied without side effects', async () => {
    let writes = 0;
    const registry = new TeachingToolRegistry();
    registry.register(defineTeachingTool({
      name: 'course_plan',
      description: 'draft route',
      inputSchema: z.object({ note: z.string() }),
      async execute() {
        writes += 1;
        return { ok: true, writes };
      },
    }), {
      authorize: ({ courseId, runId }) => courseId === COURSE_A && runId === asRunId('run-1') ? 'Drafting locked during intake' : true,
    });

    const denied = await registry.get('course_plan')?.execute({ note: 'route' }, contextFor());
    expect(denied?.kind).toBe('error');
    expect(denied?.kind === 'error' ? denied.code : '').toBe('permission_denied');
    expect(denied?.kind === 'error' ? denied.next.length : 0).toBeGreaterThan(0);
    expect(writes).toBe(0);

    const allowed = await registry.get('course_plan')?.execute({ note: 'route' }, contextFor(COURSE_B));
    expect(allowed?.kind).toBe('json');
    expect(writes).toBe(1);
  });

  it('binds courseId from route context and rejects model-supplied foreign courseId before schema stripping', async () => {
    const seen: string[] = [];
    const registry = new TeachingToolRegistry();
    registry.register({
      name: 'course_ask',
      description: 'ask',
      inputSchema: z.object({ question: z.string().min(1) }),
      async execute(input: { question: string }, ctx: TeachingToolContext) {
        seen.push(`${ctx.courseId}:${ctx.runId}:${input.question}`);
        return { ok: true };
      },
    });

    const entry = registry.get('course_ask');
    const spoofed = await entry?.execute('{"question":"hi","courseId":"course-b"}', contextFor(COURSE_A));
    const valid = await entry?.execute({ question: '继续电路' }, contextFor(COURSE_B));
    expect(spoofed?.kind).toBe('error');
    expect(spoofed?.kind === 'error' ? spoofed.code : '').toBe('permission_denied');
    expect(valid?.kind).toBe('json');
    expect(seen).toEqual(['course-b:run-1:继续电路']);
  });

  it('supports defineTeachingTool with render and content-block passthrough through registry', async () => {
    const registry = new TeachingToolRegistry();
    registry.register(defineTeachingTool({
      name: 'book_read',
      description: 'pages',
      inputSchema: z.object({ from: z.number().int().min(1) }),
      async execute() {
        return { text: '第 1 页', image: { data: 'QUJDRA==', mimeType: 'image/png' } };
      },
    }));
    const result = await registry.get('book_read')?.execute({ from: 1 }, contextFor());
    const mcp = result ? toMcpCallToolResult(result) : undefined;
    expect(mcp?.content).toHaveLength(2);
    expect(mcp?.content[1]).toEqual({ type: 'image', data: 'QUJDRA==', mimeType: 'image/png' });
  });
});

describe('TeachingPermissionGate (F-P-13)', () => {
  it('auto-allows read-only calls without opening a confirmation prompt', async () => {
    let prompts = 0;
    const gate = new TeachingPermissionGate(async () => {
      prompts += 1;
      return 'allow';
    });
    const response = await gate.handle(permissionRequest('read', 'Read note'));
    expect(response).toEqual({ outcome: { outcome: 'selected', optionId: 'opt-allow-once' } });
    expect(prompts).toBe(0);
  });

  it('never executes shell or external network before user approval, and respects rejection', async () => {
    const decision = deferred<'allow' | 'reject'>();
    const decisions: string[] = [];
    let toolRan = false;
    const gate = new TeachingPermissionGate(async (prompt) => {
      decisions.push(prompt.reason);
      return decision.promise;
    });

    const pending = gate.handle(permissionRequest('execute', 'Run shell')).then((response) => {
      toolRan = true;
      return response;
    });
    await new Promise((resolve) => setTimeout(resolve, 30));
    expect(toolRan).toBe(false);
    expect(gate.pendingCount).toBe(1);
    expect(decisions[0]).toContain('Shell');

    decision.resolve('reject');
    const rejected = await pending;
    expect(rejected).toEqual({ outcome: { outcome: 'selected', optionId: 'opt-reject-once' } });

    const fetchDecision = await gate.handle(permissionRequest('fetch', 'Paid web search'));
    expect(fetchDecision.outcome.outcome).toBe('selected');
  });

  it('requires confirmation for writes outside the course workspace or reads outside allowed roots', async () => {
    let prompts = 0;
    const gate = new TeachingPermissionGate(async () => {
      prompts += 1;
      return 'allow';
    }, {
      courseWorkspaceDir: '/vault/courses/a',
      allowedReadRoots: ['/vault/courses/a'],
      autoAllowToolNames: ['safe_write'],
    });

    const outsideWrite = await gate.handle(permissionRequest('edit', 'Edit', ['/vault/courses/a/../b/note.md']));
    const outsideRead = await gate.handle(permissionRequest('read', 'Read', ['/etc/passwd']));
    expect(outsideWrite).toEqual({ outcome: { outcome: 'selected', optionId: 'opt-allow-once' } });
    expect(outsideRead).toEqual({ outcome: { outcome: 'selected', optionId: 'opt-allow-once' } });
    expect(prompts).toBe(2);
  });

  it('cancels every pending prompt on dispose even when the UI promise ignores AbortSignal or resolves late', async () => {
    const signals: AbortSignal[] = [];
    let release!: (decision: 'allow') => void;
    const hanging = new Promise<'allow'>((resolve) => {
      release = resolve;
    });
    const gate = new TeachingPermissionGate(async (prompt) => {
      signals.push(prompt.signal);
      return hanging;
    });

    const first = gate.handle(permissionRequest('execute', 'rm -rf'));
    const second = gate.handle(permissionRequest('execute', 'curl https://example.com'));
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(gate.pendingCount).toBe(2);

    gate.dispose();
    const [r1, r2] = await Promise.all([first, second]);
    expect(r1).toEqual({ outcome: { outcome: 'cancelled' } });
    expect(r2).toEqual({ outcome: { outcome: 'cancelled' } });
    expect(signals.every((signal) => signal.aborted)).toBe(true);

    release('allow');
    const afterDispose = await gate.handle(permissionRequest('execute', 'rm -rf'));
    expect(afterDispose).toEqual({ outcome: { outcome: 'cancelled' } });
    expect(gate.pendingCount).toBe(0);
  });
});
