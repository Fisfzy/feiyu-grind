import type { ExportService } from '@/core/export/service';

import type { SharePanelHandlers } from './SharePanel';

export * from './print';
export * from './ShareModal';
export * from './SharePanel';
export * from './text';

export function createExporterShareHandlers(service: ExportService): SharePanelHandlers {
  return {
    exportLessonMarkdown: (courseId, lessonId, audience) => service.exportLessonMarkdown(courseId, lessonId, { target: 'memory', audience }),
    exportCheatSheet: (courseId) => service.exportCheatSheet(courseId, { target: 'memory' }),
    exportPersonalNotesMarkdown: (courseId, lessonId) => service.exportPersonalNotesMarkdown(courseId, lessonId, { target: 'memory' }),
    exportSharedLessonHtml: (courseId, lessonId) => service.exportSharedLessonHtml(courseId, lessonId, { target: 'memory' }),
    exportPersonalNotesHtml: (courseId, lessonId) => service.exportPersonalNotesHtml(courseId, lessonId, { target: 'memory' }),
    exportCoursePackage: (courseId) => service.exportCoursePackage(courseId, { target: 'memory' }),
    exportPrint: (courseId, lessonId) => service.exportPrint(courseId, lessonId, { target: 'memory' }),
    saveToVault: (artifact) => service.saveMarkdownArtifact(artifact),
  };
}
