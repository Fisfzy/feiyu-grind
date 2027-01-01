import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach, describe, expect, it, vi } from 'vitest';

import { VOICE_KINDS } from '@/core/model/voices/kinds';
import type { VoiceSuite } from '@/core/voice/suite';
import type { VoiceTransport } from '@/core/voice/transport';
import { DesktopVoiceSuite } from '@/platform/audio/desktop';
import { VoiceSettingsComponent } from '@/views/voice/VoiceSettingsComponent';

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

function mp3(): Uint8Array {
  return Buffer.concat([Buffer.from('ID3'), Buffer.alloc(200, 7)]);
}

function jsonReply(value: unknown, status = 200) {
  const text = JSON.stringify(value);
  return { status, headers: { 'content-type': 'application/json' }, arrayBuffer: ab(new TextEncoder().encode(text)), text, json: value };
}

function q<T extends HTMLElement = HTMLElement>(root: HTMLElement, selector: string): T {
  const el = root.querySelector<T>(selector);
  if (!el) throw new Error(`Missing selector ${selector}`);
  return el;
}

describe('VoiceSettingsComponent multi-service UI', () => {
  const cleanups: (() => Promise<void> | void)[] = [];

  afterEach(async () => {
    vi.restoreAllMocks();
    await Promise.all(cleanups.splice(0).map((fn) => fn()));
  });

  async function mount(transport: VoiceTransport) {
    const dir = await mkdtemp(join(tmpdir(), 'obsidsh-ms-view-'));
    const storage = memStorage();
    const suite: VoiceSuite = new DesktopVoiceSuite({
      appSupportDir: dir,
      vaultBaseDir: join(dir, 'vault'),
      secretStorage: storage,
      transport,
    });
    cleanups.push(() => {
      suite.dispose();
      return rm(dir, { recursive: true, force: true });
    });
    const playCalls: string[] = [];
    const playClip = (_clip: unknown, text: string, opts: { onStart: () => void }) => {
      playCalls.push(text);
      opts.onStart();
      return () => undefined;
    };
    const container = document.createElement('div');
    document.body.appendChild(container);
    const component = new VoiceSettingsComponent({ containerEl: container, suite, locale: 'zh', playClip: playClip as never });
    component.load();
    await vi.waitFor(() => expect(container.querySelector('[data-field="service-kind"]')).not.toBeNull());
    return { dir, storage, suite, container, component, playCalls };
  }

  it('picks a service by kind, chooses language, fetches voices, saves key only to SecretStorage and previews/uses voice', async () => {
    const requests: { url: string; headers: Record<string, string>; body: string }[] = [];
    const transport: VoiceTransport = async (req) => {
      requests.push({ url: req.url, headers: { ...(req.headers ?? {}) }, body: typeof req.body === 'string' ? req.body : '' });
      if (req.url.includes('/v2/voices')) {
        return jsonReply({ voices: [{ voice_id: 'v-ana', name: 'Ana', labels: { gender: 'female' } }, { voice_id: 'v-bo', name: 'Bo', labels: { gender: 'male' } }] });
      }
      return { status: 200, headers: { 'content-type': 'audio/mpeg' }, arrayBuffer: ab(mp3()), text: '', json: {} };
    };
    const s = await mount(transport);
    const key = 'xi-secret-view-key-abcdef';

    const kindSelect = q<HTMLSelectElement>(s.container, '[data-field="service-kind"]');
    kindSelect.value = 'elevenlabs';
    kindSelect.dispatchEvent(new Event('change', { bubbles: true }));
    expect(q<HTMLInputElement>(s.container, '[data-field="svc-base"]').value).toBe('https://api.elevenlabs.io');

    q<HTMLInputElement>(s.container, '[data-field="svc-key"]').value = key;
    const lang = q<HTMLSelectElement>(s.container, '[data-field="svc-lang"]');
    lang.value = 'es';
    lang.dispatchEvent(new Event('change', { bubbles: true }));
    expect(q<HTMLInputElement>(s.container, '[data-field="svc-key"]').value).toBe(key);
    expect(q<HTMLSelectElement>(s.container, '[data-field="svc-lang"]').value).toBe('es');

    q(s.container, '[data-action="fetch-service-voices"]').click();
    await vi.waitFor(() => expect(s.container.querySelectorAll('[data-field="svc-found-voice"] option').length).toBe(2));
    expect(requests[0]?.headers['xi-api-key']).toBe(key);

    const foundSel = q<HTMLSelectElement>(s.container, '[data-field="svc-found-voice"]');
    foundSel.value = 'v-ana';
    q(s.container, '[data-action="add-found-voice"]').click();
    await vi.waitFor(() => expect(q<HTMLInputElement>(s.container, '[data-cv="voice"]').value).toBe('v-ana'));

    q(s.container, '[data-action="save-service"]').click();
    await vi.waitFor(() => expect(s.suite.store.config.openai).toHaveLength(1));
    const ep = s.suite.store.config.openai[0]!;
    expect(ep.kind).toBe('elevenlabs');
    expect(ep.extra?.lang).toBe('es');
    expect(ep.voices.some((one) => one.voice === 'v-ana')).toBe(true);
    expect(Array.from(s.storage.map.values())).toContain(key);
    expect(await readFile(s.suite.store.configPath, 'utf8')).not.toContain(key);

    q(s.container, '[data-action="export-config"]').click();
    expect(q(s.container, '[data-role="exported-json"]').textContent).not.toContain(key);

    const added = ep.voices.find((one) => one.voice === 'v-ana')!;
    const choice = `openai:${ep.id}:${added.id}`;
    expect(q(s.container, `[data-action="use-service-voice"][data-id="${choice}"]`)).toBeTruthy();
    q(s.container, `[data-action="use-service-voice"][data-id="${choice}"]`).click();
    await vi.waitFor(() => expect(s.suite.prefs.voice).toBe(choice));

    q(s.container, `[data-action="preview-service-voice"][data-id="${choice}"]`).click();
    await vi.waitFor(() => expect(s.playCalls.length).toBeGreaterThan(0));
    const ttsCalls = requests.filter((r) => r.url.includes('/v1/text-to-speech/v-ana'));
    expect(ttsCalls.length).toBeGreaterThan(0);
    expect(JSON.parse(ttsCalls[0]!.body)).toMatchObject({ language_code: 'es', model_id: 'eleven_v4' });

    s.component.unload();
    expect(s.container.childElementCount).toBe(0);
    expect((s.component as unknown as { debugState(): unknown }).debugState()).toEqual({
      loaded: false, children: 0, cleanups: 0, intervals: 0, domListeners: 0, eventRefs: 0,
    });
  });

  it('filters options by category, labels the fields and exposes pressed chips', async () => {
    const s = await mount(async () => jsonReply({}));
    const root = s.container;
    for (const field of ['svc-base', 'svc-key', 'svc-lang', 'svc-model', 'svc-format', 'svc-name']) {
      expect(q(root, `[data-field="${field}"]`).closest('label.dt2-tts-field')).toBeTruthy();
    }
    expect([...root.querySelectorAll('.dsh-grind-service-links a')].map((a) => a.textContent)).toEqual(['去领 Key ↗', '官方文档 ↗']);
    const first = q(root, '.dsh-grind-chip.is-selected');
    first.click();
    expect(q(root, '.dsh-grind-chip').getAttribute('aria-pressed')).toBe('false');
    expect(q(root, '.dsh-grind-chip').classList.contains('is-selected')).toBe(false);
    for (const category of ['cn', 'abroad', 'home', 'any', 'all']) {
      q(root, `[data-category="${category}"]`).click();
      expect(q(root, '[data-category][aria-pressed="true"]').dataset.category).toBe(category);
      const select = q<HTMLSelectElement>(root, '[data-field="service-kind"]');
      expect([...select.options].map((option) => option.value))
        .toEqual(VOICE_KINDS.filter((kind) => category === 'all' || kind.where === category).map((kind) => kind.id));
      expect(select.value).toBeTruthy();
    }
    s.component.unload();
  });

  it('category buttons switch to first service of group and provider key/balance errors surface redacted', async () => {
    const key = 'bad-minimax-key-123456';
    const transport: VoiceTransport = async () => jsonReply({ base_resp: { status_code: 1008, status_msg: `insufficient balance ${key}` } }, 401);
    const s = await mount(transport);

    q(s.container, '[data-action="service-group"][data-category="abroad"]').click();
    expect(q<HTMLSelectElement>(s.container, '[data-field="service-kind"]').value).toBe('azure');

    q(s.container, '[data-category="cn"]').click();
    const kindSel = q<HTMLSelectElement>(s.container, '[data-field="service-kind"]');
    kindSel.value = 'minimax';
    kindSel.dispatchEvent(new Event('change', { bubbles: true }));
    q<HTMLInputElement>(s.container, '[data-field="svc-key"]').value = key;
    q(s.container, '[data-action="fetch-service-voices"]').click();

    await vi.waitFor(() => expect(q(s.container, '[data-role="error"]').textContent).toContain('insufficient balance'));
    const text = q(s.container, '[data-role="error"]').textContent ?? '';
    expect(text).toContain('***');
    expect(text).not.toContain(key);
    expect(s.suite.store.config.openai).toHaveLength(0);
  });

  it('stores secondary apikey in SecretStorage and edit keeps saved keys without putting them in inputs or JSON', async () => {
    const transport: VoiceTransport = async () => jsonReply({});
    const s = await mount(transport);

    const kindSel = q<HTMLSelectElement>(s.container, '[data-field="service-kind"]');
    kindSel.value = 'spark';
    kindSel.dispatchEvent(new Event('change', { bubbles: true }));

    q<HTMLInputElement>(s.container, '[data-field="svc-key"]').value = 'spark-main-secret-111';
    q<HTMLInputElement>(s.container, '[data-field="svc-extra-appid"]').value = 'appid-abc';
    q<HTMLInputElement>(s.container, '[data-field="svc-extra-apikey"]').value = 'spark-apikey-secret-222';

    q(s.container, '[data-action="save-service"]').click();
    await vi.waitFor(() => expect(s.suite.store.config.openai).toHaveLength(1));
    const ep = s.suite.store.config.openai[0]!;
    const raw = await readFile(s.suite.store.configPath, 'utf8');
    expect(raw).not.toContain('spark-main-secret-111');
    expect(raw).not.toContain('spark-apikey-secret-222');
    expect(raw).toContain('appid-abc');
    expect(s.suite.secrets.endpointExtraSecret(ep.id, 'apikey')).toBe('spark-apikey-secret-222');

    q(s.container, `[data-action="edit-service"][data-id="${ep.id}"]`).click();
    await vi.waitFor(() => expect(q(s.container, '[data-role="editing-service"]').textContent).toContain('讯飞'));
    expect(q<HTMLInputElement>(s.container, '[data-field="svc-key"]').value).toBe('');
    expect(q<HTMLInputElement>(s.container, '[data-field="svc-extra-apikey"]').value).toBe('');

    q(s.container, '[data-action="save-service"]').click();
    // There was already one endpoint. Wait for the edited form to finish saving before cleanup.
    await vi.waitFor(() => expect(s.container.querySelector('[data-role="notice"]')?.textContent).toContain('配音服务已保存'));
    expect(s.suite.store.toOpenAiViews()).toHaveLength(1);
    expect(s.suite.store.config.openai).toHaveLength(1);
    expect(s.suite.secrets.endpointKey(ep.id)).toBe('spark-main-secret-111');
    expect(s.suite.secrets.endpointExtraSecret(ep.id, 'apikey')).toBe('spark-apikey-secret-222');
  });

  it('offers both Breeze services and exposes a long selection in full', async () => {
    const longName = 'A long Breeze voice name that should remain readable in a narrow pane';
    const s = await mount(async () => jsonReply({ voices: [
      { voice_id: 'one', name: 'Short' }, { voice_id: 'two', name: longName },
    ] }));
    const root = s.container;
    const choose = (id: string) => {
      const service = q<HTMLSelectElement>(root, '[data-field="service-kind"]');
      service.value = id;
      service.dispatchEvent(new Event('change', { bubbles: true }));
    };
    choose('breeze');
    expect(q<HTMLInputElement>(root, '[data-field="svc-model"]').value).toBe('breeze-tts-2');
    expect(q(root, 'option[value="breeze"]').dataset.where).toBe('abroad');
    q<HTMLInputElement>(root, '[data-field="svc-key"]').value = 'demo-key-123';
    q(root, '[data-action="fetch-service-voices"]').click();
    await vi.waitFor(() => expect(root.querySelectorAll('[data-field="svc-found-voice"] option')).toHaveLength(2));
    const select = q<HTMLSelectElement>(root, '[data-field="svc-found-voice"]');
    select.value = 'two';
    select.dispatchEvent(new Event('change', { bubbles: true }));
    expect(select.title).toContain(longName);
    expect(select.options[1]?.title).toBe(select.title);
    expect(select.parentElement?.querySelector('[data-role="full-choice"]')?.textContent).toBe(select.title);
    choose('breeze-home');
    expect(q(root, 'option[value="breeze-home"]').dataset.where).toBe('home');
    expect(root.querySelector('[data-field="svc-key"]')).toBeNull();
    expect(root.querySelector('[data-field="svc-model"]')).toBeNull();
    expect(q<HTMLInputElement>(root, '[data-cv="voice"]').placeholder).toContain('###');
    s.component.unload();
  });
});
