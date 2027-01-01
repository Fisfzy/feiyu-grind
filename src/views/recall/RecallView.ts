import { Component } from 'obsidian';

import { toGrindError } from '@/contracts/errors';
import { type Picked,picks, textOf, togglePick } from '@/core/model/course/picks';
import type { RecallCard, RecallView as RecallViewModel } from '@/core/model/recall';
import type { RecallService } from '@/core/recall/RecallService';
import { renderQuestionFigure } from '@/views/course/QuestionFigure';
import { createDiv } from '@/views/shared/dom';
import type { RouteRenderer } from '@/views/shell/types';

export interface RecallPageRendererOptions {
  readonly recall: RecallService;
}

interface SessionState {
  model: RecallViewModel | null;
  index: number;
  rightCount: number;
  doneCount: number;
  selected: Picked | null | undefined;
  submitting: boolean;
  feedback: { correct: boolean; rightText: string; why: string; due: string | null } | null;
}

export function createRecallPageRouteRenderer(options: RecallPageRendererOptions): RouteRenderer {
  return (ctx) => {
    const doc = ctx.containerEl.ownerDocument;
    const root = createDiv({ className: 'dsh-grind-recall-page' }, doc);
    ctx.containerEl.appendChild(root);
    const zh = ctx.i18n.getLocale() === 'zh';
    const t = {
      empty: zh ? '今天没有到期的回顾卡片' : 'No cards due today',
      progress: (i: number, total: number) => (zh ? `第 ${i} / ${total} 张` : `Card ${i} of ${total}`),
      submit: zh ? '提交答案' : 'Submit',
      unsure: zh ? '不确定' : 'Not sure',
      next: zh ? '下一张' : 'Next card',
      finish: zh ? '本轮回顾完成' : 'Review session complete',
      restart: zh ? '重新加载今日回顾' : 'Reload review',
      home: zh ? '返回主页' : 'Back home',
      chooseHint: zh ? '请先选择一个选项' : 'Choose an option first',
      correct: zh ? '答对了' : 'Correct',
      wrong: zh ? '答错了，明天再来' : 'Not quite — tomorrow again',
      rightAnswer: zh ? '正确答案' : 'Correct answer',
      why: zh ? '解析' : 'Why',
      nextDue: (due: string | null) => (due ? (zh ? `下次复习：${due}` : `Next review: ${due}`) : zh ? '5 轮全部答对，不再安排' : 'All 5 rounds right — no more scheduled'),
      comingTitle: zh ? '接下来几天的安排' : 'Coming up',
      summary: (right: number, total: number) => (zh ? `答对 ${right} / ${total}` : `${right} of ${total} right`),
    };

    const state: SessionState = {
      model: null,
      index: 0,
      rightCount: 0,
      doneCount: 0,
      selected: undefined,
      submitting: false,
      feedback: null,
    };

    let disposed = false;
    let renderEpoch = 0;
    let renderScope: Component | null = null;

    const freshScope = (): Component => {
      if (renderScope) ctx.component.removeChild(renderScope);
      renderScope = ctx.component.addChild(new Component());
      return renderScope;
    };

    const renderFeedbackCard = (card: RecallCard, model: RecallViewModel): void => {
      const scope = freshScope();
      root.replaceChildren();
      const header = createDiv({ className: 'dsh-grind-recall-top' }, doc);
      header.appendChild(createDiv({ className: 'dsh-grind-review-progress', text: t.progress(Math.min(state.index + 1, model.cards.length), model.cards.length) }, doc));
      root.appendChild(header);

      const box = createDiv({ className: 'dsh-grind-review-card', attrs: { 'data-card-id': card.id } }, doc);
      root.appendChild(box);
      if (card.lesson || card.topic) {
        box.appendChild(createDiv({ className: 'dsh-grind-muted', text: `${card.topic}${card.lesson ? ` · ${card.lesson}` : ''}` }, doc));
      }
      box.appendChild(createDiv({ className: 'dsh-grind-review-question', text: card.question }, doc));

      const figures = box.appendChild(createDiv({}, doc));
      let pictureScope = scope.addChild(new Component());
      renderQuestionFigure(figures, card, false, pictureScope, ctx.i18n, zh ? 'zh' : 'en');
      if (card.multi) box.appendChild(createDiv({ className: 'dsh-grind-muted', text: zh ? '多选题，全部选对才算正确' : 'Select all correct answers.' }, doc));
      const choicesEl = createDiv({ className: 'dsh-grind-review-choices' }, doc);
      box.appendChild(choicesEl);
      const choiceButtons: HTMLButtonElement[] = [];
      const resultEl = createDiv({ className: 'dsh-grind-review-result', attrs: { role: 'status', 'aria-live': 'polite' } }, doc);
      box.appendChild(resultEl);

      const submitChoice = (choice: Picked | null): void => {
        if (state.submitting || state.feedback !== null) return;
        state.submitting = true;
        for (const b of choiceButtons) b.disabled = true;
        resultEl.textContent = zh ? '提交中…' : 'Submitting…';
        const run = (async () => {
          if (typeof choice === 'number') {
            try {
              await ctx.controller.answerRecall(card.id, choice, ctx.signal);
            } catch (error) {
              const normalized = toGrindError(error);
              if (normalized.code === 'service_unavailable') {
                const reply = await options.recall.answer(card.id, choice, undefined, ctx.signal);
                if (!reply) throw normalized;
                return reply;
              }
              throw error;
            }
            const cached = options.recall.lastReply(card.id);
            return cached ?? { correct: undefined, right: undefined, why: '', due: undefined };
          }
          const reply = await options.recall.answer(card.id, choice, undefined, ctx.signal);
          if (!reply) throw new Error(zh ? '这张卡今天已经答过了' : 'Already answered today');
          return reply;
        })();
        void run
          .then((reply) => {
            if (disposed || ctx.signal.aborted) return;
            state.submitting = false;
            const correct = reply.correct === true;
            if (reply.correct !== undefined) {
              state.doneCount += 1;
              if (correct) state.rightCount += 1;
            }
            state.feedback = {
              correct,
              rightText: textOf(card.options, reply.right),
              why: reply.why ?? '',
              due: reply.due ?? null,
            };
            if (reply.right !== undefined) {
              scope.removeChild(pictureScope);
              pictureScope = scope.addChild(new Component());
              figures.replaceChildren();
              renderQuestionFigure(figures, reply, true, pictureScope, ctx.i18n, zh ? 'zh' : 'en');
              choiceButtons.forEach((button, i) => button.classList.toggle('is-right', picks(reply.right, i)));
            }
            resultEl.replaceChildren();
            resultEl.setAttribute('data-result', reply.correct === undefined ? 'recorded' : String(correct));
            resultEl.appendChild(
              createDiv({ className: 'dsh-grind-review-verdict', text: reply.correct === undefined ? (zh ? '已记录' : 'Recorded') : correct ? t.correct : t.wrong }, doc),
            );
            if (state.feedback.rightText) {
              resultEl.appendChild(createDiv({ className: 'dsh-grind-review-right-answer', text: `${t.rightAnswer}: ${state.feedback.rightText}` }, doc));
            }
            if (state.feedback.why) {
              resultEl.appendChild(createDiv({ className: 'dsh-grind-review-why', text: `${t.why}: ${state.feedback.why}` }, doc));
            }
            resultEl.appendChild(createDiv({ className: 'dsh-grind-muted', text: t.nextDue(state.feedback.due) }, doc));
            const nextBtn = ctx.controls.button(resultEl, scope, {
              text: t.next,
              cta: true,
              onClick: () => {
                state.index += 1;
                state.selected = undefined;
                state.feedback = null;
                render();
              },
            });
            nextBtn.el.classList.add('dsh-grind-review-next');
            nextBtn.el.setAttribute('data-action', 'next-recall-card');
          })
          .catch((error: unknown) => {
            if (disposed || ctx.signal.aborted) return;
            state.submitting = false;
            for (const b of choiceButtons) b.disabled = false;
            resultEl.textContent = toGrindError(error).message;
            resultEl.setAttribute('data-error', 'true');
          });
      };

      card.options.forEach((optionLabel, choiceIndex) => {
        const btn = ctx.controls.button(choicesEl, scope, {
          text: optionLabel,
          className: 'dsh-grind-review-choice',
          onClick: () => {
            if (state.feedback !== null || state.submitting) return;
            state.selected = card.multi ? togglePick(state.selected, choiceIndex) : choiceIndex;
            choiceButtons.forEach((b, i) => {
              const checked = picks(state.selected, i);
              b.classList.toggle('is-selected', checked);
              b.setAttribute(card.multi ? 'aria-checked' : 'aria-pressed', String(checked));
              if (card.multi) b.textContent = (checked ? '☑ ' : '☐ ') + card.options[i];
            });
          },
        });
        btn.el.setAttribute('data-recall-option', String(choiceIndex));
        if (card.multi) {
          btn.el.setAttribute('role', 'checkbox');
          btn.el.textContent = '☐ ' + optionLabel;
        }
        btn.el.setAttribute(card.multi ? 'aria-checked' : 'aria-pressed', 'false');
        choiceButtons.push(btn.el);
      });

      const actions = createDiv({ className: 'dsh-grind-review-actions' }, doc);
      box.appendChild(actions);
      const submitBtn = ctx.controls.button(actions, scope, {
        text: card.multi ? (zh ? '确定' : 'Confirm') : t.submit,
        cta: true,
        onClick: () => {
          if (state.selected === undefined || state.selected === null || (Array.isArray(state.selected) && !state.selected.length)) {
            resultEl.textContent = t.chooseHint;
            return;
          }
          submitChoice(state.selected);
        },
      });
      submitBtn.el.setAttribute('data-action', 'submit-recall');
      const unsureBtn = ctx.controls.button(actions, scope, {
        text: t.unsure,
        onClick: () => submitChoice(null),
      });
      unsureBtn.el.setAttribute('data-action', 'recall-unsure');

      renderComing(model, root);
    };

    const renderComing = (model: RecallViewModel, host: HTMLElement): void => {
      if (model.coming.length === 0) return;
      const comingEl = createDiv({ className: 'dsh-grind-recall-coming' }, doc);
      comingEl.appendChild(createDiv({ className: 'dsh-grind-section-title', text: t.comingTitle }, doc));
      for (const c of model.coming) {
        comingEl.appendChild(createDiv({ className: 'dsh-grind-muted', text: `${c.date} · ${c.count}` }, doc));
      }
      host.appendChild(comingEl);
    };

    const renderSummary = (model: RecallViewModel): void => {
      const scope = freshScope();
      root.replaceChildren();
      const box = createDiv({ className: 'dsh-grind-review-finish', attrs: { 'data-review-summary': `${state.rightCount}/${state.doneCount}` } }, doc);
      box.appendChild(createDiv({ className: 'dsh-grind-section-title', text: t.finish }, doc));
      box.appendChild(createDiv({ text: t.summary(state.rightCount, state.doneCount) }, doc));
      ctx.controls.button(box, scope, {
        text: t.restart,
        onClick: () => void load(),
      }).el.setAttribute('data-action', 'reload-recall');
      ctx.controls.button(box, scope, {
        text: t.home,
        onClick: () => ctx.navigate({ kind: 'home' }),
      }).el.setAttribute('data-action', 'recall-back-home');
      renderComing(model, box);
      root.appendChild(box);
    };

    const render = (): void => {
      const model = state.model;
      if (!model) return;
      if (model.cards.length === 0 || state.index >= model.cards.length) {
        renderSummary(model);
        return;
      }
      renderFeedbackCard(model.cards[state.index]!, model);
    };

    const load = async (): Promise<void> => {
      const myEpoch = ++renderEpoch;
      const model = await options.recall.view(undefined, ctx.signal);
      if (disposed || ctx.signal.aborted || myEpoch !== renderEpoch) return;
      state.model = model;
      state.index = 0;
      state.rightCount = 0;
      state.doneCount = 0;
      state.feedback = null;
      state.selected = undefined;
      render();
      if (model.cards.length === 0) {
        const scope = freshScope();
        root.replaceChildren();
        const empty = createDiv({ className: 'dsh-grind-empty-note', text: t.empty, attrs: { 'data-recall-empty': 'true' } }, doc);
        root.appendChild(empty);
        ctx.controls.button(root, scope, { text: t.home, onClick: () => ctx.navigate({ kind: 'home' }) });
        renderComing(model, root);
      }
    };

    const unsub = ctx.events.subscribe('recall:updated', () => {
      // Only auto-refresh on the home list while idle and no card has been started.
      if (!state.submitting && state.feedback === null && state.doneCount === 0) {
        void load().catch(() => undefined);
      }
    });
    ctx.component.register(unsub);
    ctx.component.register(() => {
      disposed = true;
    });
    void load().catch((error: unknown) => {
      if (!disposed && !ctx.signal.aborted) {
        root.replaceChildren(createDiv({ className: 'dsh-grind-error', text: toGrindError(error).message }, doc));
      }
    });
    return { refresh: load };
  };
}
