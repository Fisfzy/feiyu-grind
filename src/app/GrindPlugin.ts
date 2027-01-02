import type { App, PluginManifest } from 'obsidian';
import { Notice, Plugin, TFile } from 'obsidian';

import type { GrindServicePorts, GrindSettings, PartialGrindDomainMap } from '../contracts';
import { GrindError } from '../contracts/errors';
import { createLogger, MemoryLogSink } from '../contracts/logger';
import { normalizeVaultRoot } from '../contracts/paths';
import { DEFAULT_GRIND_SETTINGS, GrindSettingsSchema, normalizeGrindSettings } from '../contracts/settings';
import type { PermissionConfirmHandler } from '../core/tools/base/permissions';
import { GrindView } from '../views/shell/GrindView';
import type { GrindShellRegistration } from '../views/shell/registerShell';
import { openGrindRoute, registerGrindShell } from '../views/shell/registerShell';
import type { ShellRoute } from '../views/shell/routes';
import { GRIND_VIEW_ICON, GRIND_VIEW_TYPE } from '../views/shell/routes';
import type { RouteRenderer, ShellDataSource } from '../views/shell/types';
import { DefaultGrindController } from './GrindController';
import { GrindEventBus } from './GrindEvents';
import type { GrindRuntime } from './GrindRuntime';
import { createGrindRuntime } from './GrindRuntime';
import { GrindSettingTab } from './GrindSettingTab';
import { QuickGrindModal } from './HomeModals';
import { createModalPermissionConfirm, registerPermissionLocale } from './PermissionConfirmModal';

export type { GrindRuntime, GrindRuntimeOptions } from './GrindRuntime';
export { createGrindRuntime } from './GrindRuntime';

export interface GrindPluginOptions {
  readonly runtimeFactory?: (plugin: GrindPlugin) => GrindRuntime;
  readonly mainJsPath?: string;
  readonly permissionConfirm?: PermissionConfirmHandler;
}

export class GrindPlugin extends Plugin {
  static bundleFilePath: string | undefined;

  readonly logSink = new MemoryLogSink();
  readonly logger = createLogger(this.logSink.push, 'grind');
  readonly events = new GrindEventBus(this.logger.child('events'));
  readonly controller: DefaultGrindController = new DefaultGrindController({
    events: this.events,
    logger: this.logger.child('controller'),
    getPorts: () => this.servicePorts,
  });

  private servicePorts: Partial<GrindServicePorts> = {};
  private manualPorts: Partial<GrindServicePorts> = {};
  private readonly pluginOptions: GrindPluginOptions;
  private runtimeDisposeRegistered = false;
  override settings: GrindSettings = cloneDefaults();
  shell?: GrindShellRegistration;
  runtime: GrindRuntime | undefined;

  constructor(app: App, manifest: PluginManifest, options: GrindPluginOptions = {}) {
    super(app, manifest);
    this.pluginOptions = options;
  }

