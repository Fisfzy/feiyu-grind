/** 有机化学：绕单键转、椅式翻转、手性、顺反、SN1 和 SN2、加成、苯环定位、官能团转化、脱水连接。 */
import { neat, num, p, range } from './kit-parts'
import { type Material,material } from './kit-types'
import type { Part } from './types'

type Spot = readonly [number, number]
type More = Record<string, string | number | boolean>
const on = (r: number, angle: number): Spot => [neat(r * Math.cos(angle * Math.PI / 180)), neat(r * Math.sin(angle * Math.PI / 180))]
/** 一根键：两头各让出字的地方。 */
const bond = (id: string, [x, y]: Spot, [a, b]: Spot, more: More = {}, near = 0.25, far = 0.32): Part => { const L = Math.hypot(a - x, b - y); return p('line', id, { x: neat(x + (a - x) * near / L), y: neat(y + (b - y) * near / L), x2: neat(a - (a - x) * far / L), y2: neat(b - (b - y) * far / L), tone: 'ink', ...more }) }
/** 朝外的楔形键：尖头在碳上。 */
function wedge(id: string, [x, y]: Spot, [a, b]: Spot, more: More = {}, near = 0.25, far = 0.36): Part {
  const L = Math.hypot(a - x, b - y), ux = (a - x) / L, uy = (b - y) / L, ex = a - ux * far, ey = b - uy * far
  return p('poly', id, { points: ([[x + ux * near, y + uy * near], [ex - uy * 0.13, ey + ux * 0.13], [ex + uy * 0.13, ey - ux * 0.13]] as const).map(([X, Y]) => `${neat(X)},${neat(Y)}`), fill: true, tone: 'ink', ...more })
}
const big = (id: string, x: number, y: number, text: string, more: More = {}): Part => p('text', id, { x, y, text, tone: 'ink', big: true, ...more })
const word = (id: string, [x, y]: Spot, text: string, more: More = {}): Part => p('text', id, { x, y, text, tone: 'ink', ...more })
/** 竖着站比平着躺多几 kJ/mol。 */
const ENDS: Readonly<Record<string, number>> = { 'CH₃': 7.3, 'C₂H₅': 7.5, 'CH(CH₃)₂': 9, 'C(CH₃)₃': 21, OH: 3.9, Cl: 2.2, Br: 2.2, 'C₆H₅': 11.7 }
/** 苯环上已有的基团：指向邻对位（1）还是间位（0），让环更活泼（1）还是更迟钝（-1）。 */
const RING: Readonly<Record<string, readonly [number, number]>> = { OH: [1, 1], 'NH₂': [1, 1], 'OCH₃': [1, 1], 'CH₃': [1, 1], Cl: [1, -1], Br: [1, -1], 'NO₂': [0, -1], COOH: [0, -1], CHO: [0, -1], 'SO₃H': [0, -1], CN: [0, -1] }
/** 官能团的转化：从哪儿到哪儿，要什么（中文、英文）。 */
type Way = readonly [string, string, string, string]
const WAYS: readonly Way[] = [
  ['alkane', 'halide', 'Cl₂，光照', 'Cl₂, light'], ['alkene', 'halide', 'HBr', 'HBr'], ['alkene', 'alcohol', 'H₂O，催化剂', 'H₂O, catalyst'], ['alkene', 'alkane', 'H₂，Ni', 'H₂, Ni'], ['alkyne', 'alkene', 'H₂，催化剂', 'H₂, catalyst'],
  ['halide', 'alkene', 'NaOH 的醇溶液，加热', 'NaOH in ethanol, heat'], ['halide', 'alcohol', 'NaOH 水溶液，加热', 'NaOH in water, heat'], ['alcohol', 'alkene', '浓 H₂SO₄，170 ℃', 'conc. H₂SO₄, 170 °C'], ['alcohol', 'halide', 'HBr，加热', 'HBr, heat'],
  ['alcohol', 'aldehyde', 'O₂，Cu，加热', 'O₂, Cu, heat'], ['aldehyde', 'alcohol', 'H₂，Ni', 'H₂, Ni'], ['aldehyde', 'acid', 'O₂，催化剂', 'O₂, catalyst'], ['acid', 'ester', '醇，浓 H₂SO₄，加热', 'alcohol, conc. H₂SO₄, heat'], ['alcohol', 'ester', '羧酸，浓 H₂SO₄，加热', 'acid, conc. H₂SO₄, heat'],
  ['ester', 'alcohol', 'H₂O，酸或碱，加热', 'H₂O, acid or base, heat'], ['ester', 'acid', 'H₂O，酸，加热', 'H₂O, acid, heat']]
