import { Component } from 'obsidian';

import { localDay } from '../../core/model/course/types';
import type { Locale } from '../../core/model/schema';
import type { DesignKit } from '../design/contracts';
import { callVoid, make, onClick, runTask, setAttr } from './dom';
import type { StudyCopy } from './text';
import { studyText } from './text';
import type { HomeDataProvider, HomeModelSummary, HomeVoiceSummary } from './types';

export const GROUP_CODE_ENDS = '2027-01-09';
export const REPO = 'https://github.com/SenmuuuuW/dsh-Grind';

export interface AboutBarOptions {
  readonly doc: Document;
  readonly design: DesignKit;
  readonly provider: HomeDataProvider;
  readonly locale: Locale;
  readonly version?: string;
  readonly now?: Date;
}

export class AboutBar extends Component {
  readonly el: HTMLElement;

  private readonly doc: Document;
  private readonly design: DesignKit;
  private readonly provider: HomeDataProvider;
  private readonly locale: Locale;
  private readonly version: string;
  private readonly now: Date;
  private readonly copy: StudyCopy;

  private readonly modelBtn: HTMLButtonElement;
  private readonly modelLabel: HTMLElement;
  private readonly voiceLabel: HTMLElement;
  private readonly voiceBtn: HTMLButtonElement;
  private dialog: HTMLDialogElement | null = null;
  private plainOff: HTMLButtonElement | null = null;
  private plainOn: HTMLButtonElement | null = null;
  private plainSeg: HTMLElement | null = null;
  private glassOff: HTMLButtonElement | null = null;
  private glassOn: HTMLButtonElement | null = null;
  private glassSeg: HTMLElement | null = null;
  private isOpen = false;
  private groupSec: HTMLElement | null = null;

  constructor(options: AboutBarOptions) {
    super();
    this.doc = options.doc;
    this.design = options.design;
    this.provider = options.provider;
    this.locale = options.locale;
    this.version = options.version ?? '0.1.0';
    this.now = options.now ?? new Date();
    this.copy = studyText(this.locale);
    const doc = this.doc;

    this.el = make(doc, 'div', 'dt2-about-open');

    this.modelBtn = make(doc, 'button', 'dt2-btn dt2-btn-quiet dt2-model-open');
    this.modelBtn.type = 'button';
    this.modelBtn.dataset.dt2Action = 'model';
    this.modelBtn.setAttribute('aria-haspopup', 'dialog');
    this.modelBtn.title = this.copy.model.title;
    this.modelBtn.appendChild(this.design.createIcon(doc, 'spark', 16));
    this.modelLabel = make(doc, 'span');
    this.modelBtn.appendChild(this.modelLabel);
    onClick(this, this.modelBtn, () => {
      callVoid(() => this.provider.openModelPicker?.());
    });

    this.voiceBtn = make(doc, 'button', 'dt2-btn dt2-btn-quiet dt2-model-open');
    this.voiceBtn.type = 'button';
    this.voiceBtn.dataset.dt2Action = 'voice';
    this.voiceBtn.setAttribute('aria-haspopup', 'dialog');
    this.voiceBtn.appendChild(this.design.createIcon(doc, 'sound', 16));
    this.voiceLabel = make(doc, 'span');
    this.voiceBtn.appendChild(this.voiceLabel);
    onClick(this, this.voiceBtn, () => {
      runTask(() => this.provider.openVoiceSettings?.(), () => this.refresh());
    });

    const aboutBtn = make(doc, 'button', 'dt2-btn dt2-btn-quiet');
    aboutBtn.type = 'button';
    aboutBtn.dataset.dt2Action = 'about';
    aboutBtn.setAttribute('aria-haspopup', 'dialog');
    aboutBtn.append(this.design.createIcon(doc, 'chat', 16), this.doc.createTextNode(this.copy.about.open));
    onClick(this, aboutBtn, () => this.openDialog());

    this.el.append(this.modelBtn, this.voiceBtn, aboutBtn);
    this.refresh();
    this.register(this.design.subscribePlain(() => this.syncSwitches()));
    this.register(this.design.subscribeGlass(() => this.syncSwitches()));
  }

  override onunload(): void {
    this.closeDialog();
    super.onunload();
  }

  get openDialogElement(): HTMLDialogElement | null {
    return this.isOpen && this.dialog?.isConnected ? this.dialog : null;
  }

