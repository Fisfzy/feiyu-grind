import type { App, Plugin, WorkspaceLeaf } from 'obsidian';

import { createI18n } from '../shared/i18n';
import type { GrindView } from './GrindView';
import { createGrindViewFactory } from './GrindView';
import { createFeiyuIconSvg, registerFeiyuIcon } from './icon';
import type { ShellRoute } from './routes';
import { GRIND_VIEW_ICON, GRIND_VIEW_TYPE } from './routes';
import type { GrindViewOptions } from './types';

export interface OpenGrindViewOptions {
  readonly viewType?: string;
  readonly reveal?: boolean;
}

export async function openGrindRoute(
  app: App,
  route?: ShellRoute,
  options: OpenGrindViewOptions = {},
): Promise<WorkspaceLeaf> {
  const viewType = options.viewType ?? GRIND_VIEW_TYPE;
  const existing = app.workspace.getLeavesOfType(viewType);
  const leaf = existing[0] ?? app.workspace.getLeaf('tab');
  await leaf.setViewState({
    type: viewType,
    active: true,
    ...(route ? { state: routeToViewState(route) } : {}),
  });
  if (options.reveal !== false) {
    const workspace = app.workspace as unknown as { revealLeaf?: (target: WorkspaceLeaf) => unknown };
    if (typeof workspace.revealLeaf === 'function') await workspace.revealLeaf(leaf);
  }
  return leaf;
}

export function routeToViewState(route: ShellRoute): Record<string, unknown> {
  return { route };
}

export interface GrindShellRegistrationOptions extends Omit<GrindViewOptions, 'app'> {
  readonly app?: App;
}

export interface GrindShellRegistration {
  readonly viewType: string;
  openHome(): Promise<WorkspaceLeaf>;
  openReview(): Promise<WorkspaceLeaf>;
  openRoute(route: ShellRoute): Promise<WorkspaceLeaf>;
}

export function registerGrindShell(plugin: Plugin, options: GrindShellRegistrationOptions): GrindShellRegistration {
  registerFeiyuIcon();
  const app = options.app ?? plugin.app;
  const viewType = options.viewType ?? GRIND_VIEW_TYPE;
  const i18n = options.i18n ?? createI18n(options.locale ?? 'zh');
  const viewOptions: GrindViewOptions = { ...options, app, i18n };
  const openHome = (): Promise<WorkspaceLeaf> => openGrindRoute(app, { kind: 'home' }, { viewType });

  plugin.registerView(viewType, createGrindViewFactory(viewOptions));
  plugin.addRibbonIcon(options.icon ?? GRIND_VIEW_ICON, i18n.t('ribbon.open'), () => {
    void openHome();
  });
  registerFrontendEntries(plugin, app, i18n.t('ribbon.open'), openHome);

  plugin.addCommand({
    id: 'open-home',
    name: i18n.t('command.openHome'),
    callback: () => {
      void openGrindRoute(app, { kind: 'home' }, { viewType });
    },
  });
  plugin.addCommand({
    id: 'continue-study',
    name: i18n.t('command.continueStudy'),
    callback: () => {
      const leaf = findGrindLeaf(app, viewType);
      const view = leaf?.view as unknown as GrindView | undefined;
      if (leaf && view && typeof view.continueLastStudy === 'function') {
        view.continueLastStudy();
        const workspace = app.workspace as unknown as { revealLeaf?: (target: WorkspaceLeaf) => unknown };
        if (typeof workspace.revealLeaf === 'function') workspace.revealLeaf(leaf);
        return;
      }
      void openGrindRoute(app, undefined, { viewType });
    },
  });
  plugin.addCommand({
    id: 'open-review',
    name: i18n.t('command.openReview'),
    callback: () => {
      void openGrindRoute(app, { kind: 'review' }, { viewType });
    },
  });

  return {
    viewType,
    openHome: () => openGrindRoute(app, { kind: 'home' }, { viewType }),
    openReview: () => openGrindRoute(app, { kind: 'review' }, { viewType }),
    openRoute: (route) => openGrindRoute(app, route, { viewType }),
  };
}

function findGrindLeaf(app: App, viewType: string): WorkspaceLeaf | undefined {
  return app.workspace.getLeavesOfType(viewType)[0];
}

const ENTRY_ATTR = 'data-feiyu-grind-entry';

