import type { ChildProcess } from 'node:child_process';
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { brotliDecompressSync } from 'node:zlib';

import { GrindError } from '../../contracts/errors';
import { abortError, pdfSizeError } from '../../core/documents/errors';
import type { TimerHandle } from '../../core/documents/timers';
import { cancelTimer, scheduleTimer } from '../../core/documents/timers';
import type { PdfEngine, PdfExtractFailure, PdfExtractOptions, PdfExtractOutcome, PdfExtractSuccess, PdfPlateOutcome, PdfReadSource, PdfTrouble } from '../../core/documents/types';
import {
  MAX_PDF_BYTES,
  PDF_DRAW_TIMEOUT_MS,
  PDF_IDLE_TIMEOUT_MS,
  PDF_READER_HEAP_MB,
} from '../../core/documents/types';
import type { Mark } from '../../core/model/book/outline';
import type { BookPage } from '../../core/model/book/types';
import type { ReaderReply, ReaderSource, ReaderTask } from './pdfProtocol';

/** Whitelist of environment variables passed to the PDF child process. Secrets are never forwarded. */
export function pdfChildEnvironment(compileCacheDir?: string): Record<string, string> {
  const env: Record<string, string> = { ELECTRON_RUN_AS_NODE: '1' };
  for (const name of ['SystemRoot', 'windir', 'TEMP', 'TMP', 'TMPDIR', 'LANG', 'LC_ALL'] as const) {
    const value = process.env[name];
    if (value) env[name] = value;
  }
  if (compileCacheDir) env.NODE_COMPILE_CACHE = compileCacheDir;
  return env;
}

export function materializePdfReader(source: string, hash?: string, cacheRoot?: string): { readonly readerPath: string; readonly cacheDir: string } {
  const digest = hash ?? createHash('sha256').update(source).digest('hex');
  const root = cacheRoot ?? join(tmpdir(), 'obsidsh-grind-pdf-runtime');
  const cacheDir = join(root, digest.slice(0, 16));
  mkdirSync(cacheDir, { recursive: true, mode: 0o700 });
  const readerPath = join(cacheDir, 'pdf-reader.mjs');
  const currentHash = existsSync(readerPath) ? createHash('sha256').update(readFileSync(readerPath)).digest('hex') : '';
  if (currentHash !== digest) {
    const tmp = join(cacheDir, `reader-${String(process.pid)}.tmp`);
    writeFileSync(tmp, source, { mode: 0o600 });
    renameSync(tmp, readerPath);
  }
  return { readerPath, cacheDir };
}

export function decodePdfReaderBundle(brotliBase64: string): string {
  return brotliDecompressSync(Buffer.from(brotliBase64, 'base64')).toString('utf8');
}

export interface PdfSubprocessReaderOptions {
  readonly readerPath?: string;
  readonly readerSource?: string;
  readonly readerSourceBrotliBase64?: string;
  readonly cacheRoot?: string;
  readonly heapMb?: number;
  readonly idleTimeoutMs?: number;
  readonly drawTimeoutMs?: number;
  readonly nodePath?: string;
}

type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;

interface ActiveJob {
  readonly id: number;
  readonly op: ReaderTask['op'];
  readonly pages: BookPage[];
  marks: readonly Mark[];
  labels: readonly string[] | null;
  total: number;
  opened: boolean;
  timer: ReturnType<typeof scheduleTimer>;
  readonly signal?: AbortSignal;
  readonly onAbort: () => void;
  readonly onMessage: (msg: ReaderReply) => void;
  readonly finish: (outcome: unknown, error?: Error) => void;
  callbacks: Promise<unknown>;
}

export class PdfSubprocessReader implements PdfEngine {
  private child: ChildProcess | null = null;
  private active: ActiveJob | null = null;
  private queue: Promise<unknown> = Promise.resolve();
  private nextId = 1;
  private disposed = false;
  private readonly ioDir: string;
  private readonly compileCacheDir: string;
  private readonly readerPath: string;
  private readonly childEnv: Record<string, string>;
  private readonly keepAliveTimers = new Set<TimerHandle>();
  private readonly heapMb: number;
  private readonly idleTimeoutMs: number;
  private readonly drawTimeoutMs: number;
  private readonly nodePath: string;
  /** Exposed read-only for diagnostics/tests (no secrets). */
  lastChildPid: number | undefined;

