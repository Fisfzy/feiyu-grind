import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

import { afterEach, describe, expect, it, vi } from 'vitest';

import { ACPSessionManager } from '@/acp/core';
import { GrindEventBus } from '@/app/GrindEvents';
import { asCourseId } from '@/contracts/ids';
import { createLogger, MemoryLogSink } from '@/contracts/logger';

const scriptPath = resolve('tests/fakes/fakeAcpSubprocess.mjs');
const cleanups: Array<() => Promise<void> | void> = [];

afterEach(async () => {
  for (const cleanup of cleanups.splice(0).reverse()) await cleanup();
});

function makeTempDir(label: string): string {
  const dir = mkdtempSync(join(tmpdir(), `grind-acp-${label}-`));
  cleanups.push(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

function makeManager(options: ConstructorParameters<typeof ACPSessionManager>[0]): ACPSessionManager {
  const manager = new ACPSessionManager(options);
  cleanups.push(() => manager.closeAll());
  return manager;
}

function launchFor(cwd: string, env: Record<string, string> = {}) {
  return { command: process.execPath, args: ['--no-warnings', scriptPath], cwd, env };
}

function processStat(pid: number): string | null {
  try {
    return execFileSync('ps', ['-o', 'stat=', '-p', String(pid)], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim() || null;
  } catch {
    return null;
  }
}

function isProcessRunning(pid: number): boolean {
  const stat = processStat(pid);
  return stat !== null && !stat.startsWith('Z');
}

describe('ACP v1 runtime over real child-process stdio', () => {
  it('runs JSON-RPC on stdio while ignoring noise lines, handling U+2028 and redacting stderr secrets', async () => {
    const cwd = makeTempDir('stdio');
    const sink = new MemoryLogSink(500);
    const permissionCalls: string[] = [];
    const manager = makeManager({
      launch: launchFor(cwd),
      logger: createLogger(sink.push, 'integration'),
      permissionHandler: async (request) => {
        permissionCalls.push(request.toolCall.title ?? '');
        return { outcome: { outcome: 'selected', optionId: request.options[0]?.optionId ?? '' } };
      },
    });

    const session = await manager.openSession({
      courseId: asCourseId('real-stdio'),
      agentId: 'fake-sub',
      cwd,
      mcpServers: [],
    });
    const texts: string[] = [];
    session.onUpdate((event) => {
      if (event.kind === 'message_chunk') texts.push(event.text);
    });

    const normal = await session.prompt('你好 A\u2028B');
    expect(normal.stopReason).toBe('end_turn');
    await vi.waitFor(() => expect(texts.some((t) => t.includes('A\u2028B'))).toBe(true));

    await session.prompt('NOISE_STDOUT SECRET_STDERR trigger');
    await vi.waitFor(() => expect(sink.records().some((r) => r.level === 'warn' && r.message.includes('non-JSON'))).toBe(true));
    await vi.waitFor(() => expect(sink.records().some((r) => r.message === 'ACP stderr')).toBe(true));

    await session.prompt('FS_PROBE');
    await vi.waitFor(() => expect(texts.some((t) => t.includes('fs-error-code:-32601'))).toBe(true));

    const permResult = await session.prompt('PERMISSION');
    expect(permResult.stopReason).toBe('end_turn');
    await vi.waitFor(() => expect(texts.some((t) => t.includes('permission:selected:allow-1'))).toBe(true));
    expect(permissionCalls).toEqual(['bash']);

    const allLogs = JSON.stringify(sink.records());
    for (const secret of ['supersecrettoken12345', 'sk-abcdef123456789', 'sk-1234567890abcdefNOISE']) {
      expect(allLogs).not.toContain(secret);
    }
    expect(allLogs).toContain('[REDACTED]');
    expect(session.state).toBe('idle');

    const pid = manager.getProcessPid(session.courseId);
    expect(typeof pid).toBe('number');
    await manager.closeAll();
    expect(session.state).toBe('closed');
    await vi.waitFor(() => expect(isProcessRunning(pid as number)).toBe(false));
  });

  it('detects external SIGKILL, keeps binding for reconnect, falls back to fresh summary and reaps PIDs', async () => {
    const cwdA = makeTempDir('course-a');
    const cwdB = makeTempDir('course-b');
    const statuses: string[] = [];
    const bus = new GrindEventBus();
    bus.subscribe('agent:status-changed', (payload) => statuses.push(payload.status));

    const manager = makeManager({
      launch: { command: process.execPath, args: ['--no-warnings', scriptPath] },
      events: bus,
      timeouts: { requestTimeoutMs: 4_000 },
    });

    const courseA = asCourseId('crash-course-a');
    const courseB = asCourseId('crash-course-b');
    const sessionA = await manager.openSession({
      courseId: courseA,
      agentId: 'fake-sub',
      cwd: cwdA,
      mcpServers: [],
      courseSummary: '课程A摸底已完成两题',
    });
    const sessionB = await manager.openSession({
      courseId: courseB,
      agentId: 'fake-sub',
      cwd: cwdB,
      mcpServers: [],
    });

    const oldPidA = manager.getProcessPid(courseA) as number;
    const pidB = manager.getProcessPid(courseB) as number;
    expect(oldPidA).not.toBe(pidB);
    expect(isProcessRunning(oldPidA)).toBe(true);
    expect(isProcessRunning(pidB)).toBe(true);

    const oldNativeA = sessionA.acpSessionId;
    process.kill(oldPidA, 'SIGKILL');
    await vi.waitFor(() => expect(sessionA.state).toBe('error'), { timeout: 5_000 });
    expect(statuses).toContain('crashed');
    expect(manager.getBinding(courseA)?.acpSessionId).toBe(oldNativeA);
    expect(sessionB.state).toBe('idle');
    expect((await sessionB.prompt('B 不受影响')).stopReason).toBe('end_turn');

    const textsA: string[] = [];
    const reconnected = await manager.reconnect(courseA, { courseSummary: '课程A摸底已完成两题' });
    reconnected.onUpdate((event) => {
      if (event.kind === 'message_chunk') textsA.push(event.text);
    });
    expect(reconnected.acpSessionId).not.toBe(oldNativeA);
    expect(manager.getBinding(courseA)?.acpSessionId).toBe(reconnected.acpSessionId);

    await reconnected.prompt('接着摸底');
    await vi.waitFor(() => expect(textsA.some((t) => t.includes('课程A摸底已完成两题'))).toBe(true));
    textsA.length = 0;
    await reconnected.prompt('第二句不带摘要');
    expect(textsA.some((t) => t.includes('课程A摸底已完成两题'))).toBe(false);

    const newPidA = manager.getProcessPid(courseA) as number;
    expect(newPidA).not.toBe(oldPidA);
    expect(isProcessRunning(newPidA)).toBe(true);
    await manager.closeAll();
    await vi.waitFor(() => {
      expect(isProcessRunning(newPidA)).toBe(false);
      expect(isProcessRunning(pidB)).toBe(false);
    }, { timeout: 5_000 });
    expect(isProcessRunning(oldPidA)).toBe(false);
  });

  it('survives repeated kill/restart cycles without leaking child processes', async () => {
    if (process.platform === 'win32') return;
    const cwd = makeTempDir('repeated-restart');
    const courseId = asCourseId('restart-cycle');
    const manager = makeManager({
      launch: launchFor(cwd),
      timeouts: { requestTimeoutMs: 4_000 },
    });
    const pids: number[] = [];
    let session = await manager.openSession({ courseId, agentId: 'fake-sub', cwd, mcpServers: [] });

    for (let round = 0; round < 3; round += 1) {
      const pid = manager.getProcessPid(courseId) as number;
      pids.push(pid);
      process.kill(pid, 'SIGKILL');
      await vi.waitFor(() => expect(session.state).toBe('error'), { timeout: 4_000 });
      expect(manager.getSession(courseId)?.acpSessionId).toBe(session.acpSessionId);
      session = await manager.reconnect(courseId);
      expect(session.state).toBe('idle');
      const nextPid = manager.getProcessPid(courseId) as number;
      expect(nextPid).not.toBe(pid);
      expect(isProcessRunning(nextPid)).toBe(true);
    }

    await manager.closeAll();
    await vi.waitFor(() => {
      for (const pid of pids) expect(isProcessRunning(pid)).toBe(false);
      expect(isProcessRunning(manager.getProcessPid(courseId) ?? -1)).toBe(false);
    }, { timeout: 5_000 });
  });

  it('escalates SIGTERM to SIGKILL and reaps the whole process group without hanging active runs', async () => {
    if (process.platform === 'win32') return;
    const cwd = makeTempDir('sigkill');
    const pidFile = join(cwd, 'grandchild.pid');
    const manager = makeManager({
      launch: launchFor(cwd, { IGNORE_SIGTERM: '1', SPAWN_GRANDCHILD_PID_FILE: pidFile }),
      timeouts: { cancelTimeoutMs: 1_000 },
    });
    const session = await manager.openSession({
      courseId: asCourseId('kill-tree'),
      agentId: 'fake-sub',
      cwd,
      mcpServers: [],
    });
    const pid = manager.getProcessPid(session.courseId) as number;

    let sawStarted = false;
    session.onUpdate((event) => {
      if (event.kind === 'message_chunk' && event.text.includes('hang-started')) sawStarted = true;
    });
    const hangingPrompt = session.prompt('HANG_IGNORE');
    hangingPrompt.catch(() => undefined);
    await vi.waitFor(() => expect(sawStarted).toBe(true));
    await vi.waitFor(() => expect(existsSync(pidFile) && readFileSync(pidFile, 'utf8').trim().length > 0).toBe(true));

    const grandchildPid = Number(readFileSync(pidFile, 'utf8').trim());
    expect(isProcessRunning(pid)).toBe(true);
    expect(isProcessRunning(grandchildPid)).toBe(true);

    const startedAt = Date.now();
    await manager.closeAll();
    await Promise.allSettled([hangingPrompt]);
    expect(Date.now() - startedAt).toBeLessThan(8_000);

    await vi.waitFor(() => {
      expect(isProcessRunning(pid)).toBe(false);
      expect(isProcessRunning(grandchildPid)).toBe(false);
    }, { timeout: 5_000 });
  });
});
