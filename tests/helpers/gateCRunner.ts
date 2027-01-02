import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

import { createPluginManifest, loadPlugin, unloadPlugin } from '@test/obsidian/app';
import type { App } from 'obsidian';

import { GrindPlugin } from '@/app/GrindPlugin';
import type { CoursePromptReportEntry, GrindRuntime } from '@/app/GrindRuntime';
import { createGrindRuntime } from '@/app/GrindRuntime';
import type { AgentCapabilities } from '@/contracts/agent';
import { createVaultPaths } from '@/contracts/paths';
import type { GrindSettings } from '@/contracts/settings';
import type { CourseService } from '@/core/course';
import { localDay } from '@/core/model/course/types';

import { DiskVault } from './DiskVault';

export type GateCBackend = 'dsh' | 'claude' | 'codex';

export interface GateCStageResult {
  readonly name: string;
  readonly status: 'passed' | 'failed' | 'blocked' | 'skipped';
  readonly durationMs: number;
  readonly detail?: string;
  readonly evidence?: Record<string, unknown>;
}

export interface GateCLoopReport {
  readonly backend: GateCBackend;
  readonly vaultDir: string;
  readonly startedAt: string;
  readonly finishedAt: string;
  readonly settings: { readonly backend: string; readonly cliPath: string; readonly model: string; readonly effort: string };
  readonly capabilities?: AgentCapabilities;
  readonly controlPlane: {
    sessionOpened: boolean;
    acpSessionId?: string;
    internalCourseId?: string;
    afterRestartSessionId?: string;
    nativeSessionReusedOnRestart?: boolean;
  };
  readonly stages: readonly GateCStageResult[];
  readonly promptHistoryBeforeRestart: readonly CoursePromptReportEntry[];
  readonly promptHistoryAfterRestart: readonly CoursePromptReportEntry[];
  readonly agentReplyExcerpt?: string;
  readonly clockAdvancedTo?: string;
  readonly vaultFilesOnDisk: readonly string[];
  readonly exportedNotePath?: string;
  readonly secretsLeaked: boolean;
  readonly accepted: boolean;
  readonly blockedReason?: string;
}

export interface RunGateCLoopInput {
  readonly backend: GateCBackend;
  readonly vaultDir: string;
  readonly cliPath: string;
  readonly model: string;
  readonly effort: GrindSettings['effort'];
  readonly reportPath: string;
  readonly mainJsPath?: string;
  readonly expectAuthBlock?: boolean;
}

const REAL_TIMEOUTS = {
  initializeTimeoutMs: 90_000,
  requestTimeoutMs: 120_000,
  promptIdleTimeoutMs: 240_000,
  promptTimeoutMs: 900_000,
  cancelTimeoutMs: 15_000,
};

const SOURCE_NOTE_REL = '素材/折扣计算笔记.md';
const SOURCE_NOTE_WIKI = '[[素材/折扣计算笔记|折扣计算笔记]]';
const SOURCE_NOTE_BODY = [
  '# 折扣计算笔记',
  '',
  '折扣表示现价是原价的百分之几：八折就是按原价的 80% 出售。',
  '计算公式：现价 = 原价 × 折扣率，例如原价 200 元的商品打八折，现价是 200 × 80% = 160 元。',
  '满减是另一种促销方式：满 200 减 30，需要先比较门槛再计算实付金额。',
  '',
].join('\n');

function localDayAtOffset(days: number, from: Date): string {
  return localDay(new Date(from.getTime() + days * 86_400_000));
}

function listVaultFiles(dir: string): string[] {
  const out: string[] = [];
  const walk = (sub: string): void => {
    const full = sub ? join(dir, sub) : dir;
    for (const entry of readdirSync(full, { withFileTypes: true })) {
      if (entry.name.startsWith('.')) continue;
      const rel = sub ? `${sub}/${entry.name}` : entry.name;
      if (rel === 'DSH-Grind/workspaces') continue;
      if (entry.isDirectory()) walk(rel);
      else out.push(rel);
    }
  };
  if (existsSync(dir)) walk('');
  return out.sort().slice(0, 300);
}

