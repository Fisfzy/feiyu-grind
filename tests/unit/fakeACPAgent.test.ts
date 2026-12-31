import { client, methods, PROTOCOL_VERSION } from '@agentclientprotocol/sdk';
import { createStreamPair, FakeACPAgent } from '@test/fakes/FakeACPAgent';
import { describe, expect, it, vi } from 'vitest';

import type { ACPInitializeResponse,ACPSession, AgentAdapter } from '@/contracts/agent';
import { selectInstructionDelivery } from '@/contracts/agent';
import type { CourseId } from '@/contracts/ids';
import { asAcpSessionId, asCourseId } from '@/contracts/ids';
import { DEFAULT_GRIND_SETTINGS } from '@/contracts/settings';

async function connectPair(fake: FakeACPAgent) {
  const updates: unknown[] = [];
  const clientApp = client({ name: 'test-client' }).onNotification(methods.client.session.update, ({ params }) => {
    updates.push(params);
  });
  const [clientStream, agentStream] = createStreamPair();
  const agentConnection = fake.connectStream(agentStream);
  const clientConnection = clientApp.connect(clientStream);
  const ctx = clientConnection.agent;
  return { ctx, updates, clientConnection, agentConnection };
}

describe('FakeACPAgent and AgentAdapter / ACPSession contracts', () => {
  it('negotiates ACP v1 over a message stream and creates isolated native sessions', async () => {
    const fake = new FakeACPAgent();
    const { ctx, updates } = await connectPair(fake);
    const init = await ctx.request(methods.agent.initialize, {
      protocolVersion: PROTOCOL_VERSION,
      clientCapabilities: {},
    });
    expect(init.protocolVersion).toBe(1);

    const courseId: CourseId = asCourseId('internal-course-id');
    const session = await ctx.request(methods.agent.session.new, {
      cwd: '/abs/vault/DSH-Grind/workspaces/internal-course-id',
      mcpServers: [{ type: 'http', name: 'teaching', url: 'http://127.0.0.1:12345/mcp', headers: [] }],
    });
    expect(session.sessionId).toBe('acp-native-1');
    expect(session.sessionId).not.toBe(courseId);
    expect(asAcpSessionId(session.sessionId)).toBe(session.sessionId);
    const recorded = fake.getSession(session.sessionId);
    expect(recorded?.cwd).toBe('/abs/vault/DSH-Grind/workspaces/internal-course-id');
    expect(recorded?.mcpServers).toHaveLength(1);

    const prompt = await ctx.request(methods.agent.session.prompt, {
      sessionId: session.sessionId,
      prompt: [{ type: 'text', text: '开始摸底' }],
    });
    expect(prompt.stopReason).toBe('end_turn');
    await vi.waitFor(() => expect(updates.length).toBeGreaterThan(0));
    expect(fake.activePromptCount()).toBe(0);
    expect(fake.listSessions()).toHaveLength(1);

    await ctx.request(methods.agent.session.setConfigOption, {
      sessionId: session.sessionId,
      configId: 'model',
      value: 'fake-model-b',
    });
    const opts = fake.getConfigOptions(session.sessionId);
    expect(opts[0]).toMatchObject({ currentValue: 'fake-model-b' });
    fake.dispose();
  });

  it('supports custom prompt scripting, session/cancel and session/resume capability boundaries', async () => {
    const fake = new FakeACPAgent({
      capabilities: { supportsResume: false },
      onPrompt: async (context) => {
        await context.emitThought('思考中');
        await new Promise<void>((resolve) => {
          if (context.signal.aborted) resolve();
          else context.signal.addEventListener('abort', () => resolve(), { once: true });
        });
        return 'cancelled' as const;
      },
    });
    const { ctx } = await connectPair(fake);
    await ctx.request(methods.agent.initialize, { protocolVersion: PROTOCOL_VERSION, clientCapabilities: {} });
    const session = await ctx.request(methods.agent.session.new, { cwd: '/tmp/ws', mcpServers: [] });

    const promptPromise = ctx.request(methods.agent.session.prompt, {
      sessionId: session.sessionId,
      prompt: [{ type: 'text', text: '讲课' }],
    });
    await vi.waitFor(() => expect(fake.activePromptCount()).toBe(1));
    await ctx.notify(methods.agent.session.cancel, { sessionId: session.sessionId });
    const result = await promptPromise;
    expect(result.stopReason).toBe('cancelled');
    expect(fake.activePromptCount()).toBe(0);
    expect(fake.cancelledSessionIds).toEqual([session.sessionId]);

    await expect(ctx.request(methods.agent.session.resume, { sessionId: session.sessionId, cwd: '/tmp/ws', mcpServers: [] })).rejects.toThrow();
    await ctx.request(methods.agent.session.close, { sessionId: session.sessionId });
    expect(fake.isSessionClosed(session.sessionId)).toBe(true);
    fake.dispose();
  });

  it('supports session/resume when enabled and cleans connections on simulateCrash', async () => {
    const fake = new FakeACPAgent();
    const { ctx, clientConnection } = await connectPair(fake);
    await ctx.request(methods.agent.initialize, { protocolVersion: PROTOCOL_VERSION, clientCapabilities: {} });
    const session = await ctx.request(methods.agent.session.new, { cwd: '/tmp/ws2', mcpServers: [] });
    const resumed = await ctx.request(methods.agent.session.resume, { sessionId: session.sessionId, cwd: '/tmp/ws2', mcpServers: [] });
    expect(resumed).toBeDefined();
    expect(fake.resumedSessionIds).toEqual([session.sessionId]);

    fake.simulateCrash();
    await vi.waitFor(() => expect(clientConnection.signal.aborted).toBe(true));
    expect(fake.crashCount).toBe(1);
  });

  it('defines a working AgentAdapter over ACPSession with instruction delivery priority', async () => {
    const fake = new FakeACPAgent();
    const { ctx } = await connectPair(fake);
    const init = await ctx.request(methods.agent.initialize, { protocolVersion: PROTOCOL_VERSION, clientCapabilities: {} });
    const sessionInfo = await ctx.request(methods.agent.session.new, { cwd: '/tmp/adapter-ws', mcpServers: [] });

    const adapter: AgentAdapter = {
      id: 'fake-acp',
      displayName: 'Fake ACP Agent',
      async resolveLaunch(settings) {
        return { command: settings.customCommand || settings.cliPath || '/bin/dsh', args: ['acp'] };
      },
      readCapabilities(response: ACPInitializeResponse) {
        return {
          protocolVersion: 1,
          mcp: { stdio: true, http: Boolean(response.agentCapabilities?.mcpCapabilities?.http) },
          load: Boolean(response.agentCapabilities?.loadSession),
          list: Boolean(response.agentCapabilities?.sessionCapabilities?.list),
          resume: Boolean(response.agentCapabilities?.sessionCapabilities?.resume),
          close: Boolean(response.agentCapabilities?.sessionCapabilities?.close),
          images: Boolean(response.agentCapabilities?.promptCapabilities?.image),
          systemPromptAppend: false,
          workspaceInstructions: true,
          configOptions: true,
        };
      },
      async selectModel(session: ACPSession, selection) {
        await session.setConfigOption(selection.configId ?? 'model', selection.modelId);
      },
      async prepareInstructions(context) {
        return {
          workspaceInstructions: {
            relativePath: 'AGENTS.md',
            content: `Course ${context.courseId} protocol in ${context.locale}`,
          },
        };
      },
    };

    const capabilities = adapter.readCapabilities(init);
    expect(capabilities.protocolVersion).toBe(1);
    expect(capabilities.load).toBe(false);
    expect(capabilities.list).toBe(true);
    expect(selectInstructionDelivery(capabilities)).toBe('workspace-file');
    expect(selectInstructionDelivery({ ...capabilities, systemPromptAppend: true })).toBe('system-prompt-append');
    expect(selectInstructionDelivery({ ...capabilities, workspaceInstructions: false })).toBe('first-prompt');

    const launch = await adapter.resolveLaunch({ ...DEFAULT_GRIND_SETTINGS, cliPath: '/opt/dsh/bin/dsh' });
    expect(launch).toEqual({ command: '/opt/dsh/bin/dsh', args: ['acp'] });

    const courseId = asCourseId('adapter-course');
    const managedSession: ACPSession = {
      courseId,
      acpSessionId: asAcpSessionId(sessionInfo.sessionId),
      agentId: adapter.id,
      state: 'idle',
      prompt: async () => ({ stopReason: 'end_turn' }),
      cancel: async () => undefined,
      close: async () => undefined,
      setConfigOption: async (configId, value) => {
        const response = await ctx.request(methods.agent.session.setConfigOption, { sessionId: sessionInfo.sessionId, configId, value: String(value) });
        return response.configOptions;
      },
    };
    await adapter.selectModel(managedSession, { modelId: 'fake-model-b' });
    expect(fake.getConfigOptions(sessionInfo.sessionId)[0]).toMatchObject({ currentValue: 'fake-model-b' });
    const plan = await adapter.prepareInstructions({ courseId, workspaceDir: '/tmp/adapter-ws', locale: 'zh' });
    expect(plan.workspaceInstructions?.relativePath).toBe('AGENTS.md');
    fake.dispose();
  });
});

