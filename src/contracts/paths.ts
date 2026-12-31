import { z } from 'zod';

import { GrindError } from './errors';
import type { CourseId } from './ids';
import { LESSON_ID_PATTERN, splitCourseLessonKey } from './ids';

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

export function isAbsolutePathString(path: string): boolean {
  return path.startsWith('/') || /^[A-Za-z]:[\\/]/.test(path);
}

export function normalizeAbsolutePath(path: string): string {
  if (!isAbsolutePathString(path)) throw new GrindError('validation', `需要绝对路径: ${path}`);
  const unified = path.replace(/\\/g, '/');
  const driveMatch = /^[A-Za-z]:/.exec(unified);
  const drive = driveMatch ? driveMatch[0] : '';
  const rest = drive ? unified.slice(drive.length) : unified;
  const out: string[] = [];
  for (const segment of rest.split('/')) {
    if (!segment || segment === '.') continue;
    if (segment === '..') {
      if (out.length > 0) out.pop();
      continue;
    }
    out.push(segment);
  }
  return `${drive}/${out.join('/')}`;
}

function joinAbsolute(base: string, ...segments: readonly string[]): string {
  return normalizeAbsolutePath([base, ...segments].join('/'));
}

export interface VaultPaths {
  readonly root: string;
  readonly coursesDir: string;
  readonly courseDir: (courseId: CourseId) => string;
  readonly courseFile: (courseId: CourseId) => string;
  readonly agentFile: (courseId: CourseId) => string;
  readonly chatFile: (courseId: CourseId) => string;
  readonly lecturesDir: (courseId: CourseId) => string;
  readonly lectureFile: (courseId: CourseId, lessonId: string) => string;
  readonly quizzesDir: (courseId: CourseId) => string;
  readonly quizFile: (courseId: CourseId, lessonId: string, quizNo: number) => string;
  readonly notesFile: (courseId: CourseId) => string;
  /**
   * Lecture storage layout freeze: `lectures/<lessonId>.json` stores the lecture header and
   * segments together (owned by LectureRepository), while `JotBook` records live separately
   * under `courses/<courseId>/jots/<lessonId>.json` (owned by JotRepository).
   * Per-lesson jots for course lessons.
   */
  readonly courseJotFile: (courseId: CourseId, lessonId: string) => string;
  /** Maps a DSH `wblecture.jots` key (`lessonKey` or standalone session key) to its canonical Vault file. */
  readonly jotFileForKey: (jotKey: string) => string;
  readonly standaloneDir: string;
  readonly standaloneLectureDir: (sessionKey: string) => string;
  readonly standaloneLectureFile: (sessionKey: string) => string;
  /** Legacy `dtutor` domain tables. */
  readonly dtutorDir: string;
  readonly legacyGoalFile: (goalId: string) => string;
  readonly sessionLinkFile: (sessionKey: string) => string;
  readonly conceptMapFile: (goalId: string) => string;
  readonly probeFile: (probeId: string) => string;
  readonly blueprintFile: (goalId: string, rev: number) => string;
  /** Legacy `dtdays` daily activity records, keyed by YYYY-MM-DD. */
  readonly dtdaysDir: string;
  readonly activityDayFile: (day: string) => string;
  /** Authoritative study organization records (`mode`, `title`, `pinned`, `away`, `deletedAt`). */
  readonly studyDir: string;
  readonly studyRecordFile: (sessionKey: string) => string;
  readonly libraryDir: string;
  readonly bookDir: (bookId: string) => string;
  readonly bookFile: (bookId: string) => string;
  readonly bookTextFile: (bookId: string) => string;
  readonly bookPdfFile: (bookId: string) => string;
  readonly bookCombinedPdfFile: (bookId: string) => string;
  readonly bookPageImageFile: (bookId: string, pageNo: number) => string;
  readonly bookMarksFile: (bookId: string) => string;
  readonly bookPhotoFile: (bookId: string, index: number, ext: string) => string;
  readonly picturesDir: string;
  readonly pictureFile: (pick: string, ext: string) => string;
  readonly pictureMetaFile: (pick: string) => string;
  readonly recallDir: string;
  readonly recallFile: string;
  readonly workspacesDir: string;
  readonly workspaceDir: (courseId: CourseId) => string;
  readonly workspaceInstructionsFile: (courseId: CourseId) => string;
}

