import { GrindError } from '@/contracts/errors';
import type { GrindEventBus } from '@/contracts/events';
import type { CourseId } from '@/contracts/ids';
import type { CourseStore } from '@/core/course/CourseStore';
import { askBlocks,leftBlocks } from '@/core/course/gauge';
import { requireIntake } from '@/core/course/guards';
import type { CourseExam } from '@/core/model/book/exam';
import { pilesOf } from '@/core/model/book/exam';
import { leftOver, sorted,sortIssues } from '@/core/model/book/sort';
import { within } from '@/core/model/book/types';
import { checkPlan, checkReading } from '@/core/model/course/check-plan';
import { readerOf } from '@/core/model/course/reading';
import { timingNote } from '@/core/model/course/schedule';
import type { SortArgs } from '@/core/model/course/schema';
import { AskArgsSchema, GaugeArgsSchema, PlanArgsSchema, QuizArgsSchema, SortArgsSchema, unpaddedPlan } from '@/core/model/course/schema';
import type { CourseView } from '@/core/model/course/types';
import { ASK_DESCRIPTION, PLAN_DESCRIPTION, QUIZ_DESCRIPTION, TOPICS_DESCRIPTION } from '@/core/protocols/course';
import { GAUGE_DESCRIPTION } from '@/core/protocols/review';
import { defineTeachingTool } from '@/core/tools/base/TeachingTool';
import type { TeachingToolRegistry } from '@/core/tools/base/TeachingToolRegistry';

export interface MissedExamResolver {
  withMissed(
    exam: CourseExam,
    missed: NonNullable<SortArgs['missed']>,
  ): Promise<{
    exam: CourseExam;
    placed: readonly { readonly id: string; readonly topic: string }[];
    issues: readonly string[];
  }>;
}

export interface CourseToolDeps {
  readonly store: CourseStore;
  readonly hint: (courseId: CourseId, signal?: AbortSignal) => Promise<string>;
  readonly missedResolver?: MissedExamResolver;
  readonly events?: GrindEventBus;
  readonly random?: () => number;
}

const STRICT_TRIES = 2;

function resolveMissedLocally(
  exam: CourseExam,
  missed: NonNullable<SortArgs['missed']>,
): { exam: CourseExam; placed: { id: string; topic: string }[]; issues: string[] } {
  const placed: { id: string; topic: string }[] = [];
  const issues: string[] = [];
  for (const item of missed) {
    const candidates = exam.papers
      .filter((paper) => paper.book === item.book)
      .flatMap((paper) => paper.questions)
      .filter((q) => q.at[0] === item.sheet && q.start.includes(item.starts));
    const first = candidates[0];
    if (first) placed.push({ id: first.id, topic: item.topic });
    else issues.push(`"missed": could not match ${JSON.stringify(item.starts)} on sheet ${item.sheet} of ${item.book}`);
  }
  return { exam, placed, issues };
}

