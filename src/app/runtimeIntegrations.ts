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
import { type GrindSettings,isLocalWhisperUrl } from '../contracts/settings';
import type { CourseLearningModule } from '../core/course';
import { cutToPixelRect, groupCutsByPage, pngDimensions } from '../core/documents/crop';
import type { DesktopDocumentPipeline } from '../core/documents/pipeline';
import type { PdfEngine } from '../core/documents/types';
import { ExportService, importCoursePackage } from '../core/export';
import { isSafeDataImage } from '../core/export/security';
import type { PictureLibrary } from '../core/lecture';
import type { LibraryShelf } from '../core/library';
import { migrateDshHistory } from '../core/migration';
import type { DshMigratedSettings,DshMigrationReport } from '../core/migration/types';
import type { ClipAction, ExamAction, Locale, PageAction } from '../core/model/lecture/types';
import { TtsConfigSchema } from '../core/model/tts';
import type { GptSovitsConfig, OpenAiTtsEndpoint, OpenAiTtsVoice } from '../core/model/tts-types';
import { isSecretExtraField } from '../core/voice/configStore';
import { LocalWhisperHttpProvider } from '../core/voice/localWhisper';
import type { RemoteStatus } from '../core/voice/playback';
import { chosenVoice, silentVoice, type Voice as CoreVoice, warmVoices } from '../core/voice/playback';
import type { VoiceSuite } from '../core/voice/suite';
import { DesktopVoiceSuite, type DesktopVoiceSuiteOptions, isLoopbackBaseUrl } from '../platform/audio';
import { createDesktopDocumentBackend, type CreateDesktopDocumentOptions } from '../platform/documents';
import { cropPng } from '../platform/documents/png';
import type { VaultRepositories } from '../platform/vault';
import type { DocumentRenderPort, RetellRenderPort } from '../views/board/ports';
import { createExporterShareHandlers, type SharePanelHandlers } from '../views/share';
import { createEl } from '../views/shared/dom';
import { SpokenRetellComponent } from '../views/voice';
import { troubleMessageForKey } from '../views/voice/copy';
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
      className: 'feiyu-grind-wb-doc-img',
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
      className: 'feiyu-grind-wb-doc-text',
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
      for (const { page, cuts } of groupCutsByPage(action.cuts)) {
        const image = await shelf.renderPageImage(bookId, page).catch(() => undefined);
        if (!alive) return;
        if (!image) continue;
        const label = `${alt} p.${page}`;
        const png = typeof image.data === 'string' ? undefined : image.data;
        const size = png && pngDimensions(png);
        const pieces: Uint8Array[] = [];
        if (png && size) {
          for (const cut of cuts) {
            const rect = cutToPixelRect(cut, size.w, size.h);
            if (!rect) break;
            try {
              const piece = cropPng(png, rect);
              if (!piece) break;
              pieces.push(piece);
            } catch {
              break;
            }
          }
        }
        // A fallback page covers every cut on it, including any that failed to decode.
        if (pieces.length === cuts.length) {
          for (const piece of pieces) {
            if (appendDocumentImage(container, piece, 'image/png', label, owner)) renderedAny = true;
          }
        } else if (appendDocumentImage(container, image.data, image.mimeType, label, owner)) {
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
  const safeVault = vaultBaseDir.trim() || join(tmpdir(), 'feiyu-grind-virtual-vault');
  try {
    const paths = createDesktopStoragePaths(candidateBase, customDir);
    assertOutsideVault(paths.ttsDir, safeVault);
    return { appSupportDir: candidateBase, ...(customDir ? { customStorageDir: customDir } : {}) };
  } catch {
    return { appSupportDir: join(tmpdir(), 'feiyu-grind-support') };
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
  const safeVault = options.vaultBaseDir.trim() || join(tmpdir(), 'feiyu-grind-virtual-vault');
  const resolved = resolveSafeVoiceSupportDir(safeVault, options.appSupportDir, settings.externalStorageDir || undefined);
  const configured = options.getSettings().localWhisperUrl.trim();
  const fromEnvironment = process.env.GRIND_LOCAL_WHISPER_URL?.trim() ?? '';
  const baseUrl = configured || fromEnvironment;
  const localAsrProvider = options.override?.localAsrProvider ??
    (baseUrl && isLocalWhisperUrl(baseUrl) && isLoopbackBaseUrl(baseUrl)
      ? new LocalWhisperHttpProvider({ baseUrl, transport: options.override?.transport })
      : undefined);
  return new DesktopVoiceSuite({
    localAsrProvider,
    appSupportDir: resolved.appSupportDir,
    vaultBaseDir: safeVault,
    ...(resolved.customStorageDir ? { customStorageDir: resolved.customStorageDir } : {}),
    secretStorage: options.secretStorage,
    locale: settings.locale,
    ...options.override,
  });
}

/** Re-read the non-secret setting and update the running ASR provider in place. */
export function refreshRuntimeLocalWhisper(suite: VoiceSuite, settings: GrindSettings, transport?: DesktopVoiceSuiteOptions['transport']): void {
  const configured = settings.localWhisperUrl.trim();
  const fromEnvironment = process.env.GRIND_LOCAL_WHISPER_URL?.trim() ?? '';
  const baseUrl = configured || fromEnvironment;
  if (!baseUrl || !isLocalWhisperUrl(baseUrl) || !isLoopbackBaseUrl(baseUrl)) {
    suite.refreshLocalWhisper('');
    return;
  }
  suite.refreshLocalWhisper(baseUrl, transport);
}

export interface WhiteboardVoiceObserver {
  readonly onTrouble?: ((message: string, problem: string) => void) | undefined;
  readonly onStatus?: ((status: RemoteStatus) => void) | undefined;
}

export interface WhiteboardVoiceAdapter extends WhiteboardVoice {
  readonly invalidate: () => void;
  readonly setObserver: (observer?: WhiteboardVoiceObserver) => void;
  readonly dispose: () => void;
}

export function createWhiteboardVoiceAdapter(
  voiceSuite: VoiceSuite,
  getLocale: () => Locale,
): WhiteboardVoiceAdapter {
  let cached: { locale: Locale; choice: string; version: number; voice: Promise<CoreVoice> } | undefined;
  let resolvedPrefetchCount: number | undefined;
  let resolvedSilent = false;
  let observer: WhiteboardVoiceObserver | undefined;
  let cancel: (() => void) | undefined;
  let disposed = false;

  const release = () => {
    cancel?.();
    void cached?.voice.then((voice) => voice.dispose?.()).catch(() => undefined);
    cached = undefined;
    resolvedPrefetchCount = undefined;
    resolvedSilent = false;
  };
  const unsubscribeSuite = voiceSuite.subscribe(() => release());
  const stopWarm = warmVoices(() => {
    if (resolvedSilent && !disposed) release();
  });
  const resolve = () => {
    const locale = getLocale();
    const choice = voiceSuite.prefs.voice;
    const version = voiceSuite.version;
    if (cached?.locale === locale && cached.choice === choice && cached.version === version) return cached.voice;
    release();
    const voice = chosenVoice(
      locale,
      choice,
      (problem, detail) => {
        observer?.onTrouble?.(troubleMessageForKey(locale, problem, detail), problem);
      },
      {
        speech: voiceSuite.speech,
        onStatus: (status) => {
          observer?.onStatus?.(status);
        },
      },
    ).then((result) => {
      const next = result ?? silentVoice;
      if (cached?.voice === voice) {
        resolvedPrefetchCount = next.prefetchCount;
        resolvedSilent = next.silent;
      }
      return next;
    });
    cached = { locale, choice, version, voice };
    void voice.catch(() => { if (cached?.voice === voice) cached = undefined; });
    return voice;
  };

  return {
    silent: false,
    get prefetchCount(): number | undefined {
      return resolvedPrefetchCount;
    },
    invalidate() {
      release();
    },
    setObserver(next) {
      observer = next;
    },
    prepare(texts) {
      if (disposed) return;
      const pending = resolve();
      void pending.then((voice) => {
        if (cached?.voice === pending) voice.prepare?.(texts);
      }).catch(() => undefined);
    },
    prefetch(texts) {
      if (disposed) return;
      const pending = resolve();
      void pending.then((voice) => {
        if (cached?.voice === pending) {
          if (voice.prefetch) voice.prefetch(texts);
          else voice.prepare?.(texts);
        }
      }).catch(() => undefined);
    },
    async prewarm() {
      if (disposed) return;
      try {
        const pending = resolve();
        const voice = await pending;
        if (cached?.voice === pending) await (voice.prewarm ?? voice.warmUp)?.();
      } catch {
        // Best-effort background startup; real playback surfaces failures.
      }
    },
    async warmUp() {
      if (disposed) return;
      try {
        const pending = resolve();
        const voice = await pending;
        if (cached?.voice === pending) await (voice.warmUp ?? voice.prewarm)?.();
      } catch {
        // Best-effort background startup; real playback surfaces failures.
      }
    },
    markWarmed() {
      if (disposed) return;
      const pending = resolve();
      void pending.then((voice) => {
        if (cached?.voice === pending) voice.markWarmed?.();
      }).catch(() => undefined);
    },
    speak(text, opts) {
      if (disposed) return () => undefined;
      cancel?.();
      const pending = resolve();
      let stop: (() => void) | undefined;
      const finish = (callback?: () => void) => {
        if (cancel !== abort) return;
        cancel = undefined;
        callback?.();
      };
      const abort = () => finish(stop);
      cancel = abort;
      void pending.then((voice) => {
        if (cancel !== abort) return;
        stop = voice.speak(text, {
          ...opts,
          onStart: () => { if (cancel === abort) opts.onStart(); },
          onProgress: (index) => { if (cancel === abort) opts.onProgress(index); },
          onEnd: () => finish(opts.onEnd),
          onFail: () => finish(opts.onFail),
        });
      }).catch(() => finish(opts.onFail));
      return abort;
    },
    dispose() {
      disposed = true;
      observer = undefined;
      unsubscribeSuite();
      stopWarm();
      release();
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
      ...(context.subscribeRunning && { subscribeRunning: context.subscribeRunning }),
      ...(context.requestBoardSpot && { requestBoardSpot: context.requestBoardSpot }),
      ...(context.locateAt && { locateAt: context.locateAt }),
      ...(context.onCoveredChange && { onCoveredChange: context.onCoveredChange }),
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
  readonly shelf: LibraryShelf;
  readonly onCourseImported?: ((courseId: string) => void | Promise<void>) | undefined;
  /** Optional host callback for non-voice settings such as picturesEnabled and ownModel. */
  readonly applyMigratedSettings?: ((settings: DshMigratedSettings) => void | Promise<void>) | undefined;
  /** Optional voice suite used to merge non-secret migrated TTS settings. */
  readonly voiceSuite?: VoiceSuite | undefined;
}

export function defaultDshHomeDir(): string {
  return join(homedir(), '.dsh');
}

function directoryPicker(): SharePanelHandlers['pickDshDirectory'] {
  type Dialog = {
    showOpenDialog(options: { properties: string[] }): Promise<{ canceled: boolean; filePaths: string[] }>;
  };
  try {
    const host = window as Window & { require?: (module: string) => { remote?: { dialog?: Dialog }; dialog?: Dialog } };
    const electron = host.require?.('electron');
    const dialog = electron?.remote?.dialog ?? electron?.dialog;
    if (dialog) return async () => {
      const result = await dialog.showOpenDialog({ properties: ['openDirectory'] });
      return result.canceled ? undefined : result.filePaths[0];
    };
  } catch {
    // The text field remains available without Electron's remote dialog.
  }
  return undefined;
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
    if (options.applyMigratedSettings) await options.applyMigratedSettings(report.settings);
    if (options.voiceSuite && report.settings.tts) await applyMigratedTtsSettings(options.voiceSuite, report.settings.tts);
    if (report.imported.courses > 0) {
      for (const id of new Set(Object.values(report.courseIdMap))) await options.onCourseImported?.(id);
    }
    if (report.imported.courses > 0 || report.imported.studyRecords > 0) {
      options.events.emit('course:updated', { courseId: asCourseId('dsh-migration'), revision: 1, source: 'controller' });
    }
    if (report.imported.recallCards > 0) {
      options.events.emit('recall:updated', { revision: report.imported.recallCards });
    }
    return report;
  };

  const pickDshDirectory = directoryPicker();
  const handlers: SharePanelHandlers = {
    ...base,
    ...(pickDshDirectory && { pickDshDirectory }),
    importCoursePackage: async (pkg) => {
      const imported = await importCoursePackage(pkg, {
        repositories: { courses: options.repos.courses, study: options.repos.study },
        shelf: () => options.shelf.listBooks(),
        ...(options.now ? { now: options.now } : {}),
      });
      options.events.emit('course:updated', { courseId: imported.courseId, revision: 1, source: 'controller' });
      await options.onCourseImported?.(imported.courseId);
      return imported;
    },
    migrateDsh,
  };

  return { handlers, migrateDsh };
}

/** Backwards-compatible name used by migration callers in the upstream app. */
export const createShareMigrationHandlers = createRuntimeShareHandlers;

export async function applyMigratedTtsSettings(suite: VoiceSuite, raw: unknown): Promise<void> {
  const parsed = TtsConfigSchema.safeParse(raw);
  if (!parsed.success) return;
  const incoming = parsed.data;
  const current = suite.store.config;
  const defaults = TtsConfigSchema.parse({});
  const gpt = incoming.gptsovits;
  const currentGpt = current.gptsovits;
  const patch: Partial<Omit<GptSovitsConfig, 'voices' | 'apiKey'>> = {};
  const use = <K extends keyof typeof patch>(key: K, value: (typeof patch)[K], fallback: (typeof patch)[K]): void => {
    const existing = currentGpt[key] as (typeof patch)[K];
    if ((existing === fallback || (typeof existing === 'string' && existing.trim() === '')) && value !== fallback && value !== undefined) patch[key] = value;
  };
  use('enabled', gpt.enabled, defaults.gptsovits.enabled);
  use('mode', gpt.mode, defaults.gptsovits.mode);
  use('baseUrl', gpt.baseUrl, defaults.gptsovits.baseUrl);
  use('installDir', gpt.installDir, defaults.gptsovits.installDir);
  use('command', gpt.command, defaults.gptsovits.command);
  use('version', gpt.version, defaults.gptsovits.version);
  use('device', gpt.device, defaults.gptsovits.device);
  use('mirror', gpt.mirror, defaults.gptsovits.mirror);
  use('pipMirror', gpt.pipMirror, defaults.gptsovits.pipMirror);
  use('repoUrl', gpt.repoUrl, defaults.gptsovits.repoUrl);
  use('repoBranch', gpt.repoBranch, defaults.gptsovits.repoBranch);
  use('idleMinutes', gpt.idleMinutes, defaults.gptsovits.idleMinutes);
  if (Object.keys(patch).length > 0) await suite.store.updateGptSovits(patch);
  for (const voice of gpt.voices) {
    const existing = currentGpt.voices.find((one) => one.id === voice.id);
    if (existing) continue;
    await suite.store.upsertGptSovitsVoice({ ...voice });
  }
  for (const endpoint of incoming.openai) {
    const existing = current.openai.find((one) => one.id === endpoint.id);
    const merged = existing ? mergeEndpoint(existing, endpoint) : stripMigratedEndpointSecrets(endpoint);
    if (!existing || JSON.stringify(existing) !== JSON.stringify(merged)) await suite.store.upsertOpenAiEndpoint(merged);
  }
  suite.notifyChanged();
}

function stripMigratedEndpointSecrets(endpoint: OpenAiTtsEndpoint): OpenAiTtsEndpoint {
  const withoutKey = { ...endpoint };
  delete withoutKey.apiKey;
  const extra = Object.fromEntries(Object.entries(endpoint.extra ?? {}).filter(([key]) => !isSecretExtraField(key)));
  return { ...withoutKey, ...(Object.keys(extra).length > 0 ? { extra } : {}) };
}

function mergeEndpoint(existing: OpenAiTtsEndpoint, incoming: OpenAiTtsEndpoint): OpenAiTtsEndpoint {
  const clean = stripMigratedEndpointSecrets(incoming);
  const extra = { ...(existing.extra ?? {}) };
  for (const [key, value] of Object.entries(clean.extra ?? {})) if (!extra[key]?.trim()) extra[key] = value;
  const voices: OpenAiTtsVoice[] = [...existing.voices];
  for (const voice of clean.voices) {
    const at = voices.findIndex((one) => one.id === voice.id);
    if (at < 0) voices.push(voice);
  }
  return {
    ...existing,
    ...(existing.name.trim() ? {} : { name: clean.name }),
    ...(existing.baseUrl.trim() ? {} : { baseUrl: clean.baseUrl }),
    ...(existing.model.trim() ? {} : { model: clean.model }),
    ...(existing.kind ? {} : clean.kind ? { kind: clean.kind } : {}),
    ...(existing.responseFormat ? {} : { responseFormat: clean.responseFormat }),
    extra: Object.keys(extra).length > 0 ? extra : undefined,
    voices,
  };
}
