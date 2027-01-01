import type { ViewStateResult, WorkspaceLeaf } from 'obsidian';
import { Component as ObsidianComponent, ItemView } from 'obsidian';

import { toGrindError } from '../../contracts/errors';
import type { CourseId } from '../../contracts/ids';
import type { ShellControlFactory } from '../shared/controls';
import { createShellControls } from '../shared/controls';
import { clearChildren, createDiv, grindClass } from '../shared/dom';
import type { I18n } from '../shared/i18n';
import { createI18n } from '../shared/i18n';
import { createMarkdownRenderer } from '../shared/markdown';
import { createDefaultRouteRenderers, createHomeRouteRenderer } from './defaultRoutes';
import { RouteRegistry } from './registry';
import type { BreadcrumbItem } from './routes';
import type { ShellRoute, ShellRouteKind } from './routes';
import { buildBreadcrumbs, GRIND_VIEW_ICON, GRIND_VIEW_TYPE, routeKey, ShellNavigator } from './routes';
import type { GrindViewOptions, RouteRenderer, RouteRendererResult, ShellChromeUpdate, ShellRouteContext } from './types';

interface RouteHandleRecord {
  readonly scope: ObsidianComponent;
  readonly abort: AbortController;
  refresh: (() => void | Promise<void>) | null;
  dispose: (() => void | Promise<void>) | null;
}

function isComponentLike(value: unknown): value is ObsidianComponent {
  if (typeof value !== 'object' || value === null) return false;
  const record = value as Record<string, unknown>;
  return typeof record.load === 'function' && typeof record.unload === 'function' && typeof record.addChild === 'function';
}

export class GrindView extends ItemView {
  readonly navigator = new ShellNavigator();
  readonly i18n: I18n;
  readonly controls: ShellControlFactory;

  private readonly options: GrindViewOptions;
  private readonly registry: RouteRegistry;
  private readonly defaults: Record<ShellRouteKind, RouteRenderer>;
  private readonly courseTitles = new Map<string, string>();
  private titles: { courseTitle?: string; lessonTitle?: string } = {};

  private rootEl: HTMLElement | null = null;
  private topbarEl: HTMLElement | null = null;
  private breadcrumbEl: HTMLElement | null = null;
  private bodyEl: HTMLElement | null = null;
  private backButton: ReturnType<ShellControlFactory['button']> | null = null;
  private chromeScope: ObsidianComponent | null = null;
  private breadcrumbScope: ObsidianComponent | null = null;
  private headerActions: HTMLElement[] = [];

  private routeRecord: RouteHandleRecord | null = null;
  private renderedRouteKey: string | null = null;
  private routeEpoch = 0;
  private mounted = false;
  private pendingMount: Promise<void> = Promise.resolve();
  private viewCleanups: (() => void)[] = [];

  constructor(leaf: WorkspaceLeaf, options: GrindViewOptions) {
    super(leaf);
    this.options = options;
    this.app = options.app;
    this.i18n = options.i18n ?? createI18n(options.locale ?? ('zh'));
    this.controls = options.controls ?? createShellControls();
    this.registry = new RouteRegistry(options.routes);
    const baseDefaults = createDefaultRouteRenderers();
    this.defaults = {
      ...baseDefaults,
      home: createHomeRouteRenderer(options.courseKinds ? { courseKinds: options.courseKinds } : {}),
    };
    this.icon = options.icon ?? GRIND_VIEW_ICON;
    this.navigation = true;
  }

  override getViewType(): string {
    return this.options?.viewType ?? GRIND_VIEW_TYPE;
  }

  override getDisplayText(): string {
    return this.i18n ? this.i18n.t('view.title') : 'Feiyu Grind';
  }

  override getIcon(): string {
    return this.options?.icon ?? GRIND_VIEW_ICON;
  }

  override getState(): Record<string, unknown> {
    const base = typeof super.getState === 'function' ? super.getState() : {};
    return { ...base, ...this.navigator.toJSON() };
  }

  override async setState(state: unknown, result: ViewStateResult): Promise<void> {
    if (typeof super.setState === 'function') await super.setState(state, result);
    this.navigator.restore(state);
    this.renderChrome();
    await this.mountCurrentRoute(false);
  }