  refresh(): void {
    const summary: HomeModelSummary = this.provider.getModelSummary();
    this.modelLabel.textContent = summary.label || this.copy.model.using(summary.model || summary.backend);
    this.modelLabel.title = this.modelLabel.textContent;
    const detail = [summary.backend, summary.model, summary.effort].filter((part) => part.length > 0).join(' · ');
    this.modelBtn.title = detail ? `${this.copy.model.title} · ${detail}` : this.copy.model.title;

    const voice: HomeVoiceSummary | undefined = this.provider.getVoiceSummary?.();
    this.voiceLabel.textContent = voice?.label || this.copy.voiceAuto;
    this.voiceBtn.title = this.voiceLabel.textContent;
    setAttr(this.voiceBtn, 'data-active', voice?.active ? '' : undefined);
  }

  openDialog(): void {
    if (this.isOpen && this.dialog) return;
    const dialog = this.ensureDialog();
    this.isOpen = true;
    this.syncGroupCode();
    this.syncSwitches();
    if (dialog.parentElement !== this.el.parentElement || dialog.previousElementSibling !== this.el) {
      this.el.after(dialog);
    }
    try {
      if (!dialog.open) dialog.showModal();
    } catch {
      // Some hosts do not implement the native dialog API.
      dialog.setAttribute('open', '');
    }
    dialog.querySelector<HTMLButtonElement>('[data-dt2-action="close-about"]')?.focus();
  }

  closeDialog(): void {
    const dialog = this.dialog;
    this.isOpen = false;
    if (!dialog) return;
    if (typeof dialog.close === 'function' && dialog.open) {
      try {
        dialog.close();
      } catch {
        // 回退到手动移除 open 属性。
      }
    }
    dialog.removeAttribute('open');
    dialog.remove();
  }

  private ensureDialog(): HTMLDialogElement {
    if (this.dialog) return this.dialog;
    const doc = this.doc;
    const about = this.copy.about;
    const dialog = doc.createElement('dialog');
    dialog.className = 'dt2-about';
    dialog.setAttribute('aria-labelledby', 'dt2-about-title');

    const body = make(doc, 'div', 'dt2-about-body');
    const header = make(doc, 'header');
    const h2 = make(doc, 'h2');
    h2.id = 'dt2-about-title';
    h2.appendChild(doc.createTextNode('Feiyu Grind'));
    if (this.version) h2.appendChild(make(doc, 'small', undefined, this.version));
    const closeBtn = make(doc, 'button', 'dt2-btn dt2-btn-quiet dt2-btn-icon');
    closeBtn.type = 'button';
    closeBtn.dataset.dt2Action = 'close-about';
    closeBtn.setAttribute('aria-label', about.close);
    closeBtn.title = about.close;
    closeBtn.appendChild(this.design.createIcon(doc, 'close'));
    header.append(h2, closeBtn);

    const groupSec = make(doc, 'section', 'dt2-about-group');
    groupSec.appendChild(make(doc, 'h3', undefined, about.group));
    this.groupSec = groupSec;

    const troubleSec = make(doc, 'section');
    const troubleLinks = make(doc, 'div', 'dt2-about-links');
    troubleLinks.append(
      this.externalLink(`${REPO}/issues/new/choose`, about.issue),
      this.externalLink(`${REPO}/blob/main/CHANGELOG.md`, about.changes),
      this.externalLink(REPO, 'GitHub'),
    );
    const settingsBtn = make(doc, 'button', 'dt2-btn');
    settingsBtn.type = 'button';
    settingsBtn.dataset.dt2Action = 'open-settings';
    settingsBtn.textContent = about.openSettings;
    troubleLinks.appendChild(settingsBtn);
    troubleSec.append(
      make(doc, 'h3', undefined, about.trouble),
      make(doc, 'p', undefined, about.troubleNote),
      troubleLinks,
    );

    const credit = make(doc, 'p', 'dt2-about-credit', about.upstream);
    credit.append(make(doc, 'br'), this.copy.artCredit);
    body.append(header, make(doc, 'p', 'dt2-about-models', about.models), groupSec, troubleSec, this.buildPlainSwitch(), this.buildGlassSwitch(), credit);
    dialog.appendChild(body);

    this.registerDomEvent(dialog, 'close', () => {
      // A queued close event can arrive after the dialog has reopened.
      if (!dialog.open) this.isOpen = false;
    });
    onClick(this, dialog, (event) => {
      if (event.target === dialog) {
        this.closeDialog();
        return;
      }
      const target = event.target;
      if (!(target instanceof Element)) return;
      const btn = target.closest('button');
      if (!btn) return;
      if (btn.dataset.dt2Action === 'close-about') {
        this.closeDialog();
      } else if (btn.dataset.dt2Action === 'open-settings') {
        this.closeDialog();
        callVoid(() => this.provider.openSettings?.());
      } else if (btn.dataset.dt2Plain !== undefined) {
        this.design.setPlain(btn.dataset.dt2Plain === 'on');
        this.syncSwitches();
      } else if (btn.dataset.dt2Glass !== undefined) {
        this.design.setGlass(btn.dataset.dt2Glass === 'on');
        this.syncSwitches();
      }
    });
    this.registerDomEvent(dialog, 'keydown', (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        this.closeDialog();
      }
    });

