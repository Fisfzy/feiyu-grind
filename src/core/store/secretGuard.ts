import { GrindError } from '../../contracts/errors';

const SECRET_KEY_PATTERN =
  /api[_-]?key|secret|token|authorization|password|credential|private[_-]?key|cookie|session[_-]?key|route[_-]?(key|token|credential)|mcp[_-]?(token|secret|auth)|environment|env$/i;

function walk(value: unknown, seen: WeakSet<object>, label: string, depth: number): void {
  if (depth > 32 || value === null || typeof value !== 'object') return;
  if (seen.has(value)) return;
  seen.add(value);
  if (Array.isArray(value)) {
    for (const item of value) walk(item, seen, label, depth + 1);
    return;
  }
  for (const [key, entry] of Object.entries(value)) {
    if (SECRET_KEY_PATTERN.test(key)) {
      throw new GrindError('validation', `禁止向 Vault 文件写入敏感字段: ${key}`, {
        details: { field: key, target: label },
      });
    }
    walk(entry, seen, label, depth + 1);
  }
}

export function assertNoSecrets(value: unknown, label = 'record'): void {
  walk(value, new WeakSet(), label, 0);
}
