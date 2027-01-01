import { createRunId } from '../../../contracts/ids';
import type { TeachingToolVisibilityContext } from '../base/TeachingToolRegistry';
import type { TeachingToolRegistry } from '../base/TeachingToolRegistry';
import { createListenTool } from './listen';
import { createPictureTool } from './pictures';
import { createTeachTool } from './teach';
import type { LectureToolsOptions } from './types';

export * from './listen';
export * from './mend';
export * from './mix';
export * from './pictures';
export * from './teach';
export * from './types';

export function registerLectureTools(
  registry: TeachingToolRegistry,
  options: LectureToolsOptions,
): () => void {
  const teach = createTeachTool(options);
  const listen = createListenTool(options);
  const pictures = createPictureTool(
    options.pictures, options.isTeaching, options.canSeeImages,
    (context) => options.sessionKeyFor?.(context, undefined, 'lesson') ?? options.classroom.activeLessonKey(context.courseId),
  );
  const visible = (context: TeachingToolVisibilityContext): boolean =>
    options.isTeaching?.({
      courseId: context.courseId,
      runId: createRunId(),
      signal: new AbortController().signal,
    }) ?? true;
  const disposers = [
    registry.register(teach, { visibleWhen: visible }),
    registry.register(listen),
    registry.register(pictures, { visibleWhen: (context) => Boolean(options.pictures?.on) && visible(context) }),
  ];
  return () => {
    for (const dispose of disposers.splice(0)) dispose();
  };
}
