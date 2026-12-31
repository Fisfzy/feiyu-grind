import { GrindError } from '../../contracts/errors';
import { assertOcrConfirmed } from '../library/documents';
import type { LibraryBook, OcrPageText, OcrResult } from '../library/types';
import { alignLines } from '../model/book/align';
import { inkRows } from '../model/book/ink';
import type { Book, BookPage, PageLine, Reader,ReadTrouble, ReadWays } from '../model/book/types';
import type { Span } from '../model/book/types';
import { mergeSpans } from '../model/book/types';
import { artifactKeys } from './artifacts';
import { abortError } from './errors';
import { applyRecognizedToBook, recognizedPage, scannedLines, tidy } from './ocrText';
import { analyzeContent } from './outline';
import { cancelTimer, scheduleTimer } from './timers';
import type {
  ArtifactStore,
  ImageOpsPort,
  ModelOcrPort,
  OcrProgressState,
  OcrRunRequest,
  StoredDocumentMeta,
  SystemOcrPort,
  VaultBookRepository,
} from './types';
import { OcrReadError } from './types';

const MODEL_BATCH_CONCURRENCY = 3;
const MAC_BATCH = 6;
const SAVE_RETRIES = 4;

export interface PdfFileHandle {
  readonly path: string;
  readonly cleanup?: () => Promise<void>;
}

export interface OcrServiceDeps {
  readonly store: ArtifactStore;
  readonly imageOps: ImageOpsPort;
  readonly modelOcr?: ModelOcrPort | undefined;
  readonly systemOcr?: SystemOcrPort | undefined;
  readonly renderPagePng: (bookId: string, page: number, signal?: AbortSignal) => Promise<Uint8Array | undefined>;
  readonly resolvePdfFile?: ((bookId: string) => Promise<PdfFileHandle | undefined>) | undefined;
  readonly books?: VaultBookRepository | undefined;
  readonly canDraw?: (() => boolean) | undefined;
  readonly concurrency?: number | undefined;
  readonly now?: (() => Date) | undefined;
  readonly modelTimeoutMs?: number | undefined;
  readonly retryDelaysMs?: readonly number[] | undefined;
}

export type OcrRunOutcome = OcrResult & { readonly trouble?: ReadTrouble };

type LearnedEntry = { readonly lines: readonly PageLine[]; readonly turn?: 0 | 90 | 180 | 270 | undefined };

function troubleGrindError(trouble: ReadTrouble): GrindError {
  switch (trouble) {
    case 'no-key':
      return new GrindError('unauthorized', '模型凭证未配置或已失效，OCR 已停止；已识别的页面已保留', { details: { reason: 'ocr-no-key', trouble } });
    case 'no-balance':
      return new GrindError('service_unavailable', '模型额度不足，OCR 已停止；已识别的页面已保留，不会重复扣费', { details: { reason: 'ocr-no-balance', trouble } });
    case 'busy':
      return new GrindError('service_unavailable', '模型服务繁忙，OCR 已暂停；稍后继续不会重认已完成页面', { details: { reason: 'ocr-busy', trouble, retryable: true } });
    case 'cannot-see':
      return new GrindError('unsupported_capability', '所选模型不支持图像输入，未继续发送页面图片', { details: { reason: 'cannot-see', trouble } });
    case 'no-picture':
      return new GrindError('service_unavailable', '无法渲染扫描页图像供识别，OCR 已停止', { details: { reason: 'no-picture', trouble } });
    case 'faint':
      return new GrindError('validation', '识别出的文字过少，可能不是清晰的书页扫描件；已保留识别结果供检查', { details: { reason: 'ocr-faint', trouble } });
    case 'failed':
      return new GrindError('service_unavailable', '模型 OCR 失败，已停止继续消耗额度；已识别页面已保存，可重新继续', {
        details: { reason: 'ocr-failed', trouble, retryable: true },
      });
  }
}

