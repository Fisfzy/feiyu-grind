/** One editable draft for the Home view. No session or course is created here. */
export interface GrindPrefill {
  readonly topic: string;
  readonly background: string;
}

export type ParsedGrind = ({ readonly ok: true } & GrindPrefill) | { readonly ok: false; readonly text: string };

/** Obsidian callers may supply the whole command or just its arguments. Keep the full request for the tutor. */
export function parseGrind(raw: string): ParsedGrind {
  const background = raw.trim().replace(/^\/grind(?:\s+|$)/i, '').trim();
  if (!background) return { ok: false, text: '用法：/grind 你想学的科目和你的要求。例如 /grind 植物学，零基础，想这周每天学半小时' };
  if (background.length > 300) return { ok: false, text: '主题和要求最多 300 字，请精简后再发。' };
  const first = background.split(/[,，。；;\r\n]/, 1)[0]?.trim();
  return { ok: true, topic: (first || background).slice(0, 80), background };
}
