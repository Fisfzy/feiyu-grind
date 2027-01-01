import type { App } from 'obsidian';
import { Modal } from 'obsidian';

import type { GrindLocale } from '../contracts/settings';
import type { PermissionConfirmHandler, PermissionUserDecision } from '../core/tools/base/permissions';

// Permission handlers are created before the settings tab and survive locale changes.
const localeByApp = new WeakMap<App, () => GrindLocale>();

export function registerPermissionLocale(app: App, getLocale: () => GrindLocale): () => void {
  localeByApp.set(app, getLocale);
  return () => {
    if (localeByApp.get(app) === getLocale) localeByApp.delete(app);
  };
}

const ZH_REASONS = new Map([
  ['Shell or command execution requires learner confirmation.', '执行 Shell 或命令需要你的确认。'],
  ['External or destructive operation requires confirmation.', '访问外部资源或执行破坏性操作需要你的确认。'],
  ['Write outside the bound course workspace requires confirmation.', '写入当前课程工作区以外的位置需要你的确认。'],
  ['Path outside the allowed Vault/course scope requires confirmation.', '访问授权的 Vault 或课程范围以外的路径需要你的确认。'],
  ['Tool may modify state and requires learner confirmation.', '该工具可能修改数据，需要你的确认。'],
]);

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

      const zh = (localeByApp.get(app)?.() ?? 'zh') === 'zh';
      modal.onOpen = () => {
        (modal.modalEl ?? modal.containerEl).classList.add('dsh-grind-root', 'dsh-grind-modal', 'dsh-grind-permission-modal');
        modal.setTitle?.(zh ? '工具权限确认' : 'Confirm tool permission');
      };

      const reasonEl = doc.createElement('p');
      reasonEl.className = 'dsh-grind-permission-reason';
      reasonEl.textContent = zh ? ZH_REASONS.get(prompt.reason) ?? prompt.reason : prompt.reason;
      modal.contentEl.appendChild(reasonEl);

      const tool = prompt.request.toolCall;
      const unknown = zh ? '未知' : 'Unknown';
      const toolEl = doc.createElement('dl');
      toolEl.className = 'dsh-grind-permission-tool';
      const detail = (label: string, value: string): void => {
        toolEl.appendChild(doc.createElement('dt')).textContent = label;
        toolEl.appendChild(doc.createElement('dd')).textContent = value;
      };
      detail(zh ? '工具' : 'Tool', tool.name ?? tool.title ?? unknown);
      detail(zh ? '类型' : 'Type', tool.kind ?? unknown);
      if (tool.name && tool.title && tool.title !== tool.name) detail(zh ? '操作' : 'Action', tool.title);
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

      addButton(zh ? '取消' : 'Cancel', 'cancel', false);
      addButton(zh ? '拒绝' : 'Reject', 'reject', false);
      addButton(zh ? '允许一次' : 'Allow once', 'allow', true);

      prompt.signal.addEventListener('abort', onAbort, { once: true });
      if (prompt.signal.aborted) {
        onAbort();
        return;
      }
      modal.open();
    });
}