    this.dialog = dialog;
    return dialog;
  }

  private buildPlainSwitch(): HTMLElement {
    const doc = this.doc;
    const look = this.copy.look;
    const section = make(doc, 'section', 'dt2-about-look');
    const seg = make(doc, 'div', 'dt2-seg');
    this.plainOff = this.switchButton('plain', 'off', look.plainFull);
    this.plainOn = this.switchButton('plain', 'on', look.plain);
    seg.append(this.plainOff, this.plainOn);
    this.plainSeg = seg;
    section.append(make(doc, 'span', undefined, look.plainName), seg, make(doc, 'small', undefined, look.plainHint));
    return section;
  }

  private buildGlassSwitch(): HTMLElement {
    const doc = this.doc;
    const look = this.copy.look;
    const section = make(doc, 'section', 'dt2-about-look');
    const seg = make(doc, 'div', 'dt2-seg');
    this.glassOff = this.switchButton('glass', 'off', look.solid);
    this.glassOn = this.switchButton('glass', 'on', look.glass);
    seg.append(this.glassOff, this.glassOn);
    this.glassSeg = seg;
    section.append(make(doc, 'span', undefined, look.bgName), seg, make(doc, 'small', undefined, look.glassHint));
    return section;
  }

  private switchButton(kind: 'plain' | 'glass', value: 'on' | 'off', label: string): HTMLButtonElement {
    const btn = make(this.doc, 'button', 'dt2-seg-item', label);
    btn.type = 'button';
    if (kind === 'plain') btn.dataset.dt2Plain = value;
    else btn.dataset.dt2Glass = value;
    return btn;
  }

  private syncSwitches(): void {
    const plain = this.design.isPlain();
    this.plainSeg?.setAttribute('data-at', plain ? '1' : '0');
    this.plainOff?.setAttribute('aria-pressed', String(!plain));
    this.plainOn?.setAttribute('aria-pressed', String(plain));

    const glass = this.design.isGlass();
    this.glassSeg?.setAttribute('data-at', glass ? '1' : '0');
    this.glassOff?.setAttribute('aria-pressed', String(!glass));
    this.glassOn?.setAttribute('aria-pressed', String(glass));
  }

  private syncGroupCode(): void {
    const groupSec = this.groupSec;
    if (!groupSec) return;
    const about = this.copy.about;
    const live = localDay(this.now) < GROUP_CODE_ENDS;
    const head = groupSec.querySelector('h3');
    const nodes: HTMLElement[] = [];
    if (live) {
      const img = make(this.doc, 'img');
      img.src = this.design.getGroupCodeSrc();
      img.width = 220;
      img.height = 220;
      img.alt = about.codeAlt;
      nodes.push(img, make(this.doc, 'p', undefined, about.scan), make(this.doc, 'small', undefined, about.until), make(this.doc, 'p', undefined, about.full));
    } else {
      nodes.push(make(this.doc, 'p', undefined, about.ended), this.externalLink(`${REPO}/blob/main/images/wechat-group.png`, about.newCode));
    }
    if (head) groupSec.replaceChildren(head, ...nodes);
  }

  private externalLink(href: string, label: string): HTMLAnchorElement {
    const a = make(this.doc, 'a', 'dt2-btn', `${label} ↗`);
    a.href = href;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    return a;
  }
}
