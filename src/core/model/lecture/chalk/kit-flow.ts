/** 流体和传热：文丘里、孔口出流、泵的工作点、水头线、管内流速、边界层、闸门压力、多层壁、换热器、肋片、冷却。 */
import { neat, num, p, range, through } from './kit-parts'
import { has, type Material,material, NONE } from './kit-types'
import type { Part } from './types'

const short = (v: number, k = 4): number => neat(Number(v.toPrecision(k)))
const G = 9.8
type XY = readonly [number, number]
const pts = (list: readonly XY[]): string[] => list.map(([x, y]) => `${neat(x)},${neat(y)}`)
/** 往上取一个好念的数：1、2、5 乘 10 的几次。 */
const nice = (v: number): number => { const e = 10 ** Math.floor(Math.log10(v)); return [1, 2, 5, 10].map((k) => k * e).find((k) => k >= v * 0.999) ?? 10 * e }
/** 一串管子从水箱接出来：流速由能量方程解出来，再一段段扣掉损失。 */
export function heads(H: number, l: readonly number[], d: readonly number[], rough: number): { v: number[]; total: XY[]; press: XY[]; Q: number } {
  const area = d.map((v) => Math.PI * (v / 1000) ** 2 / 4), step = (i: number): number => { if (i === 0) return 0.5 / area[0]! ** 2; const [a, b] = [area[i - 1]!, area[i]!]; return b > a ? (1 / a - 1 / b) ** 2 : 0.5 * (1 - b / a) / b ** 2 }, rub = (i: number): number => rough * l[i]! / (d[i]! / 1000) / area[i]! ** 2
  const sum = area.reduce((s, _, i) => s + step(i) + rub(i), 0) + 1 / area.at(-1)! ** 2, Q = Math.sqrt(2 * G * H / sum), head = (k: number): number => k * Q * Q / 2 / G, total: XY[] = [[0, H]], press: XY[] = []
  let x = 0, e = H
  d.forEach((_, i) => { const speed = head(1 / area[i]! ** 2); e -= head(step(i)); total.push([x, e]); press.push([x, e - speed]); x += l[i]!; e -= head(rub(i)); total.push([x, e]); press.push([x, e - speed]) })
  return { v: area.map((a) => Q / a), total, press, Q }
}

