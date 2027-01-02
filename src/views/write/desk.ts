import { Component } from 'obsidian';

import { cleanStepLines } from '@/core/documents/handwriting';
import { createDiv, createEl } from '@/views/shared/dom';

import { fresh, pictureOf, type Stroke } from './ink';
import { Pad } from './pad';
import { type ConvertHeic, openPhoto, PhotoError, registerPhotoInput } from './photo';
import { type HandTrouble, writeText } from './text';

export interface HandDeskOptions {
  readonly locale: 'zh' | 'en';
  readonly start?: readonly Stroke[] | undefined;
  readonly problem?: string | undefined;
  readonly given?: File | undefined;
  readonly signal?: AbortSignal | undefined;
  readonly recognizeHandwriting?: ((png: Uint8Array, signal?: AbortSignal) => Promise<readonly string[]>) | undefined;
  readonly convertHeic?: ConvertHeic | undefined;
  readonly handDeskAvailable?: (() => { readonly ready: boolean; readonly via?: string | undefined }) | undefined;
  readonly onKeep?: (strokes: readonly Stroke[]) => void;
  readonly onLeft?: (left: boolean) => void;
  readonly onClose?: () => void;
  readonly onText: (lines: readonly string[]) => void;
}

interface Photo {
  readonly png: Uint8Array;
  readonly src?: string | undefined;
  read: boolean;
}

export class HandDeskComponent extends Component {
  private readonly copy;
  private root!: HTMLElement;
  private pad!: Pad;
  private hint!: HTMLElement;
  private sheet!: HTMLElement;
  private preview!: HTMLElement;
  private alert!: HTMLElement;
  private status!: HTMLElement;
  private via!: HTMLElement;
  private readonly buttons = new Map<string, HTMLButtonElement>();
  private photo: Photo | undefined;
  private job: AbortController | undefined;
  private opening = false;
  private disabled = false;
  private lastLeft: boolean | undefined;

  constructor(private readonly parent: HTMLElement, private readonly options: HandDeskOptions) {
    super();
    this.copy = writeText(options.locale);
  }

  override onload(): void {
    const doc = this.parent.ownerDocument;
    const copy = this.copy;
    const root = this.root = this.parent.appendChild(createDiv({ className: 'dt2-hand' }, doc));
    const tools = root.appendChild(createDiv({ className: 'dt2-hand-tools' }, doc));
    const button = (host: HTMLElement, key: string, label: string, run: () => void) => {
      const el = host.appendChild(createEl('button', {
        className: 'dt2-btn dt2-btn-quiet', text: label, attrs: { type: 'button', 'data-dt2-hand': key },
      }, doc));
      this.registerDomEvent(el, 'click', run);
      this.buttons.set(key, el);
      return el;
    };
    this.registerDomEvent(tools, 'mousedown', event => event.preventDefault());
    button(tools, 'edit', copy.pen, () => this.eraser(false));
    button(tools, 'eraser', copy.erase, () => this.eraser(true));
    button(tools, 'undo', copy.undo, () => this.pad.undo());
    button(tools, 'redo', copy.redo, () => this.pad.redo());
    button(tools, 'trash', copy.clear, () => { this.eraser(false); this.pad.clear(); });
    button(tools, 'back', copy.back, () => this.back());
    const picker = tools.appendChild(createEl('input', {
      attrs: { type: 'file', accept: 'image/png,image/jpeg,image/webp,image/heic,image/heif,.heic,.heif', hidden: '' },
    }, doc));
    button(tools, 'photo', copy.photo, () => picker.click()).title = copy.drop;
    this.registerDomEvent(picker, 'change', () => {
      const file = picker.files?.[0];
      picker.value = '';
      if (file) void this.take(file);
    });
    button(tools, 'close', copy.close, () => {
      if (this.options.onClose) this.options.onClose();
      else this.unload();
    }).classList.add('dt2-hand-close');
    if (this.options.problem) root.appendChild(createEl('p', { className: 'dt2-hand-problem', text: this.options.problem }, doc));
    this.sheet = root.appendChild(createDiv({ className: 'dt2-hand-sheet' }, doc));
    this.pad = this.addChild(new Pad(this.sheet, {
      label: copy.pad, start: this.options.start,
      onChange: strokes => {
        this.options.onKeep?.(strokes);
        this.message();
        this.refresh();
      },
    }));
    this.eraser(false);
    this.hint = this.sheet.appendChild(createEl('p', { className: 'dt2-hand-hint', text: copy.hint }, doc));
    this.preview = root.appendChild(createDiv({ className: 'dt2-hand-photo' }, doc));
    const foot = root.appendChild(createDiv({ className: 'dt2-hand-foot' }, doc));
    this.alert = foot.appendChild(createEl('p', { className: 'dt2-error', attrs: { role: 'alert' } }, doc));
    this.status = foot.appendChild(createEl('p', { attrs: { role: 'status' } }, doc));
    const row = foot.appendChild(createDiv({ className: 'dt2-hand-ways' }, doc));
    button(row, 'recognize', copy.read, () => { void this.recognize(); }).className = 'dt2-btn dt2-btn-accent';
    button(row, 'stop', copy.stop, () => this.cancel());
    this.via = row.appendChild(createEl('small', {}, doc));
    registerPhotoInput(this, root, file => { void this.take(file); });
    const signal = this.options.signal;
    const abort = (): void => this.setDisabled(true);
    signal?.addEventListener('abort', abort);
    this.register(() => {
      signal?.removeEventListener('abort', abort);
      this.disabled = true;
      this.stopJob();
      this.dropPhoto();
      this.options.onLeft?.(false);
      root.remove();
      this.buttons.clear();
    });
    this.disabled = !!signal?.aborted;
    this.refresh();
    if (this.options.given) void this.take(this.options.given);
  }

