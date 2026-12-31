/**
 * 把模型照着图认出来的字，和图上量出来的墨（`ink.ts`）对上，算出每行字印在哪。纯函数。
 *
 * - 只用两样东西对：先后，和一行字该有多长。模型把两行并成一行、把一行拆成几行，都对得上。
 * - 模型没有报位置，报了也不用：不同的模型报得有准有不准，墨印在哪是量得出来的。
 * - 对不上就老实说对不上：整页标成 `loose`，界面摆整页，不剪题、不划线，不拿猜的位置糊弄。
 */
import { wide } from './find.js'
import type { InkRow } from './ink.js'
import type { PageLine } from './types.js'

/** 空格和填空的横线，墨里都没有。空格夹在字中间时，还占着一点宽。 */
const EMPTY = /[\s_＿]/
const span = (ch: string): number => (ch === ' ' ? 0.2 : EMPTY.test(ch) ? 0 : wide(ch))
/** 一行字该有多长，按字宽算。 */
const lengthOf = (text: string): number => Array.from(text).reduce((sum, ch) => sum + span(ch), 0)
/** 「．」「，」占一个字宽，墨只有一点，后面那块空要是被当成了缝，这里补回来。缝再宽一点，就是真的隔开了。 */
const BLANK = 0.65
const NARROW = 1.3
/** 每一截连同后面补回来的空，有多长。 */
const widthsOf = ({ parts, size }: InkRow): number[] => parts.map(({ x, w }, i) => { const next = parts[i + 1]; return next && next.x - x - w < size * NARROW ? w + size * BLANK : w })
const inkOf = (row: InkRow): number => widthsOf(row).reduce((sum, w) => sum + w, 0)
/** 数字和字母有汉字的几成高。 */
const SHORTER = 0.7
const round = (value: number): number => Math.round(value * 1e4) / 1e4

/** 一行字最多并着几行印的，一行印的最多拆成几行字。 */
const MOST_ROWS = 14
const MOST_TEXTS = 8
/** 丢下一行字、丢下一行墨，按长短算代价。 */
const SKIP = 0.6
interface Match { readonly texts: readonly [from: number, to: number]; readonly rows: readonly [from: number, to: number] }

/** 两边各走各的，找差得最少的走法。`fit`：这一页的字比估的宽多少。`odd`：第几行字放进第几行墨，断开的地方有多别扭。 */
function pathOf(texts: readonly number[], rows: readonly { readonly ink: number; readonly size: number; readonly parts: number }[], fit: number, odd: (text: number, row: number) => number): Match[] {
  const [n, m] = [texts.length, rows.length]
  const need = rows.map(({ ink, size }) => ink / (size * fit))
  const cost = Array.from({ length: n + 1 }, () => new Float64Array(m + 1).fill(Infinity))
  const back = Array.from({ length: n + 1 }, () => new Int32Array(m + 1))
  cost[0]![0] = 0
  const reach = (i: number, j: number, value: number, step: number): void => { if (value < cost[i]![j]!) { cost[i]![j] = value; back[i]![j] = step } }
  for (let i = 0; i <= n; i += 1) for (let j = 0; j <= m; j += 1) {
    const now = cost[i]![j]!
    if (now === Infinity) continue
    if (i < n) reach(i + 1, j, now + 0.6 + texts[i]! * SKIP, 100)
    if (j < m) reach(i, j + 1, now + 0.6 + need[j]! * SKIP, 1)
    if (i < n) for (let k = 1, sum = 0, most = 0, least = Infinity; k <= MOST_ROWS && j + k <= m; k += 1) {
      if (k > 1) least = Math.min(least, need[j + k - 2]!)
      most = Math.max(most, need[j + k - 1]!)
      sum += need[j + k - 1]!
      // 并着的几行，除了最后一行都该是写满的，字号也该一样
      if (k > 1 && (rows[j + k - 1]!.size > rows[j]!.size * 1.35 || rows[j + k - 1]!.size < rows[j]!.size * 0.7)) break
      reach(i + 1, j + k, now + Math.abs(texts[i]! - sum) + (k === 1 ? odd(i, j) : (k - 1) * 0.3) + (least < most * 0.4 ? 3 : 0), 100 + k)
      if (sum > texts[i]! * 1.8 + 3) break
    }
    if (j < m) for (let k = 2, sum = texts[i] ?? 0; k <= MOST_TEXTS && i + k <= n; k += 1) {
      sum += texts[i + k - 1]!
      // 几行字印在同一行，中间该是隔开的
      reach(i + k, j + 1, now + Math.abs(sum - need[j]!) + (k - 1) * 0.3 + (rows[j]!.parts < k ? 1.5 : 0), k * 100 + 1)
      if (sum > need[j]! * 1.8 + 3) break
    }
  }
  const out: Match[] = []
  for (let i = n, j = m; i > 0 || j > 0;) {
    const step = back[i]![j]!
    const [a, b] = [Math.floor(step / 100), step % 100]
    if (a > 0 && b > 0) out.push({ texts: [i - a, i], rows: [j - b, j] })
    i -= a
    j -= b
  }
  return out.reverse()
}

