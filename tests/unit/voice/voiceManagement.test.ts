import { createHash } from 'node:crypto';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { setRequestUrlHandler } from '@test/obsidian/mock';
import { afterEach, expect, it, vi } from 'vitest';

import { VoiceSuite } from '@/core/voice/suite';
import { VoiceSettingsComponent } from '@/views/voice/VoiceSettingsComponent';

import { b64ToBytes, GOOD_VOICE_ZIP_B64 } from './fixtures';

const bytes = b64ToBytes(GOOD_VOICE_ZIP_B64);
const repo = 'reviewer/test-packs';
const revision = 'abcdef0123456789abcdef0123456789abcdef01';
const path = 'voices/demo.zip';
const cleanup: (() => Promise<void>)[] = [];

afterEach(async () => {
  setRequestUrlHandler(null);
  vi.restoreAllMocks();
  for (const fn of cleanup.splice(0)) await fn();
});

async function mount() {
  const dir = await mkdtemp(join(tmpdir(), 'voice-management-'));
  const suite = await new VoiceSuite({
    appSupportDir: dir, vaultBaseDir: join(dir, 'vault'), secretStorage: undefined,
    communityLists: {
      collections: [{ repo, revision, label: 'Packs', by: 'Tester', license: 'CC BY-NC 4.0', home: '' }],
      reviewed: [{
        name: 'Demo', lang: 'zh', repo, path, revision, by: 'Tester', license: 'CC BY-NC 4.0',
        size: bytes.byteLength, sha256: createHash('sha256').update(bytes).digest('hex'), reviewed: '2026-12-10',
      }],
    },
  }).load();
  vi.spyOn(suite, 'load').mockResolvedValue(suite);
  await suite.store.updateGptSovits({ mode: 'local', enabled: true });
  const root = document.body.appendChild(document.createElement('div'));
  const component = new VoiceSettingsComponent({ suite, containerEl: root, locale: 'en' });
  component.load();
  cleanup.push(async () => {
    component.unload();
    root.remove();
    suite.dispose();
    await rm(dir, { recursive: true, force: true });
  });
  function button(action: string) {
    return root.querySelector<HTMLButtonElement>(`[data-action="${action}"]`)!;
  }
  return { suite, root, button };
}

it('starts and stops only the managed local runtime and updates its live status', async () => {
  const { suite, root, button } = await mount();
  let managed = false;
  vi.spyOn(suite.runtime, 'managed', 'get').mockImplementation(() => managed);
  const start = vi.spyOn(suite.runtime, 'ensureRunning').mockImplementation(async () => { managed = true; });
  const stop = vi.spyOn(suite.runtime, 'stop').mockImplementation(async () => { managed = false; });
  root.querySelector<HTMLButtonElement>('[data-dt2-tts-tab="gptsovits"]')!.click();
  expect(button('stop-gptsovits').disabled).toBe(true);
  button('start-gptsovits').click();
  await vi.waitFor(() => expect(button('stop-gptsovits').disabled).toBe(false));
  expect(start).toHaveBeenCalledOnce();
  expect(root.querySelector('[data-role="gpt-status"]')?.textContent).toContain('running');
  button('stop-gptsovits').click();
  await vi.waitFor(() => expect(root.querySelector('[data-role="gpt-status"]')?.textContent).toContain('stopped'));
  expect(stop).toHaveBeenCalledOnce();
});

it('browses folders on demand, checks consent on cards, imports and removes the selected voice', async () => {
  const { suite, root, button } = await mount();
  const browse = vi.spyOn(suite.community, 'browse');
  const download = vi.fn();
  setRequestUrlHandler(async (request) => {
    const { url } = request as { url: string };
    if (url.includes(encodeURIComponent(path))) {
      download();
      return { status: 200, headers: {}, arrayBuffer: bytes.slice().buffer, text: '', json: undefined };
    }
    const files = browse.mock.calls.length === 1
      ? [{ Name: 'voices', Path: 'voices', Type: 'tree' }]
      : [{ Name: 'demo.zip', Path: path, Type: 'blob', Size: bytes.byteLength }];
    const json = { Data: { Files: files } };
    return { status: 200, headers: {}, arrayBuffer: new ArrayBuffer(0), text: JSON.stringify(json), json };
  });
  root.querySelector<HTMLButtonElement>('[data-dt2-tts-tab="community"]')!.click();
  expect(browse).not.toHaveBeenCalled();
  button('browse-community').click();
  await vi.waitFor(() => expect(root.querySelector('[data-path="voices"] button')).toBeTruthy());
  root.querySelector<HTMLButtonElement>('[data-path="voices"] button')!.click();
  const cardButton = () => root.querySelector<HTMLButtonElement>('[data-role="community-results"] [data-action="import-pack"]')!;
  await vi.waitFor(() => expect(cardButton()).toBeTruthy());
  expect(browse.mock.calls[1]?.slice(0, 2)).toEqual([repo, 'voices']);
  expect(cardButton().disabled).toBe(true);
  expect(download).not.toHaveBeenCalled();
  root.querySelector<HTMLInputElement>('[data-field="cm-consent"]')!.click();
  cardButton().click();
  await vi.waitFor(() => expect(suite.store.config.gptsovits.voices).toHaveLength(1));
  const id = suite.store.config.gptsovits.voices[0]!.id;
  await suite.updatePrefs({ voice: `gptsovits:${id}` });
  root.querySelector<HTMLButtonElement>('[data-dt2-tts-tab="gptsovits"]')!.click();
  expect(button('preview-service-voice').dataset.id).toBe(`gptsovits:${id}`);
  button('delete-gpt-voice').click();
  await vi.waitFor(() => expect(root.querySelector('[data-gpt-voice]')).toBeNull());
  expect(suite.prefs.voice).toBe('system');
  expect(suite.store.config.gptsovits.voices).toHaveLength(0);
});
