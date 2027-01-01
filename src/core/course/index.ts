import type { Vault } from 'obsidian';

import type { GrindServicePorts } from '@/contracts/controller';
import type { PartialGrindDomainMap } from '@/contracts/controllerDomains';
import { GrindError } from '@/contracts/errors';
import type { GrindEventBus } from '@/contracts/events';
import type { CourseId } from '@/contracts/ids';
import type { Logger } from '@/contracts/logger';
import type { VaultPaths } from '@/contracts/paths';
import { WorkArgsSchema } from '@/core/model/course/schema';
import { localDay } from '@/core/model/course/types';
import { wantsWork } from '@/core/model/course/work';
import type { RecallService } from '@/core/recall/RecallService';
import { RecallService as RecallServiceImpl } from '@/core/recall/RecallService';
import { defineTeachingTool } from '@/core/tools/base/TeachingTool';
import type { TeachingToolRegistry } from '@/core/tools/base/TeachingToolRegistry';
import type { MissedExamResolver } from '@/core/tools/course';
import { registerCourseLearningTools } from '@/core/tools/course';
import type { VaultHost } from '@/platform/vault';
import { createVaultRepositories, resolveVault } from '@/platform/vault';
import type { VaultRepositories } from '@/platform/vault/VaultRepositories';

import { CourseService, type CourseServiceHooks } from './CourseService';
import { CourseStore } from './CourseStore';
import type { CoursePromptBridge } from './prompt';
import { TutorService } from './TutorService';
import { reviewed } from './work';
import { WORK_DESCRIPTION } from './work-protocol';

export * from './answering';
export * from './asked';
export * from './CourseService';
export * from './CourseStore';
export * from './figure';
export * from './gauge';
export * from './guards';
export * from './intake';
export * from './notes';
export * from './parseInput';
export * from './prompt';
export * from './tutorOps';
export * from './TutorService';
export * from './work';

export interface CourseLearningModuleOptions extends CourseServiceHooks {
  readonly root?: string;
  readonly paths?: VaultPaths;
  readonly repositories?: VaultRepositories;
  readonly events?: GrindEventBus;
  readonly logger?: Logger;
  readonly prompt?: CoursePromptBridge & { cancel?: (courseId: CourseId) => Promise<void> };
  readonly now?: () => Date;
  readonly random?: () => number;
  readonly missedResolver?: MissedExamResolver;
}

export interface CourseLearningModule {
  readonly repos: VaultRepositories;
  readonly store: CourseStore;
  readonly tutor: TutorService;
  readonly recall: RecallService;
  readonly course: CourseService;
  readonly servicePorts: GrindServicePorts;
  readonly domainControllers: PartialGrindDomainMap;
  readonly promptBridge: CoursePromptBridge | undefined;
  registerTools(registry: TeachingToolRegistry): () => void;
  ready(): Promise<void>;
  dispose(): void;
}

export function createCourseLearningModule(host: VaultHost, options: CourseLearningModuleOptions = {}): CourseLearningModule {
  const ownsRepos = options.repositories === undefined;
  const repos =
    options.repositories ??
    createVaultRepositories(host, {
      ...(options.root !== undefined ? { root: options.root } : {}),
      ...(options.paths !== undefined ? { paths: options.paths } : {}),
      ...(options.logger !== undefined ? { logger: options.logger } : {}),
    });
  const vault: Vault = options.repositories ? repos.context.vault : resolveVault(host);
  const paths = repos.paths;
  const store = new CourseStore({
    courses: repos.courses,
    quizzes: repos.quizzes,
    lectures: repos.lectures,
    study: repos.study,
    vault,
    deleteFile: (file) => repos.context.deleteFile(file),
    paths,
    ...(options.events ? { events: options.events } : {}),
    ...(options.now ? { now: options.now } : {}),
    ...(options.random ? { random: options.random } : {}),
  });
  const tutor = new TutorService({
    ...(options.events ? { events: options.events } : {}),
    goals: repos.goals,
    sessionLinks: repos.sessionLinks,
    conceptMaps: repos.conceptMaps,
    probes: repos.probes,
    blueprints: repos.blueprints,
  });
  const recall = new RecallServiceImpl({
    repository: repos.recall,
    courses: store,
    ...(options.events ? { events: options.events } : {}),
    ...(options.now ? { now: options.now } : {}),
    onAnswer: async (count) => {
      try {
        const day = localDay((options.now ?? (() => new Date()))());
        const current = await repos.activity.loadDay(day);
        await repos.activity.saveDay(
          day,
          { v: 1, date: day, steps: current?.value.steps ?? 0, answers: (current?.value.answers ?? 0) + count },
          current?.revision ?? null,
        );
      } catch {
        // Activity statistics never block a recall answer.
      }
    },
  });
  const course = new CourseService({
    ...(options.lectureService && { lectureService: options.lectureService }),
    ...(options.bindActiveLesson && { bindActiveLesson: options.bindActiveLesson }),
    ...(options.onBooksAttached && { onBooksAttached: options.onBooksAttached }),
    ...(options.prepareNext && { prepareNext: options.prepareNext }),
    store,
    tutor,
    recall,
    repos,
    vault,
    paths,
    ...(options.events ? { events: options.events } : {}),
    ...(options.prompt ? { prompt: options.prompt } : {}),
    ...(options.logger ? { logger: options.logger } : {}),
    ...(options.now ? { now: options.now } : {}),
  });
  const toolDisposers: (() => void)[] = [];
  let disposed = false;
  return {
    repos,
    store,
    tutor,
    recall,
    course,
    servicePorts: course.servicePorts,
    domainControllers: course.domainControllers,
    promptBridge: options.prompt,
    registerTools(registry) {
      const disposeBase = registerCourseLearningTools({
        course,
        registry,
        ...(options.missedResolver ? { missedResolver: options.missedResolver } : {}),
        ...(options.random ? { random: options.random } : {}),
      });
      const disposeWork = registry.register(defineTeachingTool({
        name: 'course_work',
        description: WORK_DESCRIPTION,
        inputSchema: WorkArgsSchema,
        async execute({ lesson, ...review }, { courseId, signal }) {
          const { course: current } = await store.need(courseId, signal);
          if (!wantsWork(current) && !current.works?.length) {
            throw new GrindError('conflict', 'Homework is disabled for this course and there is no work to review.');
          }
          const detail = await store.changeWork(courseId, lesson, work => reviewed(work, review, options.now?.().toISOString()), signal, 'tool');
          return { ok: true, lesson, title: store.needLesson(detail.view, lesson).title, verdict: review.verdict, next: await course.getHint(courseId) };
        },
      }));
      const dispose = () => { disposeWork(); disposeBase(); };
      toolDisposers.push(dispose);
      return dispose;
    },
    ready: () => course.ready(),
    dispose() {
      if (disposed) return;
      disposed = true;
      for (const dispose of toolDisposers.splice(0)) dispose();
      if (ownsRepos) repos.dispose();
    },
  };
}
