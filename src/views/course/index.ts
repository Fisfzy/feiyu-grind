export * from './context';
export * from './CourseView';
export * from './DiagnosticPanel';
export * from './GaugeView';
export * from './IntakeView';
export * from './QuizView';
export * from './RouteView';
export * from './shellData';
export * from './text';
export * from './WorkView';

import type { CourseService } from '@/core/course/CourseService';
import { createRecallPageRouteRenderer } from '@/views/recall';
import type { PartialShellRouteRenderers } from '@/views/shell/types';

import { type CoursePageRendererOptions, createCoursePageRouteRenderer } from './CourseView';

/** Route renderers for GrindViewOptions.routes overriding the default course and review routes. */
export function createCourseLearningRouteRenderers(service: CourseService, options: Omit<CoursePageRendererOptions, 'service'> = {}): PartialShellRouteRenderers {
  return {
    course: createCoursePageRouteRenderer({ service, ...options }),
    review: createRecallPageRouteRenderer({ recall: service.recall }),
  };
}
