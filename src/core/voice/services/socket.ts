/** 只给 WebSocket、没有普通接口的那几家：连上，发一段，把推回来的声音一片一片收齐。 */
import type { Net } from './run';
import { VoiceFault } from './run';
import { reasonIn } from './sound';

/** 收到一条消息以后：这片声音、是不是说完了、是不是出错了、还要接着发什么。 */
export interface Heard {
  readonly sound?: Buffer | undefined;
  readonly done?: boolean | undefined;
  readonly fault?: unknown;
  readonly send?: readonly string[] | undefined;
}

export interface Talk {
  readonly url: string;
  /** 一连上就发的。 */
  readonly first: readonly string[];
  readonly hear: (message: unknown) => Heard;
  /** 有的把声音单独用二进制发。 */
  readonly binary?: boolean | undefined;
  /** 整段收流的超时毫秒数，默认 30 秒。 */
  readonly timeoutMs?: number | undefined;
}

const DEFAULT_SOCKET_TIMEOUT_MS = 30_000;

export function talk(
  { url, first, hear, binary = false, timeoutMs }: Talk,
  { signal, dial = (to: string): WebSocket => new WebSocket(to), timeoutMs: netTimeoutMs }: Pick<Net, 'signal' | 'dial' | 'timeoutMs'>,
): Promise<Buffer> {
  const limitMs = timeoutMs ?? netTimeoutMs ?? DEFAULT_SOCKET_TIMEOUT_MS;
  return new Promise((resolve, reject) => {
    const parts: Buffer[] = [];
    let over = false;
    let line: WebSocket;
    try {
      line = dial(url);
    } catch {
      reject(new VoiceFault(undefined, 'the connection was refused. Check the keys'));
      return;
    }
    line.binaryType = 'arraybuffer';
    const timer = window.setTimeout(() => end(new VoiceFault(undefined, 'voice service timed out')), limitMs);
    const cleanup = (): void => {
      window.clearTimeout(timer);
      signal.removeEventListener('abort', cut);
      line.onopen = null;
      line.onerror = null;
      line.onclose = null;
      line.onmessage = null;
      try {
        line.close();
      } catch {
        // already closed
      }
    };
    const end = (error?: unknown): void => {
      if (over) return;
      over = true;
      cleanup();
      if (error === undefined && parts.length > 0) resolve(Buffer.concat(parts));
      else if (error !== undefined) reject(error instanceof Error ? error : new VoiceFault(undefined, 'connection closed'));
      else reject(new VoiceFault(undefined, 'no audio in the reply'));
    };
    const cut = (): void => {
      const reason: unknown = signal.reason;
      end(reason instanceof Error ? reason : new VoiceFault(undefined, 'cancelled'));
    };
    if (signal.aborted) {
      cut();
      return;
    }
    signal.addEventListener('abort', cut, { once: true });
    line.onopen = () => {
      if (over) return;
      try {
        for (const one of first) line.send(one);
      } catch {
        end(new VoiceFault(undefined, 'failed to send voice request'));
      }
    };
    line.onerror = () => end(new VoiceFault(undefined, 'the connection was refused. Check the keys'));
    line.onclose = () => end(new VoiceFault(undefined, 'the connection closed early'));
    line.onmessage = ({ data }: MessageEvent) => {
      if (over) return;
      if (typeof data !== 'string') {
        if (binary) {
          if (data instanceof ArrayBuffer) parts.push(Buffer.from(data));
          else if (ArrayBuffer.isView(data)) parts.push(Buffer.from(data.buffer, data.byteOffset, data.byteLength));
          else if (data && typeof (data as Blob).arrayBuffer === 'function') {
            void (data as Blob).arrayBuffer().then((buf) => {
              if (!over) parts.push(Buffer.from(buf));
            }).catch(() => undefined);
          }
        }
        return;
      }
      let message: unknown;
      try {
        message = JSON.parse(data) as unknown;
      } catch {
        return;
      }
      let heard: Heard;
      try {
        heard = hear(message);
      } catch {
        end(new VoiceFault(undefined, 'failed to parse voice reply'));
        return;
      }
      const { sound, done, fault, send = [] } = heard;
      if (fault !== undefined) {
        end(new VoiceFault(undefined, (reasonIn(fault) ?? 'failed').slice(0, 200)));
        return;
      }
      if (sound && sound.length > 0) parts.push(sound);
      try {
        for (const one of send) line.send(one);
      } catch {
        end(new VoiceFault(undefined, 'failed to continue voice request'));
        return;
      }
      if (done) end();
    };
  });
}
