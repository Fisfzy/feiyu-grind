import { describe, expect, it } from 'vitest';

import { GrindError } from '@/contracts/errors';
import {
  asAcpSessionId,
  asCourseId,
  asRunId,
  COURSE_ID_PATTERN,
  courseLessonKey,
  createCourseId,
  createRunId,
  INITIAL_REVISION,
  isRevision,
  nextRevision,
  splitCourseLessonKey,
} from '@/contracts/ids';
import { CourseAgentBindingSchema, createVaultPaths, normalizeVaultPath, normalizeVaultRoot } from '@/contracts/paths';

describe('courseId / acpSessionId / runId contracts', () => {
  it('generates distinct internal courseId and runId values with SAFE_KEY format', () => {
    const courseId = createCourseId();
    const runId = createRunId();
    const nativeId = asAcpSessionId('acp-native-1');
    expect(courseId).not.toBe(runId);
    expect(courseId).not.toBe(nativeId);
    expect(COURSE_ID_PATTERN.test(courseId)).toBe(true);
    expect(COURSE_ID_PATTERN.test(runId)).toBe(true);
  });

  it('rejects malformed courseId and empty native/run ids', () => {
    for (const bad of ['', '../escape', 'has/slash', 'with space', 'x'.repeat(129)]) {
      expect(() => asCourseId(bad)).toThrowError(GrindError);
    }
    expect(() => asAcpSessionId('  ')).toThrowError(GrindError);
    expect(() => asRunId('')).toThrowError(GrindError);
  });

  it('uses DSH lessonKey convention courseId--lN and roundtrips it', () => {
    const courseId = asCourseId('course_1');
    const key = courseLessonKey(courseId, 'l12');
    expect(key).toBe('course_1--l12');
    expect(splitCourseLessonKey(key)).toEqual({ courseId: 'course_1', lessonId: 'l12' });
    expect(splitCourseLessonKey('no-separator')).toEqual({ courseId: 'no-separator' });
    expect(() => courseLessonKey(courseId, 'lesson-1')).toThrowError(GrindError);
  });

  it('enforces integer revision >= 1 and monotonic increments', () => {
    expect(INITIAL_REVISION).toBe(1);
    expect(isRevision(1)).toBe(true);
    expect(isRevision(0)).toBe(false);
    expect(isRevision(1.5)).toBe(false);
    expect(nextRevision(4)).toBe(5);
    expect(() => nextRevision(0)).toThrowError(GrindError);
  });
});

describe('Vault paths and agent.json binding', () => {
  it('lays out course, lecture, quiz, recall, library and isolated workspace paths', () => {
    const paths = createVaultPaths();
    const courseId = asCourseId('abc_1');
    expect(paths.root).toBe('DSH-Grind');
    expect(paths.courseFile(courseId)).toBe('DSH-Grind/courses/abc_1/course.json');
    expect(paths.agentFile(courseId)).toBe('DSH-Grind/courses/abc_1/agent.json');
    expect(paths.lectureFile(courseId, 'l1')).toBe('DSH-Grind/courses/abc_1/lectures/l1.json');
    expect(paths.quizFile(courseId, 'l1', 2)).toBe('DSH-Grind/courses/abc_1/quizzes/l1-2.json');
    expect(paths.notesFile(courseId)).toBe('DSH-Grind/courses/abc_1/notes.md');
    expect(paths.bookFile('b1')).toBe('DSH-Grind/library/b1/book.json');
    expect(paths.bookTextFile('b1')).toBe('DSH-Grind/library/b1/text.json');
    expect(paths.recallFile).toBe('DSH-Grind/recall/cards.json');
    const workspace = paths.workspaceDir(courseId);
    expect(workspace).toBe('DSH-Grind/workspaces/abc_1');
    expect(workspace).not.toBe(paths.root);
    expect(workspace.startsWith('DSH-Grind/')).toBe(true);
    expect(paths.workspaceInstructionsFile(courseId)).toBe(`${workspace}/AGENTS.md`);
  });

  it('refuses to use the whole Vault root as data directory or path traversal', () => {
    for (const bad of ['', '/', '.', './', 'a/..', '..', '../outside']) {
      expect(() => normalizeVaultRoot(bad)).toThrowError(GrindError);
    }
    expect(normalizeVaultRoot('My\\Data/Grind/')).toBe('My/Data/Grind');
    expect(normalizeVaultPath('a//b/./c.md')).toBe('a/b/c.md');
    expect(() => normalizeVaultPath('../outside.md')).toThrowError(GrindError);
    expect(() => pathsWithBadRoot()).toThrowError(GrindError);
  });

  it('strictly validates agent.json without credentials, env or DSH sessionId', () => {
    const valid = { agentId: 'dsh', acpSessionId: 'native-123', model: 'm', updatedAt: '2026-12-31T00:00:00.000Z' };
    expect(CourseAgentBindingSchema.safeParse(valid).success).toBe(true);
    for (const extra of ['apiKey', 'token', 'mcpRouteToken', 'env', 'sessionId', 'cwd']) {
      expect(CourseAgentBindingSchema.safeParse({ ...valid, [extra]: 'secret' }).success).toBe(false);
    }
  });
});

function pathsWithBadRoot(): unknown {
  return createVaultPaths('/');
}
