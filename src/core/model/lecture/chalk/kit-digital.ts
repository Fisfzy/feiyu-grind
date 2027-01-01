/** 数字电路：卡诺图化简、译码器和选择器、触发器波形、序列检测、模数转换、数模转换、555、串行进位加法。 */
import { blocksOf, namesIn, readLogic, rowsOf, termOf, truth } from './kit-logic'
import { neat, num, p, range } from './kit-parts'
import { type Material,material } from './kit-types'
import type { Part } from './types'

const TONES = ['hot', 'blue', 'green', 'violet', 'ink', 'muted']
const GRAY: Readonly<Record<number, readonly number[]>> = { 0: [0], 1: [0, 1], 2: [0, 1, 3, 2] }
const bin = (v: number, n: number): string => v.toString(2).padStart(n, '0')
/** 挨着的排成几段；头尾都有、中间没有的（卷过去的）就分两段。 */
const runs = (list: readonly number[]): [number, number][] => { const out: [number, number][] = []; for (const v of [...list].sort((a, b) => a - b)) { const last = out.at(-1); if (last && last[1] === v - 1) last[1] = v; else out.push([v, v]) } return out }
/** 化简的输入：式子或者写 1 的格子。 */
export function mapOf(expr: string, ones: readonly number[], names: string): { names: string[]; ones: number[] } {
  if (!expr) return { names: [...names], ones: [...ones] }
  const tree = readLogic(expr), all = namesIn(tree)
  return { names: all, ones: rowsOf(all).flatMap((row, i) => (truth(tree, row) ? [i] : [])) }
}
/** 触发器：给每拍的输入，返回每拍之后的 Q。 */
export function flipRun(how: string, a: readonly number[], b: readonly number[], q: number): number[] {
  const out = [q]
  a.forEach((one, i) => { const two = b[i] ?? 0; if (how === 'D') q = one; else if (how === 'T') q = one ? 1 - q : q; else if (how === 'JK') q = one && two ? 1 - q : one ? 1 : two ? 0 : q; else q = one ? 1 : two ? 0 : q; out.push(q) })
  return out
}
/** 序列检测：看到几位对得上就在第几个状态。返回每个状态读 0、读 1 去哪，读完整不整。 */
export function matcher(pattern: string, overlap: boolean): { to: number; hit: boolean }[][] {
  const n = pattern.length, back = (text: string): number => { for (let k = Math.min(n - 1, text.length); k > 0; k--) if (text.endsWith(pattern.slice(0, k))) return k; return 0 }
  return range(n).map((s) => ['0', '1'].map((bit) => { const seen = pattern.slice(0, s) + bit; if (seen === pattern) return { to: overlap ? back(seen) : 0, hit: true }; return { to: back(seen), hit: false } }))
}
const bitsOk = (text: string, least = 1, most = 16): boolean => new RegExp(`^[01]{${least},${most}}$`).test(text)

