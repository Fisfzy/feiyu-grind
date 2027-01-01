/** 遗传：棋盘格、系谱图、DNA 复制、从基因到蛋白质、交叉互换、群体里的基因、乳糖操纵子、电泳。 */
import { neat, num, p, range, wordWide } from './kit-parts'
import { type Material,material } from './kit-types'
import type { Part } from './types'

/** `AaXBY` 拆成一对一对：伴性的写在 X 后面，Y 上没有。 */
export const pairsOf = (type: string): string[][] => { const bits = type.replace(/[\s^{}]/g, '').match(/X[A-Za-z]|Y|[A-Za-z]/g) ?? [], out: string[][] = []; for (let i = 0; i < bits.length; i += 2) out.push(bits.slice(i, i + 2)); return out }
const show = (one: string): string => (one.length > 1 ? `X^${one[1]!}` : one)
const big = (one: string): boolean => one !== 'Y' && /[A-Z]$/.test(one)
/** 大写写在前面，X 写在 Y 前面。 */
const tidy = (pair: readonly string[]): string[] => [...pair].sort((a, b) => Number(a === 'Y') - Number(b === 'Y') || Number(big(b)) - Number(big(a)))
const gametes = (type: string): string[][] => pairsOf(type).reduce<string[][]>((out, pair) => out.flatMap((held) => pair.map((one) => [...held, one])), [[]])
const sameGenes = (a: string, b: string): boolean => { const names = (type: string): string => pairsOf(type).map((pair) => pair.filter((one) => one !== 'Y').map((one) => one.toLowerCase())[0]).join(); return names(a) === names(b) }

/** 系谱：一种遗传方式说不说得通，把每个人可能的基因型一个个试过去。a 是致病基因。 */
interface Person { readonly id: string; readonly man: boolean; readonly ill: boolean | undefined; readonly born: boolean }
interface Family { readonly people: readonly Person[]; readonly couples: readonly { readonly man: string; readonly woman: string; readonly kids: readonly string[] }[] }
export const MODES = ['autosomal recessive', 'autosomal dominant', 'X-linked recessive', 'X-linked dominant'] as const
const MODE_ZH = ['常染色体隐性', '常染色体显性', '伴 X 隐性', '伴 X 显性']
export function readFamily(people: readonly string[], couples: readonly string[]): Family | string {
  const all: Person[] = []
  for (const one of people) { const m = /^\s*(\S+)\s+([MFmf男女?？])\S*\s*(.*)$/.exec(one); if (!m) return `cannot read person "${one}". Write "1 M", "2 F ill" or "child ?"`; const born = !/[?？]/.test(m[2]!), ill = /ill|sick|affected|患|病/i.test(m[3]!) ? true : !born || /[?？]/.test(m[3]!) ? undefined : false; if (!born && ill) return `say M or F for "${m[1]!}", who is ill`; all.push({ id: m[1]!, man: /[Mm男]/.test(m[2]!), ill, born }) }
  const ids = new Set(all.map(({ id }) => id)), out: Family['couples'][number][] = []
  for (const one of couples) {
    const m = /^\s*(\S+?)\s*[+x×]\s*(\S+?)\s*:\s*(.+)$/.exec(one), kids = m?.[3]!.split(/[,，\s]+/).filter(Boolean) ?? []
    if (!m || !kids.length || [m[1]!, m[2]!, ...kids].some((id) => !ids.has(id))) return `cannot read couple "${one}". Write "1+2: 3,4" with numbers from people`
    const pair = [m[1]!, m[2]!].map((id) => all.find((person) => person.id === id)!), man = pair.find((person) => person.man), woman = pair.find((person) => !person.man)
    if (!man || !woman || !man.born || !woman.born) return `couple "${one}" needs one M and one F`
    out.push({ man: man.id, woman: woman.id, kids })
  }
  const born = out.flatMap(({ kids }) => kids)
  if (new Set(born).size !== born.length) return 'somebody is a child of two couples'
  const roots = out.filter(({ man, woman }) => !born.includes(man) && !born.includes(woman))
  if (roots.length !== 1 || out.some(({ man, woman }) => born.includes(man) && born.includes(woman))) return 'the family has to grow from one first couple, and everybody else marries in'
  return all.some(({ id }) => !born.includes(id) && !out.some((pair) => pair.man === id || pair.woman === id)) ? 'somebody is in people but in no couple' : { people: all, couples: out }
}
const family0 = (people: readonly string[]): string[] => people.map((one) => one.trim().split(/\s+/)[0]!)
export function fits({ people, couples }: Family, mode: (typeof MODES)[number]): boolean {
  const sex = mode.startsWith('X'), strong = mode.endsWith('dominant')
  // 每个人带几个致病基因；男性的 X 上最多一个
  const can = new Map(people.map((one) => [one.id, range(sex && one.man ? 2 : 3).filter((n) => one.ill === undefined || (strong ? n > 0 : n === (sex && one.man ? 1 : 2)) === one.ill)]))
  const gives = (n: number, man: boolean, toSon: boolean): number[] => (sex && man ? (toSon ? [0] : [n]) : n === 0 ? [0] : n === 2 ? [1] : [0, 1])
  const list = people.filter((one) => one.born).map(({ id }) => id), held = new Map<string, number>()
  const good = (): boolean => couples.every(({ man, woman, kids }) => !held.has(man) || !held.has(woman) || kids.every((kid) => { const n = held.get(kid), son = people.find(({ id }) => id === kid)!.man; return n === undefined || gives(held.get(man)!, true, son).some((a) => gives(held.get(woman)!, false, son).some((b) => a + b === n)) }))
  const tryFrom = (i: number): boolean => { if (i === list.length) return true; for (const n of can.get(list[i]!)!) { held.set(list[i]!, n); if (good() && tryFrom(i + 1)) return true } held.delete(list[i]!); return false }
  return tryFrom(0)
}

