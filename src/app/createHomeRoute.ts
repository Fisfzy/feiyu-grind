import type { App } from 'obsidian';
import { TFile, TFolder } from 'obsidian';

import type { CourseSource } from '../contracts/controller';
import type { CourseId } from '../contracts/ids';
import { asCourseId } from '../contracts/ids';
import type { GrindSettings } from '../contracts/settings';
import type { CourseLearningModule } from '../core/course';
import type { DesktopDocumentPipeline } from '../core/documents/pipeline';
import { importCoursePackage } from '../core/export/coursePackage';
import type { LibraryBook, LibraryShelf } from '../core/library';
import type { Chapter, Span } from '../core/model/book/types';
import type { Course } from '../core/model/course/types';
import type { ActivityDay } from '../core/model/study';
import { parseVoiceChoice } from '../core/model/tts-types';
import type { VoiceSuite } from '../core/voice/suite';
import type { TextbookService, WebCourseService } from '../core/web';
import type { VaultRepositories } from '../platform/vault';
import type { ComposerActions, ComposerBookItem, ComposerTocNode, ComposerVaultNoteOption } from '../views/composer';
import { ComposerComponent, kindOf } from '../views/composer';
import { createDesignKit } from '../views/design';
import type { HomeActivitySnapshot, HomeDataProvider, HomeModelSummary, HomeOpenTarget, HomeVoiceSummary } from '../views/home';
import { DshHomeView } from '../views/home';
import type { RouteMountResult, RouteRenderer } from '../views/shell/types';
import { TextbookRecommendComponent, WebCoursesComponent } from '../views/web';
import { buildCourseMaterials, recognizeScanBook } from './courseMaterials';
import { HomeModelModal, HomeVoiceModal, SampleLessonModal } from './HomeModals';

export interface CreateHomeRouteOptions {
  readonly app: App;
  readonly module: CourseLearningModule;
  readonly repos: VaultRepositories;
  readonly shelf: LibraryShelf;
  readonly documentBackend: DesktopDocumentPipeline;
  readonly webCourses: WebCourseService;
  readonly textbooks: TextbookService;
  readonly voiceSuite?: VoiceSuite | undefined;
  readonly getSettings: () => GrindSettings;
  readonly updateSettings?: ((patch: Partial<GrindSettings>) => Promise<void>) | undefined;
  readonly grantBookForCourse: (courseId: CourseId, book: LibraryBook, signal?: AbortSignal, spans?: readonly Span[]) => Promise<void>;
  readonly pluginVersion?: string | undefined;
  readonly now?: (() => Date) | undefined;
}

const BACKEND_SHORT_NAME: Record<GrindSettings['backend'], string> = {
  dsh: 'DSH',
  claude: 'Claude Code',
  codex: 'Codex',
  custom: 'Custom ACP',
};

function chaptersToToc(chapters: readonly Chapter[] | undefined): readonly ComposerTocNode[] | undefined {
  if (!chapters || chapters.length === 0) return undefined;
  return chapters.map((chapter): ComposerTocNode => ({
    title: chapter.title,
    from: chapter.from,
    to: chapter.to,
    ticked: 'all',
  }));
}

function formatModelLabel(settings: GrindSettings): string {
  const backend = BACKEND_SHORT_NAME[settings.backend];
  const rawModel = settings.model.trim();
  if (!rawModel) return settings.locale === 'zh' ? `模型：${backend}` : `Model: ${backend}`;
  let display = rawModel;
  if (rawModel.startsWith('[')) {
    try {
      const parsed: unknown = JSON.parse(rawModel);
      if (Array.isArray(parsed) && parsed.length > 0 && typeof parsed[parsed.length - 1] === 'string') {
        display = String(parsed[parsed.length - 1]);
      }
    } catch {
      display = rawModel;
    }
  }
  return settings.locale === 'zh' ? `模型：${display}` : `Model: ${display}`;
}

function voiceSummary(suite: VoiceSuite | undefined, locale: GrindSettings['locale']): HomeVoiceSummary {
  const choice = parseVoiceChoice(suite?.prefs.voice ?? 'system');
  const zh = locale === 'zh';
  let name: string | undefined;
  switch (choice.provider) {
    case 'system':
    case 'sapi':
      name = choice.name;
      break;
    case 'deepseek':
      name = choice.voice === 'stella' ? (zh ? '海星' : 'Stella') : (zh ? '暗潮' : 'Tide');
      break;
    case 'gptsovits':
      name = suite?.store.config.gptsovits.voices.find((voice) => voice.id === choice.voiceId)?.name || 'GPT-SoVITS';
      break;
    case 'openai': {
      const endpoint = suite?.store.config.openai.find((item) => item.id === choice.endpointId);
      name = endpoint?.voices.find((voice) => voice.id === choice.voiceId)?.name || endpoint?.name || (zh ? '自定义' : 'Custom');
      break;
    }
  }
  if (!name) return { label: zh ? '声音：系统' : 'Voice: System', active: false };
  return { label: zh ? `声音：${name}` : `Voice: ${name}`, active: true };
}