  override onload(): void {
    super.onload();
    this.ensureMounted();
    this.pendingMount = this.mountCurrentRoute(false);
  }

  override onunload(): void {
    this.teardownMounted();
    super.onunload();
  }

  override async onOpen(): Promise<void> {
    await super.onOpen();
    this.ensureMounted();
    this.pendingMount = this.mountCurrentRoute(false);
    await this.pendingMount;
  }

  override async onClose(): Promise<void> {
    this.teardownMounted();
    await super.onClose();
  }

  navigate(route: ShellRoute): void {
    this.navigator.navigate(route);
  }

  back(): boolean {
    return this.navigator.back() !== null;
  }

  continueLastStudy(): void {
    this.navigator.continueLast();
  }

  goHome(): void {
    this.navigate({ kind: 'home' });
  }

  openCourse(courseId: CourseId, lessonId?: string): void {
    this.navigate({ kind: 'course', courseId, ...(lessonId ? { lessonId } : {}) });
  }

  setRouteRenderer(kind: ShellRouteKind, renderer: RouteRenderer): () => void {
    const dispose = this.registry.set(kind, renderer);
    if (this.navigator.current.kind === kind && this.mounted) {
      this.pendingMount = this.mountCurrentRoute(true);
    }
    let active = true;
    return () => {
      if (!active) return;
      active = false;
      dispose();
      if (this.navigator.current.kind === kind && this.mounted) {
        this.pendingMount = this.mountCurrentRoute(true);
      }
    };
  }

  whenIdle(): Promise<void> {
    return this.pendingMount;
  }

  refresh(): Promise<void> {
    if (this.routeRecord?.refresh) {
      return Promise.resolve(this.routeRecord.refresh()).catch(() => undefined);
    }
    this.pendingMount = this.mountCurrentRoute(true);
    return this.pendingMount;
  }

  private ensureMounted(): void {
    if (this.mounted) return;
    this.mounted = true;

    const host = (this as unknown as { contentEl?: HTMLElement }).contentEl ?? this.containerEl;
    host.classList.add(grindClass('view-content'));
    clearChildren(host);
    const root = host.appendChild(createDiv({ className: `${grindClass('root')} ${grindClass('shell')}` }, host.ownerDocument));
    this.rootEl = root;

    const chromeScope = this.addChild(new ObsidianComponent());
    this.chromeScope = chromeScope;
    this.topbarEl = root.appendChild(createDiv({ className: grindClass('topbar') }, root.ownerDocument));
    this.breadcrumbEl = this.topbarEl.appendChild(
      createDiv({ className: grindClass('breadcrumbs'), attrs: { role: 'navigation' } }, root.ownerDocument),
    );
    this.bodyEl = root.appendChild(createDiv({ className: grindClass('route-body') }, root.ownerDocument));

    this.backButton = this.controls.button(this.topbarEl, chromeScope, {
      text: this.i18n.t('nav.back'),
      ariaLabel: this.i18n.t('nav.back'),
      className: grindClass('back-button'),
      onClick: () => {
        this.back();
      },
    });

    const homeAction = (this as unknown as { addAction?: (icon: string, title: string, cb: () => void) => HTMLElement }).addAction;
    if (typeof homeAction === 'function') {
      const homeBtn = homeAction.call(this, 'home', this.i18n.t('nav.home'), () => this.navigate({ kind: 'home' }));
      if (homeBtn) this.headerActions.push(homeBtn);
      const reviewBtn = homeAction.call(this, 'rotate-ccw', this.i18n.t('nav.review'), () => this.navigate({ kind: 'review' }));
      if (reviewBtn) this.headerActions.push(reviewBtn);
    }

    const unsubNav = this.navigator.subscribe(() => {
      this.renderChrome();
      this.pendingMount = this.mountCurrentRoute(false);
    });
    this.viewCleanups.push(unsubNav);

    const unsubLocale = this.i18n.subscribe(() => {
      if (!this.mounted) return;
      this.renderChrome();
      this.pendingMount = this.mountCurrentRoute(true);
    });
    this.viewCleanups.push(unsubLocale);

    const unsubSettings = this.options.events.subscribe('settings:changed', (payload) => {
      this.i18n.setLocale(payload.settings.locale);
    });
    this.viewCleanups.push(unsubSettings);

    this.renderChrome();
  }

