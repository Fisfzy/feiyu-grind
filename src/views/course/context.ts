import type { App, Component } from 'obsidian';

import type { GrindController } from '@/contracts/controller';
import type { GrindError} from '@/contracts/errors';
import { toGrindError } from '@/contracts/errors';
import type { GrindEventBus } from '@/contracts/events';
import type { CourseService } from '@/core/course/CourseService';
import type { ButtonControl,ShellControlFactory } from '@/views/shared/controls';
import type { I18n } from '@/views/shared/i18n';
import type { MarkdownRenderFn } from '@/views/shared/markdown';
import type { ShellRoute } from '@/views/shell/routes';

import type { CourseUiCopy } from './text';
import { courseUi } from './text';

export interface CourseViewContext {
  readonly app: App;
  readonly containerEl: HTMLElement;
  readonly component: Component;
  readonly controller: GrindController;
  readonly events: GrindEventBus;
  readonly i18n: I18n;
  readonly controls: ShellControlFactory;
  readonly markdown: MarkdownRenderFn;
  readonly service: CourseService;
  readonly recognizeHandwriting?: (png: Uint8Array, signal?: AbortSignal) => Promise<readonly string[]>;
  readonly convertHeic?: (file: File, signal?: AbortSignal) => Promise<Uint8Array>;
  readonly handDeskAvailable?: () => { readonly ready: boolean; readonly via?: string | undefined };
  readonly navigate: (route: ShellRoute) => void;
  readonly signal: AbortSignal;
  readonly locale?: 'zh' | 'en';
}

export interface RenderedSection {
  readonly el: HTMLElement;
  readonly refresh?: () => Promise<void>;
}

export function uiLocale(ctx: CourseViewContext, fallback: 'zh' | 'en' = 'zh'): 'zh' | 'en' {
  return ctx.locale ?? fallback ?? ctx.i18n.getLocale();
}

export function copyFor(ctx: CourseViewContext, locale?: 'zh' | 'en'): CourseUiCopy {
  return courseUi(locale ?? ctx.locale ?? ctx.i18n.getLocale());
}

export function makeStatus(parent: HTMLElement, doc: Document): HTMLElement {
  const el = doc.createElement('div');
  el.className = 'dsh-grind-form-status';
  el.setAttribute('role', 'status');
  el.setAttribute('aria-live', 'polite');
  parent.appendChild(el);
  return el;
}

export function makeAlert(parent: HTMLElement, doc: Document): HTMLElement {
  const el = doc.createElement('div');
  el.className = 'dsh-grind-error';
  el.setAttribute('role', 'alert');
  parent.appendChild(el);
  return el;
}

export interface ActionGuardOptions {
  readonly button?: ButtonControl | undefined;
  readonly statusEl?: HTMLElement | undefined;
  readonly errorEl?: HTMLElement | undefined;
  readonly busyText?: string | undefined;
  readonly signal?: AbortSignal | undefined;
  readonly action: () => Promise<unknown>;
  readonly onDone?: (() => Promise<void> | void) | undefined;
}

export function runUiAction(options: ActionGuardOptions): void {
  const { button, statusEl, errorEl, busyText, signal } = options;
  if (button?.el.disabled) return;
  const previousText = button?.el.textContent ?? '';
  button?.setDisabled(true);
  if (button && busyText) button.setText(busyText);
  if (errorEl) errorEl.textContent = '';
  void (async () => {
    try {
      await options.action();
      if (!signal?.aborted) await options.onDone?.();
    } catch (error) {
      if (signal?.aborted) return;
      const normalized: GrindError = toGrindError(error);
      const target = errorEl ?? statusEl;
      if (target) {
        target.textContent = normalized.message;
        target.setAttribute('data-error-code', normalized.code);
      }
    } finally {
      button?.setDisabled(false);
      if (button && busyText) button.setText(previousText);
    }
  })();
}