function toReadTrouble(error: unknown): ReadTrouble {
  if (error instanceof GrindError && typeof error.details?.trouble === 'string') {
    const t = error.details.trouble;
    if (['no-key', 'no-balance', 'busy', 'cannot-see', 'no-picture', 'faint', 'failed'].includes(t)) return t as ReadTrouble;
  }
  if (error && typeof error === 'object' && 'trouble' in error) {
    const t = (error as { trouble?: unknown }).trouble;
    if (typeof t === 'string' && ['no-key', 'no-balance', 'busy', 'cannot-see', 'no-picture', 'faint', 'failed'].includes(t)) return t as ReadTrouble;
  }
  const code = (error as { code?: unknown } | null)?.code;
  if (typeof code === 'string') {
    if (code === 'QUOTA' || code === 'ACCOUNT_QUOTA') return 'no-balance';
    if (code === 'RATE_LIMIT') return 'busy';
    if (/CREDENTIAL|^AUTH$|SIGN_IN|TOKEN_INVALID|NO_ADAPTER/.test(code)) return 'no-key';
    if (/UNSUPPORTED/.test(code)) return 'cannot-see';
  }
  return 'failed';
}

export function withTimeout<T>(fn: (signal: AbortSignal) => Promise<T>, outer: AbortSignal, ms: number, onTimeout: () => Error): Promise<T> {
  const controller = new AbortController();
  const signal = AbortSignal.any([outer, controller.signal]);
  return new Promise<T>((resolve, reject) => {
    const timer = scheduleTimer(() => {
      controller.abort();
      reject(onTimeout());
    }, ms);
    const onAbort = (): void => {
      cancelTimer(timer);
      reject(abortError(outer.reason));
    };
    if (outer.aborted) onAbort();
    else outer.addEventListener('abort', onAbort, { once: true });
    fn(signal).then(
      (value) => {
        cancelTimer(timer);
        outer.removeEventListener('abort', onAbort);
        resolve(value);
      },
      (error: unknown) => {
        cancelTimer(timer);
        outer.removeEventListener('abort', onAbort);
        reject(error instanceof Error ? error : new Error(String(error)));
      },
    );
  });
}

export class DocumentOcrService {
  private readonly jobs = new Map<string, AbortController>();
  private readonly saveChains = new Map<string, Promise<unknown>>();
  private disposed = false;

  constructor(private readonly deps: OcrServiceDeps) {}

  async ways(): Promise<ReadWays> {
    const choices = this.deps.modelOcr ? await this.deps.modelOcr.choices() : { others: [] };
    const draws = this.deps.canDraw ? this.deps.canDraw() : true;
    return {
      ...(choices.chosen ? { chosen: choices.chosen } : {}),
      others: choices.others,
      draws,
      mac: Boolean(this.deps.systemOcr?.ready()),
    };
  }

  cancel(bookId: string): void {
    this.jobs.get(bookId)?.abort();
  }

  dispose(): void {
    this.disposed = true;
    for (const controller of this.jobs.values()) controller.abort();
    this.jobs.clear();
  }

  private nowIso(): string {
    return (this.deps.now ?? (() => new Date()))().toISOString();
  }

  private async loadRepoBook(bookId: string): Promise<Book | undefined> {
    if (!this.deps.books) return undefined;
    const snap = await this.deps.books.loadBook(bookId).catch(() => null);
    return snap?.value;
  }

  private enqueueSave<T>(bookId: string, work: () => Promise<T>): Promise<T> {
    const prev = this.saveChains.get(bookId) ?? Promise.resolve();
    const next = prev.catch(() => undefined).then(work);
    this.saveChains.set(bookId, next.catch(() => undefined));
    return next;
  }

