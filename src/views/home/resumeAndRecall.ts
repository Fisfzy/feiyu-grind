import { Component } from 'obsidian';

import { dayDate, dayNumber } from '../../core/model/course/types';
import type { RecallCard, RecallView } from '../../core/model/recall';
import type { StudyTopic } from '../../core/model/study';
import type { DesignKit } from '../design/contracts';
import { callVoid, make, onClick, setAttr } from './dom';
import type { StudyCopy } from './text';
import { nameOf, progressText, resumeText, studyText, whenText } from './text';
import { TopicMenu } from './topicMenu';
import type { HomeDataProvider, TopicActions } from './types';

export interface ResumeOptions {
  readonly doc: Document;
  readonly design: DesignKit;
  readonly provider: HomeDataProvider;
  readonly locale: 'zh' | 'en';
  readonly topic: StudyTopic;
  readonly actions?: TopicActions;
  readonly quiet?: boolean | undefined;
  readonly now?: Date | undefined;
}

export class Resume extends Component {
  readonly el: HTMLElement;

  private readonly design: DesignKit;
  private readonly provider: HomeDataProvider;
  private readonly locale: 'zh' | 'en';
  private readonly copy: StudyCopy;
  private readonly now: Date | undefined;
  private topic: StudyTopic;
  private quiet: boolean;
  private readonly menu: TopicMenu;
  private goBtn: HTMLButtonElement | null = null;

  constructor(options: ResumeOptions) {
    super();
    this.design = options.design;
    this.provider = options.provider;
    this.locale = options.locale;
    this.copy = studyText(this.locale);
    this.now = options.now;
    this.topic = options.topic;
    this.quiet = options.quiet ?? false;
    this.el = make(options.doc, 'section', 'dt2-resume');
    const actions = options.actions ?? {
      arrange: (topic, change) => callVoid(() => this.provider.arrangeTopic(topic.sessionId, change)),
      remove: (topic) => this.provider.removeTopic(topic.sessionId),
    };
    this.menu = new TopicMenu(this, this.el, this.design, this.copy, actions, () => this.renderBody());

    onClick(this, this.el, (event) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      if (target.closest('[data-dt2-action="resume"]')) {
        const course = this.topic.course;
        const to = course?.phase === 'learning' ? 'next' : 'route';
        callVoid(() => this.provider.openTopic(this.topic.sessionId, to));
      } else if (target.closest('.dt2-resume-open')) {
        callVoid(() => this.provider.openTopic(this.topic.sessionId));
      } else {
        const btn = target.closest('button');
        if (btn) this.menu.handleClick(btn, this.topic);
      }
    });
    this.renderBody();
  }

  get sessionId(): string {
    return this.topic.sessionId;
  }

  update(topic: StudyTopic, quiet: boolean): void {
    const changed = topic !== this.topic;
    this.topic = topic;
    this.setQuiet(quiet);
    if (changed && !this.menu.renameInput(topic)) this.renderBody();
  }

  setQuiet(quiet: boolean): void {
    this.quiet = quiet;
    if (this.goBtn) this.goBtn.className = quiet ? 'dt2-btn' : 'dt2-btn dt2-btn-accent';
  }

  private renderBody(): void {
    const { topic, copy } = this;
    this.el.setAttribute('data-dt2-latest', topic.sessionId);
    const doc = this.el.ownerDocument;

    const input = this.menu.renameInput(topic);
    if (input) {
      this.goBtn = null;
      this.el.replaceChildren(input);
      return;
    }

    const openBtn = make(doc, 'button', 'dt2-resume-open');
    openBtn.type = 'button';
    const nameSpan = make(doc, 'span', 'dt2-resume-name');
    nameSpan.appendChild(this.design.createLine(doc, topic.title));
    openBtn.append(
      this.design.createCover(doc, nameOf(topic)),
      nameSpan,
      make(doc, 'span', 'dt2-resume-at', `${progressText(copy, topic)} · ${whenText(copy, this.locale, topic.lastAt, this.now ?? new Date())}`),
    );

    const goBtn = make(doc, 'button', this.quiet ? 'dt2-btn' : 'dt2-btn dt2-btn-accent', resumeText(copy, topic));
    goBtn.type = 'button';
    goBtn.dataset.dt2Action = 'resume';
    this.goBtn = goBtn;
    const actions = make(doc, 'div', 'dt2-resume-actions');
    actions.append(goBtn, this.menu.buildMenuBox(topic));
    this.el.replaceChildren(openBtn, actions);
  }
}

