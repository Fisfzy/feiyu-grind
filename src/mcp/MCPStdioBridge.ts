import type { IncomingMessage } from 'node:http';
import { Agent,request as httpRequest } from 'node:http';
import { isAbsolute } from 'node:path';
import type { Readable, Writable } from 'node:stream';
import { clearTimeout as clearNodeTimeout, setTimeout as setNodeTimeout } from 'node:timers';

import type { McpServerStdio } from '@agentclientprotocol/sdk';

import { GrindError } from '@/contracts/errors';

import { type LoopbackMCPRoute,MCP_ROUTE_HEADER, MCP_ROUTE_PATH } from './LoopbackMCPServer';
import { TEACHING_MCP_SERVER_NAME } from './MCPToolSchemas';

export const MCP_BRIDGE_FLAG = '--obsidsh-mcp-bridge';
export const MCP_BRIDGE_URL_ENV = 'OBSIDSH_MCP_BRIDGE_URL';
export const MCP_BRIDGE_TOKEN_ENV = 'OBSIDSH_MCP_BRIDGE_TOKEN';

const DEFAULT_MAX_LINE_BYTES = 1024 * 1024;
const DEFAULT_MAX_RESPONSE_BYTES = 32 * 1024 * 1024;
const DEFAULT_REQUEST_TIMEOUT_MS = 120_000;
const DEFAULT_SHUTDOWN_TIMEOUT_MS = 5_000;

export interface MCPBridgeTarget {
  readonly url: string;
  readonly token: string;
}

export interface ValidatedMCPBridgeTarget {
  readonly endpoint: URL;
  readonly url: string;
  readonly token: string;
}

export interface StdioBridgeLaunchInput extends MCPBridgeTarget {
  readonly mainJsPath: string;
  readonly name?: string;
  readonly nodeCommand?: string;
  readonly runAsNode?: boolean;
}

export interface StdioBridgeLaunch {
  readonly command: string;
  readonly args: readonly string[];
  readonly env: Readonly<Record<string, string>>;
  readonly shell: false;
  readonly mcpServer: McpServerStdio;
}

export interface RunMCPStdioBridgeOptions {
  readonly env?: Readonly<Record<string, string | undefined>>;
  readonly stdin?: Readable;
  readonly stdout?: Writable;
  readonly stderr?: Writable;
  readonly maxLineBytes?: number;
  readonly maxResponseBytes?: number;
  readonly requestTimeoutMs?: number;
  readonly shutdownTimeoutMs?: number;
}

export function validateMCPBridgeTarget(target: MCPBridgeTarget): ValidatedMCPBridgeTarget {
  let endpoint: URL;
  try {
    endpoint = new URL(target.url);
  } catch {
    throw new GrindError('validation', 'Bridge URL is not a valid URL');
  }
  if (
    endpoint.protocol !== 'http:'
    || endpoint.hostname !== '127.0.0.1'
    || endpoint.port === ''
    || endpoint.pathname !== MCP_ROUTE_PATH
    || endpoint.search !== ''
    || endpoint.hash !== ''
    || endpoint.username !== ''
    || endpoint.password !== ''
  ) {
    throw new GrindError('validation', 'Bridge URL must be http://127.0.0.1:<port>/mcp without credentials, query or fragment');
  }
  const token = target.token;
  if (typeof token !== 'string' || token.length === 0 || !/^[\x21-\x7e]+$/.test(token)) {
    throw new GrindError('validation', 'Bridge route token must be non-empty visible ASCII without whitespace');
  }
  return { endpoint, url: endpoint.toString(), token };
}

export function readMCPBridgeTargetFromEnv(
  env: Readonly<Record<string, string | undefined>> = process.env,
): ValidatedMCPBridgeTarget {
  return validateMCPBridgeTarget({
    url: env[MCP_BRIDGE_URL_ENV] ?? '',
    token: env[MCP_BRIDGE_TOKEN_ENV] ?? '',
  });
}

/**
 * Absolute `node <main.js> --obsidsh-mcp-bridge` stdio launch spec. Secrets are
 * passed only via minimal env entries (never argv) and never require a shell.
 */