async function openHost(vaultDir: string, settings: GrindSettings, clock: { current: Date }, mainJsPath?: string) {
  const diskVault = await DiskVault.open(vaultDir);
  const app: App = (await import('@test/obsidian/app')).createMockApp();
  (app as unknown as { vault: unknown }).vault = diskVault.asObsidianVault();

  const plugin = new GrindPlugin(app, createPluginManifest(), {
    runtimeFactory: (host) =>
      createGrindRuntime({
        app: host.app,
        getSettings: () => host.settings,
        events: host.events,
        logger: host.logger.child('runtime'),
        now: () => clock.current,
        timeouts: REAL_TIMEOUTS,
        ...(mainJsPath ? { mainJsPath } : {}),
      }),
  });
  await plugin.saveData(settings);
  await loadPlugin(plugin);
  const runtime = plugin.runtime;
  if (!runtime) throw new Error('GrindPlugin runtime missing after load');
  return { app, diskVault, plugin, runtime };
}

async function closeHost(host: { plugin: GrindPlugin; runtime: GrindRuntime } | undefined): Promise<void> {
  if (!host) return;
  unloadPlugin(host.plugin);
  await host.runtime.dispose();
}

function requireAllPromptsOk(history: readonly CoursePromptReportEntry[], label: string): void {
  const errors = history.filter((entry) => entry.error || !entry.prompted);
  if (errors.length > 0) {
    throw new Error(`${label}: prompt bridge reported errors: ${errors.map((e) => e.error ?? 'prompted=false').join(' | ')}`);
  }
}

