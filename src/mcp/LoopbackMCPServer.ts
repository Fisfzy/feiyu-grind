import { randomBytes } from 'node:crypto';
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { clearTimeout as clearNodeTimeout, setTimeout as setNodeTimeout } from 'node:timers';

import type { McpServer } from '@agentclientprotocol/sdk';

import { GrindError } from '@/contracts/errors';
import type { CourseId, RunId } from '@/contracts/ids';
import type { TeachingToolRegistry } from '@/core/tools/base/TeachingToolRegistry';

import { TEACHING_MCP_SERVER_NAME } from './MCPToolSchemas';
import {
  TeachingMCPDispatcher,
  type VisibilityExtras,
} from './TeachingMCPDispatcher';

export const MCP_LOOPBACK_HOST = '127.0.0.1';
export const MCP_ROUTE_PATH = '/mcp';
export const MCP_ROUTE_HEADER = 'X-Obsidsh-Route';
export const MCP_ROUTE_ID_BYTES = 32;

const ROUTE_HEADER_LOWER = MCP_ROUTE_HEADER.toLowerCase();
const DEFAULT_MAX_BODY_BYTES = 1024 * 1024;
const DEFAULT_REQUEST_TIMEOUT_MS = 30_000;
const DEFAULT_HEADERS_TIMEOUT_MS = 10_000;

export interface LoopbackMCPServerOptions {
  readonly maxBodyBytes?: number;
  /** Maximum time to receive the complete request body. */
  readonly requestTimeoutMs?: number;
  readonly headersTimeoutMs?: number;
}

export interface CourseMCPRouteOptions {
  readonly courseId: CourseId;
  readonly runId?: RunId;
  readonly registry: TeachingToolRegistry;
  readonly visibility?: VisibilityExtras | (() => VisibilityExtras);
  readonly serverName?: string;
  readonly serverVersion?: string;
}

export interface LoopbackMCPRoute {
  readonly url: string;
  readonly path: string;
  readonly routeId: string;
  readonly token: string;
  readonly headers: Readonly<Record<string, string>>;
  readonly courseId: CourseId;
  readonly dispatcher: TeachingMCPDispatcher;
  readonly runId: RunId;
  readonly setRunId: (runId: RunId) => void;
  /** Idempotent route revocation; aborts in-flight calls immediately. */
  readonly dispose: () => void;
  readonly revoke: () => void;
}

interface RouteRecord {
  readonly routeId: string;
  readonly path: string;
  readonly dispatcher: TeachingMCPDispatcher;
  readonly inFlight: Set<AbortController>;
  active: boolean;
}

class BodyTooLargeError extends Error {}
class BodyTimeoutError extends Error {}

function isPositiveInt(value: number | undefined, fallback: number): number {
  if (value === undefined) return fallback;
  if (!Number.isInteger(value) || value <= 0) throw new GrindError('validation', 'Loopback limit values must be positive integers');
  return value;
}

function sendJSON(res: ServerResponse, status: number, body?: unknown, closeConnection = false): void {
  if (res.writableEnded || res.destroyed) return;
  const headers: Record<string, string | number> = {
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  };
  if (closeConnection) headers.Connection = 'close';
  if (body === undefined) {
    res.writeHead(status, headers);
    res.end();
    return;
  }
  const payload = JSON.stringify(body);
  headers['Content-Type'] = 'application/json; charset=utf-8';
  headers['Content-Length'] = Buffer.byteLength(payload);
  res.writeHead(status, headers);
  res.end(payload);
}

function jsonRpcError(id: string | number | null, code: number, message: string): Record<string, unknown> {
  return { jsonrpc: '2.0', id, error: { code, message } };
}

function extractRequestId(parsed: unknown): string | number | null {
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
  const id = (parsed as { id?: unknown }).id;
  return typeof id === 'string' || (typeof id === 'number' && Number.isFinite(id)) ? id : null;
}

