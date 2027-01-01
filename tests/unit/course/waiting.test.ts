import { Component } from 'obsidian';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { asCourseId } from '@/contracts/ids';
import { endWait, waitingTimer } from '@/views/course/waiting';

const courseId = asCourseId('waiting-test');
const model = { courseId, phase: 'planning', kind: 'short', locale: 'zh', lessons: [], roundsTold: [] } as const;

afterEach(() => {
  endWait(courseId);
  vi.useRealTimers();
});

describe('time spent waiting for a course', () => {
  it('resumes the same wait after navigation, resets on failure and stops its interval on unload', () => {
    vi.useFakeTimers();
    const first = new Component();
    first.load();
    const host = document.createElement('div');
    waitingTimer(host, first, model);
    vi.advanceTimersByTime(31_000);
    expect(host.querySelector('[role="timer"]')?.textContent).toContain('0分31秒');
    first.unload();
    expect(vi.getTimerCount()).toBe(0);
    vi.advanceTimersByTime(35_000);
    const next = new Component();
    next.load();
    const restored = document.createElement('div');
    const restart = waitingTimer(restored, next, model);
    expect(restored.textContent).toContain('1分6秒');
    restored.dataset.state = 'error';
    vi.advanceTimersByTime(1000);
    expect(restored.textContent).toBe('');
    restored.dataset.state = 'running';
    restart();
    vi.advanceTimersByTime(5000);
    expect(restored.textContent).toContain('0分5秒');
    next.unload();
    expect(vi.getTimerCount()).toBe(0);
  });
});
