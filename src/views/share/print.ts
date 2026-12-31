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
  iframe.hidden = true;
  iframe.setAttribute('aria-hidden', 'true');
  iframe.setAttribute('sandbox', 'allow-scripts allow-modals');
  iframe.setAttribute('referrerpolicy', 'no-referrer');
  iframe.srcdoc = html;
  targetDoc.body.appendChild(iframe);

  let removed = false;
  let printTimer: number | undefined;
  const removeFrame = (): void => {
    if (removed) return;
    removed = true;
    if (printTimer !== undefined) window.clearTimeout(printTimer);
    iframe.removeEventListener('load', schedulePrint);
    iframe.remove();
  };
  const triggerPrint = (): void => {
    if (removed) return;
    try {
      iframe.contentWindow?.print();
    } catch {
      // Sandboxed frame origin may block direct print() calls; removal timer still runs.
    } finally {
      targetDoc.defaultView?.setTimeout(removeFrame, 60_000);
    }
  };
  function schedulePrint(): void {
    if (removed || printTimer !== undefined) return;
    printTimer = window.setTimeout(() => {
      printTimer = undefined;
      triggerPrint();
    }, 0);
  }

  if (iframe.contentWindow) {
    try {
      iframe.contentWindow.addEventListener('afterprint', removeFrame, { once: true });
    } catch {
      // Cross-origin guard; frame removal timeout still applies.
    }
  }
  if (iframe.contentDocument?.readyState === 'complete') schedulePrint();
  else iframe.addEventListener('load', schedulePrint, { once: true });

  return { iframe, dispose: removeFrame };
}
