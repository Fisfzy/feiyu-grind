export type LogLevel = 'debug' | 'info' | 'warn' | 'error';
export type LogContext = Readonly<Record<string, unknown>>;

export interface LogRecord {
  readonly level: LogLevel;
  readonly scope: string;
  readonly message: string;
  readonly context?: LogContext;
  readonly timestamp: string;
}

export interface Logger {
  debug(message: string, context?: LogContext): void;
  info(message: string, context?: LogContext): void;
  warn(message: string, context?: LogContext): void;
  error(message: string, context?: LogContext): void;
  child(scope: string): Logger;
}

export type LogSink = (record: LogRecord) => void;

const SENSITIVE_KEY_PATTERN = /api[_-]?key|token|secret|authorization|password|credential|private[_-]?key|cookie/i;

export function redactText(text: string): string {
  return text
    .replace(/\bsk-[A-Za-z0-9_-]{8,}\b/g, '[REDACTED]')
    .replace(/\bBearer\s+[A-Za-z0-9._~+/=-]+/gi, 'Bearer [REDACTED]')
    .replace(
      /(api[_-]?key|token|secret|authorization|password)("?\s*[:=]\s*"?)([^\s",}]+)/gi,
      (_match, key: string, prefix: string) => `${key}${prefix}[REDACTED]`,
    );
}

function redactValue(value: unknown, depth: number): unknown {
  if (typeof value === 'string') return redactText(value);
  if (value instanceof Error) return { name: value.name, message: redactText(value.message) };
  if (depth <= 0 || value === null || typeof value !== 'object') return value;
  if (Array.isArray(value)) return value.map((item) => redactValue(item, depth - 1));
  const out: Record<string, unknown> = {};
  for (const [key, entry] of Object.entries(value)) {
    out[key] = SENSITIVE_KEY_PATTERN.test(key) ? '[REDACTED]' : redactValue(entry, depth - 1);
  }
  return out;
}

export function redactContext(context: LogContext | undefined): LogContext | undefined {
  if (!context) return undefined;
  return redactValue(context, 4) as Record<string, unknown>;
}

export class MemoryLogSink {
  private readonly buffer: LogRecord[] = [];

  constructor(readonly capacity: number = 200) {}

  readonly push: LogSink = (record) => {
    this.buffer.push(record);
    if (this.buffer.length > this.capacity) this.buffer.splice(0, this.buffer.length - this.capacity);
  };

  records(): readonly LogRecord[] {
    return [...this.buffer];
  }

  clear(): void {
    this.buffer.length = 0;
  }
}

const NOOP_SINK: LogSink = () => {};

function createScopedLogger(sink: LogSink, scope: string): Logger {
  const log = (level: LogLevel, message: string, context?: LogContext): void => {
    const redacted = redactContext(context);
    sink({
      level,
      scope,
      message: redactText(message),
      ...(redacted !== undefined ? { context: redacted } : {}),
      timestamp: new Date().toISOString(),
    });
  };
  return {
    debug: (message, context) => log('debug', message, context),
    info: (message, context) => log('info', message, context),
    warn: (message, context) => log('warn', message, context),
    error: (message, context) => log('error', message, context),
    child: (childScope) => createScopedLogger(sink, scope ? `${scope}:${childScope}` : childScope),
  };
}

export function createLogger(sink: LogSink = NOOP_SINK, scope = 'plugin'): Logger {
  return createScopedLogger(sink, scope);
}