  override async onload(): Promise<void> {
    await this.loadSettings();
    this.register(registerPermissionLocale(this.app, () => this.settings.locale));
    const mainJsPath = this.resolveMainJsPath();
    this.runtime = this.pluginOptions.runtimeFactory
      ? this.pluginOptions.runtimeFactory(this)
      : createGrindRuntime({
          app: this.app,
          getSettings: () => this.settings,
          updateSettings: (patch) => this.updateSettings(patch),
          pluginVersion: this.manifest.version,
          events: this.events,
          logger: this.logger.child('runtime'),
          permissionConfirm: this.pluginOptions.permissionConfirm ?? createModalPermissionConfirm(this.app),
          ...(mainJsPath !== undefined ? { mainJsPath } : {}),
        });
    const initialRuntime = this.runtime;
    await initialRuntime.ready;
    this.applyRuntimeServices(initialRuntime);
    if (!this.runtimeDisposeRegistered) {
      this.runtimeDisposeRegistered = true;
      this.register(() => {
        const active = this.runtime;
        this.runtime = undefined;
        if (active) void active.dispose();
      });
    }

    this.shell = registerGrindShell(this, {
      controller: this.controller,
      events: this.events,
      locale: this.settings.locale,
      data: this.delegatingShellData(),
      routes: this.delegatingShellRoutes(),
    });
    this.addCommand({
      id: 'quick-start-topic',
      name: this.settings.locale === 'zh' ? '快速填写想学主题 (/grind)' : 'Quick start topic (/grind)',
      callback: () => {
        new QuickGrindModal({
          app: this.app,
          locale: this.settings.locale,
          onSubmit: (intake) => {
            this.runtime?.prefillHome(intake);
            void openGrindRoute(this.app, { kind: 'home' }).catch((error: unknown) => {
              this.logger.warn('Quick start home route failed', {
                error: error instanceof Error ? error.message : String(error),
              });
            });
          },
        }).open();
      },
    });
    this.addCommand({
      id: 'learn-from-current-note',
      name: this.settings.locale === 'zh' ? '用当前笔记开始学习' : 'Start learning from current note',
      callback: () => {
        void this.startCourseFromCurrentNote()
          .then((route) => openGrindRoute(this.app, route))
          .catch((error: unknown) => {
            this.logger.warn('Current note course creation failed', {
              error: error instanceof Error ? error.message : String(error),
            });
          });
      },
    });
    this.addCommand({
      id: 'open-share-modal',
      name: this.settings.locale === 'zh' ? '打开课程分享与导出' : 'Open course share and export',
      callback: () => {
        const runtime = this.runtime;
        if (!runtime) return;
        const route = this.app.workspace.getActiveViewOfType?.(GrindView)?.navigator.current;
        if (route?.kind === 'course' || route?.kind === 'whiteboard') {
          const { courseId, lessonId } = route;
          const courseTitle = runtime.module.store.getCachedStudy(courseId)?.title ??
            runtime.module.store.getCachedCourse(courseId)?.topic;
          runtime.openShareModal({ courseId, ...(lessonId && { lessonId }), ...(courseTitle && { courseTitle }) });
        } else runtime.openShareModal();
      },
    });
    this.addCommand({
      id: 'migrate-dsh-history',
      name: this.settings.locale === 'zh' ? '从 DSH-Grind 迁移历史记录' : 'Migrate history from DSH-Grind',
      callback: () => {
        this.runtime?.openShareModal();
      },
    });
    this.addCommand({
      id: 'learn-from-selection',
      name: this.settings.locale === 'zh' ? '用选中的内容开始学习' : 'Start learning from selection',
      editorCallback: (editor, view) => {
        const text = editor.getSelection().trim();
        if (!text) {
          new Notice(this.settings.locale === 'zh' ? '请先在编辑器中选中要学的文字' : 'Select some text in an editor first');
          return;
        }
        void this.startCourseFromSelection(text, view.file?.path ?? undefined)
          .then((route) => openGrindRoute(this.app, route))
          .catch((error: unknown) => {
            this.logger.warn('Selection course creation failed', {
              error: error instanceof Error ? error.message : String(error),
            });
            new Notice(error instanceof Error ? error.message : String(error));
          });
      },
    });
    this.registerEvent(this.app.workspace.on('file-menu', (menu, file) => {
      if (!(file instanceof TFile) || file.extension !== 'md') return;
      menu.addItem((item) => {
        item
          .setTitle(this.settings.locale === 'zh' ? '用这份笔记开始学习' : 'Start learning from this note')
          .setIcon(GRIND_VIEW_ICON)
          .onClick(() => {
            void this.controller.createCourse({
              goal: file.basename || file.name,
              kind: this.settings.defaultCourseKind,
              source: { type: 'vault-note', path: file.path },
              locale: this.settings.locale,
            }).then((result) => openGrindRoute(this.app, { kind: 'course', courseId: result.courseId }))
              .catch((error: unknown) => {
                this.logger.warn('File menu course creation failed', {
                  error: error instanceof Error ? error.message : String(error),
                });
              });
          });
      });
    }));
    this.addSettingTab(new GrindSettingTab(this.app, this));
    this.register(() => {
      this.controller.dispose();
      this.servicePorts = {};
      this.events.clear();
    });
  }

