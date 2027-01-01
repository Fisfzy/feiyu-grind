import { createMockApp } from '@test/obsidian/app';
import { WorkspaceLeaf as MockWorkspaceLeaf } from '@test/obsidian/mock';
import type { WorkspaceLeaf } from 'obsidian';
import { expect, it, vi } from 'vitest';

import { createDshHomeRouteRenderer, type CreateHomeRouteOptions } from '@/app/createHomeRoute';
import { GrindEventBus } from '@/app/GrindEvents';
import type { GrindController } from '@/contracts/controller';
import { DEFAULT_GRIND_SETTINGS } from '@/contracts/settings';
import { TextbookService } from '@/core/web/textbook-service';
import { GrindView } from '@/views/shell/GrindView';

const picker = vi.hoisted(() => ({ close: vi.fn() }));
vi.mock('@/app/HomeModals', () => ({
  HomeVoiceModal: class {
    open(): void {
      picker.close.mockImplementation(() => this.onClose());
    }
    onClose(): void {}
  },
}));

it('mounts Back on the left, refreshes the voice on close, and shares one web panel with the composer', async () => {
  const app = createMockApp();
  const prefs = { voice: 'openai:demo:one' };
  const listStudyTopics = vi.fn(async () => []);
  const home = createDshHomeRouteRenderer({
    app,
    getSettings: () => ({ ...DEFAULT_GRIND_SETTINGS, locale: 'en' }),
    module: { course: { listStudyTopics, recall: { view: async () => null } } },
    repos: { activity: { list: async () => [] } },
    voiceSuite: {
      prefs,
      store: { config: { openai: [{ id: 'demo', voices: [{ id: 'one', name: 'Willow' }] }] } },
    },
    webCourses: { offers: async () => ({ courses: [], direct: false }) },
    textbooks: new TextbookService(),
  } as unknown as CreateHomeRouteOptions);
  const view = new GrindView(new MockWorkspaceLeaf() as unknown as WorkspaceLeaf, {
    app, events: new GrindEventBus(), controller: {} as GrindController, locale: 'en', routes: { home },
  });
  view.load();
  try {
    await view.whenIdle();
    const root = view.containerEl;
    expect(root.querySelector('.dsh-grind-topbar > .dsh-grind-back-button + .dsh-grind-breadcrumbs')).toBeTruthy();
    await vi.waitFor(() => expect(root.querySelector('.dt2-today > .dt2-home-new .dt2-composer')).toBeTruthy());
    const voice = root.querySelector<HTMLButtonElement>('[data-dt2-action="voice"]')!;
    expect(voice.textContent).toBe('Voice: Willow');
    expect(voice.hasAttribute('data-active')).toBe(true);
    listStudyTopics.mockClear();
    for (const [choice, label] of [['deepseek:tide', 'Tide'], ['system:Alex', 'Alex'], ['system', 'System']] as const) {
      voice.click();
      prefs.voice = choice;
      picker.close();
      await Promise.resolve();
      expect(voice.textContent).toBe(`Voice: ${label}`);
    }
    expect(voice.hasAttribute('data-active')).toBe(false);
    expect(listStudyTopics).not.toHaveBeenCalled();

    const toggle = root.querySelector<HTMLButtonElement>('[data-dt2-action="web-open"]')!;
    toggle.click();
    expect(root.querySelectorAll('.dt2-web-panel')).toHaveLength(1);
    expect(root.querySelector('[data-action="web-open"]')).toBeNull();
    expect(root.querySelector('.dt2-web-panel .dt2-web-ask input.dt2-input')).toBeTruthy();
    expect(root.querySelector('.dt2-web-panel > section + section .dt2-book-heading')?.textContent).toBe('Recommended textbooks');
    toggle.click();
    expect(root.querySelector('.dt2-web-panel')).toBeNull();
  } finally {
    view.unload();
  }
});
