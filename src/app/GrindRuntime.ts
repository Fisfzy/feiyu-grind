import type { McpServer } from '@agentclientprotocol/sdk';
import type { App } from 'obsidian';
import { TFile } from 'obsidian';

import type { ACPSessionManagerTimeouts, SessionPermissionHandler } from '../acp/core';
import type { AgentProviderRegistry, ProviderAdapterOptions, SecretStorageLike } from '../acp/providers';
import {
  createAgentProviderRegistry,
  createVaultSessionBindingStore,
  defaultCliSearchDirs,
  findBinaryInDirs,
  resolveCourseAgentWorkspaceDir,
} from '../acp/providers';
import { CourseAgentSessionService } from '../acp/providers';
import type { ACPSession, AgentCapabilities, ModelSelection } from '../contracts/agent';
import type { CourseCallContext, CreateCourseInput, GrindServicePorts } from '../contracts/controller';
import type { ModelDomainController, PartialGrindDomainMap } from '../contracts/controllerDomains';
import { GrindError } from '../contracts/errors';
import type { AgentSessionStatus, GrindEventBus } from '../contracts/events';
import type { CourseId, RunId } from '../contracts/ids';
import { createRunId } from '../contracts/ids';
import { createLogger, type Logger } from '../contracts/logger';
import type { GrindSettings } from '../contracts/settings';
import type { CourseLearningModule } from '../core/course';
import { createCourseLearningModule } from '../core/course';
import type { CoursePromptBridge, CoursePromptOptions } from '../core/course/prompt';
import type { DesktopDocumentPipeline } from '../core/documents/pipeline';
import type { ExportService } from '../core/export';
import type { LectureClassroom, LectureService, PictureLibrary } from '../core/lecture';
import {
  BinaryPictureStorage,
  LectureClassroom as LectureClassroomImpl,
  LectureService as LectureServiceImpl,
  VaultLecturePersistence,
  WikimediaPictureLibrary,
} from '../core/lecture';
import type { LibraryBook } from '../core/library';
import { LibraryAccessPolicy, LibraryShelf } from '../core/library';
import type { DshMigrationReport } from '../core/migration/types';
import type { Span } from '../core/model/book/types';
import { localDay } from '../core/model/course/types';
import { courseContextText, courseProtocolText } from '../core/protocols';
import type { PermissionConfirmHandler } from '../core/tools/base/permissions';
import { matchRegisteredTeachingToolName, TeachingPermissionGate } from '../core/tools/base/permissions';
import { TeachingToolRegistry } from '../core/tools/base/TeachingToolRegistry';
import { createBookReadTool, registerBookReadTool } from '../core/tools/book';
import { registerLectureTools } from '../core/tools/lecture';
import type { VoiceSuite } from '../core/voice/suite';
import { createDeepSeekWeb, TextbookService, WebCourseService } from '../core/web';
import type { LoopbackMCPRoute } from '../mcp';
import { buildStdioBridgeLaunchFromRoute, LoopbackMCPServer, TEACHING_MCP_SERVER_NAME, toACPHttpMcpServer } from '../mcp';
import type { DesktopVoiceSuiteOptions } from '../platform/audio';
import type { CreateDesktopDocumentOptions } from '../platform/documents';
import type { VaultRepositories } from '../platform/vault';
import { createVaultRepositories, getDesktopVaultBasePath } from '../platform/vault';
import { createWhiteboardRouteRenderer } from '../views/board';
import type { LessonExportPort, ShareOpenContext } from '../views/board/ports';
import { createCourseLearningRouteRenderers, createCourseShellDataSource } from '../views/course';
import { createExperimentRenderPort } from '../views/labs';
import { openShareModal as openNativeShareModal, type ShareModal } from '../views/share';
import type { PartialShellRouteRenderers, ShellDataSource } from '../views/shell/types';
import { createDshHomeRouteRenderer } from './createHomeRoute';
import {
  createDocumentRenderPort,
  createRuntimeDocumentBackend,
  createRuntimeExportService,
  createRuntimeShareHandlers,
  createRuntimeVoiceSuite,
  createSpokenRetellPort,
  createWhiteboardVoiceAdapter,
  defaultDshHomeDir,
} from './runtimeIntegrations';