  constructor(options: PdfSubprocessReaderOptions = {}) {
    if (options.readerSource !== undefined || options.readerSourceBrotliBase64 !== undefined) {
      const source = options.readerSource ?? decodePdfReaderBundle(options.readerSourceBrotliBase64!);
      const mat = materializePdfReader(source, undefined, options.cacheRoot);
      this.readerPath = mat.readerPath;
    } else if (options.readerPath) {
      this.readerPath = options.readerPath;
    } else {
      throw new GrindError('validation', 'PdfSubprocessReader 需要 readerPath 或内嵌的 readerSource');
    }
    this.ioDir = mkdtempSync(join(tmpdir(), 'grind-pdf-io-'));
    this.compileCacheDir = mkdtempSync(join(tmpdir(), 'grind-pdf-compile-'));
    this.childEnv = pdfChildEnvironment(this.compileCacheDir);
    this.heapMb = options.heapMb ?? PDF_READER_HEAP_MB;
    this.idleTimeoutMs = options.idleTimeoutMs ?? PDF_IDLE_TIMEOUT_MS;
    this.drawTimeoutMs = options.drawTimeoutMs ?? PDF_DRAW_TIMEOUT_MS;
    this.nodePath = options.nodePath ?? process.execPath;
  }

  private spawnChild(): ChildProcess {
    const child = spawn(this.nodePath, [`--max-old-space-size=${String(this.heapMb)}`, this.readerPath], {
      env: this.childEnv,
      stdio: ['ignore', 'ignore', 'ignore', 'ipc'],
      serialization: 'advanced',
      windowsHide: true,
    });
    child.on('error', () => undefined);
    child.on('message', (raw: unknown) => {
      const msg = raw as ReaderReply | null;
      if (!msg || typeof msg !== 'object' || !('id' in msg)) return;
      const job = this.active;
      if (!job || msg.id !== job.id) return;
      this.touchJob(job);
      job.onMessage(msg);
    });
    child.once('exit', (code, signal) => {
      if (this.child === child) this.child = null;
      const job = this.active;
      if (job) {
        const trouble: PdfTrouble = signal || (code ?? 0) > 100 ? 'heavy' : 'unread';
        this.failActiveJob(job, trouble);
      }
    });
    this.child = child;
    this.lastChildPid = child.pid;
    return child;
  }

  private touchJob(job: ActiveJob): void {
    if (this.active !== job) return;
    cancelTimer(job.timer);
    const ms = job.op === 'extract' ? this.idleTimeoutMs : this.drawTimeoutMs;
    job.timer = scheduleTimer(() => {
      if (this.active !== job) return;
      this.killChild();
      this.failActiveJob(job, 'heavy');
    }, ms);
  }

  private killChild(): void {
    const child = this.child;
    this.child = null;
    if (child) {
      try {
        child.kill('SIGKILL');
      } catch {
        // Already exited.
      }
    }
  }

  private failActiveJob(job: ActiveJob, trouble: PdfTrouble): void {
    if (this.active !== job) return;
    this.cleanupJob(job);
    const failure: PdfExtractFailure = {
      ok: false,
      trouble,
      ...(job.pages.length > 0 ? { partialPages: [...job.pages], total: job.total, marks: job.marks, labels: job.labels } : {}),
    };
    if (job.op === 'extract') job.finish(failure);
    else job.finish(undefined, new Error(`pdf subprocess failed: ${trouble}`));
  }

  private cleanupJob(job: ActiveJob): void {
    cancelTimer(job.timer);
    if (this.active === job) this.active = null;
    if (job.signal) job.signal.removeEventListener('abort', job.onAbort);
  }

  private runExclusive<T>(work: () => Promise<T>): Promise<T> {
    const next = this.queue.catch(() => undefined).then(work);
    this.queue = next.catch(() => undefined);
    return next;
  }

  private tempInputPath(): string {
    return join(this.ioDir, `input-${String(this.nextId)}-${String(Date.now())}.pdf`);
  }

  private toReaderSource(source: PdfReadSource, cleanup: string[]): ReaderSource {
    if (source.filePath) return { file: source.filePath };
    const bytes = source.bytes;
    if (!bytes) throw new GrindError('validation', '缺少 PDF 数据');
    if (bytes.byteLength > MAX_PDF_BYTES) throw pdfSizeError(bytes.byteLength, MAX_PDF_BYTES);
    if (bytes.byteLength > 4 * 1024 * 1024) {
      const file = this.tempInputPath();
      writeFileSync(file, bytes, { mode: 0o600 });
      cleanup.push(file);
      return { file };
    }
    return { data: new Uint8Array(bytes) };
  }

