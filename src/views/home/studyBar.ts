import type { Component } from 'obsidian';

import { plainMath } from '../../core/model/lecture/ink';
import type { Locale } from '../../core/model/schema';
import type { DesignIconName, DesignKit } from '../design/contracts';
import { make, onClick } from './dom';
import { studyText } from './text';

export interface StudyBarLevel {
  readonly at: 'home' | 'route' | 'leave-sample';
  readonly label: string;
  readonly go: () => void;
}

export interface StudyBarSegmentOption {
  readonly key: string;
  readonly icon: DesignIconName;
  readonly label: string;
  readonly on: boolean;
  readonly go: () => void;
}

export interface TrailRenderOptions {
  readonly owner: Component;
  readonly design: DesignKit;
  readonly locale?: Locale | undefined;
  readonly levels: readonly StudyBarLevel[];
  readonly title: string;
  readonly cover?: string | undefined;
}

export interface StudyBarRenderOptions extends TrailRenderOptions {
  readonly options?: readonly StudyBarSegmentOption[] | undefined;
  readonly groupLabel?: string | undefined;
  readonly narrow?: boolean | undefined;
  readonly chatOpen?: boolean | undefined;
  readonly side?: 'board' | 'chat' | undefined;
  readonly onToggleChat?: (() => void) | undefined;
  readonly onShowSide?: ((side: 'board' | 'chat') => void) | undefined;
  readonly rightContent?: HTMLElement | undefined;
}

export function renderTrail(host: HTMLElement, options: TrailRenderOptions): HTMLElement {
  const doc = host.ownerDocument;
  const copy = studyText(options.locale ?? 'zh');
  const levels = options.levels;
  const back = levels[levels.length - 1];
  const nav = make(doc, 'nav', 'dt2-bar-left');
  nav.setAttribute('aria-label', copy.trail);
  nav.setAttribute('data-depth', String(levels.length));

  if (back) {
    const backBtn = make(doc, 'button', 'dt2-btn dt2-btn-quiet dt2-btn-icon');
    backBtn.type = 'button';
    backBtn.dataset.dt2Action = back.at;
    backBtn.setAttribute('aria-label', copy.backTo(back.label));
    backBtn.title = copy.backTo(back.label);
    backBtn.appendChild(options.design.createIcon(doc, 'back'));
    onClick(options.owner, backBtn, () => back.go());
    nav.appendChild(backBtn);
  }
  if (options.cover !== undefined) nav.appendChild(options.design.createCover(doc, options.cover));

  for (const { at, label, go } of levels) {
    const crumb = make(doc, 'button', 'dt2-crumb');
    crumb.type = 'button';
    crumb.dataset.dt2Crumb = at;
    crumb.title = plainMath(label);
    crumb.appendChild(options.design.createLine(doc, label));
    onClick(options.owner, crumb, () => go());
    nav.append(crumb, (() => {
      const gap = make(doc, 'i', 'dt2-crumb-gap');
      gap.setAttribute('aria-hidden', 'true');
      return gap;
    })());
  }

  const titleEl = make(doc, 'h1', 'dt2-bar-title');
  titleEl.title = plainMath(options.title);
  titleEl.appendChild(options.design.createLine(doc, options.title));
  nav.appendChild(titleEl);
  host.appendChild(nav);
  return nav;
}

export function renderStudyBar(host: HTMLElement, options: StudyBarRenderOptions): HTMLElement {
  const doc = host.ownerDocument;
  const copy = studyText(options.locale ?? 'zh');
  const header = make(doc, 'header', 'dt2-bar');
  header.setAttribute('data-window-drag', '');
  host.appendChild(header);

  renderTrail(header, {
    owner: options.owner,
    design: options.design,
    locale: options.locale ?? 'zh',
    levels: options.levels,
    title: options.title,
    ...(options.cover !== undefined ? { cover: options.cover } : {}),
  });

  const segOptions = options.options ?? [];
  if (segOptions.length > 0) {
    const seg = make(doc, 'div', 'dt2-seg');
    seg.setAttribute('role', 'group');
    seg.dataset.of = String(segOptions.length);
    seg.setAttribute('data-at', String(Math.max(0, segOptions.findIndex(({ on }) => on))));
    seg.setAttribute('aria-label', options.groupLabel ?? copy.switchLabel);
    for (const item of segOptions) {
      const btn = make(doc, 'button', 'dt2-seg-item');
      btn.type = 'button';
      btn.setAttribute('aria-pressed', String(item.on));
      btn.dataset.dt2Mode = item.key;
      btn.title = item.label;
      btn.append(options.design.createIcon(doc, item.icon, 16), make(doc, 'span', undefined, item.label));
      onClick(options.owner, btn, () => item.go());
      seg.appendChild(btn);
    }
    header.appendChild(seg);
  } else {
    header.appendChild(make(doc, 'span'));
  }

  const right = make(doc, 'div', 'dt2-bar-right');
  if (options.rightContent) right.appendChild(options.rightContent);
  if (options.narrow) {
    const side = options.side ?? 'board';
    const other: 'board' | 'chat' = side === 'board' ? 'chat' : 'board';
    const btn = make(doc, 'button', 'dt2-btn');
    btn.type = 'button';
    btn.dataset.dt2Action = `show-${other}`;
    btn.append(options.design.createIcon(doc, other, 16), doc.createTextNode(copy.show[other]));
    onClick(options.owner, btn, () => options.onShowSide?.(other));
    right.appendChild(btn);
  } else {
    const chatOpen = options.chatOpen ?? false;
    const btn = make(doc, 'button', 'dt2-btn dt2-btn-quiet');
    btn.type = 'button';
    btn.dataset.dt2Action = 'toggle-chat';
    btn.setAttribute('aria-expanded', String(chatOpen));
    btn.append(options.design.createIcon(doc, 'chat', 16), doc.createTextNode(chatOpen ? copy.closeChat : copy.openChat));
    onClick(options.owner, btn, () => options.onToggleChat?.());
    right.appendChild(btn);
  }
  header.appendChild(right);
  return header;
}
