import { createHash } from 'node:crypto';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { createMockApp } from '@test/obsidian/app';
import { setRequestUrlHandler } from '@test/obsidian/mock';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { HomeVoiceModal } from '@/app/HomeModals';
import type { ReviewedVoice } from '@/core/model/voice-packs';
import { checkGptSovitsSetup } from '@/core/voice/preflight';
import type { VoiceSuite } from '@/core/voice/suite';
import { DesktopVoiceSuite } from '@/platform/audio/desktop';
import { VoiceSettingsComponent } from '@/views/voice/VoiceSettingsComponent';

import { b64ToBytes, GOOD_VOICE_ZIP_B64 } from './fixtures';

function memStorage() {
  const map = new Map<string, string>();
  return {
    map,
    getSecret: (id: string) => map.get(id) ?? null,
    setSecret: (id: string, v: string) => { map.set(id, v); },
  };
}

function ab(bytes: Uint8Array): ArrayBuffer {
  return bytes.slice().buffer as ArrayBuffer;
}

const GOOD = b64ToBytes(GOOD_VOICE_ZIP_B64);
const REVIEWED: ReviewedVoice = {
  name: '社区女声', by: 'contributor', lang: 'zh', license: 'CC BY-NC 4.0',
  repo: 'reviewer/community-pack', revision: 'abcdef0123456789abcdef0123456789abcdef01',
  path: 'packs/female_zh.zip', size: GOOD.byteLength,
  sha256: createHash('sha256').update(GOOD).digest('hex'), reviewed: '2026-12-10',
};

function q<T extends HTMLElement = HTMLElement>(root: HTMLElement, selector: string): T {
  const el = root.querySelector<T>(selector);
  if (!el) throw new Error(`Missing selector ${selector}`);
  return el;
}