export function blueprintRecordKey(goalId: string, rev: number): string {
  safeSegment(goalId, 'goalId');
  if (!Number.isInteger(rev) || rev < 1) throw new GrindError('validation', 'blueprint rev 必须是 >= 1 的整数');
  return `${goalId}-r${rev}`;
}

function safeSegment(value: string, label: string): string {
  if (!value || value.length > 128 || value.includes('/') || value.includes('\\') || value === '.' || value === '..') {
    throw new GrindError('validation', `非法的 ${label}`);
  }
  return value;
}

function safeLessonId(lessonId: string): string {
  if (!LESSON_ID_PATTERN.test(lessonId)) throw new GrindError('validation', `非法的 lessonId: ${lessonId}`);
  return lessonId;
}

function safePositiveInt(value: number, label: string): number {
  if (!Number.isInteger(value) || value < 1) throw new GrindError('validation', `${label} 必须是正整数`);
  return value;
}

function safeExt(ext: string): string {
  const cleaned = ext.replace(/^\./, '').toLowerCase();
  if (!/^[a-z0-9]{1,5}$/.test(cleaned)) throw new GrindError('validation', `非法文件扩展名: ${ext}`);
  return cleaned;
}

function safeNonNegativeInt(value: number, label: string): number {
  if (!Number.isInteger(value) || value < 0) throw new GrindError('validation', `${label} 必须是非负整数`);
  return value;
}

function safeDay(day: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) throw new GrindError('validation', `非法日期: ${day}`);
  return day;
}

export function createVaultPaths(root: string = DEFAULT_VAULT_ROOT): VaultPaths {
  const base = normalizeVaultRoot(root);
  const courseDir = (courseId: CourseId): string => `${base}/courses/${safeSegment(courseId, 'courseId')}`;
  const lecturesDir = (courseId: CourseId): string => `${courseDir(courseId)}/lectures`;
  const quizzesDir = (courseId: CourseId): string => `${courseDir(courseId)}/quizzes`;
  const workspaceDir = (courseId: CourseId): string => `${base}/workspaces/${safeSegment(courseId, 'courseId')}`;
  const courseJotFile = (courseId: CourseId, lessonId: string): string =>
    `${courseDir(courseId)}/jots/${safeLessonId(lessonId)}.json`;
  return {
    root: base,
    coursesDir: `${base}/courses`,
    courseDir,
    courseFile: (courseId) => `${courseDir(courseId)}/course.json`,
    agentFile: (courseId) => `${courseDir(courseId)}/agent.json`,
    chatFile: (courseId) => `${courseDir(courseId)}/chat.json`,
    lecturesDir,
    lectureFile: (courseId, lessonId) => `${lecturesDir(courseId)}/${safeLessonId(lessonId)}.json`,
    quizzesDir,
    quizFile: (courseId, lessonId, quizNo) =>
      `${quizzesDir(courseId)}/${safeLessonId(lessonId)}-${String(safePositiveInt(quizNo, 'quizNo'))}.json`,
    notesFile: (courseId) => `${courseDir(courseId)}/notes.md`,
    courseJotFile,
    jotFileForKey: (jotKey) => {
      const split = splitCourseLessonKey(jotKey);
      if (split.lessonId !== undefined) {
        return courseJotFile(safeSegment(split.courseId, 'courseId') as CourseId, split.lessonId);
      }
      return `${base}/standalone/${safeSegment(jotKey, 'jotKey')}/jots.json`;
    },
    standaloneDir: `${base}/standalone`,
    standaloneLectureDir: (sessionKey) => `${base}/standalone/${safeSegment(sessionKey, 'sessionKey')}`,
    standaloneLectureFile: (sessionKey) => `${base}/standalone/${safeSegment(sessionKey, 'sessionKey')}/lecture.json`,
    dtutorDir: `${base}/dtutor`,
    legacyGoalFile: (goalId) => `${base}/dtutor/goals/${safeSegment(goalId, 'goalId')}.json`,
    sessionLinkFile: (sessionKey) => `${base}/dtutor/session-links/${safeSegment(sessionKey, 'sessionKey')}.json`,
    conceptMapFile: (goalId) => `${base}/dtutor/maps/${safeSegment(goalId, 'goalId')}.json`,
    probeFile: (probeId) => `${base}/dtutor/probes/${safeSegment(probeId, 'probeId')}.json`,
    blueprintFile: (goalId, rev) => `${base}/dtutor/blueprints/${blueprintRecordKey(goalId, rev)}.json`,
    dtdaysDir: `${base}/dtdays`,
    activityDayFile: (day) => `${base}/dtdays/${safeDay(day)}.json`,
    studyDir: `${base}/study`,
    studyRecordFile: (sessionKey) => `${base}/study/${safeSegment(sessionKey, 'sessionKey')}.json`,
    libraryDir: `${base}/library`,
    bookDir: (bookId) => `${base}/library/${safeSegment(bookId, 'bookId')}`,
    bookFile: (bookId) => `${base}/library/${safeSegment(bookId, 'bookId')}/book.json`,
    bookTextFile: (bookId) => `${base}/library/${safeSegment(bookId, 'bookId')}/text.json`,
    bookPdfFile: (bookId) => `${base}/library/${safeSegment(bookId, 'bookId')}/file.pdf`,
    bookCombinedPdfFile: (bookId) => `${base}/library/${safeSegment(bookId, 'bookId')}/all.pdf`,
    bookPageImageFile: (bookId, pageNo) =>
      `${base}/library/${safeSegment(bookId, 'bookId')}/pages/p${String(safePositiveInt(pageNo, 'pageNo'))}.png`,
    bookMarksFile: (bookId) => `${base}/library/${safeSegment(bookId, 'bookId')}/marks.json`,
    bookPhotoFile: (bookId, index, ext) =>
      `${base}/library/${safeSegment(bookId, 'bookId')}/photos/${String(safeNonNegativeInt(index, 'index'))}.${safeExt(ext)}`,
    picturesDir: `${base}/assets/pictures`,
    pictureFile: (pick, ext) => `${base}/assets/pictures/${safeSegment(pick, 'pick')}.${safeExt(ext)}`,
    pictureMetaFile: (pick) => `${base}/assets/pictures/${safeSegment(pick, 'pick')}.meta.json`,
    recallDir: `${base}/recall`,
    recallFile: `${base}/recall/cards.json`,
    workspacesDir: `${base}/workspaces`,
    workspaceDir,
    workspaceInstructionsFile: (courseId) => `${workspaceDir(courseId)}/AGENTS.md`,
  };
}

