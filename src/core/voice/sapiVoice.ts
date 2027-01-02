import { execFile } from 'node:child_process';

import { SpeechError } from './errors';

const DEFAULT_TIMEOUT_MS = 30_000;
const MAX_BUFFER = 24 * 1024 * 1024;

export interface SapiExecOptions {
  readonly encoding: 'utf8';
  readonly timeout: number;
  readonly maxBuffer: number;
  readonly windowsHide: boolean;
  readonly signal?: AbortSignal | undefined;
  readonly env: NodeJS.ProcessEnv;
}

export type SapiExecFile = (
  file: string,
  args: readonly string[],
  options: SapiExecOptions,
  callback: (error: Error | null, stdout: string, stderr: string) => void,
) => { kill?: (signal?: NodeJS.Signals | number) => boolean };

export interface SapiSynthesisOptions {
  readonly platform?: NodeJS.Platform | undefined;
  readonly timeoutMs?: number | undefined;
  readonly signal?: AbortSignal | undefined;
  readonly execFile?: SapiExecFile | undefined;
  readonly env?: Readonly<Record<string, string>> | undefined;
}

function encodedPowerShellCommand(): string {
  const script = [
    "$ErrorActionPreference = 'Stop'",
    'Add-Type -AssemblyName System.Speech',
    '$synth = New-Object System.Speech.Synthesis.SpeechSynthesizer',
    '$stream = New-Object System.IO.MemoryStream',
    'try {',
    "  if ($env:FG_SAPI_VOICE) { $synth.SelectVoice($env:FG_SAPI_VOICE) }",
    '  $synth.SetOutputToWaveStream($stream)',
    '  $synth.Speak($env:FG_SAPI_TEXT)',
    '  [Console]::Out.Write([Convert]::ToBase64String($stream.ToArray()))',
    '} finally { $synth.Dispose(); $stream.Dispose() }',
  ].join('\n');
  return Buffer.from(script, 'utf16le').toString('base64');
}

const COMMAND = encodedPowerShellCommand();

function decodeWav(stdout: string): Uint8Array {
  const clean = stdout.replace(/\s+/g, '');
  if (!clean || !/^[A-Za-z0-9+/]+=*$/.test(clean)) throw new SpeechError('failed', 'SAPI returned invalid audio');
  const bytes = new Uint8Array(Buffer.from(clean, 'base64'));
  if (bytes.byteLength < 12 || bytes[0] !== 0x52 || bytes[1] !== 0x49 || bytes[2] !== 0x46 || bytes[3] !== 0x46 || bytes[8] !== 0x57 || bytes[9] !== 0x41 || bytes[10] !== 0x56 || bytes[11] !== 0x45) {
    throw new SpeechError('failed', 'SAPI returned non-WAV audio');
  }
  return bytes;
}

/** Synthesize with Windows SAPI without invoking a shell or interpolating user text into code. */
export function synthesizeSapi(text: string, voice: string, options: SapiSynthesisOptions = {}): Promise<Uint8Array> {
  const platform = options.platform ?? process.platform;
  if (platform !== 'win32') return Promise.reject(new SpeechError('not-configured', 'Windows SAPI is only available on Windows'));
  const cleanText = text.trim();
  const cleanVoice = voice.trim();
  if (!cleanText || !cleanVoice || /[\0\r\n]/.test(cleanVoice)) return Promise.reject(new SpeechError('failed', 'invalid SAPI text or voice'));
  const run: SapiExecFile = options.execFile ?? execFile;
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  return new Promise<Uint8Array>((resolve, reject) => {
    let settled = false;
    const finish = (error: Error | null, stdout = '', stderr = ''): void => {
      if (settled) return;
      settled = true;
      if (!error) {
        try {
          resolve(decodeWav(stdout));
        } catch (decodeError) {
          reject(decodeError instanceof Error ? decodeError : new Error(String(decodeError)));
        }
        return;
      }
      const code = (error as NodeJS.ErrnoException).code;
      if (options.signal?.aborted || code === 'ABORT_ERR') reject(new SpeechError('cancelled'));
      else if (code === 'ETIMEDOUT' || /timed? ?out/i.test(error.message)) reject(new SpeechError('timeout'));
      else reject(new SpeechError('failed', stderr.trim().slice(0, 200) || error.message.slice(0, 200)));
    };
    const controller = new AbortController();
    const onAbort = (): void => {
      controller.abort();
      finish(Object.assign(new Error('cancelled'), { code: 'ABORT_ERR' }));
    };
    options.signal?.addEventListener('abort', onAbort, { once: true });
    const env: NodeJS.ProcessEnv = {
      ...process.env,
      ...(options.env ?? {}),
      FG_SAPI_TEXT: cleanText,
      FG_SAPI_VOICE: cleanVoice,
    };
    try {
      run('powershell.exe', ['-NoLogo', '-NoProfile', '-NonInteractive', '-EncodedCommand', COMMAND], {
        encoding: 'utf8', timeout: timeoutMs, maxBuffer: MAX_BUFFER, windowsHide: true, env,
        signal: controller.signal,
      }, (error, stdout, stderr) => {
        options.signal?.removeEventListener('abort', onAbort);
        finish(error, stdout, stderr);
      });
    } catch (error) {
      options.signal?.removeEventListener('abort', onAbort);
      finish(error instanceof Error ? error : new Error(String(error)));
    }
  });
}

export function isSapiAvailable(platform: NodeJS.Platform = process.platform): boolean {
  return platform === 'win32';
}

