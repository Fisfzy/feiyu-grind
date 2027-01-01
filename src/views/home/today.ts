import { Component } from 'obsidian';

import { localDay } from '../../core/model/course/types';
import type { Locale } from '../../core/model/schema';
import type { ActivityDay } from '../../core/model/study';
import type { DesignKit } from '../design/contracts';
import { make, setAttr } from './dom';
import { Releases, serial } from './releases';
import type { StudyCopy } from './text';
import { quoteOf, studyText } from './text';
import type { HomeActivitySnapshot } from './types';

const DAY_MS = 86_400_000;
const dateOf = (at: number): string => new Date(at * DAY_MS).toISOString().slice(0, 10);
const WEEKS = 40;

/** Recheck on wake and schedule against local midnight, including 23/25-hour days. */
export function watchToday(doc: Document, refresh: () => void, now: () => Date = () => new Date()): () => void {
  const view = doc.defaultView ?? window;
  let day = localDay(now());
  let timer: number;
  let disposed = false;
  const look = (): void => {
    if (disposed) return;
    view.clearTimeout(timer);
    const date = now();
    const next = new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1);
    timer = view.setTimeout(look, Math.max(1, Math.min(60_000, next.getTime() - date.getTime())));
    const current = localDay(date);
    if (day === current) return;
    day = current;
    refresh();
  };
  look();
  doc.addEventListener('visibilitychange', look);
  view.addEventListener('focus', look);
  return () => {
    disposed = true;
    view.clearTimeout(timer);
    doc.removeEventListener('visibilitychange', look);
    view.removeEventListener('focus', look);
  };
}

export function shortDate(date: Date, locale: Locale, now: Date): string {
  return date.toLocaleDateString(locale === 'zh' ? 'zh-CN' : 'en', {
    month: locale === 'zh' ? 'long' : 'short', day: 'numeric',
    ...(date.getFullYear() === now.getFullYear() ? {} : { year: 'numeric' }),
  });
}

/** 五档深浅。听一步算一份，答一题算两份：答题比听讲费劲。 */
export function levelOf(day: ActivityDay | undefined): 0 | 1 | 2 | 3 | 4 {
  const done = day ? day.steps + day.answers * 2 : 0;
  return done === 0 ? 0 : done < 10 ? 1 : done < 25 ? 2 : done < 60 ? 3 : 4;
}

export interface TodayOptions {
  readonly doc: Document;
  readonly design: DesignKit;
  readonly locale: Locale;
  readonly now?: Date;
  readonly activity?: HomeActivitySnapshot | null;
}

export class Today extends Component {
  readonly el: HTMLElement;

  private readonly doc: Document;
  private readonly design: DesignKit;
  private readonly locale: Locale;
  private readonly now: Date;
  private readonly today: string;
  private readonly at: number;
  private readonly copy: StudyCopy;
  private turns = 0;
  private activity: HomeActivitySnapshot | null;
  private hoverDate: string | null = null;

  private readonly quoteFrom: Text;
  private readonly logEl: HTMLElement;
  private readonly heatGrid: HTMLElement;
  private readonly heatClip: HTMLElement;
  private readonly heatSummary: HTMLElement;
  private readonly factsEl: HTMLElement;
  private cheerEl: HTMLImageElement | null = null;