  private async persistLearned(bookId: string, learned: ReadonlyMap<number, LearnedEntry>, images: ReadonlyMap<number, Uint8Array>, by: string): Promise<number[]> {
    if (learned.size === 0) return [];
    return this.enqueueSave(bookId, async () => {
      const { store } = this.deps;
      const state = await store.readJson<OcrProgressState>(artifactKeys.ocrState(bookId));
      const done = new Set<number>(state?.done ?? []);

      // 1) Persist per-page payloads before advancing progress markers.
      for (const [no, entry] of learned.entries()) {
        const png = images.get(no);
        if (png) await store.writeBinary(artifactKeys.pageImage(bookId, no), png);
        const existing = await store.readJson<BookPage>(artifactKeys.pageText(bookId, no));
        const base: BookPage = existing && existing.w > 0 ? existing : { w: 595, h: 842, lines: [] };
        await store.writeJson(artifactKeys.pageText(bookId, no), recognizedPage(base, entry.lines, entry.turn ?? 0));
      }

      // 2) Persist into Vault book repository with optimistic revision retries.
      if (this.deps.books) {
        try {
          for (let attempt = 0; attempt < SAVE_RETRIES; attempt += 1) {
          const bookSnap = await this.deps.books.loadBook(bookId);
          const textSnap = await this.deps.books.loadBookText(bookId);
          const basePages: BookPage[] = textSnap ? [...textSnap.value] : [];
          const meta = await store.readJson<StoredDocumentMeta>(artifactKeys.meta(bookId));
          const total = Math.max(basePages.length, meta?.pages ?? 0);
          while (basePages.length < total) {
            const idx = basePages.length + 1;
            basePages.push((await store.readJson<BookPage>(artifactKeys.pageText(bookId, idx))) ?? { w: 595, h: 842, lines: [] });
          }
          const baseBook: LibraryBook = (bookSnap?.value ?? ({
            v: 1,
            id: bookId,
            name: meta?.name ?? bookId,
            kind: meta?.kind ?? 'pdf',
            pages: total,
            chapters: [],
            blank: meta?.blank ?? [],
            tall: meta?.tall ?? 1.414,
            addedAt: this.nowIso(),
          } satisfies Book)) as LibraryBook;
          const patch = applyRecognizedToBook(
            { ...baseBook, pages: total, ...(baseBook.scan ? {} : { scan: { all: meta?.scanAll ?? meta?.blank ?? [], todo: meta?.scanAll ?? meta?.blank ?? [] } }) },
            basePages,
            learned,
            by,
          );
          try {
            if (textSnap) await this.deps.books.saveBookText(bookId, patch.pages, textSnap.revision);
            else await this.deps.books.saveBookText(bookId, patch.pages, null);
            if (bookSnap) await this.deps.books.saveBook(bookId, patch.book, bookSnap.revision);
            break;
          } catch (error) {
              if (!GrindError.is(error) || error.code !== 'revision_conflict' || attempt === SAVE_RETRIES - 1) throw error;
            }
          }
        } catch {
          // Store per-page payloads remain authoritative; retry still skips pages already learned in store.
        }
      }

      for (const no of learned.keys()) done.add(no);
      const nextState: OcrProgressState = { done: [...done].sort((a, b) => a - b), by, updatedAt: this.nowIso() };
      await store.writeJson(artifactKeys.ocrState(bookId), nextState);
      return [...done].sort((a, b) => a - b);
    });
  }

  private async settleOutline(bookId: string, by: string): Promise<void> {
    if (!this.deps.books) return;
    try {
      const bookSnap = await this.deps.books.loadBook(bookId);
      if (!bookSnap) return;
      const book = bookSnap.value;
      if (book.index) return;
      const meta = await this.deps.store.readJson<StoredDocumentMeta>(artifactKeys.meta(bookId));
      const textSnap = await this.deps.books.loadBookText(bookId);
      const pages: BookPage[] = textSnap ? [...textSnap.value] : [];
      const known = analyzeContent({
        pages,
        marks: meta?.marks ?? [],
        labels: meta?.labels ?? null,
        kind: book.kind,
        name: book.name,
        total: book.pages,
        fallbackSpan: 0,
      });
      const nextBook: LibraryBook = {
        ...book,
        chapters: known.chapters.length > 0 ? known.chapters : book.chapters,
        blank: book.blank,
        ...(book.scan
          ? { scan: { all: book.scan.all, todo: book.scan.todo, by } }
          : book.blank.length > 0
            ? { scan: { all: book.blank, todo: book.blank, by } }
            : {}),
      };
      await this.deps.books.saveBook(bookId, nextBook, bookSnap.revision).catch(() => undefined);
    } catch {
      // Outline refresh is best-effort; page texts and scan.todo are already persisted.
    }
  }

