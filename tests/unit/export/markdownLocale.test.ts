import { expect, it } from 'vitest';

import { asCourseId } from '@/contracts/ids';
import type { CourseDetail } from '@/core/course/CourseStore';
import { ExportService } from '@/core/export/service';
import type { LectureView } from '@/core/model/lecture/types';

import { makeMockApp } from '../vault/testUtils';

it.each([['en', 'Study notes'], ['zh', '学习笔记']] as const)('keeps the %s lesson directory on delayed saves', async (locale, folder) => {
  const { vault } = makeMockApp();
  const view: LectureView = {
    lecture: { v: 1, topic: 'Lesson', sessionId: 'course--l1', createdAt: new Date().toISOString(), locale },
    segments: [],
  };
  const detail: Pick<CourseDetail, 'boards'> = { boards: new Map([['l1', view]]) };
  const service = new ExportService({
    vault, courses: { detail: async () => detail as CourseDetail },
  });
  const artifact = await service.exportLessonMarkdown(asCourseId('course-demo'), 'l1', { target: 'memory' });
  expect((await service.saveMarkdownArtifact(artifact)).path).toBe(`DSH-Grind/${folder}/Lesson.md`);
  expect((await service.saveMarkdownArtifact(artifact, 'Custom')).path).toBe('Custom/Lesson.md');
});
