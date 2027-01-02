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
import { asCourseId, courseLessonKey, createRunId, splitCourseLessonKey } from '../contracts/ids';
import { createLogger, type Logger } from '../contracts/logger';
import type { GrindSettings } from '../contracts/settings';
import type { CourseDetail, CourseLearningModule } from '../core/course';
import { createCourseLearningModule } from '../core/course';
import type { CoursePromptBridge, CoursePromptOptions } from '../core/course/prompt';
import type { DesktopDocumentPipeline } from '../core/documents/pipeline';
import type { ExportService } from '../core/export';
import { importCoursePackage } from '../core/export';
import { writeTextNonOverwrite } from '../core/export/markdown';
import type { LectureClassroom, LectureService, PictureLibrary } from '../core/lecture';
import {
  BinaryPictureStorage,
  LectureClassroom as LectureClassroomImpl,
  LectureService as LectureServiceImpl,
  VaultLecturePersistence,
  WikimediaPictureLibrary,
} from '../core/lecture';
import { AskEffortController } from '../core/lecture/effort';
import type { LibraryBook } from '../core/library';
import { LibraryAccessPolicy, LibraryShelf, toCourseBook, validatePicks } from '../core/library';
import type { DshMigrationReport } from '../core/migration/types';
import type { Span } from '../core/model/book/types';
import { courseHint, courseView } from '../core/model/course/guide';
import { aimOf, OFTEN, pointKey } from '../core/model/course/slips';
import { localDay, waysOf } from '../core/model/course/types';
import { judged } from '../core/model/lecture/ask';
import { progressOf } from '../core/model/lecture/guide';
import { bestOf, tellingsOf } from '../core/model/lecture/tellings';
import { courseContextText, lessonProtocolText, tutorContextText, tutorProtocolText, workspaceProtocolText } from '../core/protocols';
import type { PermissionConfirmHandler } from '../core/tools/base/permissions';
import { matchRegisteredTeachingToolName, TeachingPermissionGate } from '../core/tools/base/permissions';
import { TeachingToolRegistry } from '../core/tools/base/TeachingToolRegistry';
import { createBookReadTool, registerBookReadTool } from '../core/tools/book';
import { registerLectureTools } from '../core/tools/lecture';
import type { VoiceSuite } from '../core/voice/suite';
import { createDeepSeekWeb, TextbookService, WebCourseService } from '../core/web';
import { createPublicTextbookSearch } from '../core/web/textbooks/search';
import type { LoopbackMCPRoute } from '../mcp';
import { buildStdioBridgeLaunchFromRoute, LoopbackMCPServer, TEACHING_MCP_SERVER_NAME, toACPHttpMcpServer } from '../mcp';
import type { DesktopVoiceSuiteOptions } from '../platform/audio';
import type { CreateDesktopDocumentOptions } from '../platform/documents';
import type { VaultRepositories } from '../platform/vault';
import { createVaultRepositories, getDesktopVaultBasePath } from '../platform/vault';
import { createWhiteboardRouteRenderer } from '../views/board';
import type { LessonExportPort, ShareOpenContext } from '../views/board/ports';
import { createCourseLearningRouteRenderers, createCourseShellDataSource } from '../views/course';
import { createDesignKit } from '../views/design';
import type { DshHomeView, GrindPrefill } from '../views/home';
import { createExperimentRenderPort } from '../views/labs';
import { LibraryShelfModal } from '../views/library/LibraryShelfComponent';
import { openShareModal as openNativeShareModal, type ShareModal } from '../views/share';
import type { PartialShellRouteRenderers, ShellDataSource } from '../views/shell/types';
import { lectureMaterials, missedExamResolver } from './courseMaterials';
import { createDshHomeRouteRenderer } from './createHomeRoute';
import { HomeVoiceModal, SampleLessonModal } from './HomeModals';
import {
  createDocumentRenderPort,
  createRuntimeDocumentBackend,
  createRuntimeExportService,
  createRuntimeShareHandlers,
  createRuntimeVoiceSuite,
  createSpokenRetellPort,
  createWhiteboardVoiceAdapter,
  defaultDshHomeDir,
  refreshRuntimeLocalWhisper,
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
  readonly askEffort: AskEffortController;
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
  prefillHome(intake: GrindPrefill): void;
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

  let courseModule: CourseLearningModule | undefined;
  const activeModule = (): CourseLearningModule => {
    if (!courseModule) throw new GrindError('service_unavailable', '课程运行时尚未就绪');
    return courseModule;
  };

  const courseFor = (key: string) => activeModule().store.getCachedCourse(splitCourseLessonKey(key).courseId);
  const planFor = (key: string) => courseFor(key)?.plan?.lessons.find(({ id }) => id === splitCourseLessonKey(key).lessonId);
  const isTeaching = (key: string) => activeModule().store.getCachedStudy(splitCourseLessonKey(key).courseId)?.mode !== 'review';
  const snapshots = new Map<string, CourseDetail>();
  const viewFor = (key: string) => {
    const course = courseFor(key);
    if (!course) return;
    const snapshot = snapshots.get(course.sessionId);
    const tellings = (id: string) => {
      const sessionKey = courseLessonKey(asCourseId(course.sessionId), id);
      const board = snapshot?.boards.get(id);
      return lectureService.has(sessionKey) ? lectureService.tellings(sessionKey) : board ? tellingsOf(board) : [];
    };
    return courseView({
      course, quizzes: snapshot?.quizzes ?? [],
      lectureOf: (id) => tellings(id).at(-1),
      pastOf: (id) => tellings(id).slice(0, -1),
    });
  };
  const nextHint = (key: string) => {
    const view = viewFor(key);
    return view && courseHint(view, lectureService.peek(key));
  };

  // Controller runs, direct course calls and ACP turns can overlap. Release
  // the exact keys captured at start, even if the learner has changed lessons.
  const running = new Map<string, number>();
  const track = (courseId: CourseId, key: string) => {
    const keys = new Set([courseId, key]);
    for (const id of keys) running.set(id, (running.get(id) ?? 0) + 1);
    return () => {
      for (const id of keys) {
        const count = (running.get(id) ?? 1) - 1;
        if (count > 0) running.set(id, count);
        else running.delete(id);
      }
    };
  };
  const isRunning = (key: string) => running.has(key);
  const runs = new Map<RunId, () => void>();
  const finishRun = (runId: RunId) => {
    runs.get(runId)?.();
    runs.delete(runId);
  };
  let activityQueue = Promise.resolve();
  const classroom = new LectureClassroomImpl(lectureService, {
    get locale() { return getSettings().locale; },
    events,
    isRunning,
    isTeaching,
    prompt: async (request) => {
      const courseId = request.courseId ?? asCourseId(request.sessionKey);
      // A hand or segment identifier is local to the board. The bridge
      // allocates a fresh run ID for every such request.
      const runId = request.requestId ? undefined : createRunId();
      const result = await bridge(courseId, request.text, {
        runId, signal: request.signal, kind: request.expectedTool === 'whiteboard_listen' ? 'question' : 'teaching',
        sessionKey: request.sessionKey,
      });
      return { prompted: result.prompted, runId };
    },
    wrongAgain: (key, segmentId, choice) => {
      const part = lectureService.peek(key)?.segments.find((segment) => segment.id === segmentId);
      const ask = part?.steps.at(-1)?.do;
      const { lessonId } = splitCourseLessonKey(key);
      if (!part || !lessonId || ask?.type !== 'ask' || judged(ask, choice) !== false) return;
      const aim = aimOf(ask, part, lessonId);
      if (!aim) return;
      const lesson = viewFor(key)?.lessons.find(({ id }) => id === aim.lesson);
      const mark = lesson?.marks[aim.point - 1];
      if ((mark?.recent ?? 0) + 1 < OFTEN) return;
      const mends = pointKey(aim.lesson, aim.point);
      const text = courseFor(key)?.locale === 'zh'
        ? `「${ask.question}」我又选错了，选了「${choice}」。请在白板上换种方法讲讲 ${mends}。`
        : `I chose ${JSON.stringify(choice)} for ${JSON.stringify(ask.question)}. Please explain ${mends} another way on the board.`;
      return { mends, text };
    },
    mendsOf: (key, point) => {
      const { lessonId } = splitCourseLessonKey(key);
      const mark = viewFor(key)?.lessons.find(({ id }) => id === lessonId)?.marks[point - 1];
      return lessonId && mark?.again && !mark.again.mended ? pointKey(lessonId, point) : undefined;
    },
    quizNext: (key) => {
      const board = lectureService.peek(key);
      if (!board || !progressOf(board).complete) return;
      const lesson = viewFor(key)?.lessons.find(({ id }) => id === splitCourseLessonKey(key).lessonId);
      return lesson && !lesson.quiz ? nextHint(key) : undefined;
    },
    onStudied: (what) => {
      const date = localDay(now());
      activityQueue = activityQueue.then(async () => {
        const current = await repos.activity.loadDay(date);
        const day = current?.value ?? { v: 1 as const, date, steps: 0, answers: 0 };
        await repos.activity.saveDay(date, { ...day, [what]: day[what] + 1 }, current?.revision ?? null);
      }).catch(() => logger.warn('Could not record classroom activity'));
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

  const activeKey = (courseId: CourseId, lesson?: string) =>
    classroom.activeLessonKey(courseId, lesson ?? courseFor(courseId)?.open);
  const subscriptions = [
    events.on('run:started', ({ courseId, runId }) => {
      if (!runs.has(runId)) runs.set(runId, track(courseId, activeKey(courseId)));
    }),
    events.on('run:finished', ({ courseId, runId }) => {
      finishRun(runId);
      const key = activeKey(courseId);
      void classroom.notifyRunEnded(key).catch(() => logger.warn('Could not resume classroom'));
    }),
    events.on('run:error', ({ runId }) => finishRun(runId)),
    events.on('course:deleted', ({ courseId }) => {
      void closeCourseSession(courseId).catch(() => logger.warn('Could not close deleted course'));
    }),
  ];

  const pictureLibrary: PictureLibrary | undefined = getSettings().picturesEnabled
    ? new WikimediaPictureLibrary({
        storage: new BinaryPictureStorage(repos.binaries, repos.paths),
      })
    : undefined;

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
      refreshRuntimeLocalWhisper(voiceSuite, settings);
    }),
  );
  const canSeeImages = ({ courseId }: { courseId: CourseId }) => {
    const session = liveSession(courseId)?.session as (ACPSession & { capabilities?: AgentCapabilities }) | undefined;
    return session?.capabilities?.images === true;
  };
  const disposeLectureTools = registerLectureTools(registry, {
    classroom, events, canSeeImages, nextHint,
    ...(pictureLibrary && { pictures: pictureLibrary }),
    sessionKeyFor: ({ courseId }, lesson) => activeKey(courseId, lesson),
    isTeaching: ({ courseId }) => isTeaching(courseId),
    ways: (key) => {
      const course = courseFor(key);
      return course ? waysOf(course) : {};
    },
    subject: (key) => [courseFor(key)?.topic, planFor(key)?.title, planFor(key)?.goal],
    planned: planFor,
    ...lectureMaterials(shelf, courseFor),
  });
  const bookTool = createBookReadTool({
    canSeeImages,
    getExam: (courseId) => courseFor(courseId)?.exam,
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

  const providerRegistry = createAgentProviderRegistry({
    ...options.providerOptions,
    secretStorage: options.providerOptions?.secretStorage ?? secretStorageOf(app),
  });
  const bindingStore = createVaultSessionBindingStore(repos.agentBindings);
  const servicesByBackend = new Map<string, CourseAgentSessionService>();
  const sessionByCourse = new Map<CourseId, { service: CourseAgentSessionService; session: ACPSession }>();
  const appliedSettings = ({ backend, model, effort, cliPath, customCommand, customArgs, locale }: GrindSettings) =>
    ({ backend, model, effort, cliPath, customCommand, customArgs: JSON.stringify(customArgs), locale });
  const appliedSettingsByCourse = new Map<CourseId, ReturnType<typeof appliedSettings>>();
  const lessonProtocolSent = new Set<string>();
  const explicitModelCourses = new Set<CourseId>();
  const agentTextByCourse = new Map<CourseId, string>();
  const toolTitlesByCourse = new Map<CourseId, string[]>();
  const promptHistoryByCourse = new Map<CourseId, CoursePromptReportEntry[]>();
  const lastStatusByCourse = new Map<CourseId, AgentSessionStatus>();
  const lastCourseStatusOrder: CourseId[] = [];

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

  const forgetSession = (courseId: CourseId) => {
    const active = sessionByCourse.get(courseId);
    if (active) lessonProtocolSent.delete(active.session.acpSessionId);
    sessionByCourse.delete(courseId);
    appliedSettingsByCourse.delete(courseId);
    explicitModelCourses.delete(courseId);
    return active;
  };
  const liveSession = (courseId: CourseId) => {
    const active = sessionByCourse.get(courseId);
    if (active && active.session.state !== 'error' && active.session.state !== 'closed' &&
        active.service.getSession(courseId) === active.session) return active;
    if (active) forgetSession(courseId);
    return undefined;
  };
  const serviceForCourse = (courseId: CourseId) => liveSession(courseId)?.service ?? getService();

  const askEffort = new AskEffortController({
    getEffort: (courseId) => appliedSettingsByCourse.get(courseId)?.effort ?? getSettings().effort,
    setEffort: async (courseId, effort) => {
      await serviceForCourse(courseId).setReasoningEffort(courseId, effort);
      const current = appliedSettingsByCourse.get(courseId);
      if (current) appliedSettingsByCourse.set(courseId, { ...current, effort });
    },
  });
  let lastSettingEffort = getSettings().effort;
  subscriptions.push(events.on('settings:changed', ({ settings }) => {
    if (settings.effort === lastSettingEffort) return;
    lastSettingEffort = settings.effort;
    for (const courseId of appliedSettingsByCourse.keys()) askEffort.noteManualChange(courseId, settings.effort);
  }));

  const closeCourseSession = async (courseId: CourseId) => {
    const active = forgetSession(courseId);
    snapshots.delete(courseId);
    const pending = routes.get(courseId);
    routes.delete(courseId);
    try {
      await active?.service.closeCourseSession(courseId, { forgetBinding: false });
    } finally {
      const route = await pending?.catch(() => undefined);
      route?.revoke();
      if (routeResults.get(courseId) === route) routeResults.delete(courseId);
      setAgentStatus(courseId, 'closed');
    }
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

  const summaryForDetail = async (detail: CourseDetail, includeReviewProtocol = true): Promise<string> => {
    const { course, boards } = detail;
    if (detail.study?.mode === 'review') {
      const tutor = activeModule().tutor;
      const goal = await tutor.goalViewForSession(course.sessionId);
      return [tutorProtocolText(includeReviewProtocol), tutorContextText(goal, tutor.getTutorSilentCount(course.sessionId))]
        .filter(Boolean).join('\n\n');
    }
    const board = course.open ? boards.get(course.open) : undefined;
    return courseContextText(detail.view, {
      open: board && tellingsOf(board).at(-1),
      today: localDay(now()),
      bestOf: (key) => {
        const past = boards.get(splitCourseLessonKey(key).lessonId ?? '');
        return past && bestOf(tellingsOf(past));
      },
      settled: (lessonId, no, index) => activeModule().recall.settled(course.sessionId, lessonId, no, index),
    });
  };

  const instructions = async (detail?: CourseDetail) => {
    const settings = getSettings();
    const locale = settings.locale;
    const course = detail?.course ?? { kind: settings.defaultCourseKind, locale };
    const review = detail?.study?.mode === 'review';
    const protocolText = review ? tutorProtocolText(true) : workspaceProtocolText(course);
    const bytes = (text: string) => new TextEncoder().encode(text).length;
    // Reserve space for the adapter's header, course ID and summary heading.
    // The complete current state still travels with every user turn.
    let courseSummary = detail ? await summaryForDetail(detail, false) : '';
    const budget = 29_600 - bytes(protocolText);
    if (bytes(courseSummary) > budget) {
      const prefix = new TextEncoder().encode(courseSummary).subarray(0, Math.max(0, budget));
      courseSummary = new TextDecoder().decode(prefix, { stream: true });
    }
    return { locale, protocolText, courseSummary };
  };

  const openSessionForCourse = async (
    courseId: CourseId,
    detail?: CourseDetail,
    signal?: AbortSignal,
    reconnect = false,
  ) => {
    const current = appliedSettings(getSettings());
    const active = liveSession(courseId);
    const applied = appliedSettingsByCourse.get(courseId);
    if (active && applied) {
      const changed = applied.backend !== current.backend || applied.cliPath !== current.cliPath ||
        applied.customCommand !== current.customCommand || applied.customArgs !== current.customArgs || applied.locale !== current.locale;
      if (!changed && !reconnect) {
        if (!explicitModelCourses.has(courseId)) {
          if (applied.model !== current.model && current.model.trim()) {
            await active.service.setModel(courseId, { modelId: current.model.trim() });
          }
          if (applied.effort !== current.effort) await active.service.setReasoningEffort(courseId, current.effort);
          appliedSettingsByCourse.set(courseId, current);
        }
        return active;
      }
      forgetSession(courseId);
      if (!reconnect || applied.backend !== current.backend) {
        await active.service.closeCourseSession(courseId, { forgetBinding: false });
      }
    }
    const service = getService(current.backend);
    const route = await routeFor(courseId);
    const input = {
      courseId,
      workspaceDir: resolveCourseAgentWorkspaceDir(vaultBase, root, courseId),
      ...await instructions(detail),
      mcpServers: [],
      resolveMcpServers: (capabilities: AgentCapabilities) => mcpConfigsForRoute(route, capabilities),
      ...(signal && { signal }),
    };
    setAgentStatus(courseId, reconnect ? 'reconnecting' : 'starting');
    try {
      const session = reconnect ? await service.reconnectCourse(courseId, input) : await service.openCourseSession(input);
      const pair = { service, session };
      if (sessionByCourse.get(courseId)?.session !== session) lessonProtocolSent.delete(session.acpSessionId);
      sessionByCourse.set(courseId, pair);
      appliedSettingsByCourse.set(courseId, current);
      await askEffort.recover();
      setAgentStatus(courseId, 'idle');
      return pair;
    } catch (error) {
      setAgentStatus(courseId, 'crashed');
      throw error;
    }
  };

  const bridge = async (courseId: CourseId, text: string, call?: CoursePromptOptions & { sessionKey?: string }) => {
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

    const release = track(courseId, call?.sessionKey ?? activeKey(courseId));
    let session: ACPSession | undefined;
    try {
      const route = await routeFor(courseId);
      route.setRunId(runId);
      const detail = await activeModule().store.detail(courseId, call?.signal);
      if (detail) snapshots.set(courseId, detail);
      if (options.promptBridge) {
        const result = await options.promptBridge(courseId, text, { runId, signal: call?.signal, kind: call?.kind });
        record({ prompted: result.prompted, ...(result.acpSessionId && { acpSessionId: result.acpSessionId }) });
        return result;
      }
      const pair = await openSessionForCourse(courseId, detail, call?.signal);
      session = pair.session;
      const summary = detail ? await summaryForDetail(detail) : '';
      const parts = [summary, text];
      if (call?.kind === 'teaching' && detail?.study?.mode !== 'review' && !lessonProtocolSent.has(session.acpSessionId)) {
        const settings = getSettings();
        parts.unshift(lessonProtocolText(detail?.course ?? { kind: settings.defaultCourseKind, locale: settings.locale }));
        lessonProtocolSent.add(session.acpSessionId);
      }
      setAgentStatus(courseId, 'running');
      const response = await session.prompt(parts.filter(Boolean).join('\n\n'), call?.signal ? { signal: call.signal } : {});
      setAgentStatus(courseId, 'idle');
      record({ prompted: true, acpSessionId: session.acpSessionId, stopReason: response.stopReason });
      return { prompted: true, acpSessionId: session.acpSessionId };
    } catch (error) {
      const crashed = (error as { code?: unknown } | null)?.code === 'agent_crashed' || session?.state === 'error';
      if (crashed && session && sessionByCourse.get(courseId)?.session === session) {
        const pair = forgetSession(courseId);
        await pair?.service.closeCourseSession(courseId, { forgetBinding: false }).catch(() => undefined);
      }
      if (crashed) setAgentStatus(courseId, 'crashed');
      else if (lastStatusByCourse.get(courseId) !== 'crashed') setAgentStatus(courseId, 'idle');
      record({ prompted: false, error: error instanceof Error ? error.message : String(error) });
      throw error;
    } finally {
      release();
    }
  };

  bridge.cancel = async (courseId: CourseId): Promise<void> => {
    if (options.promptBridge?.cancel) return options.promptBridge.cancel(courseId);
    await serviceForCourse(courseId).cancel(courseId).catch(() => undefined);
  };

  const createdModule = createCourseLearningModule(app, {
    root,
    repositories: repos,
    events,
    logger,
    now,
    prompt: bridge,
    lectureService,
    bindActiveLesson: (courseId, lessonId) => classroom.bindActiveLesson(courseId, lessonId),
    onBooksAttached: async (courseId, books, signal) => {
      for (const selected of books) {
        const book = await shelf.getBook(selected.id, signal);
        if (book) await grantBookForCourse(courseId, book, signal, selected.picks);
      }
      const detail = await activeModule().store.needDetail(courseId, signal);
      await serviceForCourse(courseId).refreshWorkspaceInstructions(courseId, await instructions(detail));
    },
    missedResolver: missedExamResolver(shelf, documentBackend),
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
      spans && spans.length > 0 ? spans : book.picks?.length ? book.picks : [[1, Math.max(1, book.pages)]];
    await shelf.access.grantBook(courseId, book, resolvedSpans, signal);
    const current: Record<string, readonly (readonly [number, number])[]> = { ...(grantsState.grants[courseId] ?? {}) };
    current[book.id] = resolvedSpans.map(
      (span) => [span[0], span[1]] as [number, number],
    );
    grantsState = { version: 1, grants: { ...grantsState.grants, [courseId]: current } };
    await enqueueGrantsWrite();
  };

  const prepareCourse = async (input: CreateCourseInput, call: CourseCallContext): Promise<CreateCourseInput> => {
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
    return enriched;
  };
  const onCourseImported = async (courseId: CourseId) => {
    const detail = await createdModule.store.detail(courseId);
    if (!detail) return;
    for (const selected of [...(detail.course.books ?? []), ...(detail.course.exam?.files ?? [])]) {
      const book = await shelf.getBook(selected.id);
      if (book) await grantBookForCourse(courseId, book, undefined, detail.course.books?.find(({ id }) => id === selected.id)?.picks);
    }
  };
  const basePorts = createdModule.servicePorts;
  const servicePorts: GrindServicePorts = {
    ...basePorts,
    createCourse: async (input, call) => basePorts.createCourse(await prepareCourse(input, call), call),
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
      const current = appliedSettingsByCourse.get(courseId);
      if (current) appliedSettingsByCourse.set(courseId, { ...current, effort });
      askEffort.noteManualChange(courseId, effort);
    },
  };

  const requireBook = async (id: string, signal?: AbortSignal) => {
    const book = await shelf.getBook(id, signal);
    if (!book) throw new GrindError('not_found', 'Material not found');
    return book;
  };
  const changeBook = async (courseId: CourseId, id: string, signal?: AbortSignal, range?: Span) => {
    const book = range ? await requireBook(id, signal) : undefined;
    const picks = range && book ? validatePicks([range], book.pages) : undefined;
    const detail = await createdModule.store.change(courseId, ({ course }) => {
      if (!course.books?.some((item) => item.id === id)) throw new GrindError('not_found', 'Book is not attached');
      const books = course.books.flatMap((item) => item.id !== id ? [item] : picks ? [{ ...item, picks }] : []);
      return { books: books.length ? books : undefined };
    }, 'local', signal);
    if (book && picks) await grantBookForCourse(courseId, book, signal, picks);
    else {
      delete grantsState.grants[courseId]?.[id];
      await access.revokeBook(courseId, id);
      await enqueueGrantsWrite();
    }
    await serviceForCourse(courseId).refreshWorkspaceInstructions(courseId, await instructions(detail));
    return { revision: detail.revision };
  };
  const saveArtifact = async (artifact: { fileName: string; content: string }) => {
    const folder = `${root}/课程导出`;
    if (!vault.getAbstractFileByPath(folder)) await vault.createFolder(folder);
    return writeTextNonOverwrite(vault, folder, artifact.fileName, artifact.content);
  };
  const domainControllers: PartialGrindDomainMap = {
    ...createdModule.domainControllers,
    whiteboard: createdModule.course.lectureDomain,
    model: modelDomain,
    voice: voiceSuite.controller,
    library: {
      chooseBooks: async (courseId, input, signal) => {
        const books = input.books && await Promise.all(input.books.map(async ({ bookId, from, to }) => {
          const book = await requireBook(bookId, signal);
          return toCourseBook(book, from || to ? [[from ?? 1, to ?? book.pages]] : book.picks);
        }));
        return createdModule.course.chooseBooks(courseId, input.choice, books, input.topic, signal);
      },
      setBookRange: (courseId, id, from, to, signal) => changeBook(courseId, id, signal, [from, to ?? from]),
      removeBook: (courseId, id, signal) => changeBook(courseId, id, signal),
    },
    share: {
      exportOfflineHtml: async (courseId, config, signal) => {
        const detail = await createdModule.store.needDetail(courseId, signal);
        const lessonId = detail.course.open ?? detail.boards.keys().next().value;
        if (!lessonId) throw new GrindError('not_found', 'Open a lesson before exporting it');
        const output = { target: 'memory' as const, ...(signal && { signal }) };
        return saveArtifact(config?.includeAnswers
          ? await exportService.exportPersonalNotesHtml(courseId, lessonId, output)
          : await exportService.exportSharedLessonHtml(courseId, lessonId, output));
      },
      exportCoursePackage: async (courseId, _config, signal) =>
        saveArtifact(await exportService.exportCoursePackage(courseId, { target: 'memory', ...(signal && { signal }) })),
      importCoursePackage: async ({ path }, signal) => {
        const file = vault.getAbstractFileByPath(path);
        if (!(file instanceof TFile)) throw new GrindError('not_found', 'Course package not found');
        const result = await importCoursePackage(JSON.parse(await vault.read(file)), {
          repositories: { courses: repos.courses, study: repos.study }, shelf: () => shelf.listBooks(signal),
          now, ...(signal && { signal }),
        });
        await onCourseImported(result.courseId);
        events.emit('course:updated', { courseId: result.courseId, revision: 1, source: 'controller' });
        return { courseId: result.courseId };
      },
    },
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
  const textbooks = new TextbookService({ search: createPublicTextbookSearch() });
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
    shelf,
    onCourseImported: (id) => onCourseImported(asCourseId(id)),
    root,
    events,
    now,
    voiceSuite,
    applyMigratedSettings: async (settings) => {
      if (!options.updateSettings || settings.picturesEnabled === undefined) return;
      await options.updateSettings({ picturesEnabled: settings.picturesEnabled });
    },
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

  let activeHomeView: DshHomeView | null = null;
  let pendingHomeIntake: GrindPrefill | undefined;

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
      prepareCourse,
      onCourseImported,
      vaultRoot: root,
      onHomeViewChange: (view) => {
        activeHomeView = view;
        if (view && pendingHomeIntake) {
          const intake = pendingHomeIntake;
          pendingHomeIntake = undefined;
          view.prefillTopic(intake);
        }
      },
      pluginVersion: options.pluginVersion,
      now,
    }),
    ...createCourseLearningRouteRenderers(createdModule.course, {
      openShare: openShareModal,
      getAgentText: (courseId) => agentTextByCourse.get(courseId) ?? '',
      getToolTitles: (courseId) => toolTitlesByCourse.get(courseId) ?? [],
      recognizeHandwriting: (png, signal) => documentBackend.recognizeHandwritingImage(png, signal),
      handDeskAvailable: () => documentBackend.handwritingAvailability(),
      onPickBooks: (courseId) => {
        const picker = new LibraryShelfModal(app, {
          app, shelf, courseId,
          onApplySelection: async (id, picks) => {
            const book = toCourseBook(await requireBook(id), picks);
            await createdModule.course.chooseBooks(courseId, 'use', [book]);
            picker.close();
          },
        });
        picker.open();
      },
    }),
    whiteboard: (ctx) => {
      const voice = createWhiteboardVoiceAdapter(voiceSuite, () => ctx.i18n.getLocale());
      ctx.component.register(() => voice.dispose());
      const openTab = (courseId: CourseId, lessonId: string) => ctx.navigate({ kind: 'course', courseId, lessonId });
      const nextLesson = async (courseId: CourseId, lessonId: string) => {
        const model = await createdModule.course.getPageModel(courseId, ctx.signal);
        if (!model || ctx.signal.aborted) return;
        const next = model.lessons[model.lessons.findIndex((lesson) => lesson.id === lessonId) + 1];
        if (!next) return ctx.navigate({ kind: 'course', courseId });
        if (next.kind === 'test') return openTab(courseId, next.id);
        await createdModule.course.openLessonAsync(courseId, next.id, ctx.signal);
        if (!ctx.signal.aborted) ctx.navigate({ kind: 'whiteboard', courseId, lessonId: next.id });
      };
      return createWhiteboardRouteRenderer({
        classroom, voice,
        ...(pictureLibrary && { pictures: pictureLibrary }),
        integrations: {
          onAsk: (sessionKey, question) => askEffort.withAsk(sessionKey, question.effort, () => classroom.ask(sessionKey, {
            text: question.text,
            ...(question.circled ? { circled: question.circled } : {}),
          })),
          onOpenQuiz: openTab,
          onOpenWork: openTab,
          onNextLesson: (courseId, lessonId) => {
            void nextLesson(courseId, lessonId).catch(() => { if (!ctx.signal.aborted) openTab(courseId, lessonId); });
          },
          onSetPace: async (courseId, lessonId, pace) => {
            await createdModule.course.setPace(courseId, lessonId, pace, ctx.signal);
          },
          getDefaultRate: () => voiceSuite.prefs.rate,
          voiceSuite,
          openVoiceSettings: () => new HomeVoiceModal({
            app, suite: voiceSuite, locale: ctx.i18n.getLocale(),
          }).open(),
          isRunning,
          onOpenSample: () => new SampleLessonModal({
            app, kit: createDesignKit(), locale: getSettings().locale, suite: voiceSuite,
          }).open(),
          onTitleLoaded: (lessonTitle) => {
            if (ctx.route.kind !== 'whiteboard') return;
            const courseTitle = courseFor(ctx.route.courseId)?.topic;
            if (courseTitle) ctx.updateChrome({ courseTitle, lessonTitle });
          },
          renderExperiment: createExperimentRenderPort(),
          renderDocument: createDocumentRenderPort(shelf, documentBackend),
          getDocumentPage: async (bookId, page) => (await shelf.getPage(bookId, page).catch(() => null)) ?? undefined,
          renderRetell: createSpokenRetellPort(voiceSuite),
          openShare: openShareModal,
          exportLesson,
        },
      })(ctx);
    },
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
    askEffort,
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
    prefillHome(intake: GrindPrefill) {
      if (activeHomeView) {
        activeHomeView.prefillTopic(intake);
      } else {
        pendingHomeIntake = intake;
      }
    },
    migrateDsh,
    getSessionService(courseId?: CourseId) {
      return courseId !== undefined ? serviceForCourse(courseId) : getService();
    },
    async reconnectCourse(courseId: CourseId, signal?: AbortSignal) {
      const detail = await createdModule.store.detail(courseId, signal);
      return (await openSessionForCourse(courseId, detail, signal, true)).session;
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
    closeCourseSession,
    dispose() {
      if (disposePromise) return disposePromise;
      disposePromise = (async () => {
        permissionGate.dispose();
        classroom.dispose();
        await activityQueue;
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