const ACIDS = 'FFLLSSSSYY**CC*WLLLLPPPPHHQQRRRRIIIMTTTTNNKKSSRRVVVVAAAADDEEGGGG', BASES = 'UCAG'
const LONG: Readonly<Record<string, readonly [string, string]>> = { F: ['苯丙', 'Phe'], L: ['亮', 'Leu'], S: ['丝', 'Ser'], Y: ['酪', 'Tyr'], C: ['半胱', 'Cys'], W: ['色', 'Trp'], P: ['脯', 'Pro'], H: ['组', 'His'], Q: ['谷胺', 'Gln'], R: ['精', 'Arg'], I: ['异亮', 'Ile'], M: ['甲硫', 'Met'], T: ['苏', 'Thr'], N: ['天胺', 'Asn'], K: ['赖', 'Lys'], V: ['缬', 'Val'], A: ['丙', 'Ala'], D: ['天冬', 'Asp'], E: ['谷', 'Glu'], G: ['甘', 'Gly'], '*': ['停', 'Stop'] }
/** 编码链翻成氨基酸，遇到终止就停。 */
export function protein(dna: string): string[] {
  const rna = dna.toUpperCase().replace(/T/g, 'U'), out: string[] = []
  for (let i = 0; i + 3 <= rna.length; i += 3) { const [a, b, c] = [0, 1, 2].map((k) => BASES.indexOf(rna[i + k]!)) as [number, number, number], one = ACIDS[a * 16 + b * 4 + c]!; out.push(one); if (one === '*') break }
  return out
}