export const FLOW: readonly Material[] = [
  material<{ D1: number; D2: number; Q: number }>({
    name: 'narrow-pipe', title: ['管子变细：流得快，压强低', 'A pipe that narrows'], course: 'fluids, heat and materials',
    cue: /伯努利|文丘里|连续性方程|(?:流速|管子?|截面).{0,10}(?:变细|越小|变窄).{0,10}(?:压强|流速|越快)?|bernoulli|venturi|continuity equation|(?:narrow|constrict)\w*.{0,16}(?:pipe|flow|pressure)/i,
    shows: 'water through a pipe with a narrow part, speed arrows to scale and standing tubes whose levels show the pressure: where it runs faster the water stands lower',
    inputs: { D1: num(100, 1, 5000, ['粗处直径', 'wide diameter'], { step: 5, unit: 'mm' }), D2: num(50, 0.5, 5000, ['细处直径', 'narrow diameter'], { step: 5, unit: 'mm' }), Q: num(8, 0.0001, 1e6, ['流量', 'flow'], { step: 1, unit: 'L/s' }) },
    check: ({ D1, D2 }) => (D2 >= D1 ? 'the narrow part has to be narrower' : D2 / D1 < 0.15 ? 'the narrow part is too thin to draw' : undefined),
    parts: ({ D1, D2, Q }, z) => {
      const A = (d: number): number => Math.PI * (d / 1000) ** 2 / 4, v1 = Q / 1000 / A(D1), v2 = Q / 1000 / A(D2), dh = (v2 * v2 - v1 * v1) / 2 / G, k = 2.6 / nice(dh), r = D2 / D1, high = 4, low = neat(high - dh * k), wall = (s: number): XY[] => [[-4.6, s], [-1.7, s], [-0.7, s * r], [0.7, s * r], [2.1, s], [4.6, s]], tube = (id: string, x: number, from: number, to: number): Part[] => [p('poly', `${id}w`, { points: pts([[x - 0.16, from], [x - 0.16, to], [x + 0.16, to], [x + 0.16, from]]), fill: true, thin: true, tone: 'blue' }), ...[-0.16, 0.16].map((dx) => p('line', `${id}${dx}`, { x: neat(x + dx), y: from, x2: neat(x + dx), y2: 4.5, tone: 'ink' }))], a = 1.9 / v2
      return [
        p('space', 'sheet', { x: [-5, 5], y: [-1.35, 4.8] }), p('poly', 'water', { points: pts([...wall(1), ...wall(-1).reverse()]), fill: true, thin: true, tone: 'blue' }), ...[1, -1].map((s) => p('poly', `w${s}`, { points: pts(wall(s)), open: true, tone: 'ink', thick: true })), ...tube('a', -3.1, 1, high), ...tube('b', 0, neat(r), low), ...[0.45, -0.45].map((y, i) => p('arrow', `v${i}`, { x: -4.3, y, x2: neat(-4.3 + Math.max(0.3, v1 * a)), y2: y, tone: 'green' })), p('arrow', 'vn', { x: -0.95, y: 0, x2: 0.95, y2: 0, tone: 'hot', thick: true }),
        p('line', 'level', { x: -2.9, y: high, x2: 1.5, y2: high, tone: 'muted', dash: true }), p('dim', 'dh', { x: 1.1, y: low, x2: 1.1, y2: high, text: `${short(dh, 3)} m`, tone: 'hot' }), p('read', 'v1', { is: short(v1), text: z('粗处流速', 'speed in the wide part'), unit: 'm/s' }), p('read', 'v2', { is: short(v2), text: z('细处流速', 'speed in the narrow part'), unit: 'm/s', ask: true }), p('read', 'dp', { is: short(1000 * G * dh / 1000), text: z('压强低了', 'pressure is lower by'), unit: 'kPa' }),
      ]
    },
  }),
  material<{ H: number; h: number }>({
    name: 'tank-jet', title: ['水桶开孔：喷多远', 'Water from a hole in a tank'], course: 'fluids, heat and materials',
    cue: /孔口出流|托里拆利|(?:水箱|水桶|容器|水塔).{0,12}(?:小孔|开孔|喷|射程)|小孔.{0,8}(?:流速|射程|喷)|torricelli|(?:hole|orifice).{0,14}(?:tank|bucket|jet)|water jet/i,
    shows: 'a full tank with a hole and the jet landing on the ground: a deep hole squirts fast but falls short, halfway up reaches farthest. Drag the hole',
    inputs: { H: num(2, 0.01, 1000, ['水面高', 'water level'], { step: 0.1, unit: 'm' }), h: num(0.6, 0, 1000, ['孔离地', 'hole above the ground'], { step: 0.1, unit: 'm' }) },
    check: ({ H, h }) => (h >= H ? 'the hole lies above the water' : undefined),
    parts: ({ H, h }, z) => {
      const reach = 2 * Math.sqrt(h * (H - h)), W = H * 1.22
      return [
        p('space', 'sheet', { x: [neat(-H * 0.75), neat(W)], y: [neat(-H * 0.16), neat(H * 1.2)] }), p('box', 'water', { x: neat(-H * 0.3), y: neat(H / 2), w: neat(H * 0.6), h: H, square: true, fill: true, tone: 'blue' }), p('poly', 'tank', { points: pts([[-H * 0.6, H * 1.14], [-H * 0.6, 0], [0, 0], [0, H * 1.14]]), open: true, tone: 'ink', thick: true }), p('line', 'ground', { x: neat(-H * 0.72), y: 0, x2: neat(W * 0.98), y2: 0, tone: 'ink' }),
        ...(h > H * 0.01 ? [p('curve', 'jet', { x: 't', y: `h-t^2/(4*(H-h))`, t: [0, neat(reach)], tone: 'blue', thick: true })] : []), ...(Math.abs(h - H / 2) > H * 0.03 && h > H * 0.03 ? [p('curve', 'twin', { x: 't', y: `H-h-t^2/(4*h)`, t: [0, neat(reach)], tone: 'muted', dash: true })] : []), p('dot', 'hole', { x: 0, y: 'h', tone: 'hot', hollow: true, move: ['h'] }), ...(reach > H * 0.12 ? [p('dim', 'far', { x: 0, y: neat(-H * 0.06), x2: neat(reach), y2: neat(-H * 0.06), text: `${short(reach, 3)} m`, tone: 'green' })] : []),
        p('read', 'v', { is: short(Math.sqrt(2 * G * (H - h))), text: z('喷出的速度', 'speed of the jet'), unit: 'm/s', ask: true }), p('read', 'reach', { is: short(reach), text: z('落地的距离', 'it lands at'), unit: 'm' }), p('read', 'best', { is: 'H/2', text: z('喷得最远要开在', 'farthest from a hole at'), unit: 'm' }),
      ]
    },
  }),
  material<{ H0: number; Qr: number; Hr: number; lift: number; loss: number; speed: number }>({
    name: 'pump-point', title: ['泵和管路：工作点在交叉处', 'Where the pump and the pipe meet'], course: 'fluids, heat and materials',
    cue: /(?:离心|水)?泵.{0,12}(?:工作点|特性曲线|扬程|流量|调速|性能)|管路特性|扬程|工况点|pump (?:curve|characteristic|head|operating)|operating point.{0,10}pump|system curve/i,
    shows: 'the falling pump curve and the rising pipe curve: they cross at the only flow both agree on. Slow the pump or close the valve and the crossing slides',
    inputs: { H0: num(30, 0.1, 5000, ['零流量时的扬程', 'head at no flow'], { step: 1, unit: 'm' }), Qr: num(50, 0.001, 1e6, ['额定流量', 'rated flow'], { step: 5, unit: 'm³/h' }), Hr: num(22, 0.01, 5000, ['额定扬程', 'rated head'], { step: 1, unit: 'm' }), lift: num(8, 0, 5000, ['要提升的高度', 'height to lift'], { step: 1, unit: 'm' }), loss: num(8, 0.01, 5000, ['额定流量下管路损失', 'pipe loss at rated flow'], { step: 1, unit: 'm' }), speed: num(1, 0.4, 1.2, ['转速是额定的几倍', 'speed ÷ rated'], { step: 0.05, opt: true }) },
    check: ({ H0, Hr, lift, speed }) => (Hr >= H0 ? 'the rated head lies below the head at no flow' : H0 * speed * speed <= lift ? 'at this speed the pump cannot even lift the water' : undefined),
    parts: ({ H0, Qr, Hr, lift, loss, speed }, z) => {
      const k = (H0 - Hr) / Qr ** 2, s = loss / Qr ** 2, top = H0 * speed * speed, Q = Math.sqrt((top - lift) / (k + s)), H = lift + s * Q * Q, W = neat(Math.max(Math.sqrt(H0 / k), Q) * 1.05), T = neat(Math.max(H0, top) * 1.25), end = (h0: number): number => Math.min(W, Math.sqrt(h0 / k))
      return [
        p('axes', 'plane', { x: [0, W], y: [0, T], xLabel: 'm³/h', yLabel: 'm' }), ...(speed === 1 ? [] : [p('curve', 'full', { y: `H0-${k}*x^2`, from: 0, to: neat(end(H0)), tone: 'muted', dash: true })]), p('curve', 'pump', { y: `${top}-${k}*x^2`, from: 0, to: neat(end(top)), tone: 'blue', thick: true }), p('curve', 'pipe', { y: `lift+${s}*x^2`, from: 0, to: neat(Math.min(W, Math.sqrt((T * 0.96 - lift) / s))), tone: 'green', thick: true }), p('line', 'drop', { x: neat(Q), y: 0, x2: neat(Q), y2: neat(H), tone: 'muted', dash: true }), p('dot', 'point', { x: neat(Q), y: neat(H), tone: 'hot' }), p('text', 'np', { x: neat(W * 0.04), y: neat(top + T * 0.06), side: 'right', text: z('泵', 'pump'), tone: 'blue' }), p('text', 'ns', { x: neat(W * 0.04), y: neat(Math.max(T * 0.06, lift - T * 0.06)), side: 'right', text: z('管路', 'pipe'), tone: 'green' }),
        p('read', 'Q', { is: short(Q), text: z('流量', 'flow'), unit: 'm³/h', ask: true }), p('read', 'H', { is: short(H), text: z('扬程', 'head'), unit: 'm' }), p('read', 'P', { is: short(1000 * G * Q / 3600 * H / 1000), text: z('给水的功率', 'power given to the water'), unit: 'kW' }),
      ]
    },
  }),
  material<{ H: number; l: number[]; d: number[]; rough: number }>({
    name: 'head-lines', title: ['水头线：能量一路是怎么用掉的', 'Energy and pressure lines along a pipe'], course: 'fluids, heat and materials',
    cue: /(?:总|测压管)水头线|水头损失|沿程(?:阻力|损失|水头)|局部(?:阻力|损失|水头)|(?:energy|hydraulic) grade line|head loss|(?:darcy|friction) (?:factor|loss)|minor loss/i,
    shows: 'a tank emptying through a row of pipes with the energy line sloping down and dropping at every change of width, and the pressure line below it by the speed head',
    inputs: { H: num(10, 0.01, 5000, ['水箱水面高出管子', 'water above the pipe'], { step: 1, unit: 'm' }), l: { value: [30, 20, 25], most: 5, is: 'pipe lengths in m' }, d: { value: [150, 250, 120], most: 5, is: 'pipe diameters in mm' }, rough: num(0.025, 0.001, 0.2, ['沿程阻力系数 λ', 'friction factor'], { step: 0.005, opt: true }) },
    check: ({ l, d }) => (l.length !== d.length ? 'give each pipe a length and a diameter' : [...l, ...d].some((v) => v <= 0) ? 'sizes are positive' : Math.min(...l) / l.reduce((a, b) => a + b, 0) < 0.05 ? 'one pipe is too short beside the others' : undefined),
    parts: ({ H, l, d, rough }, z) => {
      const got = heads(H, l, d, rough), L = l.reduce((a, b) => a + b, 0), k = 8 / L, low = Math.min(0, ...got.press.map(([, y]) => y)), s = 3.4 / (H - low), base = neat(-low * s), D = Math.max(...d), x = (v: number): number => neat(v * k), y = (v: number): number => neat(base + v * s), r = (i: number): number => neat(0.12 + 0.28 * d[i]! / D), from = l.map((_, i) => l.slice(0, i).reduce((a, b) => a + b, 0))
      return [
        p('space', 'sheet', { x: [-2.3, 8.5], y: [Math.min(-0.75, neat(base - 0.75)), neat(y(H) + 0.5)] }), p('box', 'tank', { x: -0.95, y: neat((base - 0.4 + y(H)) / 2), w: 1.9, h: neat(y(H) - base + 0.4), square: true, fill: true, tone: 'blue' }), ...l.map((v, i) => p('box', `p${i}`, { x: neat((from[i]! + v / 2) * k), y: base, w: neat(v * k), h: neat(r(i) * 2), square: true, fill: true, tone: 'blue' })), p('line', 'still', { x: 0, y: y(H), x2: 8.2, y2: y(H), tone: 'muted', dash: true }),
        p('poly', 'total', { points: pts(got.total.map(([a, b]) => [x(a), y(b)])), open: true, tone: 'hot', thick: true }), p('poly', 'press', { points: pts(got.press.map(([a, b]) => [x(a), y(b)])), open: true, tone: 'green', thick: true }), p('text', 'say', { x: 4, y: neat(y(H) + 0.08), side: 'above', text: z('橙：总水头　绿：测压管水头', 'orange: energy line, green: pressure line'), tone: 'ink' }), p('read', 'Q', { is: short(got.Q * 1000), text: z('流量', 'flow'), unit: 'L/s', ask: true }), p('read', 'v', { is: short(got.v.at(-1)!), text: z('出口流速', 'speed at the outlet'), unit: 'm/s' }), p('read', 'loss', { is: short(got.total[0]![1] - got.total.at(-1)![1]), text: z('一路损失的水头', 'head lost on the way'), unit: 'm' }),
      ]
    },
  }),
  material<{ D: number; v: number; nu: number }>({
    name: 'pipe-speeds', title: ['层流和湍流：管子里谁流得快', 'Laminar and turbulent flow in a pipe'], course: 'fluids, heat and materials',
    cue: /层流|湍流|紊流|雷诺数|(?:管|圆管).{0,8}(?:流速分布|速度分布)|泊肃叶|laminar|turbulen|reynolds|velocity profile|poiseuille/i,
    shows: 'the speed arrows across a pipe: a pointed parabola when the flow is calm, a flat blunt front when it is turbulent. The Reynolds number decides; change width, speed or liquid',
    inputs: { D: num(20, 0.01, 10000, ['管径', 'pipe diameter'], { step: 1, unit: 'mm' }), v: num(0.08, 0.00001, 100, ['平均流速', 'mean speed'], { step: 0.01, unit: 'm/s' }), nu: num(1, 0.01, 1e5, ['运动黏度（水约 1）', 'kinematic viscosity (water about 1)'], { step: 0.5, unit: 'mm²/s' }) },
    parts: ({ D, v, nu }, z) => {
      const Re = v * D / nu * 1000, calm = Re < 2300, wild = Re > 4000, shape = (r: number): number => (calm ? 2 * (1 - r * r) : 1.224 * Math.max(0, 1 - Math.abs(r)) ** (1 / 7)), k = 2, lines = range(9).map((i) => (i - 4) / 4.6)
      return [
        p('space', 'sheet', { x: [-4.3, 4.6], y: [-1.75, 1.75] }), p('box', 'pipe', { x: 0, y: 0, w: 8.2, h: 2.6, square: true, fill: true, tone: 'blue' }), ...[1.3, -1.3].map((y) => p('line', `w${y}`, { x: -4.1, y, x2: 4.1, y2: y, tone: 'ink', thick: true })), p('line', 'start', { x: -2.4, y: -1.3, x2: -2.4, y2: 1.3, tone: 'muted' }), p('poly', 'front', { points: pts(range(81).map((i): XY => { const r = -1 + i / 40; return [-2.4 + k * shape(r), r * 1.3] })), open: true, tone: 'hot', thick: true }), ...lines.map((r, i) => p('arrow', `a${i}`, { x: -2.4, y: neat(r * 1.3), x2: neat(-2.4 + k * shape(r)), y2: neat(r * 1.3), tone: 'hot', thin: true })),
        p('read', 'Re', { is: short(Re), text: z('雷诺数', 'Reynolds number'), ask: true }), p('read', 'state', { is: calm ? 0 : wild ? 2 : 1, text: z('这是', 'the flow is'), options: z('层流|过渡，说不准|湍流', 'laminar|in between|turbulent').split('|') }), p('read', 'top', { is: short(v * shape(0)), text: z('中心流速', 'speed in the middle'), unit: 'm/s' }), ...(calm || wild ? [p('read', 'f', { is: short(calm ? 64 / Re : 0.3164 / Re ** 0.25), text: z('沿程阻力系数（光滑管）', 'friction factor, smooth pipe') })] : []),
      ]
    },
  }),
  material<{ U: number; nu: number; L: number; x: number }>({
    name: 'boundary-layer', title: ['边界层：贴着板的那一层慢下来', 'The boundary layer on a plate'], course: 'fluids, heat and materials',
    cue: /边界层|(?:附面|黏性底)层|平板.{0,8}(?:绕流|层流|阻力)|boundary layer|flat plate flow|blasius/i,
    shows: 'a plate in a stream with the slow layer growing along it, thicker and suddenly steeper where it turns turbulent, and the speeds inside it at the place you drag to',
    inputs: { U: num(10, 0.001, 300, ['来流速度', 'stream speed'], { step: 1, unit: 'm/s' }), nu: num(15, 0.01, 1e5, ['运动黏度（空气约 15，水约 1）', 'kinematic viscosity (air 15, water 1)'], { step: 1, unit: 'mm²/s' }), L: num(1.5, 0.001, 1000, ['板长', 'plate length'], { step: 0.1, unit: 'm' }), x: num(0.5, 0.0001, 1000, ['看哪里', 'look at'], { step: 0.05, unit: 'm' }) },
    check: ({ L, x }) => (x > L ? 'that place lies beyond the plate' : undefined),
    parts: ({ U, nu, L, x }, z) => {
      const Re = (s: number): number => U * s / (nu * 1e-6), turn = 5e5 * nu * 1e-6 / U, thick = (s: number): number => (s <= 0 ? 0 : s <= turn ? 5 * s / Math.sqrt(Re(s)) : 0.37 * s / Re(s) ** 0.2) * 1000, calm = x <= turn, here = thick(x), T = neat(Math.max(...range(101).map((i) => thick(L * i / 100))) * 1.45), f = (e: number): number => (calm ? 1.5 * e - 0.5 * e ** 3 : e ** (1 / 7)), w = L * 0.13, xs = [...range(101).map((i) => L * i / 100), ...(turn < L ? [turn, turn * 1.0001] : [])].sort((a, b) => a - b)
      return [
        p('axes', 'plane', { x: [0, neat(L * 1.16)], y: [0, T], xLabel: 'm', yLabel: 'mm' }), p('poly', 'layer', { points: [...through(xs.map((s) => [s, thick(s)] as const)), `${L},0`], fill: true, tone: 'blue' }), ...range(5, 1).map((i) => p('arrow', `a${i}`, { x, y: neat(here * i / 5), x2: neat(x + w * f(i / 5)), y2: neat(here * i / 5), tone: 'hot' })), p('poly', 'shape', { points: through(range(31).map((i) => [x + w * f(i / 30), here * i / 30] as const)), open: true, tone: 'hot', thick: true }), p('line', 'line', { x, y: 0, x2: x, y2: neat(here), tone: 'muted' }), p('dot', 'grip', { x: 'x', y: 0, tone: 'hot', hollow: true, move: ['x'] }), ...(turn < L * 0.97 ? [p('line', 'turn', { x: neat(turn), y: 0, x2: neat(turn), y2: neat(T * 0.8), tone: 'muted', dash: true }), p('text', 'nt', { x: neat(turn), y: neat(T * 0.82), side: 'above', text: z('转成湍流', 'turns turbulent'), tone: 'muted' })] : []),
        p('read', 'thick', { is: short(here, 3), text: z('这里边界层厚', 'thickness here'), unit: 'mm', ask: true }), p('read', 'Re', { is: short(Re(x), 3), text: z('这里的雷诺数', 'Reynolds number here') }), p('read', 'kind', { is: calm ? 0 : 1, text: z('这里是', 'here it is'), options: z('层流|湍流', 'laminar|turbulent').split('|') }),
      ]
    },
  }),
  material<{ top: number; L: number; angle: number; width: number }>({
    name: 'gate-force', title: ['闸门上的水压力：合力压在哪', 'Water pressure on a gate'], course: 'fluids, heat and materials',
    cue: /静水(?:总)?压力|压力中心|闸门|(?:水|液体).{0,8}(?:平板|平面|斜面).{0,8}(?:压力|作用点)|hydrostatic (?:force|pressure)|cent(?:er|re) of pressure|sluice gate|dam gate/i,
    shows: 'a gate under water with the pressure growing with depth, drawn at right angles to it, and the single force it adds up to, always below the middle of the gate',
    inputs: { top: num(1, 0, 1000, ['上沿在水下多深', 'depth of the upper edge'], { step: 0.5, unit: 'm' }), L: num(3, 0.01, 1000, ['闸门长', 'length of the gate'], { step: 0.5, unit: 'm' }), angle: num(90, 10, 90, ['和水平面的夹角', 'angle from horizontal'], { step: 5, unit: '°' }), width: num(2, 0.001, 1000, ['闸门宽', 'width of the gate'], { step: 0.5, unit: 'm', opt: true, unsaid: NONE }) },
    parts: ({ top, L, angle, width }, z) => {
      const a = angle * Math.PI / 180, [C, S] = [Math.cos(a), Math.sin(a)], low = top + L * S, mid = top + L * S / 2, F = 1000 * G * mid * L * (width || 1), yc = mid / S, yd = yc + L * L / 12 / yc, s = yd - top / S, k = 4 / low, at = (t: number): XY => [t * C * k, -(top + t * S) * k], push = (t: number): number => (top + t * S) / low * 1.7, out = (t: number, d: number): XY => { const [x, y] = at(t); return [x - S * d, y - C * d] }, tip = out(s, 2.35), D = at(s)
      return [
        p('space', 'sheet', { x: [-3.6, neat(Math.max(0.9, L * C * k + 0.7))], y: [-4.9, 0.75] }), p('line', 'level', { x: -3.4, y: 0, x2: neat(Math.max(0.5, L * C * k + 0.5)), y2: 0, tone: 'blue', thick: true }), ...range(3).map((i) => p('line', `s${i}`, { x: neat(-3 + i * 0.08), y: neat(-0.14 - i * 0.12), x2: neat(-2.55 - i * 0.08), y2: neat(-0.14 - i * 0.12), tone: 'blue', thin: true })), p('poly', 'load', { points: pts([at(0), out(0, push(0)), out(L, push(L)), at(L)]), fill: true, tone: 'blue' }), ...range(5).map((i) => { const t = L * (i + 0.5) / 5, [x, y] = out(t, push(t)), [u, v] = at(t); return p('arrow', `a${i}`, { x: neat(x), y: neat(y), x2: neat(u), y2: neat(v), tone: 'blue', thin: true }) }),
        p('line', 'gate', { x: neat(at(0)[0]), y: neat(at(0)[1]), x2: neat(at(L)[0]), y2: neat(at(L)[1]), tone: 'ink', thick: true }), p('dot', 'mid', { x: neat(at(L / 2)[0]), y: neat(at(L / 2)[1]), tone: 'green' }), p('arrow', 'F', { x: neat(tip[0]), y: neat(tip[1]), x2: neat(D[0]), y2: neat(D[1]), tone: 'hot', thick: true }), p('text', 'nF', { x: neat(tip[0] - 0.1), y: neat(tip[1]), side: 'left', text: 'F', tone: 'hot' }),
        p('read', 'F', { is: short(F / 1000), text: has(width) ? z('合力', 'total force') : z('每 1 m 宽上的合力', 'force on each metre of width'), unit: 'kN', ask: true }), p('read', 's', { is: short(s), text: z('作用点离上沿（沿闸门量）', 'acts below the upper edge, along the gate'), unit: 'm' }), p('read', 'gap', { is: short(s - L / 2), text: z('比闸门正中低', 'below the middle by'), unit: 'm' }),
      ]
    },
  }),
  material<{ thick: number[]; k: number[]; hot: number; cold: number; h1: number; h2: number }>({
    name: 'layered-wall', title: ['多层墙导热：温度主要降在哪一层', 'Heat through a layered wall'], course: 'fluids, heat and materials',
    cue: /(?:多层|平)壁.{0,6}(?:导热|传热)|(?:导热|保温|隔热).{0,10}(?:墙|层|热阻)|热阻|傅里叶(?:导热)?定律|(?:导热|传热)系数|thermal (?:resistance|conductivity)|heat (?:conduction|transfer).{0,14}wall|insulat|fourier'?s law/i,
    shows: 'the layers side by side to scale with the temperature running through them: a good insulator takes a steep drop, a good conductor hardly any. The heat flow is the same everywhere',
    inputs: { thick: { value: [240, 50, 15], most: 6, is: 'layer thicknesses in mm from the hot side' }, k: { value: [0.8, 0.04, 0.7], most: 6, is: 'their conductivities in W/(m·K)' }, hot: num(20, -270, 3000, ['热的一侧', 'hot side'], { step: 5, unit: '°C' }), cold: num(-10, -270, 3000, ['冷的一侧', 'cold side'], { step: 5, unit: '°C' }), h1: num(0, 0, 1e5, ['热侧表面换热系数（0＝直接给壁温）', 'film coefficient, hot side (0 = wall temperature given)'], { step: 1, unit: 'W/(m²·K)', opt: true }), h2: num(0, 0, 1e5, ['冷侧表面换热系数', 'film coefficient, cold side'], { step: 1, unit: 'W/(m²·K)', opt: true }) },
    check: ({ thick, k, hot, cold }) => (thick.length !== k.length ? 'give each layer a thickness and a conductivity' : [...thick, ...k].some((v) => v <= 0) ? 'thicknesses and conductivities are positive' : hot <= cold ? 'the hot side has to be hotter' : Math.min(...thick) / thick.reduce((a, b) => a + b, 0) < 0.01 ? 'one layer is too thin to see beside the others' : undefined),
    parts: ({ thick, k, hot, cold, h1, h2 }, z) => {
      const R = thick.map((d, i) => d / 1000 / k[i]!), ends = [h1 ? 1 / h1 : 0, h2 ? 1 / h2 : 0], all = R.reduce((a, b) => a + b, 0) + ends[0]! + ends[1]!, q = (hot - cold) / all, W = thick.reduce((a, b) => a + b, 0), x = thick.map((_, i) => thick.slice(0, i).reduce((a, b) => a + b, 0)), T: number[] = [hot - q * ends[0]!], air = W * 0.16, tones = ['hot', 'green', 'muted', 'violet', 'blue', 'ink']
      R.forEach((r) => T.push(T.at(-1)! - q * r)); const pad = (hot - cold) * 0.18, [lo, hi] = [cold - pad, hot + pad * 1.3], worst = R.indexOf(Math.max(...R))
      return [
        p('axes', 'plane', { x: [neat(h1 ? -air : 0), neat(W + (h2 ? air : W * 0.04))], y: [neat(lo), neat(hi)], xLabel: 'mm', yLabel: '°C' }), ...thick.map((d, i) => p('poly', `w${i}`, { points: pts([[x[i]!, lo], [x[i]! + d, lo], [x[i]! + d, hi], [x[i]!, hi]]), fill: true, thin: true, tone: tones[i]! })), p('poly', 'T', { points: pts([...(h1 ? [[-air, hot], [-air * 0.45, hot]] as XY[] : []), ...T.map((t, i): XY => [i < x.length ? x[i]! : W, t]), ...(h2 ? [[W + air * 0.45, cold], [W + air, cold]] as XY[] : [])]), open: true, tone: 'ink', thick: true }), ...T.map((t, i) => p('dot', `t${i}`, { x: neat(i < x.length ? x[i]! : W), y: neat(t), tone: 'ink' })),
        p('read', 'q', { is: short(q), text: z('每平方米流过的热', 'heat through each m²'), unit: 'W/m²', ask: true }), p('read', 'worst', { is: short(R[worst]! / all * 100, 3), text: z(`第 ${worst + 1} 层挡住了`, `layer ${worst + 1} holds back`), unit: '%' }), p('read', 'U', { is: short(1 / all), text: z('传热系数', 'overall coefficient'), unit: 'W/(m²·K)' }), ...(T.length > 2 ? [p('read', 'T1', { is: short(T[1]!), text: z('第 1、2 层之间', 'between layers 1 and 2'), unit: '°C' })] : []),
      ]
    },
  }),
  material<{ how: string; Th1: number; Th2: number; Tc1: number; Tc2: number }>({
    name: 'heat-exchanger', title: ['换热器：顺流和逆流的温差', 'Parallel and counter flow'], course: 'fluids, heat and materials',
    cue: /换热器|(?:顺|逆)流.{0,10}(?:换热|温差|传热)|对数平均温差|heat exchanger|(?:counter|parallel)[- ]?flow|log(?:arithmic)?[- ]mean temperature|\bLMTD\b/i,
    shows: 'both liquids along the exchanger with the gap between them: side by side the gap shrinks fast, against each other it stays even, so the same surface carries more heat',
    inputs: { how: { value: 'counter', pick: ['counter', 'parallel'] }, Th1: num(90, -200, 3000, ['热的进口', 'hot side in'], { step: 5, unit: '°C' }), Th2: num(50, -200, 3000, ['热的出口', 'hot side out'], { step: 5, unit: '°C' }), Tc1: num(20, -200, 3000, ['冷的进口', 'cold side in'], { step: 5, unit: '°C' }), Tc2: num(40, -200, 3000, ['冷的出口', 'cold side out'], { step: 5, unit: '°C' }) },
    check: ({ how, Th1, Th2, Tc1, Tc2 }) => (Th2 >= Th1 || Tc2 <= Tc1 ? 'the hot side has to cool down and the cold side to warm up' : how === 'parallel' ? (Th2 <= Tc2 ? 'side by side the cold side can never end warmer than the hot side leaves' : undefined) : Th1 <= Tc2 || Th2 <= Tc1 ? 'the cold side would be warmer than the hot side' : undefined),
    parts: ({ how, Th1, Th2, Tc1, Tc2 }, z) => {
      const counter = how === 'counter', [a, b] = counter ? [Th1 - Tc2, Th2 - Tc1] : [Th1 - Tc1, Th2 - Tc2], B = Math.log(a / b), mean = Math.abs(B) < 1e-6 ? a : (a - b) / B, part = (x: number): number => (Math.abs(B) < 1e-6 ? x : (1 - Math.exp(-B * x)) / (1 - Math.exp(-B))), hot = (x: number): number => Th1 + (Th2 - Th1) * part(x), cold = (x: number): number => (counter ? Tc2 + (Tc1 - Tc2) * part(x) : Tc1 + (Tc2 - Tc1) * part(x)), span = Th1 - Tc1, line = (f: (x: number) => number): string[] => through(range(61).map((i) => [i / 60, f(i / 60)] as const))
      return [
        p('axes', 'plane', { x: [-0.06, 1.06], y: [neat(Tc1 - span * 0.16), neat(Th1 + span * 0.2)], xLabel: '', yLabel: '°C' }), p('poly', 'gap', { points: [...line(hot), ...line(cold).reverse()], fill: true, thin: true, tone: 'green' }), p('poly', 'h', { points: line(hot), open: true, tone: 'hot', thick: true }), p('poly', 'c', { points: line(cold), open: true, tone: 'blue', thick: true }), p('arrow', 'ah', { x: 0.42, y: neat(hot(0.42) + span * 0.09), x2: 0.58, y2: neat(hot(0.58) + span * 0.09), tone: 'hot' }), p('arrow', 'ac', counter ? { x: 0.58, y: neat(cold(0.58) - span * 0.09), x2: 0.42, y2: neat(cold(0.42) - span * 0.09), tone: 'blue' } : { x: 0.42, y: neat(cold(0.42) - span * 0.09), x2: 0.58, y2: neat(cold(0.58) - span * 0.09), tone: 'blue' }),
        p('read', 'mean', { is: short(mean), text: z('对数平均温差', 'log-mean difference'), unit: 'K', ask: true }), p('read', 'left', { is: neat(a), text: z('左端温差', 'difference on the left'), unit: 'K' }), p('read', 'right', { is: neat(b), text: z('右端温差', 'on the right'), unit: 'K' }),
      ]
    },
  }),
  material<{ k: number; h: number; t: number; L: number; root: number; air: number }>({
    name: 'cooling-fin', title: ['散热片：越往尖上越凉', 'Temperature along a cooling fin'], course: 'fluids, heat and materials',
    cue: /(?:散热|翅|肋)片|肋(?:效率|壁)|(?:cooling|heat[- ]sink) fins?|fin (?:efficiency|temperature)|extended surface|heat ?sink/i,
    shows: 'one fin on a hot wall, the heat leaving it drawn as arrows that get shorter towards the tip, and the temperature curve: making it longer helps less and less',
    inputs: { k: num(200, 0.1, 5000, ['材料的导热系数', 'conductivity of the metal'], { step: 10, unit: 'W/(m·K)' }), h: num(25, 0.1, 1e5, ['表面换热系数', 'film coefficient'], { step: 5, unit: 'W/(m²·K)' }), t: num(1, 0.01, 100, ['厚', 'thickness'], { step: 0.1, unit: 'mm' }), L: num(40, 0.1, 2000, ['长', 'length'], { step: 5, unit: 'mm' }), root: num(80, -200, 3000, ['根部温度', 'temperature at the wall'], { step: 5, unit: '°C' }), air: num(25, -200, 3000, ['空气温度', 'air temperature'], { step: 1, unit: '°C' }) },
    check: ({ root, air }) => (root <= air ? 'the wall has to be hotter than the air' : undefined),
    parts: ({ k, h, t, L, root, air }, z) => {
      const m = Math.sqrt(2 * h / (k * t / 1000)), mL = m * L / 1000, f = (u: number): number => Math.exp(mL * (1 - u) - mL) * (1 + Math.exp(-2 * mL * (1 - u))) / (1 + Math.exp(-2 * mL)), T = (u: number): number => air + (root - air) * f(u), eff = Math.tanh(mL) / mL
      return [
        p('space', 'fin', { x: [-1.1, 5.3], y: [-2.1, 2.1] }), p('box', 'wall', { x: -0.45, y: 0, w: 0.9, h: 3.4, square: true, fill: true, tone: 'hot', in: 'fin' }), p('box', 'body', { x: 2.5, y: 0, w: 5, h: 0.5, square: true, fill: true, tone: 'hot', in: 'fin' }), ...range(8).flatMap((i) => { const u = (i + 0.6) / 8, s = 1.3 * f(u); return s < 0.12 ? [] : [1, -1].map((d) => p('arrow', `a${i}_${d}`, { x: neat(u * 5), y: d * 0.3, x2: neat(u * 5), y2: neat(d * (0.3 + s)), tone: 'hot', in: 'fin' })) }),
        p('axes', 'plane', { x: [0, neat(L * 1.05)], y: [neat(air - (root - air) * 0.12), neat(root + (root - air) * 0.15)], xLabel: 'mm', yLabel: '°C' }), p('poly', 'T', { points: through(range(61).map((i) => [L * i / 60, T(i / 60)] as const)), open: true, tone: 'hot', thick: true, in: 'plane' }), p('line', 'air', { x: 0, y: 'air', x2: 'L', y2: 'air', tone: 'blue', dash: true, in: 'plane' }),
        p('read', 'tip', { is: short(T(1)), text: z('尖端温度', 'temperature at the tip'), unit: '°C', ask: true }), p('read', 'eff', { is: short(eff * 100, 3), text: z('肋效率', 'fin efficiency'), unit: '%' }), p('read', 'q', { is: short(2 * h * (L / 1000) * (root - air) * eff), text: z('每米宽散走', 'heat per metre of width'), unit: 'W' }),
      ]
    },
  }),
  material<{ start: number; air: number; t1: number; T1: number; t: number }>({
    name: 'cooling-down', title: ['放凉：越接近室温凉得越慢', "Newton's law of cooling"], course: 'fluids, heat and materials',
    cue: /牛顿冷却|(?:冷却|放凉|降温)(?:定律|规律|曲线|过程)|(?:咖啡|茶|水|尸体).{0,10}(?:变凉|冷却|放凉|体温)|集总参数|(?:newton'?s )?law of cooling|cool(?:s|ing) down|lumped capacitance/i,
    shows: 'temperature against time falling towards the room temperature: steep at first, then ever slower. Two measured points fix the curve; drag the time',
    inputs: { start: num(90, -270, 5000, ['开始温度', 'temperature at the start'], { step: 5, unit: '°C' }), air: num(20, -270, 5000, ['环境温度', 'room temperature'], { step: 1, unit: '°C' }), t1: num(10, 0.0001, 1e6, ['量到的时间', 'measured after'], { step: 1, unit: 'min' }), T1: num(60, -270, 5000, ['那时的温度', 'temperature then'], { step: 1, unit: '°C' }), t: num(20, 0, 1e6, ['现在', 'now'], { step: 1, unit: 'min' }) },
    check: ({ start, air, T1 }) => ((start - air) * (T1 - air) <= 0 || Math.abs(T1 - air) >= Math.abs(start - air) ? 'the measured temperature has to lie between the start and the room' : undefined),
    parts: ({ start, air, t1, T1, t }, z) => {
      const k = Math.log((start - air) / (T1 - air)) / t1, T = (s: number): number => air + (start - air) * Math.exp(-k * s), W = neat(Math.max(4 / k, t * 1.15, t1 * 1.5)), [lo, hi] = [Math.min(start, air), Math.max(start, air)], pad = (hi - lo) * 0.14
      return [
        p('axes', 'plane', { x: [0, W], y: [neat(lo - pad), neat(hi + pad)], xLabel: 'min', yLabel: '°C' }), p('line', 'room', { x: 0, y: 'air', x2: W, y2: 'air', tone: 'blue', dash: true }), p('poly', 'T', { points: through(range(121).map((i) => [W * i / 120, T(W * i / 120)] as const)), open: true, tone: 'hot', thick: true }), p('dot', 'seen', { x: 't1', y: 'T1', tone: 'ink' }), p('dot', 'now', { x: 't', y: neat(T(t)), tone: 'hot', hollow: true, move: ['t'] }),
        p('read', 'T', { is: short(T(t)), text: z('现在', 'now'), unit: '°C', ask: true }), p('read', 'half', { is: short(Math.LN2 / k), text: z('温差减半要', 'the gap halves every'), unit: 'min' }), p('read', 'rate', { is: short(Math.abs(k * (T(t) - air)), 3), text: z('此刻每分钟变', 'changing now by'), unit: 'K/min' }),
      ]
    },
  }),
]
