import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';

import type { App, Component } from 'obsidian';
import { TFile } from 'obsidian';
import { PDF_READER_BROTLI_BASE64 } from 'virtual:grind-pdf-reader';

import type { SecretStorageLike } from '../acp/providers';
import { GrindError } from '../contracts/errors';
import type { GrindEventBus } from '../contracts/events';
import { asCourseId } from '../contracts/ids';
import { assertOutsideVault, createDesktopStoragePaths } from '../contracts/paths';
import type { GrindSettings } from '../contracts/settings';
import type { CourseLearningModule } from '../core/course';
import type { DesktopDocumentPipeline } from '../core/documents/pipeline';
import type { PdfEngine } from '../core/documents/types';
import { ExportService, importCoursePackage } from '../core/export';
import { isSafeDataImage } from '../core/export/security';
import type { PictureLibrary } from '../core/lecture';
import type { LibraryShelf } from '../core/library';
import { migrateDshHistory } from '../core/migration';
import type { DshMigrationReport } from '../core/migration/types';
import type { ClipAction, ExamAction, Locale, PageAction } from '../core/model/lecture/types';
import { chosenVoice, silentVoice, type Voice as CoreVoice } from '../core/voice/playback';
import type { VoiceSuite } from '../core/voice/suite';
import { DesktopVoiceSuite, type DesktopVoiceSuiteOptions } from '../platform/audio';
import { createDesktopDocumentBackend, type CreateDesktopDocumentOptions } from '../platform/documents';
import type { VaultRepositories } from '../platform/vault';
import type { DocumentRenderPort, RetellRenderPort } from '../views/board/ports';
import { createExporterShareHandlers, type SharePanelHandlers } from '../views/share';
import { createEl } from '../views/shared/dom';
import { SpokenRetellComponent } from '../views/voice';
import type { Voice as WhiteboardVoice } from '../whiteboard';

function createUnavailablePdfEngine(): PdfEngine {
  const unsupported = (): never => {
    throw new GrindError('unsupported_capability', '当前测试环境未内嵌 PDF reader（生产构建 main.js 已内嵌）');
  };
  return {
    extract: () => Promise.resolve(unsupported()),
    renderPlates: () => Promise.resolve({ plates: new Map(), rest: [] }),
    extractSubPdf: () => Promise.resolve(unsupported()),
    merge: () => Promise.resolve(unsupported()),
    dispose: () => Promise.resolve(),
  };
}

export interface RuntimeDocumentBackendOptions {
  readonly app: App;
  readonly repos: VaultRepositories;
  readonly shelf: LibraryShelf;
  readonly root: string;
  readonly now?: (() => Date) | undefined;
  readonly override?: CreateDesktopDocumentOptions | undefined;
}

export function createRuntimeDocumentBackend(options: RuntimeDocumentBackendOptions): DesktopDocumentPipeline {
  const { app, repos, shelf, root, now, override } = options;
  const embeddedBrotli = PDF_READER_BROTLI_BASE64;
  const hasPdfConfig =
    override?.pdf !== undefined ||
    override?.readerSource !== undefined ||
    override?.readerSourceBrotliBase64 !== undefined ||
    override?.readerPath !== undefined ||
    embeddedBrotli.length > 0;

  return createDesktopDocumentBackend({
    binaryAssets: repos.binaries,
    vaultPrefix: root,
    books: shelf.repository,
    readSourceBytes: async (sourcePath) => {
      const entry = app.vault.getAbstractFileByPath(sourcePath);
      if (!(entry instanceof TFile)) {
        throw new GrindError('not_found', `Vault 中不存在资料文件：${sourcePath}`);
      }
      const vault = app.vault as App['vault'] & { readBinary?: (file: TFile) => Promise<ArrayBuffer> };
      if (typeof vault.readBinary === 'function') {
        return new Uint8Array(await vault.readBinary(entry));
      }
      return new TextEncoder().encode(await app.vault.read(entry));
    },
    ...(now ? { now } : {}),
    ...(embeddedBrotli.length > 0 && !override?.pdf && !override?.readerSource && !override?.readerPath
      ? { readerSourceBrotliBase64: () => embeddedBrotli }
      : {}),
    ...(!hasPdfConfig ? { pdf: createUnavailablePdfEngine() } : {}),
    ...(override ?? {}),
  });
}

