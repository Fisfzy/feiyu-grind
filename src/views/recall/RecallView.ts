import { Component } from 'obsidian';

import { toGrindError } from '@/contracts/errors';
import { isCourseId } from '@/contracts/ids';
import type { Picked } from '@/core/model/course/picks';
import { dayDate } from '@/core/model/course/types';
import type { RecallCard, RecallReply, RecallView as RecallViewModel } from '@/core/model/recall';
import type { RecallService } from '@/core/recall/RecallService';
import { design, renderPageBar, resultPips } from '@/views/course/design';
import { renderQuestionCard } from '@/views/course/questionCard';
import { createLine } from '@/views/design/words';
import { watchToday } from '@/views/home/today';
import { createDiv, createEl, createSpan } from '@/views/shared/dom';
import { buzzOnTap } from '@/views/shared/press';
import type { RouteRenderer } from '@/views/shell/types';

const ROUND_SIZE = 10;

function optionOrder(card: RecallCard): number[] {
  const order = card.options.map((_, index) => index);
  if (!card.fixed) {
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [order[i], order[j]] = [order[j]!, order[i]!];
    }
  }
  return order;
}

function mapChoice(choice: Picked, to: (index: number) => number): Picked {
  return typeof choice === 'number' ? to(choice) : choice.map(to).sort((a, b) => a - b);
}

export interface RecallPageRendererOptions {
  readonly recall: RecallService;
}

function renderWeek(host: HTMLElement, model: RecallViewModel, replies: readonly Partial<RecallReply>[], zh: boolean): void {
  const doc = host.ownerDocument;
  const counts = new Map<string, number>();
  for (const { date, count } of model.coming) counts.set(date, (counts.get(date) ?? 0) + count);
  for (const { due } of replies) {
    if (due) counts.set(due, (counts.get(due) ?? 0) + 1);
  }
  const week = Array.from({ length: 7 }, (_, i) => {
    const date = dayDate(model.today, i + 2);
    return { date, count: counts.get(date) ?? 0 };
  });
  const most = Math.max(1, ...week.map((day) => day.count));
  const chart = host.appendChild(createEl('figure', { className: 'dsh-grind-recall-coming dt2-week' }, doc));
  chart.append(createEl('figcaption', { text: zh ? '未来七天的回顾' : 'Reviews in the next seven days' }, doc));
  const list = chart.appendChild(createEl('ol', {}, doc));
  for (const { date, count } of week) {
    const label = zh ? `${date} · ${count} 张` : `${date} · ${count} cards`;
    const day = list.appendChild(createEl('li', { title: label, attrs: { 'data-count': String(count), 'aria-label': label } }, doc));
    const weekday = new Date(date + 'T00:00').toLocaleDateString(zh ? 'zh-CN' : 'en', { weekday: 'short' });
    const bar = createEl('i', {}, doc);
    bar.style.setProperty('height', (count === 0 ? 3 : 8 + count / most * 44) + 'px');
    day.append(createSpan({ text: count ? String(count) : '' }, doc), bar, createEl('small', { text: weekday }, doc));
  }
}