const GROUPS: Readonly<Record<string, readonly [string, string, number, number]>> = { alkyne: ['炔烃', 'alkyne', 0, 3.9], alkene: ['烯烃', 'alkene', 2.9, 3.9], alkane: ['烷烃', 'alkane', 6.2, 3.9], halide: ['卤代烃', 'halide', 6.2, 2.5], alcohol: ['醇', 'alcohol', 2.9, 2.5], ester: ['酯', 'ester', 6.2, 1.25], aldehyde: ['醛', 'aldehyde', 2.9, 0], acid: ['羧酸', 'acid', 6.2, 0] }
export function route(from: string, to: string): Way[] | undefined {
  const back = new Map<string, Way>(), queue = [from], out: Way[] = []
  for (let at = queue.shift(); at !== undefined && at !== to; at = queue.shift()) for (const way of WAYS) if (way[0] === at && way[1] !== from && !back.has(way[1])) { back.set(way[1], way); queue.push(way[1]) }
  for (let at = to; at !== from; at = out[0]![0]) { const way = back.get(at); if (!way) return undefined; out.unshift(way) }
  return out
}

export const ORGANIC: readonly Material[] = [
  material<{ chain: string; angle: number }>({
    name: 'newman-turn', title: ['绕单键转：纽曼投影和能量', 'Turning about a single bond'], course: 'organic chemistry',
    cue: /纽曼|构象(?:异构)?|交叉式|重叠式|邻位交叉|对位交叉|(?:绕|σ)单键(?:旋)?转|newman|conformation|staggered|eclipsed|\bgauche\b|\banti\b.{0,12}conform/i,
    shows: 'looking along the C–C bond: front groups from the middle, back groups from behind the circle, and the energy for each angle. Eclipsed is the top, staggered the bottom. Drag the point',
    inputs: { chain: { value: 'butane', pick: ['ethane', 'butane'] }, angle: num(60, 0, 360, ['后面转过的角', 'angle of the back'], { step: 10, unit: '°' }) },
    parts: ({ chain, angle }, z) => {
      const ethane = chain === 'ethane', E = ethane ? '6*(1+cosd(3*x))' : '9.7667+2.2667*cosd(x)-0.2667*cosd(2*x)+7.2333*cosd(3*x)', top = ethane ? 12 : 19, near = ((angle % 120) + 120) % 120, apart = Math.min(near, 120 - near)
      // 完全重叠时前后看不出两根，照课本的画法错开一点
      const turn = near < 20 ? angle + 20 - near : near > 100 ? angle - (near - 100) : angle, front = [90, 210, 330], name = (i: number): string => (i || ethane ? 'H' : 'CH₃'), here = E.replace(/\bx\b/g, 'angle')
      return [
        p('space', 'view', { x: [-2.8, 2.8], y: [-2.8, 2.8] }), p('axes', 'energy', { x: [0, 380], y: [0, neat(top * 1.25)], xLabel: '°', yLabel: 'kJ/mol' }), p('circle', 'back', { in: 'view', x: 0, y: 0, r: 1, tone: 'ink' }),
        ...front.flatMap((a, i) => { const [x, y] = on(1.2, a), [X, Y] = on(1.5, a); return [p('line', `f${i}`, { in: 'view', x: 0, y: 0, x2: x, y2: y, tone: 'blue', thick: true }), p('text', `fn${i}`, { in: 'view', x: X, y: Y, text: name(i), tone: 'blue' })] }),
        ...front.flatMap((a, i) => { const [x, y] = on(1, a - turn), [x2, y2] = on(2.05, a - turn), [X, Y] = on(2.42, a - turn); return [p('line', `b${i}`, { in: 'view', x, y, x2, y2, tone: 'hot' }), p('text', `bn${i}`, { in: 'view', x: X, y: Y, text: name(i), tone: 'hot' })] }),
        p('curve', 'E', { in: 'energy', y: E, from: 0, to: 360, tone: 'ink', thick: true }), p('dot', 'here', { in: 'energy', x: 'angle', y: here, tone: 'hot', hollow: true, move: ['angle'] }),
        p('read', 'E', { is: here, text: z('比最稳的高', 'above the lowest'), unit: 'kJ/mol', ask: true }), p('read', 'form', { is: apart < 15 ? 0 : apart > 45 ? 1 : 2, text: z('这是', 'this is'), options: z('重叠式|交叉式|两者之间', 'eclipsed|staggered|in between').split('|') }),
      ]
    },
  }),
  material<{ one: string; two: string; place: number; side: string }>({
    name: 'chair-flip', title: ['环己烷椅式翻转', 'Ring flip of a cyclohexane chair'], course: 'organic chemistry',
    cue: /椅式|环己烷|直立键|平伏键|环翻转|chair (?:form|conformation|flip)|cyclohexane|\baxial\b|equatorial|ring flip/i,
    shows: 'the same ring in its two chairs: on flipping, every axial group becomes equatorial. The big group crowds the ring when it stands upright, so the chair with it lying flat wins',
    inputs: { one: { value: 'CH₃', pick: Object.keys(ENDS) }, two: { value: 'none', pick: ['none', ...Object.keys(ENDS)], opt: true }, place: num(4, 2, 4, ['第二个在几号碳', 'second group on carbon'], { step: 1, opt: true }), side: { value: 'cis', pick: ['cis', 'trans'], opt: true } }, end: 1,
    parts: ({ one, two, place, side }, z) => {
      const spin = 0, tilt = 20 * Math.PI / 180, angle = (i: number): number => (i * 60 + spin) * Math.PI / 180, flat = (x: number, y: number, h: number): Spot => [x, h * Math.cos(tilt) + y * Math.sin(tilt)], high = (i: number, s: number): number => (i % 2 ? -1 : 1) * s * 0.26
      const groups = [{ i: 0, up: true, name: one }, ...(two === 'none' ? [] : [{ i: Math.round(place) - 1, up: side === 'cis', name: two }])], upright = (g: { i: number; up: boolean }, s: number): boolean => (high(g.i, s) > 0) === g.up, cost = (s: number): number => groups.reduce((sum, g) => sum + (upright(g, s) ? ENDS[g.name]! : 0), 0)
      const chair = (s: number, dx: number, id: string, more: More): Part[] => { const at2 = (x: number, y: number, h: number): Spot => { const [X, Y] = flat(x, y, h); return [neat(X + dx), neat(Y)] }, carbon = (i: number): [number, number, number] => [1.15 * Math.cos(angle(i)), 1.15 * Math.sin(angle(i)), high(i, s)]; return [
        p('poly', `${id}ring`, { points: range(6).map((i) => at2(...carbon(i)).join()), tone: 'ink', ...more }),
        ...groups.flatMap((g, k) => { const c = carbon(g.i), a = upright(g, s), lean = g.up ? 1 : -1, out = Math.cos(angle(g.i)), [x, y] = at2(...c), [X, Y] = a ? at2(c[0], c[1], c[2] + lean * 0.85) : at2(c[0] + 0.85 * out, c[1] + 0.85 * Math.sin(angle(g.i)), c[2] + lean * 0.3); return [
          p('line', `${id}b${k}`, { x, y, x2: X, y2: Y, tone: a ? 'hot' : 'green', thick: true, ...more }), p('text', `${id}n${k}`, { x: X, y: Y, side: a ? (g.up ? 'above' : 'below') : out >= 0 ? 'right' : 'left', text: g.name, tone: a ? 'hot' : 'green', ...more })] })] }
      const [E1, E2] = [cost(1), cost(-1)], gap = Math.abs(E1 - E2), best = gap < 1e-9 ? 2 : E1 < E2 ? 0 : 1
      return [
        p('space', 'sheet', { x: [-3, 8.4], y: [-2.1, 2] }), ...chair(1, 0, 'a', {}), ...chair(-1, 5.3, 'b', { show: 1 }), p('arrow', 'flip', { x: 2.3, y: 1.35, x2: 3.2, y2: 1.35, tone: 'ink', both: true, show: 1 }),
        word('tell', [2.7, -1.85], z('橙：直立键　绿：平伏键', 'orange: axial, green: equatorial')),
        p('read', 'best', { is: best, text: z('更稳的是', 'steadier'), options: z('左边|右边|一样稳', 'left|right|the same').split('|'), show: 1, ask: true }), p('read', 'gap', { is: neat(gap), text: z('两种相差', 'difference'), unit: 'kJ/mol', show: 1 }), p('read', 'share', { is: neat(100 / (1 + Math.exp(-gap * 1000 / (8.314 * 298)))), text: z('25 ℃ 时稳的那种占', 'its share at 25 °C'), unit: '%', show: 1 }),
      ]
    },
  }),
  material<{ groups: string[] }>({
    name: 'mirror-pair', title: ['手性：照镜子叠不上的两个', 'A molecule and its mirror image'], course: 'organic chemistry',
    cue: /手性|对映(?:异构)?体|镜像(?:异构)?|旋光|(?<![A-Za-z])[RS]\s*(?:构型|型(?!号))|\bR\s*\/\s*S\s*(?:构型|命名|标记|configuration|nomenclature|label)|chiral|enantiomer|mirror[- ]image (?:isomer|molecule)|stereocent(?:er|re)|optical(?:ly)? (?:isomer|active)/i,
    shows: 'a carbon with four different groups beside its mirror image, the lowest-ranked one pointing away from you: going 1 → 2 → 3, one turns clockwise (R), the other the other way (S). With two equal groups they match',
    inputs: { groups: { value: ['OH', 'COOH', 'CH₃', 'H'], most: 4, is: 'the four groups by CIP rank, highest first' } }, end: 1,
    check: ({ groups }) => (groups.length !== 4 ? 'give four groups' : undefined),
    parts: ({ groups }, z) => {
      const twin = new Set(groups).size < 4
      const one = (s: number, cx: number, id: string): Part[] => { const at = (a: number, r: number): Spot => { const [x, y] = on(r, a); return [neat(cx + s * x), y] }, c: Spot = [cx, 0], spots = [at(90, 1.4), at(-30, 1.5), at(210, 1.5), at(152, 1.3)]; return [
        big(`${id}c`, cx, 0, 'C'), bond(`${id}b0`, c, spots[0]!), wedge(`${id}b1`, c, spots[1]!), wedge(`${id}b2`, c, spots[2]!), bond(`${id}b3`, c, spots[3]!, { dash: true, tone: 'muted' }), ...groups.map((name, i) => word(`${id}g${i}`, spots[i]!, name, { tone: ['hot', 'blue', 'green', 'muted'][i]! })),
        ...(twin ? [] : [p('arc', `${id}go`, { x: cx, y: 0, r: 0.75, from: s > 0 ? 75 : 105, to: s > 0 ? -140 : 320, arrow: true, tone: 'violet', show: 1 })]), word(`${id}name`, [cx, -1.75], twin ? (s > 0 ? z('没有手性', 'not chiral') : z('转一下就是左边那个', 'turned, it is the left one')) : s > 0 ? z('顺时针：R', 'clockwise: R') : z('逆时针：S', 'anticlockwise: S'), { tone: 'violet', show: 1 })] }
      return [p('space', 'sheet', { x: [-4.3, 4.3], y: [-2.1, 1.9] }), p('line', 'mirror', { x: 0, y: -1.9, x2: 0, y2: 1.8, tone: 'muted', dash: true }), ...one(1, -2.2, 'l'), ...one(-1, 2.2, 'r'), p('read', 'same', { is: twin ? 1 : 0, text: z('转一转能叠上吗', 'can they be turned to match'), options: z('叠不上|叠得上', 'no|yes').split('|'), show: 1, ask: true })]
    },
  }),
  material<{ left: string[]; right: string[] }>({
    name: 'double-bond-sides', title: ['双键两边：顺式和反式', 'Same side or opposite sides of a double bond'], course: 'organic chemistry',
    cue: /顺反(?:异构)?|顺式|反式|几何异构|[ZE]\s*(?:构型|型|式)|双键.{0,10}(?:不能|无法).{0,4}转|cis[- /]*trans|geometric isomer|[EZ][- ](?:isomer|configuration)/i,
    shows: 'a double bond cannot turn, so two different groups on each end give two molecules: the higher-ranked ones on the same side (Z), or across from each other (E). A carbon with the same group twice gives just one',
    inputs: { left: { value: ['CH₃', 'H'], most: 2, is: 'groups on the left carbon, higher-ranked first' }, right: { value: ['CH₃', 'H'], most: 2, is: 'groups on the right carbon, higher-ranked first' } }, end: 1,
    check: ({ left, right }) => (left.length !== 2 || right.length !== 2 ? 'left and right need two groups each' : undefined),
    parts: ({ left, right }, z) => {
      const twin = left[0] === left[1] || right[0] === right[1]
      const one = (same: boolean, cx: number, id: string, more: More): Part[] => { const a: Spot = [cx - 0.62, 0], b: Spot = [cx + 0.62, 0], s = same ? 0.95 : -0.95, tips: readonly Spot[] = [[cx - 1.45, 0.95], [cx - 1.45, -0.95], [cx + 1.45, s], [cx + 1.45, -s]]; return [
        big(`${id}a`, a[0], 0, 'C', more), big(`${id}b`, b[0], 0, 'C', more), ...[0.09, -0.09].map((y, i) => p('line', `${id}d${i}`, { x: cx - 0.36, y, x2: cx + 0.36, y2: y, tone: 'ink', ...more })),
        ...tips.map((tip, i) => bond(`${id}k${i}`, i < 2 ? a : b, tip, more)), ...[...left, ...right].map((name, i) => word(`${id}n${i}`, tips[i]!, name, { tone: i % 2 ? 'muted' : 'hot', ...more })),
        word(`${id}t`, [cx, -1.75], twin ? (same ? z('只有这一种', 'the only one') : z('翻过来就是左边那个', 'flipped, it is the left one')) : same ? z('同一边：Z（顺）', 'same side: Z (cis)') : z('两边：E（反）', 'opposite: E (trans)'), { tone: 'violet', ...more })] }
      return [p('space', 'sheet', { x: [-4.5, 4.5], y: [-2.1, 1.5] }), ...one(true, -2.3, 'z', {}), ...one(false, 2.3, 'e', { show: 1 }), p('read', 'many', { is: twin ? 1 : 2, text: z('一共几种', 'how many kinds'), show: 1, ask: true })]
    },
  }),
  material<{ way: string; groups: string[]; leaves: string; comes: string }>({
    name: 'swap-at-carbon', title: ['SN1 和 SN2：谁先走谁先来', 'SN1 and SN2'], course: 'organic chemistry',
    cue: /S\s*_?\s*N\s*_?\s*[12₁₂]|亲核取代|瓦尔登|构型翻转|外消旋|碳正离子.{0,14}(?:取代|中间体)|nucleophilic substitution|walden|backside attack|racemi[sz]|inversion of configuration/i,
    shows: 'SN2: the newcomer attacks from behind while the old group leaves, and the other three flip over like an umbrella. SN1: the group leaves first, the flat cation can be hit from either side',
    inputs: { way: { value: 'SN2', pick: ['SN2', 'SN1'] }, groups: { value: ['CH₃', 'C₂H₅', 'H'], most: 3, is: 'the three groups that stay' }, leaves: { value: 'Br', is: 'the group that leaves' }, comes: { value: 'OH⁻', is: 'the newcomer with its charge' } }, end: 2,
    check: ({ groups }) => (groups.length === 3 ? undefined : 'give exactly three groups that stay'),
    parts: ({ way, groups, leaves, comes }, z) => {
      const plain = comes.replace(/[⁻-]$/, ''), first = { hide: 1 }, mid = { show: 1, hide: 2 }, last = { show: 2 }, two = way === 'SN2'
      const umbrella = (id: string, cx: number, lean: number, more: More): Part[] => { const c: Spot = [cx, 0], tips: readonly Spot[] = lean ? [[cx + lean * 0.5, 1.2], [cx + lean * 1, -0.5], [cx + lean * 0.3, -1.2]] : [[cx, 1.25], [cx + 0.8, -0.75], [cx - 0.8, -0.75]]; return [
        big(`${id}c`, cx, 0, 'C', more), bond(`${id}b0`, c, tips[0]!, more), wedge(`${id}b1`, c, tips[1]!, more), bond(`${id}b2`, c, tips[2]!, { dash: true, ...more }), ...groups.map((name, i) => word(`${id}g${i}`, tips[i]!, name, { tone: ['blue', 'green', 'muted'][i]!, ...more }))] }
      const start = [...umbrella('r', 0, -1, first), bond('rx', [0, 0], [1.6, 0], first), word('rl', [1.6, 0], leaves, { tone: 'hot', ...first })], say = (text: string, more: More): Part => word('say' + String(more.show), [0, -1.9], text, more)
      if (two) return [
        p('space', 'sheet', { x: [-4, 4], y: [-2.2, 2] }), ...start, word('rn', [-3.2, 0], comes, { tone: 'violet', ...first }), p('arrow', 'go', { x: -2.7, y: 0, x2: -1.5, y2: 0, tone: 'violet', ...first }),
        ...umbrella('t', 0, 0, mid), p('line', 'tn', { x: -1.75, y: 0, x2: -0.3, y2: 0, tone: 'violet', dash: true, ...mid }), p('line', 'tl', { x: 0.3, y: 0, x2: 1.75, y2: 0, tone: 'hot', dash: true, ...mid }), word('tnn', [-2.15, 0], plain, { tone: 'violet', ...mid }), word('tln', [2.15, 0], leaves, { tone: 'hot', ...mid }), say(z('一边来一边走，三个基团摊平', 'one comes as the other goes: the three lie flat'), mid),
        ...umbrella('p', 0, 1, last), bond('pn', [0, 0], [-1.6, 0], { ...last, tone: 'violet' }), word('pnn', [-1.6, 0], plain, { tone: 'violet', ...last }), word('pl', [3.1, 0], leaves + '⁻', { tone: 'hot', ...last }), say(z('像伞一样翻过去了', 'turned over like an umbrella'), last),
        p('read', 'rate', { is: 0, text: z('快慢看', 'the rate depends on'), options: [z('两种都算', 'both of them')], show: 1, ask: true }), p('read', 'shape', { is: 0, text: z('构型', 'configuration'), options: [z('全翻过来', 'all turned over')], show: 2 }),
      ]
      return [
        p('space', 'sheet', { x: [-4, 4], y: [-2.2, 2] }), ...start, p('arrow', 'off', { x: 2, y: 0, x2: 3, y2: 0, tone: 'hot', ...first }),
        ...umbrella('t', 0, 0, mid), big('plus', 0.3, 0.3, '+', { tone: 'hot', ...mid }), word('tl', [3.3, 1.4], leaves + '⁻', { tone: 'hot', ...mid }), ...[-1, 1].flatMap((s, i) => [word(`n${i}`, [3.3 * s, 0], comes, { tone: 'violet', ...mid }), p('arrow', `g${i}`, { x: 2.8 * s, y: 0, x2: 1.2 * s, y2: 0, tone: 'violet', ...mid })]), say(z('平的碳正离子，两边都能进', 'a flat cation: open from both sides'), mid),
        ...[1, -1].flatMap((s, i) => [...umbrella(`p${i}`, -1.7 * s, s, last), bond(`pn${i}`, [-1.7 * s, 0], [-3.2 * s, 0], { ...last, tone: 'violet' }), word(`pnn${i}`, [-3.2 * s, 0], plain, { tone: 'violet', ...last })]), say(z('一半一半，互为镜像', 'half and half, mirror images'), last),
        p('read', 'rate', { is: 0, text: z('快慢看', 'the rate depends on'), options: [z('只看离去的那个', 'the one that leaves only')], show: 1, ask: true }), p('read', 'shape', { is: 0, text: z('构型', 'configuration'), options: [z('两种各一半', 'half of each')], show: 2 }),
      ]
    },
  }),
  material<{ group: string }>({
    name: 'ring-directing', title: ['苯环上第二个基团进哪儿', 'Where the next group goes on benzene'], course: 'organic chemistry',
    cue: /定位(?:基|效应|规律)|邻[、，/和]?\s*对位|间位|亲电取代|苯环.{0,12}(?:取代|硝化|卤代|磺化)|\bortho\b|meta[- ]direct|\bpara[- ]|directing (?:group|effect)|electrophilic aromatic/i,
    shows: 'a benzene ring with the group already on it, and the places where the next one mostly goes: ortho and para, or meta',
    inputs: { group: { value: 'CH₃', pick: Object.keys(RING) } }, end: 1,
    parts: ({ group }, z) => {
      const [para, lively] = RING[group]!, spot = (i: number, r = 1.2): Spot => on(r, 90 - i * 60), name = (i: number): string => (i === 3 ? z('对位', 'para') : i % 2 ? z('邻位', 'ortho') : z('间位', 'meta'))
      return [
        p('space', 'sheet', { x: [-3.4, 3.4], y: [-2.1, 2.3] }), p('poly', 'ring', { points: range(6).map((i) => spot(i).join()), tone: 'ink' }), p('circle', 'cloud', { x: 0, y: 0, r: 0.72, tone: 'ink' }), bond('b', spot(0), [0, 2.05], {}, 0, 0.3), big('group', 0, 2.02, group, { tone: 'blue' }),
        ...(para ? [1, 3, 5] : [2, 4]).flatMap((i) => { const [x, y] = spot(i), [X, Y] = spot(i, i === 3 ? 1.75 : 1.6); return [p('circle', `h${i}`, { x, y, r: 0.24, fill: true, tone: 'hot', show: 1 }), p('text', `n${i}`, { x: X, y: Y, side: i === 3 ? 'center' : X > 0 ? 'right' : 'left', text: name(i), tone: 'hot', show: 1 })] }),
        p('read', 'where', { is: para, text: z('下一个主要进', 'the next one goes'), options: z('间位|邻位和对位', 'meta|ortho and para').split('|'), show: 1, ask: true }), p('read', 'speed', { is: lively > 0 ? 0 : 1, text: z('比苯', 'compared with benzene'), options: z('更容易取代|更难取代', 'reacts faster|reacts slower').split('|'), show: 1 }),
      ]
    },
  }),
  material<{ from: string; to: string }>({
    name: 'group-route', title: ['官能团转化：怎么一步步变过去', 'From one functional group to another'], course: 'organic chemistry',
    cue: /官能团.{0,8}(?:转化|转换|互变)|合成路线|有机(?:合成|推断)|(?:醇|烯烃|卤代烃|醛|羧酸|酯)(?:怎么|如何|→|变成|转化)|synthesis route|functional group (?:conversion|interconversion)|retrosynthe/i,
    shows: 'a map of eight kinds of compounds with the arrows that lead from one to another. The shortest way between the two you name lights up, one step at a time, with what it needs',
    inputs: { from: { value: 'alkene', pick: Object.keys(GROUPS) }, to: { value: 'ester', pick: Object.keys(GROUPS) } }, end: ({ from, to }) => Math.max(1, route(from, to)?.length ?? 1),
    check: ({ from, to }) => (from === to ? 'from and to are the same' : route(from, to) ? undefined : `nothing on this map leads from ${from} to ${to}`),
    parts: ({ from, to }, z) => {
      const way = route(from, to)!, used = new Set([from, ...way.map(([, one]) => one)]), same = (a: readonly string[], b: readonly string[]): boolean => (a[0] === b[0] && a[1] === b[1]) || (a[0] === b[1] && a[1] === b[0])
      return [
        p('space', 'sheet', { x: [-0.95, 7.2], y: [-0.55, 5.15] }), ...WAYS.filter((one, i) => !way.some((step) => same(step, one)) && !WAYS.slice(0, i).some((old) => same(old, one))).map(([a, b], i) => p('line', `o${i}`, { from: a, to: b, tone: 'muted', thin: true })),
        ...Object.entries(GROUPS).map(([id, [cn, en, x, y]]) => p('box', id, { x, y, w: 1.65, h: 0.66, text: z(cn, en), tone: id === from ? 'blue' : id === to ? 'hot' : used.has(id) ? 'green' : 'muted', ...(id === from ? { fill: true } : {}) })),
        ...way.map(([a, b], i) => p('arrow', `w${i}`, { from: a, to: b, tone: 'hot', thick: true, show: i + 1 })), ...way.map(([, , cn, en], i) => big(`t${i}`, 3.1, 4.85, `${i + 1}. ${z(cn, en)}`, { tone: 'hot', show: i + 1, ...(i < way.length - 1 ? { hide: i + 2 } : {}) })),
        p('read', 'steps', { is: way.length, text: z('最少几步', 'fewest steps'), show: way.length, ask: true }),
      ]
    },
  }),
  material<{ makes: string; left: string; right: string }>({
    name: 'join-lose-water', title: ['脱一分子水连起来：酯键和肽键', 'Joining with the loss of water'], course: 'organic chemistry',
    cue: /酯化(?:反应)?|脱水缩合|肽键(?:的)?形成|缩合(?:反应|聚合)|酸脱羟基|esterification|condensation reaction|peptide bond (?:forms?|formation)|dehydration synthesis/i,
    shows: 'an acid next to an alcohol or an amine: OH leaves the acid, H leaves the other one, they go off as water and the two rests are joined',
    inputs: { makes: { value: 'ester', pick: ['ester', 'peptide'] }, left: { value: 'CH₃', is: 'what the acid carries' }, right: { value: 'C₂H₅', is: 'what the other one carries' } }, end: 2,
    parts: ({ makes, left, right }, z) => {
      const X = makes === 'ester' ? 'O' : 'N', before = { hide: 2 }, after = { show: 2 }, mid = { show: 1, hide: 2 }
      const acid = (x: number, id: string, more: More): Part[] => [word(`${id}R`, [x - 1.35, 0], left, { tone: 'blue', ...more }), bond(`${id}r`, [x - 1.35, 0], [x, 0], more, 0.5, 0.2), big(`${id}C`, x, 0, 'C', more), big(`${id}O`, x, 1.1, 'O', more), ...[-0.08, 0.08].map((d, i) => p('line', `${id}o${i}`, { x: x + d, y: 0.25, x2: x + d, y2: 0.85, tone: 'ink', ...more }))]
      const other = (x: number, id: string, more: More): Part[] => [big(`${id}X`, x, 0, X, more), bond(`${id}r`, [x, 0], [x + 1.4, 0], more, 0.2, 0.5), word(`${id}R`, [x + 1.4, 0], right, { tone: 'green', ...more }), ...(X === 'N' ? [word(`${id}H`, [x, -1], 'H', more), bond(`${id}h`, [x, 0], [x, -1], more, 0.22, 0.2)] : [])]
      return [
        p('space', 'sheet', { x: [-4.2, 4.2], y: [-1.9, 1.6] }), ...acid(-2.1, 'a', before), bond('aOH', [-2.1, 0], [-0.85, 0], before, 0.2, 0.3), word('OH', [-0.85, 0], 'OH', { hide: 1 }), word('H', [0.5, 0], 'H', { hide: 1 }), word('OH2', [-0.85, 0], 'OH', { tone: 'hot', ...mid }), word('H2', [0.5, 0], 'H', { tone: 'hot', ...mid }), bond('hx', [0.5, 0], [1.5, 0], before, 0.18, 0.2), ...other(1.5, 'b', before),
        p('poly', 'out', { points: ['-1.25,0.38', '0.75,0.38', '0.75,-0.38', '-1.25,-0.38'], dash: true, tone: 'hot', ...mid }), ...acid(-1.1, 'c', after), bond('join', [-1.1, 0], [0.1, 0], { tone: 'hot', thick: true, ...after }, 0.2, 0.2), ...other(0.1, 'd', after), big('water', 3, -1.1, '+ H₂O', { tone: 'hot', ...after }),
        word('name', [-0.5, -1.65], makes === 'ester' ? z('酯键', 'ester bond') : z('肽键（酰胺键）', 'peptide (amide) bond'), { tone: 'hot', ...after }), p('read', 'from', { is: 0, text: z('水里的 O 来自', 'the O of the water comes from'), options: [z('羧酸', 'the acid')], show: 1, ask: true }),
      ]
    },
  }),
  material<{ left: string[]; right: string[]; X: string }>({
    name: 'add-to-alkene', title: ['不对称加成：H 加到哪头', 'Adding HX to an alkene'], course: 'organic chemistry',
    cue: /马氏规则|马尔科夫尼科夫|反马氏|不对称加成|(?:烯烃|双键).{0,10}加成|碳正离子.{0,8}稳定|markovnikov|addition (?:of H\w+ )?to (?:an? |the )?(?:alkene|double bond)|carbocation stability/i,
    shows: 'H can go to either carbon of the double bond. That leaves two possible cations; the one with more carbon groups around the + holds up better, so X ends up there',
    inputs: { left: { value: ['CH₃', 'H'], most: 2, is: 'the two groups on the left carbon' }, right: { value: ['H', 'H'], most: 2, is: 'the two groups on the right carbon' }, X: { value: 'Br', is: 'the other half of HX' } }, end: 2,
    check: ({ left, right }) => (left.length === 2 && right.length === 2 ? undefined : 'left and right need two groups each'),
    parts: ({ left, right, X }, z) => {
      const many = (side: readonly string[]): number => side.filter((one) => one !== 'H').length, [l, r] = [many(left), many(right)], best = l === r ? 2 : l > r ? 0 : 1, mid = { show: 1, hide: 2 }, last = { show: 2 }
      const grade = (n: number): string => z(['甲基正离子', '一级正离子', '二级正离子', '三级正离子'][n]!, ['methyl cation', 'primary cation', 'secondary cation', 'tertiary cation'][n]!)
      const draw = (id: string, cx: number, cy: number, held: readonly [string, string], more: More, two = false): Part[] => { const A: Spot = [cx - 0.6, cy], B: Spot = [cx + 0.6, cy]; return [
        big(`${id}A`, A[0], cy, 'C', more), big(`${id}B`, B[0], cy, 'C', more), ...(two ? [0.08, -0.08].map((d, i) => p('line', `${id}d${i}`, { x: cx - 0.36, y: cy + d, x2: cx + 0.36, y2: cy + d, tone: 'ink', ...more })) : [bond(`${id}s`, A, B, more, 0.22, 0.22)]),
        ...[left, right].flatMap((list, k) => list.flatMap((name, i) => { const c = k ? B : A, tip: Spot = [c[0] + (k ? 0.95 : -0.95), cy + (i ? -0.72 : 0.72)]; return [bond(`${id}k${k}${i}`, c, tip, more, 0.2, 0.32), word(`${id}n${k}${i}`, tip, name, more)] })),
        ...held.flatMap((what, i) => { const c = i ? B : A, tone = what === 'H' ? 'blue' : 'hot'; return !what ? [] : what === '+' ? [big(`${id}p${i}`, c[0], cy + 0.45, '+', { ...more, tone })] : [bond(`${id}x${i}`, c, [c[0], cy - 1.05], { ...more, tone }, 0.22, 0.2), word(`${id}xn${i}`, [c[0], cy - 1.05], what, { ...more, tone })] })] }
      return [
        p('space', 'sheet', { x: [-4.7, 4.7], y: [-2.6, 3.1] }), ...draw('o', 0, 2, ['', ''], {}, true), big('hx', 2.9, 2, '+ H' + X, { tone: 'hot' }),
        ...draw('L', -2.5, -0.5, ['+', 'H'], mid), ...draw('R', 2.5, -0.5, ['H', '+'], mid), word('gl', [-2.5, -2.3], grade(l + 1), { tone: 'hot', ...mid }), word('gr', [2.5, -2.3], grade(r + 1), { tone: 'hot', ...mid }),
        ...(best !== 1 ? draw('P', best === 2 ? -2.5 : 0, -0.5, [X, 'H'], last) : []), ...(best !== 0 ? draw('Q', best === 2 ? 2.5 : 0, -0.5, ['H', X], last) : []), word('say', [0, -2.3], best === 2 ? z('两头一样，两种都有', 'both ends alike: both form') : z('主要产物', 'main product'), { tone: 'hot', ...last }),
        p('read', 'H', { is: best, text: z('H 主要加到', 'H goes mostly to'), options: z('右边的碳|左边的碳|两边都行', 'the right carbon|the left carbon|either').split('|'), show: 2, ask: true }),
      ]
    },
  }),
]