  constructor(options: TodayOptions) {
    super();
    this.doc = options.doc;
    this.design = options.design;
    this.locale = options.locale;
    this.now = options.now ?? new Date();
    this.activity = options.activity ?? null;
    this.copy = studyText(this.locale);
    this.today = localDay(this.now);
    this.at = serial(this.today);
    const { doc } = this;

    this.el = make(doc, 'section', 'dt2-today');
    this.el.setAttribute('data-dt2-today', this.today);

    const top = make(doc, 'div', 'dt2-today-top');
    const say = make(doc, 'div', 'dt2-today-say');
    const dateH = make(doc, 'h1', 'dt2-today-date');
    const tag = this.locale === 'zh' ? 'zh-CN' : 'en';
    dateH.append(
      doc.createTextNode(this.now.toLocaleDateString(tag, { month: 'long', day: 'numeric' })),
      make(doc, 'small', undefined, this.now.toLocaleDateString(tag, { weekday: 'long' })),
    );
    const bubble = make(doc, 'figure', 'dt2-bubble');
    const bubbleQuote = make(doc, 'blockquote', undefined, this.currentQuote().text);
    const caption = make(doc, 'figcaption');
    this.quoteFrom = doc.createTextNode(this.currentQuote().from);
    const anotherBtn = make(doc, 'button', 'dt2-btn dt2-btn-quiet dt2-btn-icon');
    anotherBtn.type = 'button';
    anotherBtn.dataset.dt2Action = 'another-quote';
    anotherBtn.setAttribute('aria-label', this.copy.anotherQuote);
    anotherBtn.title = this.copy.anotherQuote;
    anotherBtn.appendChild(this.design.createIcon(doc, 'refresh', 16));
    caption.append(this.quoteFrom, anotherBtn);
    bubble.append(bubbleQuote, caption);
    say.append(dateH, bubble);
    top.appendChild(say);
    this.el.appendChild(top);

    this.registerDomEvent(anotherBtn, 'click', () => {
      this.turns += 1;
      this.renderQuote();
    });
    this.register(options.design.subscribePlain(() => this.renderCheer()));
    this.renderCheer();

    this.logEl = make(doc, 'div', 'dt2-today-log');
    const heat = make(doc, 'div', 'dt2-heat');
    this.heatClip = make(doc, 'div', 'dt2-heat-clip');
    this.heatClip.setAttribute('role', 'img');
    this.heatGrid = make(doc, 'div', 'dt2-heat-grid');
    this.heatClip.appendChild(this.heatGrid);
    const foot = make(doc, 'p', 'dt2-heat-foot');
    this.heatSummary = make(doc, 'span');
    const key = make(doc, 'span', 'dt2-heat-key');
    key.setAttribute('aria-hidden', 'true');
    key.appendChild(doc.createTextNode(this.copy.fewer));
    for (const level of [0, 1, 2, 3, 4] as const) {
      const swatch = make(doc, 'i');
      swatch.setAttribute('data-level', String(level));
      key.appendChild(swatch);
    }
    key.appendChild(doc.createTextNode(this.copy.plenty));
    foot.append(this.heatSummary, key);
    heat.append(this.heatClip, foot);

    this.registerDomEvent(heat, 'mouseleave', () => {
      this.hoverDate = null;
      this.renderHeatSummary();
    });
    this.registerDomEvent(this.heatClip, 'mouseover', (event) => {
      const target = event.target;
      this.hoverDate = target instanceof HTMLElement ? target.dataset.day ?? null : null;
      this.renderHeatSummary();
    });

    this.factsEl = make(doc, 'div', 'dt2-today-facts');
    const releases = new Releases({ doc, design: this.design, locale: this.locale, today: this.today });
    this.addChild(releases);
    this.logEl.append(heat, this.factsEl, releases.el);
    this.el.appendChild(this.logEl);
    this.renderActivity();
  }

  insertComposer(composer: HTMLElement): void {
    if (this.logEl.previousElementSibling !== composer) this.logEl.before(composer);
  }

  setActivity(activity: HomeActivitySnapshot | null): void {
    this.activity = activity;
    this.renderActivity();
  }

  private currentQuote(): { readonly text: string; readonly from: string } {
    return quoteOf(this.locale, this.at + this.turns);
  }

  private renderQuote(): void {
    const quote = this.currentQuote();
    this.el.querySelector('.dt2-bubble blockquote')?.replaceWith(make(this.doc, 'blockquote', undefined, quote.text));
    this.quoteFrom.textContent = quote.from;
  }

  private renderCheer(): void {
    this.cheerEl?.remove();
    this.cheerEl = this.design.createCheerFigure(this.doc, this.at);
    const top = this.el.querySelector('.dt2-today-top');
    if (this.cheerEl && top) top.appendChild(this.cheerEl);
  }

  private renderActivity(): void {
    setAttr(this.logEl, 'data-waiting', this.activity === null ? '' : undefined);
    this.renderHeatmap();
    this.renderFacts();
  }