function readBody(req: IncomingMessage, maxBytes: number, timeoutMs: number, signal: AbortSignal): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let size = 0;
    let settled = false;
    const timer = setNodeTimeout(() => {
      finish(() => {
        req.pause();
        reject(new BodyTimeoutError());
      });
    }, timeoutMs);

    const cleanup = () => {
      clearNodeTimeout(timer);
      req.off('data', onData);
      req.off('end', onEnd);
      req.off('error', onError);
      req.off('aborted', onAborted);
      signal.removeEventListener('abort', onAbort);
    };
    const finish = (action: () => void) => {
      if (settled) return;
      settled = true;
      cleanup();
      action();
    };
    const onData = (chunk: Buffer | string) => {
      const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      size += buffer.length;
      if (size > maxBytes) {
        finish(() => {
          req.resume();
          reject(new BodyTooLargeError());
        });
        return;
      }
      chunks.push(buffer);
    };
    const onEnd = () => finish(() => resolve(Buffer.concat(chunks).toString('utf8')));
    const onError = (error: Error) => finish(() => reject(error));
    const onAborted = () => finish(() => reject(new Error('Request body aborted.')));
    const onAbort = () => finish(() => {
      req.pause();
      reject(new Error('Route revoked.'));
    });

    req.on('data', onData);
    req.once('end', onEnd);
    req.once('error', onError);
    req.once('aborted', onAborted);
    signal.addEventListener('abort', onAbort, { once: true });
  });
}

/**
 * Course-bound MCP Streamable HTTP loopback endpoint. Binds 127.0.0.1 on an OS
 * port only when the first route is registered. Route secrets travel only in a
 * header; URLs, logs and exported configs without headers carry no credential.
 */
export class LoopbackMCPServer {
  readonly #maxBodyBytes: number;
  readonly #requestTimeoutMs: number;
  readonly #headersTimeoutMs: number;
  readonly #routes = new Map<string, RouteRecord>();
  #server: Server | undefined;
  #listenPromise: Promise<number> | undefined;
  #port: number | undefined;
  #allowedHosts: ReadonlySet<string> | undefined;
  #closed = false;
  #closePromise: Promise<void> | undefined;

  constructor(options: LoopbackMCPServerOptions = {}) {
    this.#maxBodyBytes = isPositiveInt(options.maxBodyBytes, DEFAULT_MAX_BODY_BYTES);
    this.#requestTimeoutMs = isPositiveInt(options.requestTimeoutMs, DEFAULT_REQUEST_TIMEOUT_MS);
    this.#headersTimeoutMs = isPositiveInt(options.headersTimeoutMs, DEFAULT_HEADERS_TIMEOUT_MS);
  }

  get port(): number | undefined {
    return this.#port;
  }

  get isClosed(): boolean {
    return this.#closed;
  }

  get activeRouteCount(): number {
    return this.#routes.size;
  }

