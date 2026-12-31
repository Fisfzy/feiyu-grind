import type { ChildProcess } from 'node:child_process';
import { spawn } from 'node:child_process';
import { accessSync, constants, existsSync } from 'node:fs';
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { homedir, tmpdir } from 'node:os';
import { basename, delimiter, join } from 'node:path';
import { pathToFileURL } from 'node:url';

import { GrindError } from '../../contracts/errors';
import { officeConversionError, officeMissingError } from '../../core/documents/errors';
import { cancelTimer, scheduleTimer } from '../../core/documents/timers';
import type { OfficeConverterPort } from '../../core/documents/types';
import { OFFICE_TIMEOUT_MS } from '../../core/documents/types';
import type { OfficeKind } from '../../core/model/book/formats';

export interface LibreOfficeConverterOptions {
  readonly sofficePath?: string;
  readonly timeoutMs?: number;
  readonly platform?: string;
}

function isExecutable(file: string): boolean {
  try {
    accessSync(file, constants.X_OK);
    return true;
  } catch {
    return false;
  }
}

export function locateSoffice(options: LibreOfficeConverterOptions = {}): string | undefined {
  if (options.sofficePath !== undefined) {
    return existsSync(options.sofficePath) && isExecutable(options.sofficePath) ? options.sofficePath : undefined;
  }
  const candidates: string[] = [];
  for (const envName of ['LIBREOFFICE_PATH', 'SOFFICE_PATH'] as const) {
    const value = process.env[envName];
    if (value) candidates.push(value);
  }
  const platform = options.platform ?? process.platform;
  const home = homedir();
  if (platform === 'darwin') {
    candidates.push(
      '/Applications/LibreOffice.app/Contents/MacOS/soffice',
      join(home, 'Applications/LibreOffice.app/Contents/MacOS/soffice'),
      '/opt/homebrew/bin/soffice',
      '/usr/local/bin/soffice',
    );
  } else if (platform === 'win32') {
    candidates.push(
      'C:\\Program Files\\LibreOffice\\program\\soffice.exe',
      'C:\\Program Files (x86)\\LibreOffice\\program\\soffice.exe',
    );
  } else {
    candidates.push('/usr/bin/soffice', '/usr/local/bin/soffice', '/usr/lib/libreoffice/program/soffice', '/snap/bin/libreoffice');
  }
  for (const dir of (process.env.PATH ?? '').split(delimiter)) {
    if (!dir) continue;
    candidates.push(join(dir, platform === 'win32' ? 'soffice.exe' : 'soffice'));
  }
  return candidates.find((candidate) => existsSync(candidate) && isExecutable(candidate));
}

export class LibreOfficeConverter implements OfficeConverterPort {
  private readonly active = new Set<ChildProcess>();
  private disposed = false;

  constructor(private readonly options: LibreOfficeConverterOptions = {}) {}

  sofficePath(): string | undefined {
    return locateSoffice(this.options);
  }

  ready(): boolean {
    return !this.disposed && this.sofficePath() !== undefined;
  }

  private killTree(child: ChildProcess): void {
    try {
      if (process.platform !== 'win32' && child.pid !== undefined) process.kill(-child.pid, 'SIGKILL');
    } catch {
      // Group may already be gone.
    }
    try {
      child.kill('SIGKILL');
    } catch {
      // Already exited.
    }
  }

