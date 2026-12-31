import { type ChildProcessWithoutNullStreams, execFileSync, spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { z } from 'zod';

import { asCourseId, asRunId } from '@/contracts/ids';
import { TeachingToolRegistry } from '@/core/tools/base/TeachingToolRegistry';
import { type LoopbackMCPRoute,LoopbackMCPServer } from '@/mcp/LoopbackMCPServer';
import { buildStdioBridgeLaunch, MCP_BRIDGE_FLAG } from '@/mcp/MCPStdioBridge';

import { StdoutLineReader, tryHttpPost, waitFor } from '../unit/mcp/testUtils';

const root = process.cwd();
let tempDir = '';
let mainJsPath = '';
let server: LoopbackMCPServer;
let registry: TeachingToolRegistry;
const writes: string[] = [];

function isPidAlive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

async function waitExit(child: ChildProcessWithoutNullStreams, timeoutMs = 6_000): Promise<{ code: number | null; signal: string | null }> {
  return new Promise((resolveExit, reject) => {
    const timer = setTimeout(() => reject(new Error('Bridge process did not exit in time')), timeoutMs);
    child.once('exit', (code, signal) => {
      clearTimeout(timer);
      resolveExit({ code, signal });
    });
  });
}

function spawnBridge(route: LoopbackMCPRoute, mode: 'direct' | 'hook' = 'direct') {
  const launch = buildStdioBridgeLaunch({
    mainJsPath: mainJsPath,
    url: route.url,
    token: route.routeId,
  });
  const cwd = join(tempDir, 'empty-cwd');
  const hook = `
const Module = require('node:module');
const originalLoad = Module._load;
Module._load = function (id, ...rest) {
  if (id === 'obsidian' || id === 'electron') throw new Error('FORBIDDEN_IMPORT:' + id);
  return originalLoad.call(this, id, ...rest);
};
require(process.env.BRIDGE_MAIN_FILE);
`;
  const env: Record<string, string> = mode === 'hook'
    ? { ...launch.env as Record<string, string>, BRIDGE_MAIN_FILE: mainJsPath }
    : launch.env as Record<string, string>;
  const args = mode === 'hook' ? ['-e', hook, mainJsPath, MCP_BRIDGE_FLAG] : [...launch.args];
  const child = spawn(launch.command, args, { cwd, env, stdio: ['pipe', 'pipe', 'pipe'], shell: false });
  const stdout = new StdoutLineReader(child.stdout);
  let stderr = '';
  child.stderr.setEncoding('utf8');
  child.stderr.on('data', (chunk: string) => {
    stderr += chunk;
  });
  return { child, stdout, stderrText: () => stderr, launch };
}

async function mcpRoundtrip(route: LoopbackMCPRoute, mode: 'direct' | 'hook') {
  const proc = spawnBridge(route, mode);
  proc.child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18' } })}\n`);
  const init = await proc.stdout.next();
  expect(init.id).toBe(1);
  expect(init.result).toMatchObject({ capabilities: { tools: { listChanged: false } } });

  proc.child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' })}\n`);
  proc.child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/list' })}\n`);
  const list = await proc.stdout.next();
  const tools = (list.result as { tools: Array<{ name: string }> }).tools;
  expect(tools.map((tool) => tool.name)).toEqual(expect.arrayContaining(['course_ask', 'book_read']));

  proc.child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'course_ask', arguments: { topic: 'RC 电路' } } })}\n`);
  const call = await proc.stdout.next();
  expect(call.id).toBe(3);
  expect(JSON.stringify(call.result)).toContain(route.courseId);

  proc.child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id: 4, method: 'tools/call', params: { name: 'book_read', arguments: { from: 1 } } })}\n`);
  const book = await proc.stdout.next();
  const bookContent = (book.result as { content: Array<{ type: string }> }).content;
  expect(bookContent.map((c) => c.type)).toEqual(['text', 'image']);

  const writesBeforeSpoof = writes.length;
  proc.child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id: 5, method: 'tools/call', params: { name: 'course_ask', arguments: { topic: '窃取', courseId: 'other-course' } } })}\n`);
  const spoof = await proc.stdout.next();
  expect(JSON.stringify(spoof.result)).toContain('permission_denied');
  expect(writes).toHaveLength(writesBeforeSpoof);

  const psArgs = execFileSync('ps', ['-o', 'args=', '-p', String(proc.child.pid)], { encoding: 'utf8' });
  expect(psArgs).not.toContain(route.routeId);
  expect(proc.stdout.received()).not.toContain(route.routeId);
  expect(proc.stderrText()).not.toContain(route.routeId);

  return proc;
}

beforeAll(async () => {
  tempDir = mkdtempSync(join(tmpdir(), 'grind-mcp-bridge-'));
  mainJsPath = join(tempDir, 'main.js');
  mkdirSync(join(tempDir, 'empty-cwd'), { recursive: true });
  const buildScript = `