export const DIGITAL: readonly Material[] = [
  material<{ names: string; ones: number[]; free: number[]; expr: string }>({
    name: 'karnaugh', title: ['卡诺图：圈 1 化简', 'Simplifying on a Karnaugh map'], course: 'digital logic',
    cue: /卡诺图|逻辑(?:函数|表达式|式)(?:的)?化简|最小项|圈\s*1|无关项|最简与或|karnaugh|K-?map|minterms?|don'?t[- ]care|simplif.{0,16}(?:boolean|logic)/i,
    shows: 'the map in Gray order with the ones filled in, then one group after another ringed, each with the product it stands for: what changes inside a group drops out',
    inputs: { names: { value: 'ABC', is: 'the variables, 2 to 4 letters' }, ones: { value: [1, 3, 5, 6, 7], most: 16, is: 'the cells that are 1, as minterm numbers' }, free: { value: [-1], most: 16, opt: true, is: 'cells that do not matter' }, expr: { value: '', opt: true, is: "or the expression itself, such as A'B+AB'; then names and ones are read from it" } },
    end: ({ names, ones, free, expr }) => { try { const made = mapOf(expr, ones, names); return Math.max(1, blocksOf(made.names.length, made.ones, free.filter((v) => v >= 0)).length + 1) } catch { return 1 } },
    check: ({ names, ones, free, expr }) => { try { const made = mapOf(expr, ones, names), n = made.names.length, top = 2 ** n; return n < 2 || n > 4 ? 'use 2 to 4 variables' : new Set(made.names).size !== n ? 'a variable is named twice' : !made.ones.length || made.ones.some((v) => !Number.isInteger(v) || v < 0 || v >= top) ? `ones go from 0 to ${top - 1}` : free.some((v) => v >= top || made.ones.includes(v)) ? 'a cell is both 1 and free, or outside the map' : undefined } catch (error) { return (error as Error).message } },
    parts: ({ names, ones, free, expr }, z) => {
      const made = mapOf(expr, ones, names), n = made.names.length, rb = Math.floor(n / 2), cb = n - rb, rows = GRAY[rb]!, cols = GRAY[cb]!, blocks = blocksOf(n, made.ones, free.filter((v) => v >= 0)).sort((one, two) => { const [s, t] = [termOf(one, made.names), termOf(two, made.names)]; return two.cells.length - one.cells.length || (s < t ? -1 : 1) }), last = blocks.length + 1, cell = (r: number, c: number): number => (rows[r]! << cb) | cols[c]!, terms = blocks.map((one) => termOf(one, made.names))
      return [
        p('space', 'sheet', { x: [-1.7, cols.length + 2.6], y: [-rows.length + 0.35, 1.55] }), p('text', 'rn', { x: -1.05, y: 0.78, text: made.names.slice(0, rb).join(''), tone: 'blue' }), p('text', 'cn', { x: -0.45, y: 1.2, text: made.names.slice(rb).join(''), tone: 'blue' }), p('line', 'slash', { x: -1.05, y: 1.25, x2: -0.5, y2: 0.5, tone: 'muted' }), ...cols.map((v, c) => p('text', `c${c}`, { x: c, y: 0.78, text: bin(v, cb), tone: 'ink' })), ...rows.map((v, r) => p('text', `r${r}`, { x: -0.85, y: -r, text: bin(v, rb), tone: 'ink' })),
        ...rows.flatMap((_, r) => cols.map((__, c) => { const i = cell(r, c), one = made.ones.includes(i); return [p('box', `m${i}`, { x: c, y: -r, w: 1, h: 1, square: true, tone: 'muted' }), p('text', `v${i}`, { x: c, y: -r, text: one ? '1' : free.includes(i) ? '×' : '0', tone: one ? 'ink' : 'muted', big: one })] }).flat()),
        ...blocks.flatMap(({ cells }, k) => { const rr = runs(rows.flatMap((_, r) => (cols.some((__, c) => cells.includes(cell(r, c))) ? [r] : []))), cc = runs(cols.flatMap((_, c) => (rows.some((__, r) => cells.includes(cell(r, c))) ? [c] : []))), inset = 0.1 + k * 0.07; return [...rr.flatMap(([r0, r1], i) => cc.map(([c0, c1], j) => p('box', `g${k}_${i}_${j}`, { x: (c0 + c1) / 2, y: -(r0 + r1) / 2, w: c1 - c0 + 1 - inset * 2, h: r1 - r0 + 1 - inset * 2, tone: TONES[k % 6]!, fill: true, show: k + 1 }))), p('text', `t${k}`, { x: cols.length + 0.2, y: 0.25 - k * 0.55, side: 'right', text: terms[k]!, tone: TONES[k % 6]!, show: k + 1 })] }),
        p('read', 'min', { is: 0, text: 'F', options: [terms.join(' + '), ' '], show: last, ask: true }), p('read', 'many', { is: blocks.length, text: z('圈了几块', 'groups'), show: last }),
      ]
    },
  }),
  material<{ how: string; address: string; data: string }>({
    name: 'decoder-mux', title: ['译码器和数据选择器：地址选中哪一路', 'Decoder and multiplexer'], course: 'digital logic',
    cue: /译码器|数据选择器|多路(?:选择|复用)器|地址(?:端|输入).{0,8}(?:选|译码)|74\s*(?:LS|HC)?\s*(?:138|139|151|153)|decoder|(?:de)?multiplexer|\bMUX\b|select(?:or)? lines?/i,
    shows: 'the block with its address lines and all its numbered lines: a decoder puts a 1 on just the addressed output, a multiplexer passes just the addressed input on',
    inputs: { how: { value: 'decoder', pick: ['decoder', 'mux'] }, address: { value: '101', is: 'the address bits, highest first, 1 to 3' }, data: { value: '01101001', opt: true, is: 'give it for a multiplexer: the inputs D0, D1, … in order', need: ({ how }) => how === 'mux' } },
    check: ({ how, address, data }) => (!bitsOk(address, 1, 3) ? 'the address is 1 to 3 bits' : how === 'mux' && !bitsOk(data, 2 ** address.length, 2 ** address.length) ? `data needs ${2 ** address.length} bits for this address` : undefined),
    parts: ({ how, address, data }, z) => {
      const n = address.length, N = 2 ** n, at = parseInt(address, 2), mux = how === 'mux', h = Math.max(2.6, N * 0.62 + 0.2), y = (i: number): number => ((N - 1) / 2 - i) * 0.62, side = mux ? -1 : 1, value = mux ? Number(data[at]) : 1
      return [
        p('space', 'sheet', { x: [-3.6, 3.6], y: [-h / 2 - 1.6, h / 2 + 0.75] }), p('box', 'chip', { x: 0, y: 0, w: 2.4, h, square: true, tone: 'ink' }), p('text', 'name', { x: 0, y: h / 2 + 0.08, side: 'above', text: mux ? z(`${N} 选 1`, `${N} to 1`) : z(`${n} 线–${N} 线`, `${n} to ${N}`), tone: 'ink' }),
        ...range(N).flatMap((i) => { const on = i === at, bit = mux ? data[i]! : on ? '1' : '0'; return [p('line', `l${i}`, { x: side * 1.2, y: y(i), x2: side * 2.2, y2: y(i), tone: on ? 'hot' : 'muted', thick: on }), p('text', `n${i}`, { x: side * 1.08, y: y(i), side: side > 0 ? 'left' : 'right', text: (mux ? 'D' : 'Y') + String(i), tone: on ? 'hot' : 'muted' }), p('text', `v${i}`, { x: side * 2.35, y: y(i), side: side > 0 ? 'right' : 'left', text: bit, tone: on ? 'hot' : 'ink' })] }),
        ...[...address].flatMap((bit, k) => { const x = (k - (n - 1) / 2) * 0.7; return [p('line', `a${k}`, { x, y: -h / 2, x2: x, y2: -h / 2 - 0.5, tone: 'blue' }), p('text', `b${k}`, { x, y: -h / 2 - 0.5, side: 'below', text: bit, tone: 'blue' })] }), p('text', 'nA', { x: n * 0.35 + 0.35, y: -h / 2 - 0.75, side: 'right', text: z('地址', 'address'), tone: 'blue' }),
        ...(mux ? [p('line', 'out', { x: 1.2, y: 0, x2: 2.2, y2: 0, tone: 'hot', thick: true }), p('text', 'vOut', { x: 2.35, y: 0, side: 'right', text: String(value), tone: 'hot' }), p('line', 'pass', { x: -0.55, y: y(at), x2: 1.15, y2: 0, tone: 'hot', dash: true })] : []), p('read', 'at', { is: at, text: z('地址是第几路', 'the address points at'), ask: true }), p('read', 'out', { is: value, text: mux ? z('输出', 'output') : z('那一路输出', 'that output') }),
      ]
    },
  }),
  material<{ how: string; a: string; b: string; start: number; edge: string }>({
    name: 'flip-wave', title: ['触发器波形：只在时钟沿上变', 'Flip-flop waveforms'], course: 'digital logic',
    cue: /(?:JK|RS|SR|T|D)\s*触发器|触发器.{0,10}(?:波形|时序|次态|状态)|(?:上升|下降)沿触发|次态方程|(?:JK|SR|T|D)[- ]?(?:type )?flip[- ]?flop|(?:rising|falling)[- ]edge|timing diagram/i,
    shows: 'clock, inputs and Q below each other: Q looks at the inputs only at the marked edge of the clock and keeps its value until the next one',
    inputs: { how: { value: 'JK', pick: ['D', 'T', 'JK', 'SR'] }, a: { value: '1011', is: 'D, T, J or S in each clock period' }, b: { value: '0110', opt: true, is: 'give it for JK and SR: K or R in each clock period', need: ({ how }) => how === 'JK' || how === 'SR' }, start: num(0, 0, 1, ['一开始 Q', 'Q at the start'], { step: 1, opt: true }), edge: { value: 'rising', pick: ['rising', 'falling'], opt: true } }, end: ({ a }) => Math.max(1, a.length),
    check: ({ how, a, b }) => { const two = how === 'JK' || how === 'SR'; return !bitsOk(a, 2, 10) || (two && (!bitsOk(b, 2, 10) || a.length !== b.length)) ? 'write 2 to 10 bits for each input, the same number for both' : how === 'SR' && [...a].some((bit, i) => bit === '1' && b[i] === '1') ? 'S and R must not be 1 together' : undefined },
    parts: ({ how, a, b, start, edge }, z) => {
      const n = a.length, two = how === 'JK' || how === 'SR', A = [...a].map(Number), B = [...b].map(Number), Q = flipRun(how, A, two ? B : [], Math.round(start)), rise = edge === 'rising', names = ['CP', ...(two ? [...how] : [how]), 'Q'], y = (k: number): number => -k * 1.1, H = 0.62, at = (k: number): number => k + 0.5
      // 输入在两个有效沿的正中间变
      const steps = (values: readonly number[], turns: readonly number[], base: number, end: number): string[] => values.flatMap((v, i) => { const from = i ? turns[i - 1]! : 0, to = i < turns.length ? turns[i]! : end; return [`${neat(from)},${neat(base + v * H)}`, `${neat(to)},${neat(base + v * H)}`] })
      const clock: string[] = []; for (const k of range(n)) { const [lo, hi] = rise ? [0, 1] : [1, 0]; clock.push(`${k},${y(0) + lo * H}`, `${at(k)},${y(0) + lo * H}`, `${at(k)},${y(0) + hi * H}`, `${k + 1},${y(0) + hi * H}`, ...(k < n - 1 ? [`${k + 1},${y(0) + lo * H}`] : [])) }
      const ins = two ? [A, B] : [A], mids = range(n - 1).map((k) => k + 1)
      return [
        p('space', 'sheet', { x: [-0.75, n + 0.15], y: [y(names.length - 1) - 0.25, H + 0.35] }), ...names.map((name, k) => p('text', `n${k}`, { x: -0.15, y: y(k) + H / 2, side: 'left', text: name, tone: k === names.length - 1 ? 'hot' : 'ink' })), p('poly', 'clock', { points: clock, open: true, tone: 'ink', thick: true }), ...ins.map((list, i) => p('poly', `in${i}`, { points: steps(list, mids, y(i + 1), n), open: true, tone: 'blue', thick: true })),
        ...range(n).map((k) => p('line', `e${k}`, { x: at(k), y: y(names.length - 1) - 0.1, x2: at(k), y2: H + 0.1, tone: 'muted', dash: true })), ...range(n + 1).flatMap((k): Part[] => { const base = y(names.length - 1), from = k ? at(k - 1) : 0, to = k < n ? at(k) : n, v = Q[k]!; return [p('poly', `q${k}`, { points: [...(k && Q[k - 1] !== v ? [`${from},${neat(base + Q[k - 1]! * H)}`] : []), `${from},${neat(base + v * H)}`, `${to},${neat(base + v * H)}`], open: true, tone: 'hot', thick: true, show: k })] }),
        p('read', 'q', { is: Q.at(-1)!, text: z('最后 Q', 'Q at the end'), show: n, ask: true }), p('read', 'all', { is: 0, text: z('每个沿之后的 Q', 'Q after every edge'), options: [Q.slice(1).join(' '), ' '], show: n }),
      ]
    },
  }),
  material<{ pattern: string; stream: string; overlap: string }>({
    name: 'sequence-states', title: ['序列检测器的状态图', 'State diagram of a sequence detector'], course: 'digital logic',
    cue: /序列检测|状态(?:图|转换图|转移图).{0,12}(?:检测|时序|米利|摩尔)|(?:米利|摩尔)\s*(?:型(?:电路|时序|状态)?|机)|\b(?:Mealy|Moore)\b|检测\s*[01]{3,}|sequence detector|state (?:diagram|machine).{0,20}(?:detect|sequence|mealy|moore)|finite state machine/i,
    shows: 'one state for each number of bits that already fit, arrows labelled input/output, and the input stream run through it bit by bit',
    inputs: { pattern: { value: '1011', is: 'the bits to look for, 2 to 5' }, stream: { value: '1011011', is: 'the bits that come in' }, overlap: { value: 'yes', pick: ['yes', 'no'], opt: true } }, end: ({ stream }) => Math.max(1, stream.length),
    check: ({ pattern, stream }) => (!bitsOk(pattern, 2, 5) ? 'the pattern is 2 to 5 bits' : !bitsOk(stream, 1, 12) ? 'the stream is 1 to 12 bits' : undefined),
    parts: ({ pattern, stream, overlap }, z) => {
      const n = pattern.length, table = matcher(pattern, overlap === 'yes'), gap = 2.1, r = 0.42, path = [0], hits: boolean[] = []; for (const bit of stream) { const go = table[path.at(-1)!]![Number(bit)]!; path.push(go.to); hits.push(go.hit) }
      const arrows = table.flatMap((row, s) => row.map(({ to, hit }, bit) => ({ s, to, label: `${bit}/${hit ? 1 : 0}`, hit }))), merged = new Map<string, { s: number; to: number; label: string; hit: boolean }>(); for (const one of arrows) { const key = `${one.s}>${one.to}`, old = merged.get(key); merged.set(key, old ? { ...old, label: `${old.label}, ${one.label}`, hit: old.hit || one.hit } : one) }
      const deepest = Math.max(1, ...[...merged.values()].filter(({ s, to }) => to < s).map(({ s, to }) => s - to)), base = -deepest * 0.58 - 1.05, cw = Math.min(0.75, ((n - 1) * gap + 1.6) / stream.length), x0 = (n - 1) * gap / 2 - (stream.length - 1) * cw / 2
      return [
        p('space', 'sheet', { x: [Math.min(-0.9, x0 - cw), Math.max((n - 1) * gap + 0.9, x0 + stream.length * cw)], y: [base - 0.75, 1.75] }),
        ...range(n).flatMap((s) => [p('circle', `s${s}`, { x: s * gap, y: 0, r, tone: 'ink' }), p('text', `n${s}`, { x: s * gap, y: 0, text: `S${s}`, tone: 'ink' })]), ...range(stream.length + 1).map((k) => p('circle', `at${k}`, { x: path[k]! * gap, y: 0, r: r * 0.99, fill: true, tone: k && hits[k - 1] ? 'green' : 'hot', show: k, ...(k < stream.length ? { hide: k + 1 } : {}) })),
        ...[...merged.values()].flatMap(({ s, to, label, hit }, i): Part[] => { const tone = hit ? 'green' : 'blue', x = s * gap; if (s === to) return [p('arc', `l${i}`, { x, y: r + 0.24, r: 0.3, from: -35, to: 215, arrow: true, tone }), p('text', `t${i}`, { x, y: r + 0.6, side: 'above', text: label, tone })]; const far = Math.abs(to - s); return to > s ? [p('arrow', `f${i}`, { x: x + r + 0.03, y: 0.06, x2: to * gap - r - 0.05, y2: 0.06, tone }), p('text', `t${i}`, { x: (s + to) * gap / 2, y: 0.12, side: 'above', text: label, tone })] : [p('arrow', `f${i}`, { x: x - 0.12, y: -r - 0.02, x2: to * gap + 0.12, y2: -r - 0.04, bend: neat((far * 1.15) / (far * gap - 0.24)), tone }), p('text', `t${i}`, { x: (s + to) * gap / 2, y: neat(-r - far * 0.58 + 0.05), side: 'above', text: label, tone })] }),
        ...[...stream].flatMap((bit, k) => [p('box', `b${k}`, { x: neat(x0 + k * cw), y: base, w: neat(cw * 0.94), h: 0.55, square: true, text: bit, tone: 'ink' }), p('box', `h${k}`, { x: neat(x0 + k * cw), y: base, w: neat(cw * 0.94), h: 0.55, square: true, fill: true, tone: hits[k] ? 'green' : 'hot', show: k + 1, ...(hits[k] ? {} : { hide: k + 2 }) })]),
        p('read', 'hits', { is: hits.filter(Boolean).length, text: z('一共认出几次', 'times it was found'), show: stream.length, ask: true }), p('read', 'states', { is: n, text: z('要几个状态', 'states needed'), show: stream.length }),
      ]
    },
  }),
  material<{ bits: number; top: number; v: number }>({
    name: 'quantize', title: ['模数转换：电压落在哪一格', 'Analogue to digital: which step'], course: 'digital logic',
    cue: /(?:模数|A\/?D)\s*转换|量化(?:误差|单位|电平)?.{0,10}(?:位|编码|ADC|电压)|分辨率.{0,10}(?:位|ADC)|\bADC\b|\bLSB\b|analog(?:ue)?[- ]to[- ]digital|quanti[sz]ation (?:error|step|noise|level)/i,
    shows: 'the staircase from voltage to number with the straight line behind it: every voltage inside a step gets the same code, and the gap to the line is the error. Drag the voltage',
    inputs: { bits: num(3, 1, 16, ['几位', 'bits'], { step: 1 }), top: num(8, 0.001, 1000, ['满量程', 'full scale'], { step: 0.5, unit: 'V' }), v: num(5.3, 0, 1000, ['输入电压', 'input voltage'], { step: 0.01, unit: 'V' }) },
    check: ({ top, v }) => (v > top ? 'the input is above full scale' : undefined),
    parts: ({ bits, top, v }, z) => {
      const n = Math.round(bits), N = 2 ** n, step = top / N, code = Math.min(N - 1, Math.floor(v / step + 1e-9)), near = N > 16, from = near ? Math.max(0, Math.min(N - 8, code - 4)) : 0, many = near ? 8 : N, pts = range(many).flatMap((i) => [`${neat((from + i) * step)},${from + i}`, `${neat((from + i + 1) * step)},${from + i}`])
      return [
        p('axes', 'plane', { x: [neat(from * step), neat((from + many) * step * 1.0001)], y: [from, neat(from + many + 0.4)], xLabel: 'V', yLabel: z('编码', 'code') }), p('line', 'true', { x: neat(from * step), y: from, x2: neat((from + many) * step), y2: from + many, tone: 'muted', dash: true }), p('poly', 'stairs', { points: pts, open: true, tone: 'blue', thick: true }), p('line', 'gap', { x: 'v', y: code, x2: 'v', y2: `v/${neat(step)}`, tone: 'hot', thick: true }), p('dot', 'here', { x: 'v', y: code, tone: 'hot', hollow: true, move: ['v'] }),
        p('read', 'code', { is: code, text: z('编码', 'code'), ask: true }), p('read', 'bin', { is: 0, text: z('二进制', 'in binary'), options: [bin(code, n), ' '] }), p('read', 'step', { is: neat(step), text: z('一格', 'one step'), unit: 'V' }), p('read', 'off', { is: neat(v - code * step), text: z('误差', 'error'), unit: 'V' }),
      ]
    },
  }),
  material<{ code: string; top: number }>({
    name: 'weights-add', title: ['数模转换：每一位加上自己的那一份', 'Digital to analogue: every bit adds its share'], course: 'digital logic',
    cue: /(?:数模|D\/?A)\s*转换|\bDAC\b|倒?\s*T\s*(?:型|形)\s*(?:电阻)?网络|权电阻|R\s*[-–]\s*2R|digital[- ]to[- ]analog(?:ue)?|R-?2R ladder/i,
    shows: 'the bits with their weights and the bars they add one after another: half, a quarter, an eighth of the reference, up to the output voltage',
    inputs: { code: { value: '1011', is: 'the bits, highest first, 2 to 8' }, top: num(8, 0.001, 1000, ['参考电压', 'reference'], { step: 0.5, unit: 'V' }) }, end: ({ code }) => Math.max(1, code.length),
    check: ({ code }) => (bitsOk(code, 2, 8) ? undefined : 'write 2 to 8 bits'),
    parts: ({ code, top }, z) => {
      const n = code.length, share = [...code].map((bit, i) => (bit === '1' ? top / 2 ** (i + 1) : 0)), sum = (k: number): number => share.slice(0, k).reduce((a, b) => a + b, 0), H = 3.6, y = (v: number): number => neat(v / top * H), w = 1.15
      return [
        p('space', 'sheet', { x: [-1.2, n * w + 1.5], y: [-1.35, H + 0.35] }), p('line', 'floor', { x: -0.6, y: 0, x2: n * w + 0.9, y2: 0, tone: 'ink' }), p('line', 'roof', { x: -0.6, y: H, x2: n * w + 0.9, y2: H, tone: 'muted', dash: true }), p('text', 'nRoof', { x: -0.65, y: H, side: 'left', text: '{top} V', tone: 'muted' }),
        ...[...code].flatMap((bit, i) => [p('text', `b${i}`, { x: i * w, y: -0.35, text: bit, big: true, tone: bit === '1' ? 'hot' : 'muted' }), p('text', `s${i}`, { x: i * w, y: -0.95, text: `1/${2 ** (i + 1)}`, tone: 'muted' }), ...(share[i] ? [p('box', `c${i}`, { x: i * w, y: y(sum(i) + share[i] / 2), w: 0.8, h: y(share[i]), square: true, fill: true, tone: 'blue', show: i + 1 })] : []), ...(sum(i + 1) ? [p('line', `l${i}`, { x: i * w + 0.4, y: y(sum(i + 1)), x2: (i + 1) * w + (i === n - 1 ? 0 : -0.4), y2: y(sum(i + 1)), tone: 'muted', dash: true, show: i + 1 })] : []), ...(share[i] || !sum(i) ? [] : [p('line', `k${i}`, { x: i * w - 0.4, y: y(sum(i)), x2: i * w + 0.4, y2: y(sum(i)), tone: 'muted', dash: true, show: i + 1 })])]),
        p('box', 'out', { x: n * w + 0.35, y: y(sum(n) / 2), w: 0.7, h: Math.max(0.02, y(sum(n))), square: true, fill: true, tone: 'hot', show: n }), p('text', 'nOut', { x: n * w + 0.35, y: -0.35, text: 'uₒ', tone: 'hot', show: n }), p('read', 'out', { is: neat(sum(n)), text: z('输出', 'output'), unit: 'V', show: n, ask: true }), p('read', 'num', { is: parseInt(code, 2), text: z('这串二进制是', 'the bits are'), show: n }),
      ]
    },
  }),
  material<{ R1: number; R2: number; C: number; supply: number }>({
    name: 'timer-555', title: ['555 多谐振荡：电容在两条线之间来回', '555 timer as an oscillator'], course: 'digital logic',
    cue: /555\s*(?:定时器|电路|芯片)?|多谐振荡|占空比.{0,10}(?:555|振荡|电容)|555 timer|astable|multivibrator/i,
    shows: 'the capacitor voltage running between a third and two thirds of the supply, charging through both resistors and discharging through one, with the output above it',
    inputs: { R1: num(10, 0.01, 1e5, ['R₁', 'R₁'], { step: 1, unit: 'kΩ' }), R2: num(20, 0.01, 1e5, ['R₂', 'R₂'], { step: 1, unit: 'kΩ' }), C: num(0.1, 1e-6, 1e5, ['电容', 'capacitor'], { step: 0.01, unit: 'µF' }), supply: num(6, 1, 18, ['电源', 'supply'], { step: 1, unit: 'V', opt: true }) },
    parts: ({ R1, R2, C, supply }, z) => {
      const up = Math.LN2 * (R1 + R2) * C, down = Math.LN2 * R2 * C, T = up + down, lo = supply / 3, hi = supply * 2 / 3, base = supply * 1.25, H = supply * 0.55, pts: string[] = [], out: string[] = []
      for (const k of range(2)) { for (const i of range(13)) pts.push(`${neat(k * T + up * i / 12)},${neat(supply - (supply - lo) * 2 ** (-i / 12))}`); for (const i of range(13)) pts.push(`${neat(k * T + up + down * i / 12)},${neat(hi * 2 ** (-i / 12))}`); out.push(`${neat(k * T)},${base + H}`, `${neat(k * T + up)},${base + H}`, `${neat(k * T + up)},${base}`, `${neat((k + 1) * T)},${base}`) }
      return [
        p('axes', 'plane', { x: [0, neat(T * 2.02)], y: [0, neat(base + H * 1.35)], xLabel: 'ms', yLabel: 'V' }), p('line', 'hi', { x: 0, y: neat(hi), x2: neat(T * 2), y2: neat(hi), tone: 'hot', dash: true }), p('line', 'lo', { x: 0, y: neat(lo), x2: neat(T * 2), y2: neat(lo), tone: 'green', dash: true }), p('poly', 'cap', { points: pts, open: true, tone: 'blue', thick: true }), p('poly', 'out', { points: out, open: true, tone: 'violet', thick: true }),
        p('text', 'nHi', { x: neat(T * 1.9), y: neat(hi), side: 'above', text: '2/3', tone: 'hot' }), p('text', 'nLo', { x: neat(T * 1.9), y: neat(lo), side: 'below', text: '1/3', tone: 'green' }), p('text', 'nOut', { x: neat(up / 2), y: neat(base + H), side: 'below', text: z('输出', 'output'), tone: 'violet' }),
        p('read', 'f', { is: neat(1000 / T), text: z('频率', 'frequency'), unit: 'Hz', ask: true }), p('read', 'T', { is: neat(T), text: z('周期', 'period'), unit: 'ms' }), p('read', 'duty', { is: neat(up / T * 100), text: z('占空比', 'duty cycle'), unit: '%' }),
      ]
    },
  }),
  material<{ a: string; b: string; carry: number }>({
    name: 'carry-chain', title: ['全加器一位位往前进位', 'Full adders passing the carry along'], course: 'digital logic',
    cue: /(?:全|半)加器|串行进位|(?:行波|超前)进位|(?:二进制|加法器).{0,8}进位|(?:full|half)[- ]adder|ripple[- ]carry|carry (?:chain|propagat|lookahead)|binary addition/i,
    shows: 'one full adder per bit, lowest on the right: each adds its two bits and the carry from its right neighbour and hands the new carry on to the left',
    inputs: { a: { value: '1011', is: 'first number in binary, 2 to 8 bits' }, b: { value: '0110', is: 'second number, the same length' }, carry: num(0, 0, 1, ['最低位的进位', 'carry in'], { step: 1, opt: true }) }, end: ({ a }) => Math.max(1, a.length),
    check: ({ a, b }) => (!bitsOk(a, 2, 8) || !bitsOk(b, 2, 8) || a.length !== b.length ? 'write two binary numbers of the same length, 2 to 8 bits' : undefined),
    parts: ({ a, b, carry }, z) => {
      const n = a.length, c = [Math.round(carry)], s: number[] = []; for (const i of range(n)) { const t = Number(a[n - 1 - i]) + Number(b[n - 1 - i]) + c[i]!; s.push(t % 2); c.push(t > 1 ? 1 : 0) }
      const x = (i: number): number => (n - 1 - i) * 1.75
      return [
        p('space', 'sheet', { x: [-1.85, x(0) + 1.85], y: [-1.8, 2] }), ...range(n).flatMap((i) => [p('box', `f${i}`, { x: x(i), y: 0, w: 1, h: 0.95, square: true, tone: 'ink', text: '+', hide: i + 1 }), p('box', `g${i}`, { x: x(i), y: 0, w: 1, h: 0.95, square: true, tone: 'blue', fill: true, text: '+', show: i + 1 }), ...[a, b].flatMap((word, k) => { const dx = k ? 0.25 : -0.25; return [p('text', `i${i}_${k}`, { x: x(i) + dx, y: 1.45, text: word[n - 1 - i]!, tone: k ? 'green' : 'blue' }), p('arrow', `w${i}_${k}`, { x: x(i) + dx, y: 1.2, x2: x(i) + dx, y2: 0.53, tone: 'muted' })] }), p('arrow', `o${i}`, { x: x(i), y: -0.5, x2: x(i), y2: -1.05, tone: 'muted' }), p('text', `s${i}`, { x: x(i), y: -1.4, text: String(s[i]!), big: true, tone: 'hot', show: i + 1 }), p('arrow', `c${i}`, { x: x(i) - 0.53, y: 0, x2: x(i) - 1.18, y2: 0, tone: 'violet', show: i + 1 }), p('text', `v${i}`, { x: x(i) - 0.87, y: 0.1, side: 'above', text: String(c[i + 1]!), tone: 'violet', show: i + 1 })]),
        p('arrow', 'c', { x: x(0) + 1.18, y: 0, x2: x(0) + 0.55, y2: 0, tone: 'violet' }), p('text', 'v', { x: x(0) + 1.2, y: 0, side: 'right', text: '{carry}', tone: 'violet' }), p('text', 'nC', { x: x(0) + 1.2, y: 0.55, side: 'right', text: z('进位', 'carry'), tone: 'violet' }),
        p('read', 'sum', { is: parseInt(a, 2) + parseInt(b, 2) + c[0]!, text: z('合起来（十进制）', 'the sum in decimal'), show: n, ask: true }), p('read', 'out', { is: c[n]!, text: z('最高位进位', 'carry out'), show: n }),
      ]
    },
  }),
]