  override onunload(): void {
    this.controller.dispose();
    this.servicePorts = {};
    this.events.clear();
    const active = this.runtime;
    this.runtime = undefined;
    if (active) void active.dispose();
  }

  override async onExternalSettingsChange(): Promise<void> {
    const previous = this.settings;
    await this.loadSettings();
    await this.applySettingsChange(previous);
  }

  async loadSettings(): Promise<void> {
    const raw: unknown = await this.loadData();
    this.settings = normalizeGrindSettings(raw);
  }

  async saveSettings(): Promise<void> {
    await this.saveData(this.settings);
  }

  async updateSettings(patch: Partial<GrindSettings>): Promise<void> {
    const previous = this.settings;
    const candidate: Record<string, unknown> = { ...this.settings, ...patch };
    if (typeof candidate.vaultRoot === 'string') candidate.vaultRoot = normalizeVaultRoot(candidate.vaultRoot);
    const parsed = GrindSettingsSchema.safeParse(candidate);
    if (!parsed.success) {
      throw new GrindError('validation', '设置值不合法', { details: { issues: parsed.error.issues } });
    }
    this.settings = parsed.data;
    await this.saveSettings();
    await this.applySettingsChange(previous);
  }

  private async applySettingsChange(previous: GrindSettings): Promise<void> {
    if (previous.vaultRoot !== this.settings.vaultRoot ||
        previous.picturesEnabled !== this.settings.picturesEnabled ||
        previous.externalStorageDir !== this.settings.externalStorageDir) {
      await this.rebuildRuntime();
    }
    this.events.emit('settings:changed', { settings: this.settings });
  }

  /** Composition root entry point for attaching service implementations. Manual ports win over runtime ports. */
  setServicePorts(ports: Partial<GrindServicePorts>): void {
    this.manualPorts = { ...this.manualPorts, ...ports };
    this.servicePorts = { ...this.servicePorts, ...ports };
  }

  setDomainControllers(domains: PartialGrindDomainMap): void {
    this.controller.registerDomains(domains);
  }

  registerServiceCleanup(cleanup: () => void | Promise<void>): void {
    this.register(() => {
      void Promise.resolve(cleanup()).catch((error: unknown) => {
        this.logger.error('Service cleanup failed', {
          error: error instanceof Error ? error.message : String(error),
        });
      });
    });
  }

  async startCourseFromCurrentNote(): Promise<ShellRoute> {
    const file = this.app.workspace.getActiveFile();
    if (!file) throw new GrindError('not_found', '当前没有打开的活动笔记');
    const result = await this.controller.createCourse({
      goal: file.basename || file.name,
      kind: this.settings.defaultCourseKind,
      source: { type: 'vault-note', path: file.path },
      locale: this.settings.locale,
    });
    return { kind: 'course', courseId: result.courseId };
  }

  async startCourseFromSelection(text: string, sourcePath?: string): Promise<ShellRoute> {
    const clean = text.trim();
    if (!clean) throw new GrindError('validation', '选中内容为空，无法创建课程');
    const fallbackPath = sourcePath ?? this.app.workspace.getActiveFile()?.path;
    const result = await this.controller.createCourse({
      goal: clean.slice(0, 80),
      kind: this.settings.defaultCourseKind,
      source: fallbackPath ? { type: 'selection', path: fallbackPath, text: clean } : { type: 'text', text: clean },
      locale: this.settings.locale,
    });
    return { kind: 'course', courseId: result.courseId };
  }