  private teardownMounted(): void {
    if (!this.mounted) return;
    this.mounted = false;
    this.routeEpoch += 1;
    this.renderedRouteKey = null;

    for (const cleanup of this.viewCleanups.splice(0).reverse()) {
      try {
        cleanup();
      } catch {
        // Continue releasing remaining subscriptions.
      }
    }
    this.teardownActiveRoute();

    if (this.chromeScope) {
      this.removeChild(this.chromeScope);
      this.chromeScope = null;
      this.breadcrumbScope = null;
    }
    for (const el of this.headerActions.splice(0)) el.remove();
    this.rootEl?.remove();
    this.rootEl = null;
    this.topbarEl = null;
    this.breadcrumbEl = null;
    this.bodyEl = null;
    this.backButton = null;
    this.courseTitles.clear();
    this.titles = {};
  }

  private renderChrome(): void {
    if (!this.mounted || !this.breadcrumbEl || !this.topbarEl || !this.chromeScope) return;
    this.rootEl?.setAttribute('data-route-kind', this.navigator.current.kind);
    this.backButton?.setText(this.i18n.t('nav.back'));
    this.backButton?.setDisabled(!this.navigator.canGoBack);

    if (this.breadcrumbScope) {
      this.chromeScope.removeChild(this.breadcrumbScope);
      this.breadcrumbScope = null;
    }
    const crumbScope = this.chromeScope.addChild(new ObsidianComponent());
    this.breadcrumbScope = crumbScope;

    clearChildren(this.breadcrumbEl);
    const items: BreadcrumbItem[] = buildBreadcrumbs(this.navigator.current, this.i18n, this.titles);
    const listEl = createDiv({ className: grindClass('breadcrumb-list') }, this.breadcrumbEl.ownerDocument);
    this.breadcrumbEl.appendChild(listEl);
    items.forEach((item, index) => {
      if (index > 0) {
        listEl.appendChild(
          createDiv({ className: grindClass('breadcrumb-sep'), text: '›', attrs: { 'aria-hidden': 'true' } }, listEl.ownerDocument),
        );
      }
      const itemEl = listEl.appendChild(
        createDiv(
          {
            className: item.current ? `${grindClass('breadcrumb-item')} ${grindClass('breadcrumb-current')}` : grindClass('breadcrumb-item'),
          },
          listEl.ownerDocument,
        ),
      );
      if (item.current || !item.route) {
        itemEl.setAttribute('aria-current', 'page');
        itemEl.textContent = item.label;
        return;
      }
      const target = item.route;
      this.controls.button(itemEl, crumbScope, {
        text: item.label,
        className: grindClass('breadcrumb-link'),
        ariaLabel: item.label,
        onClick: () => {
          this.navigator.goTo(target);
        },
      });
    });
  }