  private sendJob(task: DistributiveOmit<ReaderTask, 'id'>, options: { readonly signal?: AbortSignal; readonly onPage?: (page: BookPage, pageNumber: number) => void | Promise<void> } = {}): Promise<unknown> {
    if (this.disposed) return Promise.reject(abortError());
    if (options.signal?.aborted) return Promise.reject(abortError(options.signal.reason));

    return new Promise<unknown>((resolve, reject) => {
      const id = this.nextId++;
      const child = this.child && this.child.exitCode === null && this.child.signalCode === null ? this.child : this.spawnChild();
      let settled = false;
      const finish = (outcome: unknown, error?: Error): void => {
        if (settled) return;
        settled = true;
        job.callbacks.then(
          () => {
            if (error) reject(error);
            else resolve(outcome);
          },
          (cbError: unknown) => reject(cbError instanceof Error ? cbError : new Error(String(cbError))),
        );
      };
      const onAbort = (): void => {
        if (this.active !== job || settled) return;
        this.killChild();
        this.cleanupJob(job);
        reject(abortError(options.signal?.reason));
      };
      const timeoutMs = task.op === 'extract' ? this.idleTimeoutMs : this.drawTimeoutMs;
      const job: ActiveJob = {
        id,
        op: task.op,
        pages: [],
        marks: [],
        labels: null,
        total: 0,
        opened: false,
        timer: scheduleTimer(() => {
          if (this.active !== job) return;
          this.killChild();
          this.failActiveJob(job, 'heavy');
        }, timeoutMs),
        ...(options.signal ? { signal: options.signal } : {}),
        onAbort,
        finish,
        callbacks: Promise.resolve(),
        onMessage: (msg) => {
          if (msg.type === 'opened') {
            job.opened = true;
            job.total = msg.total;
            job.marks = msg.marks;
            job.labels = msg.labels;
          } else if (msg.type === 'page') {
            job.pages.push(msg.page);
            if (options.onPage) {
              const cb = options.onPage;
              job.callbacks = job.callbacks.then(() => cb(msg.page, msg.pageNo));
            }
          } else if (msg.type === 'done') {
            this.cleanupJob(job);
            this.armIdleShutdown(child);
            const success: PdfExtractSuccess = {
              ok: true,
              pages: job.pages,
              marks: msg.result.marks,
              labels: msg.result.labels,
              total: msg.result.total,
              ...(msg.result.stopped ? { stopped: true } : {}),
            };
            finish(success);
          } else if (msg.type === 'error') {
            if (task.op === 'extract') {
              this.cleanupJob(job);
              this.armIdleShutdown(child);
              finish({
                ok: false,
                trouble: msg.trouble,
                ...(job.pages.length > 0 ? { partialPages: [...job.pages], total: msg.total ?? job.total, marks: msg.marks ?? job.marks, labels: msg.labels ?? job.labels } : {}),
              } satisfies PdfExtractFailure);
            } else {
              this.killChild();
              this.cleanupJob(job);
              finish(undefined, new Error(`pdf ${task.op} error: ${msg.trouble}`));
            }
          } else if (msg.type === 'plates') {
            this.cleanupJob(job);
            this.armIdleShutdown(child);
            finish(msg.plates);
          } else if (msg.type === 'bytes') {
            this.cleanupJob(job);
            this.armIdleShutdown(child);
            finish(msg.bytes);
          }
        },
      };

      this.active = job;
      if (options.signal) options.signal.addEventListener('abort', onAbort, { once: true });
      try {
        child.send({ ...task, id }, (error) => {
          if (error && this.active === job) {
            this.killChild();
            if (task.op === 'extract') this.failActiveJob(job, 'unread');
            else {
              this.cleanupJob(job);
              reject(error);
            }
          }
        });
      } catch (error) {
        this.killChild();
        if (task.op === 'extract') this.failActiveJob(job, 'unread');
        else {
          this.cleanupJob(job);
          reject(error instanceof Error ? error : new Error(String(error)));
        }
      }
    });
  }

  private armIdleShutdown(child: ChildProcess): void {
    const timer = scheduleTimer(() => {
      this.keepAliveTimers.delete(timer);
      if (this.child === child && !this.active) this.killChild();
    }, 30_000);
    this.keepAliveTimers.add(timer);
  }