describe('VoiceSettingsComponent security and cleanup', () => {
  let cleanups: (() => Promise<void> | void)[] = [];

  afterEach(async () => {
    setRequestUrlHandler(null);
    vi.useRealTimers();
    vi.restoreAllMocks();
    await Promise.all(cleanups.map((fn) => fn()));
    cleanups = [];
  });

  async function mountSettings(opts: { secretStorage?: ReturnType<typeof memStorage> } = {}) {
    const dir = await mkdtemp(join(tmpdir(), 'obsidsh-vsettings-'));
    const storage = opts.secretStorage ?? memStorage();
    const calls: string[] = [];
    setRequestUrlHandler(async (req) => {
      const r = req as { url: string };
      calls.push(r.url);
      if (r.url.includes('modelscope.cn')) {
        return { status: 200, headers: {}, arrayBuffer: ab(GOOD), text: '', json: {} };
      }
      const { encodePcm16Wav } = await import('@/core/voice/audio');
      const w = encodePcm16Wav(new Float32Array(800));
      return { status: 200, headers: { 'content-type': 'audio/wav' }, arrayBuffer: ab(w), text: '', json: {} };
    });
    const playCalls: { text: string; stop: ReturnType<typeof vi.fn> }[] = [];
    const active = { count: 0 };
    const sharedPlay = (_clip: unknown, text: string, opts: { onStart: () => void }) => {
      active.count += 1;
      const stop = vi.fn(() => { active.count -= 1; });
      playCalls.push({ text, stop });
      opts.onStart();
      return stop;
    };
    const suite: VoiceSuite = new DesktopVoiceSuite({
      appSupportDir: dir,
      vaultBaseDir: join(dir, 'vault'),
      secretStorage: storage,
      communityLists: { collections: [], reviewed: [REVIEWED] },
      playClip: sharedPlay as never,
    });
    cleanups.push(() => { suite.dispose(); return rm(dir, { recursive: true, force: true }); });
    const container = document.createElement('div');
    document.body.appendChild(container);
    const component = new VoiceSettingsComponent({ containerEl: container, suite, locale: 'zh', playClip: sharedPlay as never });
    component.load();
    await vi.waitFor(() => expect(suite.store.configPath.length).toBeGreaterThan(0));
    await new Promise((r) => window.setTimeout(r, 20));
    return { dir, storage, calls, playCalls, active, suite, container, component, root: container };
  }

  it('renders license notice and never touches network or mic on mount; gates community import behind consent', async () => {
    const s = await mountSettings();
    expect(s.calls).toEqual([]);
    q(s.root, '[data-dt2-tts-tab="community"]').click();
    expect(s.root.textContent).toContain('禁止商用');
    expect(q(s.root, '[data-field="voice-choice"]').getAttribute('value') ?? 'system').toBeTruthy();
    const initialImportBtn = q(s.root, '[data-action="import-community"]') as HTMLButtonElement;
    expect(initialImportBtn.hasAttribute('disabled')).toBe(true);
    initialImportBtn.click();
    expect(s.calls).toEqual([]);

    const box = q<HTMLInputElement>(s.root, '[data-field="cm-consent"]');
    box.checked = true;
    box.dispatchEvent(new Event('change', { bubbles: true }));
    q<HTMLInputElement>(s.root, '[data-field="cm-path"]').value = REVIEWED.path;
    q<HTMLInputElement>(s.root, '[data-field="cm-repo"]').value = REVIEWED.repo;
    const enabledImport = q(s.root, '[data-action="import-community"]') as HTMLButtonElement;
    expect(enabledImport.hasAttribute('disabled')).toBe(false);
    enabledImport.click();
    await vi.waitFor(() => expect(s.suite.store.config.gptsovits.voices).toHaveLength(1));
    expect(s.calls).toHaveLength(1);
    expect(s.calls[0]).toContain('modelscope.cn');
    expect(s.suite.store.config.gptsovits.voices[0]!.name).toBe('社区女声');
    componentStateClean(s.component);
    expect(s.container.querySelector('[data-voice-settings]')).not.toBeNull();
    s.component.unload();
    componentStateClean(s.component);
    expect(s.container.childElementCount).toBe(0);
  });

  function componentStateClean(c: VoiceSettingsComponent): void {
    const st = (c as unknown as { debugState(): Record<string, number | boolean> }).debugState();
    if (st['loaded'] === false) {
      expect(st).toMatchObject({ children: 0, cleanups: 0, intervals: 0, domListeners: 0, eventRefs: 0 });
    }
  }

  it('OpenAI URL validation blocks public HTTP and keeps API keys only in SecretStorage and out of exported config', async () => {
    const s = await mountSettings();
    expect(s.root.querySelector('[data-field="oa-base"]')).toBeNull();
    q(s.root, '[data-category="any"]').click();
    expect(q<HTMLSelectElement>(s.root, '[data-field="service-kind"]').value).toBe('openai-like');
    expect(s.root.querySelector('[data-role="ready-voices"]')).toBeNull();
    q<HTMLInputElement>(s.root, '[data-cv="voice"]').value = 'alloy';
    q<HTMLInputElement>(s.root, '[data-field="svc-base"]').value = 'http://8.8.8.8:9000/v1';
    q(s.root, '[data-action="save-service"]').click();
    await vi.waitFor(() => expect(q(s.root, '[data-role="error"]').textContent).toContain('地址不合法'));
    expect(s.suite.store.config.openai).toHaveLength(0);

    q<HTMLInputElement>(s.root, '[data-field="svc-base"]').value = 'http://127.0.0.1:9000/v1';
    q<HTMLInputElement>(s.root, '[data-field="svc-name"]').value = 'Local OA';
    q<HTMLInputElement>(s.root, '[data-field="svc-key"]').value = 'oa-super-secret-view-key';
    q(s.root, '[data-action="save-service"]').click();
    await vi.waitFor(() => expect(s.suite.store.config.openai).toHaveLength(1));
    const ep = s.suite.store.config.openai[0]!;
    expect(Array.from(s.storage.map.values())).toContain('oa-super-secret-view-key');

    q(s.root, '[data-action="export-config"]').click();
    const exported = q(s.root, '[data-role="exported-json"]').textContent ?? '';
    expect(exported).toContain('Local OA');
    expect(exported).not.toContain('oa-super-secret-view-key');
    expect(await readFile(s.suite.store.configPath, 'utf8')).not.toContain('oa-super-secret-view-key');

    q(s.root, `[data-action="test-openai"][data-id="${ep.id}"]`).click();
    await vi.waitFor(() => expect(q(s.root, '[data-role="notice"]').textContent).toContain('连接成功'));
    expect(s.calls.some((u) => u === 'http://127.0.0.1:9000/v1/audio/speech')).toBe(true);
  });

  it('DeepSeek key saves into SecretStorage only, voice choice and rate persist across restart, preview never falls back when alone', async () => {
    const s = await mountSettings();
    const voiceSel = q<HTMLSelectElement>(s.root, '[data-input="voice-choice"]');
    voiceSel.value = 'deepseek:stella';
    voiceSel.dispatchEvent(new Event('change', { bubbles: true }));
    await vi.waitFor(() => expect(s.suite.prefs.voice).toBe('deepseek:stella'));

    // Without key preview must fail with explicit error and not call system fallback or playClip
    q(s.root, '[data-action="preview-choice"]').click();
    await vi.waitFor(() => expect(q(s.root, '[data-role="error"]').textContent).toContain('API Key'));
    expect(s.playCalls).toHaveLength(0);
    expect(s.calls).toHaveLength(0);

    q<HTMLInputElement>(s.root, '[data-field="deepseek-key"]').value = 'ds-key-for-view-888';
    q(s.root, '[data-action="save-deepseek-key"]').click();
    await vi.waitFor(() => expect(s.storage.getSecret('deepseek-api-key')).toBe('ds-key-for-view-888'));
    expect(q<HTMLInputElement>(s.root, '[data-field="deepseek-key"]').value).toBe('');

    q(s.root, '[data-action="preview-choice"]').click();
    await vi.waitFor(() => expect(s.playCalls.length).toBe(1));
    expect(s.active.count).toBe(1);
    expect(s.root.querySelector('[data-action="preview-choice"]')).toBeNull();
    expect(q(s.root, '.dsh-grind-voice-status').textContent).toContain('DeepSeek Stella');
    expect(q(s.root, '.dsh-grind-voice-status').textContent).not.toContain('deepseek:stella');
    q(s.root, '[data-action="stop-preview"]').click();
    expect(s.active.count).toBe(0);
    expect(s.root.querySelector('[data-action="stop-preview"], .dsh-grind-voice-status')).toBeNull();
    expect(s.playCalls[0]!.stop).toHaveBeenCalled();

    const rateSel = q<HTMLSelectElement>(s.root, '[data-input="rate"]');
    rateSel.value = '1.25';
    rateSel.dispatchEvent(new Event('change', { bubbles: true }));
    await vi.waitFor(() => expect(s.suite.prefs.rate).toBe(1.25));

    s.component.unload();
    // Restart simulation: brand-new VoiceSuite reading same external tts dir
    const restarted = new DesktopVoiceSuite({
      appSupportDir: s.dir,
      vaultBaseDir: join(s.dir, 'vault'),
      secretStorage: s.storage,
    });
    await restarted.load();
    expect(restarted.prefs.voice).toBe('deepseek:stella');
    expect(restarted.prefs.rate).toBe(1.25);
    expect(restarted.prefs.diskCache).toBe(false);
    restarted.dispose();
  });

  it('switches three tabs with the keyboard, keeps drafts and runs hardware preflight only on demand', async () => {
    const s = await mountSettings();
    const root = s.root;
    expect([...root.querySelectorAll('[role="tab"]')].map((tab) => tab.textContent)).toEqual(['配音服务', 'GPT-SoVITS', '社区音色']);
    expect(root.querySelectorAll('.dt2-tray button')).toHaveLength(1);
    expect(root.querySelector('[data-role="error"], [data-role="notice"], [data-role="exported-json"], .dsh-grind-voice-status')).toBeNull();
    expect(root.querySelector('[data-field="gs-base"]')).toBeNull();
    const advanced = q<HTMLDetailsElement>(root, 'details[data-section="service"]');
    advanced.open = true;
    q<HTMLInputElement>(root, '[data-field="svc-name"]').value = 'Draft';
    q(root, '[role="tab"][aria-selected="true"]').dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    expect(document.activeElement?.textContent).toBe('GPT-SoVITS');
    expect(root.querySelector('[data-role="preflight"]')).toBeNull();
    q<HTMLInputElement>(root, '[data-field="gs-enabled"]').checked = true;
    q(root, '[data-action="run-preflight"]').click();
    await vi.waitFor(() => expect(q(root, '[data-role="preflight"]').textContent).toContain('GB'));
    expect(q<HTMLInputElement>(root, '[data-field="gs-enabled"]').checked).toBe(true);
    expect(root.textContent).toContain('SoVITS 权重路径');
    q(root, '[data-dt2-tts-tab="openai"]').click();
    expect(q<HTMLDetailsElement>(root, 'details[data-section="service"]').open).toBe(true);
    expect(q<HTMLInputElement>(root, '[data-field="svc-name"]').value).toBe('Draft');
    expect(s.calls).toEqual([]);
    s.component.unload();
  });

  it('mounts an English voice tray directly in native content with one title and disposes on close', async () => {
    const s = await mountSettings();
    s.component.unload();
    const modal = new HomeVoiceModal({ app: createMockApp(), suite: s.suite, locale: 'en' });
    const modalEl = modal.containerEl.appendChild(document.createElement('div'));
    const setTitle = vi.fn();
    modalEl.appendChild(modal.contentEl);
    Object.assign(modal, { modalEl, setTitle });
    modal.open();
    expect(modalEl.matches('.dsh-grind-root.dsh-grind-modal.dsh-grind-voice-modal')).toBe(true);
    expect(setTitle).toHaveBeenCalledWith('Voice settings');
    expect(modal.contentEl.querySelector('h3, .dsh-grind-root')).toBeNull();
    expect(modal.contentEl.firstElementChild?.matches('.dsh-grind-voice-settings')).toBe(true);
    expect(q(modal.contentEl, '[aria-selected="true"]').textContent).toBe('Voice services');
    modal.close();
    expect(modal.contentEl.childElementCount).toBe(0);
  });

  it('repeated mount/unload leaves zero component registrations and timers', async () => {
    vi.useFakeTimers();
    const dir = await mkdtemp(join(tmpdir(), 'obsidsh-vunload-'));
    cleanups.push(() => rm(dir, { recursive: true, force: true }));
    const container = document.createElement('div');
    document.body.appendChild(container);
    const baseTimers = vi.getTimerCount();
    for (let i = 0; i < 5; i += 1) {
      const suite = new DesktopVoiceSuite({ appSupportDir: dir, vaultBaseDir: join(dir, 'vault'), secretStorage: memStorage() });
      const comp = new VoiceSettingsComponent({ containerEl: container, suite, locale: 'zh' });
      comp.load();
      comp.unload();
      suite.dispose();
      expect((comp as unknown as { debugState(): unknown }).debugState()).toEqual({
        loaded: false, children: 0, cleanups: 0, intervals: 0, domListeners: 0, eventRefs: 0,
      });
      expect(container.childElementCount).toBe(0);
    }
    expect(vi.getTimerCount()).toBe(baseTimers);
  });
});

