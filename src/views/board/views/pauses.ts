import type { Component } from 'obsidian';

import { type Pause, pausesOf } from '@/core/model/lecture/pauses';
import { handsOf } from '@/core/model/lecture/pending';
import { type LectureView, stepKey } from '@/core/model/lecture/types';
import { createIcon } from '@/views/design/icons';
import { createLine } from '@/views/design/words';
import type { TranslateFn } from '@/views/shared/i18n';

export function renderPauses(end: HTMLElement, owner: Component, view: LectureView, t: TranslateFn, locate: (at: string) => void): void {
  const pauses = pausesOf(view);
  for (const hand of handsOf(view.lecture)) {
    if (!hand.asked && !hand.question) continue;
    const cursor = hand.cursor ?? view.lecture.cursor;
    pauses.push({
      id: hand.id, kind: hand.asked ? 'circle' : 'ask',
      what: hand.asked?.words ?? hand.question!, said: hand.asked ? hand.question ?? '' : '',
      at: hand.asked?.at ?? (cursor && stepKey(cursor.segmentId, cursor.step)),
    });
  }
  if (!pauses.length) return;
  const doc = end.ownerDocument;
  const panel = end.appendChild(doc.createElement('section'));
  panel.className = 'dt2-wb-pauses';
  panel.dataset.dt2WbPauses = String(pauses.length);
  panel.appendChild(doc.createElement('h4')).textContent = t('wb.pausesHere');
  const list = panel.appendChild(doc.createElement('ul'));
  const icons = { circle: 'circle', ask: 'hand', guess: 'edit', pick: 'close', wrote: 'edit', told: 'chat', left: 'plus' } as const;
  const place = (pause: Pause): string | undefined => pause.at ?? (pause.answer && stepKey(pause.answer.id, 0));
  for (const pause of pauses) {
    const at = place(pause);
    const button = list.appendChild(doc.createElement('li')).appendChild(doc.createElement('button'));
    button.type = 'button';
    button.dataset.dt2WbPause = pause.id;
    button.dataset.kind = pause.kind;
    const dot = button.appendChild(doc.createElement('span'));
    dot.className = 'dt2-wb-pause-dot';
    dot.appendChild(createIcon(doc, icons[pause.kind], 16));
    const lines = button.appendChild(doc.createElement('span'));
    lines.appendChild(doc.createElement('b')).appendChild(createLine(doc, pause.what));
    const detail = pause.said || pause.during || pause.answer?.title;
    if (detail) lines.appendChild(doc.createElement('small')).appendChild(createLine(doc, detail));
    if (at) {
      button.title = t('wb.pauseLook');
      button.appendChild(createIcon(doc, 'forward', 16));
      owner.registerDomEvent(button, 'click', () => locate(at));
    } else button.disabled = true;
  }
}
