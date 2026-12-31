import type { z } from 'zod';

import { GrindError } from '@/contracts/errors';

export function parseInput<T>(schema: z.ZodType<T>, value: unknown, message = '输入校验失败'): T {
  const result = schema.safeParse(value);
  if (!result.success) {
    const detail = result.error.issues
      .slice(0, 6)
      .map((issue) => `${issue.path.join('.') || '(root)'}: ${issue.message}`)
      .join('; ');
    throw new GrindError('validation', `${message}: ${detail}`);
  }
  return result.data;
}