/** 全角标点自己带着一块空，缝多半开在它后面、括号前面。 */
const AFTER = /[，。、；：？！．.,;:?!)）」』”’》]/
const BEFORE = /[(（「『“‘《]/
/** 一串字放进几截墨里，每截放到第几个字：照它的长短分，断在空格、标点和选项那里更好。`off`：断得有多别扭。 */
function seamsOf(letters: readonly string[], row: InkRow): { readonly ends: readonly number[]; readonly off: number } {
  const widths = widthsOf(row)
  let [long, ink] = [letters.reduce((sum, ch) => sum + span(ch), 0), inkOf(row)]
  const ends: number[] = []
  let [from, off] = [0, 0]
  for (const width of widths.slice(0, -1)) {
    // 剩下的字按剩下的墨分，前面差的一点不会越攒越多
    const want = (width / ink) * long
    let [best, sum, kept, to] = [Infinity, 0, 0, from]
    for (let at = from; at <= letters.length; at += 1) {
      const [before, ch = ' '] = [letters[at - 1] ?? ' ', letters[at]]
      const natural = EMPTY.test(before) || EMPTY.test(ch) ? 0 : AFTER.test(before) || BEFORE.test(ch) || (/[A-HＡ-Ｈ]/.test(ch) && /[.．、)）]/.test(letters[at + 1] ?? '')) ? 0.2 : 1.5
      // 有墨就有字，一截里至少放一个
      const now = Math.abs(sum - want) + natural + (sum === 0 ? 2 : 0)
      if (now < best) { best = now; to = at; kept = sum }
      if (at < letters.length) sum += span(ch)
      if (sum > want + 12) break
    }
    ends.push(to)
    off += best
    long -= kept
    ink -= width
    from = to
  }
  return { ends: [...ends, letters.length], off }
}
function placed(text: string, row: InkRow): PageLine['runs'] {
  const letters = Array.from(text)
  const { ends } = seamsOf(letters, row)
  const runs: PageLine['runs'] = []
  /** 抄来的字里，这两截之间本来就空着。 */
  let gap = false
  row.parts.forEach(({ x, w }, i) => {
    const own = letters.slice(ends[i - 1] ?? 0, ends[i]).join('')
    if (own.trim() !== '') { runs.push([round(x), round(w), `${runs.length > 0 && (gap || /^\s/.test(own)) ? ' ' : ''}${own.trim()}`]); gap = false }
    gap ||= /\s$/.test(own)
  })
  return runs
}
/** 一长串字按几行印的长短切开。英文断在空格上。 */
function broken(text: string, rows: readonly InkRow[]): string[] {
  const parts = rows.map((row, i) => ({ x: i, w: inkOf(row) / row.size }))
  const letters = Array.from(text)
  const all = lengthOf(text)
  const ink = parts.reduce((sum, { w }) => sum + w, 0)
  const out: string[] = []
  let from = 0
  let sum = 0
  let walked = 0
  parts.forEach(({ w }, i) => {
    walked += w
    let to = from
    if (i === parts.length - 1) to = letters.length
    else {
      const want = (walked / ink) * all
      while (to < letters.length && sum + span(letters[to]!) / 2 < want) { sum += span(letters[to]!); to += 1 }
      // 模型把两行并成一段，会在中间留个空格：切口旁边就有的话，切在那里
      const space = [to, to - 1, to + 1, to - 2, to + 2].find((at) => at > from && letters[at] === ' ' && Math.abs(lengthOf(letters.slice(Math.min(at, to), Math.max(at, to)).join(''))) <= 1.5)
      if (space !== undefined) { sum += lengthOf(letters.slice(to, space).join('')) - lengthOf(letters.slice(space, to).join('')); to = space }
      const word = (at: number): boolean => /[A-Za-z0-9]/.test(letters[at - 1] ?? ' ') && /[A-Za-z0-9]/.test(letters[at] ?? ' ')
      if (word(to)) { let [less, more] = [to, to]; while (less > from && word(less)) less -= 1; while (more < letters.length && word(more)) more += 1; if (Math.min(to - less, more - to) < 14) { const next = to - less <= more - to ? less : more; sum += lengthOf(letters.slice(to, next).join('')) - lengthOf(letters.slice(next, to).join('')); to = next } }
      // 标点不会印在一行的开头
      while (to < letters.length && /[，。、；：？！,.;:?!)）」』”’]/.test(letters[to]!)) { sum += wide(letters[to]!); to += 1 }
    }
    out.push(letters.slice(from, to).join('').trim())
    from = to
  })
  return out
}

/** 不知道印在哪的几行：先后是对的，高低是排出来的。 */
const loosely = (texts: readonly string[]): PageLine[] => {
  const step = Math.min(0.03, 0.9 / Math.max(1, texts.length))
  return texts.map((text, i): PageLine => ({ y: round(0.04 + i * step), h: round(step * 0.7), runs: [[0.08, round(Math.min(0.84, Math.max(0.02, lengthOf(text) * step * 0.7))), text]], loose: true }))
}

