import type { Vault } from 'obsidian';

import { GrindError } from '@/contracts/errors';
import type { CourseId } from '@/contracts/ids';
import { courseLessonKey } from '@/contracts/ids';
import type { VaultPaths } from '@/contracts/paths';
import type { BinaryAssetRepository, JotRepository, LectureRepository } from '@/contracts/repositories';
import type { CourseDetail } from '@/core/course/CourseStore';
import type { DocumentPages } from '@/core/lecture/exportData';
import { bytesToBase64 } from '@/core/lecture/pictures';
import type { JotBook } from '@/core/model/lecture/jots';
import type { BoardLook, LectureView, Locale, Picture } from '@/core/model/lecture/types';

import {
  coursePackageFileName,
  exportCoursePackage,
  serializeCoursePackage,
} from './coursePackage';
import { notesOf, renderOfflineHtml, renderPrintHtml, sharedOf } from './html';
import {
  buildCheatSheetMarkdown,
  buildLessonMarkdown,
  buildPersonalNotesMarkdown,
  writeMarkdownNonOverwrite,
  writeTextNonOverwrite,
} from './markdown';
import { exportFileName, shareHtmlFileName } from './security';

export type ExportKind =
  | 'lesson-markdown'
  | 'cheat-sheet-markdown'
  | 'personal-notes-markdown'
  | 'shared-html'
  | 'personal-notes-html'
  | 'course-package'
  | 'print-html';

export interface ExportArtifact {
  readonly kind: ExportKind;
  readonly locale?: Locale;
  readonly fileName: string;
  readonly mimeType: string;
  readonly content: string;
  readonly audience: 'self' | 'public';
  readonly privacyNotice: string;
  readonly path?: string;
}

export interface DownloadRequest {
  readonly fileName: string;
  readonly mimeType: string;
  readonly content: string;
}

export interface CourseDetailSource {
  detail(courseId: string, signal?: AbortSignal): Promise<CourseDetail>;
}

export interface ExportServiceOptions {
  readonly vault?: Vault;
  readonly courses: CourseDetailSource;
  readonly lectures?: LectureRepository<LectureView>;
  readonly jots?: JotRepository<JotBook>;
  readonly pictures?: { read(pick: string): Promise<Picture | undefined> };
  readonly pages?: DocumentPages;
  readonly binaries?: BinaryAssetRepository;
  readonly paths?: VaultPaths;
  readonly notesDirectory?: string | ((locale: Locale) => string);
  readonly playerCode?: string | (() => Promise<string>);
  readonly download?: (request: DownloadRequest) => Promise<void> | void;
  readonly now?: () => Date;
}

export interface LessonExportOptions {
  readonly target?: 'vault' | 'download' | 'memory';
  readonly audience?: 'self' | 'public';
  readonly signal?: AbortSignal;
  readonly forbiddenValues?: readonly string[];
}

const DEFAULT_LOOK: BoardLook = { width: 960, font: 'system', size: 'medium' };

