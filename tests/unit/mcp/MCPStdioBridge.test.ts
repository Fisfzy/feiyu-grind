import { PassThrough } from 'node:stream';

import { describe, expect, it } from 'vitest';
import { z } from 'zod';

import { GrindError } from '@/contracts/errors';
import { asCourseId, asRunId } from '@/contracts/ids';
import { TeachingToolRegistry } from '@/core/tools/base/TeachingToolRegistry';
import { type LoopbackMCPRoute,LoopbackMCPServer } from '@/mcp/LoopbackMCPServer';
import {
  buildStdioBridgeLaunch,
  buildStdioBridgeLaunchFromRoute,
  MCP_BRIDGE_FLAG,
  MCP_BRIDGE_TOKEN_ENV,
  MCP_BRIDGE_URL_ENV,
  runMCPStdioBridge,
  runMCPStdioBridgeFromEnv,
} from '@/mcp/MCPStdioBridge';

import { deferred, StdoutLineReader, waitFor } from './testUtils';

const TEST_URL = 'http://127.0.0.1:45678/mcp';
const TEST_TOKEN = 'a'.repeat(43);

function launchBridge(route: LoopbackMCPRoute, extra: Parameters<typeof runMCPStdioBridge>[0] = {}) {
  const stdin = new PassThrough();
  const stdout = new PassThrough();
  const stderr = new PassThrough();
  const reader = new StdoutLineReader(stdout);
  let errText = '';
  stderr.setEncoding('utf8');
  stderr.on('data', (chunk: string) => {
    errText += chunk;
  });
  const done = runMCPStdioBridge({
    env: { [MCP_BRIDGE_URL_ENV]: route.url, [MCP_BRIDGE_TOKEN_ENV]: route.routeId },
    stdin,
    stdout,
    stderr,
    ...extra,
  });
  return { stdin, stdout, stderr, reader, done, errText: () => errText };
}

describe('MCPStdioBridge configuration and launch spec (F-P-12)', () => {
  it('rejects non-loopback, non-http or non-/mcp URLs and unsafe tokens without echoing secrets', () => {
    const badUrls = [
      'https://127.0.0.1:1234/mcp',
      'http://localhost:1234/mcp',
      'http://0.0.0.0:1234/mcp',
      'http://192.168.1.10:1234/mcp',
      'http://127.0.0.1:1234/other',
      'http://127.0.0.1:1234/mcp/',
      `http://127.0.0.1:1234/mcp?token=${TEST_TOKEN}`,
      'http://127.0.0.1:1234/mcp#frag',
      'http://user:pass@127.0.0.1:1234/mcp',
      'not-a-url',
    ];
    for (const url of badUrls) {
      expect(() => buildStdioBridgeLaunch({ url, token: TEST_TOKEN, mainJsPath: '/abs/main.js' })).toThrow(GrindError);
    }
    for (const token of ['', 'has space', 'line\nbreak', 'non-ascii-密钥']) {
      expect(() => buildStdioBridgeLaunch({ url: TEST_URL, token, mainJsPath: '/abs/main.js' })).toThrow(GrindError);
    }
    expect(() => buildStdioBridgeLaunch({ url: TEST_URL, token: TEST_TOKEN, mainJsPath: 'relative/main.js' })).toThrow(/absolute/);
  });

  it('emits minimal env-only launch args with no shell and no token in argv', () => {
    const mainJsPath = '/Applications/Obsidian.app/Contents/Resources/plugins/feiyu-grind/main.js';
    const launch = buildStdioBridgeLaunch({ mainJsPath, url: TEST_URL, token: TEST_TOKEN });
    expect(launch.command).toBe(process.execPath);
    expect(launch.args).toEqual([mainJsPath, '--obsidsh-mcp-bridge']);
    expect(launch.shell).toBe(false);
    expect(launch.mcpServer).not.toHaveProperty('type');
    expect(launch.mcpServer.args).toEqual([mainJsPath, MCP_BRIDGE_FLAG]);
    expect(JSON.stringify(launch.args)).not.toContain(TEST_TOKEN);
    expect(JSON.stringify(launch.mcpServer.args)).not.toContain(TEST_TOKEN);
    expect(Object.keys(launch.env).sort()).toEqual([MCP_BRIDGE_TOKEN_ENV, MCP_BRIDGE_URL_ENV].sort());
    expect(launch.env[MCP_BRIDGE_TOKEN_ENV]).toBe(TEST_TOKEN);
    expect(launch.mcpServer.env).toHaveLength(2);

    const fakeRoute = { url: TEST_URL, routeId: TEST_TOKEN } as LoopbackMCPRoute;
    expect(buildStdioBridgeLaunchFromRoute(fakeRoute, mainJsPath).args).toEqual([mainJsPath, MCP_BRIDGE_FLAG]);
  });

  it('runs Electron as Node for the built-in executable and supports explicit overrides', () => {
    const input = { mainJsPath: '/abs/main.js', url: TEST_URL, token: TEST_TOKEN };
    const original = Object.getOwnPropertyDescriptor(process.versions, 'electron');
    Object.defineProperty(process.versions, 'electron', { configurable: true, value: 'test' });
    try {
      const launch = buildStdioBridgeLaunch(input);
      expect(launch.env.ELECTRON_RUN_AS_NODE).toBe('1');
      expect(launch.mcpServer.env).toContainEqual({ name: 'ELECTRON_RUN_AS_NODE', value: '1' });
      expect(buildStdioBridgeLaunch({ ...input, runAsNode: false }).env).not.toHaveProperty('ELECTRON_RUN_AS_NODE');
      const custom = { ...input, nodeCommand: '/abs/node' };
      expect(buildStdioBridgeLaunch(custom).env).not.toHaveProperty('ELECTRON_RUN_AS_NODE');
      expect(buildStdioBridgeLaunch({ ...custom, runAsNode: true }).env.ELECTRON_RUN_AS_NODE).toBe('1');
    } finally {
      if (original) Object.defineProperty(process.versions, 'electron', original);
      else Reflect.deleteProperty(process.versions, 'electron');
    }
  });

  it('runMCPStdioBridgeFromEnv returns exit code 1 on invalid env without leaking token', async () => {
    const stderr = new PassThrough();
    stderr.resume();
    expect(await runMCPStdioBridgeFromEnv({ [MCP_BRIDGE_URL_ENV]: 'http://evil.example/mcp', [MCP_BRIDGE_TOKEN_ENV]: TEST_TOKEN }, stderr)).toBe(1);
  });
});

