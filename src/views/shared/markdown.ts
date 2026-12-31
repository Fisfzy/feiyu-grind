import type { App, Component } from 'obsidian';
import { Component as ObsidianComponent } from 'obsidian';
import * as obsidianModule from 'obsidian';

import { createDiv, createEl, grindClass } from './dom';

export type MarkdownRenderFn = (markdown: string, el: HTMLElement, sourcePath?: string) => Promise<void>;

interface MarkdownRendererApi {
  render(app: App, markdown: string, el: HTMLElement, sourcePath: string, component: Component): Promise<void>;
}

function getNativeMarkdownRenderer(): MarkdownRendererApi | undefined {
  const candidate = (obsidianModule as unknown as { MarkdownRenderer?: MarkdownRendererApi }).MarkdownRenderer;
  return candidate && typeof candidate.render === 'function' ? candidate : undefined;
}

export interface MarkdownRenderOptions {
  readonly app: App;
  readonly component: Component;
  readonly sourcePath?: string;
  readonly renderMarkdown?: MarkdownRenderFn;
}

export function createMarkdownRenderer(options: MarkdownRenderOptions): MarkdownRenderFn {
  if (options.renderMarkdown) return options.renderMarkdown;
  const nativeRenderer = getNativeMarkdownRenderer();
  if (nativeRenderer) {
    return (markdown, el, sourcePath = options.sourcePath ?? '') =>
      nativeRenderer.render(options.app, markdown, el, sourcePath, options.component);
  }
  return (markdown, el) => {
    const blocks = markdown.split(/\n{2,}/);
    for (const block of blocks) {
      const trimmed = block.trim();
      if (!trimmed) continue;
      el.appendChild(createEl('p', { text: trimmed }, el.ownerDocument));
    }
    return Promise.resolve();
  };
}

export class MarkdownView extends ObsidianComponent {
  readonly el: HTMLElement;
  private readonly renderFn: MarkdownRenderFn;
  private activeChild: Component | null = null;
  private epoch = 0;

  constructor(
    parentEl: HTMLElement,
    app: App,
    options: { sourcePath?: string; renderMarkdown?: MarkdownRenderFn; className?: string } = {},
  ) {
    super();
    const className = options.className ? `${grindClass('markdown')} ${options.className}` : grindClass('markdown');
    this.el = parentEl.appendChild(createDiv({ className }, parentEl.ownerDocument));
    this.renderFn = createMarkdownRenderer({
      app,
      component: this,
      ...(options.sourcePath !== undefined ? { sourcePath: options.sourcePath } : {}),
      ...(options.renderMarkdown !== undefined ? { renderMarkdown: options.renderMarkdown } : {}),
    });
  }

  async render(markdown: string, sourcePath = ''): Promise<void> {
    const myEpoch = ++this.epoch;
    const nextChild = this.addChild(new ObsidianComponent());
    let cleaned = false;
    const cleanupNext = (): void => {
      if (cleaned) return;
      cleaned = true;
      this.removeChild(nextChild);
    };
    const staging = createDiv(undefined, this.el.ownerDocument);
    try {
      await this.renderFn(markdown, staging, sourcePath);
    } catch (error) {
      cleanupNext();
      throw error;
    }
    if (myEpoch !== this.epoch) {
      cleanupNext();
      return;
    }
    if (this.activeChild) this.removeChild(this.activeChild);
    this.activeChild = nextChild;
    this.el.replaceChildren(...Array.from(staging.childNodes));
  }

  clear(): void {
    this.epoch += 1;
    if (this.activeChild) {
      this.removeChild(this.activeChild);
      this.activeChild = null;
    }
    this.el.replaceChildren();
  }

  override onunload(): void {
    this.epoch += 1;
    this.activeChild = null;
    this.el.replaceChildren();
    super.onunload();
  }
}
