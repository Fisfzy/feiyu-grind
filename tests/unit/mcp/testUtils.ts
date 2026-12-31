import { type IncomingHttpHeaders,request as httpRequest } from 'node:http';
import type { Readable } from 'node:stream';

export interface HttpResult {
  readonly status: number;
  readonly text: string;
  readonly json: unknown;
  readonly headers: IncomingHttpHeaders;
}

export interface HttpPostOptions {
  readonly url: string;
  readonly headers?: Record<string, string>;
  readonly body?: string | Buffer;
  readonly chunks?: readonly Buffer[];
  readonly chunkDelayMs?: number;
  readonly method?: string;
  readonly timeoutMs?: number;
}

export function httpPost(options: HttpPostOptions): Promise<HttpResult> {
  return new Promise((resolve, reject) => {
    const target = new URL(options.url);
    const payload = options.body === undefined ? Buffer.from('') : Buffer.isBuffer(options.body) ? options.body : Buffer.from(options.body);
    const headers: Record<string, string | number> = { ...options.headers };
    if (options.chunks === undefined && headers['Content-Length'] === undefined && headers['content-length'] === undefined) {
      headers['Content-Length'] = payload.byteLength;
    }
    const req = httpRequest(
      {
        hostname: target.hostname,
        port: target.port,
        path: `${target.pathname}${target.search}`,
        method: options.method ?? 'POST',
        headers,
        agent: false,
        timeout: options.timeoutMs ?? 5_000,
      },
      (res) => {
        const parts: Buffer[] = [];
        res.on('data', (part: Buffer) => parts.push(Buffer.from(part)));
        res.on('end', () => {
          const text = Buffer.concat(parts).toString('utf8');
          let json: unknown;
          try {
            json = text.length > 0 ? (JSON.parse(text) as unknown) : undefined;
          } catch {
            json = undefined;
          }
          resolve({ status: res.statusCode ?? 0, text, json, headers: res.headers });
        });
      },
    );
    req.on('timeout', () => req.destroy(new Error('client request timeout')));
    req.on('error', reject);
    const chunks = options.chunks;
    if (chunks) {
      void (async () => {
        for (const chunk of chunks) {
          req.write(chunk);
          if (options.chunkDelayMs) await new Promise((r) => setTimeout(r, options.chunkDelayMs));
        }
        req.end();
      })().catch((error: unknown) => req.destroy(error instanceof Error ? error : new Error(String(error))));
    } else {
      req.end(payload);
    }
  });
}

export async function tryHttpPost(options: HttpPostOptions): Promise<{ ok: true; result: HttpResult } | { ok: false; error: unknown }> {
  try {
    return { ok: true, result: await httpPost(options) };
  } catch (error) {
    return { ok: false, error };
  }
}

export function deferred<T = void>() {
  let resolve!: (value: T | PromiseLike<T>) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

export async function waitFor(condition: () => boolean, timeoutMs = 3_000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (!condition()) {
    if (Date.now() > deadline) throw new Error('Timed out waiting for condition');
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
}

export class StdoutLineReader {
  readonly #lines: string[] = [];
  readonly #waiters: Array<(line: string) => void> = [];
  #partial = '';
  #received = '';
  #count = 0;

  constructor(stream: Readable) {
    stream.setEncoding('utf8');
    stream.on('data', (chunk: string) => {
      this.#received += chunk;
      this.#partial += chunk;
      let index = this.#partial.indexOf('\n');
      while (index >= 0) {
        const line = this.#partial.slice(0, index);
        this.#partial = this.#partial.slice(index + 1);
        this.#count += 1;
        const waiter = this.#waiters.shift();
        if (waiter) waiter(line);
        else this.#lines.push(line);
        index = this.#partial.indexOf('\n');
      }
    });
  }

  received(): string {
    return this.#received;
  }

  get lineCount(): number {
    return this.#count;
  }

  next(timeoutMs = 5_000): Promise<Record<string, unknown>> {
    const buffered = this.#lines.shift();
    const promise = buffered !== undefined
      ? Promise.resolve(buffered)
      : new Promise<string>((resolve) => {
          const timer = setTimeout(() => {
            const index = this.#waiters.indexOf(waiter);
            if (index >= 0) this.#waiters.splice(index, 1);
            resolve('{"timeout":true}');
          }, timeoutMs);
          const waiter = (line: string) => {
            clearTimeout(timer);
            resolve(line);
          };
          this.#waiters.push(waiter);
        });
    return promise.then((line) => JSON.parse(line) as Record<string, unknown>);
  }

  async expectNoNewLine(withinMs = 150): Promise<boolean> {
    const before = this.#count;
    await new Promise((resolve) => setTimeout(resolve, withinMs));
    return this.#count === before;
  }
}
