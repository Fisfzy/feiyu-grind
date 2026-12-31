/** 删掉的主题还留多久。两端都用，不带 zod。 */

/** 删掉以后，这么多天里还能放回来。 */
export const KEEP_DAYS = 30
const DAY_MS = 86_400_000
/** 还能留几天，0 就是到时候了。日子读不懂的当刚删，宁可多留。 */
export function daysKept(deletedAt: string, now = Date.now()): number {
  const at = Date.parse(deletedAt)
  return Number.isNaN(at) ? KEEP_DAYS : Math.min(KEEP_DAYS, Math.max(0, Math.ceil((at + KEEP_DAYS * DAY_MS - now) / DAY_MS)))
}
