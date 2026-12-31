import { EventEmitter } from 'node:events';
import { tmpdir } from 'node:os';

import { setRequestUrlHandler } from '@test/obsidian/mock';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { GptSovitsConfig, GptSovitsVoice } from '@/core/model/tts-types';
import { encodePcm16Wav } from '@/core/voice/audio';
import { GptSovitsRuntime, type ManagedProcessHandle } from '@/core/voice/gptsovits';
import { NodeGptSovitsProcessLauncher, parseCommandLine } from '@/platform/audio/process';

function cfg(overrides: Partial<GptSovitsConfig> = {}): GptSovitsConfig {
  return {
    enabled: true,
    mode: 'remote',
    baseUrl: 'http://127.0.0.1:9880',
    installDir: '',
    command: '',
    version: 'v2Pro',
    device: 'auto',
    mirror: 'modelscope-first',
    pipMirror: 'aliyun',
    repoUrl: 'https://github.com/RVC-Boss/GPT-SoVITS.git',
    repoBranch: '',
    idleMinutes: 20,
    voices: [],
    ...overrides,
  };
}

function voice(id: string, weights: { gpt?: string; sovits?: string } = {}): GptSovitsVoice {
  return {
    id,
    name: id,
    refAudio: '/tmp/ref.wav',
    promptText: '参考文本',
    promptLang: 'zh',
    textLang: 'auto',
    ...(weights.gpt ? { gptWeights: weights.gpt } : {}),
    ...(weights.sovits ? { sovitsWeights: weights.sovits } : {}),
  };
}

function wavAb(): ArrayBuffer {
  const w = encodePcm16Wav(new Float32Array(800));
  return w.slice().buffer as ArrayBuffer;
}