  private async prepareSource(source: PdfReadSource, cleanup: string[]): Promise<ReaderSource> {
    if (source.filePath && !existsSync(source.filePath)) throw new GrindError('not_found', `PDF 文件不存在：${source.filePath}`);
    return this.toReaderSource(source, cleanup);
  }

  private cleanupFiles(paths: readonly string[]): void {
    for (const file of paths) {
      try {
        unlinkSync(file);
      } catch {
        // Already removed.
      }
    }
  }

  extract(source: PdfReadSource, options: PdfExtractOptions = {}): Promise<PdfExtractOutcome> {
    return this.runExclusive(async () => {
      if (options.signal?.aborted) throw abortError(options.signal.reason);
      const cleanup: string[] = [];
      try {
        const input = await this.prepareSource(source, cleanup);
        const task = { op: 'extract' as const, source: input, ...(options.pages ? { pages: options.pages } : {}) };
        return await this.sendJob(task, {
          ...(options.signal ? { signal: options.signal } : {}),
          ...(options.onPage ? { onPage: options.onPage } : {}),
        }) as PdfExtractOutcome;
      } finally {
        this.cleanupFiles(cleanup);
      }
    });
  }

  renderPlates(source: PdfReadSource, pages: readonly number[], longEdge = 1754, signal?: AbortSignal): Promise<PdfPlateOutcome> {
    return this.runExclusive(async () => {
      const cleanup: string[] = [];
      try {
        const input = await this.prepareSource(source, cleanup);
        const raw = (await this.sendJob({ op: 'plates', source: input, pages, longEdge }, { ...(signal ? { signal } : {}) })) as {
          pngs: readonly (readonly [number, Uint8Array])[];
          rough: readonly (readonly [number, Uint8Array])[];
          rest: readonly number[];
          subPdf?: Uint8Array;
        };
        return {
          plates: new Map(raw.pngs.map(([no, png]) => [no, new Uint8Array(png)])),
          rough: new Map(raw.rough.map(([no, png]) => [no, new Uint8Array(png)])),
          rest: raw.rest,
          ...(raw.subPdf ? { subPdf: new Uint8Array(raw.subPdf) } : {}),
        };
      } finally {
        this.cleanupFiles(cleanup);
      }
    });
  }

  extractSubPdf(source: PdfReadSource, pages: readonly number[], signal?: AbortSignal): Promise<Uint8Array> {
    return this.runExclusive(async () => {
      const cleanup: string[] = [];
      try {
        const input = await this.prepareSource(source, cleanup);
        const bytes = (await this.sendJob({ op: 'extractSubPdf', source: input, pages }, { ...(signal ? { signal } : {}) })) as Uint8Array;
        return new Uint8Array(bytes);
      } finally {
        this.cleanupFiles(cleanup);
      }
    });
  }

  merge(pdfs: readonly Uint8Array[], signal?: AbortSignal): Promise<Uint8Array> {
    return this.runExclusive(async () => {
      const total = pdfs.reduce((sum, p) => sum + p.byteLength, 0);
      if (total > MAX_PDF_BYTES) throw pdfSizeError(total, MAX_PDF_BYTES);
      const datas = pdfs.map((p) => new Uint8Array(p));
      const bytes = (await this.sendJob({ op: 'merge', datas }, { ...(signal ? { signal } : {}) })) as Uint8Array;
      return new Uint8Array(bytes);
    });
  }

  activeChildPid(): number | undefined {
    return this.child && this.child.exitCode === null && this.child.signalCode === null ? this.child.pid : undefined;
  }

  async dispose(): Promise<void> {
    if (this.disposed) return;
    this.disposed = true;
    for (const timer of this.keepAliveTimers) cancelTimer(timer);
    this.keepAliveTimers.clear();
    const child = this.child;
    const active = this.active;
    if (active) {
      this.cleanupJob(active);
      if (active.op === 'extract') active.finish({ ok: false, trouble: 'unread', partialPages: [...active.pages] } satisfies PdfExtractFailure);
      else active.finish(undefined, abortError());
    }
    this.killChild();
    if (child && child.exitCode === null && child.signalCode === null) {
      await new Promise<void>((resolve) => {
        const timer = scheduleTimer(resolve, 1000);
        child.once('exit', () => {
          cancelTimer(timer);
          resolve();
        });
      });
    }
    await this.queue.catch(() => undefined);
    rmSync(this.ioDir, { recursive: true, force: true });
    rmSync(this.compileCacheDir, { recursive: true, force: true });
  }
}
