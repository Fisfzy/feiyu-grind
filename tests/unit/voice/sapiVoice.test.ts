import { afterEach, describe, expect, it, vi } from 'vitest';

import { SpeechError } from '@/core/voice/errors';
import { isSapiAvailable, type SapiExecFile,synthesizeSapi } from '@/core/voice/sapiVoice';

function wavBase64(): string {
  const bytes = new Uint8Array(44);
  bytes.set([0x52, 0x49, 0x46, 0x46, 36, 0, 0, 0, 0x57, 0x41, 0x56, 0x45]);
  return Buffer.from(bytes).toString('base64');
}

describe('Windows SAPI synthesis executor', () => {
  afterEach(() => vi.restoreAllMocks());

  it('returns mocked WAV bytes and uses encoded PowerShell with environment arguments', async () => {
    const exec = vi.fn(((file, args, options, callback) => {
      expect(file).toBe('powershell.exe');
      expect(args).toContain('-EncodedCommand');
      expect(options.env.FG_SAPI_TEXT).toBe('redacted-demo');
      expect(options.env.FG_SAPI_VOICE).toBe('Demo Voice');
      callback(null, wavBase64(), '');
      return { kill: vi.fn() };
    }) as SapiExecFile);
    const result = await synthesizeSapi('redacted-demo', 'Demo Voice', { platform: 'win32', execFile: exec });
    expect(result[0]).toBe(0x52);
    expect(result[8]).toBe(0x57);
    expect(exec).toHaveBeenCalledTimes(1);
  });

  it('fails cleanly on non-Windows without spawning a process', async () => {
    const exec = vi.fn() as unknown as SapiExecFile;
    await expect(synthesizeSapi('local-test-val', 'Demo Voice', { platform: 'darwin', execFile: exec })).rejects.toMatchObject({ code: 'not-configured' });
    expect(exec).not.toHaveBeenCalled();
    expect(isSapiAvailable('linux')).toBe(false);
    expect(isSapiAvailable('win32')).toBe(true);
  });

  it('maps timeout and abort to safe SpeechError codes', async () => {
    const timeoutExec = vi.fn(((file, args, options, callback) => {
      void file; void args; void options; void callback;
      return { kill: vi.fn() };
    }) as SapiExecFile);
    const timeout = new AbortController();
    const pending = synthesizeSapi('local-test-val', 'Demo Voice', { platform: 'win32', execFile: timeoutExec, signal: timeout.signal });
    timeout.abort();
    await expect(pending).rejects.toBeInstanceOf(SpeechError);
    await expect(pending).rejects.toMatchObject({ code: 'cancelled' });
  });
});

