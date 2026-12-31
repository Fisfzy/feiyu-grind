import type { CourseId } from '@/contracts/ids';
import type { CourseService } from '@/core/course/CourseService';
import type { CourseDetail, CourseSummary, LessonSummary, ReviewCard, ShellDataSource } from '@/views/shell/types';

export function createCourseShellDataSource(service: CourseService, base: ShellDataSource = {}): ShellDataSource {
  return {
    ...base,
    async listCourses(signal: AbortSignal): Promise<readonly CourseSummary[]> {
      const topics = await service.listStudyTopics(signal);
      return topics
        .filter((topic) => !topic.deletedAt && !topic.away && topic.course)
        .map((topic) => ({
          courseId: topic.sessionId as CourseId,
          title: topic.title,
          ...(topic.course?.kind ? { kind: topic.course.kind } : {}),
          ...(topic.course ? { progressLabel: `${topic.course.done}/${topic.course.total}` } : {}),
        }));
    },
    countDueRecall(signal?: AbortSignal): Promise<number> {
      return service.recall.countDue(undefined, signal);
    },
    async loadCourse(courseId: CourseId, signal?: AbortSignal): Promise<CourseDetail | null> {
      const model = await service.getPageModel(courseId, signal);
      if (!model) return null;
      return {
        courseId: model.courseId,
        title: model.title,
        phase: model.phase,
        ...(model.planNote !== undefined ? { summaryMarkdown: model.planNote } : {}),
        lessons: model.lessons.map((l): LessonSummary => ({
          lessonId: l.id,
          title: l.title,
          goal: l.goal,
          minutes: l.minutes,
          day: l.day,
          completed: l.done,
        })),
      };
    },
    async loadReviewCards(signal?: AbortSignal): Promise<readonly ReviewCard[]> {
      const view = await service.recall.view(undefined, signal);
      return view.cards.map((card) => ({
        cardId: card.id,
        prompt: `${card.lesson ? `${card.lesson}\n\n` : ''}${card.question}`,
        choices: [...card.options],
      }));
    },
  };
}
