import { z } from 'zod';

import { GrindError } from './errors';
import type { CourseId } from './ids';

export const DEFAULT_VAULT_ROOT = 'DSH-Grind';

export function normalizeVaultPath(path: string): string {
  const parts: string[] = [];
  for (const segment of path.replace(/\\/g, '/').split('/')) {
    if (!segment || segment === '.') continue;
    if (segment === '..') throw new GrindError('validation', '路径不能越出 Vault 根目录');
    parts.push(segment);
  }
  return parts.join('/');
}

export function normalizeVaultRoot(root: string): string {
  const normalized = normalizeVaultPath(root);
  if (!normalized) throw new GrindError('validation', 'Vault 数据目录不能是整个 Vault 根目录');
  return normalized;
}

export interface VaultPaths {
  readonly root: string;
  readonly coursesDir: string;
  readonly courseDir: (courseId: CourseId) => string;
  readonly courseFile: (courseId: CourseId) => string;
  readonly agentFile: (courseId: CourseId) => string;
  readonly lecturesDir: (courseId: CourseId) => string;
  readonly lectureFile: (courseId: CourseId, lessonId: string) => string;
  readonly quizzesDir: (courseId: CourseId) => string;
  readonly quizFile: (courseId: CourseId, lessonId: string, quizNo: number) => string;
  readonly notesFile: (courseId: CourseId) => string;
  readonly libraryDir: string;
  readonly bookDir: (bookId: string) => string;
  readonly bookFile: (bookId: string) => string;
  readonly bookTextFile: (bookId: string) => string;
  readonly recallDir: string;
  readonly recallFile: string;
  readonly workspacesDir: string;
  readonly workspaceDir: (courseId: CourseId) => string;
  readonly workspaceInstructionsFile: (courseId: CourseId) => string;
}

function safeSegment(value: string, label: string): string {
  if (!value || value.includes('/') || value.includes('\\') || value === '.' || value === '..') {
    throw new GrindError('validation', `非法的 ${label}`);
  }
  return value;
}

export function createVaultPaths(root: string = DEFAULT_VAULT_ROOT): VaultPaths {
  const base = normalizeVaultRoot(root);
  const courseDir = (courseId: CourseId): string => `${base}/courses/${safeSegment(courseId, 'courseId')}`;
  const lecturesDir = (courseId: CourseId): string => `${courseDir(courseId)}/lectures`;
  const quizzesDir = (courseId: CourseId): string => `${courseDir(courseId)}/quizzes`;
  const workspaceDir = (courseId: CourseId): string => `${base}/workspaces/${safeSegment(courseId, 'courseId')}`;
  return {
    root: base,
    coursesDir: `${base}/courses`,
    courseDir,
    courseFile: (courseId) => `${courseDir(courseId)}/course.json`,
    agentFile: (courseId) => `${courseDir(courseId)}/agent.json`,
    lecturesDir,
    lectureFile: (courseId, lessonId) => `${lecturesDir(courseId)}/${safeSegment(lessonId, 'lessonId')}.json`,
    quizzesDir,
    quizFile: (courseId, lessonId, quizNo) =>
      `${quizzesDir(courseId)}/${safeSegment(lessonId, 'lessonId')}-${String(quizNo)}.json`,
    notesFile: (courseId) => `${courseDir(courseId)}/notes.md`,
    libraryDir: `${base}/library`,
    bookDir: (bookId) => `${base}/library/${safeSegment(bookId, 'bookId')}`,
    bookFile: (bookId) => `${base}/library/${safeSegment(bookId, 'bookId')}/book.json`,
    bookTextFile: (bookId) => `${base}/library/${safeSegment(bookId, 'bookId')}/text.json`,
    recallDir: `${base}/recall`,
    recallFile: `${base}/recall/cards.json`,
    workspacesDir: `${base}/workspaces`,
    workspaceDir,
    workspaceInstructionsFile: (courseId) => `${workspaceDir(courseId)}/AGENTS.md`,
  };
}

export const CourseAgentBindingSchema = z
  .object({
    agentId: z.string().min(1),
    acpSessionId: z.string().min(1),
    model: z.string().optional(),
    effort: z.string().optional(),
    updatedAt: z.string().min(1),
  })
  .strict();

export type CourseAgentBinding = z.infer<typeof CourseAgentBindingSchema>;