  private async computeRemaining(bookId: string, scanAll: readonly number[], done: ReadonlySet<number>, requested: readonly number[]): Promise<number[]> {
    const repoBook = await this.loadRepoBook(bookId);
    if (repoBook?.scan) return [...repoBook.scan.todo].sort((a, b) => a - b);
    const universe = scanAll.length > 0 ? scanAll : requested;
    return [...new Set(universe)].filter((no) => !done.has(no)).sort((a, b) => a - b);
  }

  private async resolveEngine(request: OcrRunRequest): Promise<
    | { readonly mode: 'mac'; readonly label: string }
    | { readonly mode: 'model'; readonly label: string; readonly reader: Reader }
  > {
    const engine = request.confirmation.engine?.trim();
    const macReady = Boolean(this.deps.systemOcr?.ready());
    if (engine === 'mac' || engine === 'Mac') {
      if (!this.deps.systemOcr || !macReady) {
        throw new GrindError('unsupported_capability', '这台电脑不支持系统离线 OCR（仅 macOS 提供）', {
          details: { reason: 'mac-ocr-unavailable' },
        });
      }
      return { mode: 'mac', label: 'Mac' };
    }

    const port = this.deps.modelOcr;
    if (!port) {
      throw new GrindError('unsupported_capability', '未配置视觉模型 OCR 引擎；如在 Mac 上可选择系统离线 OCR', {
        details: { reason: 'model-ocr-unavailable', alternatives: { models: [], mac: macReady } },
      });
    }
    const choices = await port.choices();
    const alternatives = { models: choices.others, mac: macReady };
    const keyOf = (r: { readonly provider: string; readonly model: string }): string => `${r.provider}/${r.model}`;
    const known = [...(choices.chosen ? [choices.chosen] : []), ...choices.others];

    let reader: Reader | undefined;
    let sees: boolean | undefined;
    if (request.reader) {
      reader = request.reader;
      const match = known.find((r) => r.provider === reader!.provider && r.model === reader!.model);
      if (match && 'sees' in match) sees = (match as Reader & { sees: boolean }).sees;
      else if (match) sees = true;
      else if (port.supportsImage) sees = await port.supportsImage(reader);
    } else if (engine && engine !== 'model') {
      reader = known.find((r) => keyOf(r) === engine || r.model === engine || r.name === engine);
      if (!reader) {
        throw new GrindError('validation', `找不到确认的 OCR 模型「${engine}」，未发起识别请求`, {
          details: { reason: 'unknown-ocr-model', alternatives },
        });
      }
      if ('sees' in reader) sees = (reader as Reader & { sees: boolean }).sees;
      else sees = choices.others.some((r) => keyOf(r) === keyOf(reader!)) ? true : undefined;
      if (sees === undefined && port.supportsImage) sees = await port.supportsImage(reader);
    } else {
      const chosen = choices.chosen;
      if (!chosen) {
        throw new GrindError('unsupported_capability', '当前未选择可用模型；请选择一个视觉模型或 Mac 系统离线识别，未发起任何请求', {
          details: { reason: 'no-vision-model', alternatives },
        });
      }
      reader = { provider: chosen.provider, model: chosen.model, name: chosen.name };
      sees = chosen.sees;
    }

    if (sees === false) {
      throw new GrindError('unsupported_capability', `所选模型「${reader.name}」不支持看图（图像输入），未发送任何页面；请改用下列视觉模型或系统离线 OCR`, {
        details: { reason: 'model-cannot-see', alternatives },
      });
    }
    return { mode: 'model', label: reader.name || reader.model, reader };
  }

