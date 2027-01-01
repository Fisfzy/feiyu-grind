/** 原子和结构：电子层、轨道怎么填、周期性、晶胞里数粒子、杂化、d 轨道分裂。 */
import { neat, num, p, range } from './kit-parts'
import { type Material,material } from './kit-types'
import type { Part } from './types'

export const ELEMENTS = 'H He Li Be B C N O F Ne Na Mg Al Si P S Cl Ar K Ca Sc Ti V Cr Mn Fe Co Ni Cu Zn Ga Ge As Se Br Kr'.split(' ')
const ORDER = [['1s', 2], ['2s', 2], ['2p', 6], ['3s', 2], ['3p', 6], ['4s', 2], ['3d', 10], ['4p', 6]] as const
/** 前 36 号每个亚层几个电子。铬、铜把 4s 的一个挪给 3d。 */
export function fill(Z: number): [string, number][] {
  let left = Z
  const out: [string, number][] = []
  for (const [name, most] of ORDER) { if (left <= 0) break; out.push([name, Math.min(left, most)]); left -= most }
  if (Z === 24 || Z === 29) { out.find(([name]) => name === '4s')![1] -= 1; out.find(([name]) => name === '3d')![1] += 1 }
  return out
}
/** 各层电子数；离子先从最外层失去，再往最外层添。 */
export function shells(Z: number, charge: number): number[] {
  const out: number[] = []
  for (const [name, n] of fill(Z)) out[Number(name[0]) - 1] = (out[Number(name[0]) - 1] ?? 0) + n
  for (let left = charge; left > 0 && out.length; left -= 1) { out[out.length - 1]! -= 1; if (!out.at(-1)) out.pop() }
  if (charge < 0) out[out.length - 1]! -= charge
  return out
}
const ion = (Z: number, charge: number): string => ELEMENTS[Z - 1]! + (charge ? (Math.abs(charge) > 1 ? '⁰¹²³'[Math.abs(charge)]! : '') + (charge > 0 ? '⁺' : '⁻') : '')
/** n 个电子按「先各占一间、再配对」放进几间。 */
const hund = (n: number, rooms: number): number[] => range(rooms).map((i) => (n > i ? 1 : 0) + (n > rooms + i ? 1 : 0))
const spin = (n: number): string => ['', '↑', '↑↓'][n]!
const rooms = (id: string, x: number, y: number, held: readonly number[], more: Record<string, number | string | boolean> = {}): Part[] => held.map((n, i) => p('box', `${id}${i}`, { x: x + i * 0.72, y, w: 0.72, h: 0.72, square: true, text: spin(n), ...more }))

const IE = [1312, 2372, 520, 900, 801, 1086, 1402, 1314, 1681, 2081, 496, 738, 578, 787, 1012, 1000, 1251, 1521, 419, 590]
const RADIUS = [31, 28, 128, 96, 84, 76, 71, 66, 57, 58, 166, 141, 121, 111, 107, 105, 102, 106, 203, 176]
const PULL = [2.2, NaN, 0.98, 1.57, 2.04, 2.55, 3.04, 3.44, 3.98, NaN, 0.93, 1.31, 1.61, 1.9, 2.19, 2.58, 3.16, NaN, 0.82, 1]