describe('parseCommandLine and NodeGptSovitsProcessLauncher', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('tokenizes quoted argv without shell execution and rejects newline/NUL smuggling', () => {
    expect(parseCommandLine('"/opt/venv/bin/python" api_v2.py --flag "hello world"')).toEqual([
      '/opt/venv/bin/python', 'api_v2.py', '--flag', 'hello world',
    ]);
    expect(parseCommandLine('python a.py; echo x')).toEqual(['python', 'a.py;', 'echo', 'x']);
    for (const bad of ['python a.py\ntouch /tmp/pwn', 'python a.py\r\nwhoami', 'python a\0.py']) {
      expect(() => parseCommandLine(bad)).toThrow();
    }
  });

  it('spawns with shell:false and kills POSIX process group with SIGKILL escalation and zero leftover timers', async () => {
    vi.useFakeTimers();
    const ee = new EventEmitter() as EventEmitter & Record<string, unknown>;
    Object.assign(ee, { pid: 43210, exitCode: null, signalCode: null, stdout: new EventEmitter(), stderr: new EventEmitter(), kill: vi.fn() });
    const spawnMock = vi.fn(() => ee);
    const killSpy = vi.spyOn(process, 'kill').mockImplementation(((pid: number, sig: string) => {
      if (pid !== -43210) throw new Error('expected process-group signal');
      if (sig === 'SIGKILL') {
        (ee as unknown as { exitCode: number | null }).exitCode = 1;
        ee.emit('exit', 1, 'SIGKILL');
      }
      return true;
    }) as never);
    const launcher = new NodeGptSovitsProcessLauncher({ spawnProcess: spawnMock as never, platform: 'darwin', killGraceMs: 500 });
    const handle = await launcher.launch({ command: '/venv/python api_v2.py -a 127.0.0.1 -p 9880', installDir: '/tmp/gs', onLog: () => undefined });
    expect(spawnMock).toHaveBeenCalledWith('/venv/python', ['api_v2.py', '-a', '127.0.0.1', '-p', '9880'], expect.objectContaining({ shell: false, detached: true }));
    expect(launcher.activeCount).toBe(1);
    const stopping = launcher.stop(handle);
    await vi.advanceTimersByTimeAsync(0);
    expect(killSpy).toHaveBeenCalledWith(-43210, 'SIGTERM');
    await vi.advanceTimersByTimeAsync(600);
    await stopping;
    expect(killSpy).toHaveBeenCalledWith(-43210, 'SIGKILL');
    expect(launcher.activeCount).toBe(0);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('kills a real spawned child process tree without shell on stop', async () => {
    const launcher = new NodeGptSovitsProcessLauncher({ killGraceMs: 300 });
    const handle = await launcher.launch({
      command: `"${process.execPath}" -e "setInterval(()=>{},1000)"`,
      installDir: tmpdir(),
      onLog: () => undefined,
    });
    expect(handle.pid).toBeGreaterThan(0);
    expect(launcher.activeCount).toBe(1);
    await launcher.stopAll();
    expect(launcher.activeCount).toBe(0);
    await expect(handle.exited).resolves.toBeTruthy();
  });
});

describe('GptSovitsRuntime remote and local existing modes', () => {
  afterEach(() => {
    setRequestUrlHandler(null);
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('remote mode probes via requestUrl and never spawns local processes when offline', async () => {
    setRequestUrlHandler(async () => { throw new Error('ECONNREFUSED'); });
    const launcher = { launch: vi.fn(), stop: vi.fn(async () => undefined), stopAll: vi.fn(async () => undefined) };
    const runtime = new GptSovitsRuntime({ launcher, pollMs: 10 });
    await expect(runtime.ensureRunning(cfg({ mode: 'remote', baseUrl: 'https://gpu.example.com' }))).rejects.toMatchObject({ code: 'offline' });
    expect(launcher.launch).not.toHaveBeenCalled();
    expect(launcher.stopAll).not.toHaveBeenCalled();
    runtime.dispose();
  });

  it('synthesizes against an already-running local server without spawning and switches weights once per change', async () => {
    const calls: { url: string; body?: string; auth?: string }[] = [];
    setRequestUrlHandler(async (req) => {
      const r = req as { url: string; method: string; body?: string; headers?: Record<string, string> };
      calls.push({ url: r.url, ...(r.body ? { body: r.body } : {}), ...(r.headers?.authorization ? { auth: r.headers.authorization } : {}) });
      if (r.url.endsWith('/tts')) return { status: 200, headers: { 'content-type': 'audio/wav' }, arrayBuffer: wavAb(), text: '', json: {} };
      return { status: 200, headers: {}, arrayBuffer: new TextEncoder().encode('{}').buffer, text: '{}', json: {} };
    });
    const launcher = { launch: vi.fn(), stop: vi.fn(async () => undefined), stopAll: vi.fn(async () => undefined) };
    const runtime = new GptSovitsRuntime({ launcher, apiKey: () => 'gs-secret-123' });
    const c = cfg({ mode: 'local', baseUrl: 'http://127.0.0.1:9880/' });
    const v1 = voice('a', { gpt: '/models/a.ckpt', sovits: '/models/a.pth' });
    await runtime.synthesize(c, v1, '/tmp/ref-a.wav', '第一句', 'zh');
    await runtime.synthesize(c, v1, '/tmp/ref-a.wav', '第二句', 'zh');
    expect(launcher.launch).not.toHaveBeenCalled();
    expect(runtime.managed).toBe(false);
    const weightCalls = calls.filter((one) => one.url.includes('/set_'));
    expect(weightCalls.map((one) => one.url)).toEqual([
      'http://127.0.0.1:9880/set_gpt_weights?weights_path=%2Fmodels%2Fa.ckpt',
      'http://127.0.0.1:9880/set_sovits_weights?weights_path=%2Fmodels%2Fa.pth',
    ]);
    const ttsCalls = calls.filter((one) => one.url.endsWith('/tts'));
    expect(ttsCalls).toHaveLength(2);
    expect(JSON.parse(ttsCalls[0]!.body!)).toMatchObject({
      text: '第一句', text_lang: 'zh', ref_audio_path: '/tmp/ref-a.wav', prompt_text: '参考文本', media_type: 'wav', streaming_mode: false,
    });
    expect(ttsCalls[0]!.auth).toBe('Bearer gs-secret-123');
    runtime.dispose();
  });

  it('refuses to spawn a local process for non-loopback baseUrl', async () => {
    setRequestUrlHandler(async () => { throw new Error('down'); });
    const launcher = { launch: vi.fn(), stop: vi.fn(async () => undefined), stopAll: vi.fn(async () => undefined) };
    const runtime = new GptSovitsRuntime({ launcher, pollMs: 5 });
    await expect(runtime.ensureRunning(cfg({ mode: 'local', baseUrl: 'http://192.168.1.50:9880', command: 'python api_v2.py' }))).rejects.toMatchObject({ code: 'not-configured' });
    expect(launcher.launch).not.toHaveBeenCalled();
    runtime.dispose();
  });

  it('priority queue runs play before queued prefetch and dispose rejects remaining queue with cancelled', async () => {
    const runtime = new GptSovitsRuntime();
    const order: string[] = [];
    let release!: () => void;
    const blocker = new Promise<void>((r) => { release = r; });
    const running = runtime.enqueue('play', async () => { order.push('current'); await blocker; });
    const p1 = runtime.enqueue('prefetch', async () => { order.push('pre1'); });
    const p2 = runtime.enqueue('prefetch', async () => { order.push('pre2'); });
    const play1 = runtime.enqueue('play', async () => { order.push('play1'); });
    release();
    await Promise.all([running, p1, p2, play1]);
    expect(order).toEqual(['current', 'play1', 'pre1', 'pre2']);

    let r2!: () => void;
    const blocker2 = new Promise<void>((r) => { r2 = r; });
    const running2 = runtime.enqueue('play', () => blocker2);
    const queued = runtime.enqueue('play', () => Promise.resolve('never'));
    runtime.dispose();
    r2();
    await running2;
    await expect(queued).rejects.toMatchObject({ code: 'cancelled' });
  });

  it('idle timer stops a managed local process after idleMinutes and dispose clears timers and calls stopAll', async () => {
    vi.useFakeTimers();
    const handle: ManagedProcessHandle = { pid: 999, exited: new Promise(() => undefined) };
    const launcher = {
      launch: vi.fn(async () => handle),
      stop: vi.fn(async () => undefined),
      stopAll: vi.fn(async () => undefined),
    };
    setRequestUrlHandler(async () => ({ status: 200, headers: {}, arrayBuffer: new ArrayBuffer(4), text: '{}', json: {} }));
    const runtime = new GptSovitsRuntime({ launcher, pollMs: 5 });
    let launched = false;
    launcher.launch.mockImplementation(async () => { launched = true; return handle; });
    vi.spyOn(runtime, 'probe').mockImplementation(async () => launched);
    const c = cfg({ mode: 'local', command: '/venv/bin/python api_v2.py', idleMinutes: 1 });
    await runtime.ensureRunning(c);
    expect(runtime.managed).toBe(true);
    runtime.touch(1);
    await vi.advanceTimersByTimeAsync(60_100);
    expect(launcher.stop).toHaveBeenCalledTimes(1);
    runtime.dispose();
    expect(launcher.stopAll).toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);
  });
});
