import { afterEach, expect, it, vi } from 'vitest';

import { printHtmlInHiddenFrame } from '@/views/share/print';

const notice = vi.hoisted(() => vi.fn());
vi.mock('obsidian', () => ({ Notice: class { constructor(message: string) { notice(message); } } }));

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
  document.body.replaceChildren();
});

it('prints off-screen in a same-origin script-free frame and removes it after printing', async () => {
  vi.useFakeTimers();
  const { iframe, dispose } = printHtmlInHiddenFrame('<p>Lesson</p>', document);
  expect(iframe.hidden).toBe(false);
  expect(iframe.style.position).toBe('fixed');
  expect(iframe.style.left).toBe('-9999px');
  expect(iframe.getAttribute('sandbox')).toContain('allow-same-origin');
  expect(iframe.getAttribute('sandbox')).not.toContain('allow-scripts');
  const frame = iframe.contentWindow!;
  const print = vi.spyOn(frame, 'print').mockImplementation(() => undefined);
  iframe.dispatchEvent(new Event('load'));
  await vi.advanceTimersByTimeAsync(1);
  expect(print).toHaveBeenCalledOnce();
  frame.dispatchEvent(new Event('afterprint'));
  expect(iframe.isConnected).toBe(false);
  dispose();
  expect(vi.getTimerCount()).toBe(0);
});

it('surfaces a failed print call and releases the frame', async () => {
  vi.useFakeTimers();
  const { iframe } = printHtmlInHiddenFrame('<p>Lesson</p>', document);
  vi.spyOn(iframe.contentWindow!, 'print').mockImplementation(() => { throw new Error('printer unavailable'); });
  iframe.dispatchEvent(new Event('load'));
  await vi.advanceTimersByTimeAsync(1);
  expect(notice).toHaveBeenCalledWith(expect.stringContaining('printer unavailable'));
  expect(iframe.isConnected).toBe(false);
});