  private renderHeatmap(): void {
    const { doc } = this;
    const days = this.activity?.days ?? [];
    const byDate = new Map(days.map((day) => [day.date, day]));
    const now = this.at;
    // 1970-01-01 是星期四。中文一周从星期一开始，英文从星期天开始
    const weekday = (now + (this.locale === 'zh' ? 3 : 4)) % 7;
    const start = now - weekday - (WEEKS - 1) * 7;
    const tag = this.locale === 'zh' ? 'zh-CN' : 'en';
    const month = (date: string): string => new Date(`${date}T00:00`).toLocaleDateString(tag, { month: 'short' });

    const weeks: HTMLElement[] = [];
    for (let week = 0; week < WEEKS; week += 1) {
      const first = start + week * 7;
      const turn = Array.from({ length: 7 }, (_, i) => dateOf(first + i)).find((date) => date.endsWith('-01'));
      const weekEl = make(doc, 'div', 'dt2-heat-week');
      weekEl.appendChild(make(doc, 'span', undefined, turn && serial(turn) <= now ? month(turn) : ''));
      for (let i = 0; i < 7; i += 1) {
        const at = first + i;
        const date = dateOf(at);
        if (at > now) {
          const future = make(doc, 'i');
          future.setAttribute('data-future', '');
          weekEl.appendChild(future);
        } else {
          const cell = make(doc, 'i');
          cell.setAttribute('data-day', date);
          cell.setAttribute('data-level', String(levelOf(byDate.get(date))));
          if (at === now) cell.setAttribute('data-today', '');
          weekEl.appendChild(cell);
        }
      }
      weeks.push(weekEl);
    }
    this.heatGrid.replaceChildren(...weeks);
    this.renderHeatSummary();
  }

  private renderHeatSummary(): void {
    const days = this.activity?.days ?? [];
    const byDate = new Map(days.map((day) => [day.date, day]));
    const active = days.filter((day) => levelOf(day) > 0).length;
    const summary = active === 0 ? this.copy.noDays : this.copy.daysLearned(active);
    this.heatClip.setAttribute('aria-label', summary);
    const hover = this.hoverDate;
    if (hover === null) {
      this.heatSummary.textContent = summary;
    } else {
      const name = shortDate(new Date(hover + 'T00:00'), this.locale, this.now);
      this.heatSummary.textContent = `${name} · ${this.copy.dayDone(byDate.get(hover)?.steps ?? 0, byDate.get(hover)?.answers ?? 0)}`;
    }
  }

  private renderFacts(): void {
    const { doc } = this;
    const first = this.activity?.firstAt ? localDay(new Date(this.activity.firstAt)) : null;
    const since = first === null ? 0 : this.at - serial(first);
    const recent = (this.activity?.days ?? []).filter((day) => this.at - serial(day.date) < 7 && levelOf(day) > 0);
    const week = recent.length;
    const steps = recent.reduce((sum, day) => sum + day.steps, 0);
    const answers = recent.reduce((sum, day) => sum + day.answers, 0);
    const short = (date: string): string => shortDate(new Date(date + 'T00:00'), this.locale, this.now);

    const fact = (label: string, bigText: string, unit: string, note: string): HTMLElement => {
      const box = make(doc, 'div', 'dt2-today-fact');
      const big = make(doc, 'p', 'dt2-today-big');
      big.appendChild(doc.createTextNode(bigText));
      if (unit) big.appendChild(make(doc, 'small', undefined, unit));
      box.append(make(doc, 'p', undefined, label), big, make(doc, 'p', undefined, note));
      return box;
    };

    this.factsEl.replaceChildren(
      fact(
        this.copy.firstTime,
        since === 0 ? this.copy.firstToday : String(since),
        since === 0 ? '' : this.copy.daysAgoUnit,
        first === null || since === 0 ? this.copy.firstTodayNote : this.copy.firstNote(short(first)),
      ),
      fact(this.copy.thisWeek, String(week), this.copy.daysUnit, this.copy.thisWeekNote(steps, answers)),
    );
  }
}