export interface CoursePromptReportEntry {
  readonly runId: RunId;
  readonly kind?: string;
  readonly input: string;
  readonly startedAt: string;
  readonly durationMs: number;
  readonly prompted: boolean;
  readonly acpSessionId?: string;
  readonly stopReason?: string;
  readonly error?: string;
  readonly toolTitles: readonly string[];
}

export interface GrindRuntimeOptions {
  readonly app: App;
  readonly getSettings: () => GrindSettings;
  readonly updateSettings?: ((patch: Partial<GrindSettings>) => Promise<void>) | undefined;
  readonly pluginVersion?: string | undefined;
  readonly events: GrindEventBus;
  readonly logger?: Logger;
  readonly now?: () => Date;
  readonly mainJsPath?: string;
  readonly nodeCommand?: string;
  readonly permissionHandler?: SessionPermissionHandler;
  readonly permissionConfirm?: PermissionConfirmHandler;
  readonly providerOptions?: ProviderAdapterOptions;
  readonly documentOptions?: CreateDesktopDocumentOptions;
  readonly voiceOptions?: Partial<DesktopVoiceSuiteOptions>;
  readonly voiceSuite?: VoiceSuite;
  readonly appSupportDir?: string;
  readonly timeouts?: Partial<ACPSessionManagerTimeouts>;
  /** Optional override for unit tests/custom embedding; defaults to real ACP sessions. */
  readonly promptBridge?: CoursePromptBridge & { cancel?(courseId: CourseId): Promise<void> };
}

export interface GrindRuntime {
  readonly module: CourseLearningModule;
  readonly repos: VaultRepositories;
  readonly registry: TeachingToolRegistry;
  readonly mcp: LoopbackMCPServer;
  readonly lectureService: LectureService;
  readonly classroom: LectureClassroom;
  readonly shelf: LibraryShelf;
  readonly documentBackend: DesktopDocumentPipeline;
  readonly webCourses: WebCourseService;
  readonly textbooks: TextbookService;
  readonly voiceSuite: VoiceSuite;
  readonly exportService: ExportService;
  readonly providerRegistry: AgentProviderRegistry;
  readonly permissionGate: TeachingPermissionGate;
  readonly mainJsPath: string | undefined;
  readonly servicePorts: GrindServicePorts;
  readonly domainControllers: PartialGrindDomainMap;
  readonly shellData: ShellDataSource;
  readonly shellRoutes: PartialShellRouteRenderers;
  readonly ready: Promise<void>;
  openShareModal(context?: Partial<ShareOpenContext>): ShareModal;
  migrateDsh(sourceDir?: string): Promise<DshMigrationReport>;
  getSessionService(courseId?: CourseId): CourseAgentSessionService;
  reconnectCourse(courseId: CourseId, signal?: AbortSignal): Promise<ACPSession>;
  getPromptHistory(courseId: CourseId): readonly CoursePromptReportEntry[];
  getAgentText(courseId: CourseId): string;
  getToolTitles(courseId: CourseId): readonly string[];
  getRoute(courseId: CourseId): LoopbackMCPRoute | undefined;
  closeCourseSession(courseId: CourseId): Promise<void>;
  dispose(): Promise<void>;
}

interface StoredMaterialGrants {
  readonly version: 1;
  readonly grants: Record<string, Record<string, readonly (readonly [number, number])[]>>;
}

function emptyGrants(): StoredMaterialGrants {
  return { version: 1, grants: {} };
}

function secretStorageOf(app: App): SecretStorageLike | undefined {
  const candidate = app.secretStorage as SecretStorageLike | undefined;
  return candidate && typeof candidate.getSecret === 'function' && typeof candidate.setSecret === 'function' ? candidate : undefined;
}

