import { createMockApp } from '@test/obsidian/app';
import type { App } from 'obsidian';
import { describe, expect, it, vi } from 'vitest';

import { asCourseId } from '@/contracts/ids';
import { renderPrintHtml } from '@/core/export/html';
import type { ExportArtifact } from '@/core/export/service';
import type { DshMigrationReport } from '@/core/migration/types';
import type { SharedCourse } from '@/core/model/course/shared';
import { createExporterShareHandlers } from '@/views/share';
import { printHtmlInHiddenFrame } from '@/views/share/print';
import { ShareModal } from '@/views/share/ShareModal';
import type { SharePanelHandlers } from '@/views/share/SharePanel';
import { SharePanel } from '@/views/share/SharePanel';
import { SHARE_TEXT } from '@/views/share/text';

const courseId = asCourseId('c-share-1');

function artifact(kind: ExportArtifact['kind'], overrides: Partial<ExportArtifact> = {}): ExportArtifact {
  return {
    kind,
    fileName: kind.includes('markdown') || kind === 'cheat-sheet-markdown' ? '笔记.md' : '文件.html',
    mimeType: kind.includes('markdown') || kind === 'cheat-sheet-markdown' ? 'text/markdown' : 'text/html',
    content: '<!doctype html><p>安全内容</p>',
    audience: kind === 'shared-html' || kind === 'course-package' ? 'public' : 'self',
    privacyNotice: kind === 'shared-html' ? '导师提到你的话可能保留' : '这是你自己的版本',
    ...overrides,
  };
}

function makeReport(): DshMigrationReport {
  return {
    ok: true,
    sourceDir: '/fake/.dsh',
    storagesDir: '/fake/.dsh/storages',
    dataDir: '/fake/.dsh/diagnostic-tutor',
    sourceUnchanged: true,
    sourceHashesBefore: {},
    sourceHashesAfter: {},
    imported: {
      courses: 2, lectures: 3, standaloneLectures: 1, segments: 9, quizzes: 2, jots: 1, studyRecords: 2,
      activityDays: 4, recallCards: 5, legacyGoals: 0, sessionLinks: 0, conceptMaps: 0, probes: 0, blueprints: 0,
      books: 1, bookPages: 8, binaries: 2, pictures: 1,
    },
    skippedExisting: 0,
    quarantined: [{
      domain: 'dtcourse', table: 'courses', key: 'bad-key', sourcePath: '/fake/.dsh/bad.json',
      backupPath: 'DSH-Grind/migration-quarantine/b1/dtcourse/courses/bad.txt', reason: 'invalid-json<img src=x>',
    }],
    failures: [],
    courseIdMap: { old: 'c-new' },
    agentBindingsPending: ['c-new'],
    settings: {},
    skippedSecretFields: 1,
    excluded: ['dsh-host-credentials'],
  };
}

function makeHandlers(): SharePanelHandlers & Record<string, ReturnType<typeof vi.fn>> {
  return {
    exportSharedLessonHtml: vi.fn(async () => artifact('shared-html')),
    exportPersonalNotesHtml: vi.fn(async () => artifact('personal-notes-html', { fileName: '我的笔记.html' })),
    exportLessonMarkdown: vi.fn(async () => artifact('lesson-markdown')),
    exportCheatSheet: vi.fn(async () => artifact('cheat-sheet-markdown')),
    exportPrint: vi.fn(async () => artifact('print-html', {
      content: renderPrintHtml({ title: '极限', markdown: '# 极限\n\n打印正文' }),
    })),
    saveToVault: vi.fn(async () => 'DSH-Grind/学习笔记/笔记.md'),
    importCoursePackage: vi.fn(async (file: SharedCourse) => ({ courseId: 'imported-1', file, view: { lessons: [{ title: '第 1 节 <img src=x>' }] } })),
    confirmImportedCourse: vi.fn(async () => undefined),
    migrateDsh: vi.fn(async () => makeReport()),
  } as SharePanelHandlers & Record<string, ReturnType<typeof vi.fn>>;
}

function setFileInput(input: HTMLInputElement, file: File): void {
  Object.defineProperty(input, 'files', { value: [file], configurable: true });
  input.dispatchEvent(new Event('change'));
}

