import { GrindError } from '@/contracts/errors';
import type { CourseExam } from '@/core/model/book/exam';
import { pilesOf } from '@/core/model/book/exam';
import type { CourseBook } from '@/core/model/book/types';
import { mergeSpans, within } from '@/core/model/book/types';
import { firstLoad } from '@/core/model/course/check-plan';
import { examDay, scheduleOf, timingNote } from '@/core/model/course/schedule';
import type { PlanArgs } from '@/core/model/course/schema';
import type { Course, CourseView, PlanLesson } from '@/core/model/course/types';
import { isNewcomer } from '@/core/model/course/types';

export function checkPages(
  books: readonly CourseBook[] | undefined,
  lessons: PlanArgs['lessons'],
  lookup: boolean,
): void {
  const problems = lessons.flatMap(({ pages }, i) => {
    if (!pages) return [];
    const book = books?.find(({ id }) => id === pages.book);
    if (!book) return [`lesson ${i + 1}: the learner brought no material "${pages.book}"${books ? `; available: ${books.map(({ id }) => id).join(', ')}` : ', so leave out "pages"'}`];
    return within(book.picks, pages.from, pages.to)
      ? []
      : [`lesson ${i + 1}: sheets ${pages.from} to ${pages.to} are not all among the chosen ones: ${mergeSpans(book.picks).map(([a, b]) => (a === b ? a : `${a}-${b}`)).join(', ')}`];
  });
  if (books && !lookup && !lessons.some(({ pages }) => pages)) {
    problems.push('the learner brought their own material: say with "pages" which sheets each lesson covers');
  }
  if (problems.length > 0) throw new GrindError('validation', problems.join('; '));
}

export function checkTopics(exam: CourseExam | undefined, lessons: PlanArgs['lessons'], kept: readonly PlanLesson[]): void {
  const used = lessons.flatMap(({ exam: own = [] }) => own);
  if (!exam) {
    if (used.length > 0) throw new GrindError('validation', 'the learner brought no past papers, so leave out "exam"');
    return;
  }
  const problems = lessons.flatMap(({ exam: own = [] }, i) =>
    own
      .filter((id) => !exam.picked?.includes(id))
      .map((id) =>
        `lesson ${i + 1}: ${exam.topics?.some((topic) => topic.id === id) ? `the learner left topic ${id} out. If their latest message asks for it, tell them to tick it on the page of topics first` : `no topic "${id}"`}`,
      ),
  );
  const left = pilesOf(exam).flatMap(({ picked, topic: { id } }) =>
    picked && !used.includes(id) && !kept.some((lesson) => lesson.exam?.includes(id)) ? [id] : [],
  );
  if (left.length > 0) {
    problems.push(
      `no lesson covers ${left.map((id) => `${id} (${exam.topics?.find((topic) => topic.id === id)?.name})`).join(', ')}; the learner chose every one of them. Say with "exam" which topics a lesson covers; one lesson may cover several`,
    );
  }
  if (problems.length > 0) throw new GrindError('validation', problems.join('; '));
}

export function requireIntake({ course, asking, phase }: CourseView): void {
  if (phase === 'textbooks') throw new GrindError('conflict', 'the learner is choosing a textbook; stop and wait');
  if (course.fromOther && course.plan) return;
  if (!course.basics || asking) throw new GrindError('conflict', 'the learner has not finished answering; stop and wait');
  if (course.exam && !course.exam.picked) throw new GrindError('conflict', 'the learner has not chosen what to review yet; stop and wait');
  if (phase === 'gauging') {
    throw new GrindError(
      'conflict',
      course.gauge
        ? 'the learner is still going through the memory check; stop and wait'
        : 'call course_gauge before planning, then wait. Only the learner can skip the memory check.',
    );
  }
  if (phase === 'asking') {
    throw new GrindError('conflict', 'call course_ask for this topic before planning, then wait. Only the learner can skip the questions.');
  }
}

export function skipRemaining(
  { course, asking, phase }: CourseView,
  roundId: string | undefined,
  answers: readonly (string | null)[],
  nowIso: string,
): Partial<Course> {
  if (!course.basics || course.exam || phase !== 'asking' || asking?.id !== roundId) {
    throw new GrindError('conflict', 'intake questions changed');
  }
  if (!asking) {
    if (answers.length) throw new GrindError('validation', 'no questions to answer');
    return { intakeSkippedAt: nowIso };
  }
  const left = asking.questions.length - answers.length;
  if (left <= 0) throw new GrindError('validation', 'no more questions to skip');
  const saved = {
    ...asking,
    answers: [...answers, ...Array<null>(left).fill(null)],
    skippedFrom: answers.length,
    answeredAt: nowIso,
  };
  return { intakeSkippedAt: nowIso, rounds: course.rounds.map((item) => (item === asking ? saved : item)) };
}

export function checkStart(view: CourseView, lessons: PlanLesson[]): void {
  const { course } = view;
  if (course.confirmedAt || view.lessons.some((l) => l.started) || !isNewcomer(course)) return;
  const problems = firstLoad(lessons);
  if (!course.exam && course.kind === 'review' && (lessons[0]?.kind === 'test' || (examDay(course) && lessons[0]?.day !== 1))) {
    problems.push('Begin on day 1 with a short lesson. Check one prerequisite, show one worked example and give one independent question before a test.');
  }
  if (problems.length) {
    const timing = timingNote(scheduleOf(course, lessons));
    throw new GrindError('validation', 'rejected, no route was saved. ' + [...problems, timing].filter(Boolean).join(' '));
  }
}
