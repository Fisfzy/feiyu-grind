import type { CourseId, RunId } from '@/contracts/ids';
import { createDiv, createEl, createSpan } from '@/views/shared/dom';

import { type CourseViewContext, makeAlert, makeStatus, runUiAction } from './context';
import type { CoursePageRendererOptions } from './CourseView';

/** Kept outside the page's redraw scope so streaming and typed drafts survive course updates. */
export function createTutorChat(
  parent: HTMLElement, ctx: CourseViewContext, courseId: CourseId, options: CoursePageRendererOptions,
) {
  const doc = parent.ownerDocument;
  const zh = ctx.i18n.getLocale() === 'zh';
  const { component, controls, events, signal, service } = ctx;
  const panel = parent.appendChild(createEl('section', {
    className: 'dsh-grind-tutor-chat dt2-work dt2-course-chat-pane', attrs: { 'data-panel': 'tutor-chat', 'aria-label': zh ? '导师对话' : 'Tutor chat' },
  }, doc));
  panel.hidden = true;
  const divider = parent.appendChild(createDiv({
    className: 'dt2-divider', attrs: { role: 'separator', tabindex: '0', 'aria-label': zh ? '调整导师对话宽度' : 'Resize tutor chat' },
  }, doc));
  divider.hidden = true;
  const widthKey = 'feiyu-grind:tutor-chat-width';
  const readWidth = (): number | undefined => {
    try {
      const value = typeof window === 'undefined' ? null : window.localStorage.getItem(widthKey);
      const parsed = value ? Number(value) : NaN;
      return Number.isFinite(parsed) ? parsed : undefined;
    } catch {
      return undefined;
    }
  };
  const applyWidth = (width: number): void => {
    const clamped = Math.max(280, Math.min(620, Math.round(width)));
    parent.style.setProperty('--dt2-tutor-width', `${clamped}px`);
    try { window.localStorage.setItem(widthKey, String(clamped)); } catch { /* storage is optional */ }
  };
  const storedWidth = readWidth();
  if (storedWidth !== undefined) applyWidth(storedWidth);
  let dragging = false;
  let dragStartX = 0;
  let dragStartWidth = storedWidth ?? 360;
  ctx.component.registerDomEvent(divider, 'pointerdown', (event) => {
    dragging = true;
    dragStartX = event.clientX;
    dragStartWidth = panel.getBoundingClientRect().width || dragStartWidth;
    divider.setPointerCapture?.(event.pointerId);
    event.preventDefault();
  });
  if (typeof window !== 'undefined') {
    ctx.component.registerDomEvent(window, 'pointermove', (event) => {
      if (!dragging) return;
      applyWidth(dragStartWidth + event.clientX - dragStartX);
    });
    ctx.component.registerDomEvent(window, 'pointerup', () => { dragging = false; });
    ctx.component.registerDomEvent(window, 'pointercancel', () => { dragging = false; });
  }
  const log = panel.appendChild(createDiv({ className: 'dsh-grind-tutor-log', attrs: { role: 'log' } }, doc));
  const initial = options.getAgentText?.(courseId);
  if (initial) log.append(createEl('p', { text: initial }, doc));
  const chips = panel.appendChild(createDiv({ className: 'dsh-grind-tutor-tools dt2-row' }, doc));
  const status = makeStatus(panel, doc);
  const error = makeAlert(panel, doc);
  const row = panel.appendChild(createDiv({ className: 'dt2-row' }, doc));
  const label = zh ? '向导师追问' : 'Ask a follow-up';
  const input = controls.text(row, component, { ariaLabel: label, placeholder: label });
  input.el.classList.add('dt2-input');
  input.el.dataset.tutorInput = '1';
  const send = controls.button(row, component, {
    text: zh ? '发送' : 'Send', className: 'dt2-btn dt2-btn-accent',
    onClick: () => {
      const text = input.getValue().trim();
      if (!text) return;
      runUiAction({
        button: send, signal, errorEl: error,
        action: async () => {
          log.append(createEl('p', { className: 'dsh-grind-tutor-user', text: (zh ? '我 · ' : 'Me · ') + text }, doc));
          await ctx.controller.ask(courseId, text, signal);
          if (!service.getLastPromptError(courseId) && input.getValue().trim() === text) input.setValue('');
        },
      });
    },
  });
  send.el.dataset.action = 'tutor-send';
  component.registerDomEvent(input.el, 'keydown', event => {
    if (event.key !== 'Enter' || event.isComposing) return;
    event.preventDefault();
    send.el.click();
  });

  let toggle: HTMLButtonElement | undefined;
  const show = (open: boolean): void => {
    panel.hidden = !open;
    divider.hidden = !open;
    parent.classList.toggle('dt2-course-split', open);
    parent.dataset.courseLayout = open ? 'split' : 'single';
    toggle?.setAttribute('aria-expanded', String(open));
    if (open) panel.scrollIntoView?.({ block: 'nearest' });
  };
  const toolbar = (host: HTMLElement, owner: CourseViewContext['component']): void => {
    toggle = controls.button(host, owner, {
      className: 'dt2-btn dt2-btn-quiet', text: zh ? '导师对话' : 'Tutor chat',
      onClick: () => show(!!panel.hidden),
    }).el;
    toggle.dataset.action = 'toggle-tutor-chat';
    toggle.setAttribute('aria-expanded', String(!panel.hidden));
  };

  const active = new Set<RunId>();
  const tools = new Map<string, { title: string; status: 'running' | 'completed' | 'failed'; detail?: string }>();
  const messages = new Map<RunId, Text>();
  let snapshot = options.getToolTitles?.(courseId) ?? [];
  let busy = service.isPromptRunning(courseId);
  let failure = service.getLastPromptError(courseId)?.message;
  const update = (): void => {
    const cards: { title: string; status: 'running' | 'completed' | 'failed'; detail?: string }[] = [
      ...snapshot.map((title) => ({ title, status: 'completed' as const })),
      ...tools.values(),
    ];
    chips.replaceChildren(...cards.map((tool) => {
      const card = createEl('details', {
        className: 'dt2-toolcard', attrs: { 'data-tool-status': tool.status },
      }, doc);
      const summary = card.appendChild(createEl('summary', { className: 'dt2-toolcard-label', text: tool.title }, doc));
      summary.setAttribute('data-tool-status', tool.status);
      const detail = card.appendChild(createDiv({ className: 'dt2-toolcard-details' }, doc));
      detail.appendChild(createSpan({ className: 'dt2-toolcard-state', text: tool.status }, doc));
      if (tool.detail) detail.appendChild(createSpan({ className: 'dt2-toolcard-message', text: tool.detail }, doc));
      return card;
    }));
    error.textContent = failure ?? '';
    status.textContent = busy && !failure ? (zh ? '导师正在回复…' : 'Tutor is responding…') : '';
    const banner = parent.querySelector<HTMLElement>('[data-tutor-waiting]');
    if (!banner) return;
    banner.dataset.state = failure ? 'error' : busy ? 'running' : 'waiting';
    const message = banner.querySelector<HTMLElement>('[role="status"]');
    if (message) message.textContent = failure ?? (busy ? banner.dataset.busy : banner.dataset.waiting) ?? '';
    const retry = banner.querySelector<HTMLButtonElement>('[data-retry]');
    if (retry) retry.disabled = busy && !failure;
  };
  component.register(events.subscribe('run:started', event => {
    if (event.courseId !== courseId) return;
    active.add(event.runId);
    busy = true;
    failure = undefined;
    update();
  }));
  const finish = (id: CourseId, runId: RunId, message?: string): void => {
    if (id !== courseId) return;
    active.delete(runId);
    busy = active.size > 0;
    messages.delete(runId);
    if (!busy) {
      snapshot = [];
      tools.clear();
    }
    if (message) failure = message;
    update();
  };
  component.register(events.subscribe('run:finished', event => finish(event.courseId, event.runId)));
  component.register(events.subscribe('run:error', event => finish(event.courseId, event.runId, event.error.message)));
  component.register(events.subscribe('agent:status-changed', event => {
    if (event.courseId !== courseId) return;
    busy = event.status === 'running' || event.status === 'starting' || event.status === 'reconnecting';
    if (event.status === 'crashed') failure ??= zh ? '导师连接已中断。' : 'Tutor disconnected.';
    if (!busy) {
      tools.clear();
      snapshot = [];
    }
    update();
  }));
  component.register(events.subscribe('session:update', event => {
    if (event.courseId !== courseId) return;
    const { update: chunk, runId } = event;
    if (chunk.sessionUpdate === 'agent_message_chunk' && chunk.content.type === 'text') {
      let text = messages.get(runId);
      if (!text) {
        text = log.appendChild(createEl('p', { className: 'dsh-grind-tutor-assistant' }, doc)).appendChild(doc.createTextNode(''));
        messages.set(runId, text);
      }
      text.appendData(chunk.content.text);
      log.scrollTop = log.scrollHeight;
    } else if (chunk.sessionUpdate === 'tool_call' || chunk.sessionUpdate === 'tool_call_update') {
      snapshot = options.getToolTitles?.(courseId) ?? [];
      const status = chunk.status === 'failed' ? 'failed' : chunk.status === 'completed' ? 'completed' : 'running';
      const current = tools.get(chunk.toolCallId);
      if (chunk.title || current) tools.set(chunk.toolCallId, {
        title: chunk.title ?? current?.title ?? (zh ? '工具调用' : 'Tool call'),
        status,
        ...(current?.detail ? { detail: current.detail } : {}),
      });
      update();
    }
  }));
  update();
  return { toolbar, open: () => show(true), update };
}