type At = readonly [number, number, number]
type Grain = readonly [string, number, number, number]
const CORNER: readonly At[] = [0, 1].flatMap((x) => [0, 1].flatMap((y) => [0, 1].map((w): At => [x, y, w])))
const FACE: readonly At[] = [[0.5, 0.5, 0], [0.5, 0.5, 1], [0.5, 0, 0.5], [0.5, 1, 0.5], [0, 0.5, 0.5], [1, 0.5, 0.5]]
const EDGE: readonly At[] = CORNER.flatMap(([x, y, w]): At[] => [[0.5, y, w], [x, 0.5, w], [x, y, 0.5]]).filter((v, i, all) => all.findIndex((one) => one.join() === v.join()) === i)
const MIDDLE: readonly At[] = [[0.5, 0.5, 0.5]]
const QUARTER: readonly At[] = [[0.25, 0.25, 0.25], [0.75, 0.75, 0.25], [0.75, 0.25, 0.75], [0.25, 0.75, 0.75]]
const named = (name: string, ...lists: readonly (readonly At[])[]): Grain[] => lists.flat().map(([x, y, w]): Grain => [name, x, y, w])
const CELLS: Readonly<Record<string, readonly Grain[]>> = {
  simple: named('A', CORNER), bcc: named('A', CORNER, MIDDLE), fcc: named('A', CORNER, FACE),
  NaCl: [...named('Cl⁻', CORNER, FACE), ...named('Na⁺', EDGE, MIDDLE)], CsCl: [...named('Cl⁻', CORNER), ...named('Cs⁺', MIDDLE)], ZnS: [...named('S²⁻', CORNER, FACE), ...named('Zn²⁺', QUARTER)],
}
/** 晶胞里的一个粒子，几个晶胞合用：角上 8 个，棱上 4 个，面上 2 个。 */
const sharedBy = ([, ...v]: Grain): number => 2 ** v.filter((one) => one === 0 || one === 1).length
const CUBE = [[0, 0, 0, 1, 0, 0], [0, 0, 0, 0, 1, 0], [0, 0, 0, 0, 0, 1], [1, 1, 1, 0, 1, 1], [1, 1, 1, 1, 0, 1], [1, 1, 1, 1, 1, 0], [1, 0, 0, 1, 1, 0], [1, 0, 0, 1, 0, 1], [0, 1, 0, 1, 1, 0], [0, 1, 0, 0, 1, 1], [0, 0, 1, 1, 0, 1], [0, 0, 1, 0, 1, 1]] as const

