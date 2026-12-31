export const GRIND_ERROR_CODES = [
  'validation',
  'not_found',
  'conflict',
  'revision_conflict',
  'cancelled',
  'timeout',
  'unauthorized',
  'permission_denied',
  'agent_unavailable',
  'agent_crashed',
  'unsupported_capability',
  'protocol',
  'storage',
  'service_unavailable',
  'internal',
] as const;

export type GrindErrorCode = (typeof GRIND_ERROR_CODES)[number];

export interface GrindErrorOptions {
  readonly cause?: unknown;
  readonly details?: Readonly<Record<string, unknown>>;
}

export class GrindError extends Error {
  readonly code: GrindErrorCode;
  readonly details: Readonly<Record<string, unknown>> | undefined;

  constructor(code: GrindErrorCode, message: string, options: GrindErrorOptions = {}) {
    super(message, options.cause !== undefined ? { cause: options.cause } : undefined);
    this.name = 'GrindError';
    this.code = code;
    this.details = options.details;
  }

  static is(value: unknown): value is GrindError {
    return value instanceof GrindError;
  }
}

export interface SerializedGrindError {
  readonly code: GrindErrorCode;
  readonly message: string;
}

export function isAbortError(error: unknown): boolean {
  return (
    (error instanceof GrindError && error.code === 'cancelled') ||
    (typeof error === 'object' && error !== null && 'name' in error && (error as { name?: unknown }).name === 'AbortError')
  );
}

export function toGrindError(error: unknown, fallbackCode: GrindErrorCode = 'internal'): GrindError {
  if (error instanceof GrindError) return error;
  if (isAbortError(error)) return new GrindError('cancelled', '操作已取消', { cause: error });
  if (error instanceof Error) return new GrindError(fallbackCode, error.message, { cause: error });
  return new GrindError(fallbackCode, String(error));
}

export function serializeGrindError(error: unknown): SerializedGrindError {
  const normalized = toGrindError(error);
  return { code: normalized.code, message: normalized.message };
}
