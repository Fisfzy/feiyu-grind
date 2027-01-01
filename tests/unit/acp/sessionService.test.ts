import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { agent, methods, type SessionConfigOption } from '@agentclientprotocol/sdk';
import { createStreamPair } from '@test/fakes/FakeACPAgent';
import { SecretStorage } from '@test/obsidian/mock';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { CourseAgentSessionService, DSHAdapter, writeBackendSecret } from '@/acp/providers';
import { asAcpSessionId, asCourseId } from '@/contracts/ids';
import { DEFAULT_GRIND_SETTINGS, type GrindSettings } from '@/contracts/settings';

const courseId = asCourseId('test-course');
const official = JSON.stringify(['deepseek-official', 'flash']);
const account = JSON.stringify(['deepseek-account', 'flash']);
const pro = JSON.stringify(['deepseek-account', 'pro']);
const previousBinding = { courseId, agentId: 'dsh', acpSessionId: asAcpSessionId('previous'), model: 'pro', effort: 'low' as const };

function setup(settings: Partial<GrindSettings> = {}, storage?: SecretStorage) {
  const workspaceDir = mkdtempSync(join(tmpdir(), 'grind-acp-session-'));
  const adapter = new DSHAdapter({ secretStorage: storage });
  // A provider may omit options at initialize but supply a real catalog in session/new.
  vi.spyOn(adapter, 'readCapabilities').mockReturnValue({ ...adapter.defaultCapabilities, configOptions: false, resume: false });
  const changes: [string, string | boolean][] = [];
  const configOptions: SessionConfigOption[] = [
    {
      type: 'select', id: 'model', name: 'Model', category: 'model', currentValue: official,
      options: [{ name: 'flash', value: official }, { name: 'pro', value: pro }, { name: 'flash', value: account }],
    },
    {
      type: 'select', id: 'effort', name: 'Effort', currentValue: 'low',
      options: [{ name: 'low', value: 'low' }, { name: 'high', value: 'high' }],
    },
  ];
  const server = agent({ name: 'test-dsh' })
    .onRequest(methods.agent.initialize, () => ({ protocolVersion: 1 }))
    .onRequest(methods.agent.session.new, () => ({ sessionId: 'new-session', configOptions }))
    .onRequest(methods.agent.session.setConfigOption, ({ params }) => {
      changes.push([params.configId, params.value]);
      return { configOptions };
    });
  const service = new CourseAgentSessionService({
    adapter,
    getSettings: () => ({
      ...DEFAULT_GRIND_SETTINGS, backend: 'dsh', cliPath: process.execPath, model: '', effort: 'default', ...settings,
    }),
    transportFactory: () => {
      const [client, remote] = createStreamPair();
      const connection = server.connect(remote);
      return { stream: client, close: async () => { connection.close(); }, onClose: () => () => undefined };
    },
  });
  const input = { courseId, workspaceDir, mcpServers: [] };
  const instructions = () => readFileSync(join(workspaceDir, 'AGENTS.md'), 'utf8');
  cleanup = async () => {
    await service.dispose();
    rmSync(workspaceDir, { recursive: true, force: true });
  };
  return { service, changes, input, instructions };
}

let cleanup: (() => Promise<void>) | undefined;
afterEach(async () => {
  vi.unstubAllEnvs();
  await cleanup?.();
  cleanup = undefined;
});

describe('course ACP configuration', () => {
  it('selects the account route for the current DSH model by default and keeps refreshed instructions on reconnect', async () => {
    vi.stubEnv('DEEPSEEK_API_KEY', undefined);
    const { service, changes, input, instructions } = setup();
    await service.openCourseSession({ ...input, protocolText: 'original protocol' });
    expect(changes).toEqual([['model', account]]);
    expect(instructions()).toContain('original protocol');
    await service.refreshWorkspaceInstructions(courseId, { protocolText: 'review protocol', courseSummary: 'new material' });
    expect(instructions()).toContain('review protocol');
    expect(instructions()).not.toContain('original protocol');
    await service.reconnectCourse(courseId);
    expect(instructions()).toContain('new material');
    expect(instructions()).toContain('review protocol');
  });

  it('prefers configured settings to a stale binding and resolves duplicate names through account login', async () => {
    vi.stubEnv('DEEPSEEK_API_KEY', undefined);
    const { service, changes, input } = setup({ model: 'flash', effort: 'high' });
    await service.openCourseSession({ ...input, previousBinding });
    expect(changes).toEqual([['model', account], ['effort', 'high']]);
    expect(await service.getPersistedBinding(courseId)).toMatchObject({ model: 'flash', effort: 'high' });
  });

  it('honors an explicit route and effort even without an API key', async () => {
    vi.stubEnv('DEEPSEEK_API_KEY', undefined);
    const { service, changes, input } = setup({ model: 'pro', effort: 'low' });
    await service.openCourseSession({ ...input, model: 'deepseek-official/flash', effort: 'high', previousBinding });
    expect(changes).toEqual([['model', official], ['effort', 'high']]);
  });

  it('falls back to the saved binding when settings are blank or default', async () => {
    vi.stubEnv('DEEPSEEK_API_KEY', undefined);
    const { service, changes, input } = setup();
    await service.openCourseSession({ ...input, previousBinding });
    expect(changes).toEqual([['model', pro], ['effort', 'low']]);
  });

  it.each(['storage', 'environment'])('prefers official DSH routes with a key in %s', async (source) => {
    const storage = new SecretStorage();
    vi.stubEnv('DEEPSEEK_API_KEY', source === 'environment' ? 'test-only' : undefined);
    if (source === 'storage') writeBackendSecret(storage, 'dsh', 'test-only');
    const { service, changes, input } = setup({ model: 'flash' }, storage);
    await service.openCourseSession(input);
    expect(changes).toEqual([['model', official]]);
  });
});
