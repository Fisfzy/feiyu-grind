import { GrindError } from '@/contracts/errors';

const HTML_ESCAPES: Readonly<Record<string, string>> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

const FORBIDDEN_EXPORT_KEY = /api[_-]?key|secret|password|authorization|credential|private[_-]?key|cookie|route[_-]?(key|token)|mcp[_-]?(token|secret|auth)|access[_-]?token|refresh[_-]?token|bearer|origin[_-]?token/i;
const SAFE_IMAGE_DATA = /^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/]+={0,2}$/;
const MAX_DATA_IMAGE_LENGTH = 20 * 1024 * 1024;

export function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (ch) => HTML_ESCAPES[ch] ?? ch);
}

export function escapeMarkdownHtml(text: string): string {
  return text.replace(/<(?=[A-Za-z/!])/g, '&lt;').replace(/\r?\n/g, '\n');
}

export function singleLineText(text: string): string {
  return text.replace(/[\p{Cc}\p{Cf}]+/gu, ' ').replace(/\s+/g, ' ').trim();
}

export function inertJson(value: unknown): string {
  const json = JSON.stringify(value);
  if (json === undefined) throw new GrindError('validation', '导出内容不可序列化为 JSON');
  return json
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

export function cleanFileBaseName(topic: string, fallback = 'lesson'): string {
  const cleaned = topic
    .replace(/[\\/:*?"<>|\p{Cc}\p{Cf}]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^[.\s]+|[.\s]+$/g, '')
    .slice(0, 60)
    .trim();
  if (!cleaned || cleaned === '.' || cleaned === '..') return fallback;
  return /^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i.test(cleaned) ? `${cleaned}-notes` : cleaned;
}

export function exportFileName(topic: string, extension: 'md' | 'html' | 'json', fallback = 'lesson'): string {
  const ext = extension.replace(/^\./, '');
  return `${cleanFileBaseName(topic, fallback)}.${ext}`;
}

export function shareHtmlFileName(topic: string): string {
  return `${cleanFileBaseName(topic, 'lesson')}.html`;
}

export function isSafeDataImage(value: unknown): value is string {
  return typeof value === 'string' && value.length <= MAX_DATA_IMAGE_LENGTH && SAFE_IMAGE_DATA.test(value);
}

export function assertSafeDataImage(value: unknown, label = 'image'): void {
  if (!isSafeDataImage(value)) {
    throw new GrindError('validation', `导出图片必须是安全的内嵌位图 data: URL: ${label}`);
  }
}

export function assertSafeWebUrl(value: string): string | undefined {
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return undefined;
    if (url.username || url.password) return undefined;
    for (const key of [...url.searchParams.keys()]) {
      if (/token|key|secret|auth|sig|credential|session/i.test(key)) url.searchParams.delete(key);
    }
    const text = url.toString();
    return text.length <= 2000 ? text : undefined;
  } catch {
    return undefined;
  }
}

function walkStrings(
  value: unknown,
  visitKey: (key: string) => void,
  visitString: (text: string, path: string) => void,
  seen: WeakSet<object>,
  path: string,
  depth: number,
): void {
  if (depth > 40) {
    throw new GrindError('validation', `导出数据嵌套过深: ${path}`);
  }
  if (typeof value === 'string') {
    visitString(value, path);
    return;
  }
  if (value === null || typeof value !== 'object') return;
  if (seen.has(value)) throw new GrindError('validation', `导出数据包含循环引用: ${path}`);
  seen.add(value);
  if (Array.isArray(value)) {
    value.forEach((item, index) => walkStrings(item, visitKey, visitString, seen, `${path}[${String(index)}]`, depth + 1));
  } else {
    for (const [key, entry] of Object.entries(value)) {
      visitKey(key);
      if (entry !== undefined) walkStrings(entry, visitKey, visitString, seen, path ? `${path}.${key}` : key, depth + 1);
    }
  }
  seen.delete(value);
}

export interface ExportGuardOptions {
  readonly forbiddenValues?: readonly string[];
  readonly forbiddenKeys?: RegExp;
  readonly allowNotesSessionId?: boolean;
  readonly maxSerializedBytes?: number;
}

export function assertExportSafety(value: unknown, options: ExportGuardOptions = {}): void {
  const forbiddenValues = (options.forbiddenValues ?? []).filter((item) => item.length >= 4);
  const forbiddenKeys = options.forbiddenKeys ?? FORBIDDEN_EXPORT_KEY;
  const serialized = inertJson(value);
  if (options.maxSerializedBytes !== undefined && new TextEncoder().encode(serialized).byteLength > options.maxSerializedBytes) {
    throw new GrindError('validation', '导出内容超过大小上限');
  }
  for (const secret of forbiddenValues) {
    if (serialized.includes(secret) || serialized.includes(inertJson(secret).slice(1, -1))) {
      throw new GrindError('validation', '导出内容包含被禁止的凭证或私密字符串');
    }
  }
  walkStrings(
    value,
    (key) => {
      if (forbiddenKeys.test(key)) throw new GrindError('validation', `导出内容包含敏感字段: ${key}`);
      if (key === 'sessionId' && !options.allowNotesSessionId) {
        throw new GrindError('validation', '公开分享内容不得包含 sessionId 字段');
      }
    },
    (text, fieldPath) => {
      if (options.allowNotesSessionId && fieldPath.endsWith('sessionId') && text !== 'notes') {
        throw new GrindError('validation', '个人笔记 HTML 中的 sessionId 必须去标识化');
      }
    },
    new WeakSet(),
    '',
    0,
  );
}

export { FORBIDDEN_EXPORT_KEY };
