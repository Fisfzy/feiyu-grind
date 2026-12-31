import { RequestError } from '@agentclientprotocol/sdk';

import type { GrindErrorCode } from '@/contracts/errors';
import { GrindError } from '@/contracts/errors';
import { redactText } from '@/contracts/logger';

export function withDeadline<T>(work: Promise<T>, timeoutMs: number, message: string, onTimeout?: () => void): Promise<T> {
  work.catch(() => undefined);
  if (timeoutMs <= 0) return work;
  return new Promise<T>((resolve, reject) => {
    const timer = window.setTimeout(() => {
      try {
        onTimeout?.();
      } catch {
        // Timeout cleanup is best effort.
      }
      reject(new GrindError('timeout', message));
    }, timeoutMs);
    work.then(
      (value) => {
        window.clearTimeout(timer);
        resolve(value);
      },
      (error: unknown) => {
        window.clearTimeout(timer);
        reject(error instanceof Error ? error : new GrindError('internal', typeof error === 'string' ? error : 'ACP request failed'));
      },
    );
  });
}

export function delay(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, Math.max(0, ms)));
}

export function mapACPError(error: unknown, fallbackCode: GrindErrorCode = 'protocol'): GrindError {
  if (GrindError.is(error)) return error;
  if (error instanceof RequestError) {
    const code = error.code;
    const rawMessage = error.message;
    const message = redactText(rawMessage);
    if (code === -32800) return new GrindError('cancelled', message, { cause: error });
    if (code === -32601) return new GrindError('unsupported_capability', message, { cause: error });
    if (code === -32602) return new GrindError('validation', message, { cause: error });
    if (code === -32000) return new GrindError('unauthorized', message, { cause: error });
    if (code === -32002) return new GrindError('not_found', message, { cause: error });
  }
  if (isErrorLike(error) && error.name === 'AbortError') {
    return new GrindError('cancelled', '操作已取消', { cause: error });
  }
  const message = redactText(error instanceof Error ? error.message : typeof error === 'string' ? error : 'ACP request failed');
  return new GrindError(fallbackCode, message || 'ACP request failed', { cause: error });
}

function isErrorLike(value: unknown): value is { name: string; code?: number; message?: unknown } {
  return typeof value === 'object' && value !== null;
}

export function isMethodUnsupported(error: unknown): boolean {
  return (GrindError.is(error) && (error.code === 'unsupported_capability' || error.code === 'not_found')) ||
    (error instanceof RequestError && (error.code === -32601 || error.code === -32002));
}

export function cancelledPermissionResponse() {
  return { outcome: { outcome: 'cancelled' as const } };
}