function appendDocumentImage(
  container: HTMLElement,
  data: Uint8Array | string,
  mimeType: string,
  alt: string,
  owner: Component,
): boolean {
  const doc = container.ownerDocument;
  let src: string | undefined;
  if (typeof data === 'string') {
    if (!isSafeDataImage(data)) return false;
    src = data;
  } else if (data.byteLength > 0 && typeof URL.createObjectURL === 'function') {
    const copy = new Uint8Array(data.byteLength);
    copy.set(data);
    const blob = new Blob([copy], { type: mimeType || 'image/png' });
    const objectUrl = URL.createObjectURL(blob);
    owner.register(() => URL.revokeObjectURL(objectUrl));
    src = objectUrl;
  }
  if (!src) return false;
  const img = createEl(
    'img',
    {
      className: 'dsh-grind-wb-doc-img',
      attrs: { src, alt, loading: 'lazy' },
    },
    doc,
  );
  container.appendChild(img);
  return true;
}

function appendDocumentTextFallback(container: HTMLElement, text: string): void {
  const trimmed = text.trim();
  if (!trimmed) return;
  const doc = container.ownerDocument;
  const pre = createEl(
    'pre',
    {
      className: 'dsh-grind-wb-doc-text',
      text: trimmed.slice(0, 1600),
    },
    doc,
  );
  container.appendChild(pre);
}

export function createDocumentRenderPort(
  shelf: LibraryShelf,
  documentBackend?: DesktopDocumentPipeline,
): DocumentRenderPort {
  return async (container: HTMLElement, action: PageAction | ExamAction | ClipAction, owner: Component): Promise<void> => {
    let alive = true;
    owner.register(() => {
      alive = false;
    });
    const bookId = action.book;
    if (!bookId) return;
    const alt = action.label ?? action.type;

    if (action.type === 'clip' && documentBackend) {
      const clip = await documentBackend.renderClipping(bookId, action).catch(() => undefined);
      if (!alive) return;
      if (clip && appendDocumentImage(container, clip.png, clip.mimeType, alt, owner)) return;
    }

    if (action.type === 'exam' && documentBackend && action.cuts && action.cuts.length > 0) {
      let renderedAny = false;
      for (const cut of action.cuts) {
        const pageImage = await shelf.renderPageImage(bookId, cut.page).catch(() => undefined);
        if (!alive) return;
        if (pageImage && appendDocumentImage(container, pageImage.data, pageImage.mimeType, `${alt} p.${String(cut.page)}`, owner)) {
          renderedAny = true;
        }
      }
      if (renderedAny) return;
    }

    const pageNo =
      action.type === 'page'
        ? action.page
        : action.type === 'clip' && action.page
          ? action.page
          : action.type === 'exam' && action.cuts?.[0]?.page
            ? action.cuts[0].page
            : 1;

    const image = await shelf.renderPageImage(bookId, pageNo).catch(() => undefined);
    if (!alive) return;
    if (image && appendDocumentImage(container, image.data, image.mimeType, alt, owner)) return;

    const text = await shelf.readPageText(bookId, pageNo).catch(() => '');
    if (!alive) return;
    appendDocumentTextFallback(container, text);
  };
}

export function defaultDesktopAppSupportDir(): string {
  if (process.platform === 'darwin') return join(homedir(), 'Library', 'Application Support');
  if (process.platform === 'win32') return process.env.APPDATA ?? join(homedir(), 'AppData', 'Roaming');
  return process.env.XDG_DATA_HOME ?? join(homedir(), '.local', 'share');
}

