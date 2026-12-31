import { describe, expect, it } from 'vitest';

import { GrindError, serializeGrindError, toGrindError } from '@/contracts/errors';
import { createLogger, MemoryLogSink, redactText } from '@/contracts/logger';

describe('error and logging contracts', () => {
  it('normalizes unknown errors and aborts to GrindError codes', () => {
    const abort = new DOMException('aborted', 'AbortError');
    expect(toGrindError(abort).code).toBe('cancelled');
    expect(toGrindError(new Error('boom'), 'storage')).toMatchObject({ code: 'storage', message: 'boom' });
    expect(toGrindError('plain string').code).toBe('internal');
    const conflict = new GrindError('revision_conflict', 'stale', { details: { expected: 1, actual: 2 } });
    expect(serializeGrindError(conflict)).toEqual({ code: 'revision_conflict', message: 'stale' });
  });

  it('redacts API keys, bearer tokens, route credentials and nested context secrets', () => {
    const sink = new MemoryLogSink(10);
    const logger = createLogger(sink.push, 'acp').child('mcp');
    const secret = 'sk-1234567890abcdefSECRET';
    logger.error(`Failed with ${secret} and Authorization: Bearer tok_live_abcdef123`, {
      apiKey: secret,
      mcpToken: 'route-credential-999',
      authorization: 'Bearer another_secret_token',
      nested: { token: 'inner-token-123' },
      err: new Error(`connect failed for token=secret_value_777`),
    });
    const records = sink.records();
    expect(records).toHaveLength(1);
    expect(records[0]?.scope).toBe('acp:mcp');
    const serialized = JSON.stringify(records);
    for (const leaked of [secret, 'tok_live_abcdef123', 'route-credential-999', 'another_secret_token', 'inner-token-123', 'secret_value_777']) {
      expect(serialized).not.toContain(leaked);
    }
    expect(serialized).toContain('[REDACTED]');
  });

  it('bounds memory sink capacity and supports clear', () => {
    const sink = new MemoryLogSink(2);
    const logger = createLogger(sink.push);
    logger.info('one');
    logger.info('two');
    logger.info('three');
    expect(sink.records().map((r) => r.message)).toEqual(['two', 'three']);
    sink.clear();
    expect(sink.records()).toHaveLength(0);
    expect(redactText('sk-abcdefgh1234')).toBe('[REDACTED]');
  });
});
