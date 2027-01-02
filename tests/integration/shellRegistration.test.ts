import { createMockApp, createPluginManifest, loadPlugin, unloadPlugin } from '@test/obsidian/app';
import { Plugin as MockPlugin, registeredIcons, WorkspaceLeaf as MockWorkspaceLeaf } from '@test/obsidian/mock';
import type { Plugin as ObsidianPlugin, WorkspaceLeaf } from 'obsidian';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { DefaultGrindController } from '@/app/GrindController';
import { GrindEventBus } from '@/app/GrindEvents';
import { GrindPlugin } from '@/app/GrindPlugin';
import { asCourseId } from '@/contracts/ids';
import { createLogger, MemoryLogSink } from '@/contracts/logger';
import { GrindView } from '@/views/shell/GrindView';
import { registerGrindShell } from '@/views/shell/registerShell';
import { GRIND_VIEW_ICON, GRIND_VIEW_TYPE } from '@/views/shell/routes';

afterEach(() => {
  vi.restoreAllMocks();
});

function mockSide(plugin: GrindPlugin): MockPlugin {
  return plugin as unknown as MockPlugin;
}

describe('registerGrindShell composition-root integration', () => {
  it('registers view factory, one ribbon icon and three commands without default hotkeys', async () => {
    const app = createMockApp();
    const plugin = new GrindPlugin(app, createPluginManifest());
    await loadPlugin(plugin);
    const handle = plugin.shell!;

    const mp = mockSide(plugin);
    expect(handle.viewType).toBe(GRIND_VIEW_TYPE);
    expect(mp.registeredViews.get(GRIND_VIEW_TYPE)).toBeTypeOf('function');
    expect(mp.ribbonIcons).toHaveLength(1);
    expect(mp.commands).toHaveLength(8);
    expect(mp.commands.map((command) => command.id)).toContain('learn-from-selection');
    expect(mp.commands.map((command) => command.id)).toContain('learn-from-current-note');
    expect(mp.commands.map((command) => command.id)).toContain('open-share-modal');
    expect(mp.commands.map((command) => command.id)).toContain('migrate-dsh-history');
    for (const command of mp.commands) {
      expect(Object.keys(command).every((key) => ['id', 'name', 'callback', 'editorCallback'].includes(key))).toBe(true);
      expect('hotkeys' in command).toBe(false);
    }

    const setViewState = vi.spyOn(MockWorkspaceLeaf.prototype, 'setViewState');
    vi.spyOn(app.workspace, 'getLeavesOfType').mockReturnValue([]);
    handle.openHome();
    await vi.waitFor(() => expect(setViewState).toHaveBeenCalledWith(expect.objectContaining({ type: GRIND_VIEW_TYPE, active: true })));

    mp.ribbonIcons[0]?.dispatchEvent(new MouseEvent('click'));
    await vi.waitFor(() => expect(setViewState).toHaveBeenCalledTimes(2));

    const factory = mp.registeredViews.get(GRIND_VIEW_TYPE) as (leaf: WorkspaceLeaf) => GrindView;
    const view = factory(new MockWorkspaceLeaf() as unknown as WorkspaceLeaf);
    expect(view).toBeInstanceOf(GrindView);
    expect(view.getViewType()).toBe(GRIND_VIEW_TYPE);
    const baselineListeners = plugin.events.listenerCount();
    view.load();
    await view.whenIdle();
    expect(plugin.events.listenerCount()).toBeGreaterThan(baselineListeners);
    view.unload();
    expect(plugin.events.listenerCount()).toBe(baselineListeners);

    unloadPlugin(plugin);
    expect(mp.commands).toHaveLength(0);
    expect(mp.ribbonIcons).toHaveLength(0);
    expect(mp.registeredViews.size).toBe(0);
  });

  it('reuses an existing leaf of the view type and supports continue-study on a mounted view', async () => {
    const app = createMockApp();
    const plugin = new GrindPlugin(app, createPluginManifest());
    await loadPlugin(plugin);
    const handle = plugin.shell!;

    const existingLeaf = new MockWorkspaceLeaf();
    const view = new GrindView(existingLeaf as unknown as WorkspaceLeaf, {
      app,
      controller: plugin.controller,
      events: plugin.events,
    });
    view.load();
    await view.whenIdle();
    const courseId = asCourseId('course_continue');
    view.navigate({ kind: 'whiteboard', courseId, lessonId: 'l3' });
    await view.whenIdle();

    existingLeaf.view = view as never;
    vi.spyOn(app.workspace, 'getLeavesOfType').mockReturnValue([existingLeaf as unknown as WorkspaceLeaf]);
    const getLeafSpy = vi.spyOn(app.workspace, 'getLeaf');
    const setViewState = vi.spyOn(existingLeaf, 'setViewState');
    const revealLeaf = vi.fn();
    (app.workspace as unknown as Record<string, unknown>).revealLeaf = revealLeaf;

    await handle.openHome();
    expect(getLeafSpy).not.toHaveBeenCalled();
    expect(setViewState).toHaveBeenCalledTimes(1);

    view.navigate({ kind: 'home' });
    await view.whenIdle();
    const mp = mockSide(plugin);
    const continueCmd = mp.commands.find((c) => c.id === 'continue-study');
    continueCmd?.callback?.();
    await vi.waitFor(() =>
      expect(view.navigator.current).toEqual({ kind: 'whiteboard', courseId, lessonId: 'l3' }),
    );
    expect(revealLeaf).toHaveBeenCalledWith(existingLeaf);

    delete (app.workspace as unknown as Record<string, unknown>).revealLeaf;
    view.unload();
    unloadPlugin(plugin);
    expect(mp.commands).toHaveLength(0);
  });

  it('keeps enable/disable cycles clean across five plugin lifecycles', async () => {
    class ShellOnlyPlugin extends MockPlugin {
      events = new GrindEventBus();
      controller = new DefaultGrindController({
        events: this.events,
        logger: createLogger(new MemoryLogSink().push, 'cycle'),
        getPorts: () => ({}),
      });

      override onload(): void {
        registerGrindShell(this as unknown as ObsidianPlugin, {
          controller: this.controller,
          events: this.events,
        });
      }
    }

    const factoryRefs: Array<(leaf: WorkspaceLeaf) => GrindView> = [];
    for (let cycle = 0; cycle < 5; cycle += 1) {
      const app = createMockApp();
      const plugin = new ShellOnlyPlugin(app, createPluginManifest());
      plugin.load();
      await (plugin as unknown as { whenLoaded(): Promise<void> }).whenLoaded();
      expect(plugin.commands).toHaveLength(3);
      expect(plugin.ribbonIcons).toHaveLength(1);
      expect(plugin.registeredViews.size).toBe(1);
      const factory = plugin.registeredViews.get(GRIND_VIEW_TYPE) as (leaf: WorkspaceLeaf) => GrindView;
      factoryRefs.push(factory);
      const view = factory(new MockWorkspaceLeaf() as unknown as WorkspaceLeaf);
      view.load();
      await view.whenIdle();
      expect(plugin.events.listenerCount()).toBeGreaterThan(0);
      view.unload();
      expect(plugin.events.listenerCount()).toBe(0);
      plugin.unload();
      expect(plugin.commands).toHaveLength(0);
      expect(plugin.ribbonIcons).toHaveLength(0);
      expect(plugin.registeredViews.size).toBe(0);
    }
    expect(factoryRefs).toHaveLength(5);
  });

  it('mounts custom route renderers from downstream owners and disposes them on navigation and close', async () => {
    const app = createMockApp();
    const plugin = new GrindPlugin(app, createPluginManifest());
    await loadPlugin(plugin);
    const disposeSpy = vi.fn();
    const mountSpy = vi.fn();

    const view = new GrindView(new MockWorkspaceLeaf() as unknown as WorkspaceLeaf, {
      app,
      controller: plugin.controller,
      events: plugin.events,
      routes: {
        whiteboard: (ctx) => {
          mountSpy(ctx.route.kind);
          const marker = ctx.containerEl.ownerDocument.createElement('div');
          marker.className = 'dsh-grind-custom-board';
          marker.textContent = 'external board';
          ctx.containerEl.appendChild(marker);
          const sub = ctx.events.subscribe('run:started', () => undefined);
          ctx.component.register(sub);
          return {
            dispose: disposeSpy,
            refresh: () => undefined,
          };
        },
      },
    });
    view.load();
    await view.whenIdle();
    view.navigate({ kind: 'whiteboard', courseId: asCourseId('course_x'), lessonId: 'l1' });
    await view.whenIdle();
    expect(mountSpy).toHaveBeenCalledWith('whiteboard');
    expect(view.containerEl.querySelector('.dsh-grind-custom-board')).not.toBeNull();
    expect(view.containerEl.querySelector('.dsh-grind-home')).toBeNull();

    view.navigate({ kind: 'home' });
    await view.whenIdle();
    expect(disposeSpy).toHaveBeenCalledTimes(1);
    expect(view.containerEl.querySelector('.dsh-grind-custom-board')).toBeNull();

    view.navigate({ kind: 'whiteboard', courseId: asCourseId('course_x'), lessonId: 'l1' });
    await view.whenIdle();
    await view.onClose();
    expect(disposeSpy).toHaveBeenCalledTimes(2);
    const baselineListeners = plugin.events.listenerCount();
    view.unload();
    expect(plugin.events.listenerCount()).toBeLessThanOrEqual(baselineListeners);
    unloadPlugin(plugin);
    expect(plugin.events.listenerCount()).toBe(0);
  });

  it('registers custom Feiyu SVG icon and mounts/cleans up status bar, file explorer, and new-tab entries', async () => {
    const fileExplorer = document.createElement('div');
    fileExplorer.className = 'workspace-leaf-content';
    fileExplorer.setAttribute('data-type', 'file-explorer');
    const navBar = document.createElement('div');
    navBar.className = 'nav-buttons-container';
    fileExplorer.appendChild(navBar);

    const emptyView = document.createElement('div');
    emptyView.className = 'workspace-leaf-content';
    emptyView.setAttribute('data-type', 'empty');
    const actionList = document.createElement('div');
    actionList.className = 'empty-state-action-list';
    emptyView.appendChild(actionList);

    document.body.append(fileExplorer, emptyView);
    try {
      const app = createMockApp();
      const plugin = new GrindPlugin(app, createPluginManifest());
      await loadPlugin(plugin);
      const mp = mockSide(plugin);

      expect(registeredIcons.has(GRIND_VIEW_ICON)).toBe(true);
      expect(mp.statusBarItems).toHaveLength(1);
      expect(mp.statusBarItems[0]?.querySelector('svg.dsh-grind-brand-icon')).not.toBeNull();
      expect(navBar.querySelectorAll('[data-feiyu-grind-entry="nav"]')).toHaveLength(1);
      expect(actionList.querySelectorAll('[data-feiyu-grind-entry="empty"]')).toHaveLength(1);

      // Re-emitting layout-change must not duplicate injected buttons.
      app.workspace.trigger('layout-change');
      expect(navBar.querySelectorAll('[data-feiyu-grind-entry="nav"]')).toHaveLength(1);
      expect(actionList.querySelectorAll('[data-feiyu-grind-entry="empty"]')).toHaveLength(1);

      const setViewState = vi.spyOn(MockWorkspaceLeaf.prototype, 'setViewState');
      vi.spyOn(app.workspace, 'getLeavesOfType').mockReturnValue([]);

      mp.statusBarItems[0]?.dispatchEvent(new MouseEvent('click'));
      navBar.querySelector<HTMLElement>('[data-feiyu-grind-entry="nav"]')?.click();
      actionList.querySelector<HTMLElement>('[data-feiyu-grind-entry="empty"]')?.click();
      await vi.waitFor(() => expect(setViewState).toHaveBeenCalledTimes(3));

      unloadPlugin(plugin);
      expect(mp.statusBarItems).toHaveLength(0);
      expect(navBar.querySelectorAll('[data-feiyu-grind-entry="nav"]')).toHaveLength(0);
      expect(actionList.querySelectorAll('[data-feiyu-grind-entry="empty"]')).toHaveLength(0);
    } finally {
      fileExplorer.remove();
      emptyView.remove();
    }
  });
});
