/** 逻辑式：读成一棵树、算真假、拆成一步步的中间列。离散数学写 p→q，数字电路写 A'B+C，都认。 */
export type Logic = { readonly op: 'var'; readonly name: string } | { readonly op: 'not'; readonly a: Logic } | { readonly op: 'and' | 'or' | 'xor' | 'if' | 'iff'; readonly a: Logic; readonly b: Logic }
type Row = Readonly<Record<string, boolean>>

const SIGN: Readonly<Record<string, string>> = { and: '∧', or: '∨', xor: '⊕', if: '→', iff: '↔' }
/** `A'B+C` 是电路的写法，相乘省掉了符号；别的照逻辑的写法。 */
export const circuitStyle = (source: string): boolean => /['+·*]|[A-Z]{2}/.test(source.replace(/\b(?:AND|OR|NOT|XOR|NAND|NOR|IFF|IMPLIES)\b/gi, ' '))

export function readLogic(source: string): Logic {
  const circuit = circuitStyle(source)
  const text = source.replace(/<->|<=>|⇔|↔|\biff\b/gi, '≡').replace(/->|=>|⇒|→|\bimplies\b/gi, '>').replace(/⊕|\^(?!\s*$)|\bxor\b/gi, '#').replace(/&&?|∧|·|\*|\band\b/gi, '&').replace(/\|\|?|∨|\+|\bor\b/gi, '|').replace(/~|¬|!|\bnot\b/gi, '!').replace(/\s+/g, '')
  let at = 0
  const fail = (): never => { throw new Error(`cannot read "${source}"`) }
  const level = (sign: string, op: 'or' | 'xor' | 'and', next: () => Logic): Logic => { let a = next(); while (text[at] === sign) { at += 1; a = { op, a, b: next() } } return a }
  const iff = (): Logic => { let a = then(); while (text[at] === '≡') { at += 1; a = { op: 'iff', a, b: then() } } return a }
  const then = (): Logic => { const a = or(); if (text[at] !== '>') return a; at += 1; return { op: 'if', a, b: then() } }
  const or = (): Logic => level('|', 'or', xor), xor = (): Logic => level('#', 'xor', and)
  const and = (): Logic => { let a = not(); for (;;) { if (text[at] === '&') at += 1; else if (!(circuit && /[A-Za-z(!]/.test(text[at] ?? ''))) return a; a = { op: 'and', a, b: not() } } }
  const not = (): Logic => { if (text[at] === '!') { at += 1; return { op: 'not', a: not() } } let a = atom(); while (/['’]/.test(text[at] ?? '')) { at += 1; a = { op: 'not', a } } return a }
  const atom = (): Logic => {
    if (text[at] === '(') { at += 1; const a = iff(); if (text[at] !== ')') fail(); at += 1; return a }
    const name = (circuit ? /^[A-Za-z]\d?/ : /^[A-Za-z]\d?/).exec(text.slice(at))?.[0] ?? fail()
    at += name.length
    return { op: 'var', name }
  }
  const out = iff()
  return at < text.length ? fail() : out
}
export function truth(one: Logic, row: Row): boolean {
  if (one.op === 'var') return row[one.name] === true
  if (one.op === 'not') return !truth(one.a, row)
  const [a, b] = [truth(one.a, row), truth(one.b, row)]
  return one.op === 'and' ? a && b : one.op === 'or' ? a || b : one.op === 'xor' ? a !== b : one.op === 'if' ? !a || b : a === b
}
export const namesIn = (one: Logic): string[] => [...new Set(one.op === 'var' ? [one.name] : one.op === 'not' ? namesIn(one.a) : [...namesIn(one.a), ...namesIn(one.b)])].sort()
const RANK = { var: 9, not: 8, and: 5, xor: 4, or: 3, if: 2, iff: 1 } as const
/** 写回式子，照原来那种写法。 */
export function wordLogic(one: Logic, circuit: boolean): string {
  if (one.op === 'var') return one.name
  if (one.op === 'not') { const inner = wordLogic(one.a, circuit), plain = one.a.op === 'var' || one.a.op === 'not'; return circuit ? (plain ? inner : `(${inner})`) + '′' : '¬' + (plain ? inner : `(${inner})`) }
  const side = (part: Logic, right: boolean): string => { const text = wordLogic(part, circuit); return RANK[part.op] < RANK[one.op] || (RANK[part.op] === RANK[one.op] && (right || one.op === 'if')) ? `(${text})` : text }
  return side(one.a, false) + (circuit && one.op === 'and' ? '' : circuit && one.op === 'or' ? ' + ' : ` ${SIGN[one.op]!} `) + side(one.b, true)
}
/** 从里到外一列列算出来的式子，一样的只算一次，最后一个就是整条。 */
export function piecesIn(one: Logic): Logic[] {
  const out: Logic[] = [], seen = new Set<string>()
  const walk = (part: Logic): void => { if (part.op === 'var') return; walk(part.a); if (part.op !== 'not') walk(part.b); const key = JSON.stringify(part); if (!seen.has(key)) { seen.add(key); out.push(part) } }
  walk(one)
  return out
}
export const rowsOf = (names: readonly string[]): Row[] => Array.from({ length: 2 ** names.length }, (_, i) => Object.fromEntries(names.map((name, k) => [name, Boolean(i >> (names.length - 1 - k) & 1)])))

/** 卡诺图圈 1：`m` 里 1 的位可以是随便，`v` 是剩下那些位的值。先找大块，再挑最少的几块盖住。 */
export interface Block { readonly mask: number; readonly value: number; readonly cells: readonly number[] }
export function blocksOf(n: number, ones: readonly number[], free: readonly number[] = []): Block[] {
  const good = new Set([...ones, ...free]), all: Block[] = []
  const masks = Array.from({ length: 2 ** n }, (_, i) => i).sort((a, b) => bits(b) - bits(a) || a - b)
  for (const mask of masks) for (let value = 0; value < 2 ** n; value += 1) {
    if (value & mask) continue
    const cells = Array.from({ length: 2 ** n }, (_, i) => i).filter((i) => (i & ~mask) === value)
    if (cells.every((i) => good.has(i)) && cells.some((i) => ones.includes(i)) && !all.some((big) => cells.every((i) => big.cells.includes(i)))) all.push({ mask, value, cells })
  }
  const left = new Set(ones), picked: Block[] = []
  const take = (block: Block): void => { picked.push(block); for (const i of block.cells) left.delete(i) }
  for (const i of ones) { const over = all.filter(({ cells }) => cells.includes(i)); if (over.length === 1 && !picked.includes(over[0]!)) take(over[0]!) }
  // 剩下的试着用最少的块盖住：变量最多四个，块不多，直接从少到多试
  if (left.size) { const rest = all.filter((block) => !picked.includes(block) && block.cells.some((i) => left.has(i))); const need = [...left]; const best = fewest(rest, need); for (const block of best) take(block) }
  return picked
}
function fewest(blocks: readonly Block[], need: readonly number[]): Block[] {
  for (let size = 1; size <= Math.min(6, blocks.length); size += 1) { const found = pickFrom(blocks, size, need); if (found) return found }
  return [...blocks]
}
function pickFrom(blocks: readonly Block[], size: number, need: readonly number[], from = 0, held: readonly Block[] = []): Block[] | undefined {
  if (held.length === size) return need.every((i) => held.some(({ cells }) => cells.includes(i))) ? [...held] : undefined
  for (let i = from; i < blocks.length; i += 1) { const found = pickFrom(blocks, size, need, i + 1, [...held, blocks[i]!]); if (found) return found }
  return undefined
}
function bits(n: number): number { let out = 0; for (let v = n; v; v >>= 1) out += v & 1; return out }
/** 一块对应的乘积项：`A′B`。整张图都是 1 时就是 1。 */
export const termOf = ({ mask, value }: Block, names: readonly string[]): string => names.flatMap((name, k) => { const bit = 1 << (names.length - 1 - k); return mask & bit ? [] : [name + (value & bit ? '' : '′')] }).join('') || '1'
