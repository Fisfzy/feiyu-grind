import { type ChildProcess, spawn } from 'node:child_process';
import { access } from 'node:fs/promises';
import { join } from 'node:path';

import type { GptSovitsProcessLauncher, ManagedProcessHandle } from '../../core/voice/gptsovits';

const exists = (path: string): Promise<boolean> => access(path).then(() => true, () => false);

/** Tokenizes into argv for spawn(shell:false). Rejects NUL/newlines; never runs through a shell. */
export function parseCommandLine(command: string): string[] {
  const tokens: string[] = [];
  let current = '';
  let quote: '"' | "'" | null = null;
  let hasToken = false;
  for (let i = 0; i < command.length; i += 1) {
    const ch = command[i]!;
    if (ch === '\0' || ch === '\n' || ch === '\r') {
      throw new Error('Newlines or NUL bytes are not allowed in GPT-SoVITS command');
    }
    if (quote) {
      if (ch === quote) quote = null;
      else if (ch === '\\' && quote === '"' && i + 1 < command.length && ['"', '\\', '$'].includes(command[i + 1]!)) {
        current += command[++i];
      } else current += ch;
    } else if (ch === '"' || ch === "'") {
      quote = ch;
      hasToken = true;
    } else if (ch === '\\' && i + 1 < command.length) {
      current += command[++i];
      hasToken = true;
    } else if (/\s/.test(ch)) {
      if (hasToken || current) {
        tokens.push(current);
        current = '';
        hasToken = false;
      }
    } else {
      current += ch;
      hasToken = true;
    }
  }
  if (quote) throw new Error('Unclosed quote in command');
  if (hasToken || current) tokens.push(current);
  if (tokens.length === 0) throw new Error('Empty command');
  return tokens;
}

export async function findVenvPython(installDir: string): Promise<string | null> {
  for (const rel of ['.venv/bin/python', 'venv/bin/python', '.venv/Scripts/python.exe', 'venv/Scripts/python.exe', 'env/bin/python', 'env/python.exe']) {
    const full = join(installDir, rel);
    if (await exists(full)) return full;
  }
  return null;
}

export async function detectGptSovitsCommand(installDir: string): Promise<string | null> {
  if (!(await exists(join(installDir, 'api_v2.py')))) return null;
  const python = await findVenvPython(installDir);
  if (!python) return null;
  return `"${python}" api_v2.py`;
}

export type SpawnLike = typeof spawn;

interface TrackedChild {
  readonly child: ChildProcess;
  readonly handle: ManagedProcessHandle;
  readonly killGroup: boolean;
  stopping: boolean;
}

export interface ProcessLauncherOptions {
  readonly spawnProcess?: SpawnLike;
  readonly platform?: NodeJS.Platform;
  readonly killGraceMs?: number;
}

/** Spawns GPT-SoVITS with `shell: false` and argument arrays, tracking process trees for teardown. */
export class NodeGptSovitsProcessLauncher implements GptSovitsProcessLauncher {
  private readonly children = new Set<TrackedChild>();
  private readonly spawnProcess: SpawnLike;
  private readonly platform: NodeJS.Platform;
  private readonly killGraceMs: number;
  private disposed = false;

  constructor(options: ProcessLauncherOptions = {}) {
    this.spawnProcess = options.spawnProcess ?? spawn;
    this.platform = options.platform ?? process.platform;
    this.killGraceMs = options.killGraceMs ?? 3_000;
  }

  get activeCount(): number {
    return this.children.size;
  }

  async launch(options: {
    readonly command: string;
    readonly installDir: string;
    readonly env?: Readonly<Record<string, string>>;
    readonly onLog: (chunk: string) => void;
  }): Promise<ManagedProcessHandle> {
    if (this.disposed) throw new Error('Process launcher is disposed');
    const argv = parseCommandLine(options.command);
    const env: NodeJS.ProcessEnv = { ...process.env, ...options.env };
    const child = this.spawnProcess(argv[0]!, argv.slice(1), {
      cwd: options.installDir,
      shell: false,
      stdio: ['ignore', 'pipe', 'pipe'],
      env,
      detached: this.platform !== 'win32',
    });
    const exitPromise = new Promise<{ code: number | null; signal: NodeJS.Signals | null }>((resolve) => {
      let settled = false;
      child.once('error', (error) => {
        if (settled) return;
        settled = true;
        options.onLog(`[obsidsh-grind] spawn error: ${error.message}\n`);
        resolve({ code: 1, signal: null });
      });
      child.once('exit', (code, signal) => {
        if (settled) return;
        settled = true;
        resolve({ code, signal });
      });
    });
    exitPromise.catch(() => undefined);
    const handle: ManagedProcessHandle = {
      pid: child.pid,
      exited: exitPromise.then(({ code, signal }) => ({ code, ...(signal ? { signal } : {}) })),
    };
    const tracked: TrackedChild = { child, handle, killGroup: this.platform !== 'win32', stopping: false };
    this.children.add(tracked);
    child.stdout?.on('data', (chunk: Buffer) => options.onLog(chunk.toString('utf8')));
    child.stderr?.on('data', (chunk: Buffer) => options.onLog(chunk.toString('utf8')));
    void exitPromise.then(() => {
      this.children.delete(tracked);
    });
    return handle;
  }

  async stop(handle: ManagedProcessHandle): Promise<void> {
    const tracked = [...this.children].find((one) => one.handle === handle);
    if (!tracked) return;
    await this.#stopTracked(tracked);
  }

  async stopAll(): Promise<void> {
    const all = [...this.children];
    await Promise.all(all.map((item) => this.#stopTracked(item).catch(() => undefined)));
    this.children.clear();
  }

  dispose(): void {
    this.disposed = true;
    void this.stopAll();
  }

  async #stopTracked(tracked: TrackedChild): Promise<void> {
    if (tracked.stopping) {
      await tracked.handle.exited.catch(() => undefined);
      return;
    }
    tracked.stopping = true;
    const { child } = tracked;
    if (child.exitCode !== null || child.signalCode !== null) {
      this.children.delete(tracked);
      return;
    }
    await new Promise<void>((resolve) => {
      let done = false;
      const finish = (): void => {
        if (done) return;
        done = true;
        window.clearTimeout(escalate);
        window.clearTimeout(giveUp);
        resolve();
      };
      const escalate = window.setTimeout(() => {
        this.#signalTree(tracked, true);
      }, this.killGraceMs);
      const giveUp = window.setTimeout(finish, this.killGraceMs * 2);
      child.once('exit', finish);
      this.#signalTree(tracked, false);
    });
    this.children.delete(tracked);
  }

  #signalTree(tracked: TrackedChild, force: boolean): void {
    const { child, pid } = { child: tracked.child, pid: tracked.child.pid };
    const signal = force ? 'SIGKILL' : 'SIGTERM';
    try {
      if (this.platform === 'win32') {
        const args = ['/pid', String(pid ?? ''), '/T', ...(force ? ['/F'] : [])];
        this.spawnProcess('taskkill', args, { shell: false, stdio: 'ignore' }).unref();
        return;
      }
      if (tracked.killGroup && pid !== undefined) process.kill(-pid, signal);
      else child.kill(signal);
    } catch {
      try {
        child.kill(signal);
      } catch {
        // process already gone
      }
    }
  }
}
