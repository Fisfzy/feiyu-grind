import { Component as ObsidianComponent } from 'obsidian';

import { GrindError, isAbortError, toGrindError } from '../../contracts/errors';
import type { ShellControlFactory } from './controls';
import { createDiv, grindClass } from './dom';
import type { I18n } from './i18n';

export type LoadState<T> =
  | { readonly status: 'loading' }
  | { readonly status: 'ready'; readonly data: T }
  | { readonly status: 'empty' }
  | { readonly status: 'error'; readonly error: GrindError }
  | { readonly status: 'cancelled' };

export interface AsyncRenderContext {
  readonly signal: AbortSignal;
  readonly component: ObsidianComponent;
  readonly reload: () => Promise<void>;
}

export interface AsyncBoundaryOptions<T> {
  readonly parent: HTMLElement;
  readonly controls: ShellControlFactory;
  readonly i18n: I18n;
  readonly emptyTitle?: string;
  readonly emptyDescription?: string;
  readonly isEmpty?: (data: T) => boolean;
  readonly emptyAction?: { readonly label: string; readonly onClick: () => void };
  readonly onCancelTask?: () => void | Promise<void>;
  readonly showCancelOnLoading?: boolean;
}

type Loader<T> = (signal: AbortSignal) => Promise<T>;
type Renderer<T> = (data: T, container: HTMLElement, ctx: AsyncRenderContext) => void | Promise<void>;

export class AsyncBoundary<T> extends ObsidianComponent {
  readonly el: HTMLElement;
  private state: LoadState<T> = { status: 'loading' };
  private controller: AbortController | null = null;
  private contentScope: ObsidianComponent | null = null;
  private epoch = 0;
  private lastLoad: (() => Promise<void>) | null = null;

  constructor(private readonly options: AsyncBoundaryOptions<T>) {
    super();
    this.el = options.parent.appendChild(
      createDiv({ className: grindClass('async') }, options.parent.ownerDocument),
    );
  }

  getState(): LoadState<T> {
    return this.state;
  }

  start(loader: Loader<T>, renderData: Renderer<T>): Promise<void> {
    const run = (): Promise<void> => this.execute(loader, renderData);
    this.lastLoad = run;
    return run();
  }

  reload(): Promise<void> {
    if (!this.lastLoad) return Promise.resolve();
    return this.lastLoad();
  }

  cancel(): void {
    this.epoch += 1;
    this.controller?.abort();
    this.controller = null;
    this.state = { status: 'cancelled' };
    this.renderCancelled();
    const cancelTask = this.options.onCancelTask;
    if (cancelTask) {
      void Promise.resolve()
        .then(() => cancelTask())
        .catch(() => undefined);
    }
  }

  private async execute(loader: Loader<T>, renderData: Renderer<T>): Promise<void> {
    const myEpoch = ++this.epoch;
    this.controller?.abort();
    const controller = new AbortController();
    this.controller = controller;
    this.state = { status: 'loading' };
    this.renderLoading();

    try {
      const data = await raceWithSignal(loader(controller.signal), controller.signal);
      if (myEpoch !== this.epoch || controller.signal.aborted) return;
      if (this.isEmptyData(data)) {
        this.state = { status: 'empty' };
        this.renderEmpty();
        return;
      }
      const scope = this.resetContent();
      const attemptEl = this.el.appendChild(
        createDiv({ className: grindClass('async-content') }, this.el.ownerDocument),
      );
      await renderData(data, attemptEl, {
        signal: controller.signal,
        component: scope,
        reload: () => this.reload(),
      });
      if (myEpoch !== this.epoch) return;
      this.state = { status: 'ready', data };
    } catch (error) {
      if (myEpoch !== this.epoch) return;
      const cancelled = controller.signal.aborted || isAbortError(error) || toGrindError(error).code === 'cancelled';
      if (cancelled) {
        this.state = { status: 'cancelled' };
        this.renderCancelled();
      } else {
        const normalized = toGrindError(error);
        this.state = { status: 'error', error: normalized };
        this.renderError(normalized);
      }
    }
  }

  private isEmptyData(data: T): boolean {
    if (this.options.isEmpty) return this.options.isEmpty(data);
    if (data === null || data === undefined) return true;
    return Array.isArray(data) && data.length === 0;
  }

