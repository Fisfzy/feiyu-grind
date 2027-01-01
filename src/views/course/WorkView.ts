import type { CoursePageModel } from '@/core/course/CourseService';
import { asksBridge, isHandedIn, lastTurn, LINE_MAX, LINES_MAX, type Work, type WorkReview } from '@/core/model/course/work';
import { renderInlineMath } from '@/views/board/render';
import { createDiv, createEl, createSpan } from '@/views/shared/dom';
import { SymbolPad } from '@/views/shared/symbolPad';

import { type CourseViewContext, makeAlert, makeStatus, runUiAction } from './context';
import { renderQuestionFigure } from './QuestionFigure';

interface WorkSection {
  parent: HTMLElement;
  ctx: CourseViewContext;
  model: CoursePageModel;
  onChanged: () => Promise<void>;
}

export function renderWorkSwitch({ parent, ctx, model, onChanged }: WorkSection): void {
  const zh = model.locale === 'zh';
  const text = zh ? '课后过程题' : 'Step-by-step homework';
  const errorEl = makeAlert(parent, parent.ownerDocument);
  const button = ctx.controls.button(parent, ctx.component, {
    text: text + (model.homework ? (zh ? ' · 已开启' : ' · On') : (zh ? ' · 已关闭' : ' · Off')),
    onClick: () => runUiAction({
      button, errorEl, signal: ctx.signal, onDone: onChanged,
      action: () => ctx.service.switchWork(model.courseId, !model.homework, ctx.signal),
    }),
  });
  button.el.setAttribute('aria-pressed', String(model.homework));
  button.el.setAttribute('data-action', 'switch-work');
}

function verdictText({ verdict, line = 0 }: WorkReview, zh: boolean): string {
  switch (verdict) {
    case 'right': return zh ? '每一步都对' : 'Every step is correct';
    case 'stuck': return line === 0 ? (zh ? '卡在第一步' : 'Stuck at the first step')
      : zh ? `写到第 ${line} 步停住了` : `Stopped after step ${line}`;
    case 'wrong': return zh ? `从第 ${line} 步开始不对` : `Check step ${line}`;
    case 'unread': return zh ? `第 ${line} 步没看清` : `Could not read step ${line}`;
  }
}

