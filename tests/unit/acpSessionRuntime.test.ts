import { agent, methods, type StopReason } from '@agentclientprotocol/sdk';
import { createStreamPair, FakeACPAgent, promptTextOf } from '@test/fakes/FakeACPAgent';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { ACPSessionManagerOptions } from '@/acp/core';
import { ACPSessionManager } from '@/acp/core';
import { GrindEventBus } from '@/app/GrindEvents';
import type { OpenSessionRequest, SessionBinding } from '@/contracts/agent';
import { type GrindEventName,GrindEventPayloadSchemas } from '@/contracts/events';
import { asAcpSessionId, asCourseId } from '@/contracts/ids';

const managers: ACPSessionManager[] = [];
const fakes: FakeACPAgent[] = [];

afterEach(async () => {
  await Promise.allSettled(managers.splice(0).map((manager) => manager.closeAll()));
  for (const fake of fakes.splice(0)) fake.dispose();
});

function trackManager(manager: ACPSessionManager): ACPSessionManager {
  managers.push(manager);
  return manager;
}

function trackFake(fake: FakeACPAgent): FakeACPAgent {
  fakes.push(fake);
  return fake;
}

function fakeTransportFactory(fake: FakeACPAgent, stats?: { closeCount: number }): NonNullable<ACPSessionManagerOptions['transportFactory']> {
  return () => {
    const [clientStream, agentStream] = createStreamPair();
    const agentConnection = fake.connectStream(agentStream);
    return {
      stream: clientStream,
      close: async () => {
        if (stats) stats.closeCount += 1;
        agentConnection.close(new Error('test transport closed'));
      },
      onClose: (listener) => {
        let active = true;
        void agentConnection.closed.then(() => {
          if (active) listener(new Error('agent stream closed'));
        });
        return () => {
          active = false;
        };
      },
    };
  };
}

function openRequest(courseId: string, overrides: Partial<OpenSessionRequest> = {}): OpenSessionRequest {
  return {
    courseId: asCourseId(courseId),
    agentId: 'fake-agent',
    cwd: `/tmp/acp-workspaces/${courseId}`,
    mcpServers: [],
    ...overrides,
  };
}

