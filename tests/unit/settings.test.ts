import { createMockApp, createPluginManifest } from '@test/obsidian/app';
import type { Modal, Setting, SettingGroup } from 'obsidian';
import { describe, expect, it, vi } from 'vitest';

import { buildProviderSecretEnv } from '@/acp/providers';
import { GrindPlugin } from '@/app/GrindPlugin';
import { GrindSettingTab } from '@/app/GrindSettingTab';
import { HomeModelModal, HomeVoiceModal, SampleLessonModal } from '@/app/HomeModals';
import { createModalPermissionConfirm } from '@/app/PermissionConfirmModal';
import { GrindError } from '@/contracts/errors';
import {
  DEFAULT_GRIND_SETTINGS,
  GrindSettingsSchema,
  normalizeGrindSettings,
  validateCustomBackend,
} from '@/contracts/settings';
import type { DesignKit } from '@/views/design/contracts';

describe('GrindSettings model', () => {
  it('defaults to DSH, Chinese UI, short course and non-root DSH-Grind vault dir', () => {
    expect(DEFAULT_GRIND_SETTINGS.backend).toBe('dsh');
    expect(DEFAULT_GRIND_SETTINGS.locale).toBe('zh');
    expect(DEFAULT_GRIND_SETTINGS.defaultCourseKind).toBe('short');
    expect(DEFAULT_GRIND_SETTINGS.vaultRoot).toBe('DSH-Grind');
    expect(DEFAULT_GRIND_SETTINGS).not.toHaveProperty('hotkeys');
  });

  it('falls back cleanly on non-object data and validates against Zod schema', () => {
    for (const raw of [null, undefined, 42, 'str', []]) {
      expect(normalizeGrindSettings(raw)).toEqual(DEFAULT_GRIND_SETTINGS);
    }
    const result = normalizeGrindSettings({ backend: 'claude', model: 'sonnet' });
    expect(GrindSettingsSchema.safeParse(result).success).toBe(true);
  });

  it('isolates invalid fields instead of wiping valid settings', () => {
    const result = normalizeGrindSettings({
      backend: 'not-a-backend',
      cliPath: '/usr/local/bin/dsh',
      model: 'deepseek-reasoner',
      locale: 'en',
      effort: 'invalid-effort',
      vaultRoot: 'Custom\\GrindData\\',
    });
    expect(result.backend).toBe('dsh');
    expect(result.effort).toBe('default');
    expect(result.cliPath).toBe('/usr/local/bin/dsh');
    expect(result.model).toBe('deepseek-reasoner');
    expect(result.locale).toBe('en');
    expect(result.vaultRoot).toBe('Custom/GrindData');
  });

  it('never normalizes vaultRoot to the Vault root and returns fresh array instances', () => {
    for (const root of ['/', '.', '', '../escape']) {
      expect(normalizeGrindSettings({ vaultRoot: root }).vaultRoot).toBe('DSH-Grind');
    }
    const first = normalizeGrindSettings({ customArgs: ['a'] });
    first.customArgs.push('b');
    expect(normalizeGrindSettings(null).customArgs).toEqual([]);
    expect(DEFAULT_GRIND_SETTINGS.customArgs).toEqual([]);
  });

  it('requires customCommand when backend is custom', () => {
    const custom = { ...DEFAULT_GRIND_SETTINGS, backend: 'custom' as const };
    expect(() => validateCustomBackend(custom)).toThrowError(GrindError);
    expect(() => validateCustomBackend({ ...custom, customCommand: '/bin/agent' })).not.toThrow();
  });
});

function attachNativeFrame(modal: Modal) {
  const modalEl = modal.containerEl.appendChild(document.createElement('div'));
  modalEl.className = 'modal';
  const close = modalEl.appendChild(document.createElement('button'));
  close.className = 'modal-close-button';
  const titleEl = modalEl.appendChild(document.createElement('div'));
  modalEl.appendChild(modal.contentEl);
  Object.assign(modal, { modalEl, titleEl, setTitle: (text: string) => { titleEl.textContent = text; } });
  return modalEl;
}

