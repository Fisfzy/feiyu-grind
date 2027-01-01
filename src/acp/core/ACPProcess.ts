import { type ChildProcessWithoutNullStreams,spawn } from 'node:child_process';
import { StringDecoder } from 'node:string_decoder';

import { ndJsonStream, type Stream } from '@agentclientprotocol/sdk';

import { cliLaunchPath } from '@/acp/providers/cliDetection';
import type { AgentLaunchSpec } from '@/contracts/agent';
import { GrindError } from '@/contracts/errors';
import { createLogger, type Logger, redactText } from '@/contracts/logger';
import { isAbsolutePathString } from '@/contracts/paths';

const DEFAULT_STDERR_LIMIT = 8_000;
const DEFAULT_MAX_LINE_BYTES = 16 * 1024 * 1024;
const STDOUT_LINE_FEED = 0x0a;
const CARRIAGE_RETURN = 0x0d;

export interface ACPProcessOptions {
  readonly launch: AgentLaunchSpec;
  readonly logger?: Logger;
  readonly stderrLimit?: number;
  readonly maxLineBytes?: number;
  readonly stdinGraceMs?: number;
  readonly sigtermGraceMs?: number;
  readonly killGraceMs?: number;
  /** Additional secret literals stripped from stderr and error diagnostics. */
  readonly secrets?: readonly string[];
}

export interface ACPProcessExit {
  readonly code: number | null;
  readonly signal: NodeJS.Signals | null;
  readonly expected: boolean;
  readonly error?: GrindError;
}

type ExitListener = (exit: ACPProcessExit) => void;

export class ACPProcess {
  private readonly logger: Logger;
  private readonly secrets: readonly string[];
  private child: ChildProcessWithoutNullStreams | null = null;
  private stream: Stream | null = null;
  private stopping = false;
  private streamClosed = false;
  private exitedFlag = false;
  private exitInfo: ACPProcessExit | null = null;
  private shutdownFlight: Promise<void> | null = null;
  private stderrBuffer = '';
  private readonly stderrLines: string[] = [];
  private readonly stderrDecoder = new StringDecoder('utf8');
  private readonly exitListeners = new Set<ExitListener>();
  private resolveExited!: (exit: ACPProcessExit) => void;
  readonly exited: Promise<ACPProcessExit>;

  constructor(private readonly options: ACPProcessOptions) {
    this.logger = options.logger ?? createLogger();
    this.secrets = (options.secrets ?? []).filter((value) => value.length >= 4);
    this.exited = new Promise((resolve) => {
      this.resolveExited = resolve;
    });
  }

  start(): Stream {
    if (this.stream) return this.stream;
    if (this.stopping) throw new GrindError('agent_unavailable', 'ACP 子进程已关闭');

    const { command, args, cwd } = this.options.launch;
    if (typeof command !== 'string' || command.trim().length === 0) {
      throw new GrindError('validation', 'ACP 启动命令不能为空');
    }
    if (cwd !== undefined && !isAbsolutePathString(cwd)) {
      throw new GrindError('validation', `ACP 子进程 cwd 必须是绝对路径: ${cwd}`);
    }

    const env: NodeJS.ProcessEnv = { ...process.env };
    for (const [key, value] of Object.entries(this.options.launch.env ?? {})) env[key] = value;
    env.PATH = cliLaunchPath(command, env.PATH);

    let child: ChildProcessWithoutNullStreams;
    try {
      child = spawn(command, [...args], {
        shell: false,
        stdio: ['pipe', 'pipe', 'pipe'],
        windowsHide: true,
        detached: process.platform !== 'win32',
        ...(cwd !== undefined ? { cwd } : {}),
        env,
      });
    } catch (error) {
      throw this.toLaunchError(error);
    }
    this.child = child;

    child.stdin.on('error', () => undefined);
    child.stdout.on('error', () => undefined);
    child.stderr.on('error', () => undefined);

    child.stderr.on('data', (chunk: Buffer | string) => {
      const text = Buffer.isBuffer(chunk) ? this.stderrDecoder.write(chunk) : chunk;
      this.appendStderr(text);
    });
    child.stderr.on('end', () => {
      this.appendStderr(this.stderrDecoder.end());
      this.flushStderrLine();
    });

    child.once('exit', (code, signal) => {
      this.recordExit({
        code,
        signal,
        expected: this.stopping,
        ...(code === 0 || this.stopping ? {} : { error: new GrindError('agent_crashed', `ACP Agent 进程意外退出 (code=${String(code)}, signal=${String(signal)})`) }),
      });
    });
    child.once('error', (error) => {
      const wrapped = this.toLaunchError(error);
      this.recordExit({ code: child.exitCode, signal: child.signalCode, expected: this.stopping, error: wrapped });
    });

    const writable = new WritableStream<Uint8Array>({
      write: (chunk) => this.writeStdin(chunk),
      close: () => {
        try {
          child.stdin.end();
        } catch {
          return undefined;
        }
        return undefined;
      },
      abort: () => {
        child.stdin.destroy();
      },
    });
    const readable = new ReadableStream<Uint8Array>({
      start: (controller) => {
        void this.pumpStdout(controller);
      },
      cancel: () => {
        this.streamClosed = true;
        child.stdout.destroy();
      },
    });

    this.stream = ndJsonStream(writable, readable);
    return this.stream;
  }