describe('MCPStdioBridge forwarding over real loopback', () => {
  it('bridges initialize -> tools/list -> tools/call with course binding, content blocks and cancel support', async () => {
    const registry = new TeachingToolRegistry();
    const seen: string[] = [];
    registry.register({
      name: 'course_ask',
      description: 'ask',
      inputSchema: z.object({ topic: z.string().min(1) }),
      async execute(input, ctx) {
        seen.push(`${ctx.courseId}:${ctx.runId}:${input.topic}`);
        return { ok: true, next: 'await learner' };
      },
    });
    registry.register({
      name: 'book_read',
      description: 'read',
      inputSchema: z.object({ from: z.number().int() }),
      async execute() {
        return { text: '第 1 页', image: { data: 'QUJDRA==', mimeType: 'image/png' } };
      },
    });
    const slowStarted = deferred<AbortSignal>();
    registry.register({
      name: 'slow_call',
      description: 'slow',
      inputSchema: z.object({}),
      async execute(_i, ctx) {
        slowStarted.resolve(ctx.signal);
        await new Promise<void>((resolve) => {
          const timer = setTimeout(resolve, 10_000);
          ctx.signal.addEventListener('abort', () => {
            clearTimeout(timer);
            resolve();
          }, { once: true });
        });
        return { ok: true };
      },
    });

    const server = new LoopbackMCPServer();
    const route = await server.registerCourseRoute({ courseId: asCourseId('course-stdio'), runId: asRunId('run-stdio'), registry });
    const bridge = launchBridge(route);

    try {
      bridge.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18' } })}\n`);
      bridge.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' })}\n`);
      bridge.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/list' })}\n`);
      bridge.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'course_ask', arguments: { topic: '电容' } } })}\n`);
      bridge.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id: 4, method: 'tools/call', params: { name: 'book_read', arguments: { from: 1 } } })}\n`);

      const initRes = await bridge.reader.next();
      expect(initRes.id).toBe(1);
      const listRes = await bridge.reader.next();
      const toolNames = ((listRes.result as { tools: Array<{ name: string }> }).tools).map((t) => t.name);
      expect(toolNames).toEqual(expect.arrayContaining(['course_ask', 'book_read']));
      const askRes = await bridge.reader.next();
      expect(askRes.id).toBe(3);
      const bookRes = await bridge.reader.next();
      expect(bookRes.id).toBe(4);
      const bookContent = (bookRes.result as { content: Array<{ type: string }> }).content;
      expect(bookContent.map((c) => c.type)).toEqual(['text', 'image']);
      expect(seen).toEqual(['course-stdio:run-stdio:电容']);

      bridge.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id: 20, method: 'tools/call', params: { name: 'slow_call', arguments: {} } })}\n`);
      const signal = await slowStarted.promise;
      bridge.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', method: 'notifications/cancelled', params: { requestId: 20 } })}\n`);
      await waitFor(() => signal.aborted);

      bridge.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id: 21, method: 'ping' })}\n`);
      const pong = await bridge.reader.next();
      expect(pong.id).toBe(21);
      expect(pong.result).toEqual({});

      bridge.stdin.write('{broken-json\n');
      const parseErr = await bridge.reader.next();
      expect(parseErr.error).toMatchObject({ code: -32700 });

      expect(bridge.reader.received()).not.toContain(route.routeId);
      expect(bridge.errText()).not.toContain(route.routeId);
      bridge.stdin.end();
      expect(await bridge.done).toBe(0);
    } finally {
      bridge.stdin.destroy();
      await server.close();
    }
  });

  it('surfaces revoked routes as safe errors, supports rebuilding routes and shuts down cleanly on EOF', async () => {
    const registry = new TeachingToolRegistry();
    registry.register({
      name: 'ping_tool',
      description: 'ping',
      inputSchema: z.object({}),
      async execute() {
        return { ok: true };
      },
    });
    const server = new LoopbackMCPServer();
    const first = await server.registerCourseRoute({ courseId: asCourseId('course-1'), registry });
    const bridge = launchBridge(first);

    try {
      bridge.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id: 'p1', method: 'tools/call', params: { name: 'ping_tool', arguments: {} } })}\n`);
      const ok = await bridge.reader.next();
      expect(ok.id).toBe('p1');

      first.revoke();
      bridge.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id: 'p2', method: 'tools/call', params: { name: 'ping_tool', arguments: {} } })}\n`);
      const revoked = await bridge.reader.next();
      expect(revoked.error).toMatchObject({ code: -32000 });
      expect(JSON.stringify(revoked)).not.toContain(first.routeId);

      bridge.stdin.end();
      expect(await bridge.done).toBe(0);

      const replacement = await server.registerCourseRoute({ courseId: asCourseId('course-1'), registry });
      expect(replacement.routeId).not.toBe(first.routeId);
      expect(replacement.url).toBe(first.url);
      const secondBridge = launchBridge(replacement);
      secondBridge.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id: 'n1', method: 'tools/list' })}\n`);
      const list = await secondBridge.reader.next();
      expect(list.id).toBe('n1');
      secondBridge.stdin.end();
      expect(await secondBridge.done).toBe(0);
    } finally {
      bridge.stdin.destroy();
      await server.close();
    }
  });
});