  private async readModelWithRetry(
    reader: Reader,
    png: Uint8Array,
    page: { readonly no: number; readonly of: number; readonly name: string },
    signal: AbortSignal,
  ): Promise<Awaited<ReturnType<ModelOcrPort['readPage']>>> {
    const port = this.deps.modelOcr!;
    const timeoutMs = this.deps.modelTimeoutMs ?? 100_000;
    const delays = this.deps.retryDelaysMs ?? [2000, 7000];
    let refused = false;
    for (let attempt = 0; ; attempt += 1) {
      if (signal.aborted) throw abortError(signal.reason);
      try {
        return await withTimeout((s) => port.readPage(reader, png, page, s), signal, timeoutMs, () => new Error('model ocr timeout'));
      } catch (error) {
        if (signal.aborted) throw abortError(signal.reason);
        const trouble = toReadTrouble(error);
        const wait = delays[attempt];
        if (trouble === 'cannot-see') throw new GrindError('unsupported_capability', '模型不支持图像输入', { details: { trouble: 'cannot-see' } });
        if (trouble === 'busy' || trouble === 'failed') {
          if (wait === undefined) throw error;
          refused ||= trouble === 'failed';
          await new Promise<void>((resolve) => {
            const timer = scheduleTimer(done, Math.max(0, wait));
            signal.addEventListener('abort', done, { once: true });
            function done(): void {
              cancelTimer(timer);
              signal.removeEventListener('abort', done);
              resolve();
            }
          });
          if (signal.aborted) throw abortError(signal.reason);
          continue;
        }
        if (refused) throw error;
        throw error;
      }
    }
  }