  get unread(): boolean {
    return this.opening || (!!this.photo && !this.photo.read) || fresh(this.pad.history.strokes).length > 0;
  }

  nudge(): boolean {
    if (!this.unread) return false;
    this.message('left');
    this.alert.scrollIntoView?.({ block: 'nearest' });
    return true;
  }

  setDisabled(disabled: boolean): void {
    this.disabled = disabled || !!this.options.signal?.aborted;
    if (this.disabled) this.stopJob();
    this.refresh();
  }

  private eraser(on: boolean): void {
    this.pad.setEraser(on);
    this.buttons.get('edit')!.setAttribute('aria-pressed', String(!on));
    this.buttons.get('eraser')!.setAttribute('aria-pressed', String(on));
  }

  private message(trouble?: HandTrouble, status = ''): void {
    this.alert.textContent = trouble ? this.copy.trouble[trouble] : '';
    if (trouble) this.alert.setAttribute('data-dt2-hand-trouble', trouble);
    else this.alert.removeAttribute('data-dt2-hand-trouble');
    this.status.textContent = status;
  }

  private refresh(): void {
    const drawing = !this.photo && !this.opening;
    const history = this.pad.history;
    const available = this.options.handDeskAvailable?.();
    const ready = !!this.options.recognizeHandwriting && (available?.ready ?? true);
    const busy = !!this.job;
    const left = this.unread;
    this.root.setAttribute('data-dt2-hand-desk', drawing ? 'pad' : 'photo');
    this.root.setAttribute('aria-busy', String(busy));
    this.sheet.hidden = !drawing;
    this.preview.hidden = drawing;
    this.hint.hidden = history.strokes.length > 0;
    this.pad.setDisabled(this.disabled || !drawing || busy);
    for (const [key, button] of this.buttons) {
      button.disabled = this.disabled || (busy && key !== 'close' && key !== 'stop' && !(this.opening && key === 'back'));
      if (['edit', 'eraser', 'undo', 'redo', 'trash'].includes(key)) button.hidden = !drawing;
      if (key === 'back') button.hidden = drawing;
      if (key === 'stop') button.hidden = !busy;
      if (key === 'undo') button.disabled ||= !history.canUndo;
      if (key === 'redo') button.disabled ||= !history.canRedo;
      if (key === 'trash') button.disabled ||= !history.strokes.length;
      if (key === 'recognize') {
        button.hidden = busy;
        button.disabled ||= !ready || (this.photo ? this.photo.read : !left);
      }
    }
    this.via.textContent = !ready ? this.copy.unavailable : available?.via ? this.copy.by(available.via) : this.copy.drop;
    if (this.lastLeft !== left) {
      this.lastLeft = left;
      this.options.onLeft?.(left);
    }
  }

  private stopJob(): void {
    this.job?.abort();
    this.job = undefined;
    this.opening = false;
  }

  cancel(): void {
    this.stopJob();
    this.message();
    this.refresh();
  }

  private dropPhoto(): void {
    if (this.photo?.src) URL.revokeObjectURL(this.photo.src);
    this.photo = undefined;
    this.preview.replaceChildren();
  }

  private back(): void {
    this.dropPhoto();
    this.cancel();
  }

  async take(file: File): Promise<void> {
    if (this.disabled) return;
    this.stopJob();
    this.dropPhoto();
    const job = this.job = new AbortController();
    this.opening = true;
    this.message(undefined, this.copy.opening);
    this.refresh();
    const scope = this.addChild(new Component());
    try {
      const doc = this.root.ownerDocument;
      const png = await openPhoto(file, this.options.convertHeic, job.signal, doc, scope);
      if (this.job !== job) return;
      const src = URL.createObjectURL?.(new Blob([new Uint8Array(png)], { type: 'image/png' }));
      this.photo = { png, src, read: false };
      const image = this.preview.appendChild(createEl('img', { attrs: { alt: this.copy.photoOf } }, doc));
      if (src) image.src = src;
      this.message();
    } catch (error) {
      if (this.job === job) this.message(error instanceof PhotoError ? error.reason : 'bad-photo');
    } finally {
      this.removeChild(scope);
      if (this.job === job) {
        this.job = undefined;
        this.opening = false;
        this.refresh();
      }
    }
  }

  private async recognize(): Promise<void> {
    const recognize = this.options.recognizeHandwriting;
    const photo = this.photo;
    const strokes = fresh(this.pad.history.strokes);
    if (this.job || this.disabled || !recognize || (photo ? photo.read : !strokes.length)) return;
    const job = this.job = new AbortController();
    this.message(undefined, this.copy.reading);
    this.refresh();
    let rendered = false;
    try {
      const png = photo?.png ?? await pictureOf(strokes, this.root.ownerDocument);
      if (this.job !== job) return;
      rendered = true;
      const lines = cleanStepLines(await recognize(png, job.signal));
      if (this.job !== job) return;
      if (!lines.length) {
        this.message('faint');
        return;
      }
      this.options.onText(lines);
      if (photo) photo.read = true;
      else this.pad.markRead(strokes);
      this.message(undefined, this.copy.done + (photo ? '' : ' ' + this.copy.more));
    } catch {
      if (this.job === job) this.message(rendered ? 'failed' : 'no-picture');
    } finally {
      if (this.job === job) {
        this.job = undefined;
        this.refresh();
      }
    }
  }
}