  get pid(): number | undefined {
    return this.child?.pid;
  }

  isAlive(): boolean {
    const child = this.child;
    return Boolean(child && !this.exitedFlag && child.exitCode === null && child.signalCode === null);
  }

  getStderrSnapshot(): string {
    return this.stderrLines.join('\n').slice(-(this.options.stderrLimit ?? DEFAULT_STDERR_LIMIT));
  }

  onExit(listener: ExitListener): () => void {
    if (this.exitInfo) {
      const snapshot = this.exitInfo;
      queueMicrotask(() => listener(snapshot));
      return () => undefined;
    }
    this.exitListeners.add(listener);
    return () => {
      this.exitListeners.delete(listener);
    };
  }

  shutdown(): Promise<void> {
    this.shutdownFlight ??= this.runShutdown();
    return this.shutdownFlight;
  }

  private async runShutdown(): Promise<void> {
    this.stopping = true;
    const child = this.child;
    if (!child) {
      this.recordExit({ code: null, signal: null, expected: true });
      return;
    }

    try {
      child.stdin.end();
    } catch {
      // stdin may already be closed.
    }
    if (this.isAlive()) await this.waitForExit(this.options.stdinGraceMs ?? 300);

    if (this.isAlive()) {
      this.signalProcess(child, 'SIGTERM');
      await this.waitForExit(this.options.sigtermGraceMs ?? 1_200);
    }
    if (this.isAlive()) {
      this.signalProcess(child, 'SIGKILL');
      await this.waitForExit(this.options.killGraceMs ?? 1_000);
    }

    this.streamClosed = true;
    child.stdin.destroy();
    child.stdout.destroy();
    child.stderr.destroy();
    if (!this.exitedFlag) {
      this.recordExit({ code: child.exitCode, signal: child.signalCode, expected: true });
    }
  }

  private signalProcess(child: ChildProcessWithoutNullStreams, signal: NodeJS.Signals): void {
    const pid = child.pid;
    if (process.platform !== 'win32' && pid !== undefined && pid > 0) {
      try {
        process.kill(-pid, signal);
      } catch {
        // Process group may already be gone.
      }
    }
    try {
      child.kill(signal);
    } catch {
      // Process may already have exited.
    }
    if (process.platform === 'win32' && signal === 'SIGKILL' && pid !== undefined && pid > 0) {
      try {
        const killer = spawn('taskkill', ['/pid', String(pid), '/T', '/F'], { shell: false, stdio: 'ignore', windowsHide: true });
        killer.on('error', () => undefined);
      } catch {
        // taskkill is best effort on Windows.
      }
    }
  }

  private waitForExit(timeoutMs: number): Promise<void> {
    if (!this.isAlive()) return Promise.resolve();
    return new Promise((resolve) => {
      const timer = window.setTimeout(done, Math.max(0, timeoutMs));
      const off = this.onExit(done);
      function done(): void {
        window.clearTimeout(timer);
        off();
        resolve();
      }
    });
  }

  private writeStdin(chunk: Uint8Array): Promise<void> {
    const child = this.child;
    if (!child || !this.isAlive() || child.stdin.destroyed || child.stdin.writableEnded) {
      return Promise.reject(new GrindError('agent_crashed', 'ACP 子进程 stdin 已关闭'));
    }
    return new Promise((resolve, reject) => {
      child.stdin.write(Buffer.from(chunk), (error) => {
        if (error) reject(new GrindError('agent_unavailable', this.redact(error.message), { cause: error }));
        else resolve();
      });
    });
  }