const ROUND = 10;
const daysTo = (today: string, date: string): number => dayNumber(today, date) - 1;

export interface RecallRound {
  readonly cards: readonly RecallCard[];
  readonly week: readonly { readonly date: string; readonly count: number }[];
}

export function recallRound(view: RecallView, openable: (sessionId: string) => boolean): RecallRound {
  const open = view.coming.filter(({ sessionId }) => openable(sessionId));
  return {
    cards: view.cards.filter(({ sessionId }) => openable(sessionId)).slice(0, ROUND),
    week: Array.from({ length: 7 }, (_, i) => {
      const date = dayDate(view.today, i + 2);
      return { date, count: open.reduce((sum, one) => sum + (one.date === date ? one.count : 0), 0) };
    }),
  };
}

export function recallTeaserVisible(view: RecallView | null, openable: (sessionId: string) => boolean): boolean {
  if (!view) return false;
  const { cards, week } = recallRound(view, openable);
  return cards.length > 0 || Boolean(week.find((day) => day.count > 0));
}

export interface RecallTeaserOptions {
  readonly doc: Document;
  readonly design: DesignKit;
  readonly provider: HomeDataProvider;
  readonly locale: 'zh' | 'en';
  readonly view: RecallView;
  readonly openable?: ((sessionId: string) => boolean) | undefined;
}

export class RecallTeaser extends Component {
  readonly el: HTMLElement;

  private readonly design: DesignKit;
  private readonly provider: HomeDataProvider;
  private readonly copy: StudyCopy;
  private view: RecallView;
  private openable: (sessionId: string) => boolean;

  constructor(options: RecallTeaserOptions) {
    super();
    this.design = options.design;
    this.provider = options.provider;
    this.copy = studyText(options.locale);
    this.view = options.view;
    this.openable = options.openable ?? (() => true);
    this.el = make(options.doc, 'section', 'dt2-recall');
    onClick(this, this.el, (event) => {
      const target = event.target;
      if (target instanceof Element && target.closest('[data-dt2-action="recall"]')) {
        callVoid(() => this.provider.openRecall());
      }
    });
    this.renderBody();
  }

  setView(view: RecallView, openable?: (sessionId: string) => boolean): void {
    this.view = view;
    if (openable) this.openable = openable;
    this.renderBody();
  }

  private renderBody(): void {
    const doc = this.el.ownerDocument;
    const { cards, week } = recallRound(this.view, this.openable);
    const soon = week.find((day) => day.count > 0);
    const count = cards.length;
    this.el.setAttribute('data-dt2-recall', String(count));

    const fan = make(doc, 'span', 'dt2-fan');
    fan.setAttribute('aria-hidden', 'true');
    setAttr(fan, 'data-empty', count === 0 ? '' : undefined);
    const badge = make(doc, 'b');
    if (count === 0) badge.appendChild(this.design.createIcon(doc, 'check', 18));
    else badge.textContent = String(count);
    fan.append(make(doc, 'i'), make(doc, 'i'), badge);

    const body = make(doc, 'div', 'dt2-resume-body');
    body.append(
      make(doc, 'h2', undefined, this.copy.recall),
      make(doc, 'p', undefined, count > 0 ? this.copy.recallHint(count) : soon ? this.copy.recallNext(daysTo(this.view.today, soon.date), soon.count) : ''),
    );
    this.el.replaceChildren(fan, body);
    if (count > 0) {
      const go = make(doc, 'button', 'dt2-btn', this.copy.recallGo);
      go.type = 'button';
      go.dataset.dt2Action = 'recall';
      this.el.appendChild(go);
    }
  }
}
