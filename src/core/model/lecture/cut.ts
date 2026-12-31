/**
 * 边讲边切：听着声音的大小，决定一段话说到哪里算完，切下来先拿去转成字。不用等全部讲完，字就跟着出来。
 *
 * - 说完一句停一下，就在那里切。底噪看最近几秒里最轻的那一下：人说话总有轻的时候，风扇声一直那么响。
 * - 讲到一半点了别的图：往回找刚才换气的那一下切开，正说着的这半句跟着新点的那张图走。
 * - 不带 zod，浏览器端直接用。
 */

/** 停这么久算说完一句。 */
export const PAUSE_S = 0.8
/** 说话之前留一点，第一个字的开头才不会被切掉。 */
export const LEAD_S = 0.35
/** 太短的一声多半是碰到了桌子。 */
const LEAST_S = 0.25
/** 一直不停地讲：过了这么久，碰上一个小停顿就切；再不停，到顶了也切。 */
const LONG_S = 30
const MOST_S = 50
/** 比底噪响这么多倍、又比这个数大，才算有人在说话。 */
const TIMES = 2.6
const LEAST_LEVEL = 0.008
/** 底噪看最近这几秒。 */
const RECENT_S = 4

/** 一小格声音：多响，多长，是不是有人在说话。 */
export interface Frame { readonly level: number; readonly seconds: number; readonly loud: boolean }
/** 手上这一段：一格一格的；现在的底噪，和用来估它的最近几秒。 */
export interface Take { readonly frames: readonly Frame[]; readonly floor: number; readonly recent: readonly number[] }
export const FRESH: Take = { frames: [], floor: 0.003, recent: [] }

const sum = (frames: readonly Frame[]): number => frames.reduce((all, { seconds }) => all + seconds, 0)
const spokenIn = (frames: readonly Frame[]): number => sum(frames.filter(({ loud }) => loud))
/** 末尾安静了多久。 */
function quietAt(frames: readonly Frame[]): number {
  let quiet = 0
  for (let i = frames.length - 1; i >= 0 && !frames[i]!.loud; i -= 1) quiet += frames[i]!.seconds
  return quiet
}

/** 多一格声音。安静下来，底噪马上跟下去；要跟上来，得最近几秒一直都有那么响。 */
export function heard({ frames, floor, recent }: Take, level: number, seconds: number): Take {
  const loud = level > Math.max(LEAST_LEVEL, floor * TIMES)
  const most = Math.ceil(RECENT_S / seconds)
  const now = [...recent, level].slice(-most)
  const softest = now.length < most ? floor : Math.min(...now)
  return { frames: [...frames, { level, seconds, loud }], recent: now, floor: Math.max(0.0005, level < floor ? floor + (level - floor) * 0.35 : floor + Math.max(0, softest - floor) * Math.min(1, 1.5 * seconds)) }
}

/** 还没开口：前面空着的不留，只留开头那一点。返回要丢掉几格。 */
export function idle({ frames }: Take): number {
  if (frames.some(({ loud }) => loud)) return 0
  let kept = 0
  let from = frames.length
  while (from > 0 && kept < LEAD_S) { from -= 1; kept += frames[from]!.seconds }
  return from
}

/** 这一段里有没有真的说话。 */
export const worth = ({ frames }: Take): boolean => spokenIn(frames) >= LEAST_S

/** 该切了吗。 */
export function full({ frames }: Take): boolean {
  const long = sum(frames)
  const quiet = quietAt(frames)
  return long >= MOST_S || (spokenIn(frames) >= LEAST_S && quiet >= (long >= LONG_S ? 0.2 : PAUSE_S))
}

/**
 * 讲到一半换了一处来指，从第几格切开：前面的归上一处，后面的归新的一处。
 * 正停着：就在这里切。正说着：找最近这几秒里换气的那一下；一口气没停过，就整段都算新的。
 */
export function splitAt({ frames }: Take): number {
  if (quietAt(frames) >= 0.25) return frames.length
  let back = 0
  let softest = frames.length
  for (let i = frames.length - 1; i >= 0; i -= 1) {
    back += frames[i]!.seconds
    // 两格连着安静才算换气，一格可能只是一个轻声
    if (!frames[i]!.loud && i > 0 && !frames[i - 1]!.loud) return i
    if (back <= 1.5 && frames[i]!.level < (frames[softest]?.level ?? Infinity)) softest = i
    if (back > 3) return softest
  }
  return 0
}

/** 几段字接成一句：中文挨着写，英文中间空一格；上一段没有标点就补一个逗号。 */
export function joined(before: string, more: string): string {
  const [a, b] = [before.trim(), more.trim()]
  if (!a || !b) return a || b
  const stop = /[，。！？；：、,.!?;:…]$/.test(a)
  const latin = /[A-Za-z0-9,.!?;:]$/.test(a) && /^[A-Za-z0-9]/.test(b)
  return latin ? `${a}${stop ? '' : ','} ${b}` : `${a}${stop ? '' : '，'}${b}`
}
