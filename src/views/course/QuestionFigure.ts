import type { Component } from 'obsidian';

import { mountQuestionFigure } from '@/circuit/question';
import { hasPicture, type Pictured } from '@/core/model/course/figure';
import type { Locale } from '@/core/model/lecture/types';
import { mountChalkBoard, mountStillFigure } from '@/views/board/mount';
import { attachBoardStyles } from '@/views/board/styles';
import { createDiv } from '@/views/shared/dom';
import type { I18n } from '@/views/shared/i18n';

/** Quiz, homework and recall use the same board and reveal only the givens until answered. */
export function renderQuestionFigure(parent: HTMLElement, picture: Pictured, answered: boolean, owner: Component, _i18n: I18n, locale: Locale): HTMLElement | undefined {
  if (!hasPicture(picture)) return;
  const { figure, circuit, lab } = picture;
  const host = parent.appendChild(createDiv({ className: 'dsh-grind-quiz-figure', attrs: {
    'data-question-figure': figure?.type ?? (circuit ? 'circuit' : 'lab'), 'data-answered': String(answered),
  } }, parent.ownerDocument));
  if (figure) {
    attachBoardStyles(host, owner);
    owner.register(figure.type === 'chalk'
      ? mountChalkBoard(host, {figure, answered, locale})
      : mountStillFigure(host, {figure, answered, locale}));
  } else {
    host.classList.add('dt2-still');
    const mounted = mountQuestionFigure(host, { circuit, lab, answered, zh: locale === 'zh' });
    owner.register(() => mounted.destroy());
  }
  owner.register(() => host.remove());
  return host;
}