describe('checkGptSovitsSetup preflight', () => {
  it('blocks Intel Macs and low disk, reports MPS on Apple Silicon and CUDA on NVIDIA', () => {
    const base = { memoryGb: 32, freeDiskGb: 50, hasGit: true, pythonVersion: '3.11', hasCompiler: true };
    expect(checkGptSovitsSetup({ ...base, platform: 'darwin', arch: 'x64' })).toMatchObject({ supported: false, blocked: 'intel-mac' });
    expect(checkGptSovitsSetup({ ...base, platform: 'darwin', arch: 'arm64', freeDiskGb: 3 })).toMatchObject({ supported: false, blocked: 'disk' });
    expect(checkGptSovitsSetup({ ...base, platform: 'darwin', arch: 'arm64' })).toMatchObject({ device: 'mps', supported: true });
    expect(checkGptSovitsSetup({ ...base, platform: 'linux', arch: 'x64', gpus: [{ name: 'NVIDIA RTX 4090', memoryGb: 24 }] })).toMatchObject({ device: 'cuda', supported: true });
    expect(checkGptSovitsSetup({ ...base, platform: 'win32', arch: 'x64', hasGit: false, pythonVersion: undefined, hasUv: false })).toMatchObject({ supported: false, missing: ['git', 'python'] });
  });
});
