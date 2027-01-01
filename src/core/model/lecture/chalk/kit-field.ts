/** 电磁学：几个电荷合起来的场、板间偏转、磁场里转圈、切割磁感线、线圈转出交流电、变压器、电源和外电路、球里球外的场、直导线周围的磁场。 */
import { neat, num, p, range } from './kit-parts'
import { type Material,material } from './kit-types'
import type { Part } from './types'

/** 磁场朝里画叉，朝外画点。细的，当衬底。 */
const fieldInto = (xs: readonly number[], ys: readonly number[], out: boolean, s = 0.1): Part[] => (out
  ? xs.flatMap((x, i) => ys.map((y, j) => p('circle', `b${i}_${j}`, { x, y, r: s * 0.5, tone: 'muted', fill: true })))
  : xs.flatMap((x, i) => ys.flatMap((y, j) => [p('line', `b${i}_${j}`, { x: x - s, y: y - s, x2: x + s, y2: y + s, tone: 'muted', thin: true }), p('line', `d${i}_${j}`, { x: x - s, y: y + s, x2: x + s, y2: y - s, tone: 'muted', thin: true })])))
const evenly = (from: number, to: number, n: number): number[] => range(n).map((i) => neat(from + (to - from) * (i + 0.5) / n))

export const FIELD: readonly Material[] = [
  material<{ q: number[]; x: number[]; y: number[]; px: number; py: number }>({
    name: 'charges-add', title: ['几个电荷合起来的电场', 'Electric field of several charges'], course: 'electromagnetism',
    cue: /(?:电场|场强)(?:的)?叠加|点电荷.{0,14}(?:场强|电场|合)|合场强|电偶极|库仑(?:定律|力)|superposition.{0,16}(?:field|charge)|field (?:of|from|due to) (?:two|several|the) (?:point )?charges|electric dipole|coulomb'?s? law/i,
    shows: 'the field each charge alone makes at the point P, pointing away from + and towards −, then their sum. Drag P',
    inputs: { q: { value: [4, -4], most: 4, is: 'charges in nC' }, x: { value: [-3, 3], most: 4, is: 'their x in cm' }, y: { value: [0, 0], most: 4, is: 'their y in cm' }, px: num(0, -12, 12, ['P 的横坐标', 'x of P'], { step: 0.5, unit: 'cm' }), py: num(3, -12, 12, ['P 的纵坐标', 'y of P'], { step: 0.5, unit: 'cm' }) }, end: 2,
    check: ({ q, x, y, px, py }) => (q.length !== x.length || q.length !== y.length ? 'q, x and y need the same number of entries' : q.some((_, i) => Math.hypot(x[i]! - px, y[i]! - py) < 0.3) ? 'P lies on a charge' : q.every((v) => v === 0) ? 'give at least one charge that is not zero' : undefined),
    parts: ({ q, x, y, px, py }, z) => {
      const reach = Math.max(3.4, ...x.map(Math.abs), ...y.map(Math.abs), Math.abs(px), Math.abs(py)) * 1.15, each = q.map((v, i) => { const [dx, dy] = [px - x[i]!, py - y[i]!], r = Math.hypot(dx, dy), E = 90000 * v / (r * r); return [E * dx / r, E * dy / r] as const })
      const sum = each.reduce(([a, b], [c, d]) => [a + c, b + d] as const, [0, 0] as const), total = Math.hypot(...sum), way = (v: readonly [number, number]): number => neat(Math.atan2(v[1], v[0]) * 180 / Math.PI), word = (v: number): string => (v >= 1000 ? `{${neat(v / 1000)}} kN/C` : `{${neat(v)}} N/C`), none = total < 1e-6 * Math.max(...each.map((v) => Math.hypot(...v)))
      const kx = reach / 3.4
      return [
        p('space', 'sheet', { x: [-reach, reach], y: [Math.min(-1.2 * kx, Math.min(...y, py) - 1.3 * kx), Math.max(1.2 * kx, Math.max(...y, py) + 1.3 * kx)] }),
        ...q.flatMap((v, i) => [p('circle', `q${i}`, { x: x[i]!, y: y[i]!, r: 0.3 * kx, tone: v < 0 ? 'blue' : 'hot', fill: true }), p('text', `s${i}`, { x: x[i]!, y: y[i]!, text: v < 0 ? '−' : '+', tone: v < 0 ? 'blue' : 'hot' }), p('text', `n${i}`, { x: x[i]!, y: y[i]! - 0.34 * kx, side: 'below', text: `${String(v).replace('-', '−')} nC`, tone: 'ink' })]),
        ...each.flatMap((v, i) => (Math.hypot(...v) < 1e-9 ? [] : [p('line', `r${i}`, { x: x[i]!, y: y[i]!, x2: 'px', y2: 'py', tone: 'muted', thin: true, show: 1 }), p('force', `E${i}`, { x: 'px', y: 'py', size: neat(Math.hypot(...v)), angle: way(v), text: `E_${i + 1}`, tone: q[i]! < 0 ? 'blue' : 'hot', dash: true, show: 1 })])),
        ...(none ? [] : [p('force', 'E', { x: 'px', y: 'py', size: neat(total), angle: way(sum), text: 'E = ' + word(total), tone: 'green', show: 2 })]),
        p('dot', 'P', { x: 'px', y: 'py', text: 'P', tone: 'ink', hollow: true, move: ['px', 'py'] }),
        p('read', 'E', { is: none ? 0 : neat(total), text: z('P 点的合场强', 'field at P'), unit: 'N/C', show: 2, ask: true }), ...(none ? [] : [p('read', 'way', { is: way(sum), text: z('和 x 轴的夹角', 'angle from the x-axis'), unit: '°', show: 2 })]),
      ]
    },
  }),
  material<{ U1: number; U2: number; L: number; d: number; D: number; charge: string }>({
    name: 'plates-bend', title: ['带电粒子在两板间偏转', 'A charged particle bent between plates'], course: 'electromagnetism',
    cue: /(?:粒子|电子|质子).{0,16}偏转|偏转(?:电场|电压|极板|位移|角)|平行(?:板|极板).{0,16}(?:飞|射|偏)|示波(?:管|器)的?原理|类平抛|deflect(?:ion|ed|ing).{0,24}(?:plate|electron|field|particle)|cathode ray|parallel plates.{0,24}(?:enter|particle|electron)/i,
    shows: 'a parabola between the plates, a straight line after them, and the way back: the line seems to come from the middle of the plates. y = U₂L²/(4dU₁)',
    inputs: { U1: num(1000, 10, 1e6, ['加速电压 U₁', 'accelerating U₁'], { step: 50, unit: 'V', is: 'given a speed instead: m·v²/(2q)' }), U2: num(100, 0, 1e6, ['偏转电压 U₂', 'deflecting U₂'], { step: 10, unit: 'V' }), L: num(5, 0.5, 100, ['板长 L', 'plate length L'], { step: 0.5, unit: 'cm' }), d: num(2, 0.1, 50, ['板距 d', 'gap d'], { step: 0.1, unit: 'cm' }), D: num(6, 0, 200, ['板到屏', 'plates to screen'], { step: 0.5, unit: 'cm', opt: true, unsaid: 0 }), charge: { value: 'negative', pick: ['negative', 'positive'], opt: true, is: 'the upper plate is +' } }, end: 2,
    parts: ({ U1, U2, L, d, D, charge }, z) => {
      const s = charge === 'negative' ? 1 : -1, y = U2 * L * L / (4 * d * U1), tan = U2 * L / (2 * d * U1), stuck = y > d / 2 + 1e-9, end = stuck ? L * Math.sqrt(d / 2 / y) : L, screen = D > 0 && !stuck, Y = y + D * tan, right = stuck || !screen ? L * 1.35 : L + D, top = Math.max(d / 2 * 1.5, screen ? Y * 1.2 : 0), u = (right + L * 0.3) / 10
      return [
        p('axes', 'plane', { x: [-L * 0.3, right + u * 1.2], y: [-(s > 0 ? d * 0.95 : Math.max(d * 0.95, top)), s > 0 ? Math.max(d * 0.95, top) : d * 0.95], xLabel: '', yLabel: '', bare: 'x' }),
        p('line', 'up', { x: 0, y: 'd/2', x2: 'L', y2: 'd/2', tone: 'hot', thick: true }), p('line', 'down', { x: 0, y: '-d/2', x2: 'L', y2: '-d/2', tone: 'blue', thick: true }), p('text', 'plus', { x: 'L*0.12', y: 'd/2', side: 'above', text: '+ + +', tone: 'hot' }), p('text', 'minus', { x: 'L*0.12', y: '-d/2', side: 'below', text: '− − −', tone: 'blue' }),
        ...[0.3, 0.55, 0.8].map((k, i) => p('arrow', `E${i}`, { x: `L*${k}`, y: 'd*0.42', x2: `L*${k}`, y2: '-d*0.42', tone: 'muted', thin: true })),
        p('arrow', 'in', { x: -L * 0.28, y: 0, x2: -L * 0.02, y2: 0, text: 'v_0', tone: 'ink' }), p('line', 'straight', { x: 0, y: 0, x2: right, y2: 0, tone: 'muted', dash: true, thin: true }),
        p('curve', 'bend', { y: `${s}*U2*x^2/(4*d*U1)`, from: 0, to: neat(end), tone: 'violet', thick: true, show: 1 }),
        ...(stuck ? [p('text', 'hit', { x: neat(end), y: s * d / 2, side: s > 0 ? 'below' : 'above', text: z('打在板上了', 'it hits the plate'), tone: 'hot', show: 1 })]
          : [p('dim', 'y', { x: 'L', y: 0, x2: 'L', y2: `${s}*U2*L^2/(4*d*U1)`, text: 'y', tone: 'ink', show: 1 }),
            ...(screen ? [p('curve', 'after', { y: `${s}*(U2*L^2/(4*d*U1)+(x-L)*U2*L/(2*d*U1))`, from: 'L', to: 'L+D', tone: 'violet', thick: true, show: 2 }), p('curve', 'back', { y: `${s}*(x-L/2)*U2*L/(2*d*U1)`, from: 'L/2', to: 'L', tone: 'green', dash: true, show: 2 }), p('dot', 'middle', { x: 'L/2', y: 0, text: z('板的正中', 'middle'), side: s > 0 ? 'below' : 'above', tone: 'green', show: 2 }), p('line', 'screen', { x: 'L+D', y: -top * (s > 0 ? 0.2 : 1), x2: 'L+D', y2: top * (s > 0 ? 1 : 0.2), tone: 'ink', thick: true }), p('dot', 'spot', { x: 'L+D', y: neat(s * Y), tone: 'hot', show: 2 })] : [])]),
        ...(stuck ? [p('read', 'far', { is: neat(end), text: z('飞进去多远打到板', 'distance before it hits'), unit: 'cm', show: 1, ask: true })]
          : [p('read', 'y', { is: 'U2*L^2/(4*d*U1)', text: z('出板时偏了 y', 'shift y on leaving'), unit: 'cm', show: 1, ask: true }), p('read', 'tan', { is: 'U2*L/(2*d*U1)', text: 'tan θ', show: 1 }), ...(screen ? [p('read', 'Y', { is: neat(Y), text: z('屏上偏了 Y', 'shift on the screen Y'), unit: 'cm', show: 2 })] : [])]),
      ]
    },
  }),
  material<{ r: number; angle: number; charge: string; field: string }>({
    name: 'field-edge-orbit', title: ['带电粒子从边界射进磁场', 'A charge entering a magnetic field'], course: 'electromagnetism',
    cue: /磁场.{0,22}(?:圆周|轨迹|圆心|半径|射入|射出|偏转)|洛伦兹力.{0,16}(?:圆周|半径|轨迹)|(?:粒子|电子|质子).{0,16}磁场|回旋(?:半径|周期)|magnetic field.{0,30}(?:circle|circular|radius|orbit|path)|lorentz force.{0,20}(?:circle|radius)|cyclotron/i,
    shows: 'the field fills the upper half. The centre lies on the line at right angles to v, the path is part of a circle, and it leaves at the same angle it came in',
    inputs: { r: num(5, 0.01, 1e5, ['半径 r', 'radius r'], { step: 0.5, unit: 'cm', is: 'm·v/(qB), in the unit you use' }), angle: num(60, 5, 175, ['和边界的夹角 θ', 'angle θ to the edge'], { step: 5, unit: '°' }), charge: { value: 'positive', pick: ['positive', 'negative'] }, field: { value: 'into', pick: ['into', 'out'], is: 'into or out of the page' } }, end: 2,
    parts: ({ angle, charge, field }, z) => {
      const left = (charge === 'positive') === (field === 'into'), a = angle * Math.PI / 180, s = left ? 1 : -1, [cx, cy] = [-s * Math.sin(a), s * Math.cos(a)], turned = left ? 360 - 2 * angle : 2 * angle, out = -s * 2 * Math.sin(a), from = Math.atan2(-cy, -cx) * 180 / Math.PI
      const top = Math.max(1, cy + (turned > 90 ? 1 : 0.4)) + 0.35, xs = [0, out, cx - 1, cx + 1], [x0, x1] = [Math.min(...xs) - 0.5, Math.max(...xs) + 0.5], low = Math.min(-0.95, cy - 0.35)
      return [
        p('space', 'sheet', { x: [x0, x1], y: [low, top] }), ...fieldInto(evenly(x0, x1, 7), evenly(0, top, 4), field === 'out', 0.07), p('line', 'edge', { x: x0, y: 0, x2: x1, y2: 0, tone: 'ink' }),
        p('arrow', 'v', { x: neat(-0.85 * Math.cos(a)), y: neat(-0.85 * Math.sin(a)), x2: neat(-0.07 * Math.cos(a)), y2: neat(-0.07 * Math.sin(a)), text: 'v', tone: 'blue', thick: true }), p('dot', 'in', { x: 0, y: 0, tone: 'ink' }),
        p('line', 'r1', { x: 0, y: 0, x2: neat(cx), y2: neat(cy), text: 'r', tone: 'green', dash: true, show: 1 }), p('dot', 'O', { x: neat(cx), y: neat(cy), text: 'O', tone: 'green', show: 1 }),
        p('arc', 'path', { x: neat(cx), y: neat(cy), r: 1, from: neat(from), to: neat(from + s * turned), tone: 'hot', thick: true, arrow: true, show: 1 }),
        p('line', 'r2', { x: neat(out), y: 0, x2: neat(cx), y2: neat(cy), text: 'r', tone: 'green', dash: true, show: 2 }), p('dot', 'out', { x: neat(out), y: 0, tone: 'hot', show: 2 }),
        ...(Math.abs(out) > 0.2 ? [p('dim', 'chord', { x: 0, y: -0.28, x2: neat(out), y2: -0.28, text: '2r·sin θ', tone: 'ink', show: 2 })] : []),
        p('read', 'chord', { is: '2*r*sind(angle)', text: z('进出两点相距', 'distance between entry and exit'), unit: 'cm', show: 2, ask: true }), p('read', 'turned', { is: turned, text: z('转过的圆心角', 'angle turned'), unit: '°', show: 2 }), p('read', 'share', { is: neat(turned / 360), text: z('用了几个周期', 'share of a period'), show: 2 }),
      ]
    },
  }),
  material<{ B: number; L: number; v: number; R: number; r: number }>({
    name: 'rod-on-rails', title: ['导体棒切割磁感线', 'A rod moving across a magnetic field'], course: 'electromagnetism',
    cue: /切割磁感线|动生电动势|导(?:体|线)?棒|金属棒|导轨|安培力|BLv|motional emf|(?:conducting |metal )?(?:rod|bar) .{0,24}(?:rails|magnetic)|force on a (?:current|wire)/i,
    shows: 'seen from above: the rod moving right becomes the source, current goes round through R, and the field pushes the rod back against its motion',
    inputs: { B: num(0.5, 0.01, 20, ['磁感应强度 B', 'field B'], { step: 0.1, unit: 'T' }), L: num(0.4, 0.01, 20, ['棒长 L', 'length L'], { step: 0.1, unit: 'm' }), v: num(5, 0.1, 1000, ['速度 v', 'speed v'], { step: 0.5, unit: 'm/s' }), R: num(0.9, 0.01, 10000, ['电阻 R', 'resistance R'], { step: 0.1, unit: 'Ω' }), r: num(0.1, 0, 1000, ['棒的电阻 r', 'rod resistance r'], { step: 0.1, unit: 'Ω', opt: true, unsaid: 0 }) }, end: 2,
    parts: (_, z) => [
      p('space', 'sheet', { x: [-4.3, 4.3], y: [-1.9, 1.9] }), ...fieldInto(evenly(-2.9, 4, 8), evenly(-1.3, 1.3, 4), false, 0.1),
      p('line', 'top', { x: -3.3, y: 1.3, x2: 3.9, y2: 1.3, tone: 'ink' }), p('line', 'low', { x: -3.3, y: -1.3, x2: 3.9, y2: -1.3, tone: 'ink' }), p('line', 'side1', { x: -3.3, y: 1.3, x2: -3.3, y2: 0.55, tone: 'ink' }), p('line', 'side2', { x: -3.3, y: -1.3, x2: -3.3, y2: -0.55, tone: 'ink' }),
      p('box', 'res', { x: -3.3, y: 0, w: 0.5, h: 1.1, square: true, text: 'R' }), p('line', 'rod', { x: 1, y: -1.3, x2: 1, y2: 1.3, tone: 'violet', thick: true }), p('text', 'corner', { x: 3.3, y: -1.62, text: z('B 垂直纸面向里', 'B into the page'), tone: 'muted' }),
      p('arrow', 'go', { x: 1, y: 0.55, x2: 2.6, y2: 0.55, text: 'v = {v} m/s', tone: 'blue', thick: true }), p('arrow', 'i1', { x: 0.1, y: 1.62, x2: -1.5, y2: 1.62, text: 'I', tone: 'green', show: 1 }), p('arrow', 'i2', { x: -1.5, y: -1.62, x2: 0.1, y2: -1.62, tone: 'green', show: 1 }), p('arrow', 'i3', { x: 1.22, y: -0.95, x2: 1.22, y2: -0.2, tone: 'green', show: 1 }),
      p('arrow', 'push', { x: 1, y: -0.45, x2: -1, y2: -0.45, text: z('安培力 F', 'force F'), tone: 'hot', thick: true, show: 2 }),
      p('read', 'E', { is: 'B*L*v', text: z('电动势 E', 'emf E'), unit: 'V', show: 1, ask: true }), p('read', 'I', { is: 'B*L*v/(R+r)', text: z('电流 I', 'current I'), unit: 'A', show: 1 }), p('read', 'F', { is: 'B*B*L*L*v/(R+r)', text: z('安培力 F', 'force F'), unit: 'N', show: 2 }),
    ],
  }),
  material<{ N: number; B: number; S: number; n: number; angle: number }>({
    name: 'turning-coil', title: ['线圈转出交流电', 'A turning coil makes alternating current'], course: 'electromagnetism',
    cue: /交(?:变|流)电(?:的|流的|动势的)?(?:产生|规律|峰值|图)|中性面|线圈.{0,14}(?:匀速)?转动|发电机|磁通量.{0,14}(?:变化|最大|线圈|转)|alternating (?:current|emf).{0,24}(?:generat|coil|produc)|(?:rotating|turning) coil|\bgenerator\b|magnetic flux/i,
    shows: 'the coil seen along its axis in an even field, and below it flux and emf over one turn. When the flux is largest the emf is zero, and the other way round. Drag the point',
    inputs: { N: num(100, 1, 10000, ['匝数 N', 'turns N'], { step: 10 }), B: num(0.2, 0.001, 10, ['磁感应强度 B', 'field B'], { step: 0.05, unit: 'T' }), S: num(0.02, 0.0001, 10, ['面积 S', 'area S'], { step: 0.005, unit: 'm²' }), n: num(50, 0.1, 1000, ['每秒几转', 'turns per second'], { step: 1 }), angle: num(60, 0, 360, ['转过的角', 'angle turned'], { step: 5, unit: '°', opt: true }) },
    parts: ({ N, B, S, n, angle }, z) => {
      const a = angle * Math.PI / 180, [cos, sin] = [Math.cos(a), Math.sin(a)], peak = 2 * Math.PI * n * N * B * S
      return [
        p('space', 'coil', { x: [-2.6, 2.6], y: [-1.75, 1.75] }), p('axes', 'graph', { x: [0, 380], y: [-1.35, 1.45], xLabel: '°', yLabel: '' }),
        ...[-1.1, -0.37, 0.37, 1.1].map((y, i) => p('arrow', `B${i}`, { in: 'coil', x: -2.4, y, x2: 2.4, y2: y, tone: 'muted', thin: true })), p('text', 'nameB', { in: 'coil', x: 2.3, y: 1.5, text: 'B', tone: 'muted' }),
        p('line', 'rest', { in: 'coil', x: 0, y: -1.3, x2: 0, y2: 1.3, tone: 'muted', dash: true }), p('text', 'neutral', { in: 'coil', x: 0, y: 1.58, text: z('中性面', 'neutral plane'), tone: 'muted' }),
        p('line', 'wire', { in: 'coil', x: neat(1.25 * sin), y: neat(-1.25 * cos), x2: neat(-1.25 * sin), y2: neat(1.25 * cos), tone: 'violet', thick: true }), p('dot', 'a', { in: 'coil', x: neat(1.25 * sin), y: neat(-1.25 * cos), tone: 'hot' }), p('dot', 'b', { in: 'coil', x: neat(-1.25 * sin), y: neat(1.25 * cos), tone: 'blue' }),
        p('curve', 'flux', { in: 'graph', y: 'cosd(x)', from: 0, to: 360, tone: 'green', text: z('磁通量', 'flux') }), p('curve', 'emf', { in: 'graph', y: 'sind(x)', from: 0, to: 360, tone: 'hot', thick: true }), p('text', 'nameE', { in: 'graph', x: 90, y: 1, side: 'above', text: z('电动势', 'emf'), tone: 'hot' }),
        p('line', 'now', { in: 'graph', x: 'angle', y: -1.2, x2: 'angle', y2: 1.2, tone: 'muted', dash: true }), p('dot', 'here', { in: 'graph', x: 'angle', y: 'sind(angle)', tone: 'hot', hollow: true, move: ['angle'] }), p('dot', 'there', { in: 'graph', x: 'angle', y: 'cosd(angle)', tone: 'green' }),
        p('read', 'e', { is: '2*pi*n*N*B*S*sind(angle)', text: z('这时的电动势', 'emf now'), unit: 'V', ask: true }), p('read', 'peak', { is: neat(peak), text: z('峰值', 'peak'), unit: 'V' }), p('read', 'flux', { is: 'B*S*cosd(angle)', text: z('这时的磁通量', 'flux now'), unit: 'Wb' }),
      ]
    },
  }),
  material<{ n1: number; n2: number; U1: number; R: number }>({
    name: 'transformer-turns', title: ['变压器：匝数定电压', 'A transformer: turns set the voltage'], course: 'electromagnetism',
    cue: /变压器|匝数比|原线圈|副线圈|(?:step-?(?:up|down)|ideal|power) transformer|transformer.{0,24}(?:turns|volt|coil|winding|core)|turns ratio|(?:primary|secondary) (?:coil|winding)/i,
    shows: 'two coils on one iron ring share the same changing flux: voltages go as the turns, and since the power is the same, the currents go the other way',
    inputs: { n1: num(1100, 1, 1e5, ['原线圈匝数 n₁', 'turns n₁'], { step: 10 }), n2: num(110, 1, 1e5, ['副线圈匝数 n₂', 'turns n₂'], { step: 10 }), U1: num(220, 0.1, 1e6, ['原边电压 U₁', 'voltage U₁'], { step: 10, unit: 'V' }), R: num(11, 0.01, 1e6, ['副边电阻 R', 'load R'], { step: 1, unit: 'Ω' }) }, end: 2,
    parts: ({ n1, n2 }, z) => {
      const big = Math.max(n1, n2), [a, b] = [n1, n2].map((n) => Math.max(2, Math.round(n / big * 11))) as [number, number], coil = (id: string, x: number, n: number, tone: string, out: number): Part[] => { const h = 0.19, top = (n - 1) * h / 2; return [
        ...range(n).map((i) => p('line', `${id}${i}`, { x: x - 0.45, y: neat(top - i * h), x2: x + 0.45, y2: neat(top - i * h + 0.07), tone, thick: true })), p('line', `${id}up`, { x: x + out * 0.45, y: neat(top + 0.03), x2: x + out * 1.05, y2: neat(top + 0.03), tone }), p('line', `${id}down`, { x: x + out * 0.45, y: neat(-top), x2: x + out * 1.05, y2: neat(-top), tone })] }
      return [
        p('space', 'sheet', { x: [-5, 5], y: [-2.3, 2.1] }), p('box', 'outer', { x: 0, y: 0, w: 4.1, h: 3.5, tone: 'ink', square: true, fill: true }), p('box', 'inner', { x: 0, y: 0, w: 2.7, h: 2.5, tone: 'ink', square: true }),
        ...coil('p', -1.7, a, 'blue', -1), ...coil('s', 1.7, b, 'hot', 1),
        p('text', 'left', { x: -2.75, y: 0, text: 'U_1 = {U1} V', tone: 'blue', side: 'left' }), p('text', 'right', { x: 2.75, y: 0, text: 'U_2 = {U1*n2/n1} V', tone: 'hot', side: 'right', show: 1 }),
        p('text', 't1', { x: -1.7, y: -2.05, text: 'n_1 = {n1}', tone: 'blue' }), p('text', 't2', { x: 1.7, y: -2.05, text: 'n_2 = {n2}', tone: 'hot' }), p('text', 'core', { x: 0, y: 0, text: z('同一个\n变化的磁通', 'the same\nchanging flux'), tone: 'muted' }),
        p('read', 'U2', { is: 'U1*n2/n1', text: 'U_2', unit: 'V', show: 1, ask: true }), p('read', 'I2', { is: 'U1*n2/n1/R', text: 'I_2', unit: 'A', show: 2 }), p('read', 'I1', { is: 'U1*n2*n2/(n1*n1)/R', text: 'I_1', unit: 'A', show: 2 }),
      ]
    },
  }),
  material<{ E: number; r: number; R: number }>({
    name: 'source-and-load', title: ['电源和外电阻：电流落在哪', 'A source with its load'], course: 'electromagnetism',
    cue: /闭合电路|路端电压|内阻|电源.{0,10}(?:特性|U\s*[-–—]\s*I)|外特性|全电路欧姆|internal resistance|terminal voltage|electromotive force.{0,20}(?:resist|current)/i,
    shows: 'the falling line is what the source can give, U = E − Ir, the rising one what the resistor takes, U = IR. They meet at the current that really flows',
    inputs: { E: num(6, 0.1, 1000, ['电动势 E', 'emf E'], { step: 0.5, unit: 'V' }), r: num(1, 0.01, 1000, ['内阻 r', 'internal r'], { step: 0.1, unit: 'Ω' }), R: num(5, 0, 10000, ['外电阻 R', 'load R'], { step: 0.5, unit: 'Ω' }) }, end: 1,
    parts: ({ E, r }, z) => { const top = E / r; return [
      p('axes', 'plane', { x: [0, neat(top * 1.12)], y: [0, neat(E * 1.25)], xLabel: 'I / A', yLabel: 'U / V' }),
      p('curve', 'source', { y: 'E-x*r', from: 0, to: 'E/r', thick: true }), p('dot', 'open', { x: 0, y: 'E', text: 'E = {E} V', side: 'right', tone: 'blue' }), p('dot', 'short', { x: 'E/r', y: 0, text: z('短路 {E/r} A', 'short {E/r} A'), side: 'above', tone: 'blue' }),
      p('line', 'load', { x: 0, y: 0, x2: `min(${neat(top * 1.08)},${neat(E * 1.15)}/max(R,0.000001))`, y2: `R*min(${neat(top * 1.08)},${neat(E * 1.15)}/max(R,0.000001))`, tone: 'green', thick: true }),
      p('line', 'down', { x: 'E/(R+r)', y: 0, x2: 'E/(R+r)', y2: 'E*R/(R+r)', dash: true, tone: 'hot', show: 1 }), p('line', 'over', { x: 0, y: 'E*R/(R+r)', x2: 'E/(R+r)', y2: 'E*R/(R+r)', dash: true, tone: 'hot', show: 1 }), p('dot', 'meet', { x: 'E/(R+r)', y: 'E*R/(R+r)', tone: 'hot', move: ['R'], show: 1 }),
      p('read', 'I', { is: 'E/(R+r)', text: z('电流 I', 'current I'), unit: 'A', show: 1, ask: true }), p('read', 'U', { is: 'E*R/(R+r)', text: z('路端电压 U', 'terminal voltage U'), unit: 'V', show: 1 }), p('read', 'P', { is: 'E*E*R/((R+r)*(R+r))', text: z('外电阻的功率', 'power in the load'), unit: 'W', show: 1 }),
    ] },
  }),
  material<{ body: string; R: number; r: number }>({
    name: 'field-in-and-out', title: ['球里球外的电场和电势', 'Field and potential inside and outside a sphere'], course: 'electromagnetism',
    cue: /高斯定(?:理|律)|带电(?:导体)?球|球壳|均匀带电|静电平衡|gauss'?s? law|charged (?:sphere|shell|ball|conductor)|conducting sphere|electrostatic equilibrium/i,
    shows: 'field strength and potential against the distance from the centre, as shares of the value at the surface. Shell or conductor: no field inside. Solid evenly charged ball: it grows with r',
    inputs: { body: { value: 'conductor', pick: ['conductor', 'ball'] }, R: num(10, 0.01, 1e4, ['球半径 R', 'radius R'], { step: 1, unit: 'cm' }), r: num(15, 0, 4e4, ['看哪里 r', 'distance r'], { step: 1, unit: 'cm' }) },
    parts: ({ body, R, r }, z) => { const metal = body === 'conductor', wide = Math.max(3.5 * R, r * 1.15), E = metal ? 'if(x<R,0,R^2/x^2)' : 'if(x<R,x/R,R^2/max(x,R)^2)', V = metal ? 'if(x<R,1,R/max(x,R))' : 'if(x<R,1.5-x^2/(2*R^2),R/max(x,R))', at = (f: string): string => f.replace(/\bx\b/g, 'r'); return [
      p('axes', 'plane', { x: [0, neat(wide)], y: [0, 1.75], xLabel: 'r / cm', yLabel: z('和表面处的比', 'share of the surface value') }),
      p('area', 'body', { y: 1.66, y2: 0, from: 0, to: 'R', tone: 'muted' }), p('text', 'in', { x: 'R/2', y: 1.6, text: z('球里', 'inside'), tone: 'ink', side: 'below' }),
      ...(metal ? [p('line', 'zero', { x: 0, y: 0, x2: 'R', y2: 0, tone: 'hot', thick: true }), p('line', 'jump', { x: 'R', y: 0, x2: 'R', y2: 1, tone: 'hot', dash: true }), p('curve', 'E', { y: 'R^2/x^2', from: 'R', to: neat(wide), tone: 'hot', thick: true })] : [p('curve', 'E', { y: E, from: 0, to: neat(wide), tone: 'hot', thick: true })]),
      p('curve', 'V', { y: V, from: 0, to: neat(wide), tone: 'green' }), p('text', 'nameE', { x: '1.9*R', y: '1/3.6', side: 'below', text: z('场强 E', 'field E'), tone: 'hot' }), p('text', 'nameV', { x: '1.9*R', y: '1/1.9', side: 'above', text: z('电势 φ', 'potential φ'), tone: 'green' }),
      p('dot', 'e', { x: 'r', y: at(metal ? 'if(x<R,0,R^2/max(x,R)^2)' : E), tone: 'hot', hollow: true, move: ['r'] }), p('dot', 'v', { x: 'r', y: at(V), tone: 'green' }),
      p('read', 'E', { is: at(metal ? 'if(x<R,0,R^2/max(x,R)^2)' : E), text: z('这里的场强是表面的几倍', 'field here ÷ at the surface'), ask: true }), p('read', 'V', { is: at(V), text: z('电势是表面的几倍', 'potential ÷ at the surface') }),
    ] },
  }),
  material<{ I: number; r: number; way: string }>({
    name: 'wire-rings', title: ['直导线周围的磁场', 'Magnetic field round a straight wire'], course: 'electromagnetism',
    cue: /安培定则|右手螺旋|直(?:线)?(?:导线|电流).{0,14}磁场|电流(?:的)?磁(?:场|效应)|奥斯特|right[- ]hand (?:grip |screw )?rule|magnetic field (?:of|around|near|due to) a (?:long |straight )*(?:wire|current)|oersted/i,
    shows: 'the wire end-on with rings of field around it: closer rings mean a stronger field. Right thumb along the current, the fingers curl the way the field goes',
    inputs: { I: num(10, 0.01, 1e5, ['电流 I', 'current I'], { step: 1, unit: 'A' }), r: num(5, 0.1, 1e4, ['离导线 r', 'distance r'], { step: 0.5, unit: 'cm' }), way: { value: 'out', pick: ['out', 'into'], is: 'current out of or into the page' } },
    parts: ({ way }, z) => { const s = way === 'out' ? 1 : -1, rings = [0.6, 1.0, 1.6, 2.5], at = rings[2]!; return [
      p('space', 'sheet', { x: [-3.3, 3.3], y: [-2.8, 2.8] }),
      ...rings.flatMap((R, i) => [p('circle', `ring${i}`, { x: 0, y: 0, r: R, tone: i === 2 ? 'blue' : 'muted' }), ...(i === 2 ? [] : [p('arrow', `go${i}`, { x: 0, y: -R, x2: 0.24 * s, y2: -R, tone: 'muted' })])]),
      p('circle', 'wire', { x: 0, y: 0, r: 0.26, tone: 'hot', fill: true }), ...(way === 'out' ? [p('dot', 'tip', { x: 0, y: 0, tone: 'hot' })] : [p('line', 'x1', { x: -0.14, y: -0.14, x2: 0.14, y2: 0.14, tone: 'hot' }), p('line', 'x2', { x: -0.14, y: 0.14, x2: 0.14, y2: -0.14, tone: 'hot' })]),
      p('line', 'far', { x: 0.26, y: 0, x2: at, y2: 0, text: 'r = {r} cm', tone: 'ink', dash: true }), p('dot', 'P', { x: at, y: 0, tone: 'ink' }), p('arrow', 'B', { x: at, y: 0, x2: at, y2: 1.5 * s, text: 'B', tone: 'green', thick: true }),
      p('text', 'say', { x: -2, y: -2.6, text: way === 'out' ? z('电流朝外', 'current out') : z('电流朝里', 'current in'), tone: 'hot' }),
      p('read', 'B', { is: '20*I/r', text: z('这里的磁感应强度 B', 'field B here'), unit: 'μT', ask: true }),
    ] },
  }),
]
