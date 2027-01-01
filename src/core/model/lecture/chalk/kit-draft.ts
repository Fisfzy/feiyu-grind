/** 工程制图：积木和三视图、点的投影、阶梯轴和剖面、螺纹、公差配合、尺寸链、齿轮、截交线、相贯线、形位公差。 */
import { neat, num, p, range, said } from './kit-parts'
import { type Material,material } from './kit-types'
import type { Part } from './types'

const short = (v: number, k = 4): number => neat(Number(v.toPrecision(k)))
type XY = readonly [number, number]
/** 粗牙螺距：不写螺距的螺纹就是它。 */
const COARSE = [[1, 0.25], [1.6, 0.35], [2, 0.4], [2.5, 0.45], [3, 0.5], [4, 0.7], [5, 0.8], [6, 1], [8, 1.25], [10, 1.5], [12, 1.75], [16, 2], [22, 2.5], [27, 3], [33, 3.5], [39, 4], [45, 4.5], [52, 5], [60, 5.5]] as const
const coarse = (d: number): number => COARSE.find(([size]) => size >= d)?.[1] ?? 6
const pts = (list: readonly XY[]): string[] => list.map(([x, y]) => `${neat(x)},${neat(y)}`)
/** 剖面线：把一块矩形打上 45° 细线。 */
const hatch = (id: string, x0: number, y0: number, x1: number, y1: number, gap: number, more: Record<string, number | string>): Part[] => {
  const [w, h] = [x1 - x0, y1 - y0], lines: Part[] = []
  for (let t = gap / 2, i = 0; t < w + h && i < 40; t += gap, i += 1) { const a: XY = t <= h ? [x0, y0 + t] : [x0 + t - h, y1], b: XY = t <= w ? [x0 + t, y0] : [x1, y0 + t - w]; lines.push(p('line', `${id}${i}`, { x: neat(a[0]), y: neat(a[1]), x2: neat(b[0]), y2: neat(b[1]), thin: true, tone: 'hot', ...more })) }
  return lines
}
export const rowsOf = (stack: readonly string[]): number[][] => stack.map((row) => [...row].map(Number))
/** 正等轴测里每个小三角最后看得见的是哪个面。站在左前方看：看得见上面、前面、左面。 */
function faces(rows: readonly (readonly number[])[]): { face: string; points: XY[] }[] {
  const n = rows.length, h = (c: number, d: number): number => rows[n - 1 - d]?.[c] ?? 0, at = (c: number, d: number, k: number): XY => [(c - d) * 0.866, (c + d) / 2 + k], seen = new Map<string, { near: number; face: string; of: string; points: XY[] }>()
  const put = (face: string, of: string, near: number, q: readonly XY[], short: 0 | 1): void => { for (const t of short ? [[q[0]!, q[1]!, q[3]!], [q[1]!, q[2]!, q[3]!]] : [[q[0]!, q[1]!, q[2]!], [q[0]!, q[2]!, q[3]!]]) { const key = `${Math.round(t.reduce((s, [x]) => s + x, 0) * 20)},${Math.round(t.reduce((s, [, y]) => s + y, 0) * 20)}`; if ((seen.get(key)?.near ?? -1e9) < near) seen.set(key, { near, face, of: `${face}${of}`, points: t }) } }
  rows.forEach((row, r) => row.forEach((tall, c) => { const d = n - 1 - r; if (!tall) return
    put('top', `${c},${d}`, tall - c - d - 1 + 0.1, [at(c, d, tall), at(c + 1, d, tall), at(c + 1, d + 1, tall), at(c, d + 1, tall)], 0)
    for (const k of range(tall)) { if (h(c, d - 1) <= k) put('front', `${c},${d},${k}`, k - c - d, [at(c, d, k), at(c + 1, d, k), at(c + 1, d, k + 1), at(c, d, k + 1)], 1); if (h(c - 1, d) <= k) put('left', `${c},${d},${k}`, k - c - d, [at(c, d, k), at(c, d + 1, k), at(c, d + 1, k + 1), at(c, d, k + 1)], 1) } }))
  const whole = new Map<string, { face: string; points: XY[][] }>()
  for (const one of seen.values()) { const held = whole.get(one.of); if (held) held.points.push(one.points); else whole.set(one.of, { face: one.face, points: [one.points] }) }
  return [...whole.values()].map(({ face, points: [a, b] }) => { if (!b) return { face, points: a! }; const lone = (one: XY[], other: XY[]): number => one.findIndex(([x, y]) => !other.some(([u, v]) => Math.hypot(u - x, v - y) < 1e-6)), i = lone(a!, b); return { face, points: [a![i]!, a![(i + 1) % 3]!, b[lone(b, a!)]!, a![(i + 2) % 3]!] } })
}
/** 一个齿轮的轮廓：齿顶、齿根用真尺寸，齿侧画成直线。 */
const teeth = (cx: number, cy: number, m: number, z: number, turn: number): XY[] => range(z).flatMap((i): XY[] => { const mid = turn + i * 2 * Math.PI / z, half = Math.PI / 2 / z, R = m * z / 2; return ([[R - 1.25 * m, -1.3], [R + m, -0.55], [R + m, 0.55], [R - 1.25 * m, 1.3]] as const).map(([r, k]) => [cx + r * Math.cos(mid + half * k), cy + r * Math.sin(mid + half * k)]) })
/** 两根正交圆柱的相贯线在主视图上的样子（竖的半径 a，横的半径 b，取上半边）。 */
export const meet = (a: number, b: number): XY[] => { const s = Math.min(a, b); return range(41).map((i) => { const t = -Math.PI / 2 + Math.PI * i / 40, y = s * Math.cos(t); return a <= b ? [a * Math.sin(t), Math.sqrt(Math.max(0, b * b - y * y))] : [Math.sqrt(Math.max(0, a * a - y * y)), b * Math.sin(t)] }) }

