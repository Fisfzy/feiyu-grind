import { requestUrl } from 'obsidian';

import { GrindError } from '../../contracts/errors';
import { OCR_SYSTEM_PROMPT, seenIn } from '../../core/documents/ocrText';
import { cancelTimer, scheduleTimer } from '../../core/documents/timers';
import type { ModelOcrChoices, ModelOcrPort, ModelSeen } from '../../core/documents/types';
import { OcrReadError } from '../../core/documents/types';
import type { Reader } from '../../core/model/book/types';

export interface VisionCompletionInput {
  readonly reader: Reader;
  readonly systemPrompt: string;
  readonly userText: string;
  readonly imagePng: Uint8Array;
  readonly signal: AbortSignal;
}

/** Adapter for ACP-session or custom vision callers. Returns model text; seenIn parses turn + lines. */
export function modelOcrFromCompletion(
  complete: (input: VisionCompletionInput) => Promise<string | { readonly text: string }>,
  options: { readonly choices?: () => Promise<ModelOcrChoices>; readonly supportsImage?: (reader: Reader) => Promise<boolean> } = {},
): ModelOcrPort {
  return {
    choices: options.choices ?? (async () => ({ others: [] })),
    ...(options.supportsImage ? { supportsImage: options.supportsImage } : {}),
    readPage: async (reader, png, page, signal): Promise<ModelSeen> => {
      const raw = await complete({
        reader,
        systemPrompt: OCR_SYSTEM_PROMPT,
        userText: `Page ${String(page.no)} of ${String(page.of)} of ${JSON.stringify(page.name)}.`,
        imagePng: png,
        signal,
      });
      const text = typeof raw === 'string' ? raw : raw.text;
      return seenIn(text);
    },
  };
}

export interface OpenAiVisionOcrOptions {
  readonly baseUrl: string;
  readonly resolveApiKey: () => Promise<string | undefined> | string | undefined;
  readonly choices?: () => Promise<ModelOcrChoices>;
  readonly maxTokens?: number;
}

const MOST_TOKENS = 12_000;

/**
 * OpenAI-compatible vision OCR client using Obsidian requestUrl (never native fetch).
 * API key is read into memory only for the request header and never logged or written to Vault.
 */
export function createOpenAiVisionOcr(options: OpenAiVisionOcrOptions): ModelOcrPort {
  const endpoint = `${options.baseUrl.replace(/\/+$/, '')}/chat/completions`;
  return {
    choices: options.choices ?? (async () => ({ others: [] })),
    readPage: async (reader, png, page, signal) => {
      if (signal.aborted) throw new GrindError('cancelled', '操作已取消');
      const apiKey = await options.resolveApiKey();
      if (!apiKey) throw new OcrReadError('no-key', 'missing API key');

      const body = JSON.stringify({
        model: reader.model,
        max_tokens: Math.min(MOST_TOKENS, options.maxTokens ?? MOST_TOKENS),
        temperature: 0,
        messages: [
          { role: 'system', content: OCR_SYSTEM_PROMPT },
          {
            role: 'user',
            content: [
              { type: 'text', text: `Page ${String(page.no)} of ${String(page.of)} of ${JSON.stringify(page.name)}.` },
              { type: 'image_url', image_url: { url: `data:image/png;base64,${Buffer.from(png).toString('base64')}` } },
            ],
          },
        ],
      });

      let timer: ReturnType<typeof scheduleTimer> | undefined;
      let onAbort: (() => void) | undefined;
      const abortRace = new Promise<never>((_, reject) => {
        onAbort = (): void => reject(new GrindError('cancelled', '操作已取消'));
        if (signal.aborted) onAbort();
        else signal.addEventListener('abort', onAbort, { once: true });
      });
      const timeoutRace = new Promise<never>((_, reject) => {
        timer = scheduleTimer(() => reject(new OcrReadError('failed', 'vision model timeout')), 100_000);
      });

      let response;
      try {
        response = await Promise.race([
          requestUrl({
            url: endpoint,
            method: 'POST',
            contentType: 'application/json',
            headers: { Authorization: `Bearer ${apiKey}` },
            body,
            throw: false,
          }),
          abortRace,
          timeoutRace,
        ]);
      } catch (error) {
        if (timer) cancelTimer(timer);
        if (onAbort) signal.removeEventListener('abort', onAbort);
        if (error instanceof OcrReadError || GrindError.is(error)) throw error;
        throw new OcrReadError('failed', 'vision request failed');
      }
      if (timer) cancelTimer(timer);
      if (onAbort) signal.removeEventListener('abort', onAbort);
      if (response.status === 401 || response.status === 403) throw new OcrReadError('no-key');
      if (response.status === 402) throw new OcrReadError('no-balance');
      if (response.status === 429) throw new OcrReadError('busy');
      if (response.status === 400 || response.status === 404 || response.status === 422) {
        if (/image|vision|modality|multimodal/i.test(response.text.slice(0, 2000))) throw new OcrReadError('cannot-see');
      }
      if (response.status >= 400) throw new OcrReadError('failed');

      let parsed: unknown;
      try {
        parsed = JSON.parse(response.text);
      } catch {
        throw new OcrReadError('failed', 'invalid model JSON');
      }
      const choice = (parsed as { choices?: { message?: { content?: unknown } }[] } | null)?.choices?.[0];
      const content = choice?.message?.content;
      const text = typeof content === 'string' ? content : Array.isArray(content)
        ? content.map((part) => { const t = part && typeof part === 'object' && 'text' in part ? (part as { text?: unknown }).text : undefined; return typeof t === 'string' ? t : ''; }).join('\n')
        : '';
      if (!text) throw new OcrReadError('failed', 'empty model reply');
      return seenIn(text);
    },
  };
}
