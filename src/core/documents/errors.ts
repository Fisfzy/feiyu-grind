import { GrindError } from '../../contracts/errors';
import type { PdfTrouble } from './types';

export const LIBREOFFICE_INSTALL_HINT =
  '安装 LibreOffice 后重试：macOS 执行 brew install --cask libreoffice 或从 https://www.libreoffice.org/download/download-libreoffice/ 下载；安装后可在设置中指定 soffice 路径。';

export function pdfSizeError(size: number, maxBytes: number): GrindError {
  return new GrindError('validation', `PDF 大小 ${size} 字节超过 ${maxBytes} 字节（120MB）上限，未开始解析`, {
    details: { reason: 'pdf-too-big', trouble: 'too-big', size, maxBytes },
  });
}

export function officeSizeError(size: number, maxBytes: number): GrindError {
  return new GrindError('validation', `Office 文件大小 ${size} 字节超过 ${maxBytes} 字节上限，未开始转换`, {
    details: { reason: 'office-too-big', trouble: 'office-size', size, maxBytes },
  });
}

export function pdfTroubleError(trouble: PdfTrouble): GrindError {
  switch (trouble) {
    case 'locked':
      return new GrindError('permission_denied', 'PDF 受密码保护，无法读取正文；请先解除密码保护再导入', {
        details: { reason: 'pdf-locked', trouble: 'locked' },
      });
    case 'broken':
      return new GrindError('validation', 'PDF 文件已损坏或格式无效，无法读取', {
        details: { reason: 'pdf-broken', trouble: 'broken' },
      });
    case 'heavy':
      return new GrindError('service_unavailable', 'PDF 解析超出内存或时间预算，已终止独立解析子进程（不影响 Obsidian 主进程），可稍后重试', {
        details: { reason: 'pdf-heavy', trouble: 'heavy', retryable: true },
      });
    case 'unread':
      return new GrindError('service_unavailable', 'PDF 解析子进程异常退出，未能读完全部页面；已保存的页面不受影响，可重试', {
        details: { reason: 'pdf-unread', trouble: 'unread', retryable: true },
      });
  }
}

export function officeMissingError(): GrindError {
  return new GrindError('service_unavailable', `缺少 LibreOffice（soffice）文档转换组件，无法转换 Word/PPT/ODT/ODP。${LIBREOFFICE_INSTALL_HINT}`, {
    details: { reason: 'office-converter-missing', retryable: true, installHint: LIBREOFFICE_INSTALL_HINT },
  });
}

export function officeConversionError(cause?: unknown): GrindError {
  return new GrindError('service_unavailable', 'Office 文档转换为 PDF 失败（原文件未修改，未生成虚假页面）；请确认文件未损坏且转换组件可用', {
    ...(cause !== undefined ? { cause } : {}),
    details: { reason: 'office-conversion-failed', retryable: true },
  });
}

export function abortError(cause?: unknown): GrindError {
  return new GrindError('cancelled', '操作已取消', {
    ...(cause !== undefined ? { cause } : {}),
    details: { reason: 'cancelled' },
  });
}

export function throwIfAborted(signal?: AbortSignal): void {
  if (signal?.aborted) throw abortError(signal.reason);
}