  async recognize(request: OcrRunRequest): Promise<OcrRunOutcome> {
    if (this.disposed) throw abortError();
    assertOcrConfirmed(request.confirmation);
    if (request.signal?.aborted) throw abortError(request.signal.reason);

    const chosenEngine = await this.resolveEngine(request);
    const { bookId } = request;
    const meta = await this.deps.store.readJson<StoredDocumentMeta>(artifactKeys.meta(bookId));
    const repoBook = await this.loadRepoBook(bookId);
    const totalPages = meta?.pages ?? repoBook?.pages ?? 0;
    const state = await this.deps.store.readJson<OcrProgressState>(artifactKeys.ocrState(bookId));
    const doneSet = new Set<number>(state?.done ?? []);
    if (repoBook?.scan) for (const no of repoBook.scan.all) if (!repoBook.scan.todo.includes(no)) doneSet.add(no);

    const scanAll = meta?.scanAll ?? repoBook?.scan?.all ?? meta?.blank ?? repoBook?.blank ?? [];
    const requestedRaw = request.confirmation.pageNumbers && request.confirmation.pageNumbers.length > 0
      ? request.confirmation.pageNumbers
      : scanAll.length > 0
        ? scanAll
        : totalPages > 0
          ? Array.from({ length: totalPages }, (_, i) => i + 1)
          : [];
    const requested = [...new Set(requestedRaw)]
      .filter((no) => Number.isSafeInteger(no) && no >= 1 && (totalPages === 0 || no <= totalPages))
      .sort((a, b) => a - b);
    const wanted = requested.filter((no) => !doneSet.has(no));

    if (wanted.length === 0) {
      const doneAfter = (await this.deps.store.readJson<OcrProgressState>(artifactKeys.ocrState(bookId)))?.done ?? [];
      const remaining = await this.computeRemaining(bookId, scanAll, new Set(doneAfter), requested);
      return { pages: [], remainingTodo: remaining, engine: chosenEngine.label };
    }

    const previousJob = this.jobs.get(bookId);
    previousJob?.abort();
    const job = new AbortController();
    this.jobs.set(bookId, job);
    const outer = request.signal ? AbortSignal.any([request.signal, job.signal]) : job.signal;

    const results: OcrPageText[] = [];
    let trouble: ReadTrouble | undefined;
    const going = (): boolean => !outer.aborted && trouble === undefined && !this.disposed;
    const maxPages = totalPages || Math.max(...wanted);
    const name = meta?.name ?? repoBook?.name ?? 'document';

    try {
      if (chosenEngine.mode === 'mac') {
        if (!this.deps.systemOcr || !this.deps.resolvePdfFile) throw new GrindError('unsupported_capability', '系统 OCR 不可用');
        const file = await this.deps.resolvePdfFile(bookId);
        if (!file) throw new GrindError('service_unavailable', '找不到原始 PDF 文件供系统 OCR 读取', { details: { reason: 'no-pdf-file' } });
        try {
          for (let at = 0; at < wanted.length && going(); at += MAC_BATCH) {
            const batch = wanted.slice(at, at + MAC_BATCH);
            let seen: ReadonlyMap<number, readonly PageLine[]> = new Map();
            try {
              seen = await this.deps.systemOcr.readPdfFile(file.path, batch, outer);
            } catch (error) {
              if (outer.aborted) break;
              void error;
            }
            if (!going()) break;
            const learned = new Map<number, LearnedEntry>();
            const texts: OcrPageText[] = [];
            for (const no of batch) {
              const lines = scannedLines(seen.get(no) ?? []);
              learned.set(no, { lines });
              texts.push({ page: no, text: lines.map((l) => l.runs.map(([, , t]) => t).join('')).join('\n'), ...(lines.some((l) => l.loose) ? { loose: true } : {}) });
            }
            await this.persistLearned(bookId, learned, new Map(), chosenEngine.label);
            results.push(...texts);
          }
        } finally {
          await file.cleanup?.().catch(() => undefined);
        }
      } else {
        const reader = chosenEngine.reader;
        let cursor = 0;
        const concurrency = Math.max(1, Math.min(6, this.deps.concurrency ?? MODEL_BATCH_CONCURRENCY));
        const worker = async (): Promise<void> => {
          while (cursor < wanted.length && going()) {
            const index = cursor;
            cursor += 1;
            const no = wanted[index]!;
            try {
              let png = await this.deps.renderPagePng(bookId, no, outer);
              if (!png) {
                if (index === 0) throw new OcrReadError('no-picture');
                const empty: LearnedEntry = { lines: [] };
                await this.persistLearned(bookId, new Map([[no, empty]]), new Map(), chosenEngine.label);
                results.push({ page: no, text: '', loose: true });
                continue;
              }
              let seen = await this.readModelWithRetry(reader, png, { no, of: maxPages, name }, outer);
              if (!going() && outer.aborted) break;
              let appliedTurn: 0 | 90 | 180 | 270 = 0;
              if (seen.turn !== 0) {
                const turned = this.deps.imageOps.turnedPng(png, seen.turn);
                if (turned) {
                  png = turned;
                  appliedTurn = seen.turn;
                  seen = await this.readModelWithRetry(reader, png, { no, of: maxPages, name }, outer);
                }
              }
              if (outer.aborted) break;
              const gray = this.deps.imageOps.grayOf(png);
              const aligned = alignLines(seen.lines.map(tidy), gray ? inkRows(gray) : []);
              const safeLines = aligned.sure ? aligned.lines : aligned.lines.map((line) => ({ ...line, loose: true as const }));
              const entry: LearnedEntry = { lines: safeLines, ...(appliedTurn !== 0 ? { turn: appliedTurn } : {}) };
              await this.persistLearned(bookId, new Map([[no, entry]]), new Map([[no, png]]), chosenEngine.label);
              results.push({
                page: no,
                text: safeLines.map((l) => l.runs.map(([, , t]) => t).join('')).join('\n'),
                ...(safeLines.some((l) => l.loose) ? { loose: true } : {}),
              });
              if (outer.aborted) break;
            } catch (error) {
              if (outer.aborted || GrindError.is(error) && error.code === 'cancelled') break;
              trouble ??= toReadTrouble(error);
              return;
            }
          }
        };
        await Promise.all(Array.from({ length: concurrency }, worker));
      }

    } finally {
      await this.settleOutline(bookId, chosenEngine.label);
      if (this.jobs.get(bookId) === job) this.jobs.delete(bookId);
    }

    results.sort((a, b) => a.page - b.page);
    const doneState = await this.deps.store.readJson<OcrProgressState>(artifactKeys.ocrState(bookId));
    const finalDone = new Set<number>(doneState?.done ?? []);
    for (const r of results) finalDone.add(r.page);
    const remainingTodo = await this.computeRemaining(bookId, scanAll, finalDone, requested);

    if (results.length === 0 && trouble && !outer.aborted) {
      throw troubleGrindError(trouble);
    }
    return {
      pages: results,
      remainingTodo,
      engine: chosenEngine.label,
      ...(trouble !== undefined ? { trouble } : {}),
    };
  }
}

export function picksToPageNumbers(picks: readonly Span[], total: number): number[] {
  const merged = mergeSpans(picks);
  const out: number[] = [];
  for (const [a, b] of merged) for (let no = Math.max(1, a); no <= Math.min(total, b); no += 1) out.push(no);
  return out;
}
