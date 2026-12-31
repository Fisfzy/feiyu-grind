import { createMockApp } from '@test/obsidian/app';
import { App as MockApp, Component as MockComponent, FileSystemAdapter, TFile } from '@test/obsidian/mock';
import { describe, expect, it, vi } from 'vitest';

describe('Obsidian test mock', () => {
  it('supports in-memory Vault CRUD, process() atomic writes and modify events', async () => {
    const app = new MockApp();
    const file = await app.vault.create('DSH-Grind/courses/c1/course.json', '{"v":1}');
    expect(app.vault.getFileByPath('DSH-Grind/courses/c1/course.json')).toBe(file);
    expect(app.vault.getFileByPath('nope.md')).toBeNull();

    const onModify = vi.fn();
    const ref = app.vault.on('modify', onModify);
    await app.vault.process(file, (text) => text.replace('1', '2'));
    expect(await app.vault.read(file)).toBe('{"v":2}');
    expect(onModify).toHaveBeenCalledTimes(1);
    app.vault.offref(ref);

    await app.vault.simulateExternalWrite('DSH-Grind/courses/c1/course.json', '{"v":3}');
    expect(onModify).toHaveBeenCalledTimes(1);
    expect(await app.vault.read(file)).toBe('{"v":3}');
    expect(app.vault.adapter).toBeInstanceOf(FileSystemAdapter);
    expect(app.vault.adapter.getBasePath()).toBe('/mock-vault');
    expect(file).toBeInstanceOf(TFile);
    void app;
  });

  it('cleans component children, DOM listeners, event refs and intervals on unload', async () => {
    vi.useFakeTimers();
    try {
      const app = new MockApp();
      const parent = new MockComponent();
      const child = new MockComponent();
      parent.addChild(child);
      const events = app.metadataCache;
      const listener = vi.fn();
      parent.registerEvent(events.on('changed', listener));
      const domSpy = vi.fn();
      parent.registerDomEvent(document.body, 'click', domSpy);
      parent.registerInterval(window.setInterval(() => undefined, 50));
      parent.load();

      expect(child.loaded).toBe(true);
      expect(parent.debugState()).toMatchObject({ loaded: true, children: 1, intervals: 1, domListeners: 1, eventRefs: 1 });
      expect(events.listenerCount('changed')).toBe(1);

      document.body.dispatchEvent(new Event('click'));
      expect(domSpy).toHaveBeenCalledTimes(1);
      parent.unload();

      expect(child.loaded).toBe(false);
      expect(parent.debugState()).toMatchObject({ loaded: false, children: 0, cleanups: 0, intervals: 0, domListeners: 0, eventRefs: 0 });
      expect(events.listenerCount('changed')).toBe(0);
      document.body.dispatchEvent(new Event('click'));
      expect(domSpy).toHaveBeenCalledTimes(1);
      expect(vi.getTimerCount()).toBe(0);
    } finally {
      vi.useRealTimers();
    }
  });

  it('supports SecretStorage semantics and App factory', () => {
    const app = createMockApp() as unknown as MockApp;
    app.secretStorage.setSecret('dsh-api-key', 'secret-value');
    expect(app.secretStorage.getSecret('dsh-api-key')).toBe('secret-value');
    expect(app.secretStorage.listSecrets()).toEqual(['dsh-api-key']);
    expect(app.secretStorage.getSecret('missing')).toBeNull();
    expect(() => app.secretStorage.setSecret('Bad_ID', 'x')).toThrow();
  });
});
