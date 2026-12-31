import type { App } from 'obsidian';
import { Modal } from 'obsidian';

import type { PermissionConfirmHandler, PermissionUserDecision } from '../core/tools/base/permissions';

/** Native Obsidian Modal confirmation for non-auto-approved permission requests. */
export function createModalPermissionConfirm(app: App): PermissionConfirmHandler {
  return (prompt) =>
    new Promise<PermissionUserDecision>((resolve) => {
      if (prompt.signal.aborted) {
        resolve('cancel');
        return;
      }
      const modal = new Modal(app);
      const doc = modal.contentEl.ownerDocument;
      const cleanups: (() => void)[] = [];
      let settled = false;

      const finish = (decision: PermissionUserDecision, closeModal: boolean): void => {
        if (settled) return;
        settled = true;
        prompt.signal.removeEventListener('abort', onAbort);
        for (const cleanup of cleanups.splice(0)) cleanup();
        resolve(decision);
        if (closeModal) modal.close();
      };
      const onAbort = (): void => finish('cancel', true);

      modal.onClose = () => finish('cancel', false);
      modal.contentEl.replaceChildren();

      const heading = doc.createElement('h3');
      heading.textContent = '工具权限确认';
      modal.contentEl.appendChild(heading);

      const reasonEl = doc.createElement('p');
      reasonEl.textContent = prompt.reason;
      modal.contentEl.appendChild(reasonEl);

      const toolEl = doc.createElement('p');
      const toolName = prompt.request.toolCall.name ?? prompt.request.toolCall.title ?? 'unknown';
      toolEl.textContent = `工具：${toolName}（类型：${prompt.request.toolCall.kind ?? 'unknown'}）`;
      modal.contentEl.appendChild(toolEl);

      const row = doc.createElement('div');
      row.className = 'dsh-grind-permission-actions';
      modal.contentEl.appendChild(row);

      const addButton = (label: string, decision: PermissionUserDecision, cta: boolean): void => {
        const button = doc.createElement('button');
        button.type = 'button';
        button.textContent = label;
        button.className = cta ? 'mod-cta' : '';
        button.setAttribute('data-permission-decision', decision);
        const onClick = (): void => finish(decision, true);
        button.addEventListener('click', onClick);
        cleanups.push(() => button.removeEventListener('click', onClick));
        row.appendChild(button);
      };

      addButton('允许一次', 'allow', true);
      addButton('拒绝', 'reject', false);
      addButton('取消', 'cancel', false);

      prompt.signal.addEventListener('abort', onAbort, { once: true });
      if (prompt.signal.aborted) {
        onAbort();
        return;
      }
      modal.open();
    });
}