export function createRecallPageRouteRenderer({ recall }: RecallPageRendererOptions): RouteRenderer {
  return (ctx) => {
    const doc = ctx.containerEl.ownerDocument;
    const locale = ctx.i18n.getLocale();
    const zh = locale === 'zh';
    const home = (): void => ctx.navigate({ kind: 'home' });
    const root = ctx.containerEl.appendChild(createDiv({
      className: 'dsh-grind-recall-page dt2-home dt2-recall-page', attrs: { 'data-dt2-root': 'recall' },
    }, doc));
    ctx.component.register(design.applyBackdrop(root));
    ctx.component.register(buzzOnTap(root));
    renderPageBar(root, {
      owner: ctx.component, locale, title: zh ? '今日回顾' : 'Review today',
      levels: [{ at: 'home', label: zh ? '主页' : 'Home', go: home }],
    });
    const canvas = root.appendChild(createDiv({ className: 'dt2-course' }, doc));
    let disposed = false;
    let nextDay = false;
    let epoch = 0;
    let scope: Component | undefined;
    let selected: Picked | null | undefined;
    let submitting = false;
    let index = 0;
    const replies: Partial<RecallReply>[] = [];
    let round: RecallCard[] = [];
    const missed: RecallCard[] = [];
    let practice = false;
    let order: number[] = [];
    let feedback: Partial<RecallReply> | undefined;

    const answer = async (card: RecallCard, choice: Picked | null): Promise<Partial<RecallReply>> => {
      const cardId = practice ? recall.practiceId(card.id) : card.id;
      const original = choice === null ? null : mapChoice(choice, i => order[i]!);
      const result = await ctx.controller.answerRecall(cardId, original, ctx.signal);
      const reply = recall.lastReply(cardId);
      return reply ? { ...reply, right: mapChoice(reply.right, i => order.indexOf(i)) } : {
        ...(result.correct !== undefined && { correct: result.correct }),
        ...(result.due !== undefined && { due: result.due }),
      };
    };

    const renderSummary = (model: RecallViewModel, owner: Component): void => {
      const results = replies.flatMap(({ correct }) => correct === undefined ? [] : [correct]);
      const right = results.filter(Boolean).length;
      const empty = model.cards.length === 0;
      const score = `${right}/${results.length}`;
      const done = canvas.appendChild(createDiv({
        className: 'dsh-grind-review-finish dt2-recall-done',
        attrs: { 'data-review-summary': score, 'data-dt2-recall-done': score },
      }, doc));
      const tutor = design.createTutorFigure(doc);
      if (tutor) done.append(tutor);
      const content = done.appendChild(createDiv({}, doc));
      if (empty) {
        content.append(createEl('h2', {
          className: 'dsh-grind-empty-note', attrs: { 'data-recall-empty': 'true' },
          text: zh ? '今天没有到期的回顾卡片' : 'No cards due today',
        }, doc));
      } else {
        content.append(createEl('h2', { text: zh ? '本轮回顾完成' : 'Review session complete' }, doc),
          resultPips(doc, results),
          createEl('p', { className: 'dt2-muted', text: zh ? `答对 ${score}` : `${right} of ${results.length} right` }, doc));
      }
      renderWeek(content, model, replies, zh);
      const actions = content.appendChild(createDiv({ className: 'dt2-row' }, doc));
      ctx.controls.button(actions, owner, {
        text: zh ? '返回主页' : 'Back home', className: 'dt2-btn dt2-btn-accent dt2-btn-lg', onClick: home,
      }).el.dataset.action = 'recall-back-home';
      const more = model.cards.length > ROUND_SIZE;
      ctx.controls.button(actions, owner, {
        text: more ? (zh ? '再来一轮' : 'Another round') : (zh ? '重新加载今日回顾' : 'Reload review'), className: 'dt2-btn dt2-btn-quiet', onClick: () => void load(),
      }).el.dataset.action = more ? 'next-recall-round' : 'reload-recall';
    };

    const render = (model: RecallViewModel): void => {
      if (scope) ctx.component.removeChild(scope);
      const owner = scope = ctx.component.addChild(new Component());
      canvas.replaceChildren();
      const card = round[index];
      if (!card) {
        renderSummary(model, owner);
        return;
      }
      if (!order.length) order = optionOrder(card);
      const host = canvas.appendChild(createDiv({ className: 'dt2-cq' }, doc));
      if (practice) host.append(createDiv({
        className: 'dt2-muted', attrs: { 'data-recall-practice': 'true' },
        text: zh ? '错题再试一次，不改变复习时间。' : 'Try missed cards once more. Your schedule stays the same.',
      }, doc));
      const deck = host.appendChild(createDiv({
        className: 'dt2-deck', attrs: { 'data-left': String(Math.min(2, round.length - index - 1)) },
      }, doc));
      const from = createSpan({ className: 'dt2-recall-from' }, doc);
      from.append(design.createCover(doc, card.topic), createLine(doc, [card.topic, card.lesson].filter(Boolean).join(' · ')));
      const reply = feedback;
      const box = renderQuestionCard({
        parent: deck, ctx: { ...ctx, component: owner }, locale, kind: 'recall', from, index,
        item: { ...card, ...reply, options: order.map(i => card.options[i]!), chosen: selected },
        total: round.length, answered: !!reply, selected,
        onSelect: (choice) => { selected = choice; },
        onSubmit: async (choice) => {
          if (submitting || feedback) return;
          submitting = true;
          const ticket = ++epoch;
          try {
            const result = await answer(card, choice);
            if (disposed || ctx.signal.aborted || ticket !== epoch) return;
            feedback = result;
            if (!practice) {
              replies.push(result);
              if (result.correct === false) missed.push(card);
            }
            render(model);
          } finally {
            submitting = false;
            if (nextDay) void load();
          }
        },
        onNext: () => {
          index++;
          if (index === round.length && !practice && missed.length) {
            practice = true;
            round = missed;
            index = 0;
          }
          selected = undefined;
          feedback = undefined;
          order = [];
          render(model);
        },
        afterVerdict: (feedback) => {
          const due = feedback.appendChild(createEl('p', { className: 'dt2-recall-due' }, doc));
          if (reply?.due !== undefined) {
            const text = reply.due === null ? (zh ? '5 轮全部答对，不再安排' : 'All five rounds complete')
              : zh ? `下次复习：${reply.due}` : `Next review: ${reply.due}`;
            due.append(createSpan({ text }, doc));
          }
          const courseId = card.sessionId;
          if (isCourseId(courseId)) {
            const lesson = ctx.controls.button(due, owner, {
              className: 'dt2-btn-link', text: zh ? '回到这节课' : 'Back to lesson',
              onClick: () => ctx.navigate({
                kind: recall.isTestLesson(card) ? 'course' : 'whiteboard', courseId, lessonId: card.lessonId,
              }),
            });
            lesson.el.dataset.dt2Action = 'recall-lesson';
            lesson.el.dataset.action = 'recall-lesson';
          }
        },
      });
      box.dataset.cardId = card.id;
    };

    const load = async (): Promise<void> => {
      if (submitting || disposed || ctx.signal.aborted) return;
      const ticket = ++epoch;
      nextDay = false;
      if (scope) ctx.component.removeChild(scope);
      scope = undefined;
      canvas.replaceChildren(createDiv({
        className: 'dsh-grind-empty-note', text: zh ? '正在读取今日回顾…' : 'Loading reviews…', attrs: { role: 'status' },
      }, doc));
      try {
        const requested = ctx.route.kind === 'review' ? ctx.route.cardId : undefined;
        const model = await recall.view(undefined, ctx.signal, requested);
        if (disposed || ctx.signal.aborted || ticket !== epoch) return;
        index = 0;
        round = model.cards.slice(0, ROUND_SIZE);
        practice = false;
        missed.length = 0;
        feedback = undefined;
        order = [];
        replies.length = 0;
        selected = undefined;
        render(model);
      } catch (error) {
        if (disposed || ctx.signal.aborted || ticket !== epoch) return;
        const errorView = createDiv({ className: 'dsh-grind-error', text: toGrindError(error).message, attrs: { role: 'alert' } }, doc);
        scope = ctx.component.addChild(new Component());
        ctx.controls.button(errorView, scope, {
          text: zh ? '重试' : 'Retry', className: 'dt2-btn', onClick: () => void load(),
        }).el.dataset.action = 'reload-recall';
        canvas.replaceChildren(errorView);
      }
    };
    ctx.component.register(watchToday(doc, () => {
      if (submitting) nextDay = true;
      else void load();
    }));
    ctx.component.register(ctx.events.subscribe('recall:updated', () => {
      if (!submitting && !replies.length && selected === undefined) void load();
    }));
    ctx.component.register(() => { disposed = true; });
    void load();
    return { refresh: load };
  };
}
