import { Notice } from 'obsidian';

import { GrindError } from '@/contracts/errors';

export interface PrintFrameHandle {
  readonly iframe: HTMLIFrameElement;
  dispose(): void;
}

export function printHtmlInHiddenFrame(html: string, doc?: Document): PrintFrameHandle {
  const targetDoc = doc ?? (typeof activeDocument !== 'undefined' ? activeDocument : window.document);
  if (!html || !html.trim()) throw new GrindError('validation', '打印内容为空');
  const iframe = targetDoc.createElement('iframe');
  iframe.className = 'dsh-grind-print-frame';
  Object.assign(iframe.style, { position: 'fixed', left: '-9999px', width: '0', height: '0', border: '0' });
  iframe.setAttribute('aria-hidden', 'true');
  // Print static content from the parent. Same-origin access must not grant script execution.
  iframe.setAttribute('sandbox', 'allow-same-origin allow-modals');
  iframe.setAttribute('referrerpolicy', 'no-referrer');

  const host = targetDoc.defaultView ?? window;
  let removed = false;
  let printTimer: number | undefined;
  let cleanupTimer: number | undefined;
  const removeFrame = (): void => {
    if (removed) return;
    removed = true;
    if (printTimer !== undefined) host.clearTimeout(printTimer);
    if (cleanupTimer !== undefined) host.clearTimeout(cleanupTimer);
    iframe.removeEventListener('load', schedulePrint);
    iframe.removeEventListener('error', loadFailed);
    iframe.remove();
  };
  function loadFailed(): void {
    removeFrame();
    new Notice('打印失败：无法加载打印内容');
  }
  const triggerPrint = (): void => {
    if (removed) return;
    try {
      const frame = iframe.contentWindow;
      if (!frame) throw new Error('无法访问打印窗口');
      frame.addEventListener('afterprint', removeFrame, { once: true });
      cleanupTimer = host.setTimeout(removeFrame, 60_000);
      frame.print();
    } catch (error) {
      removeFrame();
      new Notice(`打印失败：${error instanceof Error ? error.message : String(error)}`);
    }
  };
  function schedulePrint(): void {
    if (removed || printTimer !== undefined) return;
    printTimer = host.setTimeout(() => {
      printTimer = undefined;
      triggerPrint();
    }, 0);
  }

  iframe.addEventListener('load', schedulePrint, { once: true });
  iframe.addEventListener('error', loadFailed, { once: true });
  iframe.srcdoc = html;
  targetDoc.body.appendChild(iframe);

  return { iframe, dispose: removeFrame };
}
