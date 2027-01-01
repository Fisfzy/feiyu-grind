/** 天文和地球运动：正午太阳、昼夜长短、月相、日月食、潮汐、变轨、赫罗图、时区。 */
import { neat, num, p, range } from './kit-parts'
import { type Material,material } from './kit-types'
import type { Part } from './types'

const short = (v: number, k = 4): number => neat(Number(v.toPrecision(k)))
const RAD = Math.PI / 180
type XY = readonly [number, number]
const pts = (list: readonly XY[]): string[] => list.map(([x, y]) => `${neat(x)},${neat(y)}`)
const spoke = (r: number, deg: number, cx = 0, cy = 0): [number, number] => [neat(cx + r * Math.cos(deg * RAD)), neat(cy + r * Math.sin(deg * RAD))]
const bow = (cx: number, cy: number, r: number, from: number, to: number, n = 40): XY[] => range(n + 1).map((i) => spoke(r, from + (to - from) * i / n, cx, cy))
const clock = (h: number): string => { const m = Math.round(((h % 24) + 24) % 24 * 60) % 1440; return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}` }
/** 一天里白天多长（小时）。 */
export const dayLength = (lat: number, sun: number): number => { const c = -Math.tan(lat * RAD) * Math.tan(sun * RAD); return c <= -1 ? 24 : c >= 1 ? 0 : Math.acos(c) / Math.PI * 24 }
/** 光源和挡光的球连成一条轴，轴上本影、半影的半宽。 */
export const shade = (d: number, R: number, r: number, far: number): { umbra: number; pen: number; tip: number } => { const tip = d + r * d / (R - r), cross = d * R / (R + r), a = Math.asin((R - r) / d), b = Math.asin((R + r) / d); return { umbra: (tip - far) * Math.tan(a), pen: (far - cross) * Math.tan(b), tip } }
const MU: Readonly<Record<string, number>> = { Earth: 398600, Sun: 1.32712e11, Moon: 4902.8, Mars: 42828 }

export const SKY: readonly Material[] = [
  material<{ lat: number; sun: number }>({
    name: 'noon-sun', title: ['正午太阳高度：影子有多长', 'How high the sun stands at noon'], course: 'earth and sky',
    cue: /(?:正午)?太阳高度(?:角)?|(?:太阳)?直射点|(?:正午|竿|杆|旗杆).{0,8}(?:影子|日影|影长)|(?:楼间距|热水器).{0,8}(?:太阳|倾角|高度)|noon sun|sun'?s? (?:altitude|elevation|height)|subsolar|solar (?:altitude|elevation)|shadow length/i,
    shows: 'the globe with parallel sunlight and the ground at your latitude as a tangent, and beside it a pole with its noon shadow: the sun is 90° high minus how far you are from where it is overhead',
    inputs: { lat: num(40, -90, 90, ['当地纬度（北正南负）', 'your latitude, south is minus'], { step: 1, unit: '°' }), sun: num(23.4, -23.45, 23.45, ['直射点纬度（北正南负）', 'sun overhead at latitude'], { step: 0.1, unit: '°' }) },
    parts: ({ lat, sun }, z) => {
      const H = 90 - Math.abs(lat - sun), R = 1.7, [ox, oy] = spoke(R, lat), [sx, sy] = spoke(R, sun), near = Math.abs(lat - sun) < 0.05, dir = lat >= sun ? -1 : 1, T = (s: number): [number, number] => [neat(ox - s * Math.sin(lat * RAD)), neat(oy + s * Math.cos(lat * RAD))], up = H > 0.5, ray = (y: number): Part[] => { const c = Math.cos(sun * RAD), s = Math.sin(sun * RAD), u = Math.sqrt(Math.max(0, R * R - y * y)), at = (t: number): [number, number] => [neat(t * c - y * s), neat(t * s + y * c)], [a, b] = [at(R + 1.15), at(u + 0.04)]; return [p('arrow', `r${y}`, { x: a[0], y: a[1], x2: b[0], y2: b[1], tone: 'hot', thin: true, in: 'globe' })] }, shadow = near ? 0 : up ? 1 / Math.tan(H * RAD) : Infinity, L = Math.min(shadow, 2.6), h = 1.3, [a, b] = [T(-1.05), T(1.05)]
      return [
        p('space', 'globe', { x: [-3.2, 3.15], y: [-2.35, 2.35] }), p('circle', 'ball', { x: 0, y: 0, r: R, fill: true, tone: 'blue', in: 'globe' }), p('line', 'axis', { x: 0, y: -2.1, x2: 0, y2: 2.1, tone: 'muted', dash: true, in: 'globe' }), p('line', 'eq', { x: -R, y: 0, x2: R, y2: 0, tone: 'ink', in: 'globe' }), ...[23.45, -23.45].map((d) => p('line', `t${d}`, { x: neat(-R * Math.cos(d * RAD)), y: neat(R * Math.sin(d * RAD)), x2: neat(R * Math.cos(d * RAD)), y2: neat(R * Math.sin(d * RAD)), tone: 'muted', dash: true, thin: true, in: 'globe' })), ...[-1.36, -0.68, 0, 0.68, 1.36].flatMap(ray),
        p('line', 'ground', { x: a[0], y: a[1], x2: b[0], y2: b[1], tone: 'green', thick: true, in: 'globe' }), p('dot', 'you', { x: ox, y: oy, tone: 'green', in: 'globe' }),
        // 地球上的几条线写上名字，不然学生分不清哪条是赤道
        ...([[0, z('赤道', 'equator')], [23.45, z('北回归线', '23.5° N')], [-23.45, z('南回归线', '23.5° S')]] as const).map(([d, text], i) => p('text', `l${i}`, { x: neat(-R * Math.cos(d * RAD) - 0.1), y: neat(R * Math.sin(d * RAD)), side: 'left', text, tone: d ? 'muted' : 'ink', in: 'globe' })),
        ...(near ? [] : [p('dot', 'top', { x: sx, y: sy, tone: 'hot', in: 'globe' }), p('text', 'lt', { x: neat(sx - 0.14), y: sy, side: 'left', text: z('直射点', 'overhead'), tone: 'hot', in: 'globe' })]),
        p('text', 'ly', { x: neat(ox - 0.14), y: neat(oy - (lat > 60 ? 0.16 : lat < -60 ? -0.16 : 0)), side: lat > 60 ? 'below' : lat < -60 ? 'above' : 'left', text: near ? z('当地，也是直射点', 'you, sun overhead') : z('当地', 'you'), tone: 'green', in: 'globe' }), p('space', 'pole', { x: [-3, 3], y: [-0.7, 3.1] }), p('line', 'floor', { x: -2.9, y: 0, x2: 2.9, y2: 0, tone: 'green', thick: true, in: 'pole' }), p('line', 'stick', { x: 0, y: 0, x2: 0, y2: h, tone: 'ink', thick: true, in: 'pole' }),
        ...(up ? [p('line', 'shade', { x: 0, y: 0, x2: neat(-dir * L * h), y2: 0, tone: 'ink', thick: true, in: 'pole' }), p('line', 'beam', { x: neat(-dir * Math.min(shadow * h, 2.8)), y: shadow * h > 2.8 ? neat(h - 2.8 * Math.tan(H * RAD)) : 0, x2: neat(dir * Math.min(2.5, 1.75 / Math.tan(H * RAD))), y2: neat(h + Math.min(2.5, 1.75 / Math.tan(H * RAD)) * Math.tan(H * RAD)), tone: 'hot', in: 'pole' }), p('text', 'nS', { x: neat(dir * 2.4), y: -0.08, side: 'below', text: dir < 0 ? z('南', 'south') : z('北', 'north'), tone: 'muted', in: 'pole' })] : []),
        p('read', 'H', { is: neat(H), text: up ? z('正午太阳高度', 'noon height of the sun') : z('正午太阳高度（负的就是不出来）', 'noon height (minus: it stays down)'), unit: '°', ask: true }), ...(up ? [p('read', 'shade', { is: short(shadow, 3), text: z('1 m 高的杆子影长', 'shadow of a 1 m pole'), unit: 'm' }), p('read', 'way', { is: Math.abs(lat - sun) < 0.05 ? 2 : dir < 0 ? 0 : 1, text: z('正午太阳在', 'at noon the sun is'), options: z('正南|正北|头顶', 'due south|due north|overhead').split('|') })] : []),
      ]
    },
  }),
  material<{ lat: number; sun: number }>({
    name: 'day-and-night', title: ['昼夜长短：纬线被晨昏线切成两段', 'Why days are longer in summer'], course: 'earth and sky',
    cue: /昼(?:夜)?(?:长短|弧)|(?:晨昏|昏)线|极(?:昼|夜)|(?:日出|日落|昼长).{0,6}(?:时间|变化)|黄赤交角|四季|day(?:light)? length|(?:length of|longer) (?:the )?days?|terminator|polar (?:day|night)|midnight sun|axial tilt|solstice|equinox/i,
    shows: 'the globe from the side, half in light: your line of latitude is cut by the edge of the night, and the bright piece of it is your day. Move the sun through the year',
    inputs: { lat: num(40, -89, 89, ['当地纬度（北正南负）', 'your latitude, south is minus'], { step: 1, unit: '°' }), sun: num(23.4, -23.45, 23.45, ['直射点纬度（北正南负）', 'sun overhead at latitude'], { step: 0.1, unit: '°' }) },
    parts: ({ lat, sun }, z) => {
      const R = 2, d = sun * RAD, f = lat * RAD, n: XY = [Math.sin(d), Math.cos(d)], e: XY = [Math.cos(d), -Math.sin(d)], at = (s: number, half: number): XY => [R * (Math.sin(f) * n[0] + s * half * e[0]), R * (Math.sin(f) * n[1] + s * half * e[1])], c = Math.cos(f), cut = Math.max(-1, Math.min(1, -Math.sin(f) * n[0] / (c * e[0]))), [a, m, b] = [at(-1, c), at(cut, c), at(1, c)], long = dayLength(lat, sun)
      return [
        p('space', 'sheet', { x: [-2.7, 4.3], y: [-2.5, 2.6] }), p('circle', 'ball', { x: 0, y: 0, r: R, tone: 'ink' }), p('poly', 'dark', { points: pts(bow(0, 0, R, 90, 270)), fill: true, tone: 'ink' }), p('line', 'axis', { x: neat(-2.4 * n[0]), y: neat(-2.4 * n[1]), x2: neat(2.4 * n[0]), y2: neat(2.4 * n[1]), tone: 'muted', dash: true }), p('text', 'N', { x: neat(2.4 * n[0] + 0.1), y: neat(2.4 * n[1]), side: 'right', text: 'N', tone: 'muted' }), p('line', 'eq', { x: neat(-R * e[0]), y: neat(-R * e[1]), x2: neat(R * e[0]), y2: neat(R * e[1]), tone: 'muted' }),
        ...[-1.5, -0.75, 0, 0.75, 1.5].map((y) => p('arrow', `r${y}`, { x: 3.7, y, x2: neat(Math.sqrt(R * R - y * y) + 0.35), y2: y, tone: 'hot', thin: true })), ...(cut > -0.999 ? [p('line', 'night', { x: neat(a[0]), y: neat(a[1]), x2: neat(m[0]), y2: neat(m[1]), tone: 'blue', thick: true })] : []), ...(cut < 0.999 ? [p('line', 'day', { x: neat(m[0]), y: neat(m[1]), x2: neat(b[0]), y2: neat(b[1]), tone: 'hot', thick: true })] : []), p('text', 'say', { x: 3, y: -2.15, text: z('橙：白天　蓝：黑夜', 'orange: day, blue: night'), tone: 'ink' }),
        p('read', 'long', { is: short(long, 3), text: z('白天长', 'length of the day'), unit: 'h', ask: true }), ...(long > 0 && long < 24 ? [p('read', 'rise', { is: 0, text: z('日出（地方时）', 'sunrise, local time'), options: [clock(12 - long / 2)] }), p('read', 'set', { is: 0, text: z('日落', 'sunset'), options: [clock(12 + long / 2)] })] : [p('read', 'polar', { is: long ? 0 : 1, text: z('这天是', 'this day is'), options: z('极昼|极夜', 'polar day|polar night').split('|') })]),
      ]
    },
  }),
  material<{ day: number }>({
    name: 'moon-phase', title: ['月相：农历几号看到什么样的月亮', 'The phases of the moon'], course: 'earth and sky',
    cue: /月相|(?:上|下)弦月|(?:蛾眉|凸|残|满|新|盈凸|亏凸)月|农历.{0,10}月亮|月亮.{0,6}(?:圆缺|阴晴)|(?:moon|lunar) phases?|phases? of the moon|(?:new|full|crescent|gibbous|quarter) moon/i,
    shows: 'the moon on its way round the earth, always with the side towards the sun lit, and next to it what you see from the ground that night. Drag through the month',
    inputs: { day: num(8, 1, 30, ['农历几号', 'day of the lunar month'], { step: 1 }) },
    parts: ({ day }, z) => {
      const a = (day - 1) / 29.53 * 360, [mx, my] = spoke(1.95, a), lit = (1 - Math.cos(a * RAD)) / 2, R = 1.5, wax = a < 180, k = Math.cos(a * RAD), edge = range(41).map((i): XY => { const t = -90 + i * 4.5; return [(wax ? 1 : -1) * R * Math.cos(t * RAD), R * Math.sin(t * RAD)] }), inner = range(41).map((i): XY => { const t = 90 - i * 4.5; return [(wax ? 1 : -1) * k * R * Math.cos(t * RAD), R * Math.sin(t * RAD)] }), names = z('新月|蛾眉月|上弦月|盈凸月|满月|亏凸月|下弦月|残月', 'new moon|waxing crescent|first quarter|waxing gibbous|full moon|waning gibbous|last quarter|waning crescent').split('|'), which = day <= 1.5 ? 0 : day < 7 ? 1 : day <= 8 ? 2 : day < 15 ? 3 : day <= 16 ? 4 : day < 22 ? 5 : day <= 23 ? 6 : 7
      return [
        p('space', 'orbit', { x: [-2.5, 3.6], y: [-2.5, 2.5] }), p('circle', 'path', { x: 0, y: 0, r: 1.95, tone: 'muted', dash: true, in: 'orbit' }), p('circle', 'earth', { x: 0, y: 0, r: 0.5, fill: true, tone: 'blue', in: 'orbit' }), p('circle', 'moon', { x: mx, y: my, r: 0.34, fill: true, tone: 'ink', in: 'orbit' }), p('poly', 'lit', { points: pts(bow(mx, my, 0.34, -90, 90)), fill: true, thick: true, tone: 'hot', in: 'orbit' }), ...[-1.4, -0.45, 0.45, 1.4].map((y) => p('arrow', `r${y}`, { x: 3.5, y, x2: 2.65, y2: y, tone: 'hot', thin: true, in: 'orbit' })), p('arrow', 'see', { x: spoke(0.55, a)[0], y: spoke(0.55, a)[1], x2: spoke(1.55, a)[0], y2: spoke(1.55, a)[1], tone: 'green', dash: true, in: 'orbit' }),
        p('space', 'night', { x: [-2.2, 2.2], y: [-2.2, 2.2] }), p('circle', 'disc', { x: 0, y: 0, r: R, fill: true, tone: 'ink', in: 'night' }), ...(lit > 0.004 ? [p('poly', 'bright', { points: pts([...edge, ...inner]), fill: true, thick: true, tone: 'hot', in: 'night' })] : []), p('text', 'say', { x: 0, y: -1.72, side: 'below', text: z('在地上看（北半球）', 'seen from the ground (north)'), tone: 'muted', in: 'night' }),
        p('read', 'name', { is: which, text: z('这叫', 'this is a'), options: names, ask: true }), p('read', 'lit', { is: short(lit * 100, 3), text: z('亮的部分', 'lit part'), unit: '%' }), p('read', 'high', { is: 0, text: z('它最高大约在', 'it stands highest at about'), options: [clock(Math.round((12 + a / 15) * 2) / 2)] }),
      ]
    },
  }),
  material<{ how: string; off: number; moon: string }>({
    name: 'eclipse', title: ['日食和月食：谁挡住了谁', 'Solar and lunar eclipses'], course: 'earth and sky',
    cue: /(?:日|月)(?:全|偏|环|半影)?食|本影|半影|(?:solar|lunar|annular|total|partial) eclipse|\beclipses?\b|umbra/i,
    shows: 'sun, moon and earth in a row with the full and the half shadow drawn from the real tangents: shift the moon a little up or down and the eclipse turns partial or misses',
    inputs: { how: { value: 'solar', pick: ['solar', 'lunar'] }, off: num(0, -2.6, 2.6, ['月亮偏离连线', 'moon off the line'], { step: 0.05 }), moon: { value: 'near', pick: ['near', 'far'], opt: true, is: 'whether the moon is near or far on its path, for a solar eclipse' } },
    parts: ({ how, off, moon }, z) => {
      const solar = how === 'solar', S: XY = [-4.2, 0], RS = 1.35, E = solar ? 0.8 : 0.75, M = 0.3, bx = solar ? (moon === 'far' ? 1.35 : 2.45) : 0.9, by = solar ? off * 0.5 : 0, r = solar ? M : E, d = Math.hypot(bx - S[0], by), tilt = Math.atan2(by, bx - S[0]), end = solar ? 3.9 : 4.9, turn = (x: number, y: number): XY => [S[0] + x * Math.cos(tilt) - y * Math.sin(tilt), S[1] + x * Math.sin(tilt) + y * Math.cos(tilt)], far = (end - S[0]) / Math.cos(tilt), here = shade(d, RS, r, far), stop = Math.min(here.tip, far), w = Math.max(0, here.umbra), mx = 3.55, my = off
      const at = shade(d, RS, r, ((solar ? 3.9 : mx) - S[0]) / Math.cos(tilt)), yc = solar ? Math.tan(tilt) * (3.9 - S[0]) : 0, miss = Math.abs(solar ? yc : my), size = solar ? E : M, state = solar ? (miss < E + Math.max(0, at.umbra) ? (here.tip > far - E * 0.9 ? 0 : 1) : miss < E + at.pen ? 2 : 3) : miss + size <= at.umbra ? 4 : miss - size < at.umbra ? 5 : miss - size < at.pen ? 6 : 7
      return [
        p('space', 'sheet', { x: [-5.8, 5.3], y: [-3.1, 3.1] }), p('circle', 'sun', { x: S[0], y: S[1], r: RS, fill: true, tone: 'hot' }), p('poly', 'half', { points: pts([turn(d, r), turn(far, here.pen), turn(far, -here.pen), turn(d, -r)]), fill: true, thin: true, tone: 'muted' }), p('poly', 'full', { points: pts([turn(d, r), ...(w > 0.005 ? [turn(stop, w), turn(stop, -w)] : [turn(stop, 0)]), turn(d, -r)]), fill: true, tone: 'ink' }), ...(solar && here.tip < far ? [p('poly', 'past', { points: pts([turn(far, -here.umbra), turn(here.tip, 0), turn(far, here.umbra)]), open: true, dash: true, tone: 'ink' })] : []), ...[1, -1].map((s) => p('line', `l${s}`, { x: neat(S[0]), y: neat(s * RS), x2: neat(turn(d, s * r)[0]), y2: neat(turn(d, s * r)[1]), tone: 'hot', thin: true })),
        ...(solar ? [p('circle', 'moon', { x: bx, y: neat(by), r: M, fill: true, tone: 'ink' }), p('circle', 'earth', { x: 4.25, y: 0, r: E, fill: true, tone: 'blue' }), p('text', 'nm', { x: bx, y: neat(by + M + 0.08), side: 'above', text: z('月球', 'moon'), tone: 'ink' }), p('text', 'ne', { x: 4.25, y: -0.95, side: 'below', text: z('地球', 'earth'), tone: 'blue' })] : [p('circle', 'earth', { x: bx, y: 0, r: E, fill: true, tone: 'blue' }), p('dot', 'moon', { x: mx, y: 'off', tone: 'hot', hollow: true, move: ['off'] }), p('circle', 'disc', { x: mx, y: 'off', r: M, tone: 'hot', thick: true }), p('text', 'ne', { x: bx, y: 0.85, side: 'above', text: z('地球', 'earth'), tone: 'blue' }), p('text', 'nm', { x: mx, y: neat(off + (off > 1.8 ? -0.4 : 0.4)), side: off > 1.8 ? 'below' : 'above', text: z('月球', 'moon'), tone: 'hot' })]), p('text', 'ns', { x: S[0], y: -1.45, side: 'below', text: z('太阳（不按比例）', 'sun (not to scale)'), tone: 'hot' }),
        p('read', 'state', { is: state, text: z('会看到', 'people see'), options: z('日全食（影子中间）|日环食|只有日偏食|没有日食|月全食|月偏食|半影月食，几乎看不出|没有月食', 'a total solar eclipse in the middle|an annular eclipse|only a partial solar eclipse|no eclipse|a total lunar eclipse|a partial lunar eclipse|a penumbral one, hard to notice|no eclipse').split('|'), ask: true }), p('read', 'when', { is: solar ? 0 : 1, text: z('只会在农历', 'only ever at'), options: z('初一|十五、十六', 'new moon|full moon').split('|') }),
      ]
    },
  }),
  material<{ angle: number }>({
    name: 'spring-tide', title: ['大潮和小潮：月亮和太阳一起拉', 'Spring and neap tides'], course: 'earth and sky',
    cue: /潮汐|(?:大|小)潮|涨潮|落潮|引潮力|天文潮|\btid(?:es?|al)\b|(?:spring|neap|high|low) tide/i,
    shows: 'the sea pulled long towards the moon and, less than half as much, towards the sun: in one line the two add up to a spring tide, at right angles they fight. Move the moon',
    inputs: { angle: num(0, 0, 360, ['月亮离太阳方向', 'moon away from the sun'], { step: 15, unit: '°' }) },
    parts: ({ angle }, z) => {
      const sun = 0.46, c = Math.cos(2 * angle * RAD), size = Math.sqrt(1 + sun * sun + 2 * sun * c), R = 1, k = 0.24, sea = range(91).map((i): XY => { const t = i * 4; return spoke(R + 0.36 + k * (Math.cos(2 * (t - angle) * RAD) + sun * Math.cos(2 * t * RAD)), t) }), [mx, my] = spoke(2.55, angle)
      return [
        p('space', 'sheet', { x: [-3.1, 5.2], y: [-3, 3] }), p('circle', 'path', { x: 0, y: 0, r: 2.55, tone: 'muted', dash: true }), p('poly', 'sea', { points: pts(sea), fill: true, tone: 'blue', thick: true }), p('circle', 'earth', { x: 0, y: 0, r: R, fill: true, tone: 'green' }), p('circle', 'moon', { x: mx, y: my, r: 0.3, fill: true, tone: 'ink' }), p('text', 'nm', { x: neat(mx * 0.82), y: neat(my * 0.82), text: z('月', 'moon'), tone: 'ink' }), ...[-1.2, -0.4, 0.4, 1.2].map((y) => p('arrow', `s${y}`, { x: 4.9, y, x2: 3.4, y2: y, tone: 'hot', thin: true })), p('text', 'ns', { x: 4.15, y: 1.6, text: z('太阳在这边', 'sun this way'), tone: 'hot' }),
        p('read', 'kind', { is: c > 0.7 ? 0 : c < -0.7 ? 1 : 2, text: z('这几天是', 'these days have'), options: z('大潮，涨落最大|小潮，涨落最小|一般的潮', 'spring tides, the largest range|neap tides, the smallest range|middling tides').split('|'), ask: true }), p('read', 'size', { is: short(size / (1 + sun) * 100, 3), text: z('涨落是大潮的', 'range against a spring tide'), unit: '%' }), p('read', 'twice', { is: 2, text: z('一天大约涨几次', 'high tides a day, about') }),
      ]
    },
  }),
  material<{ r1: number; r2: number; body: string }>({
    name: 'transfer-orbit', title: ['变轨：两次点火换到高轨道', 'Moving to a higher orbit'], course: 'earth and sky',
    cue: /变轨|转移轨道|霍曼|(?:近|远)地点|(?:同步|停泊)(?:卫星)?轨道|(?:卫星|飞船|嫦娥|火箭).{0,10}(?:变轨|加速.{0,6}轨道)|开普勒第(?:二|三)定律|hohmann|transfer orbit|(?:perigee|apogee)|orbit(?:al)? (?:transfer|maneuver|manoeuvre)|change orbits?/i,
    shows: 'the low circle, the stretched half ellipse and the high circle: one push at the near end, a slow coast outwards, a second push at the far end. Speeds come from the real orbits',
    inputs: { r1: num(6700, 1, 1e10, ['低轨道半径', 'radius of the low orbit'], { step: 100, unit: 'km' }), r2: num(42164, 1, 1e10, ['高轨道半径', 'radius of the high orbit'], { step: 1000, unit: 'km' }), body: { value: 'Earth', pick: Object.keys(MU), opt: true, is: 'what is being orbited' } }, end: 3,
    check: ({ r1, r2 }) => (r2 <= r1 * 1.05 ? 'the high orbit has to be clearly larger' : r2 / r1 > 14 ? 'the low orbit would be too small to see beside the high one' : undefined),
    parts: ({ r1, r2, body }, z) => {
      const mu = MU[body]!, a = (r1 + r2) / 2, v1 = Math.sqrt(mu / r1), v2 = Math.sqrt(mu / r2), vp = Math.sqrt(mu * (2 / r1 - 1 / a)), va = Math.sqrt(mu * (2 / r2 - 1 / a)), T = Math.PI * Math.sqrt(a ** 3 / mu), k = 2.6 / r2, s = r1 * k, e = (r2 - r1) / (r2 + r1), P = a * (1 - e * e) * k, half = range(61).map((i): XY => spoke(P / (1 + e * Math.cos(i * 3 * RAD)), i * 3)), time = T > 3 * 86400 ? [T / 86400, z('天', 'days')] as const : [T / 3600, 'h'] as const
      return [
        p('space', 'sheet', { x: [-4.2, 4.2], y: [-2.9, 3] }), p('circle', 'body', { x: 0, y: 0, r: neat(Math.min(0.32, s * 0.55)), fill: true, tone: 'blue' }), p('circle', 'low', { x: 0, y: 0, r: neat(s), tone: 'green', thick: true }), p('circle', 'high', { x: 0, y: 0, r: 2.6, tone: 'violet', dash: true }), p('circle', 'high2', { x: 0, y: 0, r: 2.6, tone: 'violet', thick: true, show: 3 }), p('dot', 'A', { x: neat(s), y: 0, tone: 'hot', show: 1 }), p('arrow', 'push1', { x: neat(s + 0.1), y: 0.1, x2: neat(s + 0.1), y2: 1, tone: 'hot', thick: true, show: 1 }), p('text', 'n1', { x: neat(s + 0.2), y: 0.55, side: 'right', text: z('第一次加速', 'first push'), tone: 'hot', show: 1 }),
        p('poly', 'coast', { points: pts(half), open: true, tone: 'hot', thick: true, show: 2 }), p('dot', 'B', { x: -2.6, y: 0, tone: 'hot', show: 2 }), p('arrow', 'push2', { x: -2.75, y: -0.1, x2: -2.75, y2: -1, tone: 'hot', thick: true, show: 3 }), p('text', 'n2', { x: -2.9, y: -0.55, side: 'left', text: z('第二次', 'second'), tone: 'hot', show: 3 }),
        p('read', 'v1', { is: short(v1), text: z('低轨道速度', 'speed on the low orbit'), unit: 'km/s' }), p('read', 'd1', { is: short(vp - v1), text: z('第一次要加', 'first push adds'), unit: 'km/s', show: 1 }), p('read', 'va', { is: short(va), text: z('飘到远端只剩', 'at the far end it is down to'), unit: 'km/s', show: 2 }), p('read', 'T', { is: short(time[0]), text: z('飘过去要', 'the coast takes'), unit: time[1], show: 2 }), p('read', 'd2', { is: short(v2 - va), text: z('第二次要加', 'second push adds'), unit: 'km/s', show: 3, ask: true }), p('read', 'v2', { is: short(v2), text: z('高轨道速度，反而更慢', 'speed on the high orbit: slower'), unit: 'km/s', show: 3 }),
      ]
    },
  }),
  material<{ T: number; L: number }>({
    name: 'star-chart', title: ['赫罗图：恒星在哪一群', 'The Hertzsprung–Russell diagram'], course: 'earth and sky',
    cue: /赫罗图|主序(?:星)?|红巨星|白矮星|恒星.{0,8}(?:光度|温度|演化|分类)|(?:hertzsprung|H-?R diagram)|main sequence|(?:red giant|white dwarf)|stellar (?:evolution|luminosity)/i,
    shows: 'stars by surface temperature (hot on the left) and brightness, with the main band, the giants and the dwarfs; the star you put in gets its size from both',
    inputs: { T: num(5772, 2000, 50000, ['表面温度', 'surface temperature'], { step: 100, unit: 'K' }), L: num(1, 0.00001, 1e6, ['光度是太阳的几倍', 'luminosity in suns'], { step: 1 }) },
    parts: ({ T, L }, z) => {
      const X = (t: number): number => neat((4.72 - Math.log10(t)) * 5), Y = (l: number): number => neat(Math.log10(l) * 0.5), R = Math.sqrt(L) * (5772 / T) ** 2, u = Math.log10(T), band = (t: number): number => { const w = Math.log10(t); return w > 3.76 ? (w - 3.761) * 6.3 : (w - 3.761) * 9.5 }, off = Math.log10(L) - band(T), kind = Math.abs(off) < 1.25 ? 0 : off > 0 ? (L > 2e4 ? 3 : 1) : 2, line = range(25).map((i) => 10 ** (4.62 - i * 0.049)), up = line.map((t): XY => [X(t), band(t) * 0.5 + 0.28]), low = line.map((t): XY => [X(t), band(t) * 0.5 - 0.28])
      return [
        p('space', 'sheet', { x: [-0.9, 7.4], y: [-3.3, 3.4] }), p('line', 'ax', { x: 0, y: -2.7, x2: 7.1, y2: -2.7, tone: 'ink' }), p('line', 'ay', { x: 0, y: -2.7, x2: 0, y2: 3.2, tone: 'ink' }), ...[30000, 10000, 3000].map((t) => p('text', `t${t}`, { x: X(t), y: -2.78, side: 'below', text: `${t} K`, tone: 'muted' })), ...[-4, -2, 0, 2, 4, 6].map((l) => p('text', `l${l}`, { x: -0.1, y: l / 2, side: 'left', text: l === 0 ? '1' : `10^${l}`, tone: 'muted' })), p('poly', 'main', { points: pts([...up, ...low.reverse()]), fill: true, thin: true, tone: 'blue' }), p('circle', 'giants', { x: 5.15, y: 1.15, r: 0.85, ry: 0.5, fill: true, tone: 'hot' }), p('circle', 'super', { x: 4.3, y: 2.6, r: 2.1, ry: 0.35, fill: true, tone: 'violet' }), p('circle', 'dwarfs', { x: 2.9, y: -1.55, r: 1.1, ry: 0.36, fill: true, tone: 'muted' }),
        p('text', 'n0', { x: X(20000) + 0.35, y: 0.55, text: z('主序星', 'main sequence'), tone: 'blue' }), p('text', 'n1', { x: 6.1, y: 1.15, side: 'right', text: z('红巨星', 'giants'), tone: 'hot' }), p('text', 'n2', { x: 2.9, y: -1.15, side: 'above', text: z('白矮星', 'white dwarfs'), tone: 'muted' }), p('text', 'n3', { x: 4.3, y: 2.98, side: 'above', text: z('超巨星', 'supergiants'), tone: 'violet' }), p('dot', 'star', { x: X(T), y: Y(L), tone: 'hot' }),
        p('read', 'R', { is: short(R, 3), text: z('半径是太阳的几倍', 'radius in suns'), ask: true }), p('read', 'kind', { is: kind, text: z('它大概是', 'it is probably a'), options: z('主序星|红巨星|白矮星|超巨星', 'main-sequence star|giant|white dwarf|supergiant').split('|') }), p('read', 'color', { is: u > 4 ? 0 : u > 3.875 ? 1 : u > 3.72 ? 2 : u > 3.57 ? 3 : 4, text: z('颜色', 'colour'), options: z('蓝白|白|黄白到黄|橙|红', 'blue-white|white|yellow|orange|red').split('|') }),
      ]
    },
  }),
  material<{ from: number; time: number; to: number }>({
    name: 'time-zones', title: ['时区：那边现在几点、几号', 'Time zones and the date line'], course: 'earth and sky',
    cue: /时区|区时|(?:地方|北京|东八区|世界)时间?(?:.{0,6}(?:换算|几点|计算))|日界线|(?:几点|时差).{0,8}(?:纽约|伦敦|东京|北京|悉尼)|time ?zones?|(?:international )?date line|time difference|\bUTC\b|\bGMT\b/i,
    shows: 'all the zones in a row with the clock in each, day bright and night dark, your place and the other one marked: one hour more for every zone to the east, a new date past the line',
    inputs: { from: num(120, -180, 180, ['甲地经度（东正西负）', 'longitude here, west is minus'], { step: 1, unit: '°' }), time: num(20, 0, 23.99, ['甲地几点', 'time here'], { step: 0.5, unit: 'h' }), to: num(-75, -180, 180, ['乙地经度（东正西负）', 'longitude there'], { step: 1, unit: '°' }) },
    parts: ({ from, time, to }, z) => {
      const zone = (lon: number): number => Math.round(lon / 15 + (lon < 0 ? 1e-9 : -1e-9)), [A, B] = [zone(from), zone(to)], diff = B - A, there = time + diff, day = Math.floor(there / 24), hour = (k: number): number => (((time + k - A) % 24) + 24) % 24, name = (k: number): string => (k === 0 ? z('0 时区', 'UTC') : z(`${k > 0 ? '东' : '西'}${Math.abs(k)}区`, `UTC${k > 0 ? '+' : '−'}${Math.abs(k)}`)), flag = (id: string, k: number, tone: string, text: string): Part[] => [p('arrow', id, { x: k, y: 3.1, x2: k, y2: 1, tone, thick: true }), p('text', `n${id}`, { x: Math.max(-10.3, Math.min(10.3, k)), y: 3.2, side: 'above', text, tone })]
      return [
        p('space', 'sheet', { x: [-12.9, 12.9], y: [-6.3, 4.8] }), ...range(25).map((i) => { const k = i - 12, h = hour(k); return p('box', `z${i}`, { x: k, y: 0, w: 0.96, h: 1.7, square: true, fill: true, tone: h >= 6 && h < 18 ? 'hot' : 'ink' }) }), ...range(5).map((i) => { const k = -12 + i * 6; return p('text', `h${i}`, { x: k, y: -1.05, side: 'below', text: clock(hour(k)), tone: 'muted' }) }), ...flag('A', A, 'green', z('甲地', 'here')), ...(B === A ? [] : flag('B', B, 'blue', z('乙地', 'there'))), ...[-12.5, 12.5].map((x) => p('line', `d${x}`, { x, y: -1.4, x2: x, y2: 1.4, tone: 'violet', thick: true })), p('text', 'say', { x: 0, y: -3, side: 'below', text: z('橙：白天　深：夜里', 'orange: day, dark: night'), tone: 'ink' }), p('text', 'line', { x: 0, y: -4.6, side: 'below', text: z('两头的紫线是日界线', 'violet: the date line'), tone: 'violet' }),
        p('read', 'there', { is: 0, text: z(`乙地（${name(B)}）`, `there (${name(B)})`), options: [clock(there)], ask: true }), p('read', 'day', { is: day + 1, text: z('日期', 'the date'), options: z('早一天|同一天|晚一天', 'one day earlier|the same|one day later').split('|') }), p('read', 'diff', { is: Math.abs(diff), text: z(`和甲地（${name(A)}）差`, `away from here (${name(A)})`), unit: 'h' }),
      ]
    },
  }),
]