/**
 * Vault-external desktop storage for GB-scale models, voice caches, reference audio
 * and optional external Agent workspaces. Never defaults into the Vault root.
 */
export interface DesktopStoragePaths {
  readonly root: string;
  readonly ttsDir: string;
  readonly gptSovitsDir: string;
  readonly voicesDir: string;
  readonly communityVoicesDir: string;
  readonly ttsCacheDir: string;
  readonly tempDir: string;
  readonly workspacesRoot: string;
  readonly workspaceDir: (courseId: CourseId) => string;
}

export const DESKTOP_STORAGE_FOLDER_NAME = 'obsidsh-grind';

export function createDesktopStoragePaths(appSupportDir: string, customDir?: string): DesktopStoragePaths {
  const appBase = normalizeAbsolutePath(appSupportDir);
  const root = customDir !== undefined && customDir.trim().length > 0 ? normalizeAbsolutePath(customDir) : joinAbsolute(appBase, DESKTOP_STORAGE_FOLDER_NAME);
  const ttsDir = joinAbsolute(root, 'tts');
  const workspacesRoot = joinAbsolute(root, 'workspaces');
  return {
    root,
    ttsDir,
    gptSovitsDir: joinAbsolute(ttsDir, 'gpt-sovits'),
    voicesDir: joinAbsolute(ttsDir, 'voices'),
    communityVoicesDir: joinAbsolute(ttsDir, 'community'),
    ttsCacheDir: joinAbsolute(root, 'cache', 'tts'),
    tempDir: joinAbsolute(root, 'tmp'),
    workspacesRoot,
    workspaceDir: (courseId: CourseId) => joinAbsolute(workspacesRoot, safeSegment(courseId, 'courseId')),
  };
}

/** Guards against putting multi-GB desktop caches/models inside the Vault (Sync upload and indexing hazard). */
export function assertOutsideVault(targetAbsolutePath: string, vaultBaseAbsolutePath: string): void {
  const target = normalizeAbsolutePath(targetAbsolutePath);
  const vaultBase = normalizeAbsolutePath(vaultBaseAbsolutePath);
  if (target === vaultBase || target.startsWith(`${vaultBase}/`)) {
    throw new GrindError('validation', `桌面外部存储目录不能放在 Vault 内: ${target}`);
  }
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