  async toPdf(bytes: Uint8Array, kind: OfficeKind, options: { readonly fileName?: string; readonly signal?: AbortSignal } = {}): Promise<Uint8Array> {
    if (this.disposed) throw new GrindError('cancelled', '转换器已关闭');
    const soffice = this.sofficePath();
    if (!soffice) throw officeMissingError();
    const signal = options.signal;
    if (signal?.aborted) throw new GrindError('cancelled', '操作已取消');

    const workDir = await mkdtemp(join(tmpdir(), 'grind-office-'));
    const profileDir = join(workDir, 'profile');
    const outDir = join(workDir, 'out');
    await Promise.all([mkdir(profileDir, { recursive: true }), mkdir(outDir, { recursive: true })]);
    const inputName = `source.${kind}`;
    const inputPath = join(workDir, inputName);
    const expectedPdf = join(outDir, `${basename(inputName, `.${kind}`)}.pdf`);
    await writeFile(inputPath, bytes, { mode: 0o600 });

    let child: ChildProcess | undefined;
    try {
      const pdf = await new Promise<Uint8Array>((resolve, reject) => {
        const proc = spawn(
          soffice,
          [
            '--headless',
            '--norestore',
            '--nolockcheck',
            '--nodefault',
            `-env:UserInstallation=${pathToFileURL(profileDir).href}`,
            '--convert-to',
            'pdf',
            '--outdir',
            outDir,
            inputPath,
          ],
          {
            shell: false,
            detached: process.platform !== 'win32',
            stdio: ['ignore', 'ignore', 'ignore'],
            windowsHide: true,
          },
        );
        child = proc;
        this.active.add(proc);
        let settled = false;
        let terminalFailure: Error | undefined;
        let failureTimer: ReturnType<typeof scheduleTimer> | undefined;
        const timeoutMs = this.options.timeoutMs ?? OFFICE_TIMEOUT_MS;
        const finish = (error?: Error, value?: Uint8Array): void => {
          if (settled) return;
          settled = true;
          cancelTimer(timer);
          cancelTimer(failureTimer);
          signal?.removeEventListener('abort', onAbort);
          this.active.delete(proc);
          if (error) reject(error);
          else if (value) resolve(value);
          else reject(officeConversionError());
        };
        const onAbort = (): void => {
          if (settled || terminalFailure) return;
          terminalFailure = new GrindError('cancelled', '操作已取消');
          this.killTree(proc);
          failureTimer = scheduleTimer(() => finish(terminalFailure), 1500);
        };
        const timer = scheduleTimer(() => {
          if (settled || terminalFailure) return;
          terminalFailure = new GrindError('timeout', 'LibreOffice 转换超时，已终止转换进程并清理临时文件', { details: { reason: 'office-timeout' } });
          this.killTree(proc);
          failureTimer = scheduleTimer(() => finish(terminalFailure), 1500);
        }, timeoutMs);
        if (signal) signal.addEventListener('abort', onAbort, { once: true });
        if (signal?.aborted) onAbort();

        proc.once('error', (error) => finish(terminalFailure ?? officeConversionError(error)));
        proc.once('exit', (code) => {
          if (settled) return;
          if (terminalFailure) {
            finish(terminalFailure);
            return;
          }
          if (code !== 0) {
            finish(officeConversionError(new Error(`soffice exited with code ${String(code)}`)));
            return;
          }
          readFile(expectedPdf)
            .then(async (buf) => {
              const headOk = buf.length > 5 && buf.subarray(0, 5).toString('latin1') === '%PDF-';
              if (headOk) {
                finish(undefined, new Uint8Array(buf));
                return;
              }
              const files = await readdir(outDir);
              const fallback = files.find((name) => name.toLowerCase().endsWith('.pdf'));
              if (!fallback) {
                finish(officeConversionError());
                return;
              }
              const alt = await readFile(join(outDir, fallback));
              finish(undefined, new Uint8Array(alt));
            })
            .catch((error: unknown) => finish(officeConversionError(error)));
        });
      });
      return pdf;
    } finally {
      if (child && child.exitCode === null && child.signalCode === null) this.killTree(child);
      await rm(workDir, { recursive: true, force: true, maxRetries: 3 }).catch(() => undefined);
    }
  }

  async dispose(): Promise<void> {
    if (this.disposed) return;
    this.disposed = true;
    const running = [...this.active];
    for (const child of running) this.killTree(child);
    await Promise.all(running.map((child) => readExitThen(child)));
  }
}

function readExitThen(child: ChildProcess, done?: () => void): Promise<void> {
  return new Promise((resolve) => {
    if (child.exitCode !== null || child.signalCode !== null) {
      done?.();
      resolve();
      return;
    }
    const timer = scheduleTimer(() => {
      done?.();
      resolve();
    }, 2000);
    child.once('exit', () => {
      cancelTimer(timer);
      done?.();
      resolve();
    });
  });
}
