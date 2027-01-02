import { z } from 'zod';

import { SECRET_STORAGE_KEYS } from '../../contracts/settings';
import type { Ask } from './materials';
import { type RawSend, requestUrlSend } from './request';

export type WebTrouble = 'no-key' | 'no-balance' | 'busy' | 'refused' | 'failed';

export class DeepSeekError extends Error {
  constructor(readonly code: WebTrouble) {
    super(code);
    this.name = 'DeepSeekError';
  }
}

export interface Hit {
  readonly title: string;
  readonly url: string;
  readonly about: string;
  readonly text: string;
  readonly date?: string | undefined;
}

export interface DeepSeekWeb {
  readonly ask?: Ask;
  ready(): Promise<boolean>;
  search(query: string, signal: AbortSignal): Promise<Hit[]>;
  read(url: string, signal: AbortSignal): Promise<{ readonly title: string; readonly text: string }>;
}

export interface SecretReader {
  getSecret(id: string): string | null;
}

export interface DeepSeekWebOptions {
  readonly secretStorage?: SecretReader | undefined;
  readonly secretId?: string | undefined;
  readonly getApiKey?: (() => string | null | undefined) | undefined;
  readonly send?: RawSend | undefined;
  /** Only set when the user has selected a DeepSeek chat model for ranking. */
  readonly materialsModel?: () => string | undefined;
}

const API_BASE = 'https://api.deepseek.com';
const PATIENCE = 30_000;
const MOST_BYTES = 12 * 1024 * 1024;
const COUNT = 10;

const Found = z.object({
  results: z.array(
    z.object({
      title: z.string(),
      url: z.string(),
      snippet: z.string().catch(''),
      summary: z.string().catch(''),
      content: z.string().catch(''),
      date: z.string().nullable().catch(null),
    }),
  ),
});
const Read = z.object({ title: z.string().catch(''), content: z.string() });

const troubleOf = (status: number): WebTrouble =>
  status === 401
    ? 'no-key'
    : status === 402
      ? 'no-balance'
      : status === 429 || status === 503
        ? 'busy'
        : status === 400 || status === 403 || status === 404
          ? 'refused'
          : 'failed';

/**
 * Direct DeepSeek web search / page fetch billed to the learner's own API key in SecretStorage.
 * Called only after explicit user confirmation in the service/view layer.
 * - Fixed `https://api.deepseek.com` endpoints so Authorization never leaves DeepSeek.
 * - Only the visible query or URL is sent; never `ori_question` or raw course context.
 * - Key is read per call into a local variable and never written to errors, logs or caches.
 */
export function createDeepSeekWeb(options: DeepSeekWebOptions = {}): DeepSeekWeb {
  const send = options.send ?? requestUrlSend;
  const secretId = options.secretId ?? SECRET_STORAGE_KEYS.deepseekApiKey;
  const apiKey = (): string | undefined => {
    try {
      const raw = options.getApiKey ? options.getApiKey() : options.secretStorage?.getSecret(secretId);
      const key = typeof raw === 'string' ? raw.trim() : '';
      return key.length > 0 ? key : undefined;
    } catch {
      return undefined;
    }
  };

  async function ask<T>(path: 'search' | 'fetch' | 'chat/completions', body: object, shape: z.ZodType<T>, outer: AbortSignal): Promise<T> {
    const key = apiKey();
    if (!key) throw new DeepSeekError('no-key');
    const signal = AbortSignal.any([outer, AbortSignal.timeout(PATIENCE)]);
    let bytes: Uint8Array;
    let status: number;
    try {
      const response = await send({
        url: path === 'chat/completions' ? `${API_BASE}/chat/completions` : `${API_BASE}/v1/tools/${path}`,
        method: 'POST',
        headers: {
          authorization: `Bearer ${key}`,
          'content-type': 'application/json',
          accept: 'application/json',
          'user-agent': 'dsh-grind',
        },
        body: JSON.stringify(body),
        contentType: 'application/json',
        timeoutMs: PATIENCE,
        signal,
      });
      status = response.status;
      bytes = response.bytes;
    } catch (error) {
      if (outer.aborted) throw new DeepSeekError('failed');
      if (error instanceof DeepSeekError) throw error;
      throw new DeepSeekError('failed');
    }
    if (status < 200 || status >= 300) throw new DeepSeekError(troubleOf(status));
    if (bytes.byteLength > MOST_BYTES) throw new DeepSeekError('failed');
    try {
      const text = new TextDecoder('utf-8').decode(bytes);
      return shape.parse(JSON.parse(text));
    } catch {
      throw new DeepSeekError('failed');
    }
  }

  const choose: Ask = async (system, asked, signal) => {
    const model = options.materialsModel?.();
    if (!model) throw new DeepSeekError('failed');
    const reply = await ask('chat/completions', {
      model,
      messages: [{ role: 'system', content: system }, { role: 'user', content: asked }],
      max_tokens: 4000,
    }, z.object({ choices: z.array(z.object({ message: z.object({ content: z.string() }) })).nonempty() }), signal);
    return reply.choices[0]!.message.content;
  };

  return {
    ...(options.materialsModel ? { ask: choose } : {}),
    async ready() {
      return apiKey() !== undefined;
    },
    async search(query, signal) {
      const { results } = await ask('search', { type: 'text', query, count: COUNT, need_content: true }, Found, signal);
      return results.flatMap(({ title, url, snippet, summary, content, date }) =>
        /^https?:\/\//i.test(url)
          ? [{ title: title.trim() || url, url: url.replace(/#\d+$/, ''), about: (snippet || summary).trim(), text: content, ...(date ? { date } : {}) }]
          : [],
      );
    },
    async read(url, signal) {
      const { title, content } = await ask('fetch', { url }, Read, signal);
      return { title: title.trim(), text: content };
    },
  };
}