  private renderLoading(): void {
    const scope = this.resetContent();
    const root = this.el;
    root.classList.add(grindClass('state'), grindClass('state-loading'));
    root.setAttribute('role', 'status');
    root.setAttribute('aria-live', 'polite');
    root.setAttribute('aria-busy', 'true');
    root.appendChild(createDiv({ className: grindClass('spinner'), attrs: { 'aria-hidden': 'true' } }, root.ownerDocument));
    root.appendChild(
      createDiv({ className: grindClass('state-message'), text: this.options.i18n.t('state.loading') }, root.ownerDocument),
    );
    if (this.options.showCancelOnLoading !== false) {
      this.options.controls.button(root, scope, {
        text: this.options.i18n.t('state.cancel'),
        ariaLabel: this.options.i18n.t('state.cancel'),
        onClick: () => this.cancel(),
      });
    }
  }

  private renderEmpty(): void {
    const scope = this.resetContent();
    const root = this.el;
    root.classList.add(grindClass('state'), grindClass('state-empty'));
    root.setAttribute('role', 'status');
    root.appendChild(
      createDiv(
        { className: grindClass('state-title'), text: this.options.emptyTitle ?? this.options.i18n.t('state.empty') },
        root.ownerDocument,
      ),
    );
    root.appendChild(
      createDiv(
        { className: grindClass('state-message'), text: this.options.emptyDescription ?? this.options.i18n.t('state.emptyHint') },
        root.ownerDocument,
      ),
    );
    if (this.options.emptyAction) {
      const action = this.options.emptyAction;
      this.options.controls.button(root, scope, {
        text: action.label,
        cta: true,
        onClick: action.onClick,
      });
    }
  }

  private renderError(error: GrindError): void {
    const scope = this.resetContent();
    const root = this.el;
    root.classList.add(grindClass('state'), grindClass('state-error'));
    root.setAttribute('role', 'alert');
    root.setAttribute('data-error-code', error.code);
    root.appendChild(
      createDiv({ className: grindClass('state-title'), text: this.options.i18n.t('state.error') }, root.ownerDocument),
    );
    root.appendChild(
      createDiv({ className: grindClass('state-message'), text: `${error.message} (${error.code})` }, root.ownerDocument),
    );
    this.options.controls.button(root, scope, {
      text: this.options.i18n.t('state.retry'),
      cta: true,
      onClick: () => {
        void this.reload();
      },
    });
  }

  private renderCancelled(): void {
    const scope = this.resetContent();
    const root = this.el;
    root.classList.add(grindClass('state'), grindClass('state-cancelled'));
    root.setAttribute('role', 'status');
    root.setAttribute('data-status', 'cancelled');
    root.appendChild(
      createDiv({ className: grindClass('state-title'), text: this.options.i18n.t('state.cancelled') }, root.ownerDocument),
    );
    this.options.controls.button(root, scope, {
      text: this.options.i18n.t('state.retry'),
      cta: true,
      onClick: () => {
        void this.reload();
      },
    });
  }

  private resetContent(): ObsidianComponent {
    if (this.contentScope) {
      this.removeChild(this.contentScope);
      this.contentScope = null;
    }
    this.el.replaceChildren();
    this.el.className = grindClass('async');
    this.el.removeAttribute('role');
    this.el.removeAttribute('aria-live');
    this.el.removeAttribute('aria-busy');
    this.el.removeAttribute('data-error-code');
    this.el.removeAttribute('data-status');
    const scope = this.addChild(new ObsidianComponent());
    this.contentScope = scope;
    return scope;
  }

  override onunload(): void {
    this.epoch += 1;
    this.controller?.abort();
    this.controller = null;
    this.contentScope = null;
    this.el.replaceChildren();
    super.onunload();
  }
}

function raceWithSignal<T>(work: Promise<T>, signal: AbortSignal): Promise<T> {
  if (signal.aborted) return Promise.reject(new GrindError('cancelled', 'Operation cancelled'));
  return new Promise<T>((resolve, reject) => {
    const onAbort = (): void => {
      signal.removeEventListener('abort', onAbort);
      reject(new GrindError('cancelled', 'Operation cancelled'));
    };
    signal.addEventListener('abort', onAbort, { once: true });
    work.then(
      (value) => {
        signal.removeEventListener('abort', onAbort);
        resolve(value);
      },
      (error: unknown) => {
        signal.removeEventListener('abort', onAbort);
        reject(error instanceof Error ? error : new GrindError('internal', String(error)));
      },
    );
  });
}