export async function runGateCLoop(input: RunGateCLoopInput): Promise<GateCLoopReport> {
  const { backend, vaultDir } = input;
  mkdirSync(vaultDir, { recursive: true });
  const clock = { current: new Date() };
  const settings: GrindSettings = {
    schemaVersion: 1,
    backend,
    cliPath: input.cliPath,
    customCommand: '',
    customArgs: [],
    model: input.model,
    effort: input.effort,
    vaultRoot: 'DSH-Grind',
    defaultCourseKind: 'short',
    locale: 'zh',
    picturesEnabled: false,
    externalStorageDir: '',
    localWhisperUrl: '',
  };
  const paths = createVaultPaths(settings.vaultRoot);
  const stages: GateCStageResult[] = [];
  const controlPlane: GateCLoopReport['controlPlane'] = {
    sessionOpened: false,
  };
  let promptHistoryBeforeRestart: readonly CoursePromptReportEntry[] = [];
  let promptHistoryAfterRestart: readonly CoursePromptReportEntry[] = [];
  let agentReplyExcerpt: string | undefined;
  let clockAdvancedTo: string | undefined;
  let exportedNotePath: string | undefined;
  let negotiatedCapabilities: AgentCapabilities | undefined;
  let secretsLeaked = false;
  let blockedReason: string | undefined;
  let courseId: string | undefined;
  let lessonId: string | undefined;

  const mutableControl = controlPlane as {
    sessionOpened: boolean;
    acpSessionId?: string;
    internalCourseId?: string;
    afterRestartSessionId?: string;
    nativeSessionReusedOnRestart?: boolean;
  };

  let host: Awaited<ReturnType<typeof openHost>> | undefined;
  let halted = false;
  const startedAt = new Date().toISOString();

  let currentStage: string | null = null;
  const persistProgress = (): void => {
    writeFileSync(
      `${input.reportPath}.progress.json`,
      JSON.stringify({ backend, updatedAt: new Date().toISOString(), halted, runningStage: currentStage, stages }, null, 2),
      'utf8',
    );
  };

  const runStage = async (name: string, body: () => Promise<Omit<GateCStageResult, 'name' | 'status' | 'durationMs'> & { status?: 'blocked' }>): Promise<void> => {
    if (halted) {
      stages.push({ name, status: 'skipped', durationMs: 0 });
      persistProgress();
      return;
    }
    const start = Date.now();
    currentStage = name;
    persistProgress();
    try {
      const result = await body();
      const durationMs = Date.now() - start;
      if (result.status === 'blocked') {
        stages.push({ name, status: 'blocked', durationMs, ...(result.detail !== undefined ? { detail: result.detail } : {}), ...(result.evidence ? { evidence: result.evidence } : {}) });
        halted = true;
        blockedReason = result.detail ?? name;
      } else {
        stages.push({ name, status: 'passed', durationMs, ...(result.detail !== undefined ? { detail: result.detail } : {}), ...(result.evidence ? { evidence: result.evidence } : {}) });
      }
    } catch (error) {
      const durationMs = Date.now() - start;
      const message = error instanceof Error ? error.message : String(error);
      const history = host?.runtime.getPromptHistory(courseId as never) ?? [];
      const lastPromptError = history.filter((entry) => entry.error).at(-1)?.error;
      const combined = lastPromptError && !message.includes(lastPromptError) ? `${message} | prompt error: ${lastPromptError}` : message;
      if (input.expectAuthBlock && /Authentication required|auth/i.test(combined)) {
        stages.push({ name, status: 'blocked', durationMs, detail: combined });
        halted = true;
        blockedReason = combined;
      } else {
        stages.push({ name, status: 'failed', durationMs, detail: combined });
        halted = true;
      }
    }
    currentStage = null;
    persistProgress();
  };

  const writeReport = (accepted: boolean): GateCLoopReport => {
    const report: GateCLoopReport = {
      backend,
      vaultDir,
      startedAt,
      finishedAt: new Date().toISOString(),
      settings: { backend, cliPath: input.cliPath, model: input.model, effort: input.effort },
      controlPlane: { ...mutableControl },
      ...(negotiatedCapabilities ? { capabilities: negotiatedCapabilities } : {}),
      stages: [...stages],
      promptHistoryBeforeRestart: [...promptHistoryBeforeRestart],
      promptHistoryAfterRestart: [...promptHistoryAfterRestart],
      ...(agentReplyExcerpt !== undefined ? { agentReplyExcerpt } : {}),
      ...(clockAdvancedTo !== undefined ? { clockAdvancedTo } : {}),
      vaultFilesOnDisk: listVaultFiles(vaultDir),
      ...(exportedNotePath !== undefined ? { exportedNotePath } : {}),
      secretsLeaked,
      accepted,
      ...(blockedReason !== undefined ? { blockedReason } : {}),
    };
    mkdirSync(dirname(input.reportPath), { recursive: true });
    writeFileSync(input.reportPath, JSON.stringify(report, null, 2), 'utf8');
    return report;
  };

  try {
    host = await openHost(vaultDir, settings, clock, input.mainJsPath);
    await host.diskVault.create(SOURCE_NOTE_REL, SOURCE_NOTE_BODY);
    const activeNote = host.diskVault.getAbstractFileByPath(SOURCE_NOTE_REL);
    if (activeNote) {
      (host.app.workspace as unknown as { getActiveFile: () => unknown }).getActiveFile = () => activeNote;
    }

    await runStage('01-current-note-to-course-and-diagnostic-questions', async () => {
      const currentSource = host!.runtime.shellData.getCurrentNoteSource?.();
      if (!currentSource || currentSource.type !== 'vault-note') {
        throw new Error(`Current note source not exposed: ${JSON.stringify(currentSource)}`);
      }
      const route = await host!.plugin.startCourseFromCurrentNote();
      if (route.kind !== 'course') throw new Error('Expected course route from current note');
      courseId = String(route.courseId);
      mutableControl.internalCourseId = String(courseId);

      const service = host!.runtime.module.course;
      const detail = await service.store.needDetail(route.courseId);
      const sessionObj = host!.runtime.getSessionService(route.courseId).getSession(route.courseId);
      negotiatedCapabilities = (sessionObj as unknown as { capabilities?: AgentCapabilities } | undefined)?.capabilities;
      const promptEntries = host!.runtime.getPromptHistory(route.courseId);
      const lastPrompt = promptEntries.at(-1);
      mutableControl.sessionOpened = lastPrompt?.prompted === true;
      if (lastPrompt?.acpSessionId) mutableControl.acpSessionId = lastPrompt.acpSessionId;

      const agentFileAbs = join(vaultDir, paths.agentFile(route.courseId));
      const courseFileAbs = join(vaultDir, paths.courseFile(route.courseId));
      const courseOnDisk = existsSync(courseFileAbs) ? JSON.parse(readFileSync(courseFileAbs, 'utf8')) as Record<string, unknown> : null;
      const agentJsonRaw = existsSync(agentFileAbs) ? readFileSync(agentFileAbs, 'utf8') : '';
      const agentOnDisk = agentJsonRaw ? (JSON.parse(agentJsonRaw) as Record<string, unknown>) : null;
      const agentData = (agentOnDisk?.data as Record<string, unknown> | undefined) ?? agentOnDisk;
      const nativeAcpId = agentData?.acpSessionId;
      if (!agentOnDisk || !agentData || typeof nativeAcpId !== 'string') {
        throw new Error(`agent.json missing native acpSessionId at ${agentFileAbs}`);
      }
      mutableControl.acpSessionId = nativeAcpId;
      if (nativeAcpId === String(route.courseId)) {
        throw new Error('course.json sessionId and native acpSessionId were mixed');
      }
      if (!courseOnDisk) throw new Error('course.json not persisted on disk');

      requireAllPromptsOk(promptEntries, 'createCourse');
      if (detail.course.rounds.length === 0 || detail.course.rounds.every((round) => round.questions.length === 0)) {
        throw new Error('course_ask MCP tool did not persist diagnostic rounds into Vault course');
      }
      requireAllPromptsOk(promptEntries, 'createCourse');
      const routeInfo = host!.runtime.getRoute(route.courseId);
      return {
        detail: `Current note created course and persisted ${detail.course.rounds.length} diagnostic round(s) on disk`,
        evidence: {
          courseId: String(route.courseId),
          nativeAcpSessionId: nativeAcpId,
          bindingAgentId: agentData.agentId,
          courseSessionIdField: detail.course.sessionId,
          rounds: detail.course.rounds.map((r) => ({ id: r.id, questionCount: r.questions.length })),
          phase: detail.view.phase,
          courseJsonOnDisk: existsSync(courseFileAbs),
          agentJsonOnDisk: existsSync(agentFileAbs),
          workspaceDir: paths.workspaceDir(route.courseId),
          mcpRouteTokenLeakedToDisk: Boolean(routeInfo && (agentJsonRaw.includes(routeInfo.token) || JSON.stringify(courseOnDisk).includes(routeInfo.token))),
          toolTitles: host!.runtime.getToolTitles(route.courseId),
        },
      };
    });

    const serviceOf = (): CourseService => host!.runtime.module.course;

    await runStage('02-intake-answers', async () => {
      const service = serviceOf();
      const cid = courseId as never;
      const answeredBatches: { id: string; count: number }[] = [];
      let page = await service.getPageModel(cid);
      for (let guard = 0; guard < 6 && page; guard += 1) {
        if (page.phase !== 'asking') break;
        const batch = page.intakeBatch;
        if (!batch) break;
        const answers = batch.questions.map((q) => q.options.find((label) => label !== q.none) ?? q.options[0]!);
        answeredBatches.push({ id: batch.id, count: batch.questions.length });
        if (batch.id === 'basics') {
          await service.answerBasics(cid, answers);
        } else {
          await host!.plugin.controller.answerIntake(cid, batch.id, answers);
        }
        page = await service.getPageModel(cid);
      }
      requireAllPromptsOk(host!.runtime.getPromptHistory(cid), 'answerIntake');
      if (!page || page.phase !== 'draft' || page.lessons.length === 0) {
        throw new Error(`Expected route draft after intake, got phase=${page?.phase}, lessons=${page?.lessons.length ?? 0}`);
      }
      return {
        detail: `Intake answered and agent planned ${page.lessons.length} lessons`,
        evidence: {
          answeredBatches,
          phase: page.phase,
          lessonCount: page.lessons.length,
          lessonTitles: page.lessons.map((l) => l.title),
          planNote: page.planNote ?? '',
        },
      };
    });

    await runStage('03-route-edit-and-confirm', async () => {
      const service = serviceOf();
      const cid = courseId as never;
      const before = await service.getPageModel(cid);
      if (!before) throw new Error('Course missing before route edit');
      const lessons = before.lessons.map((l, index) => ({
        id: l.id,
        kind: (l.kind === 'test' ? 'test' : 'lesson') as 'test' | 'lesson',
        title: l.title,
        goal: l.goal,
        points: [...l.points],
        minutes: l.minutes + (index === 0 ? 1 : 0),
        day: l.day,
        ...(l.unit !== undefined ? { unit: l.unit } : {}),
      }));
      await host!.plugin.controller.updateRoute(cid, lessons);
      await host!.plugin.controller.confirmRoute(cid);
      const after = await service.getPageModel(cid);
      if (!after?.confirmed || after.phase !== 'learning') {
        throw new Error(`Route was not confirmed into learning: phase=${after?.phase}, confirmed=${after?.confirmed}`);
      }
      const courseJsonDisk = JSON.parse(readFileSync(join(vaultDir, paths.courseFile(cid)), 'utf8')) as Record<string, unknown>;
      const courseDiskData = (courseJsonDisk.data as Record<string, unknown> | undefined) ?? courseJsonDisk;
      const planByDisk = (courseDiskData.plan as { by?: string } | undefined)?.by;
      if (planByDisk !== 'learner') {
        throw new Error(`Expected course.json plan.by to be learner after updateRoute, got ${String(planByDisk)}`);
      }
      return {
        detail: 'Route edited by learner and confirmed into learning, persisted on disk',
        evidence: {
          planRev: after.planRev ?? null,
          confirmed: after.confirmed,
          phase: after.phase,
          planByOnDisk: planByDisk,
        },
      };
    });

    await runStage('04-whiteboard-lesson', async () => {
      const service = serviceOf();
      const cid = courseId as never;
      const page = await service.getPageModel(cid);
      const firstLesson = page?.lessons.find((l) => l.kind !== 'test') ?? page?.lessons[0];
      if (!firstLesson) throw new Error('No lesson to open');
      lessonId = firstLesson.id;
      await host!.plugin.controller.openLesson(cid, lessonId);
      requireAllPromptsOk(host!.runtime.getPromptHistory(cid), 'openLesson');
      const snap = await host!.runtime.repos.lectures.load(cid, lessonId);
      const segments = snap?.value.segments ?? [];
      const lectureFileAbs = join(vaultDir, paths.lectureFile(cid, lessonId));
      if (segments.length === 0 || !existsSync(lectureFileAbs)) {
        throw new Error(`whiteboard_teach produced ${segments.length} segments (file exists=${existsSync(lectureFileAbs)})`);
      }
      const types = new Set<string>();
      for (const segment of segments) {
        for (const step of segment.steps) {
          if (step.do) types.add(step.do.type);
        }
      }
      return {
        detail: `Whiteboard lesson taught via whiteboard_teach (${segments.length} segment(s)) and saved on disk`,
        evidence: {
          lessonId,
          segmentCount: segments.length,
          actionTypes: [...types],
          segmentTitles: segments.map((s) => s.title),
          lectureFileOnDisk: lectureFileAbs,
        },
      };
    });

    await runStage('05-ask-question', async () => {
      const cid = courseId as never;
      const runtime = host!.runtime;
      const textBeforeLen = runtime.getAgentText(cid).length;
      const boardBefore = (await runtime.repos.lectures.load(cid, lessonId as never))?.value.segments.length ?? 0;
      const histBefore = runtime.getPromptHistory(cid).length;
      await host!.plugin.controller.ask(cid, '请用两三句话简短回答：这节课最容易弄错的地方是什么？');
      requireAllPromptsOk(runtime.getPromptHistory(cid).slice(histBefore), 'ask');
      const reply = runtime.getAgentText(cid).slice(textBeforeLen);
      const boardAfter = (await runtime.repos.lectures.load(cid, lessonId as never))?.value.segments.length ?? 0;
      if (!reply.trim() && boardAfter <= boardBefore) {
        throw new Error('Question prompt produced neither assistant text reply nor new board answer segment');
      }
      agentReplyExcerpt = reply.trim().slice(0, 600);
      return {
        detail: 'Follow-up question answered by real agent after course question prompt',
        evidence: {
          replyChars: reply.trim().length,
          boardSegmentsBefore: boardBefore,
          boardSegmentsAfter: boardAfter,
          replyExcerpt: reply.trim().slice(0, 300),
        },
      };
    });

    await runStage('06-quiz-create-and-answer', async () => {
      const service = serviceOf();
      const cid = courseId as never;
      const lid = lessonId as string;
      const histBefore = host!.runtime.getPromptHistory(cid).length;
      await service.requestQuiz(cid, lid);
      requireAllPromptsOk(host!.runtime.getPromptHistory(cid).slice(histBefore), 'requestQuiz');
      const page = await service.getPageModel(cid);
      const quizView = page?.lessons.find((l) => l.id === lid)?.quiz;
      if (!quizView) throw new Error('course_quiz did not create a quiz visible in page model');
      if (JSON.stringify(quizView).includes('"right"')) {
        throw new Error('Unanswered quiz view model leaked correct answer right field');
      }
      const snap = await host!.runtime.repos.quizzes.load(cid, lid, quizView.no);
      if (!snap) throw new Error('Stored quiz missing in repository');
      const questions = snap.value.questions;
      const answers = questions.map((q, index) => {
        if (index !== 0) return q.right;
        return Array.isArray(q.right) ? q.right.slice(0, 1) : (q.right + 1) % q.options.length;
      });
      if (answers.some(Array.isArray)) await service.answerQuiz(cid, lid, quizView.no, answers);
      else await host!.plugin.controller.answerQuiz(cid, lid, quizView.no, answers.filter((choice) => typeof choice === 'number'));
      const answeredSnap = await host!.runtime.repos.quizzes.load(cid, lid, quizView.no);
      const afterPage = await service.getPageModel(cid);
      const afterQuiz = afterPage?.lessons.find((l) => l.id === lid)?.quiz;
      const quizFileAbs = join(vaultDir, paths.quizFile(cid, lid, quizView.no));
      if (!answeredSnap?.value.answeredAt || !afterQuiz?.done || !existsSync(quizFileAbs)) {
        throw new Error('Quiz answers were not persisted as completed on disk');
      }
      return {
        detail: `Quiz ${quizView.no} generated by course_quiz, answer-protected before submit, graded and saved on disk`,
        evidence: {
          quizNo: quizView.no,
          questionCount: questions.length,
          correctCount: afterQuiz.correct,
          answersRevealedAfterSubmit: Boolean(afterQuiz.items[0] && 'right' in afterQuiz.items[0]),
          quizFileOnDisk: quizFileAbs,
        },
      };
    });

    await runStage('07-spaced-review-recall', async () => {
      const service = serviceOf();
      const cid = courseId as never;
      const today = localDay(clock.current);
      let targetDay = today;
      let view = await service.recall.view(targetDay);
      for (let offset = 1; offset <= 40 && view.cards.length === 0; offset += 1) {
        targetDay = localDayAtOffset(offset, clock.current);
        view = await service.recall.view(targetDay);
      }
      if (view.cards.length === 0) throw new Error('No recall cards scheduled from completed quiz');
      const initialToday = localDay(clock.current);
      if (targetDay !== initialToday) {
        clock.current = new Date(`${targetDay}T12:00:00`);
        clockAdvancedTo = targetDay;
      }
      const card = view.cards[0]!;
      const result = await host!.plugin.controller.answerRecall(card.id, 0);
      if (result.cardId !== card.id || typeof result.correct !== 'boolean') {
        throw new Error(`answerRecall returned unexpected result: ${JSON.stringify(result)}`);
      }
      const records = service.recall.cardsForCourse(cid);
      const recallFileAbs = join(vaultDir, paths.root, 'recall', 'cards.json');
      const recallFileExists = existsSync(recallFileAbs);
      let duplicateRejected = false;
      try {
        await host!.plugin.controller.answerRecall(card.id, 0);
      } catch {
        duplicateRejected = true;
      }
      if (records.length === 0 || !duplicateRejected) {
        throw new Error(`Recall record not tracked or same-day duplicate not rejected (records=${records.length}, duplicateRejected=${duplicateRejected})`);
      }
      const recallFileCandidates = listVaultFiles(vaultDir).filter((p) => p.includes('recall'));
      if (!recallFileExists && recallFileCandidates.length === 0) {
        throw new Error('Recall cards JSON not found on disk');
      }
      return {
        detail: 'Spaced review card answered via controller and persisted to Vault recall storage',
        evidence: {
          cardId: card.id,
          correct: result.correct,
          nextDue: result.due ?? null,
          dueCardsOnTargetDay: view.cards.length,
          initialToday,
          clockAdvancedTo: clockAdvancedTo ?? null,
          duplicateSameDayRejected: duplicateRejected,
          recallFilesOnDisk: recallFileCandidates,
        },
      };
    });

    let beforeRestartSnapshot: Record<string, unknown> = {};
    await runStage('08-restart-recovery-and-resume', async () => {
      const cid = courseId as never;
      const lid = lessonId as never;
      const service = serviceOf();
      const pageBefore = await service.getPageModel(cid);
      const boardBefore = await host!.runtime.repos.lectures.load(cid, lid);
      const recallBefore = service.recall.cardsForCourse(cid).length;
      const oldAcpSessionId = mutableControl.acpSessionId;
      promptHistoryBeforeRestart = [...host!.runtime.getPromptHistory(cid)];
      beforeRestartSnapshot = {
        lessons: pageBefore?.lessons.length ?? 0,
        segments: boardBefore?.value.segments.length ?? 0,
        recallRecords: recallBefore,
        oldAcpSessionId,
      };

      const runtime1 = host!.runtime;
      const service1 = runtime1.getSessionService(cid);
      await closeHost(host);
      host = undefined;
      const sessionAfterDispose = service1.getSession(cid);
      if (sessionAfterDispose) throw new Error('Old ACP session still active after plugin unload/dispose');

      const restartedHost = await openHost(vaultDir, settings, clock, input.mainJsPath);
      host = restartedHost;
      const service2 = restartedHost.runtime.module.course;
      await service2.ready();
      const pageAfter = await service2.getPageModel(cid);
      const boardAfter = await restartedHost.runtime.repos.lectures.load(cid, lid);
      const recallAfter = service2.recall.cardsForCourse(cid).length;
      const quizAfter = pageAfter?.lessons.find((l) => l.id === (lid as string))?.quiz;

      if (
        !pageAfter ||
        !pageAfter.confirmed ||
        pageAfter.lessons.length !== beforeRestartSnapshot.lessons ||
        (boardAfter?.value.segments.length ?? 0) !== beforeRestartSnapshot.segments ||
        !quizAfter?.done ||
        recallAfter < recallBefore
      ) {
        throw new Error('Vault local state did not fully recover after restart');
      }

      const resumed = await restartedHost.runtime.reconnectCourse(cid);
      mutableControl.afterRestartSessionId = String(resumed.acpSessionId);
      mutableControl.nativeSessionReusedOnRestart = String(resumed.acpSessionId) === oldAcpSessionId;

      const histBeforePostRestart = restartedHost.runtime.getPromptHistory(cid).length;
      await restartedHost.plugin.controller.ask(cid, '刚重启恢复了这个课程，请用一句话说明我们现在要继续学什么。');
      requireAllPromptsOk(restartedHost.runtime.getPromptHistory(cid).slice(histBeforePostRestart), 'post-restart ask');
      const listAfter = await service2.listStudyTopics();
      const matchingCourses = listAfter.filter((topic) => topic.sessionId === String(cid));
      if (matchingCourses.length !== 1) {
        throw new Error(`Restart or post-restart prompt created duplicate courses: count=${matchingCourses.length}`);
      }
      promptHistoryAfterRestart = [...host.runtime.getPromptHistory(cid)];
      return {
        detail: `Plugin restart recovered Vault state and resumed agent session (native session reused=${mutableControl.nativeSessionReusedOnRestart})`,
        evidence: {
          ...beforeRestartSnapshot,
          afterRestartLessons: pageAfter.lessons.length,
          afterRestartSegments: boardAfter?.value.segments.length ?? 0,
          afterRestartRecallRecords: recallAfter,
          afterRestartSessionId: mutableControl.afterRestartSessionId,
          nativeSessionReusedOnRestart: mutableControl.nativeSessionReusedOnRestart,
          oldSessionClosedOnUnload: sessionAfterDispose === undefined,
          postRestartReplyExcerpt: restartedHost.runtime.getAgentText(cid).slice(0, 300),
        },
      };
    });

    await runStage('09-notes-writeback-with-backlink-and-privacy', async () => {
      const cid = courseId as never;
      const lid = lessonId as string;
      const currentHost = host;
      if (!currentHost) throw new Error('Host missing before notes export');
      const runtime = currentHost.runtime;
      const exported = await currentHost.plugin.controller.exportLessonNotes(cid, lid);
      exportedNotePath = exported.path;
      const diskAbs = join(vaultDir, exported.path);
      if (!existsSync(diskAbs)) throw new Error(`Exported notes file not on disk: ${diskAbs}`);
      const diskText = readFileSync(diskAbs, 'utf8');
      const vaultFile = currentHost.diskVault.getAbstractFileByPath(exported.path);
      if (!vaultFile) throw new Error('Exported notes file not visible in Vault API');
      const vaultText = await currentHost.diskVault.read(vaultFile as never);
      if (!diskText.includes(SOURCE_NOTE_WIKI) || !vaultText.includes(SOURCE_NOTE_WIKI)) {
        throw new Error(`Exported notes missing backlink ${SOURCE_NOTE_WIKI}`);
      }
      if (diskText.trim().length < 80) throw new Error('Exported notes markdown is unexpectedly short');

      const routeToken = runtime.getRoute(cid)?.token;
      const agentRaw = readFileSync(join(vaultDir, paths.agentFile(cid)), 'utf8');
      secretsLeaked = Boolean(routeToken && (diskText.includes(routeToken) || agentRaw.includes(routeToken)));
      if (secretsLeaked || agentRaw.includes('X-Obsidsh-Route')) {
        secretsLeaked = true;
        throw new Error('Route credential leaked into exported note or agent.json');
      }
      return {
        detail: 'Lesson notes written back to Vault Markdown on disk with backlink to original note and no route credentials',
        evidence: {
          exportedNotePath: exported.path,
          vaultVisible: true,
          diskBytes: Buffer.byteLength(diskText, 'utf8'),
          backlink: SOURCE_NOTE_WIKI,
          backlinkCount: diskText.split(SOURCE_NOTE_WIKI).length - 1,
          notesHeadPreview: diskText.slice(0, 200),
          secretsLeaked,
        },
      };
    });

    const accepted = stages.every((s) => s.status === 'passed') && !secretsLeaked;
    return writeReport(accepted);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    stages.push({ name: 'runner-unhandled', status: 'failed', durationMs: 0, detail: message });
    return writeReport(false);
  } finally {
    await closeHost(host).catch(() => undefined);
  }
}
