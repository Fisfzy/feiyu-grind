import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { createMockApp } from '@test/obsidian/app';
import { Component as MockComponent } from '@test/obsidian/mock';
import type { Component } from 'obsidian';
import { describe, expect, it, vi } from 'vitest';

import { GrindError } from '@/contracts/errors';
import {
  createI18n,
  createMarkdownRenderer,
  createShellControls,
  MarkdownView,
  SHELL_MESSAGES,
} from '@/views/shared';
import { createDiv } from '@/views/shared/dom';
import { AsyncBoundary } from '@/views/shared/states';

function debugOf(target: object): { loaded: boolean; children: number; cleanups: number; intervals: number; domListeners: number; eventRefs: number } {
  return (target as unknown as { debugState(): ReturnType<typeof debugOf> }).debugState();
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe('shared i18n', () => {
  it('keeps zh and en catalogs in sync with interpolation and locale subscriptions', () => {
    const zhKeys = Object.keys(SHELL_MESSAGES.zh).sort();
    const enKeys = Object.keys(SHELL_MESSAGES.en).sort();
    expect(zhKeys.length).toBeGreaterThan(40);
    expect(enKeys).toEqual(zhKeys);

    const i18n = createI18n('zh');
    expect(i18n.t('review.progress', { index: 2, total: 7 })).toBe('第 2 / 7 张');
    const listener = vi.fn();
    const unsubscribe = i18n.subscribe(listener);
    i18n.setLocale('zh');
    expect(listener).not.toHaveBeenCalled();
    i18n.setLocale('en');
    expect(listener).toHaveBeenCalledTimes(1);
    expect(i18n.t('review.progress', { index: 2, total: 7 })).toBe('Card 2 of 7');
    expect(i18n.t('home.dueCount', { count: 3 })).toBe('3 cards due');
    unsubscribe();

    i18n.addMessages('zh', { 'custom.label': '自定义 {name}' });
    i18n.addMessages('en', { 'custom.label': 'Custom {name}' });
    expect(i18n.t('custom.label', { name: 'A' })).toBe('Custom A');
    expect(i18n.t('missing.key')).toBe('missing.key');
  });

  it('keeps user-facing shell copy out of route and component implementations', () => {
    const roots = [resolve('src/views/shell'), resolve('src/views/shared')];
    const files: string[] = [];
    for (const dir of roots) {
      for (const entry of readdirSync(dir, { withFileTypes: true })) {
        if (entry.isFile() && entry.name.endsWith('.ts') && entry.name !== 'i18n.ts' && entry.name !== 'index.ts') {
          files.push(join(dir, entry.name));
        }
      }
    }
    expect(files.length).toBeGreaterThan(5);
    for (const file of files) {
      const source = readFileSync(file, 'utf8');
      expect(source.match(/[一-鿿]/g) ?? [], `${file} has hardcoded CJK copy`).toEqual([]);
    }
  });
});

describe('native control factory and MarkdownView', () => {
  it('renders native-style controls with dsh-grind- classes and detaches listeners on unload', () => {
    const owner = new MockComponent() as unknown as Component;
    owner.load();
    const container = document.createElement('div');
    document.body.appendChild(container);
    const controls = createShellControls();

    const onClick = vi.fn();
    const button = controls.button(container, owner, { text: 'Run', cta: true, onClick });
    expect(button.el.className).toContain('dsh-grind-button');
    button.el.click();
    expect(onClick).toHaveBeenCalledTimes(1);

    const onInput = vi.fn();
    const text = controls.text(container, owner, { placeholder: 'Type', onChange: onInput });
    text.setValue('hello');
    text.el.value = 'typed';
    text.el.dispatchEvent(new Event('input'));
    expect(text.getValue()).toBe('typed');
    expect(onInput).toHaveBeenLastCalledWith('typed');

    const area = controls.textarea(container, owner, { value: 'a' });
    expect(area.getValue()).toBe('a');

    const onSelect = vi.fn();
    const select = controls.select(container, owner, {
      options: [
        { value: 'short', label: 'Short' },
        { value: 'long', label: 'Long' },
      ],
      value: 'long',
      onChange: onSelect,
    });
    expect(select.getValue()).toBe('long');
    select.el.value = 'short';
    select.el.dispatchEvent(new Event('change'));
    expect(onSelect).toHaveBeenCalledWith('short');

    const row = controls.row(container, { name: 'Goal', description: 'Desc' });
    expect(row.nameEl.textContent).toBe('Goal');
    expect(row.el.className).toContain('dsh-grind-setting');
    row.setDescription('Next');
    expect(row.descEl.textContent).toBe('Next');

    const listenersBefore = debugOf(owner).domListeners;
    expect(listenersBefore).toBeGreaterThanOrEqual(3);
    owner.unload();
    expect(debugOf(owner).domListeners).toBe(0);
    button.el.click();
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('delegates markdown rendering and unloads superseded render children cleanly', async () => {
    const app = createMockApp();
    const container = document.createElement('div');
    document.body.appendChild(container);
    const renderSpy = vi.fn(async (markdown: string, el: HTMLElement, sourcePath?: string) => {
      const p = createDiv({ text: `${sourcePath}:${markdown}` });
      el.appendChild(p);
    });
    const owner = new MockComponent() as unknown as Component;
    owner.load();
    const markdown = owner.addChild(
      new MarkdownView(container, app, { renderMarkdown: renderSpy }),
    ) as unknown as MarkdownView;
    markdown.load();

    await markdown.render('**One**', 'note.md');
    expect(renderSpy).toHaveBeenCalledWith('**One**', expect.any(HTMLElement), 'note.md');
    expect(markdown.el.textContent).toContain('note.md:**One**');
    expect(debugOf(markdown).children).toBe(1);

    await markdown.render('Two');
    expect(debugOf(markdown).children).toBe(1);
    expect(markdown.el.textContent).toBe(':Two');

    markdown.clear();
    expect(markdown.el.childNodes).toHaveLength(0);
    expect(debugOf(markdown).children).toBe(0);
    owner.unload();
    expect(debugOf(owner).children).toBe(0);
  });

  it('uses a safe text fallback without innerHTML when native MarkdownRenderer is absent', async () => {
    const app = createMockApp();
    const owner = new MockComponent() as unknown as Component;
    const host = document.createElement('div');
    const render = createMarkdownRenderer({ app, component: owner });
    const payload = '<img src=x onerror="alert(1)">\n\n**bold**';
    await render(payload, host, 'source.md');
    expect(host.querySelector('img')).toBeNull();
    expect(host.querySelectorAll('p').length).toBe(2);
    expect(host.textContent).toContain('<img src=x onerror="alert(1)">');
  });
});

describe('AsyncBoundary states, cancellation and races', () => {
  it('renders loading, cancel and retry states and aborts the active signal on cancel', async () => {
    const i18n = createI18n('zh');
    const controls = createShellControls();
    const host = document.createElement('div');
    document.body.appendChild(host);
    const owner = new MockComponent() as unknown as Component;
    owner.load();
    const onCancelTask = vi.fn();

    const boundary = owner.addChild(
      new AsyncBoundary<string>({ parent: host, controls, i18n, onCancelTask }),
    ) as unknown as AsyncBoundary<string>;
    boundary.load();

    let firstSignal: AbortSignal | null = null;
    let call = 0;
    const firstRun = boundary.start(
      (signal) => {
        call += 1;
        if (call === 1) {
          firstSignal = signal;
          return new Promise<string>(() => undefined);
        }
        return Promise.resolve('recovered');
      },
      (value, container) => {
        container.textContent = value;
      },
    );

    expect(boundary.getState().status).toBe('loading');
    expect(boundary.el.getAttribute('aria-busy')).toBe('true');
    const cancelBtn = boundary.el.querySelector('button')!;
    cancelBtn.click();
    await vi.waitFor(() => expect(boundary.getState().status).toBe('cancelled'));
    expect(firstSignal).not.toBeNull();
    expect((firstSignal as unknown as AbortSignal).aborted).toBe(true);
    expect(onCancelTask).toHaveBeenCalledTimes(1);
    expect(boundary.el.classList.contains('dsh-grind-state-cancelled')).toBe(true);
    expect(debugOf(boundary).domListeners).toBe(0);

    const retryBtn = boundary.el.querySelector('button')!;
    retryBtn.click();
    await firstRun;
    await vi.waitFor(() => expect(boundary.getState().status).toBe('ready'));
    expect(boundary.el.textContent).toBe('recovered');

    for (let i = 0; i < 10; i += 1) {
      await boundary.reload();
    }
    expect(debugOf(boundary).children).toBe(1);
    expect(debugOf(boundary).domListeners).toBe(0);
    owner.unload();
    expect(debugOf(owner).children).toBe(0);
  });

  it('renders empty and error states and normalizes abort errors to cancelled', async () => {
    const i18n = createI18n('en');
    const controls = createShellControls();
    const host = document.createElement('div');
    const owner = new MockComponent() as unknown as Component;
    owner.load();
    const action = vi.fn();
    const emptyBoundary = owner.addChild(
      new AsyncBoundary<string[]>({ parent: host, controls, i18n, emptyAction: { label: 'Reload', onClick: action } }),
    ) as unknown as AsyncBoundary<string[]>;
    emptyBoundary.load();
    await emptyBoundary.start(async () => [], () => undefined);
    expect(emptyBoundary.getState().status).toBe('empty');
    expect(emptyBoundary.el.textContent).toContain('Nothing here yet');
    const btn = emptyBoundary.el.querySelector('button');
    btn?.click();
    expect(action).toHaveBeenCalledTimes(1);
    owner.removeChild(emptyBoundary);

    const errorBoundary = owner.addChild(
      new AsyncBoundary<string>({ parent: host, controls, i18n }),
    ) as unknown as AsyncBoundary<string>;
    errorBoundary.load();
    await errorBoundary.start(
      async () => {
        throw new GrindError('service_unavailable', 'Port missing');
      },
      () => undefined,
    );
    expect(errorBoundary.getState().status).toBe('error');
    expect(errorBoundary.el.getAttribute('role')).toBe('alert');
    expect(errorBoundary.el.getAttribute('data-error-code')).toBe('service_unavailable');
    expect(errorBoundary.el.textContent).toContain('Port missing');

    await errorBoundary.start(
      async () => {
        throw new GrindError('cancelled', 'Stopped');
      },
      () => undefined,
    );
    expect(errorBoundary.getState().status).toBe('cancelled');
    expect(errorBoundary.el.classList.contains('dsh-grind-state-cancelled')).toBe(true);
    owner.unload();
  });

  it('ignores stale results and late completions after unload', async () => {
    const i18n = createI18n('zh');
    const controls = createShellControls();
    const host = document.createElement('div');
    document.body.appendChild(host);
    const owner = new MockComponent() as unknown as Component;
    owner.load();
    const boundary = owner.addChild(
      new AsyncBoundary<string>({ parent: host, controls, i18n, showCancelOnLoading: false }),
    ) as unknown as AsyncBoundary<string>;
    boundary.load();

    const slow = deferred<string>();
    const first = boundary.start(() => slow.promise, (value, el) => {
      el.textContent = value;
    });
    const second = boundary.start(() => Promise.resolve('NEW'), (value, el) => {
      el.textContent = value;
    });
    await second;
    slow.resolve('OLD');
    await first;
    expect(boundary.el.textContent).toBe('NEW');

    const pending = deferred<string>();
    const third = boundary.start(() => pending.promise, (value, el) => {
      el.textContent = value;
    });
    owner.unload();
    pending.resolve('LATE');
    await third;
    expect(host.textContent).toBe('');
  });
});

describe('CSS and source policy guards for native shell', () => {
  it('prefixes every CSS class and keyframe with dsh-grind- and uses Obsidian theme variables', () => {
    const files = ['src/style/index.css', 'src/style/shell.css'];
    for (const file of files) {
      const css = readFileSync(resolve(file), 'utf8');
      const classes = css.replace(/@import[^;]+;/g, '').match(/\.[A-Za-z_-][A-Za-z0-9_-]*/g) ?? [];
      expect(classes.length).toBeGreaterThan(0);
      for (const cls of classes) expect(cls.startsWith('.dsh-grind-'), `${cls} in ${file}`).toBe(true);
      expect(css).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
      expect(css).not.toMatch(/\b(rgba?|hsla?)\s*\(/);
      expect(css).not.toMatch(/:\s*(red|blue|black|white|gray|grey|green|orange|purple|yellow)\s*[;}]/);
    }
    const shellCss = readFileSync(resolve('src/style/shell.css'), 'utf8');
    expect(shellCss).toContain('@keyframes dsh-grind-spin');
    expect(shellCss).toContain('var(--text-normal)');
  });

  it('contains no React imports, dangerous DOM sinks or default hotkeys in shell sources', () => {
    const dirs = ['src/views/shell', 'src/views/shared'];
    for (const dir of dirs) {
      for (const entry of readdirSync(resolve(dir))) {
        if (!entry.endsWith('.ts')) continue;
        const text = readFileSync(join(resolve(dir), entry), 'utf8');
        expect(text).not.toMatch(/from\s+['"]react/);
        expect(text).not.toMatch(/\b(innerHTML|outerHTML|insertAdjacentHTML)\b/);
        expect(text).not.toMatch(/\bhotkeys\s*:/);
      }
    }
    const shellFiles = readdirSync(resolve('src/views/shell')).filter((f) => f.endsWith('.ts')).length;
    expect(shellFiles).toBeGreaterThanOrEqual(7);
  });
});
