import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { createMockApp, createPluginManifest, loadPlugin, unloadPlugin } from '@test/obsidian/app';
import { Plugin as MockPlugin } from '@test/obsidian/mock';
import { describe, expect, it, vi } from 'vitest';

import { GrindPlugin } from '@/app/GrindPlugin';
import { asCourseId } from '@/contracts/ids';
import { GRIND_VIEW_TYPE } from '@/views/shell/routes';

function settingTabsOf(plugin: GrindPlugin) {
  return (plugin as unknown as MockPlugin).settingTabs;
}

describe('GrindPlugin load / settings / unload lifecycle', () => {
  it('loads with defaults, persists UI control edits and reloads them in a new instance', async () => {
    const app = createMockApp();
    const plugin = new GrindPlugin(app, createPluginManifest());
    await loadPlugin(plugin);

    const tabs = settingTabsOf(plugin);
    expect(tabs).toHaveLength(1);
    const mock = plugin as unknown as MockPlugin;
    expect(mock.registeredViews.has(GRIND_VIEW_TYPE)).toBe(true);
    expect(mock.ribbonIcons).toHaveLength(1);
    expect(mock.commands.map((command) => command.id)).toEqual([
      'open-home',
      'continue-study',
      'open-review',
      'quick-start-topic',
      'learn-from-current-note',
      'open-share-modal',
      'migrate-dsh-history',
      'learn-from-selection',
    ]);
    const tab = tabs[0]!;
    expect(tab.getSettingDefinitions().length).toBeGreaterThanOrEqual(8);

    const backendSelect = tab.containerEl.querySelector('select[data-setting-control="backend"]');
    expect(backendSelect).toBeInstanceOf(HTMLSelectElement);
    const select = backendSelect as HTMLSelectElement;
    select.value = 'custom';
    select.dispatchEvent(new Event('change'));
    await vi.waitFor(() => expect(plugin.settings.backend).toBe('custom'));

    await plugin.updateSettings({ customCommand: '/opt/custom-acp' });
    expect(tab.getControlValue('customCommand')).toBe('/opt/custom-acp');
    await tab.setControlValue('customArgs', '--stdio\n--verbose\n');
    expect(plugin.settings.customArgs).toEqual(['--stdio', '--verbose']);

    const customRow = tab.containerEl.querySelector('[data-setting-key="customCommand"]') as HTMLElement;
    expect(customRow.hidden).toBe(false);

    await plugin.updateSettings({ backend: 'dsh' });
    tab.update();
    expect((tab.containerEl.querySelector('[data-setting-key="customCommand"]') as HTMLElement).hidden).toBe(true);

    const vaultDef = tab.getSettingDefinitions().find((d) => 'control' in d && d.control && d.control.key === 'vaultRoot');
    if (!vaultDef || !('control' in vaultDef) || !vaultDef.control || vaultDef.control.type !== 'text') {
      throw new Error('Expected vaultRoot text control definition');
    }
    expect(await vaultDef.control.validate?.('/')).toBeTruthy();
    expect(await vaultDef.control.validate?.('CustomDir')).toBeUndefined();

    await expect(plugin.updateSettings({ vaultRoot: '/' })).rejects.toMatchObject({ code: 'validation' });
    expect(plugin.settings.vaultRoot).toBe('DSH-Grind');

    unloadPlugin(plugin);

    const reopened = new GrindPlugin(app, createPluginManifest());
    await loadPlugin(reopened);
    expect(reopened.settings.customArgs).toEqual(['--stdio', '--verbose']);
    expect(reopened.settings.customCommand).toBe('/opt/custom-acp');
    expect(reopened.settings.backend).toBe('dsh');
    unloadPlugin(reopened);
  });

  it('normalizes corrupted persisted settings on load and reloads external settings changes', async () => {
    const app = createMockApp();
    const seed = new GrindPlugin(app, createPluginManifest());
    await seed.saveData({ backend: 12345, cliPath: '/bin/dsh', vaultRoot: '' });

    const plugin = new GrindPlugin(app, createPluginManifest());
    await loadPlugin(plugin);
    expect(plugin.settings.backend).toBe('dsh');
    expect(plugin.settings.cliPath).toBe('/bin/dsh');
    expect(plugin.settings.vaultRoot).toBe('DSH-Grind');

    const listener = vi.fn();
    plugin.events.on('settings:changed', listener);
    await plugin.saveData({ ...plugin.settings, model: 'changed-on-disk' });
    await plugin.onExternalSettingsChange();
    expect(plugin.settings.model).toBe('changed-on-disk');
    expect(listener).toHaveBeenCalledTimes(1);
    unloadPlugin(plugin);
  });

  it('unloads cleanly: aborts active runs, cancels ports, runs service cleanups and leaves zero listeners or timers', async () => {
    const app = createMockApp();
    const plugin = new GrindPlugin(app, createPluginManifest());
    const serviceCleanup = vi.fn();
    let runSignal: AbortSignal | undefined;

    plugin.setServicePorts({
      ask: (_courseId, _text, call) => {
        runSignal = call.signal;
        return new Promise<{ revision: number }>((_resolve, reject) => {
          call.signal.addEventListener('abort', () => reject(new Error('aborted')), { once: true });
        });
      },
      cancelRun: vi.fn(async () => undefined),
    });
    plugin.registerServiceCleanup(serviceCleanup);

    await loadPlugin(plugin);
    plugin.events.on('settings:changed', () => undefined);
    plugin.registerDomEvent(document.body, 'keydown', () => undefined);
    plugin.registerInterval(window.setInterval(() => undefined, 1000));

    const runPromise = plugin.controller.ask(runCourseId(), 'long question').catch((e: unknown) => e);
    await vi.waitFor(() => expect(runSignal).toBeDefined());

    unloadPlugin(plugin);
    const error = await runPromise;

    expect(error).toMatchObject({ code: 'cancelled' });
    expect(runSignal?.aborted).toBe(true);
    expect(serviceCleanup).toHaveBeenCalledTimes(1);
    expect(plugin.controller.activeRunCount()).toBe(0);
    expect(plugin.events.listenerCount()).toBe(0);
    expect(settingTabsOf(plugin)).toHaveLength(0);
    const debug = (plugin as unknown as (typeof MockPlugin.prototype)).debugState();
    expect(debug).toMatchObject({ loaded: false, cleanups: 0, intervals: 0, domListeners: 0, eventRefs: 0, children: 0 });
    await expect(plugin.controller.ask(runCourseId(), 'after unload')).rejects.toMatchObject({ code: 'service_unavailable' });
  });

  it('shares the active lesson and rebuilds on picture or storage changes', async () => {
    const app = createMockApp();
    const plugin = new GrindPlugin(app, createPluginManifest());
    const externalStorageDir = await mkdtemp(join(tmpdir(), 'grind-wiring-'));
    await loadPlugin(plugin);
    try {
      const courseId = asCourseId('share-context');
      const route = { kind: 'whiteboard', courseId, lessonId: 'l3' };
      Object.assign(app.workspace, { getActiveViewOfType: () => ({ navigator: { current: route } }) });
      const first = plugin.runtime!;
      await first.module.store.start({ sessionId: courseId, kind: 'long', topic: 'Linear algebra', locale: 'en' });
      const share = vi.spyOn(first, 'openShareModal').mockReturnValue({} as ReturnType<typeof first.openShareModal>);
      const command = (plugin as unknown as MockPlugin).commands.find(({ id }) => id === 'open-share-modal');
      command?.callback?.();
      expect(share).toHaveBeenCalledWith({ courseId, lessonId: 'l3', courseTitle: 'Linear algebra' });
      await plugin.updateSettings({ picturesEnabled: !plugin.settings.picturesEnabled });
      expect(plugin.runtime).not.toBe(first);
      const second = plugin.runtime;
      await plugin.updateSettings({ externalStorageDir });
      expect(plugin.runtime).not.toBe(second);
      expect(plugin.events.listenerCount('course:deleted')).toBe(1);
    } finally {
      unloadPlugin(plugin);
      await rm(externalStorageDir, { recursive: true, force: true });
    }
  });

  it('supports repeated enable/disable cycles without leaking tabs, intervals or listeners', async () => {
    const app = createMockApp();
    for (let i = 0; i < 5; i += 1) {
      const plugin = new GrindPlugin(app, createPluginManifest());
      await loadPlugin(plugin);
      expect(settingTabsOf(plugin)).toHaveLength(1);
      expect(plugin.events.listenerCount('course:deleted')).toBe(1);
      expect(plugin.events.listenerCount()).toBe(5);
      plugin.registerInterval(window.setInterval(() => undefined, 500));
      await plugin.updateSettings({ model: `cycle-model-${i}` });
      unloadPlugin(plugin);

      const debug = (plugin as unknown as { debugState(): Record<string, number | boolean> }).debugState();
      expect(debug).toMatchObject({ loaded: false, intervals: 0, domListeners: 0, eventRefs: 0, cleanups: 0, children: 0 });
      expect(settingTabsOf(plugin)).toHaveLength(0);
      expect(plugin.controller.activeRunCount()).toBe(0);
    }
    const next = new GrindPlugin(app, createPluginManifest());
    await loadPlugin(next);
    expect(next.settings.model).toBe('cycle-model-4');
    unloadPlugin(next);
  });
});

function runCourseId() {
  return 'cycle-course-id' as unknown as import('@/contracts/ids').CourseId;
}

describe('GrindPlugin selection course entry', () => {
  it('passes selected text as inline selection source and rejects empty selection', async () => {
    const app = createMockApp();
    const plugin = new GrindPlugin(app, createPluginManifest());
    await loadPlugin(plugin);
    try {
      const calls: unknown[] = [];
      const createCourse = vi.fn(async (input: unknown) => {
        calls.push(input);
        return { revision: 1, courseId: '11111111-1111-4111-8111-111111111111' as never };
      });
      plugin.setServicePorts({ createCourse });
      const route = await plugin.startCourseFromSelection('欧姆定律：I = U / R', '笔记/物理.md');
      expect(route.kind).toBe('course');
      expect(createCourse).toHaveBeenCalledTimes(1);
      const input = calls[0] as { source?: { type: string; path?: string; text?: string } };
      expect(input.source).toEqual({ type: 'selection', path: '笔记/物理.md', text: '欧姆定律：I = U / R' });
      await expect(plugin.startCourseFromSelection('   ', '笔记/物理.md')).rejects.toThrow();
    } finally {
      await unloadPlugin(plugin);
    }
  });
});