  private async rebuildRuntime(): Promise<void> {
    if (!this.runtime) return;
    const previous = this.runtime;
    await previous.dispose().catch(() => undefined);
    const mainJsPath = this.resolveMainJsPath();
    const next = this.pluginOptions.runtimeFactory
      ? this.pluginOptions.runtimeFactory(this)
      : createGrindRuntime({
          app: this.app,
          getSettings: () => this.settings,
          updateSettings: (patch) => this.updateSettings(patch),
          pluginVersion: this.manifest.version,
          events: this.events,
          logger: this.logger.child('runtime'),
          permissionConfirm: this.pluginOptions.permissionConfirm ?? createModalPermissionConfirm(this.app),
          ...(mainJsPath !== undefined ? { mainJsPath } : {}),
        });
    await next.ready;
    this.runtime = next;
    this.applyRuntimeServices(next);
    // Existing route components retain the shelf and voice suite from their mount.
    const routes = this.delegatingShellRoutes();
    for (const { view } of this.app.workspace.getLeavesOfType(GRIND_VIEW_TYPE)) {
      if (view instanceof GrindView) {
        const kind = view.navigator.current.kind;
        view.setRouteRenderer(kind, routes[kind]);
      }
    }
  }

  private resolveMainJsPath(): string | undefined {
    if (this.pluginOptions.mainJsPath) return this.pluginOptions.mainJsPath;
    const dir = this.manifest.dir;
    const adapter = this.app.vault.adapter as unknown as { getFullPath?: (relativePath: string) => string };
    if (dir && typeof adapter.getFullPath === 'function') return adapter.getFullPath(`${dir}/main.js`);
    if (GrindPlugin.bundleFilePath) return GrindPlugin.bundleFilePath;
    return undefined;
  }

  private applyRuntimeServices(runtime: GrindRuntime): void {
    this.servicePorts = { ...runtime.servicePorts, ...this.manualPorts };
    this.setDomainControllers(runtime.domainControllers);
  }

  private delegatingShellData(): ShellDataSource {
    return {
      listCourses: (signal) =>
        this.runtime?.shellData.listCourses?.(signal) ?? Promise.resolve([]),
      countDueRecall: (signal) =>
        this.runtime?.shellData.countDueRecall?.(signal) ?? Promise.resolve(0),
      getAgentStatus: () => this.runtime?.shellData.getAgentStatus?.(),
      getCurrentNoteSource: () => this.runtime?.shellData.getCurrentNoteSource?.() ?? null,
      loadCourse: (courseId, signal) =>
        this.runtime?.shellData.loadCourse?.(courseId, signal) ?? Promise.resolve(null),
      loadLesson: (courseId, lessonId, signal) =>
        this.runtime?.shellData.loadLesson?.(courseId, lessonId, signal) ?? Promise.resolve(null),
      loadReviewCards: (signal) =>
        this.runtime?.shellData.loadReviewCards?.(signal) ?? Promise.resolve([]),
    };
  }

  private delegatingShellRoutes(): Record<'home' | 'course' | 'whiteboard' | 'review', RouteRenderer> {
    const wrap = (kind: 'home' | 'course' | 'whiteboard' | 'review'): RouteRenderer => {
      return (ctx) => {
        const renderer = this.runtime?.shellRoutes[kind];
        if (renderer) return renderer(ctx);
        return {};
      };
    };
    return {
      home: wrap('home'),
      course: wrap('course'),
      whiteboard: wrap('whiteboard'),
      review: wrap('review'),
    };
  }

  async openRouteInShell(route: ShellRoute): Promise<void> {
    await openGrindRoute(this.app, route);
  }
}

function cloneDefaults(): GrindSettings {
  return { ...DEFAULT_GRIND_SETTINGS, customArgs: [...DEFAULT_GRIND_SETTINGS.customArgs] };
}