import { build } from 'esbuild';
import { builtinModules } from 'node:module';
await build({
  entryPoints: [${JSON.stringify(resolve(root, 'src/main.ts'))}],
  bundle: true,
  format: 'cjs',
  platform: 'node',
  target: 'es2022',
  charset: 'utf8',
  loader: { '.webp': 'dataurl' },
  alias: { 'virtual:grind-pdf-reader': ${JSON.stringify(resolve(root, 'tests/stubs/virtualPdfReader.ts'))} },
  external: ['obsidian', 'electron', ...builtinModules, 'node:*'],
  outfile: ${JSON.stringify(mainJsPath)},
  sourcemap: false,
  treeShaking: true,
  minify: false,
  logLevel: 'silent',
});
`;
  execFileSync(process.execPath, ['--input-type=module', '-e', buildScript], { cwd: root, stdio: 'pipe' });

  registry = new TeachingToolRegistry();
  registry.register({
    name: 'course_ask',
    description: 'ask',
    inputSchema: z.object({ topic: z.string().min(1).max(50) }).strict(),
    async execute(input, ctx) {
      writes.push(input.topic);
      return { ok: true, courseId: ctx.courseId, runId: ctx.runId, topic: input.topic, next: 'wait' };
    },
  });
  registry.register({
    name: 'book_read',
    description: 'read',
    inputSchema: z.object({ from: z.number().int().min(1) }),
    async execute() {
      return { text: '正文第 1 页', image: { data: 'QUJDRA==', mimeType: 'image/png' } };
    },
  });

  server = new LoopbackMCPServer();
});

afterAll(async () => {
  await server?.close();
  if (tempDir) rmSync(tempDir, { recursive: true, force: true });
});

describe('main.js --obsidsh-mcp-bridge real subprocess contract (F-P-01 / F-P-12)', () => {
  it('runs `node <main.js> --obsidsh-mcp-bridge` with minimal env, token only in env, and exits cleanly on stdin EOF', async () => {
    const route = await server.registerCourseRoute({ courseId: asCourseId('course-bound'), runId: asRunId('run-integration'), registry });
    const proc = await mcpRoundtrip(route, 'direct');
    const pid = proc.child.pid ?? 0;
    expect(pid).toBeGreaterThan(0);

    proc.child.stdin.end();
    const exit = await waitExit(proc.child);
    expect(exit.code).toBe(0);
    expect(exit.signal).toBeNull();
    await waitFor(() => !isPidAlive(pid));
    route.dispose();
  });

  it('never loads obsidian or electron in the bridge branch even with a module loader hook', async () => {
    const route = await server.registerCourseRoute({ courseId: asCourseId('course-hook'), registry });
    const proc = await mcpRoundtrip(route, 'hook');
    proc.child.stdin.end();
    const exit = await waitExit(proc.child);
    expect(exit.code).toBe(0);
    expect(proc.stderrText()).not.toContain('FORBIDDEN_IMPORT');
    route.dispose();
  });

  it('leaves no zombie when bridge is SIGKILLed and allows route revocation and clean rebuild', async () => {
    const route = await server.registerCourseRoute({ courseId: asCourseId('course-crash'), registry });
    const first = spawnBridge(route);
    first.child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'ping' })}\n`);
    expect((await first.stdout.next()).id).toBe(1);
    const pid = first.child.pid ?? 0;
    first.child.kill('SIGKILL');
    const killed = await waitExit(first.child);
    expect(killed.signal).toBe('SIGKILL');
    await waitFor(() => !isPidAlive(pid));
    route.revoke();

    const replacement = await server.registerCourseRoute({ courseId: asCourseId('course-crash'), registry });
    const second = await mcpRoundtrip(replacement, 'direct');
    second.child.stdin.end();
    expect((await waitExit(second.child)).code).toBe(0);
    expect(second.stderrText()).not.toContain(replacement.routeId);
    replacement.dispose();
  });

  it('rejects bridge startup when loopback route was already revoked and does not crash loopback server', async () => {
    const route = await server.registerCourseRoute({ courseId: asCourseId('course-revoked'), registry });
    route.revoke();
    const proc = spawnBridge(route);
    proc.child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize' })}\n`);
    const err = await proc.stdout.next();
    expect(JSON.stringify(err)).not.toContain(route.routeId);
    proc.child.stdin.end();
    expect((await waitExit(proc.child)).code).toBe(0);

    const fresh = await server.registerCourseRoute({ courseId: asCourseId('course-fresh'), registry });
    const check = await tryHttpPost({
      url: fresh.url,
      body: JSON.stringify({ jsonrpc: '2.0', id: 99, method: 'ping' }),
      headers: { 'Content-Type': 'application/json', ...fresh.headers },
    });
    expect(check.ok).toBe(true);
    fresh.dispose();
  });
});