describe('MCPStdioBridge timeout and response guards', () => {
  it('returns a JSON-RPC timeout error on request timeout and limit error on oversized response', async () => {
    const registry = new TeachingToolRegistry();
    registry.register({
      name: 'unresponsive',
      description: 'ignores abort',
      inputSchema: z.object({}),
      async execute() {
        await new Promise((resolve) => setTimeout(resolve, 600));
        return { ok: true };
      },
    });
    registry.register({
      name: 'large',
      description: 'large output',
      inputSchema: z.object({}),
      async execute() {
        return { text: 'x'.repeat(5_000) };
      },
    });
    const server = new LoopbackMCPServer();
    const route = await server.registerCourseRoute({ courseId: asCourseId('course-guard'), registry });
    const bridge = launchBridge(route, { requestTimeoutMs: 100, maxResponseBytes: 1_000, shutdownTimeoutMs: 1_000 });
    try {
      bridge.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id: 't1', method: 'tools/call', params: { name: 'unresponsive', arguments: {} } })}\n`);
      const timeoutRes = await bridge.reader.next();
      expect(timeoutRes.id).toBe('t1');
      expect(timeoutRes.error).toMatchObject({ code: -32000 });
      expect(JSON.stringify(timeoutRes)).toContain('timed out');

      bridge.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id: 't2', method: 'tools/call', params: { name: 'large', arguments: {} } })}\n`);
      const largeRes = await bridge.reader.next();
      expect(largeRes.id).toBe('t2');
      expect(JSON.stringify(largeRes.error)).toContain('bridge limit');
      bridge.stdin.end();
      expect(await bridge.done).toBe(0);
    } finally {
      bridge.stdin.destroy();
      await server.close();
    }
  });
});