function resolveSafeVoiceSupportDir(vaultBaseDir: string, preferred?: string, customDir?: string): { appSupportDir: string; customStorageDir?: string } {
  const candidateBase = preferred ?? defaultDesktopAppSupportDir();
  const safeVault = vaultBaseDir.trim() || join(tmpdir(), 'obsidsh-grind-virtual-vault');
  try {
    const paths = createDesktopStoragePaths(candidateBase, customDir);
    assertOutsideVault(paths.ttsDir, safeVault);
    return { appSupportDir: candidateBase, ...(customDir ? { customStorageDir: customDir } : {}) };
  } catch {
    return { appSupportDir: join(tmpdir(), 'obsidsh-grind-support') };
  }
}

export interface RuntimeVoiceSuiteOptions {
  readonly vaultBaseDir: string;
  readonly getSettings: () => GrindSettings;
  readonly secretStorage: SecretStorageLike | undefined;
  readonly appSupportDir?: string | undefined;
  readonly override?: Partial<DesktopVoiceSuiteOptions> | undefined;
}

export function createRuntimeVoiceSuite(options: RuntimeVoiceSuiteOptions): DesktopVoiceSuite {
  const settings = options.getSettings();
  const safeVault = options.vaultBaseDir.trim() || join(tmpdir(), 'obsidsh-grind-virtual-vault');
  const resolved = resolveSafeVoiceSupportDir(safeVault, options.appSupportDir, settings.externalStorageDir || undefined);
  return new DesktopVoiceSuite({
    appSupportDir: resolved.appSupportDir,
    vaultBaseDir: safeVault,
    ...(resolved.customStorageDir ? { customStorageDir: resolved.customStorageDir } : {}),
    secretStorage: options.secretStorage,
    locale: settings.locale,
    ...options.override,
  });
}

export function createWhiteboardVoiceAdapter(voiceSuite: VoiceSuite, getLocale: () => Locale): WhiteboardVoice {
  let activeStop: (() => void) | undefined;
  let activeVoice: CoreVoice | undefined;

  const stopCurrent = (): void => {
    const stop = activeStop;
    activeStop = undefined;
    stop?.();
    activeVoice?.dispose?.();
    activeVoice = undefined;
  };

  return {
    silent: false,
    speak(text, opts) {
      stopCurrent();
      let cancelled = false;
      let fallbackStop: (() => void) | undefined;
      const choice = voiceSuite.prefs.voice;
      void chosenVoice(
        getLocale(),
        choice,
        () => {
          opts.onFail();
        },
        { speech: voiceSuite.speech },
      )
        .then((resolved) => {
          if (cancelled) {
            resolved?.dispose?.();
            return;
          }
          if (!resolved) {
            fallbackStop = silentVoice.speak(text, {
              rate: opts.rate,
              from: opts.from,
              onStart: () => opts.onStart(),
              onProgress: (index) => opts.onProgress(index),
              onEnd: () => opts.onEnd(),
              onFail: () => opts.onFail(),
            });
            activeStop = fallbackStop;
            return;
          }
          activeVoice = resolved;
          activeStop = resolved.speak(text, {
            rate: opts.rate,
            from: opts.from,
            onStart: () => opts.onStart(),
            onProgress: (index) => opts.onProgress(index),
            onEnd: () => {
              activeStop = undefined;
              opts.onEnd();
            },
            onFail: () => {
              activeStop = undefined;
              opts.onFail();
              opts.onEnd();
            },
          });
        })
        .catch(() => {
          if (cancelled) return;
          opts.onFail();
          opts.onEnd();
        });

      return () => {
        cancelled = true;
        fallbackStop?.();
        stopCurrent();
      };
    },
  };
}

export function createSpokenRetellPort(voiceSuite: VoiceSuite): RetellRenderPort {
  return (container, context) => {
    const session = voiceSuite.createRetellSession({
      lectureServiceTell: context.tell,
      initialView: context.view,
    });
    const component = new SpokenRetellComponent({
      containerEl: container,
      session,
      locale: context.locale,
      subscribeLecture: context.subscribeLecture,
      pickBoardSpot: context.pickBoardSpot,
    });
    context.owner.addChild(component);
    return () => {
      context.owner.removeChild(component);
      component.dispose();
    };
  };
}

