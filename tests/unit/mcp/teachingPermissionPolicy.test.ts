import type { RequestPermissionRequest, RequestPermissionResponse } from '@agentclientprotocol/sdk';
import { createMockApp, createPluginManifest, loadPlugin, unloadPlugin } from '@test/obsidian/app';
import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';

import type { ACPSessionOptions } from '@/acp/core/ACPSession';
import { ACPSession } from '@/acp/core/ACPSession';
import { GrindEventBus } from '@/app/GrindEvents';
import { GrindPlugin } from '@/app/GrindPlugin';
import { createGrindRuntime } from '@/app/GrindRuntime';
import { createModalPermissionConfirm } from '@/app/PermissionConfirmModal';
import type { AgentCapabilities } from '@/contracts/agent';
import { asCourseId, type CourseId } from '@/contracts/ids';
import { DEFAULT_GRIND_SETTINGS } from '@/contracts/settings';
import {
  classifyToolPermission,
  matchRegisteredTeachingToolName,
  TeachingPermissionGate,
} from '@/core/tools/base/permissions';
import { TeachingToolRegistry } from '@/core/tools/base/TeachingToolRegistry';

const CAPS: AgentCapabilities = {
  protocolVersion: 1,
  mcp: { stdio: true, http: true },
  load: false,
  resume: false,
  list: false,
  close: true,
  images: false,
  systemPromptAppend: false,
  workspaceInstructions: true,
  configOptions: true,
};

function makeRegistry(): TeachingToolRegistry {
  const registry = new TeachingToolRegistry();
  registry.register({
    name: 'course_ask',
    description: 'ask',
    inputSchema: z.object({}),
    execute: async () => ({ ok: true }),
  });
  registry.register({
    name: 'whiteboard_teach',
    description: 'teach',
    inputSchema: z.object({}),
    execute: async () => ({ ok: true }),
  });
  return registry;
}

function permReq(overrides: Partial<RequestPermissionRequest['toolCall']> = {}): RequestPermissionRequest {
  return {
    sessionId: 's-1',
    toolCall: { toolCallId: 'tc-1', ...overrides },
    options: [
      { optionId: 'opt-allow-once', name: 'Allow once', kind: 'allow_once' },
      { optionId: 'opt-allow-always', name: 'Allow always', kind: 'allow_always' },
      { optionId: 'opt-reject', name: 'Reject', kind: 'reject_once' },
    ],
  };
}

function createRuntimePolicyGate(
  registry: TeachingToolRegistry,
  confirm: ConstructorParameters<typeof TeachingPermissionGate>[0] = async () => 'cancel',
) {
  return new TeachingPermissionGate(confirm, {
    autoAllowTeachingTools: true,
    autoAllowReadOnly: false,
    isInternalTeachingTool: (request) =>
      matchRegisteredTeachingToolName(request.toolCall.name, registry, ['obsidsh-teaching']) !== null,
  });
}