function openObsidianPluginSettings(app: App): void {
  const setting = (app as unknown as { setting?: { open?: () => void; openTabById?: (id: string) => void } }).setting;
  setting?.open?.();
  setting?.openTabById?.('feiyu-grind');
}

function collectVaultNoteOptions(app: App): readonly ComposerVaultNoteOption[] {
  const activePath = app.workspace.getActiveFile()?.path;
  const options: ComposerVaultNoteOption[] = [];
  const markdownFiles = app.vault.getMarkdownFiles();
  for (const file of markdownFiles) {
    options.push({
      path: file.path,
      title: file.basename || file.name,
      kind: 'note',
      ...(file.path === activePath ? { isActive: true } : {}),
    });
  }
  const seenFolders = new Set<string>();
  for (const file of markdownFiles) {
    const parent = file.parent;
    if (parent instanceof TFolder && parent.path && !seenFolders.has(parent.path)) {
      seenFolders.add(parent.path);
      options.push({
        path: parent.path,
        title: parent.name || parent.path,
        kind: 'folder',
      });
    }
  }
  options.sort((a, b) => {
    if (a.isActive && !b.isActive) return -1;
    if (!a.isActive && b.isActive) return 1;
    if (a.kind !== b.kind) return a.kind === 'note' ? -1 : 1;
    return a.path.localeCompare(b.path);
  });
  return options;
}

