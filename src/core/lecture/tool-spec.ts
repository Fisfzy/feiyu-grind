/** 有的模型会把嵌套的对象写成 JSON 字符串，先还原再检查。 */
export function unwrap(value: unknown): unknown {
  if (typeof value === 'string' && /^\s*[[{]/.test(value)) {
    try {
      return JSON.parse(value) as unknown;
    } catch {
      return value;
    }
  }
  return value;
}