export const GENES: readonly Material[] = [
  material<{ mother: string; father: string; traits: string[] }>({
    name: 'cross-grid', title: ['遗传棋盘格', 'Punnett square'], course: 'cells and genetics',
    cue: /棋盘(?:格|法)|杂交|自交|测交|基因型|分离定律|自由组合|孟德尔|伴性遗传|色盲|血友病|punnett|genotypes?|monohybrid|dihybrid|mendel|sex[- ]linked/i,
    shows: 'the gametes of both parents along the sides and every possible child in the grid, coloured by what it looks like, then how many of each. Two genes and genes on the X work too',
    inputs: { mother: { value: 'AaBb', is: 'her genes, such as Aa, AaBb, XBXb or AaXBXb' }, father: { value: 'AaBb', is: 'his genes, such as Aa, aabb, XBY' }, traits: { value: ['显', '隐'], en: ['dominant', 'recessive'], most: 4, opt: true, is: 'two looks per gene, dominant first' } }, end: 1,
    check: ({ mother, father, traits }) => { const [m, f] = [pairsOf(mother), pairsOf(father)]; return !m.length || m.length > 2 || m.length !== f.length || [...m, ...f].some((pair) => pair.length !== 2) || !sameGenes(mother, father) ? 'write both parents with the same one or two genes, such as AaBb, or XBXb and XBY' : m.flat().includes('Y') ? 'a mother has no Y' : traits.length !== 2 && traits.length !== m.length * 2 ? 'give two looks for each gene' : undefined },
    parts: ({ mother, father, traits }, z) => {
      const ways = (type: string): string[][] => { const all = gametes(type), seen = new Set<string>(); return all.filter((one) => !seen.has(one.join()) && seen.add(one.join())) }, top = ways(father), side = ways(mother), genes = pairsOf(mother).length, n = top.length, m = side.length, plain = traits.length === 2 && genes === 2
      const look = (child: readonly (readonly string[])[]): string => child.map((pair, g) => { const strong = pair.some(big), letter = pair.find((one) => one !== 'Y')!.at(-1)!; return plain ? (strong ? `${letter.toUpperCase()}–` : letter.toLowerCase() + letter.toLowerCase()) : traits[g * 2 + (strong ? 0 : 1)]! }).join(plain ? '' : z('、', ', ')) + (child.some((pair) => pair.some((one) => one.length > 1)) ? (child.some((pair) => pair.includes('Y')) ? ' ♂' : ' ♀') : '')
      const kids = side.flatMap((a, r) => top.map((b, c) => { const child = a.map((one, g) => tidy([one, b[g]!])); return { r, c, text: child.map((pair) => pair.map(show).join('')).join(''), look: look(child) } })), looks = [...new Set(kids.map((kid) => kid.look))], tone = ['blue', 'hot', 'green', 'violet', 'ink', 'muted'], w = genes === 2 ? 1.45 : 1.3
      // 有相同配子时只画一份，份数照原来的算
      const weigh = (type: string, one: readonly string[]): number => gametes(type).filter((g) => g.join() === one.join()).length / gametes(type).length
      return [
        p('space', 'sheet', { x: [-1.75 * w / 1.3, n * w - w / 2 + 0.1], y: [-m * 0.8 + 0.3 - Math.ceil(looks.length / 2) * 0.55, 1.5] }), p('text', 'dad', { x: (n - 1) * w / 2, y: 1.25, text: z('父方 ', 'father ') + pairsOf(father).map((pair) => pair.map(show).join('')).join(''), tone: 'ink' }), p('text', 'mum', { x: -w * 1.2, y: 0.72, text: z('母方 ', 'mother ') + pairsOf(mother).map((pair) => pair.map(show).join('')).join(''), tone: 'ink' }),
        ...top.map((one, c) => p('text', `t${c}`, { x: c * w, y: 0.65, text: one.map(show).join(''), tone: 'ink' })), ...side.map((one, r) => p('text', `s${r}`, { x: -w * 0.85, y: -r * 0.8, text: one.map(show).join(''), tone: 'ink' })),
        ...kids.flatMap(({ r, c, text, look: what }) => [p('box', `k${r}_${c}`, { x: c * w, y: -r * 0.8, w, h: 0.8, square: true, text, hide: 1 }), p('box', `l${r}_${c}`, { x: c * w, y: -r * 0.8, w, h: 0.8, square: true, text, fill: true, tone: tone[looks.indexOf(what) % 6]!, show: 1 })]),
        ...looks.map((what, i) => p('text', `look${i}`, { x: (n - 1) * w / 2 + (looks.length === 1 ? 0 : (i % 2 ? 1 : -1) * Math.max(1.3, n * w / 4)) - w * 0.3, y: -m * 0.8 - 0.05 - Math.floor(i / 2) * 0.55, text: `${what}: {${neat(kids.filter((kid) => kid.look === what).reduce((sum, { r, c }) => sum + weigh(mother, side[r]!) * weigh(father, top[c]!), 0) * (genes === 2 ? 16 : 4))}}/${genes === 2 ? 16 : 4}`, tone: tone[i % 6]!, show: 1 })),
        p('read', 'looks', { is: looks.length, text: z('看得出几种', 'kinds you can tell apart'), show: 1, ask: true }),
      ]
    },
  }),
  material<{ people: string[]; couples: string[] }>({
    name: 'family-tree', title: ['系谱图：哪种遗传方式说得通', 'A pedigree and the patterns that fit it'], course: 'cells and genetics',
    cue: /系谱|家系(?:图)?|遗传(?:病|方式).{0,12}(?:判断|推断|图)|隐性遗传病|显性遗传病|伴\s*X\s*(?:隐|显)|pedigree|inheritance pattern|family tree.{0,20}(?:disease|trait|affected)/i,
    shows: 'squares for men, circles for women, filled when ill, a diamond for a child not born yet. Every pattern is tried on the whole family by going through all genotypes: what is left are the ones that can explain it',
    inputs: { people: { value: ['1 M', '2 F', '3 F ill', '4 M', '5 M', '6 F', '7 M ill'], most: 16, is: 'everybody as "name M|F", plus "ill" when affected or "?" when not known. Name them the way the question does: "妈妈 F". A child not born yet: "孩子 ?"' }, couples: { value: ['1+2: 3,4,5', '5+6: 7'], most: 6, is: 'couples with their children, by the same names: "1+2: 3,4"' } }, end: 1,
    check: ({ people, couples }) => { const made = readFamily(people, couples); return typeof made === 'string' ? made : undefined },
    parts: ({ people, couples }, z) => {
      const family = readFamily(people, couples) as Family, spot = new Map<string, readonly [number, number]>(), step = Math.max(1.15, wordWide(family0(people)) + 0.2), born = new Set(family.couples.flatMap(({ kids }) => kids)), pairOf = (id: string) => family.couples.find(({ man, woman }) => man === id || woman === id)
      let free = 0
      /** 先排孩子，再把父母放在孩子中间；没成家的占一格。 */
      const lay = (id: string, level: number): number => {
        const pair = pairOf(id)
        if (!pair) { const x = free; free += 1; spot.set(id, [x * step, -level * 1.75]); return x }
        const from = free, xs = pair.kids.map((kid) => lay(kid, level + 1)), middle = Math.max((Math.min(...xs) + Math.max(...xs)) / 2, from + 0.5)
        free = Math.max(free, middle + 1.5); spot.set(pair.man, [(middle - 0.5) * step, -level * 1.75]); spot.set(pair.woman, [(middle + 0.5) * step, -level * 1.75]); return id === pair.man ? middle - 0.5 : middle + 0.5
      }
      const root = family.couples.find(({ man, woman }) => !born.has(man) && !born.has(woman))!; lay(root.man, 0)
      const xs = [...spot.values()].map(([x]) => x), low = Math.min(...[...spot.values()].map(([, y]) => y)), good = MODES.map((mode) => fits(family, mode))
      return [
        p('space', 'sheet', { x: [Math.min(...xs) - 0.7, Math.max(Math.max(...xs), 4) + 0.7], y: [low - z('', 'x').length * 0.95 - 2.35, 0.5] }),
        ...family.couples.flatMap(({ man, woman, kids }, i) => { const [x1, y] = spot.get(man)!, [x2] = spot.get(woman)!, mid = (x1 + x2) / 2, under = kids.map((kid) => spot.get(kid)!), ends = [mid, ...under.map(([x]) => x)]; return [
          p('line', `c${i}`, { x: x1 + 0.28, y, x2: x2 - 0.28, y2: y, tone: 'ink' }), p('line', `d${i}`, { x: mid, y, x2: mid, y2: y - 0.9, tone: 'ink' }), ...(Math.max(...ends) - Math.min(...ends) > 0.01 ? [p('line', `h${i}`, { x: Math.min(...ends), y: y - 0.9, x2: Math.max(...ends), y2: y - 0.9, tone: 'ink' })] : []), ...under.map(([x, Y], k) => p('line', `k${i}_${k}`, { x, y: y - 0.9, x2: x, y2: Y + 0.28, tone: 'ink' }))] }),
        ...family.people.flatMap(({ id, man, ill, born: here }, i) => { const [x, y] = spot.get(id)!; const look = { tone: ill ? 'hot' : 'ink', fill: ill === true }; return [!here ? p('poly', `p${i}`, { points: [`${x},${y + 0.34}`, `${x + 0.34},${y}`, `${x},${y - 0.34}`, `${x - 0.34},${y}`], ...look }) : man ? p('box', `p${i}`, { x, y, w: 0.56, h: 0.56, square: true, ...look }) : p('circle', `p${i}`, { x, y, r: 0.28, ...look }), ...(ill === undefined ? [p('text', `q${i}`, { x, y, text: '?', tone: 'hot' })] : []), p('text', `n${i}`, { x, y: y - 0.3, side: 'below', text: id, tone: ill ? 'hot' : 'ink' })] }),
        ...MODES.map((mode, i) => p('text', `m${i}`, { x: (Math.min(...xs) + Math.max(Math.max(...xs), 4)) / 2 + (z('', 'x') ? 0 : i % 2 ? 1.45 : -1.45), y: low - 1.35 - (z('', 'x') ? i : Math.floor(i / 2)) * 0.55, text: (good[i] ? '✓ ' : '✗ ') + z(MODE_ZH[i]!, mode), tone: good[i] ? 'green' : 'muted', show: 1 })),
        p('read', 'left', { is: good.filter(Boolean).length, text: z('说得通的有几种', 'patterns that fit'), show: 1, ask: true }),
      ]
    },
  }),
  material<{ rounds: number }>({
    name: 'copied-strands', title: ['DNA 半保留复制', 'Semiconservative DNA replication'], course: 'cells and genetics',
    cue: /半保留|DNA\s*(?:分子)?(?:的)?复制|母链|子链|梅塞尔森|密度梯度|semi[- ]?conservative|DNA replication|parent(?:al)? strand|meselson/i,
    shows: 'each round both strands of every DNA part and each gets a new partner: however many copies there are, just two of them still hold an old strand',
    inputs: { rounds: num(3, 1, 20, ['复制几次', 'rounds'], { step: 1 }) }, end: ({ rounds }) => Math.min(4, Math.round(rounds)),
    parts: ({ rounds }, z) => {
      const all = Math.round(rounds), n = Math.min(4, all), W = 2 ** n * 0.72, h = 0.85, at = (k: number, i: number): number => (i + 0.5) * W / 2 ** k - W / 2
      return [
        p('space', 'sheet', { x: [-Math.max(W, 3.5) / 2 - 1.7, Math.max(W, 3.5) / 2 + 0.2], y: [-n * 1.5 - (all > n ? 2.15 : 1.35), 0.6] }),
        ...range(n + 1).flatMap((k) => [p('text', `n${k}`, { x: -Math.max(W, 3.5) / 2 - 1.55, y: -k * 1.5, side: 'right', text: k ? z(`第 ${k} 次`, `round ${k}`) : z('开始', 'start'), tone: 'ink', show: k }), ...range(2 ** k).flatMap((i): Part[] => { const x = at(k, i), old = [i === 0, k === 0 || i === 2 ** k - 1]; return [
          ...old.map((yes, s) => p('line', `s${k}_${i}_${s}`, { x: x + (s ? 0.11 : -0.11), y: -k * 1.5 - h / 2, x2: x + (s ? 0.11 : -0.11), y2: -k * 1.5 + h / 2, tone: yes ? 'hot' : 'blue', thick: true, show: k })),
          ...(k < n ? [0, 1].map((s) => p('line', `g${k}_${i}_${s}`, { x: x + (s ? 0.11 : -0.11), y: -k * 1.5 - h / 2 - 0.06, x2: at(k + 1, i * 2 + s), y2: -(k + 1) * 1.5 + h / 2 + 0.08, tone: 'muted', thin: true, show: k + 1 })) : [])] })]),
        p('text', 'key', { x: 0, y: -n * 1.5 - 0.95, text: z('橙：原来的链　蓝：新合成的链', 'orange: old strand, blue: new strand'), tone: 'ink' }), ...(all > n ? [p('text', 'on', { x: 0, y: -n * 1.5 - 1.75, text: z(`…这样到第 ${all} 次，带橙链的还是 2 个`, `… up to round ${all}: still 2 with an old strand`), tone: 'hot', show: n })] : []), p('read', 'all', { is: 2 ** all, text: z('一共几个 DNA', 'DNA molecules'), show: n }), p('read', 'share', { is: neat(2 / 2 ** all), text: z('带着原来那条链的占', 'share still holding an old strand'), show: n, ask: true }),
      ]
    },
  }),
  material<{ dna: string; changed: string }>({
    name: 'gene-to-protein', title: ['从基因到蛋白质，改一个碱基会怎样', 'From gene to protein'], course: 'cells and genetics',
    cue: /密码子|转录.{0,10}翻译|翻译.{0,10}(?:氨基酸|蛋白|mRNA)|中心法则|基因突变|移码突变|无义突变|错义突变|同义突变|codon|transcription and translation|central dogma|(?:point|missense|nonsense|frameshift|silent) mutation/i,
    shows: 'the coding strand, its mRNA three letters at a time and the amino acids they stand for. With a changed strand, the row below shows what the change does',
    inputs: { dna: { value: 'ATGGAAGTTTAA', is: 'coding strand, 6 to 18 letters of A T G C' }, changed: { value: '', opt: true, is: 'the same strand after the mutation' } }, end: ({ changed }) => (changed ? 3 : 2),
    check: ({ dna, changed }) => ([dna, changed || dna].some((one) => !/^[ATGC]{6,18}$/i.test(one)) ? 'write 6 to 18 letters A, T, G, C' : changed.toUpperCase() === dna.toUpperCase() ? 'changed is the same as dna' : undefined),
    parts: ({ dna, changed }, z) => {
      const row = (source: string, y: number, id: string, steps: readonly [number, number, number], other?: string): Part[] => { const s = source.toUpperCase(), made = protein(s), was = other?.toUpperCase() ?? s, first = [...s].findIndex((c, i) => was[i] !== c); return [
        ...[...s].map((c, i) => p('text', `${id}d${i}`, { x: i * 0.55 + Math.floor(i / 3) * 0.22, y, text: c, tone: (was.length === s.length ? was[i] !== c : i >= (first < 0 ? s.length : first)) ? 'hot' : 'ink', show: steps[0] })), ...[...s].map((c, i) => p('text', `${id}r${i}`, { x: i * 0.55 + Math.floor(i / 3) * 0.22, y: y - 0.72, text: c === 'T' ? 'U' : c, tone: 'blue', show: steps[1] })),
        ...made.map((one, k) => p('box', `${id}a${k}`, { x: k * 1.87 + 0.55, y: y - 1.5, w: 1.6, h: 0.62, text: z(LONG[one]![0], LONG[one]![1]), tone: one === '*' ? 'hot' : 'green', fill: one !== '*', show: steps[2] })), ...['DNA', 'mRNA', z('氨基酸', 'protein')].map((text, k) => p('text', `${id}n${k}`, { x: -0.55, y: y - [0, 0.72, 1.5][k]!, side: 'left', text, tone: 'muted', show: steps[k]! }))] }
      const long = Math.max(dna.length, changed.length), a = protein(dna), b = changed ? protein(changed) : a, effect = (long !== dna.length || long !== changed.length) && (dna.length - changed.length) % 3 ? 3 : a.join() === b.join() ? 0 : b.length < a.length && b.at(-1) === '*' ? 2 : 1
      return [
        p('space', 'sheet', { x: [-2.1, Math.ceil(long / 3) * 1.87 + 0.1], y: [changed ? -4.65 : -2, 0.5] }), ...row(dna, 0, 'a', [0, 1, 2]), ...(changed ? row(changed, -2.65, 'b', [3, 3, 3], dna) : []),
        p('read', 'many', { is: a.filter((one) => one !== '*').length, text: z('几个氨基酸', 'amino acids'), show: 2, ask: true }), ...(changed ? [p('read', 'effect', { is: effect, text: z('这次突变', 'the change'), options: z('氨基酸没变（同义）|换了氨基酸（错义）|提前停了（无义）|后面全乱了（移码）', 'alters nothing (silent)|swaps an amino acid (missense)|stops too early (nonsense)|garbles the rest (frameshift)').split('|'), show: 3 })] : []),
      ]
    },
  }),
  material<{ one: string; two: string; swap: string }>({
    name: 'crossing-over', title: ['减数分裂里的交叉互换', 'Crossing over in meiosis'], course: 'cells and genetics',
    cue: /交叉互换|基因重组|连锁(?:互换|遗传)?|重组(?:型)?(?:配子|率)|同源染色体.{0,12}(?:交换|互换|联会)|crossing[- ]over|genetic recombination|linked genes|recombinant gametes?/i,
    shows: 'two homologous chromosomes, each already doubled. Two of the four strands trade their ends, so besides the two old combinations two new ones come out',
    inputs: { one: { value: 'AB', is: 'two genes on the first chromosome' }, two: { value: 'ab', is: 'the same two on its partner' }, swap: { value: 'yes', pick: ['yes', 'no'], opt: true } }, end: 2,
    check: ({ one, two }) => (one.length !== 2 || two.length !== 2 || one.toLowerCase() !== two.toLowerCase() ? 'write two letters each, such as AB and ab' : undefined),
    parts: ({ one, two, swap }, z) => {
      const trade = swap === 'yes', xs = [0, 0.62, 1.7, 2.32], own = [one, one, two, two], ends = trade ? [one, one[0]! + two[1]!, two[0]! + one[1]!, two] : own
      const strand = (id: string, x: number, genes: string, upper: string, lower: string, more: Record<string, number>): Part[] => [p('line', `${id}u`, { x, y: 1.5, x2: x, y2: -0.2, tone: upper, thick: true, ...more }), p('line', `${id}l`, { x, y: -0.2, x2: x, y2: -1.5, tone: lower, thick: true, ...more }), p('text', `${id}A`, { x: x - 0.12, y: 1, side: 'left', text: genes[0]!, tone: 'ink', ...more }), p('text', `${id}B`, { x: x - 0.12, y: -1, side: 'left', text: genes[1]!, tone: 'ink', ...more })]
      const tone = (k: number): string => (k < 2 ? 'blue' : 'hot')
      return [
        p('space', 'sheet', { x: [-0.9, 8.3], y: [-2.3, 1.9] }), ...xs.flatMap((x, k) => strand(`a${k}`, x, own[k]!, tone(k), tone(k), {})), p('text', 'before', { x: 1.16, y: -2, text: z('配对的同源染色体', 'paired chromosomes'), tone: 'ink' }),
        ...(trade ? [p('line', 'x1', { x: 0.62, y: -0.05, x2: 1.7, y2: -0.35, tone: 'violet', thick: true, show: 1 }), p('line', 'x2', { x: 1.7, y: -0.05, x2: 0.62, y2: -0.35, tone: 'violet', thick: true, show: 1 })] : []), p('arrow', 'go', { x: 2.75, y: 0, x2: 3.7, y2: 0, tone: 'ink', show: 2 }),
        ...ends.flatMap((genes, k) => strand(`b${k}`, 4.5 + k * 1.1, genes, tone(k), trade && (k === 1 || k === 2) ? tone(3 - k) : tone(k), { show: 2 })), ...ends.map((genes, k) => p('text', `g${k}`, { x: 4.4 + k * 1.1, y: -2, text: genes, tone: genes === one || genes === two ? 'ink' : 'violet', show: 2 })),
        p('read', 'new', { is: new Set(ends).size, text: z('出来几种配子', 'kinds of gametes'), show: 2, ask: true }),
      ]
    },
  }),
  material<{ q: number }>({
    name: 'gene-pool-square', title: ['哈代–温伯格：群体里的基因型', 'Hardy–Weinberg proportions'], course: 'cells and genetics',
    cue: /哈代|温伯格|基因频率|遗传平衡|基因库|hardy|weinberg|allele frequenc|gene pool/i,
    shows: 'a square cut by p and q on both sides: the corners are p² and q², the two strips together 2pq. Drag the cut: even a rare allele hides in many carriers',
    inputs: { q: num(0.3, 0, 1, ['a 的频率 q', 'frequency of a'], { step: 0.01 }) },
    parts: ({ q }, z) => {
      const S = 4, cut = S * (1 - q), box = (id: string, x0: number, x1: number, y0: number, y1: number, tone: string, text: string): Part[] => (x1 - x0 < 0.01 || y1 - y0 < 0.01 ? [] : [p('box', id, { x: (x0 + x1) / 2, y: (y0 + y1) / 2, w: x1 - x0, h: y1 - y0, square: true, fill: true, tone, text: x1 - x0 > 0.85 && y1 - y0 > 0.4 ? text : '' })])
      return [
        p('space', 'sheet', { x: [-1.2, S + 0.3], y: [-0.3, S + 0.9] }), ...box('AA', 0, cut, S - cut, S, 'blue', 'AA'), ...box('Aa', cut, S, S - cut, S, 'green', 'Aa'), ...box('aA', 0, cut, 0, S - cut, 'green', 'Aa'), ...box('aa', cut, S, 0, S - cut, 'hot', 'aa'),
        ...(q < 0.93 ? [p('text', 'p1', { x: cut / 2, y: S + 0.25, text: 'A {1-q}', tone: 'blue' }), p('text', 'p2', { x: -0.15, y: S - cut / 2, side: 'left', text: 'A', tone: 'blue' })] : []), ...(q > 0.12 ? [p('text', 'q1', { x: S - q * S / 2, y: S + 0.25, text: 'a {q}', tone: 'hot' }), p('text', 'q2', { x: -0.15, y: q * S / 2, side: 'left', text: 'a', tone: 'hot' })] : []),
        p('dot', 'cut', { x: `${S}*(1-q)`, y: S, tone: 'ink', hollow: true, move: ['q'] }), p('read', 'AA', { is: '(1-q)^2', text: 'AA' }), p('read', 'Aa', { is: '2*q*(1-q)', text: z('Aa（杂合）', 'Aa (heterozygous)'), ask: true }), p('read', 'aa', { is: 'q^2', text: 'aa' }),
      ]
    },
  }),
  material<{ lactose: string; glucose: string }>({
    name: 'lac-switch', title: ['乳糖操纵子：什么时候开工', 'The lac operon as a switch'], course: 'cells and genetics',
    cue: /操纵子|阻遏(?:蛋白|物)|乳糖.{0,10}(?:诱导|开关|基因)|启动子.{0,12}(?:操纵|阻遏)|operon|repressor|lac (?:genes|operon|switch)|operator region/i,
    shows: 'the promoter, the operator and the genes in a row. Without lactose the repressor sits on the operator; with lactose it lets go. Only with no glucose about does it run at full speed',
    inputs: { lactose: { value: 'yes', pick: ['yes', 'no'] }, glucose: { value: 'no', pick: ['yes', 'no'] } }, end: 1,
    parts: ({ lactose, glucose }, z) => {
      const lac = lactose === 'yes', glu = glucose === 'yes', level = lac ? (glu ? 1 : 2) : 0
      return [
        p('space', 'sheet', { x: [-4.6, 4.9], y: [-1.9, 2.3] }), ...[[-4.45, -4.15], [-3.05, -2.85], [-1.35, -1.25], [0.25, 0.475], [1.725, 1.825], [3.075, 3.175], [4.425, 4.75]].map(([a, b], i) => p('line', `dna${i}`, { x: a!, y: 0, x2: b!, y2: 0, tone: 'ink', thick: true })), p('box', 'cap', { x: -3.6, y: 0, w: 1.1, h: 0.7, square: true, tone: 'green', text: z('CAP 位', 'CAP site') }), p('box', 'P', { x: -2.1, y: 0, w: 1.5, h: 0.7, square: true, tone: 'blue', text: z('启动子', 'promoter') }), p('box', 'O', { x: -0.5, y: 0, w: 1.5, h: 0.7, square: true, tone: 'violet', text: z('操纵序列', 'operator') }),
        ...['lacZ', 'lacY', 'lacA'].map((text, i) => p('box', text, { x: 1.1 + i * 1.35, y: 0, w: 1.25, h: 0.7, square: true, tone: 'ink', text, fill: level > 0 })), ...(glu ? [] : [p('circle', 'capOn', { x: -3.6, y: 0.68, r: 0.3, fill: true, tone: 'green', show: 1 }), p('text', 'capName', { x: -3.6, y: 1, side: 'above', text: 'CAP', tone: 'green', show: 1 })]),
        ...(lac ? [p('circle', 'off', { x: 0.6, y: 1.35, ry: 0.28, r: 0.55, fill: true, tone: 'hot', show: 1 }), p('text', 'offName', { x: 0.6, y: 1.72, side: 'above', text: z('阻遏蛋白被乳糖带走', 'repressor taken off by lactose'), tone: 'hot', show: 1 })] : [p('circle', 'on', { x: -0.5, y: 0.62, r: 0.55, ry: 0.27, fill: true, tone: 'hot', show: 1 }), p('text', 'onName', { x: -0.5, y: 0.95, side: 'above', text: z('阻遏蛋白挡在这儿', 'repressor in the way'), tone: 'hot', show: 1 })]),
        ...(level ? [p('arrow', 'run', { x: -2.1, y: -0.75, x2: level === 2 ? 4.6 : 1.6, y2: -0.75, tone: 'green', thick: level === 2, dash: level === 1, show: 1 }), p('text', 'rna', { x: 0.2, y: -1.2, text: z('mRNA', 'mRNA'), tone: 'green', show: 1 })] : []), p('text', 'sugar', { x: 0.1, y: -1.7, text: z(`乳糖：${lac ? '有' : '没有'}\u3000葡萄糖：${glu ? '有' : '没有'}`, `lactose: ${lac ? 'yes' : 'no'}, glucose: ${glu ? 'yes' : 'no'}`), tone: 'ink' }),
        p('read', 'level', { is: level, text: z('这几个基因', 'the genes'), options: z('关着|只开一点|全力开', 'are off|run a little|run at full speed').split('|'), show: 1, ask: true }),
      ]
    },
  }),
  material<{ ladder: number[]; lanes: string[]; names: string[] }>({
    name: 'gel-lanes', title: ['凝胶电泳：片段按长短排开', 'Gel electrophoresis'], course: 'cells and genetics',
    cue: /电泳|酶切.{0,10}(?:片段|条带)|凝胶|(?<!一)条带(?!有|着|病)|DNA\s*(?:指纹|marker)|gel electrophoresis|restriction (?:digest|fragments?)|DNA (?:ladder|fingerprint|bands?)|agarose/i,
    shows: 'wells at the top, bands below: short pieces run further, and the distance goes with the logarithm of the length, so the ladder tells how long each band is',
    inputs: { ladder: { value: [2000, 1000, 750, 500, 250, 100], most: 10, is: 'known lengths in bp' }, lanes: { value: ['1000 500', '1500', '750 750'], most: 5, is: 'the fragments of each sample in bp, with spaces' }, names: { value: ['样品 1', '样品 2', '样品 3'], en: ['sample 1', 'sample 2', 'sample 3'], most: 5, opt: true, is: 'names of the samples' } }, end: 1,
    check: ({ ladder, lanes }) => (ladder.length < 2 || ladder.some((v) => v <= 0) || lanes.some((one) => !one.trim().split(/[\s,，]+/).every((v) => Number(v) > 0)) ? 'lengths have to be numbers above 0, and the ladder needs at least two' : undefined),
    parts: ({ ladder, lanes, names }, z) => {
      const cut = lanes.map((one) => [...new Set(one.trim().split(/[\s,，]+/).map(Number))]), all = [...ladder, ...cut.flat()], [low, high] = [Math.log(Math.min(...all)), Math.log(Math.max(...all))], y = (v: number): number => neat(-0.75 - (high - Math.log(v)) / (high - low || 1) * 4), x = (i: number): number => i * 1.4, w = (lanes.length + 1) * 1.4
      const band = (id: string, i: number, v: number, tone: string, more: Record<string, number> = {}): Part => p('line', id, { x: x(i) - 0.42, y: y(v), x2: x(i) + 0.42, y2: y(v), tone, thick: true, ...more }), marks = [...ladder].sort((a, b) => b - a).filter((v, i, list) => !i || y(list[i - 1]!) - y(v) > 0.3)
      return [
        p('space', 'sheet', { x: [-2.2, w - 0.5], y: [-5.2, 0.75] }), p('box', 'gel', { x: (w - 1.4) / 2, y: -2.5, w: w + 0.1, h: 5.1, square: true, tone: 'muted' }), ...range(lanes.length + 1).map((i) => p('box', `well${i}`, { x: x(i), y: -0.25, w: 0.84, h: 0.2, square: true, tone: 'ink' })),
        ...ladder.map((v, i) => band(`m${i}`, 0, v, 'muted')), ...marks.map((v, i) => p('text', `b${i}`, { x: -0.95, y: y(v), side: 'left', text: `${v} bp`, tone: 'muted' })), p('text', 'nM', { x: 0, y: 0.35, text: 'Marker', tone: 'muted' }), ...lanes.map((_, i) => p('text', `n${i}`, { x: x(i + 1), y: 0.35, text: names[i] ?? String(i + 1), tone: 'ink' })),
        ...cut.flatMap((list, i) => list.map((v, k) => band(`s${i}_${k}`, i + 1, v, 'hot', { show: 1 }))), ...cut.map((list, i) => p('read', `r${i}`, { is: list.length, text: z(`${names[i] ?? i + 1} 有几条带`, `bands in ${names[i] ?? i + 1}`), show: 1, ...(i ? {} : { ask: true }) })),
      ]
    },
  }),
]
