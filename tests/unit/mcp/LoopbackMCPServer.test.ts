import { request as httpRequest } from 'node:http';

import { describe, expect, it } from 'vitest';
import { z } from 'zod';

import { asCourseId, asRunId } from '@/contracts/ids';
import { TeachingPermissionGate } from '@/core/tools/base/permissions';
import { TeachingToolRegistry } from '@/core/tools/base/TeachingToolRegistry';
import {
  type LoopbackMCPRoute,
  LoopbackMCPServer,
  MCP_ROUTE_HEADER,
  toACPHttpMcpServer,
} from '@/mcp/LoopbackMCPServer';

import { deferred, httpPost, tryHttpPost, waitFor } from './testUtils';

function rpc(id: string | number, method: string, params?: Record<string, unknown>): string {
  return JSON.stringify({ jsonrpc: '2.0', id, method, ...(params !== undefined ? { params } : {}) });
}

function post(route: LoopbackMCPRoute, body: string, extraHeaders: Record<string, string> = {}) {
  return httpPost({
    url: route.url,
    body,
    headers: { 'Content-Type': 'application/json', ...route.headers, ...extraHeaders },
  });
}

function makeRegistry() {
  const registry = new TeachingToolRegistry();
  const calls: Array<{ courseId: string; runId: string; value: string }> = [];
  registry.register({
    name: 'echo_course',
    description: 'bound echo',
    inputSchema: z.object({ value: z.string().min(1) }).strict(),
    async execute(input, ctx) {
      calls.push({ courseId: ctx.courseId, runId: ctx.runId, value: input.value });
      return { ok: true, courseId: ctx.courseId, value: input.value, next: 'continue' };
    },
  });
  return { registry, calls };
}