describe('Grind settings and native modal frames', () => {
  it('updates the full translated definitions, visibility and voice entry in place', async () => {
    const app = createMockApp();
    const plugin = new GrindPlugin(app, createPluginManifest());
    const tab = new GrindSettingTab(app, plugin);
    tab.update();
    const root = tab.containerEl;
    expect(root.matches('.dsh-grind-root.dsh-grind-settings-root')).toBe(true);
    expect(root.textContent).toContain('自定义 ACP 命令');
    expect(root.textContent).toContain('语音与配音');
    const update = vi.spyOn(tab, 'update');
    await tab.setControlValue('backend', 'custom');
    expect(root.querySelector<HTMLElement>('[data-setting-key="cliPath"]')?.hidden).toBe(true);
    expect(root.querySelector<HTMLElement>('[data-setting-key="customCommand"]')?.hidden).toBe(false);
    expect(update).not.toHaveBeenCalled();
    await tab.setControlValue('locale', 'en');
    expect(update).toHaveBeenCalledOnce();
    expect(root.textContent).toContain('Custom ACP command');
    expect(root.textContent).toContain('Interface language');
    expect(root.textContent).not.toContain('自定义 ACP 命令');
    expect(root.textContent).toContain('Test Connection');
    expect(root.textContent).toContain('Open Library Shelf');
    expect(tab.settingItems.filter((item) => 'render' in item && item.name.toString().endsWith('_API_KEY'))).toHaveLength(3);
    expect(tab.settingItems).toContainEqual(expect.objectContaining({
      control: expect.objectContaining({ key: 'externalStorageDir', placeholder: '~/Library/Application Support/feiyu-grind' }),
    }));
    const open = vi.spyOn(HomeVoiceModal.prototype, 'open').mockImplementation(() => undefined);
    root.querySelector<HTMLButtonElement>('[data-setting-action="Voice settings"]')!.click();
    expect(open).toHaveBeenCalledOnce();
    await tab.setControlValue('locale', 'zh');
    expect(root.textContent).toContain('界面语言');
    tab.hide();
  });

  it('writes password fields only to SecretStorage and never exposes the saved value', () => {
    const app = createMockApp();
    const plugin = new GrindPlugin(app, createPluginManifest());
    const tab = new GrindSettingTab(app, plugin);
    const persist = vi.spyOn(plugin, 'saveData');
    for (const [backend, key] of [['dsh', 'DEEPSEEK_API_KEY'], ['claude', 'ANTHROPIC_API_KEY'], ['codex', 'OPENAI_API_KEY']] as const) {
      const row = tab.getSettingDefinitions().find((item) => 'name' in item && item.name === key);
      if (!row || !('render' in row) || !row.render) throw new Error('Missing password setting');
      const controlEl = document.createElement('div');
      const actions: (() => void)[] = [];
      row.render({
        controlEl,
        addButton: (configure: (button: unknown) => void) => configure({
          setButtonText: () => ({ onClick: (action: () => void) => actions.push(action) }),
        }),
      } as unknown as Setting, {} as SettingGroup);
      const field = controlEl.querySelector<HTMLInputElement>('input[type=password]')!;
      field.value = 'demo-key-123';
      actions[0]!();
      expect(field.value).toBe('');
      expect(buildProviderSecretEnv(backend, app.secretStorage)[key]).toBe('demo-key-123');
      expect(tab.getControlValue(key)).toBeUndefined();
      expect(plugin.settings).not.toHaveProperty(key);
      actions[1]!();
      expect(buildProviderSecretEnv(backend, app.secretStorage)).toEqual({});
    }
    expect(persist).not.toHaveBeenCalled();
  });

  it('clears the default model on backend changes and preserves a manual edit', () => {
    const app = createMockApp();
    const modal = new HomeModelModal({ app, getSettings: () => ({ ...DEFAULT_GRIND_SETTINGS, model: 'initial' }) });
    attachNativeFrame(modal);
    modal.open();
    const model = modal.contentEl.querySelector<HTMLInputElement>('[data-field="model"]')!;
    const backend = modal.contentEl.querySelector<HTMLSelectElement>('[data-field="backend"]')!;
    backend.value = 'codex';
    backend.dispatchEvent(new Event('change'));
    expect(model.value).toBe('');
    model.value = 'selected';
    model.dispatchEvent(new Event('input'));
    backend.value = 'claude';
    backend.dispatchEvent(new Event('change'));
    expect(model.value).toBe('selected');
    modal.close();
  });

  it('uses the current settings language for permission decisions and preserves the supplied tool name', async () => {
    const app = createMockApp();
    const plugin = new GrindPlugin(app, createPluginManifest());
    const confirm = createModalPermissionConfirm(app);
    const tab = new GrindSettingTab(app, plugin);
    const prompt = {
      signal: new AbortController().signal,
      reason: 'Shell or command execution requires learner confirmation.',
      request: { sessionId: 'course', toolCall: { toolCallId: 'call', title: 'Print <test>', kind: 'execute' as const }, options: [] },
    };
    const zh = confirm(prompt);
    expect(document.querySelector('.dsh-grind-permission-reason')?.textContent).toContain('需要你的确认');
    expect(document.querySelector('.dsh-grind-permission-tool')?.textContent).toContain('Print <test>');
    document.querySelector<HTMLButtonElement>('[data-permission-decision="cancel"]')!.click();
    await expect(zh).resolves.toBe('cancel');
    await tab.setControlValue('locale', 'en');
    const en = confirm(prompt);
    expect(document.querySelector('.dsh-grind-permission-reason')?.textContent).toBe(prompt.reason);
    const reject = document.querySelector<HTMLButtonElement>('[data-permission-decision="reject"]')!;
    expect(reject.textContent).toBe('Reject');
    reject.click();
    await expect(en).resolves.toBe('reject');
  });

  it('keeps a failed model save open and prevents a custom backend with no launch command', async () => {
    const updateSettings = vi.fn().mockRejectedValueOnce(new Error('failure')).mockResolvedValueOnce(undefined);
    const modal = new HomeModelModal({
      app: createMockApp(), getSettings: () => DEFAULT_GRIND_SETTINGS, updateSettings, onOpenPluginSettings: vi.fn(),
    });
    const frame = attachNativeFrame(modal);
    modal.open();
    expect(frame.matches('.dsh-grind-root.dsh-grind-modal.dsh-grind-model-modal.dt2-set-dialog')).toBe(true);
    const backend = frame.querySelector<HTMLSelectElement>('[data-field="backend"]')!;
    const save = frame.querySelector<HTMLButtonElement>('.dt2-btn-accent')!;
    backend.value = 'custom';
    backend.dispatchEvent(new Event('change'));
    expect(frame.querySelector<HTMLElement>('.dt2-tts-warn')?.hidden).toBe(false);
    expect(save.disabled).toBe(true);
    backend.value = 'codex';
    backend.dispatchEvent(new Event('change'));
    frame.querySelector<HTMLInputElement>('[data-field="model"]')!.value = ' test ';
    frame.querySelector<HTMLButtonElement>('[data-effort="high"]')!.click();
    expect(frame.querySelector('[aria-pressed="true"]')?.getAttribute('data-effort')).toBe('high');
    save.click();
    await vi.waitFor(() => expect(frame.querySelector('[role="alert"]')?.textContent).toContain('保存失败'));
    expect(frame.isConnected).toBe(true);
    expect(updateSettings).toHaveBeenCalledWith({ backend: 'codex', model: 'test', effort: 'high' });
    save.click();
    await vi.waitFor(() => expect(frame.isConnected).toBe(false));
  });

  it('mounts an offline interactive sample on the native frame and releases it on close', async () => {
    const app = createMockApp();
    const voice = new HomeVoiceModal({ app, locale: 'en' });
    const frame = attachNativeFrame(voice);
    voice.open();
    expect(frame.matches('.dsh-grind-root.dsh-grind-modal.dsh-grind-voice-modal')).toBe(true);
    expect(voice.titleEl.textContent).toBe('Voice settings');
    expect(voice.contentEl.querySelector('.dt2-tts-notice')).not.toBeNull();
    voice.close();

    const kit = {
      createTutorFace: () => null,
      createLine: (doc: Document, line: string) => doc.createTextNode(line),
    } as unknown as DesignKit;
    const sample = new SampleLessonModal({ app, locale: 'en', kit });
    const sampleFrame = attachNativeFrame(sample);
    sample.open();
    expect(sampleFrame.matches('.dsh-grind-root.dsh-grind-modal.dsh-grind-sample-modal')).toBe(true);
    await sample.whenReady();
    const circle = sample.contentEl.querySelector<HTMLButtonElement>('[data-dt2-wb-act="circle"]');
    expect(circle).toBeTruthy();
    circle?.click();
    expect(sample.contentEl.querySelector('[data-circle-mode="true"]')).toBeTruthy();
    sample.close();
    expect(sample.contentEl.childElementCount).toBe(0);
    expect(sampleFrame.isConnected).toBe(false);
  });
});