describe('FakeACPAgent session/load and session/list capabilities', () => {
  it('supports session/list by default and session/load when enabled', async () => {
    const fake = new FakeACPAgent({ capabilities: { supportsLoad: true } });
    const { ctx } = await connectPair(fake);
    const init = await ctx.request(methods.agent.initialize, { protocolVersion: PROTOCOL_VERSION, clientCapabilities: {} });
    expect(init.agentCapabilities?.loadSession).toBe(true);
    expect(init.agentCapabilities?.sessionCapabilities?.list).toBeDefined();

    const first = await ctx.request(methods.agent.session.new, { cwd: '/tmp/l1', mcpServers: [] });
    await ctx.request(methods.agent.session.new, { cwd: '/tmp/l2', mcpServers: [] });
    const listed = await ctx.request(methods.agent.session.list, {});
    expect(listed.sessions.map((s) => s.sessionId)).toEqual([first.sessionId, 'acp-native-2']);

    await ctx.request(methods.agent.session.load, { sessionId: first.sessionId, cwd: '/tmp/l1', mcpServers: [] });
    expect(fake.loadedSessionIds).toEqual([first.sessionId]);
    fake.dispose();
  });

  it('rejects session/load and session/list when not advertised', async () => {
    const fake = new FakeACPAgent({ capabilities: { supportsLoad: false, supportsList: false } });
    const { ctx } = await connectPair(fake);
    await ctx.request(methods.agent.initialize, { protocolVersion: PROTOCOL_VERSION, clientCapabilities: {} });
    const session = await ctx.request(methods.agent.session.new, { cwd: '/tmp/l1', mcpServers: [] });
    await expect(ctx.request(methods.agent.session.load, { sessionId: session.sessionId, cwd: '/tmp/l1', mcpServers: [] })).rejects.toThrow();
    await expect(ctx.request(methods.agent.session.list, {})).rejects.toThrow();
    fake.dispose();
  });
});