export function createCourseTools(deps: CourseToolDeps) {
  const failures = new Map<string, number>();
  const nagged = new Set<string>();

  const plannedSummary = (
    { course, lessons, schedule }: CourseView,
    before: ReadonlySet<string> = new Set(),
  ): Record<string, unknown> => ({
    ...(schedule
      ? { totalMinutes: schedule.totalMinutes, ...(timingNote(schedule) ? { timing: timingNote(schedule) } : {}) }
      : {}),
    rev: course.plan?.rev,
    lessonCount: lessons.length,
    [before.size > 0 ? 'added' : 'lessons']: lessons.filter(({ id }) => !before.has(id)).map(({ id, title, day }) => ({ id, title, day })),
  });

  const courseAsk = defineTeachingTool({
    name: 'course_ask',
    description: ASK_DESCRIPTION,
    inputSchema: AskArgsSchema,
    async execute({ questions }, context) {
      const saved = await deps.store.ask(
        context.courseId,
        questions.map((one) => ({ ...one, multi: one.multi ?? one.options.length > 2 })),
        context.signal,
      );
      return {
        ok: true,
        questionCount: saved.view.asking?.questions.length ?? questions.length,
        next: await deps.hint(context.courseId, context.signal),
      };
    },
  });

  const courseGauge = defineTeachingTool({
    name: 'course_gauge',
    description: GAUGE_DESCRIPTION,
    inputSchema: GaugeArgsSchema,
    async execute(input, context) {
      const detail = await deps.store.change(context.courseId, (view) => askBlocks(view, input, deps.random), 'tool', context.signal);
      return {
        ok: true,
        blocks: (detail.course.gauge?.blocks ?? []).map(({ id, name }) => ({ id, name })),
        next: await deps.hint(context.courseId, context.signal),
      };
    },
  });

  const coursePlan = defineTeachingTool({
    name: 'course_plan',
    description: PLAN_DESCRIPTION,
    inputSchema: PlanArgsSchema,
    async execute(args, context) {
      // Keep this normalization at the tool boundary as well as in the schema so direct callers
      // and MCP callers treat empty optional placeholders identically.
      args = unpaddedPlan(args) as typeof args;
      const current = await deps.store.need(context.courseId, context.signal);
      requireIntake(current);
      const { course, lessons } = current;
      const adding = args.after !== undefined || args.instead_of !== undefined;
      const problems = nagged.has(context.courseId) ? [] : checkPlan(args.lessons, course.locale === 'zh');
      if (!nagged.has(context.courseId) && course.kind === 'paper' && !adding) {
        problems.push(...checkReading(args.lessons, course.confirmedAt === undefined && (course.plan === undefined || course.plan.by === 'tutor') ? readerOf(course).room : undefined));
      }
      if (!nagged.has(context.courseId) && !adding) problems.push(...leftBlocks(current, args.lessons));
      if (problems.length > 0) {
        nagged.add(context.courseId);
        throw new GrindError(
          'validation',
          `rejected, nothing was shown to the learner. Fix and send it all again:\n${problems.map((text) => `- ${text}`).join('\n')}`,
        );
      }
      const view = await deps.store.setPlan(context.courseId, args, context.signal);
      nagged.delete(context.courseId);
      return {
        ok: true,
        ...(adding ? plannedSummary(view.view, new Set(lessons.map(({ id }) => id))) : plannedSummary(view.view)),
        next: await deps.hint(context.courseId, context.signal),
      };
    },
  });

  const courseTopics = defineTeachingTool({
    name: 'course_topics',
    description: TOPICS_DESCRIPTION,
    inputSchema: SortArgsSchema,
    async execute(args, context) {
      const course = (await deps.store.needDetail(context.courseId, context.signal)).course;
      if (!course.exam) throw new GrindError('conflict', 'the learner brought no past papers; do not call course_topics here');
      const missedResult = args.missed?.length
        ? deps.missedResolver
          ? await deps.missedResolver.withMissed(course.exam, args.missed)
          : resolveMissedLocally(course.exam, args.missed)
        : { exam: course.exam, placed: [], issues: [] };
      const topics = args.topics.map((topic) => ({
        ...topic,
        questions: [...topic.questions, ...missedResult.placed.filter((one) => one.topic === topic.name).map(({ id }) => id)],
      }));
      const lost = [...new Set((args.missed ?? []).map(({ topic }) => topic))].filter(
        (name) => !topics.some((topic) => topic.name === name),
      );
      const pages = topics.flatMap(({ name, pages: own }) => {
        const book = own && course.books?.find(({ id }) => id === own.book);
        return !own || (book && within(book.picks, own.from, own.to))
          ? []
          : [
              `topic ${JSON.stringify(name)}: ${book ? 'those sheets are not among the ones the learner chose' : `the learner brought no textbook "${own.book}"`}`,
            ];
      });
      const problems = [
        ...missedResult.issues,
        ...lost.map((name) => `"missed" names a topic ${JSON.stringify(name)} that is not in "topics"`),
        ...pages,
        ...sortIssues(missedResult.exam, { topics, aside: args.aside }),
      ];
      const tries = failures.get(context.courseId) ?? 0;
      if (problems.length > 0 && tries < STRICT_TRIES) {
        failures.set(context.courseId, tries + 1);
        throw new GrindError(
          'validation',
          `rejected, nothing was shown to the learner. Fix and send it all again:\n${problems.map((text) => `- ${text}`).join('\n')}`,
        );
      }
      failures.delete(context.courseId);
      const kept = topics
        .filter(({ questions }) => questions.length > 0)
        .map(({ pages: own, ...topic }) => ({
          ...topic,
          ...(own && course.books?.some(({ id, picks }) => id === own.book && within(picks, own.from, own.to)) ? { pages: own } : {}),
        }));
      const done = sorted(missedResult.exam, { topics: kept, aside: args.aside });
      if (pilesOf(done).length === 0) throw new GrindError('validation', 'rejected: no topic holds a question that exists');
      await deps.store.setExam(context.courseId, done, context.signal);
      const left = leftOver(done);
      return {
        ok: true,
        topics: pilesOf(done).map(({ topic, times, papers }) => ({ id: topic.id, name: topic.name, times, papers: papers.length })),
        ...(left.length ? { left, note: 'These questions stay outside; the learner can see them and sort them.' } : {}),
        next: await deps.hint(context.courseId, context.signal),
      };
    },
  });

  const courseQuiz = defineTeachingTool({
    name: 'course_quiz',
    description: QUIZ_DESCRIPTION,
    inputSchema: QuizArgsSchema,
    async execute(args, context) {
      const { detail, quiz, workSaved } = await deps.store.addQuiz(context.courseId, args, context.signal);
      return {
        ok: true,
        lesson: args.lesson,
        title: detail.view.lessons.find(({ id }) => id === args.lesson)?.title,
        questionCount: quiz.questions.length,
        ...(workSaved ? { work: 'saved; the learner sees it after the quiz' } : {}),
        next: await deps.hint(context.courseId, context.signal),
      };
    },
  });

  return { courseAsk, courseGauge, coursePlan, courseTopics, courseQuiz };
}

export function registerCourseTools(registry: TeachingToolRegistry, deps: CourseToolDeps): () => void {
  const tools = createCourseTools(deps);
  const disposers = [
    registry.register(tools.courseAsk),
    registry.register(tools.courseGauge, {
      visibleWhen: (ctx) => {
        const course = deps.store.getCachedCourse(ctx.courseId);
        return course ? course.kind === 'review' : true;
      },
    }),
    registry.register(tools.coursePlan),
    registry.register(tools.courseTopics, {
      visibleWhen: (ctx) => deps.store.getCachedCourse(ctx.courseId)?.exam !== undefined,
    }),
    registry.register(tools.courseQuiz),
  ];
  return () => {
    for (const dispose of disposers.splice(0)) dispose();
  };
}