describe('SharePanel native view', () => {
  it('shows exact public/private privacy notices and audience badges', () => {
    const handlers = makeHandlers();
    const panel = new SharePanel(document.body, { courseId, lessonId: 'l1', locale: 'zh', handlers });
    try {
      expect(panel.el.textContent).toContain('导师提到你的话可能保留');
      expect(panel.el.textContent).toContain('这是你自己的版本');
      expect(panel.el.querySelector('[data-action="export-shared-html"]')?.closest('[data-audience]')?.getAttribute('data-audience')).toBe('public');
      expect(panel.el.querySelector('[data-action="export-personal-notes-html"]')?.closest('[data-audience]')?.getAttribute('data-audience')).toBe('private');
      expect(panel.el.querySelector('script')).toBeNull();
    } finally {
      panel.dispose();
    }
  });

  it('runs export actions, delivers downloads, saves Markdown to Vault and prints with a privacy notice', async () => {
    const handlers = makeHandlers();
    const downloads: unknown[] = [];
    const printSpy = vi.fn(async (html: string, title: string): Promise<void> => { void html; void title; });
    const panel = new SharePanel(document.body, {
      courseId, lessonId: 'l1', handlers,
      download: (req) => { downloads.push(req); },
      openPrint: printSpy,
    });
    try {
      panel.el.querySelector<HTMLButtonElement>('[data-action="export-shared-html"]')!.click();
      await panel.whenIdle();
      expect(handlers.exportSharedLessonHtml).toHaveBeenCalledWith(courseId, 'l1');
      expect(panel.el.querySelector('[data-action="download-artifact"]')).not.toBeNull();
      panel.el.querySelector<HTMLButtonElement>('[data-action="download-artifact"]')!.click();
      await panel.whenIdle();
      expect(downloads).toHaveLength(1);

      panel.el.querySelector<HTMLButtonElement>('[data-action="export-lesson-markdown"]')!.click();
      await panel.whenIdle();
      panel.el.querySelector<HTMLButtonElement>('[data-action="save-artifact-vault"]')!.click();
      await panel.whenIdle();
      expect(handlers.saveToVault).toHaveBeenCalledOnce();
      expect(panel.el.querySelector('[role="status"]')?.textContent).toContain('DSH-Grind/学习笔记/笔记.md');

      panel.el.querySelector<HTMLButtonElement>('[data-action="export-print"]')!.click();
      await panel.whenIdle();
      panel.el.querySelector<HTMLButtonElement>('[data-action="print-artifact"]')!.click();
      await panel.whenIdle();
      expect(printSpy).toHaveBeenCalledOnce();
      const printedHtml = printSpy.mock.calls[0]?.[0] ?? '';
      expect(printedHtml).toContain('Content-Security-Policy');
      expect(printedHtml).toContain('打印版包含你的学习记录');
    } finally {
      panel.dispose();
    }
  });

  it('validates course packages before calling import and separates draft import from confirmation', async () => {
    const handlers = makeHandlers();
    const panel = new SharePanel(document.body, { courseId, handlers });
    try {
      const input = panel.el.querySelector<HTMLInputElement>('[data-action="import-course-package-file"]')!;
      setFileInput(input, new File(['{"format":"dsh-grind-course","v":2,"lessons":[]}'], 'bad.json', { type: 'application/json' }));
      panel.el.querySelector<HTMLButtonElement>('[data-action="import-course-package"]')!.click();
      await panel.whenIdle();
      expect(handlers.importCoursePackage).not.toHaveBeenCalled();
      expect(handlers.confirmImportedCourse).not.toHaveBeenCalled();
      expect(panel.el.querySelector('[role="alert"]')?.textContent).toContain('课程文件损坏或格式不支持');

      const valid: SharedCourse = {
        format: 'dsh-grind-course', v: 1, topic: '极限', kind: 'short', locale: 'zh',
        lessons: [{ kind: 'lesson', title: '极限', goal: '理解极限', points: ['定义'], minutes: 20, day: 1 }],
      };
      setFileInput(input, new File([JSON.stringify(valid)], 'good.json', { type: 'application/json' }));
      panel.el.querySelector<HTMLButtonElement>('[data-action="import-course-package"]')!.click();
      await panel.whenIdle();
      expect(handlers.importCoursePackage).toHaveBeenCalledOnce();
      expect(handlers.confirmImportedCourse).not.toHaveBeenCalled();
      expect(panel.el.querySelector('.dsh-grind-share-import-result')?.textContent).toContain('第 1 节 <img src=x>');
      expect(panel.el.querySelector('.dsh-grind-share-import-result img')).toBeNull();

      panel.el.querySelector<HTMLButtonElement>('[data-action="confirm-imported-course"]')!.click();
      await panel.whenIdle();
      expect(handlers.confirmImportedCourse).toHaveBeenCalledOnce();
    } finally {
      panel.dispose();
    }
  });

  it('runs read-only DSH migration and renders quarantine report as safe text', async () => {
    const handlers = makeHandlers();
    const panel = new SharePanel(document.body, { defaultDshSourceDir: '/fake/.dsh', handlers });
    try {
      panel.el.querySelector<HTMLButtonElement>('[data-action="run-dsh-migration"]')!.click();
      await panel.whenIdle();
      expect(handlers.migrateDsh).toHaveBeenCalledWith('/fake/.dsh');
      const reportEl = panel.el.querySelector('.dsh-grind-share-dsh-report') as HTMLElement;
      expect(reportEl.getAttribute('data-source-unchanged')).toBe('true');
      expect(reportEl.textContent).toContain('invalid-json<img src=x>');
      expect(reportEl.querySelector('img')).toBeNull();
      expect(reportEl.querySelector('li')?.textContent).toContain('bad-key');
    } finally {
      panel.dispose();
    }
  });

  it('reports rejected actions via role=alert without unhandled rejections', async () => {
    const handlers = makeHandlers();
    handlers.migrateDsh = vi.fn(async () => { throw new Error('目录不存在'); });
    const panel = new SharePanel(document.body, { defaultDshSourceDir: '/missing', handlers });
    try {
      panel.el.querySelector<HTMLButtonElement>('[data-action="run-dsh-migration"]')!.click();
      await panel.whenIdle();
      expect(panel.el.querySelector('[role="alert"]')?.textContent).toContain('目录不存在');
    } finally {
      panel.dispose();
    }
  });

  it('supports en locale with matching zh/en dictionary keys', () => {
    expect(Object.keys(SHARE_TEXT.zh).sort()).toEqual(Object.keys(SHARE_TEXT.en).sort());
    const panel = new SharePanel(document.body, { locale: 'en', handlers: makeHandlers() });
    try {
      expect(panel.el.textContent).toContain('Share, export and migrate');
      expect(panel.el.textContent).not.toContain('your own version');
      expect(panel.el.querySelector('.dsh-grind-share-privacy')).toBeNull();
      expect(panel.el.querySelector('.dsh-grind-share-source input')).not.toBeNull();
      expect(panel.el.querySelector('label.dsh-grind-share-file-label input[type="file"]')).not.toBeNull();
    } finally {
      panel.dispose();
    }
  });
});