export function renderWorkSection({ parent, ctx, model, work, drafts, onChanged }: WorkSection & {
  work: Work;
  drafts: Map<string, string>;
}): void {
  const { courseId, locale } = model;
  const zh = locale === 'zh';
  const { component, service, signal } = ctx;
  const { lessonId } = work;
  const doc = parent.ownerDocument;
  const turn = lastTurn(work);
  const review = turn?.review;
  const root = parent.appendChild(createEl('section', {
    className: 'dsh-grind-work dt2-work', attrs: { 'data-work': isHandedIn(work) ? 'handed' : review?.verdict ?? 'writing' },
  }, doc));
  const header = root.appendChild(createEl('header', {}, doc));
  header.appendChild(createEl('h3', { text: zh ? '课后题 · 写出过程' : 'Homework · Show your steps' }, doc));
  renderInlineMath(header.appendChild(createDiv({ className: 'dsh-grind-work-question dt2-work-q' }, doc)), work.question);
  renderQuestionFigure(root, work, !!review, component, ctx.i18n, locale)?.classList.add('dt2-still');
  const statusEl = makeStatus(root, doc);
  const errorEl = makeAlert(root, doc);

  const actionButton = (host: HTMLElement, id: string, text: string, action: () => Promise<unknown>, cta = false) => {
    const button = ctx.controls.button(host, component, {
      text, cta, className: cta ? 'dt2-btn dt2-btn-lg dt2-btn-accent' : 'dt2-btn',
      onClick: () => runUiAction({ button, action, statusEl, errorEl, signal, onDone: onChanged }),
    });
    button.el.setAttribute('data-action', id);
    return button;
  };

  if (turn?.lines.length) {
    const steps = root.appendChild(createEl('ol', { className: 'dsh-grind-work-steps dt2-written' }, doc));
    turn.lines.forEach((line, i) => {
      const li = steps.appendChild(createEl('li', {}, doc));
      if (i + 1 === review?.line) li.setAttribute('data-mark', review.verdict);
      li.appendChild(createSpan({ text: String(i + 1), attrs: { 'aria-hidden': 'true' } }, doc));
      renderInlineMath(li.appendChild(createEl('p', {}, doc)), line);
    });
  }
  if (isHandedIn(work)) {
    statusEl.textContent = zh ? '已提交，等待导师批改。' : 'Submitted for review.';
    actionButton(root, 'work-again', zh ? '再请导师看' : 'Ask the tutor again', () => service.retryWork(courseId, lessonId, signal));
    return;
  }
  if (review) {
    const said = root.appendChild(createDiv({
      className: 'dsh-grind-work-feedback dt2-work-said',
      attrs: { 'data-work-review': review.verdict, 'data-verdict': review.verdict },
    }, doc));
    const feedback = said.appendChild(createDiv({}, doc));
    feedback.appendChild(createEl('b', { text: verdictText(review, zh) }, doc));
    renderInlineMath(feedback.appendChild(createDiv({}, doc)), review.say);
    if (review.before && asksBridge(work)) {
      const bridge = root.appendChild(createDiv({ className: 'dt2-work-bridge', text: review.before.title + ' · ' + review.before.why }, doc));
      const row = bridge.appendChild(createDiv({ className: 'dt2-row' }, doc));
      actionButton(row, 'work-bridge-yes', zh ? '加一节补基础' : 'Add a prerequisite lesson', () => service.bridgeWork(courseId, lessonId, true, signal));
      actionButton(row, 'work-bridge-no', zh ? '不用，继续' : 'Continue without it', () => service.bridgeWork(courseId, lessonId, false, signal));
    }
    if (review.verdict === 'right') return;
  }
  if (work.skippedAt) statusEl.textContent = zh ? '已跳过，随时可以回来写。' : 'Skipped. You can return any time.';
  const hint = zh ? '一行写一步，写不下去可以点「我卡在这里」，一步没写也可以。' : 'One step per line. You can stop at any step, even before the first.';
  root.appendChild(createDiv({ className: 'dsh-grind-muted', text: hint }, doc));
  const input = root.appendChild(createEl('textarea', {
    className: 'dsh-grind-work-input', attrs: { rows: '5', 'aria-label': hint, 'data-work-input': lessonId, placeholder: zh ? '第一步写什么？' : 'What comes first?' },
  }, doc));
  input.value = drafts.get(lessonId) ?? turn?.lines.join('\n') ?? '';
  const tools = root.appendChild(createDiv({ className: 'dt2-work-tools' }, doc));
  component.addChild(new SymbolPad(tools, input, { locale, topic: model.topic }));
  const actions = root.appendChild(createDiv({ className: 'dt2-work-send' }, doc));
  const lines = (): string[] => input.value.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
  const submit = async (stuck: boolean): Promise<void> => {
    await service.submitWork(courseId, lessonId, lines(), stuck, signal);
    drafts.delete(lessonId);
  };
  const send = actionButton(actions, 'work-submit', review ? (zh ? '改好再交' : 'Submit corrections') : (zh ? '写完了，给导师看' : 'Submit for review'), () => submit(false), true);
  const stuck = actionButton(actions, 'work-stuck', zh ? '我卡在这里' : 'I am stuck here', () => submit(true));
  if (!turn && !work.skippedAt) actionButton(actions, 'work-skip', zh ? '这次不做' : 'Skip this time', () => service.skipWork(courseId, lessonId, signal));
  const validate = (): void => {
    const steps = lines();
    const invalid = steps.length > LINES_MAX || steps.some(line => line.length > LINE_MAX);
    errorEl.textContent = invalid ? (zh ? `最多 ${LINES_MAX} 步，每步最多 ${LINE_MAX} 字。` : `Up to ${LINES_MAX} steps of ${LINE_MAX} characters each.`) : '';
    send.setDisabled(invalid || !steps.length);
    stuck.setDisabled(invalid);
  };
  component.registerDomEvent(input, 'input', () => {
    drafts.set(lessonId, input.value);
    validate();
  });
  validate();
}