export const ATOMS: readonly Material[] = [
  material<{ Z: number; charge: number }>({
    name: 'electron-shells', title: ['原子核外的电子层', 'Electron shells of an atom'], course: 'chemistry',
    cue: /原子结构(?:示意图)?|电子层|核外电子(?:排布)?|最外层(?:电子)?|电子排布|electron shells?|bohr model|outer(?:most)? (?:shell|electrons?)|valence electrons?|electron(?:ic)? (?:configuration|arrangement)/i,
    shows: 'the nucleus with its charge and the electrons on each shell, for any element up to 36 and its ions: an ion loses or gains on the outermost shell',
    inputs: { Z: num(11, 1, 36, ['原子序数 Z', 'atomic number Z'], { step: 1 }), charge: num(0, -3, 3, ['带几个电荷', 'charge'], { step: 1, opt: true }) }, end: 1,
    check: ({ Z, charge }) => (charge > 0 && charge >= Z ? 'this ion would have no electrons left' : charge < 0 && shells(Z, 0).at(-1)! - charge > (shells(Z, 0).length === 1 ? 2 : 8) ? `${ELEMENTS[Z - 1]!} cannot take in that many electrons` : undefined),
    parts: ({ Z, charge }, z) => {
      const held = shells(Z, charge), R = (k: number): number => 0.95 + k * 0.62, far = R(held.length - 1), tone = (k: number): string => (k === held.length - 1 ? 'hot' : 'blue')
      return [
        p('space', 'sheet', { x: [-far - 0.4, far + 1.6], y: [-far - 0.75, far + 0.35] }), p('circle', 'nucleus', { x: 0, y: 0, r: 0.48, tone: 'ink', fill: true }), p('text', 'core', { x: 0, y: 0, text: `+${Z}`, tone: 'ink' }), p('text', 'name', { x: 0, y: -far - 0.5, text: ion(Z, charge), tone: 'ink', big: true }),
        ...held.flatMap((n, k) => [
          p('circle', `ring${k}`, { x: 0, y: 0, r: R(k), tone: tone(k) }),
          ...range(n).map((i) => { const a = (i / n) * 2 * Math.PI + Math.PI / 2 + (k % 2) * 0.2; return p('dot', `e${k}_${i}`, { x: neat(R(k) * Math.cos(a)), y: neat(R(k) * Math.sin(a)), tone: tone(k) }) }),
          p('text', `n${k}`, { x: neat(far * 0.72 + 0.45), y: neat(far * 0.95 - k * 0.55), side: 'right', text: z(`第 ${k + 1} 层 {${n}}`, `shell ${k + 1}: {${n}}`), tone: tone(k), show: 1 })]),
        p('read', 'outer', { is: held.at(-1)!, text: z('最外层几个', 'on the outermost shell'), show: 1, ask: true }), p('read', 'all', { is: held.reduce((a, b) => a + b, 0), text: z('电子一共', 'electrons in all'), show: 1 }),
      ]
    },
  }),
  material<{ Z: number }>({
    name: 'orbital-boxes', title: ['电子怎么填进轨道', 'Filling orbitals with electrons'], course: 'chemistry',
    cue: /轨道(?:表示式|排布|图)|洪特|泡利|构造原理|能级交错|未成对电子|电子(?:怎么|如何)?填(?:充|入|进)|aufbau|hund'?s? rule|pauli|orbital (?:diagram|filling|box)|unpaired electrons?/i,
    shows: 'boxes for 1s, 2s, 2p … from low to high energy, filled one level at a time: two in a box with opposite arrows, one each before pairing. 4s fills before 3d',
    inputs: { Z: num(8, 1, 36, ['原子序数 Z', 'atomic number Z'], { step: 1 }) }, end: ({ Z }) => fill(Z).length,
    parts: ({ Z }, z) => {
      const list = fill(Z).map(([name, n]) => ({ name, n, many: ORDER.find(([one]) => one === name)![1] / 2 })), last = list.length, y = (k: number): number => k * 0.98, place = (name: string): number => ({ s: 0, p: 1.15, d: 3.75 })[name[1] as 's' | 'p' | 'd'], odd = Z === 24 || Z === 29
      const wide = Math.max(4.4, ...list.map(({ name, many }) => place(name) + many * 0.72)) + 0.2
      return [
        p('space', 'sheet', { x: [-1.5, wide], y: [-0.85, y(last - 1) + 0.6] }), p('arrow', 'energy', { x: -1.3, y: -0.5, x2: -1.3, y2: y(last - 1) + 0.5, tone: 'muted' }), p('text', 'up', { x: -1.18, y: y(last - 1) + 0.28, side: 'right', text: z('能量', 'energy'), tone: 'muted' }),
        ...list.flatMap(({ name, n, many }, k) => [
          p('text', `n${k}`, { x: place(name) - 0.46, y: y(k), side: 'left', text: name, tone: 'ink' }), ...rooms(`empty${k}_`, place(name), y(k), Array.from({ length: many }, () => 0), { tone: 'muted', hide: k + 1 }),
          ...rooms(`b${k}_`, place(name), y(k), hund(n, many), { show: k + 1, tone: k === last - 1 ? 'hot' : 'blue' })]),
        ...(odd ? [p('text', 'odd', { x: (wide - 1.5) / 2, y: -0.68, text: z('3d 半满或全满更稳，4s 分出去一个', '3d half or completely full is steadier: 4s gives one away'), tone: 'hot', show: last })] : []),
        p('read', 'single', { is: list.reduce((sum, { n, many }) => sum + hund(n, many).filter((one) => one === 1).length, 0), text: z('没配对的电子', 'unpaired electrons'), show: last, ask: true }),
      ]
    },
  }),
  material<{ what: string; from: number; to: number; look: number }>({
    name: 'periodic-trend', title: ['元素周期律：一排排看变化', 'Trends along the periodic table'], course: 'chemistry',
    cue: /电离能|电负性|原子半径|元素周期律|周期性变化|同周期.{0,12}(?:递|增|减|变)|ioni[sz]ation energy|electronegativity|atomic radi(?:us|i)|periodic (?:trend|law)/i,
    shows: 'real values for elements 1 to 20 as dots joined by a line, with the element names: the rise across a period and the jump at each new one. Drag the point',
    inputs: { what: { value: 'ionization', pick: ['ionization', 'radius', 'electronegativity'] }, from: num(3, 1, 19, ['从几号', 'from element'], { step: 1 }), to: num(18, 2, 20, ['到几号', 'to element'], { step: 1 }), look: num(11, 1, 20, ['看哪个', 'look at'], { step: 1, opt: true }) },
    check: ({ from, to }) => (to - from < 2 ? 'show at least three elements' : undefined),
    parts: ({ what, from, to, look }, z) => {
      const data = what === 'radius' ? RADIUS : what === 'electronegativity' ? PULL : IE, all = range(to - from + 1, from).filter((Z) => Number.isFinite(data[Z - 1]!)), top = Math.max(...all.map((Z) => data[Z - 1]!)), now = all.reduce((best, Z) => (Math.abs(Z - look) < Math.abs(best - look) ? Z : best)), runs: number[][] = []
      for (const Z of all) { const last = runs.at(-1); if (last && last.at(-1) === Z - 1) last.push(Z); else runs.push([Z]) }
      const unit = what === 'radius' ? 'pm' : what === 'electronegativity' ? '' : 'kJ/mol'
      return [
        p('axes', 'plane', { x: [from - 0.7, to + 0.7], y: [0, neat(top * 1.22)], xLabel: 'Z', yLabel: what === 'radius' ? z('共价半径 / pm', 'covalent radius / pm') : what === 'electronegativity' ? z('电负性', 'electronegativity') : z('第一电离能 / (kJ/mol)', 'first ionization energy / (kJ/mol)') }),
        ...[2.5, 10.5, 18.5].filter((x) => x > from && x < to).map((x, i) => p('line', `period${i}`, { x, y: 0, x2: x, y2: neat(top * 1.15), tone: 'muted', dash: true, thin: true })),
        ...runs.filter((run) => run.length > 1).map((run, i) => p('poly', `run${i}`, { points: run.map((Z) => `${Z},${data[Z - 1]!}`), open: true, tone: 'blue' })),
        ...all.map((Z) => p('dot', `d${Z}`, { x: Z, y: data[Z - 1]!, text: ELEMENTS[Z - 1]!, side: 'above', tone: Z === now ? 'hot' : 'blue' })), p('dot', 'here', { x: now, y: data[now - 1]!, tone: 'hot', hollow: true, move: ['look'] }),
        p('read', 'value', { is: data[now - 1]!, text: ELEMENTS[now - 1]!, ...(unit ? { unit } : {}), ask: true }),
      ]
    },
  }),
  material<{ cell: string }>({
    name: 'unit-cell', title: ['晶胞里有几个粒子', 'Counting the particles of a unit cell'], course: 'chemistry',
    cue: /晶胞|晶体结构|(?:面心|体心|简单)立方|均摊法|配位数.{0,12}(?:晶|NaCl|CsCl)|unit cell|face[- ]cent(?:er|re)d|body[- ]cent(?:er|re)d|crystal structure|cubic lattice/i,
    shows: 'a cube of a crystal with its particles, then how each one is shared: a corner by 8 cells, an edge by 4, a face by 2. Added up, that is what one cell owns',
    inputs: { cell: { value: 'NaCl', pick: ['simple', 'bcc', 'fcc', 'NaCl', 'CsCl', 'ZnS'] } }, end: 1,
    parts: ({ cell }, z) => {
      const list = CELLS[cell]!, flat = (x: number, y: number, w: number): [number, number] => [neat(x * 3 + y * 1.35), neat(w * 3 + y * 0.85)], names = [...new Set(list.map(([name]) => name))], tone = (name: string): string => (names.indexOf(name) ? 'hot' : 'blue')
      const spots: Readonly<Record<number, string>> = { 8: z('角上', 'corners'), 4: z('棱上', 'edges'), 2: z('面上', 'faces'), 1: z('里面', 'inside') }, owned = (name: string): number => list.filter(([one]) => one === name).reduce((sum, one) => sum + 1 / sharedBy(one), 0)
      const lines = names.flatMap((name) => [8, 4, 2, 1].flatMap((by) => { const many = list.filter((one) => one[0] === name && sharedBy(one) === by).length; return many ? [{ name, text: `${names.length > 1 ? name + ' ' : ''}${spots[by]!} ${by > 1 ? `${many}×1/${by} = ` : ''}{${many / by}}` }] : [] }))
      return [
        p('space', 'sheet', { x: [-0.5, 9.4], y: [-0.5, 4.35] }), ...CUBE.map(([a, b, c, d, e, f], i) => { const [x, y] = flat(a, b, c), [x2, y2] = flat(d, e, f); return p('line', `k${i}`, { x, y, x2, y2, tone: 'muted', ...(i === 1 || i === 8 || i === 9 ? { dash: true } : {}) }) }),
        ...[...list].sort((a, b) => b[2] - a[2]).map(([name, x, y, w], i) => { const [px, py] = flat(x, y, w); return p('circle', `a${i}`, { x: px, y: py, r: names.indexOf(name) ? 0.17 : 0.24, tone: tone(name), fill: true }) }),
        ...(names.length > 1 ? names.map((name, i) => p('text', `who${i}`, { x: 5.4, y: 4 - i * 0.55, side: 'right', text: (i ? z('小的 ', 'small: ') : z('大的 ', 'large: ')) + name, tone: tone(name) })) : []),
        ...lines.map(({ name, text }, i) => p('text', `l${i}`, { x: 5.4, y: 2.6 - i * 0.58, side: 'right', text, tone: tone(name), show: 1 })),
        ...names.map((name, i) => p('read', `n${i}`, { is: neat(owned(name)), text: names.length > 1 ? z(`一个晶胞有 ${name}`, `${name} in one cell`) : z('一个晶胞有几个', 'particles in one cell'), show: 1, ...(i ? {} : { ask: true }) })),
      ]
    },
  }),
  material<{ atom: string; mix: string }>({
    name: 'hybrid-mix', title: ['杂化：几个轨道混成一样的', 'Hybridization: mixing orbitals'], course: 'chemistry',
    cue: /杂化|激发.{0,8}(?:2p|轨道)|hybridi[sz]|hybrid orbitals?/i,
    shows: 'the outer s and p boxes of the atom, one electron moved up if that is needed, then the s mixed with one, two or three p into equal hybrids. What is left over stays a p',
    inputs: { atom: { value: 'C', pick: ['Be', 'B', 'C', 'N', 'O'] }, mix: { value: 'sp3', pick: ['sp', 'sp2', 'sp3'] } }, end: 2,
    check: ({ atom, mix }) => ((atom === 'Be' && mix !== 'sp') || (atom === 'B' && mix === 'sp') ? `${atom} does not mix that way in its usual compounds` : undefined),
    parts: ({ atom, mix }, z) => {
      const n = { Be: 2, B: 3, C: 4, N: 5, O: 6 }[atom]!, h = { sp: 2, sp2: 3, sp3: 4 }[mix]!, up = n <= 4, mixed = range(4).map((i) => (n > i ? 1 : 0) + (n > 4 + i ? 1 : 0)), nice = mix.replace('2', '²').replace('3', '³')
      const level = (id: string, x: number, y: number, held: readonly number[], name: string, tone: string, show: number, above = false): Part[] => [...rooms(id, x, y, held, { tone, show, ...(tone === 'hot' ? { fill: true } : {}) }), p('text', `${id}n`, { x: x + (held.length - 1) * 0.36, y: y + (above ? 0.42 : -0.42), side: above ? 'above' : 'below', text: name, tone, show })]
      return [
        p('space', 'sheet', { x: [-0.9, 10.2], y: [-1.1, 3.2] }),
        ...level('s', 0, 0, [2], '2s', 'blue', 0), ...level('p', 0, 1.7, hund(n - 2, 3), '2p', 'blue', 0, true), ...(up ? [...level('us', 3.5, 0, [1], '2s', 'blue', 1), ...level('up', 3.5, 1.7, hund(n - 1, 3), '2p', 'blue', 1, true), p('arrow', 'lift', { x: 2.3, y: 0.85, x2: 3, y2: 0.85, tone: 'ink', show: 1 })] : []),
        p('arrow', 'mix', { x: up ? 5.8 : 2.5, y: 0.5, x2: 6.65, y2: 0.5, text: z('混合', 'mix'), tone: 'ink', show: 2 }), ...level('h', 7.2, 0.5, mixed.slice(0, h), nice, 'hot', 2), ...(h < 4 ? level('left', 7.2, 1.7, mixed.slice(h), z('剩下的 2p', '2p left over'), 'blue', 2, true) : []),
        p('read', 'same', { is: h, text: z('一样的轨道有几个', 'equal orbitals'), show: 2, ask: true }), p('read', 'bonds', { is: mixed.filter((one) => one === 1).length, text: z('能成几个键', 'bonds it can form'), show: 2 }), ...(n > 4 ? [p('read', 'pairs', { is: n - 4, text: z('孤对电子', 'lone pairs'), show: 2 })] : []),
      ]
    },
  }),
  material<{ d: number; field: string; shape: string }>({
    name: 'd-split', title: ['d 轨道在配位场里分裂', 'Splitting of the d orbitals'], course: 'chemistry',
    cue: /晶体场|配位场|d\s*轨道(?:的)?分裂|分裂能|(?:高|低)自旋|(?:强|弱)场(?:配体)?|crystal field|ligand field|(?:high|low)[- ]spin|d[- ]orbital splitting/i,
    shows: 'five equal d boxes, split by the ligands into a lower and an upper group, then filled: a strong field pairs the electrons below first, a weak one spreads them out',
    inputs: { d: num(6, 1, 10, ['几个 d 电子', 'd electrons'], { step: 1 }), field: { value: 'strong', pick: ['strong', 'weak'] }, shape: { value: 'octahedral', pick: ['octahedral', 'tetrahedral'], opt: true } }, end: 2,
    parts: ({ d, field, shape }, z) => {
      const eight = shape === 'octahedral', low = eight ? 3 : 2, high = 5 - low, strong = field === 'strong' && eight, first = strong ? Math.min(d, low * 2) : Math.min(d, low) + Math.max(0, Math.min(d - 5, low)), held = [hund(first, low), hund(d - first, high)] as const, sum = eight ? -0.4 * first + 0.6 * (d - first) : -0.6 * first + 0.4 * (d - first)
      const under = -0.9, over = 1.5, none = (n: number): number[] => Array.from({ length: n }, () => 0)
      return [
        p('space', 'sheet', { x: [-0.7, 9.6], y: [-1.9, 2.6] }), ...rooms('free', 0, 0, hund(d, 5), { tone: 'blue' }), p('text', 'nFree', { x: 1.44, y: -0.42, side: 'below', text: z('单独的离子', 'free ion'), tone: 'blue' }),
        p('line', 'down', { x: 3.4, y: 0, x2: 4.8, y2: under, tone: 'muted', dash: true, show: 1 }), p('line', 'up', { x: 3.4, y: 0, x2: 4.8, y2: over, tone: 'muted', dash: true, show: 1 }),
        ...rooms('lowE', 5.3, under, none(low), { tone: 'green', show: 1, hide: 2 }), ...rooms('highE', 5.3, over, none(high), { tone: 'hot', show: 1, hide: 2 }), ...rooms('low', 5.3, under, held[0], { tone: 'green', show: 2 }), ...rooms('high', 5.3, over, held[1], { tone: 'hot', show: 2 }),
        p('text', 'nLow', { x: 5.3 + (low - 1) * 0.36, y: under - 0.42, side: 'below', text: eight ? 't_2g' : 'e', tone: 'green', show: 1 }), p('text', 'nHigh', { x: 5.3 + (high - 1) * 0.36, y: over + 0.42, side: 'above', text: eight ? 'e_g' : 't_2', tone: 'hot', show: 1 }),
        p('dim', 'gap', { x: 8.2, y: under, x2: 8.2, y2: over, text: 'Δ', tone: 'ink', show: 1 }),
        p('read', 'single', { is: [...held[0], ...held[1]].filter((one) => one === 1).length, text: z('没配对的电子', 'unpaired electrons'), show: 2, ask: true }), p('read', 'gain', { is: neat(Math.abs(sum) < 1e-9 ? 0 : sum), text: z('稳定化能（几个 Δ）', 'stabilization in Δ'), show: 2 }),
        ...(field === 'strong' && !eight ? [p('text', 'note', { x: 1.5, y: -1.65, text: z('四面体的 Δ 小，都按弱场填', 'small Δ here: fill as weak'), tone: 'ink', show: 2 })] : []),
      ]
    },
  }),
]
