import { requestUrl } from 'obsidian';

import { SpeechError } from './errors';

export interface VoiceHttpRequest {
  readonly url: string;
  readonly method?: string;
  readonly headers?: Readonly<Record<string, string>>;
  readonly body?: string | ArrayBuffer;
  readonly timeoutMs: number;
  readonly signal?: AbortSignal | undefined;
}

export interface VoiceHttpResponse {
  readonly status: number;
  readonly headers: Readonly<Record<string, string>>;
  readonly arrayBuffer: ArrayBuffer;
  readonly text: string;
  readonly json: unknown;
}

export type VoiceTransport = (request: VoiceHttpRequest) => Promise<VoiceHttpResponse>;

export function headerValue(headers: Readonly<Record<string, string>>, name: string): string | undefined {
  const lower = name.toLowerCase();
  for (const [key, value] of Object.entries(headers)) {
    if (key.toLowerCase() === lower) return value;
  }
  return undefined;
}

/**
 * Obsidian `requestUrl` does not take an AbortSignal, so timeout and caller cancellation
 * race the request promise. Late results are discarded and never surface as unhandled rejections.
 */
export const requestUrlTransport: VoiceTransport = async (req) => {
  if (req.signal?.aborted) throw new SpeechError('cancelled');
  const headers: Record<string, string> = {};
  let contentType: string | undefined;
  if (req.headers) {
    for (const [key, value] of Object.entries(req.headers)) {
      if (key.toLowerCase() === 'content-type') contentType = value;
      else headers[key] = value;
    }
  }
  const init: Parameters<typeof requestUrl>[0] = {
    url: req.url,
    method: req.method ?? 'GET',
    throw: false,
    ...(Object.keys(headers).length > 0 ? { headers } : {}),
    ...(req.body !== undefined ? { body: req.body } : {}),
    ...(contentType ? { contentType } : {}),
  };

  let timer: number | undefined;
  let onAbort: (() => void) | undefined;
  const guard = new Promise<never>((_, reject) => {
    timer = window.setTimeout(() => reject(new SpeechError('timeout')), req.timeoutMs);
    if (req.signal) {
      onAbort = () => reject(new SpeechError('cancelled'));
      req.signal.addEventListener('abort', onAbort, { once: true });
    }
  });

  try {
    const call = requestUrl(init).then((res) => ({
      status: res.status,
      headers: res.headers ?? {},
      arrayBuffer: res.arrayBuffer,
      get text(): string {
        try {
          const text = res.text;
          if (typeof text === 'string') return text;
        } catch {
          // Obsidian throws when reading `text` on non-text binary responses.
        }
        return res.arrayBuffer.byteLength > 0 ? new TextDecoder().decode(res.arrayBuffer) : '';
      },
      // Obsidian parses JSON in a throwing getter, including for audio and ZIP downloads.
      get json(): unknown {
        try {
          return res.json as unknown;
        } catch {
          return undefined;
        }
      },
    }));
    const raced = await Promise.race([call, guard]);
    if (req.signal?.aborted) throw new SpeechError('cancelled');
    return raced;
  } finally {
    if (timer !== undefined) window.clearTimeout(timer);
    if (onAbort && req.signal) req.signal.removeEventListener('abort', onAbort);
  }
};

export function combinedSignal(parent: AbortSignal | undefined, timeoutMs: number): { signal: AbortSignal; done: () => void } {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(new Error('timeout')), timeoutMs);
  const onAbort = (): void => controller.abort(parent?.reason);
  parent?.addEventListener('abort', onAbort, { once: true });
  if (parent?.aborted) controller.abort(parent.reason);
  return {
    signal: controller.signal,
    done: () => {
      window.clearTimeout(timer);
      parent?.removeEventListener('abort', onAbort);
    },
  };
}

export function sleepWithSignal(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new SpeechError('cancelled'));
      return;
    }
    const timer = window.setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = (): void => {
      window.clearTimeout(timer);
      reject(new SpeechError('cancelled'));
    };
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}
