import type { CoursePageModel } from '@/core/course/CourseService';
import { asksBridge, isHandedIn, lastTurn, LINE_MAX, LINES_MAX, type Work, type WorkReview } from '@/core/model/course/work';
import { keepWork, workDraft, workKey } from '@/views/composer/draft';
import { createLine } from '@/views/design/words';
import { createDiv, createEl, createSpan } from '@/views/shared/dom';
import { SymbolPad } from '@/views/shared/symbolPad';
import { HandDeskComponent, insertSteps, registerPhotoInput, type Stroke, writeText } from '@/views/write';

import { type CourseViewContext, makeAlert, makeStatus, runUiAction } from './context';
import { design, richLine } from './design';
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
  const axis = parent.appendChild(createDiv({ className: 'dt2-ways-axis' }, parent.ownerDocument));
  const errorEl = makeAlert(axis, parent.ownerDocument);
  const button = ctx.controls.button(axis, ctx.component, {
    className: 'dt2-way',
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
  header.append(richLine(doc, 'dsh-grind-work-question dt2-work-q', work.question, true));
  renderQuestionFigure(root, work, review?.verdict === 'right', component, ctx.i18n, locale);
  const statusEl = makeStatus(root, doc);
  const errorEl = makeAlert(root, doc);
  let desk: HandDeskComponent | undefined;

  const actionButton = (host: HTMLElement, id: string, text: string, action: () => Promise<unknown>, accent = false) => {
    const button = ctx.controls.button(host, component, {
      text, className: accent ? 'dt2-btn dt2-btn-lg dt2-btn-accent' : 'dt2-btn',
      onClick: () => {
        if ((id === 'work-submit' || id === 'work-stuck') && desk?.nudge()) return;
        runUiAction({ button, action, statusEl, errorEl, signal, onDone: onChanged });
      },
    });
    button.el.setAttribute('data-action', id);
    return button;
  };

  const key = workKey(work);
  const saved = drafts.get(key) ?? workDraft(work);
  const editing = !turn || (!!review && review.verdict !== 'right' && saved !== undefined);
  const save = (text?: string): void => {
    if (text === undefined) drafts.delete(key);
    else drafts.set(key, text);
    keepWork(work, text);
  };
  const tutorMessage = (): HTMLDivElement => {
    const said = root.appendChild(createDiv({ className: 'dsh-grind-work-feedback dt2-work-said' }, doc));
    const face = design.createTutorFace(doc, { size: 40 });
    if (face) said.append(face);
    return said;
  };
  if (!editing && turn?.lines.length) {
    const steps = root.appendChild(createEl('ol', { className: 'dsh-grind-work-steps dt2-written' }, doc));
    turn.lines.forEach((line, i) => {
      const li = steps.appendChild(createEl('li', {}, doc));
      if (i + 1 === review?.line) li.setAttribute('data-mark', review.verdict);
      li.appendChild(createSpan({ text: String(i + 1), attrs: { 'aria-hidden': 'true' } }, doc));
      li.appendChild(createEl('p', {}, doc)).append(createLine(doc, line, true));
    });
  }
  if (isHandedIn(work)) {
    const feedback = tutorMessage().appendChild(createDiv({ attrs: { role: 'status' } }, doc));
    feedback.append(zh ? '已提交，等待导师批改。' : 'Submitted for review.');
    actionButton(feedback.appendChild(createDiv({ className: 'dt2-row' }, doc)), 'work-again', zh ? '再请导师看' : 'Ask the tutor again', () => service.retryWork(courseId, lessonId, signal));
    return;
  }
  if (review) {
    const said = tutorMessage();
    said.dataset.workReview = review.verdict;
    said.dataset.verdict = review.verdict;
    const feedback = said.appendChild(createDiv({}, doc));
    feedback.appendChild(createEl('b', { text: verdictText(review, zh) }, doc));
    feedback.append(createLine(doc, review.say, true));
    if (review.before && asksBridge(work)) {
      const bridge = root.appendChild(richLine(doc, 'dt2-work-bridge', review.before.title + ' · ' + review.before.why));
      const row = bridge.appendChild(createDiv({ className: 'dt2-row' }, doc));
      actionButton(row, 'work-bridge-yes', zh ? '加一节补基础' : 'Add a prerequisite lesson', () => service.bridgeWork(courseId, lessonId, true, signal));
      actionButton(row, 'work-bridge-no', zh ? '不用，继续' : 'Continue without it', () => service.bridgeWork(courseId, lessonId, false, signal));
    }
    if (review.verdict === 'right') return;
    if (!editing) {
      const row = feedback.appendChild(createDiv({ className: 'dt2-row' }, doc));
      actionButton(row, 'work-edit', zh ? '继续写' : 'Edit steps', async () => {
        save(turn.lines.join('\n'));
      }, true);
      return;
    }
  }
  if (work.skippedAt) statusEl.textContent = zh ? '已跳过，随时可以回来写。' : 'Skipped. You can return any time.';
  const hint = zh ? '一行写一步，写不下去可以点「我卡在这里」，一步没写也可以。' : 'One step per line. You can stop at any step, even before the first.';
  root.appendChild(createDiv({ className: 'dsh-grind-muted', text: hint }, doc));
  const input = root.appendChild(createEl('textarea', {
    className: 'dsh-grind-work-input', attrs: { rows: '5', 'aria-label': hint, 'data-work-input': lessonId, placeholder: zh ? '第一步写什么？' : 'What comes first?' },
  }, doc));
  input.value = saved ?? turn?.lines.join('\n') ?? '';
  const tools = root.appendChild(createDiv({ className: 'dt2-work-tools' }, doc));
  component.addChild(new SymbolPad(tools, input, { locale, topic: model.topic }));
  const copy = writeText(locale);
  const toggle = ctx.controls.button(tools, component, {
    className: 'dt2-btn dt2-btn-quiet', text: copy.open,
    onClick: () => { if (desk) closeDesk(); else openDesk(); },
  });
  toggle.el.setAttribute('data-action', 'work-hand');
  toggle.el.setAttribute('aria-expanded', 'false');
  const host = root.appendChild(createDiv({ className: 'dt2-write' }, doc));
  component.register(() => {
    toggle.el.remove();
    host.remove();
  });
  let kept: readonly Stroke[] = [];
  let unread = false;
  const closeDesk = (): void => {
    if (desk) component.removeChild(desk);
    desk = undefined;
    toggle.el.setAttribute('aria-expanded', 'false');
    toggle.setText(copy.open);
  };
  const openDesk = (file?: File): void => {
    if (input.readOnly || signal.aborted) return;
    if (!desk) {
      desk = component.addChild(new HandDeskComponent(host, {
        locale, signal, start: kept,
        recognizeHandwriting: ctx.recognizeHandwriting,
        convertHeic: ctx.convertHeic,
        handDeskAvailable: ctx.handDeskAvailable,
        onKeep: strokes => { kept = strokes; },
        onLeft: left => { unread = left; validate(); },
        onClose: closeDesk,
        onText: added => {
          insertSteps(input, added);
          save(input.value);
          validate();
        },
      }));
      toggle.el.setAttribute('aria-expanded', 'true');
      toggle.setText(copy.close);
    }
    if (file) void desk.take(file);
  };
  registerPhotoInput(component, root, openDesk);
  const actions = root.appendChild(createDiv({ className: 'dt2-work-send' }, doc));
  const lines = (): string[] => input.value.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
  const submit = async (stuck: boolean): Promise<void> => {
    const buttons = actions.querySelectorAll<HTMLButtonElement>('button:not(:disabled)');
    input.readOnly = true;
    toggle.setDisabled(true);
    desk?.setDisabled(true);
    for (const button of buttons) button.disabled = true;
    try {
      await service.submitWork(courseId, lessonId, lines(), stuck, signal);
      save();
    } finally {
      input.readOnly = false;
      toggle.setDisabled(false);
      desk?.setDisabled(false);
      for (const button of buttons) button.disabled = false;
    }
  };
  const send = actionButton(actions, 'work-submit', review ? (zh ? '改好再交' : 'Submit corrections') : (zh ? '写完了，给导师看' : 'Submit for review'), () => submit(false), true);
  const stuck = actionButton(actions, 'work-stuck', zh ? '我卡在这里' : 'I am stuck here', () => submit(true));
  if (review) actionButton(actions, 'work-cancel-edit', zh ? '取消修改' : 'Cancel edits', async () => {
    save();
  });
  if (!turn && !work.skippedAt) actionButton(actions, 'work-skip', zh ? '这次不做' : 'Skip this time', () => service.skipWork(courseId, lessonId, signal));
  const validate = (): void => {
    const steps = lines();
    const invalid = steps.length > LINES_MAX || steps.some(line => line.length > LINE_MAX);
    errorEl.textContent = invalid ? (zh ? `最多 ${LINES_MAX} 步，每步最多 ${LINE_MAX} 字。` : `Up to ${LINES_MAX} steps of ${LINE_MAX} characters each.`) : '';
    send.setDisabled(invalid || (!steps.length && !unread));
    stuck.setDisabled(invalid);
  };
  component.registerDomEvent(input, 'input', () => {
    save(input.value);
    validate();
  });
  validate();
}