describe('Course teaching permission policy (gate + classifyToolPermission, never title regex)', () => {
  it('rejects or asks for execute/bash requests whose title contains course_ask and never auto-allows them', async () => {
    const registry = makeRegistry();
    let prompts = 0;
    const gate = createRuntimePolicyGate(registry, async () => {
      prompts += 1;
      return 'reject';
    });

    for (const req of [
      permReq({ title: 'bash -c course_ask', kind: 'execute', rawInput: { command: 'echo course_ask' } }),
      permReq({ title: 'course_ask', name: 'bash', kind: 'execute', rawInput: { command: 'rm -rf /tmp/x' } }),
      permReq({ title: 'mcp__obsidsh-teaching__course_ask', kind: 'execute' }),
    ]) {
      const response = await gate.handle(req);
      expect(response).toEqual({ outcome: { outcome: 'selected', optionId: 'opt-reject' } });
    }
    expect(prompts).toBe(3);

    // With no user confirm (or cancel decision), execute requests with forged titles are cancelled/rejected, never allow_once.
    const cancellingGate = createRuntimePolicyGate(registry, async () => 'cancel');
    for (const req of [
      permReq({ title: 'bash -c course_ask', kind: 'execute' }),
      permReq({ title: 'course_ask', kind: 'execute' }),
    ]) {
      const response = await cancellingGate.handle(req);
      expect(response.outcome.outcome).toBe('cancelled');
    }
  });

  it('rejects bare, foreign, partial and conflicting teaching tool titles', async () => {
    const registry = makeRegistry();
    let prompts = 0;
    const gate = createRuntimePolicyGate(registry, async () => {
      prompts += 1;
      return 'reject';
    });

    const cases = [
      permReq({ title: 'course_ask', kind: 'other' }), // title only, no programmatic name
      permReq({ title: 'mcp__foreign__course_ask', kind: 'other' }),
      permReq({ title: 'mcp__obsidsh-teaching__unregistered', kind: 'other' }),
      permReq({ title: 'mcp__obsidsh-teaching__course_ask extra', kind: 'other' }),
      permReq({ title: 'mcp__obsidsh-teaching__course_ask', name: 'bash', kind: 'other' }),
      permReq({ title: 'mcp__obsidsh-teaching__course_ask', kind: 'execute' }),
      permReq({ title: 'obsidsh-teaching/course_ask', kind: 'other' }),
      permReq({ title: 'course_ask', name: 'bash', kind: 'other' }), // name is shell/bash, title forged
      permReq({ title: 'course_ask', name: 'evil_tool', kind: 'other' }), // unregistered tool name
      permReq({ title: 'course_ask', name: 'mcp__other-server__course_ask', kind: 'other' }), // foreign MCP server prefix
      permReq({ title: 'course_ask', name: 'course_ask_extra', kind: 'other' }), // non-exact name
      permReq({ title: 'read note', kind: 'read' }), // non-teaching read-only tool with autoAllowReadOnly=false
    ];
    for (const req of cases) {
      const decision = classifyToolPermission(req, {
        autoAllowTeachingTools: true,
        autoAllowReadOnly: false,
        isInternalTeachingTool: (r) =>
          matchRegisteredTeachingToolName(r.toolCall.name, registry, ['obsidsh-teaching']) !== null,
      });
      expect(decision.action).toBe('ask');
      const response = await gate.handle(req);
      expect(response).toEqual({ outcome: { outcome: 'selected', optionId: 'opt-reject' } });
    }
    expect(prompts).toBe(cases.length);
  });

  it('accepts an exact registered MCP title only when the programmatic name is absent', async () => {
    const registry = makeRegistry();
    const gate = createRuntimePolicyGate(registry);
    const title = 'mcp__obsidsh-teaching__course_ask';
    expect(matchRegisteredTeachingToolName(undefined, registry, ['obsidsh-teaching'], title)).toBe('course_ask');
    expect(await gate.handle(permReq({ title, kind: 'other' }))).toEqual({
      outcome: { outcome: 'selected', optionId: 'opt-allow-once' },
    });
  });

  it('auto-allows exact registered teaching tool via toolCall.name with allow_once and never allow_always', async () => {
    const registry = makeRegistry();
    const confirm = vi.fn(async () => 'allow' as const);
    const gate = createRuntimePolicyGate(registry, confirm);

    for (const name of [
      'course_ask',
      'mcp__obsidsh-teaching__course_ask',
      'obsidsh-teaching: whiteboard_teach',
      'obsidsh-teaching/whiteboard_teach',
    ]) {
      const response = await gate.handle(permReq({ name, kind: 'other', title: '任意展示标题' }));
      expect(response).toEqual({ outcome: { outcome: 'selected', optionId: 'opt-allow-once' } });
    }
    expect(confirm).not.toHaveBeenCalled();
  });

  it('cancels pending gate confirmations on runtime unload even if UI ignores abort, and late allow cannot take effect', async () => {
    const app = createMockApp();
    const events = new GrindEventBus();
    let release!: (decision: 'allow') => void;
    const hanging = new Promise<'allow'>((resolve) => {
      release = resolve;
    });
    const signals: AbortSignal[] = [];
    const runtime = createGrindRuntime({
      app,
      getSettings: () => ({ ...DEFAULT_GRIND_SETTINGS, picturesEnabled: false }),
      events,
      permissionConfirm: async (prompt) => {
        signals.push(prompt.signal);
        return hanging;
      },
    });
    await runtime.ready;

    const pendingA = runtime.permissionGate.handle(permReq({ name: 'bash', title: 'bash', kind: 'execute' }));
    const pendingB = runtime.permissionGate.handle(permReq({ title: 'course_ask', kind: 'execute' }));
    await vi.waitFor(() => expect(runtime.permissionGate.pendingCount).toBe(2));

    await runtime.dispose();
    const [ra, rb] = await Promise.all([pendingA, pendingB]);
    expect(ra.outcome.outcome).toBe('cancelled');
    expect(rb.outcome.outcome).toBe('cancelled');
    expect(runtime.permissionGate.pendingCount).toBe(0);
    expect(runtime.permissionGate.disposed).toBe(true);
    expect(signals.every((signal) => signal.aborted)).toBe(true);

    release('allow');
    const after = await runtime.permissionGate.handle(permReq({ name: 'course_ask' }));
    expect(after.outcome.outcome).toBe('cancelled');
  });

  it('native Modal confirm handler resolves user buttons and abort cancels/closes modal cleanly', async () => {
    const app = createMockApp();
    const confirm = createModalPermissionConfirm(app);
    const gate = createRuntimePolicyGate(makeRegistry(), confirm);

    const pending = gate.handle(permReq({ title: 'Run command?', kind: 'execute' }));
    await vi.waitFor(() => expect(document.querySelector('[data-permission-decision="reject"]')).not.toBeNull());
    (document.querySelector('[data-permission-decision="reject"]') as HTMLButtonElement).click();
    const rejected = await pending;
    expect(rejected).toEqual({ outcome: { outcome: 'selected', optionId: 'opt-reject' } });

    const gate2 = createRuntimePolicyGate(makeRegistry(), confirm);
    const p2 = gate2.handle(permReq({ title: 'Run command?', kind: 'execute' }));
    await vi.waitFor(() => expect(document.querySelector('[data-permission-decision="allow"]')).not.toBeNull());
    gate2.dispose();
    await expect(p2).resolves.toEqual({ outcome: { outcome: 'cancelled' } });
    expect(document.querySelector('[data-permission-decision="allow"]')).toBeNull();
  });

  it('ACPSession enriches permission requests by toolCallId from session/update programmatic name and passes trusted MCP server context', async () => {
    const handlers: Array<{ req: RequestPermissionRequest; ctx: { mcpServers?: unknown; trackedTool?: unknown } }> = [];
    const fakeAgent = {
      request: async () => ({}),
      notify: async () => undefined,
    };
    const options: ACPSessionOptions = {
      courseId: asCourseId('perm-corr-course') as CourseId,
      agentId: 'dsh',
      acpSessionId: 'acp-perm-corr-1' as never,
      agent: fakeAgent as never,
      connectionSignal: new AbortController().signal,
      capabilities: CAPS,
      mcpServers: [
        {
          type: 'http',
          name: 'obsidsh-teaching',
          url: 'http://127.0.0.1:49152/mcp',
          headers: [],
        },
      ],
      permissionHandler: async (req, ctx) => {
        handlers.push({ req, ctx });
        return { outcome: { outcome: 'selected', optionId: 'opt-allow-once' } } satisfies RequestPermissionResponse;
      },
      promptIdleTimeoutMs: 5_000,
      promptTimeoutMs: 0,
      cancelTimeoutMs: 500,
      requestTimeoutMs: 2_000,
      closeTransport: async () => undefined,
    };
    const session = new ACPSession(options);

    session.receiveUpdate({
      sessionId: session.acpSessionId as unknown as string,
      update: {
        sessionUpdate: 'tool_call',
        toolCallId: 'tc-prog-1',
        title: '完全无关的人类可读标题',
        name: 'course_ask',
        kind: 'other',
        status: 'pending',
      },
    } as never);

    const r1 = await session.receivePermissionRequest(permReq({ toolCallId: 'tc-prog-1' }));
    expect(r1.outcome.outcome).toBe('selected');
    expect(handlers[0]?.req.toolCall.name).toBe('course_ask');
    expect(handlers[0]?.ctx.trackedTool).toMatchObject({ toolCallId: 'tc-prog-1', name: 'course_ask' });
    expect(handlers[0]?.ctx.mcpServers).toEqual([expect.objectContaining({ name: 'obsidsh-teaching' })]);

    // Title-only update (no programmatic name) leaves name undefined for policy gate.
    session.receiveUpdate({
      sessionId: session.acpSessionId as unknown as string,
      update: {
        sessionUpdate: 'tool_call',
        toolCallId: 'tc-title-only',
        title: 'mcp__obsidsh-teaching__course_ask',
        rawInput: { questions: ['A'] },
        locations: [{ path: '/course/notes' }],
        kind: 'other',
        status: 'pending',
      },
    } as never);
    session.receiveUpdate({
      sessionId: session.acpSessionId,
      update: { sessionUpdate: 'tool_call_update', toolCallId: 'tc-title-only', status: 'in_progress' },
    });
    await session.receivePermissionRequest(permReq({ toolCallId: 'tc-title-only' }));
    expect(handlers[1]?.req.toolCall.name).toBeUndefined();
    expect(handlers[1]?.req.toolCall).toMatchObject({
      title: 'mcp__obsidsh-teaching__course_ask',
      rawInput: { questions: ['A'] },
      locations: [{ path: '/course/notes' }],
    });
  });

  it('GrindPlugin resolves mainJsPath from explicit option, main.ts bundleFilePath, or manifest.dir without hardcoding .obsidian', async () => {
    const app = createMockApp();
    const manifest = createPluginManifest({ dir: 'custom-cfg/plug/feiyu-grind' });

    const p1 = new GrindPlugin(app, manifest, { mainJsPath: '/explicit/injected/main.js' });
    await loadPlugin(p1);
    expect(p1.runtime?.mainJsPath).toBe('/explicit/injected/main.js');
    const r1 = p1.runtime!;
    unloadPlugin(p1);
    await r1.dispose();

    GrindPlugin.bundleFilePath = '/electron-global-init.js';
    try {
      const pDirWins = new GrindPlugin(app, manifest);
      await loadPlugin(pDirWins);
      expect(pDirWins.runtime?.mainJsPath).toBe('/mock-vault/custom-cfg/plug/feiyu-grind/main.js');
      const rDir = pDirWins.runtime!;
      unloadPlugin(pDirWins);
      await rDir.dispose();

      const noDirManifest = createPluginManifest();
      delete noDirManifest.dir;
      const p2 = new GrindPlugin(app, noDirManifest);
      await loadPlugin(p2);
      expect(p2.runtime?.mainJsPath).toBe('/electron-global-init.js');
      const r2 = p2.runtime!;
      unloadPlugin(p2);
      await r2.dispose();
    } finally {
      GrindPlugin.bundleFilePath = undefined;
    }

    GrindPlugin.bundleFilePath = undefined;
    const p3 = new GrindPlugin(app, manifest);
    await loadPlugin(p3);
    expect(p3.runtime?.mainJsPath).toBe('/mock-vault/custom-cfg/plug/feiyu-grind/main.js');
    expect(p3.runtime?.mainJsPath).not.toContain('/.obsidian/');
    const r3 = p3.runtime!;
    unloadPlugin(p3);
    await r3.dispose();
  });
});
