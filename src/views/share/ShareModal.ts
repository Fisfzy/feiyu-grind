import type { App } from 'obsidian';
import { Modal } from 'obsidian';

import { grindClass } from '@/views/shared/dom';

import type { SharePanelOptions } from './SharePanel';
import { SharePanel } from './SharePanel';

export class ShareModal extends Modal {
  private panel: SharePanel | null = null;
  private readonly options: SharePanelOptions;

  constructor(app: App, options: SharePanelOptions) {
    super(app);
    this.options = options;
  }

  override onOpen(): void {
    this.containerEl.classList.add(grindClass('share-modal'));
    this.contentEl.replaceChildren();
    this.panel = new SharePanel(this.contentEl, this.options);
    this.panel.load();
  }

  override onClose(): void {
    this.panel?.dispose();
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