export const DRAFT: readonly Material[] = [
  material<{ stack: string[] }>({
    name: 'blocks-and-views', title: ['积木和它的三视图', 'A pile of blocks and its three views'], course: 'engineering drawing',
    cue: /三视图|(?:主|俯|左)视图|小(?:正方体|立方体|方块).{0,10}(?:搭|堆|几何体|视图)|轴测图|(?:front|top|side|left) view|three views|orthographic|isometric (?:view|drawing)|stack of cubes/i,
    shows: 'a pile of cubes drawn in space and its front, left and top view next to it in their fixed places: same width below, same height beside. Any pile, given as heights',
    inputs: { stack: { value: ['221', '100'], most: 5, is: 'heights of the columns, one string per row from back to front, like 221' } }, end: 3,
    check: ({ stack }) => (stack.some((row) => !/^[0-4]{1,5}$/.test(row)) || new Set(stack.map((row) => row.length)).size > 1 || !/[1-4]/.test(stack.join('')) ? 'write rows of the same length with heights 0 to 4' : undefined),
    parts: ({ stack }, z) => {
      const rows = rowsOf(stack), n = rows.length, w = rows[0]!.length, high = Math.max(...rows.flat()), front = range(w).map((c) => Math.max(...rows.map((row) => row[c]!))), left = rows.map((row) => Math.max(...row)), all = rows.flat().reduce((a, b) => a + b, 0), shown = faces(rows), xs = shown.flatMap((one) => one.points.map(([x]) => x)), ys = shown.flatMap((one) => one.points.map(([, y]) => y)), x0 = Math.max(...xs) + 1.3, y0 = n + 0.9, low = Math.min(...ys), shift = (high + n + 0.9) / 2 - (Math.max(...ys) + low) / 2
      const side = (h: number, r: number, c: number): number => Math.max(0, h - (rows[r]?.[c] ?? 0)), area = rows.reduce((s, row, r) => s + row.reduce((t, h, c) => t + (h ? 2 : 0) + side(h, r - 1, c) + side(h, r + 1, c) + side(h, r, c - 1) + side(h, r, c + 1), 0), 0), cell = (id: string, x: number, y: number, tone: string, show: number): Part => p('box', id, { x: neat(x), y: neat(y), w: 1, h: 1, square: true, fill: true, tone, show }), right = x0 + w + 0.8 + n
      return [
        p('space', 'sheet', { x: [neat(Math.min(...xs) - 0.4), neat(right + 0.3)], y: [-0.75, neat(Math.max(high + n + 1.9, Math.max(...ys) + shift + 0.3))] }), ...shown.map((one, i) => p('poly', `f${i}`, { points: pts(one.points.map(([x, y]) => [x, y + shift])), fill: true, tone: one.face === 'front' ? 'blue' : one.face === 'left' ? 'hot' : 'green' })),
        ...front.flatMap((h, c) => range(h).map((k) => cell(`a${c}_${k}`, x0 + c + 0.5, y0 + k + 0.5, 'blue', 1))), p('text', 'na', { x: neat(x0 + w / 2), y: neat(y0 + high + 0.1), side: 'above', text: z('主视图', 'front'), tone: 'blue', show: 1 }), ...left.flatMap((h, r) => range(h).map((k) => cell(`l${r}_${k}`, x0 + w + 0.8 + r + 0.5, y0 + k + 0.5, 'hot', 2))), p('text', 'nl', { x: neat(x0 + w + 0.8 + n / 2), y: neat(y0 + high + 0.1), side: 'above', text: z('左视图', 'left'), tone: 'hot', show: 2 }),
        ...rows.flatMap((row, r) => row.flatMap((h, c) => (h ? [cell(`t${r}_${c}`, x0 + c + 0.5, n - r - 0.5, 'green', 3)] : []))), p('text', 'nt', { x: neat(x0 + w / 2), y: -0.1, side: 'below', text: z('俯视图', 'top'), tone: 'green', show: 3 }), p('read', 'all', { is: all, text: z('一共几块', 'cubes'), show: 3, ask: true }), p('read', 'area', { is: area, text: z('表面积（每面算 1，连底面）', 'surface, each face 1, bottom too'), show: 3 }),
      ]
    },
  }),
  material<{ x: number; y: number; z: number }>({
    name: 'point-projections', title: ['点的三面投影', 'The three projections of a point'], course: 'engineering drawing',
    cue: /点的(?:三面)?投影|三面投影|投影(?:规律|轴|面)|(?:水平|正|侧)(?:立)?(?:投影)?面.{0,8}(?:投影|距离)|projections? of a point|projection planes?|first[- ]angle/i,
    shows: 'the flattened three-plane sheet: a′ above a on one vertical line, a″ at the same height as a′, and the 45° line that carries the depth round the corner. Drag the point',
    inputs: { x: num(40, 0, 1000, ['x（离侧面）', 'x, from the side plane'], { step: 5, unit: 'mm' }), y: num(25, 0, 1000, ['y（离正面）', 'y, from the front plane'], { step: 5, unit: 'mm' }), z: num(30, 0, 1000, ['z（离水平面）', 'z, from the ground plane'], { step: 5, unit: 'mm' }) }, end: 2,
    parts: ({ x, y, z: h }, z) => {
      const R = Math.max(x, y, h, 1) * 1.35, near = (v: number): boolean => v > R * 0.12
      return [
        p('space', 'sheet', { x: [neat(-R * 1.1), neat(R * 1.1)], y: [neat(-R * 1.05), neat(R * 1.05)] }), p('line', 'ox', { x: -R, y: 0, x2: R, y2: 0, tone: 'ink' }), p('line', 'oz', { x: 0, y: -R, x2: 0, y2: R, tone: 'ink' }), ...([['X', -R, 0, 'above'], ['Yw', R, 0, 'above'], ['Z', 0, R, 'right'], ['Yh', 0, -R, 'right']] as const).map(([name, a, b, side]) => p('text', `n${name}`, { x: neat(a * 0.97), y: neat(b * 0.96), side, text: name, tone: 'muted' })), p('line', 'turn', { x: 0, y: 0, x2: neat(R * 0.95), y2: neat(-R * 0.95), tone: 'muted', dash: true, show: 2 }),
        p('line', 'c1', { x: '-x', y: 'z', x2: '-x', y2: '-y', tone: 'muted', thin: true, show: 1 }), p('line', 'c2', { x: '-x', y: 'z', x2: 'y', y2: 'z', tone: 'muted', thin: true, show: 2 }), p('poly', 'c3', { points: ['-x,-y', 'y,-y', 'y,z'], open: true, tone: 'muted', thin: true, show: 2 }), p('dot', 'front', { x: '-x', y: 'z', tone: 'hot', text: "a′", side: 'above', move: ['x', 'z'], hollow: true }), p('dot', 'ground', { x: '-x', y: '-y', tone: 'blue', text: 'a', side: near(y) ? 'below' : 'left', show: 1 }), p('dot', 'side', { x: 'y', y: 'z', tone: 'green', text: "a″", side: 'above', show: 2 }),
        p('read', 'front', { is: 'y', text: z('离正面', 'distance to the front plane'), unit: 'mm', show: 2, ask: true }), p('read', 'ground', { is: 'z', text: z('离水平面', 'to the ground plane'), unit: 'mm', show: 2 }), p('read', 'side', { is: 'x', text: z('离侧面', 'to the side plane'), unit: 'mm', show: 2 }),
      ].map((part) => part)
    },
  }),
  material<{ d: number[]; l: number[]; bore: number }>({
    name: 'stepped-shaft', title: ['阶梯轴、套筒和剖视', 'A stepped shaft or sleeve'], course: 'engineering drawing',
    cue: /阶梯轴|轴类零件|套筒|(?:半|全|局部)剖|剖视|(?:移出|重合)(?:剖面|断面)|断面图|剖面线|回转体.{0,6}(?:视图|投影)|stepped shaft|section(?:al|ed)? view|half section|hatching|\bsleeve\b|\bbushing\b/i,
    shows: 'the front view with every step at its real size and the end view as circles; with a bore the upper half is cut open and hatched, the lower half stays as seen from outside',
    inputs: { d: { value: [30, 45, 25], most: 6, is: 'diameters of the steps from left to right in mm' }, l: { value: [25, 50, 30], most: 6, is: 'lengths of the steps in mm' }, bore: num(0, 0, 1000, ['内孔直径', 'bore'], { step: 1, unit: 'mm', opt: true }) },
    check: ({ d, l, bore }) => (d.length !== l.length ? 'give one length for each diameter' : [...d, ...l].some((v) => v <= 0) ? 'sizes are positive' : bore >= Math.min(...d) ? 'the bore is wider than the thinnest step' : Math.max(...l, ...d) / Math.min(...l, ...d) > 12 ? 'the sizes differ too much to draw on one sheet' : undefined),
    parts: ({ d, l, bore }, z) => {
      const L = l.reduce((a, b) => a + b, 0), D = Math.max(...d), x = l.map((_, i) => l.slice(0, i).reduce((a, b) => a + b, 0)), r = bore / 2, cx = L + D * 0.85, top: XY[] = d.flatMap((v, i): XY[] => [[x[i]!, v / 2], [x[i]! + l[i]!, v / 2]]), step = D * 0.3
      return [
        p('space', 'sheet', { x: [neat(-L * 0.1), neat(cx + D * 0.65)], y: [neat(-D / 2 - step - D * 0.16), neat(D / 2 + D * 0.34)] }), p('line', 'axis', { x: neat(-L * 0.05), y: 0, x2: neat(L * 1.05), y2: 0, tone: 'muted', dash: true }), p('poly', 'outline', { points: pts([...top, ...[...top].reverse().map(([a, b]): XY => [a, -b])]), tone: 'ink', thick: true }), ...x.slice(1).map((a, i) => p('line', `s${i}`, { x: a, y: neat((bore ? -1 : 1) * Math.max(d[i]!, d[i + 1]!) / 2 * (bore ? 1 : 1)), x2: a, y2: neat(bore ? 0 : -Math.max(d[i]!, d[i + 1]!) / 2), tone: 'ink' })),
        ...(bore ? [p('line', 'hole', { x: 0, y: neat(r), x2: L, y2: neat(r), tone: 'ink', thick: true }), ...d.flatMap((v, i) => hatch(`h${i}_`, x[i]!, r, x[i]! + l[i]!, v / 2, D * 0.1, {}))] : []), ...d.map((v, i) => p('text', `d${i}`, { x: neat(x[i]! + l[i]! / 2), y: neat(v / 2 + D * 0.02), side: 'above', text: `φ${v}`, tone: 'blue' })), ...l.map((v, i) => p('dim', `l${i}`, { x: x[i]!, y: neat(-D / 2 - step * 0.7), x2: neat(x[i]! + v), y2: neat(-D / 2 - step * 0.7), text: `${v}`, tone: 'green' })),
        p('line', 'ch', { x: neat(cx - D * 0.58), y: 0, x2: neat(cx + D * 0.58), y2: 0, tone: 'muted', dash: true }), p('line', 'cv', { x: neat(cx), y: neat(-D * 0.58), x2: neat(cx), y2: neat(D * 0.58), tone: 'muted', dash: true }), ...[...new Set(d)].filter((v, _, list) => v === Math.max(...list) || d[0] === v).map((v, i) => p('circle', `c${i}`, { x: neat(cx), y: 0, r: v / 2, tone: 'ink' })), ...(bore ? [p('circle', 'cb', { x: neat(cx), y: 0, r, tone: 'hot' })] : []),
        p('read', 'L', { is: neat(L), text: z('总长', 'total length'), unit: 'mm', ask: true }), p('read', 'D', { is: D, text: z('最粗处', 'largest diameter'), unit: 'mm' }), ...(bore ? [p('read', 'wall', { is: neat((Math.min(...d) - bore) / 2), text: z('最薄的壁', 'thinnest wall'), unit: 'mm' })] : []),
      ]
    },
  }),
  material<{ how: string; d: number; pitch: number }>({
    name: 'thread-lines', title: ['螺纹的画法：粗线和细线各是什么', 'How a thread is drawn'], course: 'engineering drawing',
    cue: /螺纹|(?:大|小|中)径|螺距|螺(?:栓|钉|母|孔).{0,8}(?:画法|连接|规定)|(?:螺(?:栓|钉|母|纹|孔|柱)|bolt|screw|nut)\s*M\d{1,2}|M\d{1,2}\s*(?:的)?(?:螺|粗牙|细牙|×\s*\d)|screw thread|thread(?:ed)? (?:drawing|hole|pitch)|(?:major|minor) diameter/i,
    shows: 'side and end view: on a bolt the major diameter is thick and the minor thin, in a hole it is the other way round, and where they are screwed together the bolt wins',
    inputs: { how: { value: 'external', pick: ['external', 'internal', 'joined'] }, d: num(20, 1, 300, ['公称直径', 'nominal diameter'], { step: 1, unit: 'mm' }), pitch: num(2.5, 0.2, 12, ['螺距', 'pitch'], { step: 0.25, unit: 'mm', opt: true, unsaid: ({ d }) => coarse(Number(d)), is: 'the coarse one when left out' }) },
    check: ({ d, pitch }) => (pitch > d / 3 ? 'the pitch is too large for this diameter' : undefined),
    parts: ({ how, d, pitch }, z) => {
      const out = how === 'external', both = how === 'joined', a = 1, b = 0.85, minor = d - 1.0825 * pitch, big = (id: string, x: number, y: number, x2: number, y2: number, thick: boolean, tone: string): Part => p('line', id, { x, y, x2, y2, tone, ...(thick ? { thick: true } : { thin: true }) }), pair = (id: string, x: number, x2: number, bolt: boolean): Part[] => [1, -1].flatMap((s) => [big(`${id}M${s}`, x, s * a, x2, s * a, bolt, bolt ? 'blue' : 'hot'), big(`${id}m${s}`, x, s * b, x2, s * b, !bolt, bolt ? 'blue' : 'hot')]), block = (from: number, to: number, r: number, id: string): Part[] => [...hatch(`${id}u`, from, r, to, 1.7, 0.28, { tone: 'muted' }), ...hatch(`${id}d`, from, -1.7, to, -r, 0.28, { tone: 'muted' })]
      return [
        p('space', 'sheet', { x: [-3.4, 4.6], y: [-2.35, 2.2] }), p('line', 'axis', { x: -3.3, y: 0, x2: 1.1, y2: 0, tone: 'muted', dash: true }),
        ...(out ? [...pair('t', -2.8, -0.5, true), big('end', -2.8, -1, -2.8, 1, true, 'blue'), big('stop', -0.5, -1, -0.5, 1, true, 'blue'), big('s1', -0.5, 1, 0.9, 1, true, 'blue'), big('s2', -0.5, -1, 0.9, -1, true, 'blue'), big('e2', 0.9, -1, 0.9, 1, true, 'blue')] : both ? [...pair('n', -2.8, -1.2, false), ...block(-2.8, -1.2, b, 'h'), ...block(-1.2, 0.2, a, 'k'), ...pair('b', -1.2, 0.9, true), big('be', -1.2, -1, -1.2, 1, true, 'blue'), p('box', 'nut', { x: -1.3, y: 0, w: 3, h: 3.4, square: true, tone: 'ink' })] : [...pair('n', -2.8, 0.2, false), ...block(-2.8, 0.2, b, 'h'), p('box', 'nut', { x: -1.3, y: 0, w: 3, h: 3.4, square: true, tone: 'ink' })]),
        p('circle', 'thick', { x: 3, y: 0, r: out || both ? a : b, tone: out || both ? 'blue' : 'hot' }), p('arc', 'thin', { x: 3, y: 0, r: out || both ? b : a, from: 100, to: 370, tone: out || both ? 'blue' : 'hot' }), p('line', 'eh', { x: 1.8, y: 0, x2: 4.2, y2: 0, tone: 'muted', dash: true }), p('line', 'ev', { x: 3, y: -1.2, x2: 3, y2: 1.2, tone: 'muted', dash: true }), p('text', 'say', { x: 0.6, y: -2.05, text: out ? z('大径粗，小径细；端面细线只画 3/4 圈', 'major thick, minor thin, thin circle 3/4 round') : both ? z('旋合的那段按螺栓画', 'where they meet, draw the bolt') : z('小径粗，大径细；剖面线画到粗线', 'minor thick, major thin, hatch up to the thick line'), tone: 'ink' }),
        p('read', 'major', { is: 'd', text: z('大径', 'major diameter'), unit: 'mm' }), p('read', 'minor', { is: short(minor), text: z('小径', 'minor diameter'), unit: 'mm', ask: true }), p('read', 'pitch', { is: 'pitch', text: z('转一圈走', 'one turn moves it'), unit: 'mm' }),
      ]
    },
  }),
  material<{ D: number; hole: number[]; shaft: number[] }>({
    name: 'tolerance-fit', title: ['公差带和配合：间隙还是过盈', 'Tolerance zones and fits'], course: 'engineering drawing',
    cue: /公差带|(?:间隙|过盈|过渡)配合|(?:上|下)偏差|基(?:孔|轴)制|(?:最大|最小)(?:间隙|过盈)|\b[A-Z]{1,2}\d{1,2}\/[a-z]{1,2}\d{1,2}\b|tolerance zone|(?:clearance|interference|transition) fit|(?:hole|shaft) basis|deviation/i,
    shows: 'the zero line with the zone of the hole and the zone of the shaft in micrometres: hole above shaft is clearance, below is interference, overlapping can go either way',
    inputs: { D: num(30, 0.1, 3000, ['公称尺寸', 'nominal size'], { step: 1, unit: 'mm' }), hole: { value: [0, 21], most: 2, is: 'lower and upper deviation of the hole in µm' }, shaft: { value: [-20, -7], most: 2, is: 'lower and upper deviation of the shaft in µm' } },
    check: ({ hole, shaft }) => (hole.length !== 2 || shaft.length !== 2 ? 'give two deviations each' : hole[0]! >= hole[1]! || shaft[0]! >= shaft[1]! ? 'the lower deviation comes first' : undefined),
    parts: ({ hole, shaft }, z) => {
      const [EI, ES, ei, es] = [hole[0]!, hole[1]!, shaft[0]!, shaft[1]!], most = ES - ei, least = EI - es, lo = Math.min(0, EI, ei), hi = Math.max(0, ES, es), k = 3.4 / (hi - lo), y = (v: number): number => neat((v - lo) * k), zone = (id: string, x: number, a: number, b: number, tone: string, name: string): Part[] => [p('box', id, { x, y: neat((y(a) + y(b)) / 2), w: 1.5, h: neat(Math.max(0.06, y(b) - y(a))), square: true, fill: true, tone, ...(y(b) - y(a) > 0.5 ? { text: name } : {}) }), ...(y(b) - y(a) > 0.5 ? [] : [p('text', `${id}n`, { x, y: neat(y(b) + 0.04), side: 'above', text: name, tone })])], tip = (id: string, x: number, v: number, side: string, tone: string): Part => p('text', id, { x, y: y(v), side, text: v > 0 ? `+${v}` : said(v), tone }), far = (a: number, b: number): boolean => Math.abs(y(a) - y(b)) > 0.34
      return [
        p('space', 'sheet', { x: [-3.6, 3.6], y: [-0.55, 4] }), p('line', 'zero', { x: -3.1, y: y(0), x2: 3, y2: y(0), tone: 'ink' }), p('text', 'n0', { x: -3.1, y: neat(y(0) + 0.03), side: 'above', text: 'φ{D}', tone: 'ink' }), ...zone('hole', -1, EI, ES, 'blue', z('孔', 'hole')), ...zone('shaft', 1, ei, es, 'hot', z('轴', 'shaft')), tip('ES', -1.85, ES, 'left', 'blue'), ...(far(EI, ES) ? [tip('EI', -1.85, EI, 'left', 'blue')] : []), tip('es', 1.85, es, 'right', 'hot'), ...(far(ei, es) ? [tip('ei', 1.85, ei, 'right', 'hot')] : []),
        p('read', 'kind', { is: least >= 0 ? 0 : most <= 0 ? 1 : 2, text: z('这是', 'this is a'), options: z('间隙配合|过盈配合|过渡配合', 'clearance fit|interference fit|transition fit').split('|'), ask: true }), ...(most > 0 ? [p('read', 'most', { is: neat(most), text: z('最大间隙', 'largest clearance'), unit: 'µm' })] : [p('read', 'most', { is: neat(-most), text: z('最小过盈', 'smallest interference'), unit: 'µm' })]), least >= 0 ? p('read', 'least', { is: neat(least), text: z('最小间隙', 'smallest clearance'), unit: 'µm' }) : p('read', 'least', { is: neat(-least), text: z('最大过盈', 'largest interference'), unit: 'µm' }),
      ]
    },
  }),
  material<{ size: number[]; up: number[]; low: number[] }>({
    name: 'size-chain', title: ['尺寸链：误差怎么一环环加起来', 'A dimension chain'], course: 'engineering drawing',
    cue: /尺寸链|封闭环|(?:增|减)环|(?:工艺|装配)尺寸.{0,6}(?:换算|链)|极值法|dimension(?:al)? chain|tolerance (?:stack|chain|accumulat)|closing link|stack-?up/i,
    shows: 'the links laid end to end: the ones that make the gap bigger to the right, the ones that make it smaller back to the left, and the gap left over with its own limits',
    inputs: { size: { value: [80, -30, -45], most: 6, is: 'nominal sizes in mm, minus for links that make the gap smaller' }, up: { value: [0.1, 0, 0], most: 6, is: 'upper deviations in mm, in the same order' }, low: { value: [0, -0.05, -0.1], most: 6, is: 'lower deviations in mm, in the same order' } }, end: 2,
    check: ({ size, up, low }) => (size.length !== up.length || size.length !== low.length || size.length < 2 ? 'give each link a size, an upper and a lower deviation' : up.some((v, i) => v < low[i]!) ? 'an upper deviation lies below its lower one' : size.reduce((a, b) => a + b, 0) <= 0 ? 'the links that make it smaller use up the whole length' : size.some((v) => Math.abs(v) < 0.5) ? 'a link is too short to draw' : undefined),
    parts: ({ size, up, low }, z) => {
      const gap = size.reduce((a, b) => a + b, 0), plus = size.map((v, i) => [v, i] as const).filter(([v]) => v > 0), minus = size.map((v, i) => [v, i] as const).filter(([v]) => v < 0), top = size.reduce((s, v, i) => s + (v > 0 ? up[i]! : -low[i]!), 0), bottom = size.reduce((s, v, i) => s + (v > 0 ? low[i]! : -up[i]!), 0), whole = plus.reduce((s, [v]) => s + v, 0), k = 7 / whole, row = (list: readonly (readonly [number, number])[], y: number, tone: string, show: number): Part[] => { let x = 0; return list.flatMap(([v, i]) => { const w = Math.abs(v) * k, from = x; x += w; return [p('arrow', `a${i}`, { x: neat(v > 0 ? from : from + w), y, x2: neat(v > 0 ? from + w : from), y2: y, tone, thick: true, show }), p('line', `t${i}`, { x: neat(x), y: -1.15, x2: neat(x), y2: v > 0 ? 1.2 : 0.2, tone: 'muted', thin: true, show }), p('text', `n${i}`, { x: neat(from + w / 2), y: neat(y + 0.06), side: 'above', text: `A${i + 1} = ${Math.abs(v)}`, tone, show })] }) }, sign = (v: number): string => (Math.abs(v) < 1e-9 ? '0' : v > 0 ? `+${neat(v)}` : said(neat(v)))
      return [
        p('space', 'sheet', { x: [-0.4, 7.4], y: [-1.5, 1.7] }), p('line', 'start', { x: 0, y: -1.15, x2: 0, y2: 1.2, tone: 'muted', thin: true }), ...row(plus, 0.85, 'blue', 0), ...row(minus, -0.15, 'hot', 1), p('line', 'gap', { x: neat(7 - gap * k), y: -0.85, x2: 7, y2: -0.85, tone: 'green', thick: true, show: 2 }), p('text', 'nG', { x: neat(Math.min(6.4, 7 - gap * k / 2)), y: -0.92, side: 'below', text: z('剩下的 A₀', 'what is left, A₀'), tone: 'green', show: 2 }),
        p('read', 'gap', { is: neat(gap), text: z('封闭环 A₀', 'closing link A₀'), unit: 'mm', show: 2, ask: true }), p('read', 'limits', { is: 0, text: z('上、下偏差', 'its deviations'), options: [`${sign(top)} / ${sign(bottom)} mm`], show: 2 }), p('read', 'tol', { is: neat(top - bottom), text: z('公差＝各环公差之和', 'tolerance = sum of all'), unit: 'mm', show: 2 }),
      ]
    },
  }),
  material<{ m: number; z1: number; z2: number }>({
    name: 'gear-circles', title: ['齿轮的三个圆和中心距', 'The three circles of a gear'], course: 'engineering drawing',
    cue: /齿轮.{0,12}(?:模数|齿数|分度圆|齿顶|齿根|中心距|啮合)|分度圆|齿(?:顶|根)圆|模数.{0,8}齿|(?:spur )?gear.{0,16}(?:module|pitch circle|mesh|teeth)|pitch circle|addendum|dedendum/i,
    shows: 'two gears in mesh with their tip, pitch and root circles: the two pitch circles just touch, so the centre distance follows from the module and the teeth',
    inputs: { m: num(2, 0.05, 100, ['模数 m', 'module m'], { step: 0.5, unit: 'mm' }), z1: num(18, 8, 60, ['小轮齿数', 'teeth of gear 1'], { step: 1 }), z2: num(30, 8, 80, ['大轮齿数', 'teeth of gear 2'], { step: 1 }) },
    parts: ({ m, z1, z2 }, z) => {
      const [r1, r2] = [z1 / 2, z2 / 2], a = r1 + r2, N1 = Math.round(z1), N2 = Math.round(z2), gear = (id: string, cx: number, n: number, turn: number, tone: string): Part[] => [p('poly', `${id}t`, { points: pts(teeth(cx, 0, 1, n, turn)), fill: true, tone }), p('circle', `${id}p`, { x: cx, y: 0, r: n / 2, tone: 'hot', dash: true }), p('circle', `${id}f`, { x: cx, y: 0, r: n / 2 - 1.25, tone: 'muted', dash: true }), p('circle', `${id}a`, { x: cx, y: 0, r: n / 2 + 1, tone: 'muted' }), p('circle', `${id}c`, { x: cx, y: 0, r: neat(a * 0.015), fill: true, tone: 'ink' })], R = Math.max(r1, r2) + 1
      return [
        p('space', 'sheet', { x: [neat(-r1 - 2.2), neat(a + r2 + 2.2)], y: [neat(-R - a * 0.2), neat(R + a * 0.05)] }), ...gear('one', 0, N1, 0, 'blue'), ...gear('two', a, N2, Math.PI + Math.PI / N2, 'green'), p('dim', 'a', { x: 0, y: neat(-R - a * 0.07), x2: neat(a), y2: neat(-R - a * 0.07), text: `a = ${neat(m * a)} mm`, tone: 'ink' }),
        p('read', 'a', { is: 'm*(z1+z2)/2', text: z('中心距', 'centre distance'), unit: 'mm', ask: true }), p('read', 'tip', { is: 'm*(z1+2)', text: z('小轮齿顶圆', 'tip circle of gear 1'), unit: 'mm' }), p('read', 'i', { is: short(z2 / z1), text: z('传动比', 'gear ratio') }),
      ]
    },
  }),
  material<{ D: number; angle: number }>({
    name: 'cut-cylinder', title: ['斜着切圆柱：切口是椭圆', 'A cylinder cut at an angle'], course: 'engineering drawing',
    cue: /截交线|(?:圆柱|圆管).{0,10}(?:斜切|斜截|截断|切口|被.{0,6}平面)|换面法|(?:断面|截面)实形|(?:cylinder|pipe).{0,16}(?:cut|plane|oblique)|true shape|oblique (?:cut|section)/i,
    shows: 'the front view with the slanted cut, the left view where the cut turns into an ellipse and the true shape seen square-on: as wide as the cylinder, longer the steeper the cut',
    inputs: { D: num(40, 0.1, 1e4, ['直径', 'diameter'], { step: 5, unit: 'mm' }), angle: num(30, 0, 75, ['切面和底面的夹角', 'angle between cut and base'], { step: 5, unit: '°' }) }, end: 2,
    parts: ({ D, angle }, z) => {
      const t = Math.tan(angle * Math.PI / 180), long = 1 / Math.cos(angle * Math.PI / 180), mid = 0.7 + t, top = mid + t, turn = (cx: number, cy: number, a: number, b: number): XY[] => range(61).map((i) => [cx + a * Math.cos(i * Math.PI / 30), cy + b * Math.sin(i * Math.PI / 30)]), x3 = 6.3 + long
      return [
        p('space', 'sheet', { x: [-1.5, neat(x3 + long + 0.3)], y: [-0.9, neat(Math.max(top, 2.2) + 0.5)] }), p('poly', 'front', { points: pts([[-1, 0], [1, 0], [1, top], [-1, mid - t]]), fill: true, tone: 'blue' }), p('line', 'cut', { x: -1, y: neat(mid - t), x2: 1, y2: neat(top), tone: 'hot', thick: true }), p('line', 'ax', { x: 0, y: -0.2, x2: 0, y2: neat(top + 0.15), tone: 'muted', dash: true }), p('text', 'n1', { x: 0, y: -0.25, side: 'below', text: z('主视图', 'front'), tone: 'ink' }),
        p('poly', 'left', { points: pts([[2.6, mid], [2.6, 0], [4.6, 0], [4.6, mid]]), open: true, tone: 'blue', show: 1 }), p('poly', 'oval', { points: pts(turn(3.6, mid, 1, t)), fill: true, tone: 'hot', show: 1 }), p('text', 'n2', { x: 3.6, y: -0.25, side: 'below', text: z('左视图', 'left'), tone: 'ink', show: 1 }), p('poly', 'real', { points: pts(turn(x3, 1.2, long, 1)), fill: true, tone: 'green', show: 2 }), p('text', 'n3', { x: neat(x3), y: -0.25, side: 'below', text: z('切口真实的样子', 'true shape'), tone: 'ink', show: 2 }), p('line', 'big', { x: neat(x3 - long), y: 1.2, x2: neat(x3 + long), y2: 1.2, tone: 'green', dash: true, show: 2 }),
        p('read', 'long', { is: short(D * long), text: z('长轴', 'long axis'), unit: 'mm', show: 2, ask: true }), p('read', 'short', { is: 'D', text: z('短轴', 'short axis'), unit: 'mm', show: 2 }),
      ]
    },
  }),
  material<{ up: number; across: number }>({
    name: 'pipes-meet', title: ['两根圆柱相贯：交线往哪边弯', 'Two cylinders meeting'], course: 'engineering drawing',
    cue: /相贯线|(?:两|二)(?:个|根)?圆柱.{0,8}(?:相交|正交|相贯)|三通.{0,6}(?:管|接头)|cylinders?.{0,12}(?:intersect|meet|cross)|intersection (?:curve|line) of|pipe tee/i,
    shows: 'the front and left view of an upright cylinder through a lying one: the curve always bends towards the axis of the thicker one, and with equal diameters it becomes two straight lines',
    inputs: { up: num(30, 1, 1000, ['竖着的直径', 'upright diameter'], { step: 1, unit: 'mm' }), across: num(44, 1, 1000, ['横着的直径', 'lying diameter'], { step: 1, unit: 'mm' }) },
    check: ({ up, across }) => (Math.max(up, across) / Math.min(up, across) > 4 ? 'one cylinder is too thin beside the other' : undefined),
    parts: ({ up, across }, z) => {
      const k = 2 / Math.max(up, across), [a, b] = [up * k / 2, across * k / 2], top = b + 1.1, W = a + 1.1, thin = a <= b, curve = meet(a, b), same = Math.abs(a - b) < 1e-9, cx = W + 1 + b + 0.2
      const body: Part[] = thin ? [p('poly', 'lie', { points: pts([[-a, b], [-W, b], [-W, -b], [W, -b], [W, b], [a, b]]), open: true, tone: 'ink' }), p('poly', 'stand', { points: pts([[-a, b], [-a, top], [a, top], [a, b]]), open: true, tone: 'ink' }), p('poly', 'meet', { points: pts(curve), open: true, tone: 'hot', thick: true })] : [p('poly', 'stand', { points: pts([[-a, -b], [-a, -top], [a, -top], [a, -b]]), open: true, tone: 'ink' }), p('poly', 'stand2', { points: pts([[-a, b], [-a, top], [a, top], [a, b]]), open: true, tone: 'ink' }), ...[1, -1].flatMap((s) => [p('poly', `lie${s}`, { points: pts([[s * a, b], [s * W, b], [s * W, -b], [s * a, -b]]), open: true, tone: 'ink' }), p('poly', `meet${s}`, { points: pts(curve.map(([x, y]) => [s * x, y])), open: true, tone: 'hot', thick: true })])]
      return [
        p('space', 'sheet', { x: [neat(-W - 0.2), neat(cx + Math.max(a, b) + 0.25)], y: [neat(-(thin ? b : top) - 0.75), neat(top + 0.25)] }), ...body, p('line', 'av', { x: 0, y: neat(-(thin ? b : top) - 0.15), x2: 0, y2: neat(top + 0.15), tone: 'muted', dash: true }), p('line', 'ah', { x: neat(-W - 0.12), y: 0, x2: neat(W + 0.12), y2: 0, tone: 'muted', dash: true }), p('circle', 'end', { x: neat(cx), y: 0, r: neat(b), tone: 'ink' }), p('poly', 'side', { points: pts([[cx - a, thin ? Math.sqrt(b * b - a * a) : 0], [cx - a, top], [cx + a, top], [cx + a, thin ? Math.sqrt(b * b - a * a) : 0]]), open: true, tone: 'ink' }), ...(thin ? [] : [p('poly', 'side2', { points: pts([[cx - a, 0], [cx - a, -top], [cx + a, -top], [cx + a, 0]]), open: true, tone: 'ink' })]),
        p('text', 'n1', { x: 0, y: neat(-(thin ? b : top) - 0.25), side: 'below', text: z('主视图', 'front'), tone: 'ink' }), p('text', 'n2', { x: neat(cx), y: neat(-(thin ? b : top) - 0.25), side: 'below', text: z('左视图', 'left'), tone: 'ink' }), p('read', 'bend', { is: same ? 2 : thin ? 0 : 1, text: z('交线', 'the curve'), options: z('弯向横着那根的轴线|弯向竖着那根的轴线|变成两条直线', 'bends towards the lying axis|bends towards the upright axis|turns into straight lines').split('|'), ask: true }), p('read', 'dip', { is: short(thin ? (b - Math.sqrt(b * b - a * a)) / k : (a - Math.sqrt(a * a - b * b)) / k), text: z('最多弯进去', 'deepest point of the bend'), unit: 'mm' }),
      ]
    },
  }),
  material<{ how: string; t: number; f: number }>({
    name: 'shape-tolerance', title: ['形位公差：公差带长什么样', 'Geometric tolerance zones'], course: 'engineering drawing',
    cue: /(?:形位|几何|形状|位置)公差|(?:直线|平面|圆|圆柱|平行|垂直|同轴)度|(?:基准|公差)框格|geometric(?:al)? tolerance|\bGD&?T\b|straightness|flatness|roundness|circularity|parallelism|perpendicularity/i,
    shows: 'the zone the real surface has to stay in and a real, wavy surface in it: two lines for straightness, two circles for roundness, tied to a base for parallel and square',
    inputs: { how: { value: 'straightness', pick: ['straightness', 'roundness', 'parallelism', 'perpendicularity'] }, t: num(0.05, 0.001, 10, ['公差值', 'tolerance'], { step: 0.01, unit: 'mm' }), f: num(0.03, 0, 10, ['实际偏差', 'measured deviation'], { step: 0.01, unit: 'mm' }) },
    check: ({ t, f }) => (f / t > 2 ? 'the deviation is more than twice the tolerance; it would leave the picture' : undefined),
    parts: ({ how, t, f }, z) => {
      const k = f / t * 0.5, wave = (u: number): number => Math.sin(u * 7.3) * 0.6 + Math.sin(u * 3.1 + 1) * 0.4, round = how === 'roundness', base = how === 'parallelism' || how === 'perpendicularity', up = how === 'perpendicularity', all = range(161).map((i) => (base ? i / 90 + 0.14 * wave(i / 26) : wave(i / 20))), [lo, hi] = [Math.min(...all), Math.max(...all)], at = (i: number): number => ((all[i]! - lo) / (hi - lo) - 0.5) * 2 * k, ok = f <= t + 1e-12
      const flip = ([x, y]: XY): XY => (up ? [y, x + 0.4] : [x, y]), turn = (i: number): number => i / 120 * 2 * Math.PI, rim = (u: number): number => Math.sin(3 * u + 0.4) * 0.6 + Math.sin(7 * u) * 0.4, rims = range(121).map((i) => rim(turn(i))), [a, b] = [Math.min(...rims), Math.max(...rims)]
      const zone: Part[] = round ? [p('circle', 'in', { x: 0, y: 0, r: 1.3, tone: 'green', dash: true }), p('circle', 'out', { x: 0, y: 0, r: 1.9, tone: 'green', dash: true }), p('poly', 'real', { points: pts(rims.map((v, i) => { const r = 1.6 + ((v - a) / (b - a) - 0.5) * 0.6 * f / t; return [r * Math.cos(turn(i)), r * Math.sin(turn(i))] })), tone: ok ? 'blue' : 'hot', thick: true }), p('dim', 'gap', { x: 0, y: 1.3, x2: 0, y2: 1.9, text: '{t}', tone: 'green' })]
        : [p('poly', 'zone', { points: pts(([[-2.6, -0.5], [2.6, -0.5], [2.6, 0.5], [-2.6, 0.5]] as XY[]).map(flip)), fill: true, tone: 'green', dash: true }), p('poly', 'real', { points: pts(range(161).map((i) => flip([-2.6 + i * 5.2 / 160, at(i)]))), open: true, tone: ok ? 'blue' : 'hot', thick: true }), up ? p('dim', 'gap', { x: -0.5, y: 3.3, x2: 0.5, y2: 3.3, text: '{t}', tone: 'green' }) : p('dim', 'gap', { x: 2.9, y: -0.5, x2: 2.9, y2: 0.5, text: '{t}', tone: 'green' }), ...(base ? [p('line', 'base', { x: -2.9, y: up ? -2.3 : -1.7, x2: 2.9, y2: up ? -2.3 : -1.7, tone: 'ink', thick: true }), p('text', 'nb', { x: 2.9, y: up ? -2.38 : -1.78, side: 'below', text: z('基准 A', 'base A'), tone: 'ink' })] : [])]
      return [
        p('space', 'sheet', { x: [-3.4, 3.7], y: round ? [-2.1, 2.2] : up ? [-3, 3.8] : base ? [-2.3, 1] : [-1, 1] }), ...zone, p('read', 'ok', { is: ok ? 0 : 1, text: z('这个零件', 'this part'), options: z('合格，没出公差带|不合格，出了公差带', 'passes: it stays inside|fails: it leaves the zone').split('|'), ask: true }), p('read', 'zone', { is: round ? 1 : base ? (up ? 3 : 2) : 0, text: z('公差带是', 'the zone is'), options: z('两条平行线之间|两个同心圆之间|两个和基准平行的面之间|两个和基准垂直的面之间', 'between two parallel lines|between two circles with one centre|between two planes parallel to the base|between two planes square to the base').split('|') }),
      ]
    },
  }),
]
