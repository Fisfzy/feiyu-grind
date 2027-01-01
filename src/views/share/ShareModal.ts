import type { App } from 'obsidian';
import { Modal } from 'obsidian';

import type { SharePanelOptions } from './SharePanel';
import { SharePanel } from './SharePanel';
import { shareText } from './text';

export class ShareModal extends Modal {
  private panel: SharePanel | null = null;
  private readonly options: SharePanelOptions;

  constructor(app: App, options: SharePanelOptions) {
    super(app);
    this.options = options;
  }

  override onOpen(): void {
    (this.modalEl ?? this.containerEl).classList.add('dsh-grind-root', 'dsh-grind-modal', 'dsh-grind-share-modal');
    this.setTitle?.(shareText(this.options.locale).title);
    this.contentEl.replaceChildren();
    this.panel = new SharePanel(this.contentEl, this.options);
    this.panel.load();
  }

  override onClose(): void {
    this.panel?.unload();
    this.panel = null;
    this.contentEl.replaceChildren();
  }

  getPanel(): SharePanel | null {
    return this.panel;
  }
}

export function openShareModal(app: App, options: SharePanelOptions): ShareModal {
  const modal = new ShareModal(app, options);
  modal.open();
  return modal;
}