function sanitizeFileName(input: string): string {
  const cleaned = input.replace(/[\\/:*?"<>|\p{Cc}]+/gu, ' ').replace(/\s+/g, ' ').trim();
  return cleaned.slice(0, 60) || 'notes';
}

export function createGrindRuntime(options: GrindRuntimeOptions): GrindRuntime {
  const { app, getSettings, events } = options;
  const vault = app.vault;
  const logger = options.logger ?? createLogger(undefined, 'runtime');
  const now = options.now ?? (() => new Date());
  const vaultBase = getDesktopVaultBasePath(vault);
  const root = getSettings().vaultRoot;

  const repos = createVaultRepositories(app, {
    root,
    logger: logger.child('vault'),
  });

  const registry = new TeachingToolRegistry();
  const mcp = new LoopbackMCPServer();
  const routes = new Map<CourseId, Promise<LoopbackMCPRoute>>();
  const routeResults = new Map<CourseId, LoopbackMCPRoute>();

  const lectureService = new LectureServiceImpl(
    new VaultLecturePersistence({
      lectures: repos.lectures,
      standaloneLectures: repos.standaloneLectures,
      jots: repos.jots,
    }),
  );

  const activePromptCourseIds = new Set<string>();
  const runningBySessionKey = new Set<string>();
  const subscriptions = [
    events.on('run:started', ({ courseId }) => {
      activePromptCourseIds.add(courseId);
    }),
    events.on('run:finished', ({ courseId }) => {
      activePromptCourseIds.delete(courseId);
    }),
    events.on('run:error', ({ courseId }) => {
      activePromptCourseIds.delete(courseId);
    }),
  ];

  const classroom = new LectureClassroomImpl(lectureService, {
    locale: getSettings().locale === 'en' ? 'en' : 'zh',
    events,
    isRunning: (sessionKey) => {
      if (runningBySessionKey.has(sessionKey)) return true;
      for (const courseId of activePromptCourseIds) {
        if (sessionKey.startsWith(`${courseId}--`)) return true;
      }
      return false;
    },
    lessonMeta: async (courseId, lessonId) => {
      const view = await activeModule().store.need(courseId);
      const lesson = activeModule().store.needLesson(view, lessonId);
      return {
        title: lesson.title,
        goal: lesson.goal,
        points: lesson.points,
        minutes: lesson.minutes,
      };
    },
  });

  const pictureLibrary: PictureLibrary | undefined = getSettings().picturesEnabled
    ? new WikimediaPictureLibrary({
        storage: new BinaryPictureStorage(repos.binaries, repos.paths),
      })
    : undefined;

  const disposeLectureTools = registerLectureTools(registry, {
    classroom,
    ...(pictureLibrary ? { pictures: pictureLibrary } : {}),
    events,
  });

  const grantsPath = `${root}/material-grants.json`;
  let grantsState: StoredMaterialGrants = emptyGrants();
  let grantQueue: Promise<unknown> = Promise.resolve();

  const access = new LibraryAccessPolicy({
    loadCourseBooks: (courseId) => {
      const byBook = grantsState.grants[courseId] ?? {};
      return Object.entries(byBook).map(([id, picks]) => ({ id, picks: picks as readonly Span[] }));
    },
  });
  const shelf = new LibraryShelf({
    app,
    root,
    access,
  });
  const documentBackend = createRuntimeDocumentBackend({
    app,
    repos,
    shelf,
    root,
    now,
    override: options.documentOptions,
  });
  const unregisterDocuments = shelf.registerDocumentBackend(documentBackend);
  const ownsVoiceSuite = options.voiceSuite === undefined;
  const voiceSuite =
    options.voiceSuite ??
    createRuntimeVoiceSuite({
      vaultBaseDir: vaultBase,
      getSettings,
      secretStorage: options.providerOptions?.secretStorage ?? secretStorageOf(app),
      appSupportDir: options.appSupportDir,
      override: options.voiceOptions,
    });
  subscriptions.push(
    events.on('settings:changed', ({ settings }) => {
      voiceSuite.setLocale(settings.locale);
    }),
  );
  const bookTool = createBookReadTool({
    shelf,
    access,
    onRead: async ({ courseId, bookId }) => {
      await activeModule().store.recordReading(courseId, bookId);
    },
  });
  const disposeBookTool = registerBookReadTool(registry, bookTool, {
    shelf,
    access,
    resolveCourseGrants: (courseId, signal) => shelf.access.grantsFor(courseId, signal),
  });

  const providerRegistry = createAgentProviderRegistry(options.providerOptions ?? {});
  const bindingStore = createVaultSessionBindingStore(repos.agentBindings);
  const servicesByBackend = new Map<string, CourseAgentSessionService>();
  const sessionByCourse = new Map<CourseId, { service: CourseAgentSessionService; session: ACPSession }>();
  const appliedSettingsByCourse = new Map<
    CourseId,
    { backend: GrindSettings['backend']; model: string; effort: GrindSettings['effort'] }
  >();
  const explicitModelCourses = new Set<CourseId>();
  const agentTextByCourse = new Map<CourseId, string>();
  const toolTitlesByCourse = new Map<CourseId, string[]>();
  const promptHistoryByCourse = new Map<CourseId, CoursePromptReportEntry[]>();
  const lastStatusByCourse = new Map<CourseId, AgentSessionStatus>();
  const lastCourseStatusOrder: CourseId[] = [];

  let courseModule: CourseLearningModule | undefined;
  const activeModule = (): CourseLearningModule => {
    if (!courseModule) throw new GrindError('service_unavailable', '课程运行时尚未就绪');
    return courseModule;
  };

  const resolveMainJsPath = (): string => {
    if (options.mainJsPath) return options.mainJsPath;
    throw new GrindError('validation', 'stdio MCP bridge 需要由宿主显式注入 mainJsPath');
  };

  const resolveNodeCommand = (): string => {
    if (options.nodeCommand) return options.nodeCommand;
    const found = findBinaryInDirs(['node'], defaultCliSearchDirs());
    return found ?? process.execPath;
  };

  const mcpConfigsForRoute = (route: LoopbackMCPRoute, capabilities: AgentCapabilities): readonly McpServer[] => {
    if (capabilities.mcp.http) return [toACPHttpMcpServer(route)];
    if (capabilities.mcp.stdio) {
      return [
        buildStdioBridgeLaunchFromRoute(route, resolveMainJsPath(), {
          nodeCommand: resolveNodeCommand(),
        }).mcpServer,
      ];
    }
    throw new GrindError('unsupported_capability', 'Agent 既不支持 HTTP 也不支持 stdio MCP');
  };

  const permissionGate = new TeachingPermissionGate(
    options.permissionConfirm ?? (async () => 'cancel'),
    {
      autoAllowTeachingTools: true,
      autoAllowReadOnly: false,
      isInternalTeachingTool: (request) =>
        matchRegisteredTeachingToolName(request.toolCall.name, registry, [TEACHING_MCP_SERVER_NAME]) !== null,
    },
  );
  const gatePermissionHandler: SessionPermissionHandler = (request) => permissionGate.handle(request);

  const setAgentStatus = (courseId: CourseId, status: AgentSessionStatus): void => {
    if (!lastStatusByCourse.has(courseId)) lastCourseStatusOrder.push(courseId);
    lastStatusByCourse.set(courseId, status);
    events.emit('agent:status-changed', { courseId, status });
  };

  const getService = (kind = getSettings().backend): CourseAgentSessionService => {
    const existing = servicesByBackend.get(kind);
    if (existing) return existing;
    const adapter = providerRegistry.get(kind);
    const secretStorage = options.providerOptions?.secretStorage ?? secretStorageOf(app);
    const service = new CourseAgentSessionService({
      adapter,
      getSettings,
      vaultRootAbsolutePath: vaultBase,
      bindingStore,
      ...(secretStorage ? { secretStorage } : {}),
      permissionHandler: options.permissionHandler ?? gatePermissionHandler,
      events,
      logger: logger.child(`agent-${kind}`),
      ...(options.timeouts ? { timeouts: options.timeouts } : {}),
      onUpdate: (normalized, session) => {
        if (normalized.kind === 'message_chunk' && normalized.role === 'assistant') {
          const prev = agentTextByCourse.get(session.courseId) ?? '';
          agentTextByCourse.set(session.courseId, (prev + normalized.text).slice(-200_000));
        } else if (normalized.kind === 'tool' && normalized.toolUpdateKind === 'tool_call') {
          const list = toolTitlesByCourse.get(session.courseId) ?? [];
          list.push(normalized.toolName || normalized.title);
          toolTitlesByCourse.set(session.courseId, list);
        }
      },
    });
    servicesByBackend.set(kind, service);
    return service;
  };

  const serviceForCourse = (courseId: CourseId): CourseAgentSessionService => {
    const active = sessionByCourse.get(courseId);
    if (active && active.service.getSession(courseId)) return active.service;
    return getService();
  };

  const routeFor = (courseId: CourseId): Promise<LoopbackMCPRoute> => {
    let found = routes.get(courseId);
    if (!found) {
      found = mcp.registerCourseRoute({ courseId, registry }).then((route) => {
        routeResults.set(courseId, route);
        return route;
      });
      routes.set(courseId, found);
    }
    return found;
  };

  const summaryForDetail = (detail: NonNullable<Awaited<ReturnType<CourseLearningModule['store']['detail']>>>): string => {
    const openId = detail.course.open;
    const open = openId ? detail.boards.get(openId) : undefined;
    return courseContextText(detail.view, { open, today: localDay(now()) });
  };

  const openSessionForCourse = async (
    courseId: CourseId,
    signal?: AbortSignal,
    forceService?: CourseAgentSessionService,
  ): Promise<{ service: CourseAgentSessionService; session: ACPSession }> => {
    const currentSettings = getSettings();
    const active = sessionByCourse.get(courseId);
    if (!forceService && active && active.service.getSession(courseId)) {
      const applied = appliedSettingsByCourse.get(courseId);
      if (!explicitModelCourses.has(courseId) && applied) {
        if (applied.backend !== currentSettings.backend) {
          sessionByCourse.delete(courseId);
          await active.service.closeCourseSession(courseId, { forgetBinding: false }).catch(() => undefined);
        } else {
          if (applied.model !== currentSettings.model && currentSettings.model.trim().length > 0) {
            await active.service.setModel(courseId, { modelId: currentSettings.model.trim() }).catch(() => undefined);
          }
          if (applied.effort !== currentSettings.effort) {
            await active.service.setReasoningEffort(courseId, currentSettings.effort).catch(() => undefined);
          }
          appliedSettingsByCourse.set(courseId, {
            backend: currentSettings.backend,
            model: currentSettings.model,
            effort: currentSettings.effort,
          });
          return active;
        }
      } else {
        return active;
      }
    }
    const service = forceService ?? getService();
    const route = await routeFor(courseId);
    const workspaceDir = resolveCourseAgentWorkspaceDir(vaultBase, root, courseId);
    const detail = await activeModule().store.detail(courseId, signal);
    const protocolText = courseProtocolText(detail?.course ?? { kind: currentSettings.defaultCourseKind, locale: currentSettings.locale });
    const courseSummary = detail ? summaryForDetail(detail) : undefined;
    setAgentStatus(courseId, 'starting');
    try {
      const session = await service.openCourseSession({
        courseId,
        workspaceDir,
        mcpServers: [],
        resolveMcpServers: (capabilities) => mcpConfigsForRoute(route, capabilities),
        locale: currentSettings.locale,
        protocolText,
        ...(courseSummary !== undefined ? { courseSummary } : {}),
        ...(signal ? { signal } : {}),
      });
      const pair = { service, session };
      sessionByCourse.set(courseId, pair);
      appliedSettingsByCourse.set(courseId, {
        backend: currentSettings.backend,
        model: currentSettings.model,
        effort: currentSettings.effort,
      });
      setAgentStatus(courseId, 'idle');
      return pair;
    } catch (error) {
      setAgentStatus(courseId, 'crashed');
      throw error;
    }
  };

  const bridge = (async (courseId: CourseId, text: string, call?: CoursePromptOptions) => {
    const runId = call?.runId ?? createRunId();
    const startedAt = now().toISOString();
    const startedMs = Date.now();
    const toolStart = toolTitlesByCourse.get(courseId)?.length ?? 0;
    const record = (partial: Omit<CoursePromptReportEntry, 'runId' | 'input' | 'startedAt' | 'durationMs' | 'toolTitles'>) => {
      const entry: CoursePromptReportEntry = {
        runId,
        ...(call?.kind !== undefined ? { kind: call.kind } : {}),
        input: text.slice(0, 500),
        startedAt,
        durationMs: Date.now() - startedMs,
        ...partial,
        toolTitles: (toolTitlesByCourse.get(courseId) ?? []).slice(toolStart),
      };
      const list = promptHistoryByCourse.get(courseId) ?? [];
      list.push(entry);
      promptHistoryByCourse.set(courseId, list);
    };

    if (options.promptBridge) {
      try {
        const route = await routeFor(courseId);
        route.setRunId(runId);
        const result = await options.promptBridge(courseId, text, {
          ...(call?.signal ? { signal: call.signal } : {}),
          runId,
          ...(call?.kind ? { kind: call.kind } : {}),
        });
        record({
          prompted: result.prompted,
          ...(result.acpSessionId !== undefined ? { acpSessionId: String(result.acpSessionId) } : {}),
        });
        return result;
      } catch (error) {
        record({ prompted: false, error: error instanceof Error ? error.message : String(error) });
        throw error;
      }
    }

    try {
      const route = await routeFor(courseId);
      route.setRunId(runId);
      const pair = await openSessionForCourse(courseId, call?.signal);
      const detail = await activeModule().store.needDetail(courseId, call?.signal);
      const summary = summaryForDetail(detail);
      const promptText = `${summary}\n\n${text}`;
      setAgentStatus(courseId, 'running');
      activePromptCourseIds.add(courseId);
      runningBySessionKey.add(`${courseId}`);
      const response = await pair.session.prompt(promptText, call?.signal ? { signal: call.signal } : {});
      activePromptCourseIds.delete(courseId);
      runningBySessionKey.delete(`${courseId}`);
      setAgentStatus(courseId, 'idle');
      record({
        prompted: true,
        acpSessionId: String(pair.session.acpSessionId),
        stopReason: response.stopReason,
      });
      return { prompted: true, acpSessionId: pair.session.acpSessionId };
    } catch (error) {
      activePromptCourseIds.delete(courseId);
      runningBySessionKey.delete(`${courseId}`);
      setAgentStatus(courseId, 'idle');
      const message = error instanceof Error ? error.message : String(error);
      record({ prompted: false, error: message });
      logger.warn('Real ACP course prompt failed', { courseId, error: message });
      throw error;
    }
  }) as CoursePromptBridge & { cancel(courseId: CourseId): Promise<void> };

  bridge.cancel = async (courseId: CourseId): Promise<void> => {
    await serviceForCourse(courseId).cancel(courseId).catch(() => undefined);
  };

  const createdModule = createCourseLearningModule(app, {
    root,
    repositories: repos,
    events,
    logger,
    now,
    prompt: bridge,
  });
  courseModule = createdModule;
  const disposeCourseTools = createdModule.registerTools(registry);

  const persistGrantsNow = async (): Promise<void> => {
    const serialized = JSON.stringify(grantsState, null, 2);
    const existing = vault.getAbstractFileByPath(grantsPath);
    if (existing instanceof TFile) {
      await vault.process(existing, () => serialized);
    } else {
      await vault.create(grantsPath, serialized);
    }
  };

  const enqueueGrantsWrite = (): Promise<void> => {
    const next = grantQueue.then(persistGrantsNow, persistGrantsNow);
    grantQueue = next.catch(() => undefined);
    return next;
  };

  const loadGrants = async (): Promise<void> => {
    const existing = vault.getAbstractFileByPath(grantsPath);
    if (!existing || !(existing instanceof TFile)) return;
    try {
      const raw = JSON.parse(await vault.read(existing)) as StoredMaterialGrants | null;
      if (raw && raw.version === 1 && raw.grants && typeof raw.grants === 'object') grantsState = raw;
    } catch (error) {
      logger.warn('Ignoring malformed material grants file', { error: error instanceof Error ? error.message : String(error) });
    }
  };

  const grantBookForCourse = async (
    courseId: CourseId,
    book: LibraryBook,
    signal?: AbortSignal,
    spans?: readonly Span[],
  ): Promise<void> => {
    const resolvedSpans: readonly Span[] =
      spans && spans.length > 0 ? spans : book.picks.length > 0 ? book.picks : [[1, Math.max(1, book.pages)]];
    await shelf.access.grantBook(courseId, book, resolvedSpans, signal);
    const current: Record<string, readonly (readonly [number, number])[]> = { ...(grantsState.grants[courseId] ?? {}) };
    current[book.id] = resolvedSpans.map(
      (span) => [span[0], span[1]] as [number, number],
    );
    grantsState = { version: 1, grants: { ...grantsState.grants, [courseId]: current } };
    await enqueueGrantsWrite();
  };

  const basePorts = createdModule.servicePorts;
  const servicePorts: GrindServicePorts = {
    ...basePorts,
    createCourse: async (input: CreateCourseInput, call: CourseCallContext) => {
      let enriched: CreateCourseInput = input;
      const source = input.source;
      if (source && (source.type === 'vault-note' || source.type === 'selection') && source.path) {
        const file = vault.getAbstractFileByPath(source.path);
        if (file instanceof TFile) {
          const text = source.type === 'selection' ? source.text : await vault.read(file);
          if (source.type === 'vault-note' && file.extension === 'md') {
            try {
              const imported = await shelf.importNote(file, { sourceKind: 'current-note', signal: call.signal });
              await grantBookForCourse(call.courseId, imported.book, call.signal);
            } catch (error) {
              logger.warn('Library import for course source failed; continuing with inline material', {
                error: error instanceof Error ? error.message : String(error),
              });
            }
          }
          const inlineText = text.trim();
          if (inlineText) {
            enriched = { ...input, source: { type: 'selection', path: source.path, text: inlineText } };
          }
        }
      }
      for (const courseBook of input.books ?? []) {
        const libBook = await shelf.getBook(courseBook.id, call.signal).catch(() => null);
        if (libBook) await grantBookForCourse(call.courseId, libBook, call.signal, courseBook.picks);
      }
      for (const file of input.exam?.files ?? []) {
        const libBook = await shelf.getBook(file.id, call.signal).catch(() => null);
        if (libBook) await grantBookForCourse(call.courseId, libBook, call.signal);
      }
      return basePorts.createCourse(enriched, call);
    },
  };

  const modelDomain: ModelDomainController = {
    setModel: async (courseId: CourseId, selection: ModelSelection, signal?: AbortSignal) => {
      if (signal?.aborted) throw new GrindError('cancelled', '已取消');
      explicitModelCourses.add(courseId);
      await serviceForCourse(courseId).setModel(courseId, selection);
    },
    setReasoningEffort: async (courseId: CourseId, effort: GrindSettings['effort'], signal?: AbortSignal) => {
      if (signal?.aborted) throw new GrindError('cancelled', '已取消');
      explicitModelCourses.add(courseId);
      await serviceForCourse(courseId).setReasoningEffort(courseId, effort);
    },
  };

  const domainControllers: PartialGrindDomainMap = {
    ...createdModule.domainControllers,
    whiteboard: createdModule.course.lectureDomain,
    model: modelDomain,
  };

  const exportLesson: LessonExportPort = async (request) => {
    const folder = `${root}/课程导出`;
    if (!vault.getAbstractFileByPath(folder)) {
      await vault.createFolder(folder).catch((error: unknown) => {
        if (!vault.getAbstractFileByPath(folder)) throw error;
      });
    }
    const baseName = sanitizeFileName(request.filename.replace(/\.(md|json)$/i, ''));
    const body = request.markdown ?? JSON.stringify(request.data ?? {}, null, 2);
    for (let no = 1; no <= 50; no += 1) {
      const candidate = `${folder}/${baseName}${no === 1 ? '' : ` ${no}`}.md`;
      if (vault.getAbstractFileByPath(candidate)) continue;
      try {
        await vault.create(candidate, body);
        return { path: candidate };
      } catch (error) {
        if (vault.getAbstractFileByPath(candidate)) continue;
        throw new GrindError('storage', '导出笔记写入 Vault 失败', { cause: error });
      }
    }
    return { path: '' };
  };

  const shellData: ShellDataSource = createCourseShellDataSource(createdModule.course, {
    getCurrentNoteSource: () => {
      const file = app.workspace.getActiveFile();
      return file ? { type: 'vault-note', path: file.path } : null;
    },
    getAgentStatus: () => {
      for (const courseId of [...lastCourseStatusOrder].reverse()) {
        const status = lastStatusByCourse.get(courseId);
        if (status) return status;
      }
      return undefined;
    },
  });

  const deepseekWeb = createDeepSeekWeb({
    secretStorage: secretStorageOf(app),
  });
  const webCourses = new WebCourseService({ deepseek: deepseekWeb, shelf });
  const textbooks = new TextbookService();
  const exportService = createRuntimeExportService({
    app,
    module: createdModule,
    repos,
    shelf,
    pictures: pictureLibrary,
    now,
  });
  const { handlers: shareHandlers, migrateDsh } = createRuntimeShareHandlers({
    app,
    exportService,
    repos,
    root,
    events,
    now,
  });
  const openShareModal = (context?: Partial<ShareOpenContext>): ShareModal =>
    openNativeShareModal(app, {
      app,
      locale: getSettings().locale,
      defaultDshSourceDir: defaultDshHomeDir(),
      handlers: shareHandlers,
      ...(context?.courseId ? { courseId: context.courseId } : {}),
      ...(context?.lessonId ? { lessonId: context.lessonId } : {}),
      ...(context?.courseTitle ? { courseTitle: context.courseTitle } : {}),
    });

  const shellRoutes: PartialShellRouteRenderers = {
    home: createDshHomeRouteRenderer({
      app,
      module: createdModule,
      repos,
      shelf,
      documentBackend,
      webCourses,
      textbooks,
      voiceSuite,
      getSettings,
      updateSettings: options.updateSettings,
      grantBookForCourse,
      pluginVersion: options.pluginVersion,
      now,
    }),
    ...createCourseLearningRouteRenderers(createdModule.course),
    whiteboard: createWhiteboardRouteRenderer({
      classroom,
      voice: (ctx) => createWhiteboardVoiceAdapter(voiceSuite, () => ctx.i18n.getLocale()),
      ...(pictureLibrary ? { pictures: pictureLibrary } : {}),
      integrations: {
        renderExperiment: createExperimentRenderPort(),
        renderDocument: createDocumentRenderPort(shelf, documentBackend),
        renderRetell: createSpokenRetellPort(voiceSuite),
        openShare: (shareCtx) => {
          openShareModal(shareCtx);
        },
        exportLesson,
      },
    }),
  };

  const ready = (async () => {
    await Promise.all([loadGrants(), createdModule.ready(), voiceSuite.load().catch(() => undefined)]);
  })();

  let disposePromise: Promise<void> | undefined;

  return {
    module: createdModule,
    repos,
    registry,
    mcp,
    lectureService,
    classroom,
    shelf,
    documentBackend,
    webCourses,
    textbooks,
    voiceSuite,
    exportService,
    providerRegistry,
    permissionGate,
    mainJsPath: options.mainJsPath,
    servicePorts,
    domainControllers,
    shellData,
    shellRoutes,
    ready,
    openShareModal,
    migrateDsh,
    getSessionService(courseId?: CourseId) {
      return courseId !== undefined ? serviceForCourse(courseId) : getService();
    },
    async reconnectCourse(courseId: CourseId, signal?: AbortSignal) {
      const service = serviceForCourse(courseId);
      const route = await routeFor(courseId);
      const workspaceDir = resolveCourseAgentWorkspaceDir(vaultBase, root, courseId);
      const detail = await activeModule().store.detail(courseId);
      const session = await service.reconnectCourse(courseId, {
        workspaceDir,
        mcpServers: [],
        resolveMcpServers: (capabilities) => mcpConfigsForRoute(route, capabilities),
        locale: getSettings().locale,
        protocolText: courseProtocolText(detail?.course ?? { kind: getSettings().defaultCourseKind, locale: getSettings().locale }),
        ...(detail ? { courseSummary: summaryForDetail(detail) } : {}),
        ...(signal ? { signal } : {}),
      });
      sessionByCourse.set(courseId, { service, session });
      setAgentStatus(courseId, 'idle');
      return session;
    },
    getPromptHistory(courseId: CourseId) {
      return promptHistoryByCourse.get(courseId) ?? [];
    },
    getAgentText(courseId: CourseId) {
      return agentTextByCourse.get(courseId) ?? '';
    },
    getToolTitles(courseId: CourseId) {
      return toolTitlesByCourse.get(courseId) ?? [];
    },
    getRoute(courseId: CourseId) {
      return routeResults.get(courseId);
    },
    async closeCourseSession(courseId: CourseId) {
      sessionByCourse.delete(courseId);
      await serviceForCourse(courseId).closeCourseSession(courseId, { forgetBinding: false });
      const route = await routeFor(courseId).catch(() => undefined);
      route?.revoke();
      routes.delete(courseId);
      routeResults.delete(courseId);
      setAgentStatus(courseId, 'closed');
    },
    dispose() {
      if (disposePromise) return disposePromise;
      disposePromise = (async () => {
        permissionGate.dispose();
        for (const subscription of subscriptions) subscription.unsubscribe();
        for (const pair of sessionByCourse.values()) {
          await pair.session.close().catch(() => undefined);
        }
        sessionByCourse.clear();
        await Promise.all([...servicesByBackend.values()].map((service) => service.dispose().catch(() => undefined)));
        servicesByBackend.clear();
        for (const pending of routes.values()) {
          const route = await pending.catch(() => undefined);
          route?.revoke();
        }
        routes.clear();
        routeResults.clear();
        await mcp.close().catch(() => undefined);
        if (ownsVoiceSuite) voiceSuite.dispose();
        unregisterDocuments();
        await documentBackend.dispose().catch(() => undefined);
        shelf.dispose();
        disposeLectureTools();
        disposeCourseTools();
        disposeBookTool();
        createdModule.dispose();
        await grantQueue;
        repos.dispose();
      })();
      return disposePromise;
    },
  };
}