  private async pumpStdout(controller: ReadableStreamDefaultController<Uint8Array>): Promise<void> {
    const child = this.child;
    if (!child) {
      this.safeClose(controller);
      return;
    }
    const maxLineBytes = this.options.maxLineBytes ?? DEFAULT_MAX_LINE_BYTES;
    let pending: Buffer = Buffer.alloc(0);
    let dropping = false;
    try {
      for await (const rawChunk of child.stdout) {
        if (this.streamClosed) return;
        const chunk: Buffer = Buffer.isBuffer(rawChunk) ? rawChunk : Buffer.from(String(rawChunk));
        pending = pending.length > 0 ? Buffer.concat([pending, chunk]) : chunk;
        let newlineIndex = pending.indexOf(STDOUT_LINE_FEED);
        while (newlineIndex !== -1) {
          let line = pending.subarray(0, newlineIndex);
          pending = pending.subarray(newlineIndex + 1);
          if (line.length > 0 && line[line.length - 1] === CARRIAGE_RETURN) line = line.subarray(0, line.length - 1);
          if (dropping) {
            dropping = false;
            this.logger.warn('Dropped oversized ACP stdout line tail');
          } else {
            this.enqueueLine(line, controller);
          }
          newlineIndex = pending.indexOf(STDOUT_LINE_FEED);
        }
        if (pending.length > maxLineBytes) {
          dropping = true;
          pending = Buffer.alloc(0);
          this.logger.warn('Dropping oversized ACP stdout line');
        }
      }
      if (this.streamClosed) return;
      if (!dropping && pending.length > 0) this.enqueueLine(pending, controller);
      this.safeClose(controller);
    } catch (error) {
      if (this.streamClosed) return;
      this.streamClosed = true;
      controller.error(error instanceof Error ? error : new Error(String(error)));
    }
  }

  private enqueueLine(line: Buffer, controller: ReadableStreamDefaultController<Uint8Array>): void {
    if (this.streamClosed || line.length === 0) return;
    const text = line.toString('utf8');
    if (text.trim().length === 0) return;

    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch {
      this.logger.warn('Ignored non-JSON line on ACP stdout', { line: this.redact(text).slice(0, 300) });
      return;
    }
    if (!isJsonRpcV1Message(parsed)) {
      this.logger.warn('Ignored non-JSON-RPC value on ACP stdout', { line: this.redact(text).slice(0, 300) });
      return;
    }
    const framed = Buffer.allocUnsafe(line.length + 1);
    line.copy(framed, 0);
    framed[line.length] = STDOUT_LINE_FEED;
    try {
      controller.enqueue(new Uint8Array(framed));
    } catch {
      this.streamClosed = true;
    }
  }

  private safeClose(controller: ReadableStreamDefaultController<Uint8Array>): void {
    if (this.streamClosed) return;
    this.streamClosed = true;
    try {
      controller.close();
    } catch {
      // Already closed or errored.
    }
  }

  private appendStderr(text: string): void {
    this.stderrBuffer += text;
    let newlineIndex = this.stderrBuffer.indexOf('\n');
    while (newlineIndex !== -1) {
      this.pushStderrLine(this.stderrBuffer.slice(0, newlineIndex));
      this.stderrBuffer = this.stderrBuffer.slice(newlineIndex + 1);
      newlineIndex = this.stderrBuffer.indexOf('\n');
    }
    if (this.stderrBuffer.length > 4_096) {
      this.pushStderrLine(this.stderrBuffer);
      this.stderrBuffer = '';
    }
  }

  private flushStderrLine(): void {
    if (this.stderrBuffer.length > 0) {
      this.pushStderrLine(this.stderrBuffer);
      this.stderrBuffer = '';
    }
  }

  private pushStderrLine(rawLine: string): void {
    const line = this.redact(rawLine.replace(/\r$/, '')).slice(0, 2_000);
    if (line.length === 0) return;
    const limit = this.options.stderrLimit ?? DEFAULT_STDERR_LIMIT;
    this.stderrLines.push(line);
    let total = this.stderrLines.reduce((sum, entry) => sum + entry.length + 1, 0);
    while (total > limit && this.stderrLines.length > 1) {
      const removed = this.stderrLines.shift();
      total -= (removed?.length ?? 0) + 1;
    }
    this.logger.debug('ACP stderr', { line });
  }

  private redact(text: string): string {
    let out = redactText(text);
    for (const secret of this.secrets) out = out.split(secret).join('[REDACTED]');
    return out;
  }

  private toLaunchError(error: unknown): GrindError {
    const message = error instanceof Error ? error.message : String(error);
    return new GrindError('agent_unavailable', `无法启动 ACP Agent 进程: ${this.redact(message)}`, { cause: error });
  }

  private recordExit(exit: ACPProcessExit): void {
    if (this.exitedFlag && this.exitInfo) return;
    this.exitedFlag = true;
    const normalized: ACPProcessExit = exit.error
      ? { ...exit, error: new GrindError(exit.error.code, this.redact(exit.error.message), { cause: exit.error.cause }) }
      : exit;
    this.exitInfo = normalized;
    this.resolveExited(normalized);
    const listeners = [...this.exitListeners];
    this.exitListeners.clear();
    for (const listener of listeners) {
      try {
        listener(normalized);
      } catch (error) {
        this.logger.warn('ACP exit listener failed', { error: this.redact(error instanceof Error ? error.message : String(error)) });
      }
    }
  }
}

function isJsonRpcV1Message(value: unknown): boolean {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return false;
  const record = value as Record<string, unknown>;
  if (record.jsonrpc !== '2.0') return false;
  if (typeof record.method === 'string') return true;
  return 'id' in record && ('result' in record || 'error' in record);
}
