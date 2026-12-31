import type { App, Plugin, WorkspaceLeaf } from 'obsidian';

import { createI18n } from '../shared/i18n';
import type { GrindView } from './GrindView';
import { createGrindViewFactory } from './GrindView';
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
  const app = options.app ?? plugin.app;
  const viewType = options.viewType ?? GRIND_VIEW_TYPE;
  const i18n = options.i18n ?? createI18n(options.locale ?? 'zh');
  const viewOptions: GrindViewOptions = { ...options, app, i18n };

  plugin.registerView(viewType, createGrindViewFactory(viewOptions));
  plugin.addRibbonIcon(options.icon ?? GRIND_VIEW_ICON, i18n.t('ribbon.open'), () => {
    void openGrindRoute(app, { kind: 'home' }, { viewType });
  });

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