function registerFrontendEntries(
  plugin: Plugin,
  app: App,
  tooltip: string,
  openHome: () => Promise<WorkspaceLeaf>,
): void {
  const injected = new Set<HTMLElement>();

  let hostDoc: Document | undefined;

  // 1. Always-visible status bar button (works even when Ribbon & left sidebar are hidden)
  if (typeof plugin.addStatusBarItem === 'function') {
    const statusEl = plugin.addStatusBarItem();
    const doc = statusEl.ownerDocument;
    hostDoc = doc;
    statusEl.classList.add('mod-clickable', 'dsh-grind-status-entry');
    statusEl.setAttribute('aria-label', tooltip);
    statusEl.setAttribute('title', tooltip);
    statusEl.setAttribute('role', 'button');
    statusEl.setAttribute('tabindex', '0');
    statusEl.appendChild(createFeiyuIconSvg(doc, 15));
    const label = doc.createElement('span');
    label.className = 'dsh-grind-status-label';
    label.textContent = 'Feiyu Grind';
    statusEl.appendChild(label);
    plugin.registerDomEvent(statusEl, 'click', () => {
      void openHome();
    });
    plugin.registerDomEvent(statusEl, 'keydown', (event: KeyboardEvent) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        void openHome();
      }
    });
  }

  // 2. Inject custom icon buttons into File Explorer top bar & New Tab action list
  const attachToDocument = (doc: Document): void => {
    // 2a. File Explorer top action bar
    for (const bar of doc.querySelectorAll<HTMLElement>(
      '.workspace-leaf-content[data-type="file-explorer"] .nav-buttons-container',
    )) {
      if (bar.querySelector(`[${ENTRY_ATTR}="nav"]`)) continue;
      const btn = doc.createElement('div');
      btn.className = 'clickable-icon nav-action-button dsh-grind-nav-entry';
      btn.setAttribute(ENTRY_ATTR, 'nav');
      btn.setAttribute('aria-label', tooltip);
      btn.setAttribute('title', tooltip);
      btn.setAttribute('role', 'button');
      btn.setAttribute('tabindex', '0');
      btn.appendChild(createFeiyuIconSvg(doc, 18));
      plugin.registerDomEvent(btn, 'click', () => {
        void openHome();
      });
      plugin.registerDomEvent(btn, 'keydown', (event: KeyboardEvent) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          void openHome();
        }
      });
      bar.appendChild(btn);
      injected.add(btn);
    }

    // 2b. New Tab ("empty" view) center action list
    for (const list of doc.querySelectorAll<HTMLElement>(
      '.workspace-leaf-content[data-type="empty"] .empty-state-action-list',
    )) {
      if (list.querySelector(`[${ENTRY_ATTR}="empty"]`)) continue;
      const action = doc.createElement('div');
      action.className = 'empty-state-action dsh-grind-empty-entry';
      action.setAttribute(ENTRY_ATTR, 'empty');
      action.setAttribute('aria-label', tooltip);
      action.setAttribute('title', tooltip);
      action.setAttribute('role', 'button');
      action.setAttribute('tabindex', '0');
      action.appendChild(createFeiyuIconSvg(doc, 18));
      const text = doc.createElement('span');
      text.textContent = 'Feiyu Grind';
      action.appendChild(text);
      plugin.registerDomEvent(action, 'click', () => {
        void openHome();
      });
      plugin.registerDomEvent(action, 'keydown', (event: KeyboardEvent) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          void openHome();
        }
      });
      list.prepend(action);
      injected.add(action);
    }
  };

  const syncEntries = (): void => {
    for (const node of [...injected]) {
      if (!node.isConnected) injected.delete(node);
    }
    const targetDoc =
      hostDoc ??
      (app.workspace as unknown as { containerEl?: HTMLElement }).containerEl?.ownerDocument ??
      (typeof activeDocument !== 'undefined' ? activeDocument : undefined);
    if (targetDoc) attachToDocument(targetDoc);
  };

  syncEntries();
  if (typeof app.workspace.onLayoutReady === 'function') {
    app.workspace.onLayoutReady(syncEntries);
  }
  plugin.registerEvent(app.workspace.on('layout-change', syncEntries));
  plugin.registerEvent(app.workspace.on('active-leaf-change', syncEntries));
  plugin.register(() => {
    for (const node of injected) node.remove();
    injected.clear();
  });
}
