export type SpeechProblem =
  | 'no-account'
  | 'no-balance'
  | 'busy'
  | 'offline'
  | 'failed'
  | 'not-configured'
  | 'timeout'
  | 'cancelled';

export class SpeechError extends Error {
  readonly detail: string | undefined;

  constructor(readonly code: SpeechProblem, detail?: string) {
    super(detail ? `${code}: ${detail}` : code);
    this.name = 'SpeechError';
    this.detail = detail;
  }
}

export type HearProblem =
  | 'no-account'
  | 'no-balance'
  | 'busy'
  | 'bad-audio'
  | 'too-long'
  | 'failed'
  | 'timeout'
  | 'cancelled'
  | 'unprepared'
  | 'denied'
  | 'no-mic';

export class HearError extends Error {
  constructor(readonly code: HearProblem, message?: string) {
    super(message ? `${code}: ${message}` : code);
    this.name = 'HearError';
  }
}

export type PackProblem =
  | 'broken-pack'
  | 'no-reference'
  | 'no-line'
  | 'pack-too-big'
  | 'unsafe-weights'
  | 'not-reviewed'
  | 'mismatch'
  | 'cancelled'
  | 'download-failed';

export class PackError extends Error {
  constructor(readonly code: PackProblem, message?: string) {
    super(message ? `${code}: ${message}` : code);
    this.name = 'PackError';
  }
}

export type GptSovitsProblem = 'not-configured' | 'offline' | 'busy' | 'failed' | 'timeout' | 'cancelled';

export class GptSovitsError extends Error {
  constructor(readonly code: GptSovitsProblem, message?: string) {
    super(message ?? code);
    this.name = 'GptSovitsError';
  }
}

export function redactSecrets(text: string, secrets: readonly (string | undefined)[]): string {
  let out = text.replace(/(authorization\s*[:=]\s*bearer\s+)[^\s,;"']+/gi, '$1***');
  for (const secret of secrets) {
    if (secret && secret.length >= 4) out = out.split(secret).join('***');
  }
  return out.slice(0, 300);
}

export function isAbortReason(error: unknown): boolean {
  return (
    (error instanceof Error && (error.name === 'AbortError' || error.message.startsWith('cancelled'))) ||
    (typeof error === 'object' && error !== null && 'name' in error && (error as { name?: unknown }).name === 'AbortError')
  );
}
