import { describe, expect, it, vi } from 'vitest';

import { GrindEventBus } from '@/app/GrindEvents';
import { asCourseId } from '@/contracts/ids';
import { createLogger, MemoryLogSink } from '@/contracts/logger';

describe('GrindEventBus', () => {
  it('delivers typed payloads and supports idempotent unsubscribe and off', () => {
    const bus = new GrindEventBus();
    const courseId = asCourseId('c1');
    const fn = vi.fn();
    const other = vi.fn();
    const sub = bus.on('course:updated', fn);
    bus.on('course:updated', other);

    bus.emit('course:updated', { courseId, revision: 2, source: 'tool' });
    expect(fn).toHaveBeenCalledTimes(1);
    expect(fn).toHaveBeenCalledWith({ courseId, revision: 2, source: 'tool' });
    expect(bus.listenerCount('course:updated')).toBe(2);

    sub.unsubscribe();
    sub.unsubscribe();
    expect(bus.listenerCount('course:updated')).toBe(1);
    bus.off('course:updated', other);
    expect(bus.listenerCount('course:updated')).toBe(0);
  });

  it('runs once listeners once even on re-entrant emit', () => {
    const bus = new GrindEventBus();
    const seen: number[] = [];
    bus.once('recall:updated', (payload) => {
      seen.push(payload.revision ?? 0);
      if (payload.revision === 1) bus.emit('recall:updated', { revision: 2 });
    });
    bus.emit('recall:updated', { revision: 1 });
    bus.emit('recall:updated', { revision: 3 });
    expect(seen).toEqual([1]);
  });

  it('isolates throwing listeners, logs redacted diagnostics and continues', () => {
    const sink = new MemoryLogSink();
    const bus = new GrindEventBus(createLogger(sink.push));
    const healthy = vi.fn();
    bus.on('course:created', () => {
      throw new Error('listener boom token=supersecret123');
    });
    bus.on('course:created', healthy);
    bus.emit('course:created', { courseId: asCourseId('c2'), revision: 1 });
    expect(healthy).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(sink.records())).not.toContain('supersecret123');
  });

  it('clears all subscriptions via clear()', () => {
    const bus = new GrindEventBus();
    bus.on('course:deleted', () => undefined);
    bus.on('settings:changed', () => undefined);
    expect(bus.listenerCount()).toBe(2);
    bus.clear();
    expect(bus.listenerCount()).toBe(0);
  });
});