export function browserDownload(request: DownloadRequest, doc?: Document): void {
  const targetDoc = doc ?? (typeof activeDocument !== 'undefined' ? activeDocument : window.document);
  const blob = new Blob([request.content], { type: `${request.mimeType};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  try {
    const anchor = targetDoc.createElement('a');
    anchor.href = url;
    anchor.download = request.fileName;
    anchor.rel = 'noopener';
    anchor.hidden = true;
    targetDoc.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
  } finally {
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
  }
}

export class ExportService {
  constructor(private readonly options: ExportServiceOptions) {}

  private defaultMarkdownDirectory(locale: Locale): string {
    const configured = this.options.notesDirectory;
    if (typeof configured === 'string') return configured;
    if (typeof configured === 'function') return configured(locale);
    const root = this.options.paths?.root ?? 'DSH-Grind';
    return `${root}/${locale === 'zh' ? '学习笔记' : 'Study notes'}`;
  }

  private async pictureReader(): Promise<{ read(pick: string): Promise<Picture | undefined> }> {
    if (this.options.pictures) return this.options.pictures;
    const binaries = this.options.binaries;
    const paths = this.options.paths;
    if (!binaries || !paths) return { read: async () => undefined };
    return {
      read: async (pick: string) => {
        try {
          const metaRaw = await binaries.read(paths.pictureMetaFile(pick));
          if (!metaRaw) return undefined;
          const meta = JSON.parse(new TextDecoder().decode(metaRaw)) as Record<string, unknown>;
          if (typeof meta.ext !== 'string' || typeof meta.title !== 'string' || typeof meta.by !== 'string' || typeof meta.license !== 'string' || typeof meta.page !== 'string') return undefined;
          const bytes = await binaries.read(paths.pictureFile(pick, meta.ext));
          if (!bytes) return undefined;
          const mime = meta.ext === 'jpg' || meta.ext === 'jpeg' ? 'image/jpeg' : meta.ext === 'webp' ? 'image/webp' : meta.ext === 'gif' ? 'image/gif' : 'image/png';
          return { title: meta.title, by: meta.by, license: meta.license, page: meta.page, src: `data:${mime};base64,${bytesToBase64(bytes)}` };
        } catch {
          return undefined;
        }
      },
    };
  }

  private async lessonView(courseId: string, lessonId: string, detail: CourseDetail): Promise<LectureView> {
    const fromBoard = detail.boards.get(lessonId);
    if (fromBoard) return fromBoard;
    const fromRepo = this.options.lectures ? (await this.options.lectures.load(courseId as CourseId, lessonId))?.value : undefined;
    if (fromRepo) return fromRepo;
    throw new GrindError('not_found', `找不到该节课的讲课内容: ${lessonId}`);
  }

  private async deliver(
    kind: ExportKind,
    fileName: string,
    mimeType: string,
    content: string,
    audience: 'self' | 'public',
    privacyNotice: string,
    target: 'vault' | 'download' | 'memory',
    locale?: Locale,
  ): Promise<ExportArtifact> {
    let savedPath: string | undefined;
    if (target === 'vault') {
      if (!this.options.vault || !locale) throw new GrindError('unsupported_capability', '未配置 Vault，无法写入导出文件');
      savedPath = (await writeTextNonOverwrite(this.options.vault, this.defaultMarkdownDirectory(locale), fileName, content)).path;
    } else if (target === 'download') {
      if (this.options.download) await this.options.download({ fileName, mimeType, content });
      else browserDownload({ fileName, mimeType, content });
    }
    return {
      kind,
      fileName,
      mimeType,
      content,
      audience,
      privacyNotice,
      ...(locale ? { locale } : {}),
      ...(savedPath !== undefined ? { path: savedPath } : {}),
    };
  }

  async exportLessonMarkdown(courseId: CourseId, lessonId: string, options: LessonExportOptions = {}): Promise<ExportArtifact> {
    const detail = await this.options.courses.detail(courseId, options.signal);
    const view = await this.lessonView(courseId, lessonId, detail);
    const audience = options.audience ?? 'self';
    const jots = audience === 'self' && this.options.jots
      ? (await this.options.jots.load(courseLessonKey(courseId, lessonId), options.signal))?.value.jots ?? []
      : [];
    const content = buildLessonMarkdown(view, { audience, jots });
    return this.deliver(
      'lesson-markdown',
      exportFileName(view.lecture.topic, 'md'),
      'text/markdown',
      content,
      audience,
      audience === 'self' ? '个人课后笔记，含你的笔记与回答。' : '公开课后笔记。',
      options.target ?? 'vault',
      view.lecture.locale,
    );
  }

  async exportCheatSheet(courseId: CourseId, options: LessonExportOptions = {}): Promise<ExportArtifact> {
    const detail = await this.options.courses.detail(courseId, options.signal);
    const today = this.options.now ? this.options.now().toISOString().slice(0, 10) : undefined;
    const content = buildCheatSheetMarkdown(detail, today);
    return this.deliver(
      'cheat-sheet-markdown',
      exportFileName(detail.course.topic, 'md', 'notes'),
      'text/markdown',
      content,
      'self',
      '小抄来自你的听课与小测记录。',
      options.target ?? 'vault',
      detail.course.locale,
    );
  }

  async exportCoursePackage(courseId: CourseId, options: LessonExportOptions = {}): Promise<ExportArtifact> {
    const detail = await this.options.courses.detail(courseId, options.signal);
    const pkg = exportCoursePackage(detail, options.forbiddenValues ? { forbiddenValues: options.forbiddenValues } : {});
    const content = serializeCoursePackage(pkg);
    return this.deliver(
      'course-package',
      coursePackageFileName(pkg.topic),
      'application/json',
      content,
      'public',
      '课程包只含路线，不含你的回答、进度和聊天。',
      options.target ?? 'download',
    );
  }

  async exportSharedLessonHtml(courseId: CourseId, lessonId: string, options: LessonExportOptions = {}): Promise<ExportArtifact> {
    const detail = await this.options.courses.detail(courseId, options.signal);
    const view = await this.lessonView(courseId, lessonId, detail);
    const lesson = await sharedOf(view, await this.pictureReader());
    if (lesson.parts.length === 0) throw new GrindError('conflict', '这节课还没有可分享的正文');
    const playerCode = typeof this.options.playerCode === 'function' ? await this.options.playerCode() : this.options.playerCode;
    const content = renderOfflineHtml(lesson, {
      ...(playerCode !== undefined ? { playerCode } : {}),
      ...(options.forbiddenValues !== undefined ? { forbiddenValues: options.forbiddenValues } : {}),
    });
    return this.deliver(
      'shared-html',
      shareHtmlFileName(lesson.topic),
      'text/html',
      content,
      'public',
      '发给别人的课程文件。导师正文提到你的话可能保留，发前请先听一遍。',
      options.target ?? 'download',
    );
  }

  async exportPersonalNotesHtml(courseId: CourseId, lessonId: string, options: LessonExportOptions & { look?: BoardLook } = {}): Promise<ExportArtifact> {
    const detail = await this.options.courses.detail(courseId, options.signal);
    const view = await this.lessonView(courseId, lessonId, detail);
    const jotBook = this.options.jots ? (await this.options.jots.load(courseLessonKey(courseId, lessonId), options.signal))?.value : undefined;
    const lesson = detail.view.lessons.find((item) => item.id === lessonId);
    const notes = await notesOf(view, {
      jots: jotBook?.jots ?? [],
      look: options.look ?? DEFAULT_LOOK,
      points: lesson?.points,
      pictures: await this.pictureReader(),
      ...(this.options.pages ? { pages: this.options.pages } : {}),
    });
    const playerCode = typeof this.options.playerCode === 'function' ? await this.options.playerCode() : this.options.playerCode;
    const content = renderOfflineHtml(notes, {
      ...(playerCode !== undefined ? { playerCode } : {}),
      ...(options.forbiddenValues !== undefined ? { forbiddenValues: options.forbiddenValues } : {}),
    });
    return this.deliver(
      'personal-notes-html',
      shareHtmlFileName(`${view.lecture.topic}-我的笔记`),
      'text/html',
      content,
      'self',
      '这是你自己的版本，含个人笔记、回答和书页，请勿直接发给别人。',
      options.target ?? 'download',
    );
  }

  async exportPersonalNotesMarkdown(courseId: CourseId, lessonId: string, options: LessonExportOptions = {}): Promise<ExportArtifact> {
    const detail = await this.options.courses.detail(courseId, options.signal);
    const view = await this.lessonView(courseId, lessonId, detail);
    const jots = this.options.jots ? (await this.options.jots.load(courseLessonKey(courseId, lessonId), options.signal))?.value.jots ?? [] : [];
    const content = buildPersonalNotesMarkdown(view, jots, detail.course.source);
    return this.deliver(
      'personal-notes-markdown',
      exportFileName(`${view.lecture.topic}-我的笔记`, 'md'),
      'text/markdown',
      content,
      'self',
      '这是你自己的版本，含个人白板笔记、回答和提问。',
      options.target ?? 'vault',
      view.lecture.locale,
    );
  }

  async exportPrint(courseId: CourseId, lessonId?: string, options: LessonExportOptions = {}): Promise<ExportArtifact> {
    const detail = await this.options.courses.detail(courseId, options.signal);
    const markdown = lessonId ? buildLessonMarkdown(await this.lessonView(courseId, lessonId, detail), { audience: 'self' }) : buildCheatSheetMarkdown(detail);
    const content = renderPrintHtml({ title: detail.course.topic, markdown, locale: detail.course.locale });
    return this.deliver(
      'print-html',
      exportFileName(detail.course.topic, 'html'),
      'text/html',
      content,
      'self',
      '打印版含你的学习记录，请确认接收者后再打印或另存为 PDF。',
      options.target ?? 'memory',
    );
  }

  async saveMarkdownArtifact(artifact: ExportArtifact, directory?: string): Promise<ExportArtifact> {
    if (!this.options.vault) throw new GrindError('unsupported_capability', '未配置 Vault');
    if (artifact.audience === 'public') throw new GrindError('validation', '公开分享文件请下载保存，不写入私人笔记目录');
    const dir = directory ?? this.defaultMarkdownDirectory(artifact.locale ?? 'zh');
    const saved = await writeMarkdownNonOverwrite(this.options.vault, { directory: dir, topic: artifact.fileName.replace(/\.md$/i, ''), content: artifact.content });
    return { ...artifact, path: saved.path };
  }
}