export interface RuntimeExportServiceOptions {
  readonly app: App;
  readonly module: CourseLearningModule;
  readonly repos: VaultRepositories;
  readonly shelf: LibraryShelf;
  readonly pictures?: PictureLibrary | undefined;
  readonly now?: (() => Date) | undefined;
}

export function createRuntimeExportService(options: RuntimeExportServiceOptions): ExportService {
  return new ExportService({
    vault: options.app.vault,
    courses: {
      detail: (courseId, signal) => options.module.store.needDetail(asCourseId(courseId), signal),
    },
    lectures: options.repos.lectures,
    jots: options.repos.jots,
    ...(options.pictures ? { pictures: options.pictures } : {}),
    binaries: options.repos.binaries,
    paths: options.repos.paths,
    pages: {
      page: async (bookId, pageNo) => (await options.shelf.getPage(bookId, pageNo).catch(() => null)) ?? undefined,
      picture: async (bookId, pageNo) => {
        const img = await options.shelf.renderPageImage(bookId, pageNo).catch(() => undefined);
        if (!img || typeof img.data === 'string') return undefined;
        return img.data;
      },
    },
    ...(options.now ? { now: options.now } : {}),
  });
}

export interface RuntimeShareHandlersOptions {
  readonly app: App;
  readonly exportService: ExportService;
  readonly repos: VaultRepositories;
  readonly root: string;
  readonly events: GrindEventBus;
  readonly now?: (() => Date) | undefined;
  readonly onCourseImported?: ((courseId: string) => void) | undefined;
}

export function defaultDshHomeDir(): string {
  return join(homedir(), '.dsh');
}

export function createRuntimeShareHandlers(options: RuntimeShareHandlersOptions): {
  readonly handlers: SharePanelHandlers;
  readonly migrateDsh: (sourceDir?: string) => Promise<DshMigrationReport>;
} {
  const base = createExporterShareHandlers(options.exportService);

  const migrateDsh = async (sourceDir?: string): Promise<DshMigrationReport> => {
    const resolvedDir = sourceDir?.trim() || defaultDshHomeDir();
    const report = await migrateDshHistory({
      sourceDir: resolvedDir,
      vault: options.app.vault,
      repositories: {
        courses: options.repos.courses,
        quizzes: options.repos.quizzes,
        lectures: options.repos.lectures,
        standaloneLectures: options.repos.standaloneLectures,
        jots: options.repos.jots,
        study: options.repos.study,
        activity: options.repos.activity,
        recall: options.repos.recall,
        goals: options.repos.goals,
        sessionLinks: options.repos.sessionLinks,
        conceptMaps: options.repos.conceptMaps,
        probes: options.repos.probes,
        blueprints: options.repos.blueprints,
        library: options.repos.library,
        binaries: options.repos.binaries,
      },
      binaries: options.repos.binaries,
      root: options.root,
      paths: options.repos.paths,
      ...(options.now ? { now: options.now } : {}),
    });
    if (report.imported.courses > 0 || report.imported.studyRecords > 0) {
      options.events.emit('course:updated', { courseId: asCourseId('dsh-migration'), revision: 1, source: 'controller' });
    }
    if (report.imported.recallCards > 0) {
      options.events.emit('recall:updated', { revision: report.imported.recallCards });
    }
    return report;
  };

  const handlers: SharePanelHandlers = {
    ...base,
    importCoursePackage: async (pkg) => {
      const imported = await importCoursePackage(pkg, {
        repositories: { courses: options.repos.courses, study: options.repos.study },
        ...(options.now ? { now: options.now } : {}),
      });
      options.events.emit('course:updated', { courseId: imported.courseId, revision: 1, source: 'controller' });
      options.onCourseImported?.(imported.courseId);
      return imported;
    },
    migrateDsh,
  };

  return { handlers, migrateDsh };
}
