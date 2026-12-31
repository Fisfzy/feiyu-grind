import { requestUrl } from 'obsidian';

import { raceAbort } from './timeout';

export interface RawHttpRequest {
  readonly url: string;
  readonly method: 'GET' | 'POST';
  readonly headers?: Readonly<Record<string, string>>;
  readonly body?: string;
  readonly contentType?: string;
  readonly timeoutMs: number;
  readonly signal: AbortSignal;
}

export interface RawHttpResponse {
  readonly status: number;
  readonly headers: Readonly<Record<string, string>>;
  readonly bytes: Uint8Array;
}

export type RawSend = (request: RawHttpRequest) => Promise<RawHttpResponse>;

export function lowerHeaders(headers: Readonly<Record<string, string>> | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(headers ?? {})) out[key.toLowerCase()] = value;
  return out;
}

export const requestUrlSend: RawSend = async (request) => {
  const signal = AbortSignal.any([request.signal, AbortSignal.timeout(request.timeoutMs)]);
  signal.throwIfAborted();
  const response = await raceAbort(
    requestUrl({
      url: request.url,
      method: request.method,
      throw: false,
      ...(request.headers ? { headers: { ...request.headers } } : {}),
      ...(request.body !== undefined ? { body: request.body } : {}),
      ...(request.contentType ? { contentType: request.contentType } : {}),
    }),
    signal,
  );
  const headers = lowerHeaders(response.headers);
  const bytes = new Uint8Array(response.arrayBuffer);
  return { status: response.status, headers, bytes };
};