  get inFlightCount(): number {
    let total = 0;
    for (const route of this.#routes.values()) total += route.inFlight.size;
    return total;
  }

  async registerCourseRoute(options: CourseMCPRouteOptions): Promise<LoopbackMCPRoute> {
    if (this.#closed) throw new GrindError('service_unavailable', 'Loopback MCP server is closed');
    const dispatcher = new TeachingMCPDispatcher({
      registry: options.registry,
      courseId: options.courseId,
      ...(options.runId !== undefined ? { runId: options.runId } : {}),
      ...(options.visibility !== undefined ? { visibility: options.visibility } : {}),
      ...(options.serverName !== undefined ? { serverName: options.serverName } : {}),
      ...(options.serverVersion !== undefined ? { serverVersion: options.serverVersion } : {}),
    });
    try {
      return await this.registerDispatcherRoute(dispatcher);
    } catch (error) {
      dispatcher.dispose();
      throw error;
    }
  }

  async registerDispatcherRoute(dispatcher: TeachingMCPDispatcher): Promise<LoopbackMCPRoute> {
    if (this.#closed || dispatcher.disposed) {
      throw new GrindError('service_unavailable', 'Cannot register a route on a closed MCP endpoint');
    }
    const port = await this.#listen();
    if (this.#closed || dispatcher.disposed) {
      throw new GrindError('service_unavailable', 'Loopback MCP server closed before route registration completed');
    }
    const routeId = randomBytes(MCP_ROUTE_ID_BYTES).toString('base64url');
    const record: RouteRecord = { routeId, path: MCP_ROUTE_PATH, dispatcher, inFlight: new Set(), active: true };
    this.#routes.set(routeId, record);

    const revoke = () => this.#revokeRecord(record);
    const url = `http://${MCP_LOOPBACK_HOST}:${port}${MCP_ROUTE_PATH}`;
    return {
      url,
      path: MCP_ROUTE_PATH,
      routeId,
      token: routeId,
      headers: Object.freeze({ [MCP_ROUTE_HEADER]: routeId }),
      courseId: dispatcher.courseId,
      dispatcher,
      get runId() {
        return dispatcher.runId;
      },
      setRunId: (runId: RunId) => {
        if (record.active) dispatcher.setRunId(runId);
      },
      dispose: revoke,
      revoke,
    };
  }

  revokeRoute(routeIdOrToken: string): boolean {
    const record = this.#routes.get(routeIdOrToken);
    if (!record) return false;
    this.#revokeRecord(record);
    return true;
  }

  #revokeRecord(record: RouteRecord): void {
    if (!record.active) return;
    record.active = false;
    if (this.#routes.get(record.routeId) === record) this.#routes.delete(record.routeId);
    for (const controller of record.inFlight) controller.abort();
    record.inFlight.clear();
    record.dispatcher.dispose();
  }

  close(): Promise<void> {
    if (this.#closePromise) return this.#closePromise;
    this.#closed = true;
    for (const record of [...this.#routes.values()]) this.#revokeRecord(record);
    this.#routes.clear();

    this.#closePromise = (async () => {
      if (this.#listenPromise) await this.#listenPromise.catch(() => undefined);
      const server = this.#server;
      this.#server = undefined;
      this.#port = undefined;
      if (!server || !server.listening) return;
      await new Promise<void>((resolve) => {
        server.close(() => resolve());
        server.closeAllConnections();
        server.closeIdleConnections();
      });
    })();
    return this.#closePromise;
  }

  #listen(): Promise<number> {
    if (this.#closed) return Promise.reject(new GrindError('service_unavailable', 'Loopback MCP server is closed'));
    if (this.#server && this.#port !== undefined) return Promise.resolve(this.#port);
    if (this.#listenPromise) return this.#listenPromise;

    const server = createServer({
      headersTimeout: this.#headersTimeoutMs,
      requestTimeout: 0,
      connectionsCheckingInterval: Math.min(this.#headersTimeoutMs, DEFAULT_HEADERS_TIMEOUT_MS),
    }, (req, res) => {
      void this.#handle(req, res).catch(() => {
        if (!res.writableEnded && !res.destroyed) res.destroy();
      });
    });
    server.headersTimeout = this.#headersTimeoutMs;
    server.on('clientError', (_error, socket) => {
      if (!socket.destroyed) {
        socket.on('error', () => undefined);
        socket.end('HTTP/1.1 400 Bad Request\r\nConnection: close\r\nContent-Length: 0\r\n\r\n');
      }
    });
    server.on('error', () => undefined);

    const promise = new Promise<number>((resolve, reject) => {
      const onError = (error: Error) => reject(error);
      server.once('error', onError);
      server.listen(0, MCP_LOOPBACK_HOST, () => {
        server.off('error', onError);
        const address = server.address() as AddressInfo | null;
        if (!address) {
          reject(new Error('Loopback server address unavailable'));
          return;
        }
        this.#server = server;
        this.#port = address.port;
        this.#allowedHosts = new Set([
          `${MCP_LOOPBACK_HOST}:${address.port}`,
          `localhost:${address.port}`,
        ]);
        resolve(address.port);
      });
    }).catch((error: unknown) => {
      if (this.#listenPromise === promise) this.#listenPromise = undefined;
      throw error;
    });
    this.#listenPromise = promise;
    return promise;
  }

  async #handle(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const allowedHosts = this.#allowedHosts;
    if (!allowedHosts || !allowedHosts.has((req.headers.host ?? '').toLowerCase())) {
      req.resume();
      sendJSON(res, 403, { error: 'Forbidden host.' });
      return;
    }
    if (req.headers.origin !== undefined) {
      req.resume();
      sendJSON(res, 403, { error: 'Browser requests are not allowed.' });
      return;
    }
    if (req.method !== 'POST') {
      req.resume();
      res.setHeader('Allow', 'POST');
      sendJSON(res, 405, { error: 'Method not allowed.' });
      return;
    }
    if (req.url !== MCP_ROUTE_PATH) {
      req.resume();
      sendJSON(res, 404, { error: 'Unknown route path.' });
      return;
    }

    const rawRouteId = req.headers[ROUTE_HEADER_LOWER];
    const record = typeof rawRouteId === 'string' ? this.#routes.get(rawRouteId) : undefined;
    if (!record || !record.active) {
      req.resume();
      sendJSON(res, 401, { error: 'Missing or invalid route credential.' });
      return;
    }
    const contentType = req.headers['content-type'];
    if (typeof contentType !== 'string' || contentType.split(';')[0]?.trim().toLowerCase() !== 'application/json') {
      req.resume();
      sendJSON(res, 415, { error: 'Content-Type must be application/json.' });
      return;
    }
    const contentLength = req.headers['content-length'];
    if (contentLength !== undefined && !/^\d+$/.test(contentLength)) {
      req.resume();
      sendJSON(res, 400, { error: 'Invalid Content-Length.' }, true);
      return;
    }
    if (contentLength !== undefined && Number(contentLength) > this.#maxBodyBytes) {
      req.resume();
      sendJSON(res, 413, { error: 'Request body too large.' }, true);
      return;
    }

    const controller = new AbortController();
    record.inFlight.add(controller);
    const onResClose = () => {
      if (!res.writableEnded) controller.abort();
    };
    res.on('close', onResClose);

    let body: string;
    try {
      body = await readBody(req, this.#maxBodyBytes, this.#requestTimeoutMs, controller.signal);
    } catch (error) {
      record.inFlight.delete(controller);
      res.off('close', onResClose);
      if (res.writableEnded || res.destroyed) return;
      if (controller.signal.aborted || !record.active) {
        sendJSON(res, 410, { error: 'Route revoked.' }, true);
      } else if (error instanceof BodyTooLargeError) {
        sendJSON(res, 413, { error: 'Request body too large.' }, true);
      } else if (error instanceof BodyTimeoutError) {
        sendJSON(res, 408, { error: 'Request body timeout.' }, true);
      } else {
        sendJSON(res, 400, { error: 'Unable to read request body.' }, true);
      }
      return;
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(body) as unknown;
    } catch {
      record.inFlight.delete(controller);
      res.off('close', onResClose);
      sendJSON(res, 400, jsonRpcError(null, -32700, 'Parse error'));
      return;
    }

    try {
      const response = await record.dispatcher.handle(parsed, controller.signal);
      record.inFlight.delete(controller);
      res.off('close', onResClose);
      if (!record.active || controller.signal.aborted) {
        sendJSON(res, 410, jsonRpcError(extractRequestId(parsed), -32001, 'MCP route revoked'), true);
        return;
      }
      if (response === undefined) {
        sendJSON(res, 202);
        return;
      }
      sendJSON(res, 200, response);
    } catch {
      record.inFlight.delete(controller);
      res.off('close', onResClose);
      sendJSON(res, 500, jsonRpcError(extractRequestId(parsed), -32603, 'Internal MCP error'), true);
    }
  }
}

export function toACPHttpMcpServer(route: LoopbackMCPRoute, name = TEACHING_MCP_SERVER_NAME): McpServer {
  return {
    type: 'http',
    name,
    url: route.url,
    headers: Object.entries(route.headers).map(([headerName, value]) => ({ name: headerName, value })),
  };
}