export function buildStdioBridgeLaunch(input: StdioBridgeLaunchInput): StdioBridgeLaunch {
  if (!isAbsolute(input.mainJsPath)) {
    throw new GrindError('validation', 'Bridge main.js path must be absolute');
  }
  const target = validateMCPBridgeTarget({ url: input.url, token: input.token });
  const command = input.nodeCommand ?? process.execPath;
  if (!isAbsolute(command)) throw new GrindError('validation', 'Bridge node executable path must be absolute');
  const args = [input.mainJsPath, MCP_BRIDGE_FLAG] as const;
  const runAsNode = input.runAsNode ?? (command === process.execPath && Boolean(process.versions.electron));
  const env: Readonly<Record<string, string>> = Object.freeze({
    ...(runAsNode ? { ELECTRON_RUN_AS_NODE: '1' } : {}),
    [MCP_BRIDGE_URL_ENV]: input.url,
    [MCP_BRIDGE_TOKEN_ENV]: target.token,
  });
  const mcpServer: McpServerStdio = {
    name: input.name ?? TEACHING_MCP_SERVER_NAME,
    command,
    args: [...args],
    env: Object.entries(env).map(([name, value]) => ({ name, value })),
  };
  return { command, args, env, shell: false, mcpServer };
}

export function buildStdioBridgeLaunchFromRoute(
  route: LoopbackMCPRoute,
  mainJsPath: string,
  options?: Pick<StdioBridgeLaunchInput, 'name' | 'nodeCommand' | 'runAsNode'>,
): StdioBridgeLaunch {
  return buildStdioBridgeLaunch({
    url: route.url,
    token: route.routeId,
    mainJsPath,
    ...options,
  });
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function requestKeyOf(message: unknown): string | undefined {
  if (!isRecord(message)) return undefined;
  const id = message.id;
  if (typeof id === 'string' || (typeof id === 'number' && Number.isFinite(id))) {
    return `${typeof id}:${String(id)}`;
  }
  return undefined;
}

function cancelledRequestKey(message: unknown): string | undefined {
  if (!isRecord(message) || message.method !== 'notifications/cancelled' || !isRecord(message.params)) return undefined;
  const id = message.params.requestId;
  if (typeof id === 'string' || (typeof id === 'number' && Number.isFinite(id))) {
    return `${typeof id}:${String(id)}`;
  }
  return undefined;
}

function jsonRpcErrorLine(id: string | number | null, code: number, message: string): string {
  return JSON.stringify({ jsonrpc: '2.0', id, error: { code, message } });
}

function positiveNumber(value: number | undefined, fallback: number): number {
  if (value === undefined) return fallback;
  if (!(value > 0) || !Number.isFinite(value)) throw new GrindError('validation', 'Bridge limits must be positive numbers');
  return value;
}

/**
 * Newline-delimited MCP stdio <-> loopback HTTP bridge. Never touches stdout
 * except for JSON-RPC payloads and never writes route credentials anywhere.
 */
export async function runMCPStdioBridge(options: RunMCPStdioBridgeOptions = {}): Promise<number> {
  const target = readMCPBridgeTargetFromEnv(options.env ?? process.env);
  const stdin = options.stdin ?? process.stdin;
  const stdout = options.stdout ?? process.stdout;
  const stderr = options.stderr ?? process.stderr;
  const maxLineBytes = positiveNumber(options.maxLineBytes, DEFAULT_MAX_LINE_BYTES);
  const maxResponseBytes = positiveNumber(options.maxResponseBytes, DEFAULT_MAX_RESPONSE_BYTES);
  const requestTimeoutMs = positiveNumber(options.requestTimeoutMs, DEFAULT_REQUEST_TIMEOUT_MS);
  const shutdownTimeoutMs = positiveNumber(options.shutdownTimeoutMs, DEFAULT_SHUTDOWN_TIMEOUT_MS);

  const agent = new Agent({ keepAlive: true, maxSockets: 128, maxFreeSockets: 16 });
  const stopController = new AbortController();
  const activeRequests = new Set<{ abort: () => void }>();
  const pendingByKey = new Map<string, AbortController>();
  const pendingTasks = new Set<Promise<void>>();
  let outputChain: Promise<void> = Promise.resolve();
  let stopping = false;

  const writeLine = (line: string): Promise<void> => {
    const next = outputChain.then(() => new Promise<void>((resolveWrite, rejectWrite) => {
      if (stdout.writableEnded || stdout.destroyed) {
        resolveWrite();
        return;
      }
      stdout.write(`${line}\n`, (error?: Error | null) => {
        if (error) rejectWrite(error);
        else resolveWrite();
      });
    }));
    outputChain = next.catch(() => undefined);
    return next;
  };

  const forward = async (line: string): Promise<void> => {
    let parsed: unknown;
    try {
      parsed = JSON.parse(line) as unknown;
    } catch {
      await writeLine(jsonRpcErrorLine(null, -32700, 'Parse error'));
      return;
    }

    const requestKey = requestKeyOf(parsed);
    const id = requestKey !== undefined && isRecord(parsed) ? (parsed.id as string | number) : null;
    const requestStop = new AbortController();
    const forwardStop = () => requestStop.abort();
    if (stopController.signal.aborted) requestStop.abort();
    else stopController.signal.addEventListener('abort', forwardStop, { once: true });
    if (requestKey !== undefined) pendingByKey.set(requestKey, requestStop);

    const handle: { abort: () => void } = { abort: () => requestStop.abort() };
    activeRequests.add(handle);

    try {
      await new Promise<void>((resolveRequest) => {
        let settled = false;
        let timedOut = false;
        const done = () => {
          if (settled) return;
          settled = true;
          clearNodeTimeout(timer);
          resolveRequest();
        };
        const body = Buffer.from(line, 'utf8');
        const timer = setNodeTimeout(() => {
          timedOut = true;
          requestStop.abort();
        }, requestTimeoutMs);

        const req = httpRequest(target.endpoint, {
          method: 'POST',
          agent,
          signal: requestStop.signal,
          headers: {
            Accept: 'application/json',
            'Content-Type': 'application/json; charset=utf-8',
            'Content-Length': body.byteLength,
            [MCP_ROUTE_HEADER]: target.token,
          },
        }, (res: IncomingMessage) => {
          const chunks: Buffer[] = [];
          let size = 0;
          let overflow = false;
          res.on('data', (chunk: Buffer) => {
            size += chunk.length;
            if (size > maxResponseBytes) {
              overflow = true;
              res.destroy();
              return;
            }
            chunks.push(Buffer.from(chunk));
          });
          res.on('error', () => undefined);
          res.on('close', () => {
            if (overflow && id !== null && !stopping) {
              void writeLine(jsonRpcErrorLine(id, -32603, 'Teaching MCP response exceeded bridge limit')).catch(() => undefined).finally(done);
            } else {
              done();
            }
          });
          res.on('end', () => {
            void (async () => {
              if (requestStop.signal.aborted || overflow) {
                if (overflow && id !== null && !stopping) {
                  await writeLine(jsonRpcErrorLine(id, -32603, 'Teaching MCP response exceeded bridge limit')).catch(() => undefined);
                }
                done();
                return;
              }
              const status = res.statusCode ?? 500;
              const responseBody = Buffer.concat(chunks).toString('utf8').trim();
              if (status === 202 || (status >= 200 && status < 300 && responseBody.length === 0)) {
                done();
                return;
              }
              if (status >= 200 && status < 300) {
                try {
                  JSON.parse(responseBody) as unknown;
                  await writeLine(responseBody);
                } catch {
                  if (id !== null) await writeLine(jsonRpcErrorLine(id, -32603, 'Invalid JSON from Teaching MCP endpoint'));
                }
                done();
                return;
              }
              if (id !== null && !stopping) {
                await writeLine(jsonRpcErrorLine(id, -32000, `Teaching MCP endpoint rejected request (HTTP ${status})`));
              }
              done();
            })().catch(() => done());
          });
        });

        req.on('error', () => {
          if (timedOut && id !== null && !stopping) {
            void writeLine(jsonRpcErrorLine(id, -32000, 'Teaching MCP loopback request timed out')).catch(() => undefined).finally(done);
          } else if (id !== null && !requestStop.signal.aborted && !stopping) {
            void writeLine(jsonRpcErrorLine(id, -32000, 'Teaching MCP loopback request failed')).catch(() => undefined).finally(done);
          } else {
            done();
          }
        });
        req.end(body);
      });
    } finally {
      stopController.signal.removeEventListener('abort', forwardStop);
      activeRequests.delete(handle);
      if (requestKey !== undefined && pendingByKey.get(requestKey) === requestStop) {
        pendingByKey.delete(requestKey);
      }
    }
  };

  const stopAll = () => {
    if (stopping) return;
    stopping = true;
    stopController.abort();
    for (const request of activeRequests) request.abort();
    activeRequests.clear();
    agent.destroy();
  };

  const handleLine = (line: string): void => {
    const trimmed = line.trim();
    if (trimmed.length === 0) return;
    const cancelKey = (() => {
      try {
        return cancelledRequestKey(JSON.parse(trimmed) as unknown);
      } catch {
        return undefined;
      }
    })();
    if (cancelKey !== undefined) pendingByKey.get(cancelKey)?.abort();

    const task = forward(trimmed)
      .catch(() => undefined)
      .finally(() => {
        pendingTasks.delete(task);
      });
    pendingTasks.add(task);
  };

  const isProcessStdin = stdin === process.stdin;
  const onSignal = () => stopAll();
  if (isProcessStdin) {
    process.once('SIGINT', onSignal);
    process.once('SIGTERM', onSignal);
  }

  try {
    let buffer = '';
    for await (const chunk of stdin) {
      if (stopping) break;
      buffer += Buffer.isBuffer(chunk) ? chunk.toString('utf8') : String(chunk);
      let newline = buffer.indexOf('\n');
      while (newline >= 0 && !stopping) {
        const line = buffer.slice(0, newline).replace(/\r$/, '');
        buffer = buffer.slice(newline + 1);
        if (Buffer.byteLength(line, 'utf8') > maxLineBytes) {
          await writeLine(jsonRpcErrorLine(null, -32600, 'MCP stdio message exceeds size limit')).catch(() => undefined);
        } else {
          handleLine(line);
        }
        newline = buffer.indexOf('\n');
      }
      if (Buffer.byteLength(buffer, 'utf8') > maxLineBytes) {
        buffer = '';
        await writeLine(jsonRpcErrorLine(null, -32600, 'MCP stdio message exceeds size limit')).catch(() => undefined);
      }
    }

    if (!stopping && buffer.trim().length > 0 && Buffer.byteLength(buffer, 'utf8') <= maxLineBytes) {
      handleLine(buffer);
    }

    if (!stopping && pendingTasks.size > 0) {
      let graceTimer: ReturnType<typeof setNodeTimeout> | undefined;
      try {
        await Promise.race([
          Promise.all([...pendingTasks]).then(() => undefined),
          new Promise<void>((resolveTimeout) => {
            graceTimer = setNodeTimeout(resolveTimeout, shutdownTimeoutMs);
            graceTimer.unref?.();
          }),
        ]);
      } finally {
        if (graceTimer !== undefined) clearNodeTimeout(graceTimer);
      }
      if (pendingTasks.size > 0) stopAll();
    }
    await outputChain.catch(() => undefined);
  } catch {
    stderr.write('Teaching MCP bridge input error.\n');
  } finally {
    stopAll();
    if (isProcessStdin) {
      process.off('SIGINT', onSignal);
      process.off('SIGTERM', onSignal);
    }
  }
  return 0;
}

export async function runMCPStdioBridgeFromEnv(
  env: Readonly<Record<string, string | undefined>> = process.env,
  stderr: Writable = process.stderr,
): Promise<number> {
  try {
    return await runMCPStdioBridge({ env });
  } catch {
    stderr.write('Teaching MCP bridge failed to start (invalid configuration).\n');
    return 1;
  }
}