describe('ShareModal and print helpers', () => {
  it('opens and closes cleanly without leaving panel DOM or children', () => {
    const app = createMockApp() as unknown as App;
    const modal = new ShareModal(app, { courseId, handlers: makeHandlers() });
    const render = vi.spyOn(SharePanel.prototype, 'render');
    const setTitle = vi.fn();
    const modalEl = document.createElement('div');
    modal.containerEl.appendChild(modalEl).appendChild(modal.contentEl);
    Object.assign(modal, { modalEl, setTitle });
    modal.open();
    expect(render).toHaveBeenCalledOnce();
    expect(setTitle).toHaveBeenCalledWith(SHARE_TEXT.zh.title);
    expect(modalEl.matches('.dsh-grind-root.dsh-grind-modal.dsh-grind-share-modal')).toBe(true);
    expect(modal.contentEl.querySelector('h2, .dsh-grind-root')).toBeNull();
    expect(modal.getPanel()).not.toBeNull();
    expect(modal.contentEl.querySelector('.dsh-grind-share-panel')).not.toBeNull();
    const panel = modal.getPanel()!;
    modal.close();
    expect(modal.getPanel()).toBeNull();
    expect(modal.contentEl.childNodes.length).toBe(0);
    expect(panel.el.isConnected).toBe(false);
  });

  it('creates a sandbox-free local print iframe and cleans it up on dispose', () => {
    const html = renderPrintHtml({ title: '测试', markdown: '正文' });
    const handle = printHtmlInHiddenFrame(html, document);
    expect(handle.iframe.getAttribute('srcdoc')).toBe(html);
    expect(handle.iframe.isConnected).toBe(true);
    handle.dispose();
    expect(handle.iframe.isConnected).toBe(false);
    });

  it('adapts ExportService methods to memory-target handlers', async () => {
    const service = {
      exportLessonMarkdown: vi.fn(async () => artifact('lesson-markdown')),
      exportCheatSheet: vi.fn(async () => artifact('cheat-sheet-markdown')),
      exportPersonalNotesMarkdown: vi.fn(async () => artifact('personal-notes-markdown')),
      exportSharedLessonHtml: vi.fn(async () => artifact('shared-html')),
      exportPersonalNotesHtml: vi.fn(async () => artifact('personal-notes-html')),
      exportCoursePackage: vi.fn(async () => artifact('course-package')),
      exportPrint: vi.fn(async () => artifact('print-html')),
      saveMarkdownArtifact: vi.fn(async (a: ExportArtifact) => a),
    };
    const adapted = createExporterShareHandlers(service as never);
    await adapted.exportSharedLessonHtml?.(courseId, 'l1');
    expect(service.exportSharedLessonHtml).toHaveBeenCalledWith(courseId, 'l1', { target: 'memory' });
  });
});
