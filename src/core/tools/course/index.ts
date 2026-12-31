import type { CourseService } from '@/core/course/CourseService';
import type { TeachingToolRegistry } from '@/core/tools/base/TeachingToolRegistry';

import type { MissedExamResolver } from './CourseTools';
import { registerCourseTools } from './CourseTools';
import { registerTutorTools } from './TutorTools';

export * from './CourseTools';
export * from './TutorTools';

export interface CourseLearningToolRegistration {
  readonly course: CourseService;
  readonly registry: TeachingToolRegistry;
  readonly missedResolver?: MissedExamResolver;
  readonly random?: () => number;
}

export type { TutorService } from '@/core/course/TutorService';

/** Registers all 5 course_* and 6 tutor_* MCP teaching tools. Returns one disposer for all 11. */
export function registerCourseLearningTools(options: CourseLearningToolRegistration): () => void {
  const { course, registry } = options;
  const isActive = (courseId: string): boolean => {
    const study = course.store.getCachedStudy(courseId);
    return study?.deletedAt === undefined;
  };
  const disposeCourse = registerCourseTools(registry, {
    store: course.store,
    hint: (courseId) => course.getHint(courseId),
    ...(options.missedResolver ? { missedResolver: options.missedResolver } : {}),
    ...(options.random ? { random: options.random } : {}),
  });
  const disposeTutor = registerTutorTools(registry, {
    store: course.tutor,
    isActive,
  });
  return () => {
    disposeCourse();
    disposeTutor();
  };
}
