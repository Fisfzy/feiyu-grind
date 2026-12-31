import { createMockApp } from '@test/obsidian/app';
import { Component as MockComponent } from '@test/obsidian/mock';
import type { App, Component } from 'obsidian';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { createMarkdownRenderer, MarkdownView } from '@/views/shared/markdown';

const { nativeRender } = vi.hoisted(() => ({ nativeRender: vi.fn() }));

vi.mock('obsidian', async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown>>();
  return {
    ...actual,
    MarkdownRenderer: {
      render: nativeRender,
    },
  };
});

describe('native MarkdownRenderer delegation', () => {
  beforeEach(() => {
    nativeRender.mockReset();
  });

  it('calls MarkdownRenderer.render(app, markdown, el, sourcePath, component) with a Component owner', async () => {
    const app = createMockApp();
    const owner = new MockComponent() as unknown as Component;
    const render = createMarkdownRenderer({ app, component: owner });
    const host = document.createElement('div');
    nativeRender.mockImplementation(async (_app: App, markdown: string, el: HTMLElement) => {
      const strong = document.createElement('strong');
      strong.textContent = markdown.toUpperCase();
      el.appendChild(strong);
      return undefined;
    });

    await render('hello world', host, 'notes/lesson.md');
    expect(nativeRender).toHaveBeenCalledTimes(1);
    const call = nativeRender.mock.calls[0]!;
    expect(call[0]).toBe(app);
    expect(call[1]).toBe('hello world');
    expect(call[2]).toBe(host);
    expect(call[3]).toBe('notes/lesson.md');
    expect(typeof (call[4] as Component).unload).toBe('function');
    expect(host.textContent).toBe('HELLO WORLD');

    const container = document.createElement('div');
    const view = new MarkdownView(container, app);
    await view.render('second block', 'notes/two.md');
    expect(nativeRender).toHaveBeenCalledTimes(2);
    expect(view.el.textContent).toBe('SECOND BLOCK');
    view.unload();
  });
});