export interface Aligned { readonly lines: PageLine[]; /** 这一页的位置靠得住。 */ readonly sure: boolean }
/** 一行里只有数字和字母时，量出来比汉字矮一截，看着像字号更小。只矮一点的，往整页的字号靠一靠。 */
function levelled(rows: readonly InkRow[]): InkRow[] {
  const usual = rows.map(({ size }) => size).sort((a, b) => a - b)[rows.length >> 1] ?? 0
  return rows.map((row) => (row.size < usual && row.size > usual * SHORTER ? { ...row, size: Math.sqrt(row.size * usual) } : row))
}
export function alignLines(given: readonly string[], measured: readonly InkRow[]): Aligned {
  const rows = levelled(measured)
  const texts = given.map((text) => text.replace(/\s+/g, ' ').trim()).filter((text) => text !== '')
  if (texts.length === 0) return { lines: [], sure: true }
  const lengths = texts.map(lengthOf)
  const inks = rows.map((row) => ({ ink: inkOf(row), size: row.size, parts: row.parts.length }))
  const letters = texts.map((text) => Array.from(text))
  // 两行一样长、模型又漏了一行时，长短分不出是哪一行，看标点后面空着的地方对不对得上
  const odds = new Map<number, number>()
  const odd = (text: number, row: number): number => {
    const key = text * rows.length + row
    let value = odds.get(key)
    if (value === undefined) { const seams = rows[row]!.parts.length - 1; value = seams < 1 ? 0 : Math.min(1, (seamsOf(letters[text]!, rows[row]!).off / seams) * 0.4); odds.set(key, value) }
    return value
  }
  let fit = 1
  let path: Match[] = []
  // 先粗对一遍，量出这一页的字比估的宽还是窄，再对一遍
  for (let turn = 0; turn < 3; turn += 1) {
    path = pathOf(lengths, inks, fit, odd)
    const ratios = path.flatMap(({ texts: [a, b], rows: [c, d] }) => { const long = lengths.slice(a, b).reduce((x, y) => x + y, 0); return long < 5 ? [] : [inks.slice(c, d).reduce((sum, { ink, size }) => sum + ink / size, 0) / long] }).sort((a, b) => a - b)
    const next = ratios[ratios.length >> 1]
    if (next === undefined || Math.abs(next / fit - 1) < 0.01) break
    fit = Math.min(1.5, Math.max(0.6, next))
  }
  const lines: (PageLine | string)[] = []
  let good = 0
  let at = 0
  for (const { texts: [a, b], rows: [c, d] } of path) {
    for (; at < a; at += 1) lines.push(texts[at]!)
    at = b
    const [long, space] = [lengths.slice(a, b).reduce((x, y) => x + y, 0), inks.slice(c, d).reduce((sum, { ink, size }) => sum + ink / (size * fit), 0)]
    // 短的一行差一两个字不要紧，长的要看差几成
    if (Math.abs(long - space) > Math.max(1.6, long * 0.28)) { lines.push(...texts.slice(a, b)); continue }
    good += long
    const lineOf = (row: InkRow, runs: PageLine['runs']): PageLine => ({ y: round(row.y), h: round(row.h), runs })
    if (b - a === 1) { broken(texts[a]!, rows.slice(c, d)).forEach((text, i) => { if (text !== '') lines.push(lineOf(rows[c + i]!, placed(text, rows[c + i]!))) }); continue }
    // 一行印的拆成了几行字：各占各的那几截
    const row = rows[c]!
    const runs = placed(texts.slice(a, b).join(' '), row)
    if (runs.length === b - a && texts.slice(a, b).every((text, i) => runs[i]![2].trim().slice(0, 2) === text.slice(0, 2))) runs.forEach(([x, w, text]) => lines.push(lineOf(row, [[x, w, text.trim()]])))
    else lines.push(lineOf(row, runs))
  }
  for (; at < texts.length; at += 1) lines.push(texts[at]!)
  const all = lengths.reduce((sum, one) => sum + one, 0)
  // 丢下的墨多，说明模型漏认了一大片，先后也就靠不住
  const spare = rows.reduce((sum, row, i) => sum + (path.some(({ rows: [c, d] }) => i >= c && i < d) ? 0 : inks[i]!.ink / (row.size * fit)), 0)
  if (good < all * 0.8 || spare > Math.max(12, all * 0.3)) return { lines: loosely(texts), sure: false }
  let last: PageLine | undefined
  return {
    sure: true,
    lines: lines.map((line): PageLine => {
      if (typeof line !== 'string') { last = line; return line }
      // 只有这一行不知道在哪，多半是图里的小字。挨着上一行放，先后不乱
      return { y: round((last?.y ?? 0.02) + (last?.h ?? 0) * 0.5), h: round((last?.h ?? 0.012) * 0.5), runs: [[round(last?.runs[0]?.[0] ?? 0.05), 0.02, line]], loose: true }
    }),
  }
}