describe('LoopbackMCPServer', () => {
  it('binds 127.0.0.1 lazily on a random port with 32-byte distinct route secrets and clean URLs', async () => {
    const server = new LoopbackMCPServer();
    expect(server.port).toBeUndefined();
    const { registry } = makeRegistry();
    const a = await server.registerCourseRoute({ courseId: asCourseId('course-a'), registry, runId: asRunId('run-a') });
    const b = await server.registerCourseRoute({ courseId: asCourseId('course-b'), registry });

    expect(server.port).toBeGreaterThan(0);
    expect(a.url).toBe(`http://127.0.0.1:${String(server.port)}/mcp`);
    expect(a.url).not.toContain(a.routeId);
    expect(Buffer.from(a.routeId, 'base64url').byteLength).toBe(32);
    expect(Buffer.from(b.routeId, 'base64url').byteLength).toBe(32);
    expect(a.routeId).not.toBe(b.routeId);
    expect(a.headers[MCP_ROUTE_HEADER]).toBe(a.routeId);

    const acp = toACPHttpMcpServer(a);
    expect((acp as { type?: string }).type).toBe('http');
    expect(acp).toMatchObject({ url: a.url });
    const acpSerialized = JSON.stringify(acp);
    expect(acpSerialized).toContain(a.routeId);
    expect(JSON.stringify({ url: a.url, routeId: 'redacted' })).not.toContain(a.routeId);
    await server.close();
  });

  it('serves MCP per bound course and runId while enforcing Origin, Host, method, path, credential and Content-Type', async () => {
    const server = new LoopbackMCPServer();
    const { registry, calls } = makeRegistry();
    const a = await server.registerCourseRoute({ courseId: asCourseId('course-a'), registry, runId: asRunId('run-1') });
    const b = await server.registerCourseRoute({ courseId: asCourseId('course-b'), registry, runId: asRunId('run-b') });

    try {
      const init = await post(a, rpc(1, 'initialize', { protocolVersion: '2025-06-18' }));
      expect(init.status).toBe(200);

      const originEvil = await post(a, rpc(2, 'tools/call', { name: 'echo_course', arguments: { value: 'x' } }), { Origin: 'https://evil.example' });
      const originNull = await post(a, rpc(3, 'tools/call', { name: 'echo_course', arguments: { value: 'x' } }), { Origin: 'null' });
      const originEmpty = await post(a, rpc(4, 'tools/call', { name: 'echo_course', arguments: { value: 'x' } }), { Origin: '' });
      expect(originEvil.status).toBe(403);
      expect(originNull.status).toBe(403);
      expect(originEmpty.status).toBe(403);

      const badHost = await post(a, rpc(5, 'tools/list'), { Host: 'evil.example' });
      const wrongPortHost = await post(a, rpc(6, 'tools/list'), { Host: '127.0.0.1:1' });
      expect(badHost.status).toBe(403);
      expect(wrongPortHost.status).toBe(403);

      const get = await httpPost({ url: a.url, method: 'GET', headers: { ...a.headers, 'Content-Type': 'application/json' } });
      expect(get.status).toBe(405);
      expect(get.headers.allow).toBe('POST');

      const missingAuth = await httpPost({ url: a.url, body: '{}', headers: { 'Content-Type': 'application/json' } });
      const wrongAuth = await post(a, '{}', { [MCP_ROUTE_HEADER]: 'wrong-token' });
      const wrongPath = await httpPost({ url: a.url.replace('/mcp', '/other'), body: '{}', headers: { 'Content-Type': 'application/json', ...a.headers } });
      expect(missingAuth.status).toBe(401);
      expect(wrongAuth.status).toBe(401);
      expect(wrongPath.status).toBe(404);

      const textPlain = await post(a, '{}', { 'Content-Type': 'text/plain' });
      expect(textPlain.status).toBe(415);

      const badJson = await post(a, '{not-json');
      expect(badJson.status).toBe(400);
      expect(badJson.json).toMatchObject({ error: { code: -32700 } });
      expect(calls).toHaveLength(0);

      const notif = await post(a, JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }));
      expect(notif.status).toBe(202);
      expect(notif.text).toBe('');

      const callA = await post(a, rpc('call-a', 'tools/call', { name: 'echo_course', arguments: { value: 'A' } }));
      const callB = await post(b, rpc('call-b', 'tools/call', { name: 'echo_course', arguments: { value: 'B' } }));
      expect(callA.status).toBe(200);
      expect(callB.status).toBe(200);
      expect(JSON.stringify(callA.json)).toContain('"courseId":"course-a"');
      expect(JSON.stringify(callB.json)).toContain('"courseId":"course-b"');
      a.setRunId(asRunId('run-2'));
      await post(a, rpc('call-a2', 'tools/call', { name: 'echo_course', arguments: { value: 'A2' } }));
      expect(calls.map((c) => c.runId)).toEqual(['run-1', 'run-b', 'run-2']);
    } finally {
      await server.close();
    }
  });

  it('rejects oversized Content-Length and chunked bodies with 413 without partial parse or execution', async () => {
    const server = new LoopbackMCPServer({ maxBodyBytes: 256 });
    const { registry, calls } = makeRegistry();
    const route = await server.registerCourseRoute({ courseId: asCourseId('course-a'), registry });

    try {
      const byLength = await post(route, '{}', { 'Content-Length': '10000' });
      expect(byLength.status).toBe(413);

      const bigChunk = Buffer.alloc(300, 'a');
      const streamed = await new Promise<number>((resolve, reject) => {
        const u = new URL(route.url);
        const req = httpRequest({
          hostname: u.hostname,
          port: u.port,
          path: u.pathname,
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...route.headers },
          agent: false,
        }, (res) => {
          res.resume();
          res.on('end', () => resolve(res.statusCode ?? 0));
        });
        req.on('error', reject);
        req.write(Buffer.from(rpc(2, 'tools/call', { name: 'echo_course', arguments: { value: 'start' } })).subarray(0, 60));
        req.write(bigChunk);
        req.end();
      });
      expect(streamed).toBe(413);
      expect(calls).toHaveLength(0);
    } finally {
      await server.close();
    }
  });

  it('enforces request body receive timeout without executing the tool', async () => {
    const server = new LoopbackMCPServer({ requestTimeoutMs: 150 });
    const { registry, calls } = makeRegistry();
    const route = await server.registerCourseRoute({ courseId: asCourseId('course-a'), registry });
    try {
      const status = await new Promise<number>((resolve, reject) => {
        const u = new URL(route.url);
        const req = httpRequest({
          hostname: u.hostname,
          port: u.port,
          path: u.pathname,
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Content-Length': '500', ...route.headers },
          agent: false,
        }, (res) => {
          res.resume();
          res.on('end', () => resolve(res.statusCode ?? 0));
        });
        req.on('error', reject);
        req.write('{"jsonrpc":');
      });
      expect(status).toBe(408);
      expect(calls).toHaveLength(0);
    } finally {
      await server.close();
    }
  });

  it('revoking a route aborts in-flight tool signals immediately and invalidates credentials without affecting other courses', async () => {
    const server = new LoopbackMCPServer();
    const { registry } = makeRegistry();
    const capturedSignals: AbortSignal[] = [];
    const started = deferred<void>();
    registry.register({
      name: 'slow_write',
      description: 'slow',
      inputSchema: z.object({}),
      async execute(_input, ctx) {
        capturedSignals.push(ctx.signal);
        started.resolve();
        await new Promise<void>((resolve) => {
          const timer = setTimeout(resolve, 5_000);
          ctx.signal.addEventListener('abort', () => {
            clearTimeout(timer);
            resolve();
          }, { once: true });
        });
        return { ok: true, next: 'should not be sent' };
      },
    });
    const a = await server.registerCourseRoute({ courseId: asCourseId('course-a'), registry });
    const b = await server.registerCourseRoute({ courseId: asCourseId('course-b'), registry });

    try {
      const inflight = post(a, rpc(77, 'tools/call', { name: 'slow_write', arguments: {} }));
      await started.promise;
      expect(server.inFlightCount).toBe(1);

      a.dispose();
      a.dispose();
      expect(capturedSignals[0]?.aborted).toBe(true);
      const inflightResponse = await inflight;
      expect(inflightResponse.status).toBe(410);
      expect(server.inFlightCount).toBe(0);

      const after = await post(a, rpc(78, 'ping'));
      expect(after.status).toBe(401);
      expect(server.revokeRoute(a.routeId)).toBe(false);

      const other = await post(b, rpc(79, 'ping'));
      expect(other.status).toBe(200);
      expect(server.activeRouteCount).toBe(1);
    } finally {
      await server.close();
    }
  });

  it('aborts in-flight calls on client disconnect and never leaks tokens in error responses', async () => {
    const server = new LoopbackMCPServer();
    const { registry } = makeRegistry();
    const started = deferred<AbortSignal>();
    registry.register({
      name: 'wait_abort',
      description: 'waits',
      inputSchema: z.object({}),
      async execute(_input, ctx) {
        started.resolve(ctx.signal);
        await new Promise<void>((resolve) => ctx.signal.addEventListener('abort', () => resolve(), { once: true }));
        return { ok: true };
      },
    });
    const route = await server.registerCourseRoute({ courseId: asCourseId('course-a'), registry });

    const { request } = await import('node:http');
    const u = new URL(route.url);
    const req = request({ hostname: u.hostname, port: u.port, path: u.pathname, method: 'POST', headers: { 'Content-Type': 'application/json', ...route.headers }, agent: false });
    req.on('error', () => undefined);
    req.end(rpc(1, 'tools/call', { name: 'wait_abort' }));
    const signal = await started.promise;
    req.destroy();
    await waitFor(() => signal.aborted && server.inFlightCount === 0);

    route.dispatcher.handle = async () => {
      throw new Error(`internal failure token=${route.routeId}`);
    };
    const failed = await post(route, rpc(2, 'ping'));
    expect(failed.status).toBe(500);
    expect(failed.text).not.toContain(route.routeId);
    await server.close();
  });

  it('close revokes all routes, closes the loopback socket and supports full plugin-unload cleanup without leaks', async () => {
    const server = new LoopbackMCPServer();
    const { registry } = makeRegistry();
    const gate = new TeachingPermissionGate(async () => new Promise<'allow'>(() => undefined));
    const pendingPermission = gate.handle({
      sessionId: 's1',
      toolCall: { toolCallId: 't1', title: 'shell', kind: 'execute' },
      options: [{ optionId: 'a', name: 'Allow', kind: 'allow_once' }],
    });
    await new Promise((resolve) => setTimeout(resolve, 10));

    const route = await server.registerCourseRoute({ courseId: asCourseId('course-a'), registry });
    const savedPort = route.url;
    await server.close();
    await server.close();
    gate.dispose();
    registry.clear();

    expect(server.isClosed).toBe(true);
    expect(server.activeRouteCount).toBe(0);
    expect(server.inFlightCount).toBe(0);
    expect(gate.pendingCount).toBe(0);
    expect(gate.disposed).toBe(true);
    expect(registry.size).toBe(0);
    expect(await pendingPermission).toEqual({ outcome: { outcome: 'cancelled' } });

    const reconnect = await tryHttpPost({ url: savedPort, body: '{}', headers: { 'Content-Type': 'application/json', ...route.headers } });
    expect(reconnect.ok).toBe(false);
    await expect(server.registerCourseRoute({ courseId: asCourseId('course-b'), registry })).rejects.toThrow();
  });
});