  private async mountCurrentRoute(force: boolean): Promise<void> {
    if (!this.mounted || !this.bodyEl) return;
    const route = this.navigator.current;
    const key = routeKey(route);
    if (!force && this.renderedRouteKey === key && this.routeRecord) {
      this.renderChrome();
      return;
    }

    const myEpoch = ++this.routeEpoch;
    this.renderedRouteKey = key;
    this.teardownActiveRoute();

    this.titles = {};
    if (route.kind === 'course' || route.kind === 'whiteboard') {
      const cached = this.courseTitles.get(route.courseId);
      if (cached) this.titles = { courseTitle: cached };
    }

    const scope = this.addChild(new ObsidianComponent());
    const abort = new AbortController();
    const record: RouteHandleRecord = { scope, abort, refresh: null, dispose: null };
    this.routeRecord = record;

    clearChildren(this.bodyEl);
    const routeHost = this.bodyEl.appendChild(
      createDiv(
        { className: `${grindClass('route-container')} ${grindClass(`route-${route.kind}`)}` },
        this.bodyEl.ownerDocument,
      ),
    );
    this.renderChrome();

    const renderer = this.registry.get(route.kind) ?? this.defaults[route.kind];
    const ctx: ShellRouteContext = {
      app: this.app,
      containerEl: routeHost,
      component: scope,
      controller: this.options.controller,
      events: this.options.events,
      i18n: this.i18n,
      controls: this.controls,
      markdown: createMarkdownRenderer({
        app: this.app,
        component: scope,
        ...(this.options.markdownRenderer ? { renderMarkdown: this.options.markdownRenderer } : {}),
      }),
      data: this.options.data ?? {},
      signal: abort.signal,
      route,
      lastStudy: this.navigator.getLastStudy(),
      navigate: (next) => {
        this.navigate(next);
      },
      back: () => {
        this.back();
      },
      refresh: () => this.refresh(),
      updateChrome: (patch) => {
        this.applyChromeUpdate(route, patch);
      },
    };

    let result: RouteRendererResult;
    try {
      result = await renderer(ctx);
    } catch (error) {
      if (myEpoch !== this.routeEpoch || abort.signal.aborted || !this.mounted) return;
      this.renderMountFailure(routeHost, error);
      return;
    }

    if (myEpoch !== this.routeEpoch || abort.signal.aborted || !this.mounted || this.routeRecord !== record) {
      disposeLateResult(result);
      return;
    }

    if (isComponentLike(result)) {
      scope.addChild(result);
    } else if (result && typeof result === 'object') {
      record.refresh = result.refresh ?? null;
      record.dispose = result.dispose ?? null;
    }
  }

  private applyChromeUpdate(route: ShellRoute, patch: ShellChromeUpdate): void {
    if (!this.mounted || routeKey(this.navigator.current) !== routeKey(route)) return;
    if (patch.courseTitle !== undefined) {
      this.titles = { ...this.titles, courseTitle: patch.courseTitle };
      if (route.kind === 'course' || route.kind === 'whiteboard') this.courseTitles.set(route.courseId, patch.courseTitle);
    }
    if (patch.lessonTitle !== undefined) {
      this.titles = { ...this.titles, lessonTitle: patch.lessonTitle };
    }
    this.renderChrome();
  }

  private teardownActiveRoute(): void {
    const record = this.routeRecord;
    this.routeRecord = null;
    if (!record) return;
    record.abort.abort();
    if (record.refresh) record.refresh = null;
    const dispose = record.dispose;
    record.dispose = null;
    try {
      this.removeChild(record.scope);
    } catch {
      record.scope.unload();
    }
    if (dispose) {
      void Promise.resolve()
        .then(() => dispose())
        .catch(() => undefined);
    }
  }

  private renderMountFailure(host: HTMLElement, error: unknown): void {
    const normalized = toGrindError(error);
    const panel = host.appendChild(
      createDiv({ className: `${grindClass('state')} ${grindClass('state-error')}`, attrs: { role: 'alert' } }, host.ownerDocument),
    );
    panel.setAttribute('data-error-code', normalized.code);
    panel.appendChild(createDiv({ className: grindClass('state-title'), text: this.i18n.t('state.error') }, panel.ownerDocument));
    panel.appendChild(createDiv({ className: grindClass('state-message'), text: normalized.message }, panel.ownerDocument));
    const owner = this.routeRecord?.scope ?? this.chromeScope ?? this;
    this.controls.button(panel, owner, {
      text: this.i18n.t('state.retry'),
      cta: true,
      onClick: () => {
        this.pendingMount = this.mountCurrentRoute(true);
      },
    });
  }
}

function disposeLateResult(result: RouteRendererResult): void {
  if (isComponentLike(result)) {
    result.unload();
    return;
  }
  if (result && typeof result === 'object' && result.dispose) {
    void Promise.resolve()
      .then(() => (result.dispose ? result.dispose() : undefined))
      .catch(() => undefined);
  }
}

export function createGrindViewFactory(options: GrindViewOptions): (leaf: WorkspaceLeaf) => GrindView {
  return (leaf: WorkspaceLeaf) => new GrindView(leaf, options);
}