export function createDshHomeRouteRenderer(options: CreateHomeRouteOptions): RouteRenderer {
  const kit = createDesignKit();

  return (ctx): RouteMountResult => {
    const locale = ctx.i18n.getLocale();
    const attachedBooks = new Map<string, LibraryBook>();
    let homeView: DshHomeView | null = null;

    const loadActivity = async (signal: AbortSignal): Promise<HomeActivitySnapshot> => {
      const [dayRecords, topics] = await Promise.all([
        options.repos.activity.list(signal).catch(() => []),
        options.module.course.listStudyTopics(signal).catch(() => []),
      ]);
      const days: ActivityDay[] = dayRecords
        .map((day) => ({
          date: day.date,
          steps: day.steps,
          answers: day.answers,
        }))
        .sort((a, b) => a.date.localeCompare(b.date));

      const candidates: string[] = [];
      for (const day of days) {
        if (day.steps > 0 || day.answers > 0) candidates.push(`${day.date}T00:00:00.000Z`);
      }
      for (const topic of topics) {
        if (topic.lastAt) candidates.push(topic.lastAt);
      }
      candidates.sort();
      return {
        firstAt: candidates[0] ?? null,
        days,
      };
    };

    const getModelSummary = (): HomeModelSummary => {
      const settings = options.getSettings();
      return {
        label: formatModelLabel(settings),
        backend: BACKEND_SHORT_NAME[settings.backend],
        model: settings.model || BACKEND_SHORT_NAME[settings.backend],
        effort: settings.effort,
      };
    };

    const provider: HomeDataProvider = {
      listTopics: (signal) => options.module.course.listStudyTopics(signal),
      loadActivity,
      loadRecall: (signal) => options.module.course.recall.view(undefined, signal),
      getModelSummary,
      getVoiceSummary: () => voiceSummary(options.voiceSuite, options.getSettings().locale),
      openModelPicker: () => {
        new HomeModelModal({
          app: options.app,
          getSettings: options.getSettings,
          updateSettings: options.updateSettings,
          onOpenPluginSettings: () => openObsidianPluginSettings(options.app),
        }).open();
      },
      openVoiceSettings: () => new Promise<void>((resolve) => {
        class VoicePicker extends HomeVoiceModal {
          override onClose(): void {
            super.onClose();
            resolve();
          }
        }
        new VoicePicker({
          app: options.app,
          suite: options.voiceSuite,
          locale: options.getSettings().locale,
          onOpenPluginSettings: () => openObsidianPluginSettings(options.app),
        }).open();
      }),
      openSettings: () => {
        openObsidianPluginSettings(options.app);
      },
      arrangeTopic: async (sessionId, change) => {
        await options.module.course.updateOrganization(asCourseId(sessionId), change, ctx.signal);
        return true;
      },
      removeTopic: async (sessionId) => {
        await options.module.course.trashCourse(asCourseId(sessionId), ctx.signal);
        return true;
      },
      restoreTopic: async (sessionId) => {
        await options.module.course.restoreCourse(asCourseId(sessionId), ctx.signal);
        return true;
      },
      eraseTopic: async (sessionId) => {
        await options.module.course.deleteCoursePermanently(asCourseId(sessionId), ctx.signal);
        return true;
      },
      openTopic: (sessionId, target?: HomeOpenTarget) => {
        const courseId = asCourseId(sessionId);
        if (target && typeof target === 'object' && target.lessonId) {
          ctx.navigate({ kind: 'whiteboard', courseId, lessonId: target.lessonId });
          return;
        }
        ctx.navigate({ kind: 'course', courseId });
      },
      openRecall: () => {
        ctx.navigate({ kind: 'review' });
      },
      openSample: () => {
        new SampleLessonModal({ app: options.app, kit, locale: options.getSettings().locale }).open();
      },
    };

    const composerActions: ComposerActions = {
      getActiveNoteSource: (): CourseSource | null => ctx.data.getCurrentNoteSource?.() ?? null,
      onStart: async ({ goal, kind, source, books }) => {
        const materials = await buildCourseMaterials(books, {
          getBook: (id) => Promise.resolve(attachedBooks.get(id) ?? null).then(async (cached) => cached ?? options.shelf.getBook(id, ctx.signal).catch(() => null)),
          findArticle: (bookId) => options.documentBackend.articleForBook(bookId).then((r) => r?.found).catch(() => undefined),
          splitExam: (bookId) => options.documentBackend.splitExamForBook(bookId).catch(() => ({ likely: false, papers: [] })),
        });
        const created = await ctx.controller.createCourse(
          {
            goal,
            kind,
            locale: ctx.i18n.getLocale(),
            ...(source ? { source } : {}),
            ...(materials.books ? { books: materials.books } : {}),
            ...(materials.exam ? { exam: materials.exam } : {}),
          },
          ctx.signal,
        );
        if (ctx.signal.aborted) return;
        ctx.navigate({ kind: 'course', courseId: created.courseId });
      },
      onPickVaultNotes: () => Promise.resolve(collectVaultNoteOptions(options.app)),
      onAttachVaultNote: async (option) => {
        const abstract = options.app.vault.getAbstractFileByPath(option.path);
        const imported =
          option.kind === 'folder' && abstract instanceof TFolder
            ? await options.shelf.importFolder(abstract, { signal: ctx.signal })
            : abstract instanceof TFile
              ? await options.shelf.importNote(abstract, { sourceKind: option.isActive ? 'current-note' : 'notes', signal: ctx.signal })
              : null;
        if (!imported) return null;
        attachedBooks.set(imported.book.id, imported.book);
        const toc = chaptersToToc(imported.book.chapters);
        return {
          id: imported.book.id,
          name: imported.book.name,
          kind: imported.book.kind,
          status: 'ready',
          pages: imported.book.pages,
          ...(toc ? { toc } : {}),
          source: option.path,
        };
      },
      onAttachFiles: async (files) => {
        const items: ComposerBookItem[] = [];
        for (const file of files) {
          const detected = kindOf(file);
          try {
            const bytes = new Uint8Array(await file.arrayBuffer());
            const imported = await options.shelf.importTextFile(
              { name: file.name, bytes },
              { signal: ctx.signal },
            );
            attachedBooks.set(imported.book.id, imported.book);
            const toc = chaptersToToc(imported.book.chapters);
            const isScan =
              imported.book.kind === 'pdf' &&
              Array.isArray(imported.book.blank) &&
              imported.book.blank.length > 0 &&
              imported.book.blank.length >= imported.book.pages;
            items.push({
              id: imported.book.id,
              name: imported.book.name,
              kind: imported.book.kind,
              status: isScan ? 'scan' : 'ready',
              pages: imported.book.pages,
              ...(toc ? { toc } : {}),
              source: file.name,
            });
          } catch (error) {
            items.push({
              id: `failed-${file.name}-${Date.now()}`,
              name: file.name,
              kind: detected,
              status: 'failed',
              error: error instanceof Error ? error.message : String(error),
            });
          }
        }
        return items;
      },
      onOpenWebCourses: (host, onAdopted) => {
        const panel = new WebCoursesComponent(host, {
          service: options.webCourses,
          locale: options.getSettings().locale,
          embedded: true,
          controls: ctx.controls,
          onAdopt: (result) => {
            const id = result.libraryBookId ?? result.book.id;
            if (result.libraryBookId) {
              void options.shelf.getBook(result.libraryBookId, ctx.signal).then((libBook) => {
                if (libBook) attachedBooks.set(id, libBook);
              });
            }
            onAdopted({
              id,
              name: result.book.name,
              kind: 'web',
              status: 'ready',
              pages: result.book.pages,
              source: result.site.url,
            });
          },
        });
        ctx.component.addChild(panel);
        return () => {
          ctx.component.removeChild(panel);
          panel.el.remove();
        };
      },
      onOpenTextbooks: (host, topic, onPicked) => {
        const draftCourse: Course = {
          v: 1,
          sessionId: 'draft-textbook',
          kind: 'long',
          topic: topic.trim() || (options.getSettings().locale === 'zh' ? '计算机科学' : 'Computer Science'),
          locale: options.getSettings().locale,
          createdAt: (options.now ?? (() => new Date()))().toISOString(),
          rounds: [],
          lastLesson: 0,
        };
        const panel = new TextbookRecommendComponent(host, {
          service: options.textbooks,
          course: draftCourse,
          locale: options.getSettings().locale,
          controls: ctx.controls,
          onUseBook: (book) => {
            const summaryLines = [
              `# ${book.title}`,
              ...(book.original && book.original !== book.title ? [`Original: ${book.original}`] : []),
              ...(book.author ? [`Author: ${book.author}`] : []),
              ...(book.url ? [`URL: ${book.url}`] : []),
            ];
            const bytes = new TextEncoder().encode(`${summaryLines.join('\n')}\n`);
            void options.shelf
              .importTextFile({ name: `${book.title}.md`, bytes }, { signal: ctx.signal })
              .then((imported) => {
                attachedBooks.set(imported.book.id, imported.book);
                onPicked({
                  id: imported.book.id,
                  name: book.title,
                  kind: 'text',
                  role: 'book',
                  status: 'ready',
                  pages: imported.book.pages,
                  source: book.url,
                });
              })
              .catch(() => {
                onPicked({
                  id: `textbook-${book.id}`,
                  name: book.title,
                  kind: 'text',
                  role: 'book',
                  status: 'ready',
                  pages: book.pages ?? 1,
                  source: book.url,
                });
              });
          },
        });
        ctx.component.addChild(panel);
        return () => {
          ctx.component.removeChild(panel);
          panel.el.remove();
        };
      },
      onRecognizeScan: async (item) => {
        const updated = await recognizeScanBook(options.documentBackend, options.shelf, item, ctx.signal, options.now);
        const libBook = await options.shelf.getBook(item.id, ctx.signal).catch(() => null);
        if (libBook) attachedBooks.set(libBook.id, libBook);
        return updated;
      },
      onImportCourseFile: async (file) => {
        const rawText = await file.text();
        let parsed: unknown;
        try {
          parsed = JSON.parse(rawText);
        } catch {
          throw Object.assign(new Error('Invalid JSON'), { code: 'broken' });
        }
        const imported = await importCoursePackage(parsed, {
          repositories: { courses: options.repos.courses, study: options.repos.study },
          ...(options.now ? { now: options.now } : {}),
          signal: ctx.signal,
        });
        await homeView?.refresh();
        ctx.navigate({ kind: 'course', courseId: imported.courseId });
      },
      onRemoveBook: (bookId) => {
        attachedBooks.delete(bookId);
      },
    };

    const view = new DshHomeView(ctx.containerEl, {
      design: kit,
      provider,
      locale,
      version: options.pluginVersion ?? '0.1.0',
      ...(options.now ? { now: options.now } : {}),
      composer: (host, slotOptions) => {
        const composer = new ComposerComponent(host, {
          kit,
          actions: {
            ...composerActions,
            onBusyChange: slotOptions.onBusyChange,
            onDraftChange: slotOptions.onDraftChange,
          },
          locale,
          kind: options.getSettings().defaultCourseKind,
          first: slotOptions.first,
        });
        slotOptions.component.addChild(composer);
        return {
          setFirst: (first) => composer.setFirst(first),
          refresh: () => composer.setLocale(ctx.i18n.getLocale()),
          dispose: () => {
            slotOptions.component.removeChild(composer);
          },
        };
      },
    });
    homeView = view;
    ctx.component.addChild(view);

    for (const eventName of ['course:updated', 'course:deleted', 'recall:updated', 'settings:changed'] as const) {
      const unsub = ctx.events.subscribe(eventName, () => {
        void view.refresh();
      });
      ctx.component.register(unsub);
    }

    return {
      refresh: () => view.refresh(),
    };
  };
}