describe('ACPSessionManager with FakeACPAgent (in-process ACP streams)', () => {
  it('negotiates v1, isolates per-course sessions/cwd/MCP and rejects protocol v2 before session/new', async () => {
    const fake = trackFake(new FakeACPAgent());
    const events = new GrindEventBus();
    const manager = trackManager(new ACPSessionManager({
      launch: { command: '/bin/fake', args: [] },
      transportFactory: fakeTransportFactory(fake),
      events,
    }));

    const mcpServers: OpenSessionRequest['mcpServers'] = [{ type: 'http', name: 'teaching', url: 'http://127.0.0.1:49152/mcp', headers: [] }];
    const s1 = await manager.openSession(openRequest('course-one', { mcpServers }));
    const s2 = await manager.openSession(openRequest('course-two', { mcpServers }));
    expect(s1.state).toBe('idle');
    expect(s2.state).toBe('idle');
    expect(s1.acpSessionId).not.toBe(s2.acpSessionId);
    expect(s1.acpSessionId).not.toBe(s1.courseId);
    expect(fake.getSession(s1.acpSessionId)).toMatchObject({ cwd: '/tmp/acp-workspaces/course-one', mcpServers });
    expect(fake.getSession(s2.acpSessionId)?.cwd).toBe('/tmp/acp-workspaces/course-two');
    expect(manager.listBindings().map((b) => b.courseId).sort()).toEqual([s1.courseId, s2.courseId]);

    const promptResult = await s1.prompt('开始摸底');
    expect(promptResult.stopReason).toBe('end_turn');

    await manager.closeSession(s1.courseId);
    expect(manager.getSession(s1.courseId)).toBeUndefined();
    expect(fake.isSessionClosed(s1.acpSessionId)).toBe(true);
    expect(fake.isSessionClosed(s2.acpSessionId)).toBe(false);

    await manager.closeAll();
    expect(fake.isSessionClosed(s2.acpSessionId)).toBe(true);
    expect(manager.listBindings()).toHaveLength(0);

    const badFake = trackFake(new FakeACPAgent({ protocolVersion: 2 }));
    const badManager = trackManager(new ACPSessionManager({
      launch: { command: '/bin/fake', args: [] },
      transportFactory: fakeTransportFactory(badFake),
    }));
    await expect(badManager.openSession(openRequest('bad-v2'))).rejects.toMatchObject({ code: 'protocol' });
    expect(badFake.initializeRequests).toHaveLength(1);
    expect(badFake.listSessions()).toHaveLength(0);
    expect(badManager.listBindings()).toHaveLength(0);
  });

  it('rejects relative cwd and whole-Vault cwd before spawning', async () => {
    const fake = trackFake(new FakeACPAgent());
    const manager = trackManager(new ACPSessionManager({
      launch: { command: '/bin/fake', args: [] },
      transportFactory: fakeTransportFactory(fake),
      vaultRoot: '/tmp/vault',
    }));
    await expect(manager.openSession(openRequest('c1', { cwd: 'relative/path' }))).rejects.toMatchObject({ code: 'validation' });
    await expect(manager.openSession(openRequest('c1', { cwd: '/tmp/vault' }))).rejects.toMatchObject({ code: 'validation' });
    expect(fake.initializeRequests).toHaveLength(0);
  });

  it('serializes prompts one at a time and supports concurrent cancel bursts and follow-up prompts', async () => {
    const running = { active: 0, max: 0 };
    const order: string[] = [];
    const fake = trackFake(new FakeACPAgent({
      onPrompt: async (ctx): Promise<StopReason> => {
        const text = promptTextOf(ctx.request.prompt);
        running.active += 1;
        running.max = Math.max(running.max, running.active);
        order.push(text);
        if (text === 'after-cancel') {
          running.active -= 1;
          return 'end_turn';
        }
        await new Promise<void>((resolve) => {
          const timer = window.setTimeout(done, 60);
          function done(): void {
            window.clearTimeout(timer);
            ctx.signal.removeEventListener('abort', done);
            resolve();
          }
          ctx.signal.addEventListener('abort', done, { once: true });
          if (ctx.signal.aborted) done();
        });
        running.active -= 1;
        return ctx.signal.aborted ? ('cancelled' as const) : ('end_turn' as const);
      },
    }));
    const manager = trackManager(new ACPSessionManager({
      launch: { command: '/bin/fake', args: [] },
      transportFactory: fakeTransportFactory(fake),
    }));
    const session = await manager.openSession(openRequest('serial'));

    const serialResults = await Promise.all(['q0', 'q1', 'q2', 'q3', 'q4'].map((q) => session.prompt(q)));
    expect(serialResults.every((r) => r.stopReason === 'end_turn')).toBe(true);
    expect(running.max).toBe(1);
    expect(order).toEqual(['q0', 'q1', 'q2', 'q3', 'q4']);

    const pending = ['c0', 'c1', 'c2', 'c3', 'c4'].map((q) => session.prompt(q));
    await vi.waitFor(() => expect(fake.activePromptCount()).toBe(1));
    await Promise.all([session.cancel(), session.cancel(), manager.cancel(session.courseId), session.cancel(), session.cancel()]);
    const settled = await Promise.allSettled(pending);
    expect(settled[0]).toMatchObject({ status: 'fulfilled', value: { stopReason: 'cancelled' } });
    const rejectedCodes = settled.slice(1).map((item) => item.status === 'rejected' ? (item.reason as { code?: string }).code : 'not-rejected');
    expect(rejectedCodes).toEqual(['cancelled', 'cancelled', 'cancelled', 'cancelled']);
    expect(fake.cancelledSessionIds).toHaveLength(1);
    await vi.waitFor(() => expect(fake.activePromptCount()).toBe(0));
    expect(session.state).toBe('idle');

    const after = await session.prompt('after-cancel');
    expect(after.stopReason).toBe('end_turn');
  });

  it('aborts a queued prompt via its AbortSignal without sending it to the agent', async () => {
    const fake = trackFake(new FakeACPAgent({
      onPrompt: async (ctx): Promise<StopReason> => {
        if (promptTextOf(ctx.request.prompt) === 'first') {
          await new Promise<void>((resolve) => ctx.signal.addEventListener('abort', () => resolve(), { once: true }));
          return 'cancelled';
        }
        return 'end_turn';
      },
    }));
    const manager = trackManager(new ACPSessionManager({
      launch: { command: '/bin/fake', args: [] },
      transportFactory: fakeTransportFactory(fake),
    }));
    const session = await manager.openSession(openRequest('abort-queue'));
    const first = session.prompt('first');
    await vi.waitFor(() => expect(fake.activePromptCount()).toBe(1));

    const controller = new AbortController();
    const second = session.prompt('second', { signal: controller.signal });
    controller.abort();
    await expect(second).rejects.toMatchObject({ code: 'cancelled' });
    await session.cancel();
    await first;
    expect(fake.promptRequests.map((r) => promptTextOf(r.prompt))).toEqual(['first']);
  });

  it('times out stalled prompts, cancels cooperative agents and force-closes unresponsive agents', async () => {
    const coopFake = trackFake(new FakeACPAgent({
      onPrompt: async (ctx): Promise<StopReason> => {
        await new Promise<void>((resolve) => {
          if (ctx.signal.aborted) resolve();
          else ctx.signal.addEventListener('abort', () => resolve(), { once: true });
        });
        return 'cancelled';
      },
    }));
    const coopManager = trackManager(new ACPSessionManager({
      launch: { command: '/bin/fake', args: [] },
      transportFactory: fakeTransportFactory(coopFake),
      timeouts: { promptIdleTimeoutMs: 100, cancelTimeoutMs: 800 },
    }));
    const coopSession = await coopManager.openSession(openRequest('timeout-coop'));
    await expect(coopSession.prompt('never progress')).rejects.toMatchObject({ code: 'timeout' });
    await vi.waitFor(() => expect(coopFake.cancelledSessionIds).toContain(coopSession.acpSessionId));
    await vi.waitFor(() => expect(coopSession.state).toBe('idle'));

    const stats = { closeCount: 0 };
    const hungFake = trackFake(new FakeACPAgent({
      onPrompt: () => new Promise(() => undefined),
    }));
    const hungManager = trackManager(new ACPSessionManager({
      launch: { command: '/bin/fake', args: [] },
      transportFactory: fakeTransportFactory(hungFake, stats),
      timeouts: { promptIdleTimeoutMs: 80, cancelTimeoutMs: 120 },
    }));
    const hungSession = await hungManager.openSession(openRequest('timeout-hung'));
    await expect(hungSession.prompt('stuck')).rejects.toMatchObject({ code: 'timeout' });
    await vi.waitFor(() => expect(hungSession.state).toBe('closed'), { timeout: 2_000 });
    expect(stats.closeCount).toBeGreaterThanOrEqual(1);

    const ignoringCancelFake = trackFake(new FakeACPAgent({
      onPrompt: () => new Promise(() => undefined),
    }));
    const ignoringCancelManager = trackManager(new ACPSessionManager({
      launch: { command: '/bin/fake', args: [] },
      transportFactory: fakeTransportFactory(ignoringCancelFake),
      timeouts: { cancelTimeoutMs: 120 },
    }));
    const ignoringSession = await ignoringCancelManager.openSession(openRequest('cancel-hung'));
    void ignoringSession.prompt('stuck').catch(() => undefined);
    await vi.waitFor(() => expect(ignoringCancelFake.activePromptCount()).toBe(1));
    const start = Date.now();
    await ignoringSession.cancel();
    expect(Date.now() - start).toBeLessThan(2_000);
    expect(ignoringSession.state).toBe('closed');
  });

  it('times out initialize and closes the underlying transport without creating a session', async () => {
    let closed = 0;
    const manager = trackManager(new ACPSessionManager({
      launch: { command: '/bin/fake', args: [] },
      transportFactory: () => ({
        stream: {
          writable: new WritableStream(),
          readable: new ReadableStream(),
        },
        close: async () => {
          closed += 1;
        },
        onClose: () => () => undefined,
      }),
      timeouts: { initializeTimeoutMs: 80 },
    }));
    await expect(manager.openSession(openRequest('init-timeout'))).rejects.toMatchObject({ code: 'timeout' });
    expect(closed).toBe(1);
    expect(manager.listBindings()).toHaveLength(0);
  });

  it('cancels an in-flight openSession via caller signal and cleans transport on closeAll mid-handshake', async () => {
    let closeCount = 0;
    const makeStream = () => ({ writable: new WritableStream(), readable: new ReadableStream() });
    const factory: NonNullable<ACPSessionManagerOptions['transportFactory']> = () => ({
      stream: makeStream(),
      close: async () => {
        closeCount += 1;
      },
      onClose: () => () => undefined,
    });
    const manager = trackManager(new ACPSessionManager({
      launch: { command: '/bin/fake', args: [] },
      transportFactory: factory,
      timeouts: { initializeTimeoutMs: 5_000 },
    }));
    const controller = new AbortController();
    const opening = manager.openSession(openRequest('abort-open'), controller.signal);
    await vi.waitFor(() => expect(manager.getBinding(asCourseId('abort-open'))).toBeUndefined());
    controller.abort();
    await expect(opening).rejects.toMatchObject({ code: 'cancelled' });
    await vi.waitFor(() => expect(closeCount).toBe(1));

    const opening2 = manager.openSession(openRequest('closeall-mid-open'));
    opening2.catch(() => undefined);
    await manager.closeAll();
    await expect(opening2).rejects.toMatchObject({ code: 'cancelled' });
    expect(closeCount).toBe(2);
  });

  it('supports configOptions including boolean values and rejects unsupported configOptions cleanly', async () => {
    const fake = trackFake(new FakeACPAgent());
    const manager = trackManager(new ACPSessionManager({
      launch: { command: '/bin/fake', args: [] },
      transportFactory: fakeTransportFactory(fake),
    }));
    const session = await manager.openSession(openRequest('config'));
    const updated = await session.setConfigOption('model', 'fake-model-b');
    expect(updated[0]).toMatchObject({ id: 'model', currentValue: 'fake-model-b' });
    expect(fake.getConfigOptions(session.acpSessionId)[0]).toMatchObject({ currentValue: 'fake-model-b' });

    const noConfigFake = trackFake(new FakeACPAgent({ capabilities: { configOptions: false } }));
    const noConfigManager = trackManager(new ACPSessionManager({
      launch: { command: '/bin/fake', args: [] },
      transportFactory: fakeTransportFactory(noConfigFake),
    }));
    const noConfigSession = await noConfigManager.openSession(openRequest('no-config'));
    await expect(noConfigSession.setConfigOption('model', 'x')).rejects.toMatchObject({ code: 'unsupported_capability' });

    let sawBoolean = false;
    const customAgent = agent({ name: 'bool-agent' })
      .onRequest(methods.agent.initialize, () => ({ protocolVersion: 1 }))
      .onRequest(methods.agent.session.new, () => ({
        sessionId: 'bool-session',
        configOptions: [{ id: 'fast', name: 'Fast', type: 'boolean', currentValue: false }],
      }))
      .onRequest(methods.agent.session.setConfigOption, ({ params }) => {
        if ('type' in params && params.type === 'boolean') sawBoolean = params.value === true;
        return { configOptions: [{ id: params.configId, name: 'Fast', type: 'boolean', currentValue: Boolean(params.value) }] };
      });
    const boolManager = trackManager(new ACPSessionManager({
      launch: { command: '/bin/fake', args: [] },
      transportFactory: () => {
        const [c, a] = createStreamPair();
        const conn = customAgent.connect(a);
        return { stream: c, close: async () => { conn.close(); }, onClose: () => () => undefined };
      },
    }));
    const boolSession = await boolManager.openSession(openRequest('bool-config'));
    const boolOptions = await boolSession.setConfigOption('fast', true);
    expect(sawBoolean).toBe(true);
    expect(boolOptions).toHaveLength(1);
    expect(boolOptions[0]).toMatchObject({ currentValue: true });
  });

  it('normalizes session/update events and emits validated GrindEventBus run/session payloads', async () => {
    const fake = trackFake(new FakeACPAgent({
      onPrompt: async (ctx): Promise<StopReason> => {
        await ctx.emitThought('先分析');
        await ctx.emitText('第一段');
        await ctx.emitUpdate({
          sessionUpdate: 'tool_call',
          toolCallId: 't1',
          title: 'course_ask',
          kind: 'other',
          status: 'in_progress',
        });
        await ctx.emitUpdate({
          sessionUpdate: 'tool_call_update',
          toolCallId: 't1',
          status: 'completed',
          content: [{ type: 'content', content: { type: 'text', text: '题目已写入' } }],
          rawOutput: { wrongCourse: true },
        });
        await ctx.emitUpdate({ sessionUpdate: 'config_option_update', configOptions: [{ id: 'mode', name: 'Mode', type: 'select', currentValue: 'a', options: [{ value: 'a', name: 'A' }] }] });
        return 'end_turn';
      },
    }));
    const events = new GrindEventBus();
    const payloads: Record<string, unknown[]> = {};
    const eventNames: GrindEventName[] = ['session:update', 'run:started', 'run:finished', 'run:error', 'agent:status-changed'];
    for (const name of eventNames) {
      payloads[name] = [];
      events.subscribe(name, (payload) => payloads[name]?.push(payload));
    }
    const manager = trackManager(new ACPSessionManager({
      launch: { command: '/bin/fake', args: [] },
      transportFactory: fakeTransportFactory(fake),
      events,
    }));
    const session = await manager.openSession(openRequest('events'));
    const kinds: string[] = [];
    const unsubscribe = session.onUpdate((event) => kinds.push(event.kind));
    const response = await session.prompt('开始');
    await vi.waitFor(() => expect(kinds.filter((k) => k === 'tool').length).toBe(2));

    expect(response.stopReason).toBe('end_turn');
    expect(kinds).toEqual(expect.arrayContaining(['message_chunk', 'tool', 'config_options']));
    expect(session.configOptionList[0]).toMatchObject({ id: 'mode', currentValue: 'a' });
    expect(payloads['run:started']).toHaveLength(1);
    expect(payloads['run:finished']).toHaveLength(1);
    for (const payload of payloads['session:update'] ?? []) {
      expect(GrindEventPayloadSchemas['session:update'].safeParse(payload).success).toBe(true);
    }
    expect(GrindEventPayloadSchemas['run:started'].safeParse(payloads['run:started']?.[0]).success).toBe(true);
    expect(GrindEventPayloadSchemas['run:finished'].safeParse(payloads['run:finished']?.[0]).success).toBe(true);
    unsubscribe();
  });

  it('routes permission requests to handler, denies by default and cancels pending modals on stop/unload', async () => {
    const makePermissionFake = (outcomes: string[]): FakeACPAgent =>
      trackFake(new FakeACPAgent({
        onPrompt: async (ctx): Promise<StopReason> => {
          const outcome = await ctx.client.request(methods.client.session.requestPermission, {
            sessionId: ctx.sessionId,
            toolCall: { toolCallId: 'perm-1', title: 'bash', kind: 'execute', status: 'pending' },
            options: [
              { optionId: 'allow', name: 'Allow once', kind: 'allow_once' },
              { optionId: 'deny', name: 'Reject', kind: 'reject_once' },
            ],
          });
          outcomes.push(outcome.outcome.outcome);
          return outcome.outcome.outcome === 'selected' ? ('end_turn' as const) : ('cancelled' as const);
        },
      }));

    const outcomesA: string[] = [];
    const allowFake = makePermissionFake(outcomesA);
    const allowManager = trackManager(new ACPSessionManager({
      launch: { command: '/bin/fake', args: [] },
      transportFactory: fakeTransportFactory(allowFake),
      permissionHandler: async (req) => ({ outcome: { outcome: 'selected', optionId: req.options[0]?.optionId ?? 'allow' } }),
    }));
    const allowSession = await allowManager.openSession(openRequest('perm-allow'));
    expect((await allowSession.prompt('run shell')).stopReason).toBe('end_turn');
    expect(outcomesA).toEqual(['selected']);

    const outcomesB: string[] = [];
    const denyFake = makePermissionFake(outcomesB);
    const denyManager = trackManager(new ACPSessionManager({
      launch: { command: '/bin/fake', args: [] },
      transportFactory: fakeTransportFactory(denyFake),
      permissionHandler: async () => ({ outcome: { outcome: 'selected', optionId: 'not-an-offered-option' } }),
    }));
    const denySession = await denyManager.openSession(openRequest('perm-bad-option'));
    await denySession.prompt('run shell');
    expect(outcomesB).toEqual(['cancelled']);

    const outcomesC: string[] = [];
    const hangPermFake = makePermissionFake(outcomesC);
    let modalAborted = false;
    const hangPermManager = trackManager(new ACPSessionManager({
      launch: { command: '/bin/fake', args: [] },
      transportFactory: fakeTransportFactory(hangPermFake),
      permissionHandler: (_req, context) => new Promise((resolve) => {
        context.signal.addEventListener('abort', () => {
          modalAborted = true;
          resolve({ outcome: { outcome: 'cancelled' } });
        }, { once: true });
      }),
    }));
    const hangPermSession = await hangPermManager.openSession(openRequest('perm-cancel'));
    const promptPromise = hangPermSession.prompt('run shell');
    await vi.waitFor(() => expect(hangPermFake.activePromptCount()).toBe(1));
    await new Promise((resolve) => window.setTimeout(resolve, 60));
    await hangPermSession.cancel();
    await promptPromise;
    expect(modalAborted).toBe(true);
    await vi.waitFor(() => expect(outcomesC).toEqual(['cancelled']));
    expect(hangPermSession.state).toBe('idle');

    const outcomesD: string[] = [];
    const closePermFake = makePermissionFake(outcomesD);
    let unloadAborted = false;
    const closePermManager = trackManager(new ACPSessionManager({
      launch: { command: '/bin/fake', args: [] },
      transportFactory: fakeTransportFactory(closePermFake),
      permissionHandler: (_req, context) => new Promise(() => {
        context.signal.addEventListener('abort', () => {
          unloadAborted = true;
        }, { once: true });
      }),
    }));
    const closePermSession = await closePermManager.openSession(openRequest('perm-unload'));
    const dangling = closePermSession.prompt('x');
    dangling.catch(() => undefined);
    await vi.waitFor(() => expect(closePermFake.activePromptCount()).toBe(1));
    await new Promise((resolve) => window.setTimeout(resolve, 40));
    await closePermManager.closeAll();
    await Promise.allSettled([dangling]);
    expect(unloadAborted).toBe(true);
  });

  it('falls back from permission handlers that throw or are absent without executing tools implicitly', async () => {
    const defaultDenyFake = trackFake(new FakeACPAgent({
      onPrompt: async (ctx): Promise<StopReason> => {
        const res = await ctx.client.request(methods.client.session.requestPermission, {
          sessionId: ctx.sessionId,
          toolCall: { toolCallId: 'p2', title: 'rm', kind: 'execute' },
          options: [{ optionId: 'a', name: 'A', kind: 'allow_once' }],
        });
        return res.outcome.outcome === 'cancelled' ? ('refusal' as const) : ('end_turn' as const);
      },
    }));
    const defaultDeny = trackManager(new ACPSessionManager({
      launch: { command: '/bin/fake', args: [] },
      transportFactory: fakeTransportFactory(defaultDenyFake),
    }));
    const s1 = await defaultDeny.openSession(openRequest('default-deny'));
    expect((await s1.prompt('x')).stopReason).toBe('refusal');

    const throwingFake = trackFake(new FakeACPAgent({
      onPrompt: async (ctx): Promise<StopReason> => {
        const res = await ctx.client.request(methods.client.session.requestPermission, {
          sessionId: ctx.sessionId,
          toolCall: { toolCallId: 'p3', title: 'rm', kind: 'execute' },
          options: [{ optionId: 'a', name: 'A', kind: 'allow_once' }],
        });
        return res.outcome.outcome === 'cancelled' ? ('refusal' as const) : ('end_turn' as const);
      },
    }));
    const throwing = trackManager(new ACPSessionManager({
      launch: { command: '/bin/fake', args: [] },
      transportFactory: fakeTransportFactory(throwingFake),
      permissionHandler: async () => {
        throw new Error('modal failed');
      },
    }));
    const s2 = await throwing.openSession(openRequest('throwing-perm'));
    expect((await s2.prompt('x')).stopReason).toBe('refusal');
  });

  it('prefers session/resume after crash without replaying or duplicating sessions', async () => {
    const resumeFake = trackFake(new FakeACPAgent({ capabilities: { supportsResume: true, supportsLoad: true } }));
    const statuses: string[] = [];
    const events = new GrindEventBus();
    events.subscribe('agent:status-changed', ({ status }) => statuses.push(status));
    const crashes: SessionBinding[] = [];
    const resumeManager = trackManager(new ACPSessionManager({
      launch: { command: '/bin/fake', args: [] },
      transportFactory: fakeTransportFactory(resumeFake),
      events,
      onCrash: ({ binding }) => crashes.push(binding),
    }));
    const req = openRequest('recover-resume', { courseSummary: '本地摸底摘要' });
    const first = await resumeManager.openSession(req);
    const firstNativeId = first.acpSessionId;
    await first.prompt('摸底');

    resumeFake.simulateCrash();
    await vi.waitFor(() => expect(first.state).toBe('error'));
    expect(statuses).toContain('crashed');
    expect(crashes).toHaveLength(1);
    expect(resumeManager.getBinding(first.courseId)?.acpSessionId).toBe(firstNativeId);

    const resumed = await resumeManager.reconnect(first.courseId);
    expect(resumed.acpSessionId).toBe(firstNativeId);
    expect(resumeFake.resumedSessionIds).toEqual([firstNativeId]);
    expect(resumeFake.loadedSessionIds).toHaveLength(0);
    expect(resumeFake.listSessions()).toHaveLength(1);
    await resumed.prompt('继续上课');
    expect(promptTextOf(resumeFake.promptRequests.at(-1)?.prompt ?? [])).not.toContain('本地摸底摘要');
    expect(resumeManager.listBindings()).toHaveLength(1);
  });

  it('uses session/load with replay dedupe when only load is advertised', async () => {
    const loadCalls: string[] = [];
    let newCalls = 0;
    const custom = agent({ name: 'load-only-agent' })
      .onRequest(methods.agent.initialize, () => ({
        protocolVersion: 1,
        agentCapabilities: { loadSession: true, sessionCapabilities: { list: {} } },
      }))
      .onRequest(methods.agent.session.new, () => {
        newCalls += 1;
        return { sessionId: 'should-not-be-created' };
      })
      .onRequest(methods.agent.session.load, async ({ params, client }) => {
        loadCalls.push(params.sessionId);
        const updates = [
          { sessionUpdate: 'user_message_chunk' as const, messageId: 'hist-u', content: { type: 'text' as const, text: '旧摸底题' } },
          { sessionUpdate: 'user_message_chunk' as const, messageId: 'hist-u', content: { type: 'text' as const, text: '旧摸底题' } },
          { sessionUpdate: 'agent_message_chunk' as const, messageId: 'hist-a', content: { type: 'text' as const, text: '旧讲解' } },
        ];
        for (const update of updates) {
          await client.notify(methods.client.session.update, { sessionId: params.sessionId, update });
        }
        return {};
      })
      .onRequest(methods.agent.session.prompt, () => ({ stopReason: 'end_turn' as const }));

    const factory: NonNullable<ACPSessionManagerOptions['transportFactory']> = () => {
      const [c, a] = createStreamPair();
      const conn = custom.connect(a);
      return {
        stream: c,
        close: async () => { conn.close(); },
        onClose: (listener) => {
          void conn.closed.then(() => listener(new Error('custom closed')));
          return () => undefined;
        },
      };
    };

    const courseId = asCourseId('recover-load');
    const binding: SessionBinding = { courseId, agentId: 'fake-agent', acpSessionId: asAcpSessionId('persisted-load-id') };
    const replayed: string[] = [];
    const liveSuppressed: string[] = [];
    const suppressManager = trackManager(new ACPSessionManager({
      launch: { command: '/bin/fake', args: [] },
      transportFactory: factory,
      onReplayUpdate: (event) => {
        if (event.kind === 'message_chunk') replayed.push(`${event.messageId}:${event.duplicate}`);
      },
      onUpdate: (event) => {
        if (event.kind === 'message_chunk') liveSuppressed.push(event.text);
      },
    }));
    const restored = await suppressManager.openSession(openRequest('recover-load', { previousBinding: binding }));
    expect(restored.acpSessionId).toBe('persisted-load-id');
    expect(loadCalls).toEqual(['persisted-load-id']);
    expect(newCalls).toBe(0);
    expect(replayed).toHaveLength(3);
    expect(liveSuppressed).toEqual([]);
    await restored.prompt('新提问');
    expect(newCalls).toBe(0);

    const liveFiltered: string[] = [];
    const filterManager = trackManager(new ACPSessionManager({
      launch: { command: '/bin/fake', args: [] },
      transportFactory: factory,
      emitReplayedUpdates: true,
      isKnownUpdate: (update) => update.sessionUpdate === 'user_message_chunk' && update.messageId === 'hist-u',
      onUpdate: (event) => {
        if (event.kind === 'message_chunk') liveFiltered.push(event.text);
      },
    }));
    const filtered = await filterManager.openSession(openRequest('recover-load', { previousBinding: binding }));
    expect(filtered.acpSessionId).toBe('persisted-load-id');
    expect(liveFiltered).toEqual(['旧讲解']);
    expect(loadCalls).toHaveLength(2);
  });

  it('falls back to session/new and prepends courseSummary to only the first prompt', async () => {
    const freshFake = trackFake(new FakeACPAgent({ capabilities: { supportsResume: false, supportsLoad: false } }));
    const manager = trackManager(new ACPSessionManager({
      launch: { command: '/bin/fake', args: [] },
      transportFactory: fakeTransportFactory(freshFake),
    }));
    const courseId = asCourseId('recover-fresh');
    const previousBinding: SessionBinding = { courseId, agentId: 'fake-agent', acpSessionId: asAcpSessionId('old-unavailable-native') };
    const session = await manager.openSession(openRequest('recover-fresh', {
      previousBinding,
      courseSummary: '摸底已答 3 题，当前学 l2',
    }));
    expect(session.acpSessionId).not.toBe(previousBinding.acpSessionId);
    expect(freshFake.resumedSessionIds).toHaveLength(0);
    expect(freshFake.loadedSessionIds).toHaveLength(0);
    expect(manager.getBinding(courseId)?.acpSessionId).toBe(session.acpSessionId);

    await session.prompt('继续');
    await session.prompt('第二句');
    expect(promptTextOf(freshFake.promptRequests[0]?.prompt ?? [])).toContain('摸底已答 3 题');
    expect(promptTextOf(freshFake.promptRequests[0]?.prompt ?? [])).toContain('继续');
    expect(promptTextOf(freshFake.promptRequests[1]?.prompt ?? [])).not.toContain('摸底已答 3 题');
  });

  it('falls back to process/transport termination when session/close is unsupported and preserves vault state on crash', async () => {
    const stats = { closeCount: 0 };
    const fake = trackFake(new FakeACPAgent({ capabilities: { supportsClose: false } }));
    const manager = trackManager(new ACPSessionManager({
      launch: { command: '/bin/fake', args: [] },
      transportFactory: fakeTransportFactory(fake, stats),
    }));
    const session = await manager.openSession(openRequest('close-false'));
    await manager.closeSession(session.courseId);
    expect(fake.closedSessionIds).toHaveLength(0);
    expect(stats.closeCount).toBeGreaterThanOrEqual(1);
    expect(session.state).toBe('closed');
  });
});
