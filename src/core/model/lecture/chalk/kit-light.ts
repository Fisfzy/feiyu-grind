/** 光学和波动：透镜、两块透镜、平面镜、棱镜、薄膜、牛顿环、眼睛和眼镜、惠更斯作图。光线都照折射定律一条条算出来。 */
import { neat, num, p, range } from './kit-parts'
import { type Material,material } from './kit-types'
import type { Part } from './types'

const DEG = Math.PI / 180
/** 一块薄透镜：竖线加两头的箭头，凸的朝外，凹的朝里。 */
const lens = (id: string, x: number, h: number, f: number, t: number): Part[] => { const s = f > 0 ? 1 : -1, a = h * 0.09; return [
  p('line', id, { x, y: -h, x2: x, y2: h, tone: 'ink' }), ...[h, -h].flatMap((y, i) => { const back = y - Math.sign(y) * s * a; return [p('line', `${id}l${i}`, { x, y, x2: x - t, y2: back, tone: 'ink' }), p('line', `${id}r${i}`, { x, y, x2: x + t, y2: back, tone: 'ink' })] })] }

export const LIGHT: readonly Material[] = [
  material<{ f: number; u: number; h: number }>({
    name: 'lens-image', title: ['透镜成像：三条光线定像', 'A lens image from three rays'], course: 'optics and waves',
    cue: /(?:凸|凹|薄)透镜|透镜(?:成像|公式)|焦距|焦点.{0,10}(?:像|透镜|光线)|实像|虚像|放大镜|(?:convex|concave|converging|diverging|thin) lens|focal (?:length|point)|(?:real|virtual) image/i,
    shows: 'an object in front of a lens and the rays that find its image: one through the centre, one parallel to the axis that goes through the focus. f below 0 is a concave lens',
    inputs: { f: num(10, -60, 60, ['焦距 f', 'focal length f'], { step: 1, unit: 'cm' }), u: num(25, 1, 200, ['物距 u', 'object distance u'], { step: 1, unit: 'cm' }), h: num(4, 0.5, 50, ['物高', 'object height'], { step: 0.5, unit: 'cm', opt: true }) }, end: 2,
    check: ({ f }) => (Math.abs(f) < 0.5 ? 'f must not be zero' : undefined),
    parts: ({ f, u, h }, z) => {
      const flat = Math.abs(u - f) < 1e-9, v = flat ? Infinity : u * f / (u - f), m = flat ? Infinity : -v / u, real = v > 0 && !flat, far = Math.min(Number.isFinite(v) ? Math.abs(v) : 1e9, 6 * Math.max(u, Math.abs(f))), seen = !flat && Math.abs(v) <= far + 1e-9, right = real ? far * 1.12 : Math.max(u, Math.abs(f)) * 1.25, left = Math.max(u, real ? 0 : far, Math.abs(f)) * 1.12
      const tall = Math.max(h, seen ? Math.abs(m) * h : h) * 1.3, slope1 = -h / f, slope2 = -h / u, t = (left + right) * 0.018
      return [
        p('axes', 'plane', { x: [-left, right], y: [-tall, tall], xLabel: '', yLabel: '', bare: 'x' }), ...lens('lens', 0, Math.min(tall * 0.94, h * 1.9), f, t),
        ...([['f', -1], ['g', 1]] as const).map(([id, s]) => p('dot', id, { x: `${s}*abs(f)`, y: 0, text: 'F', side: 'below', tone: 'ink' })),
        p('arrow', 'object', { x: '-u', y: 0, x2: '-u', y2: 'h', text: z('物', 'object'), tone: 'blue', thick: true }),
        p('line', 'a1', { x: '-u', y: 'h', x2: 0, y2: 'h', tone: 'hot', show: 1 }), p('curve', 'a2', { y: `h+(${neat(slope1)})*x`, from: 0, to: neat(right), tone: 'hot', show: 1 }),
        p('curve', 'b', { y: `(${neat(slope2)})*x`, from: '-u', to: neat(right), tone: 'green', show: 1 }),
        ...(real ? [] : [p('curve', 'aBack', { y: `h+(${neat(slope1)})*x`, from: -left, to: 0, tone: 'hot', dash: true, show: 1 }), ...(flat ? [] : [p('curve', 'bBack', { y: `(${neat(slope2)})*x`, from: -left, to: '-u', tone: 'green', dash: true, show: 1 })])]),
        ...(seen ? [p('arrow', 'image', { x: neat(v), y: 0, x2: neat(v), y2: neat(m * h), text: z(real ? '实像' : '虚像', real ? 'real image' : 'virtual image'), tone: 'violet', thick: true, dash: !real, show: 2 })] : []),
        ...(flat ? [p('read', 'none', { is: 0, text: z('两条光线', 'the two rays are'), options: [z('平行，不成像', 'parallel: no image')], show: 2, ask: true })] : [p('read', 'v', { is: neat(v), text: z('像距 v（负的是虚像）', 'image distance v (negative: virtual)'), unit: 'cm', show: 2, ask: true }), p('read', 'm', { is: neat(Math.abs(m)), text: z('放大几倍', 'magnification'), show: 2 })]),
      ]
    },
  }),
  material<{ f1: number; f2: number; u: number; gap: number; h: number }>({
    name: 'two-lenses', title: ['两块透镜：前一个的像给后一个当物', 'Two lenses, one after the other'], course: 'optics and waves',
    cue: /显微镜|望远镜|透镜组(?:合)?|两(?:块|个)(?:薄)?透镜|物镜|目镜|microscope|telescope|two lenses|eyepiece|objective lens|lens system/i,
    shows: 'light from the tip of the object goes through the first lens to its image, and that image is the object of the second lens: where the light ends up is the last image',
    inputs: { f1: num(4, -60, 200, ['第一块焦距 f₁', 'first f₁'], { step: 0.5, unit: 'cm' }), f2: num(6, -60, 200, ['第二块焦距 f₂', 'second f₂'], { step: 0.5, unit: 'cm' }), u: num(6, 0.5, 1000, ['物距 u', 'object distance u'], { step: 0.5, unit: 'cm' }), gap: num(22, 0.5, 300, ['两镜相距', 'distance between'], { step: 1, unit: 'cm' }), h: num(1, 0.1, 50, ['物高', 'object height'], { step: 0.1, unit: 'cm', opt: true }) }, end: 2,
    check: ({ f1, f2, u, gap }) => { if (Math.abs(f1) < 0.4 || Math.abs(f2) < 0.4) return 'a focal length must not be zero'; if (Math.abs(u - f1) < 1e-6) return 'the object stands in the focus of the first lens, so there is no first image'; const s = gap - u * f1 / (u - f1); return Math.abs(s - f2) < 1e-6 || Math.abs(s) < 1e-6 ? 'the first image stands in the focus of the second lens or on it, so the last image is infinitely far away' : undefined },
    parts: ({ f1, f2, u, gap, h }, z) => {
      const v1 = u * f1 / (u - f1), h1 = -v1 / u * h, s = gap - v1, v2 = s * f2 / (s - f2), h2 = -v2 / s * h1, at2 = gap + v2, cap = 5 * (u + gap), near = Math.abs(v2) <= cap
      const xs = [-u, gap, v1, ...(near ? [at2] : [])], left = Math.min(...xs) - (u + gap) * 0.1, right = Math.max(...xs, gap + (u + gap) * 0.35) + (u + gap) * 0.08, t = (right - left) * 0.016, open = Math.max(h, Math.abs(h1)) * 0.6, meets = Math.max(h * 0.8, ...[1, -1].map((k) => Math.abs(k * open + (h1 - k * open) * gap / v1))), tall = Math.max(h * 1.25, open * 1.25, Math.abs(h1), meets * 1.15, near ? Math.abs(h2) : 0) * 1.08
      const ray = (k: number, when: Record<string, number>, later: Record<string, number>): Part[] => { const y1 = k * open, y2 = neat(y1 + (h1 - y1) * gap / v1), slope = (h2 - y2) / v2, end = right; return [
        p('line', `a${k}`, { x: -u, y: h, x2: 0, y2: neat(y1), tone: 'hot', ...when }), p('line', `b${k}`, { x: 0, y: neat(y1), x2: gap, y2, tone: 'hot', ...when }), p('curve', `c${k}`, { y: `${y2}+(${neat(slope)})*(x-(${gap}))`, from: gap, to: neat(end), tone: 'green', ...later }),
        ...(v2 < 0 && near ? [p('line', `d${k}`, { x: gap, y: y2, x2: neat(at2), y2: neat(h2), tone: 'green', dash: true, thin: true, ...later })] : [])] }
      return [
        p('axes', 'plane', { x: [neat(left), neat(right)], y: [-tall, tall], xLabel: '', yLabel: '', bare: 'x' }), ...lens('one', 0, Math.max(open, h) * 1.25, f1, t), ...lens('two', gap, meets * 1.15, f2, t),
        p('arrow', 'object', { x: -u, y: 0, x2: -u, y2: h, text: z('物', 'object'), tone: 'blue', thick: true }), ...[1, -1].flatMap((k) => ray(k, { show: 1 }, { show: 2 })),
        p('arrow', 'first', { x: neat(v1), y: 0, x2: neat(v1), y2: neat(h1), text: z('第一次的像', 'first image'), tone: 'violet', thick: true, show: 1, dash: v1 < 0 || v1 > gap }),
        ...(near ? [p('arrow', 'last', { x: neat(at2), y: 0, x2: neat(at2), y2: neat(h2), text: z('最后的像', 'last image'), tone: 'ink', thick: true, show: 2, dash: v2 < 0 })] : []),
        p('read', 'v1', { is: neat(v1), text: z('第一次的像离第一块', 'first image from lens 1'), unit: 'cm', show: 1 }), p('read', 'v2', { is: neat(v2), text: z('最后的像离第二块（负的在左边）', 'last image from lens 2 (negative: left)'), unit: 'cm', show: 2, ask: true }), p('read', 'm', { is: neat(h2 / h), text: z('一共放大（负的是倒的）', 'total magnification (negative: upside down)'), show: 2 }),
      ]
    },
  }),
  material<{ d: number; eye: number; up: number }>({
    name: 'mirror-image', title: ['平面镜里的像', 'The image in a plane mirror'], course: 'optics and waves',
    cue: /平面镜|镜(?:子|面).{0,10}(?:成像|反射|里的像)|反射定律|入射角.{0,8}反射角|plane mirror|law of reflection|image in (?:a|the) mirror/i,
    shows: 'light from a point bounces off the mirror at equal angles into the eye. Followed straight back, both rays meet behind the mirror, as far behind as the point is in front',
    inputs: { d: num(2, 0.3, 5, ['物到镜子', 'object to mirror'], { step: 0.1, unit: 'm' }), eye: num(3, 0.5, 6, ['眼睛到镜子', 'eye to mirror'], { step: 0.1, unit: 'm', opt: true }), up: num(2.4, 0.5, 5, ['眼睛高出多少', 'eye above object'], { step: 0.1, unit: 'm', opt: true }) }, end: 2,
    parts: ({ d, eye, up }, z) => { const hit = (y: number): number => neat(y * d / (d + eye)), wide = Math.max(d, eye) + 0.8, eyes = [up - 0.16, up + 0.16]; return [
      p('space', 'sheet', { x: [-wide, d + 1], y: [-0.9, up + 0.9] }), p('line', 'mirror', { x: 0, y: -0.7, x2: 0, y2: up + 0.7, tone: 'ink', thick: true }), ...range(7).map((i) => { const y = neat(-0.6 + i * (up + 1.2) / 6); return p('line', `back${i}`, { x: 0, y, x2: 0.16, y2: y + 0.16, tone: 'muted', thin: true }) }),
      p('dot', 'S', { x: -d, y: 0, text: z('物', 'object'), side: 'below', tone: 'blue', hollow: true, move: ['d'] }), p('circle', 'eye', { x: -eye - 0.3, y: up, r: 0.3, ry: 0.19, tone: 'ink' }), p('circle', 'pupil', { x: -eye - 0.16, y: up, r: 0.08, tone: 'ink', fill: true }), p('text', 'eyeName', { x: -eye - 0.3, y: up + 0.2, side: 'above', text: z('眼睛', 'eye'), tone: 'ink' }),
      ...eyes.flatMap((y, i) => [p('line', `in${i}`, { x: -d, y: 0, x2: 0, y2: hit(y), tone: 'hot', show: 0 }), p('arrow', `out${i}`, { x: 0, y: hit(y), x2: -eye, y2: y, tone: 'hot', show: 0 }), p('line', `seem${i}`, { x: 0, y: hit(y), x2: d, y2: 0, tone: 'hot', dash: true, thin: true, show: 1 })]),
      p('line', 'normal', { x: 0, y: hit(up), x2: -1.1, y2: hit(up), tone: 'green', dash: true, show: 0 }), p('dot', 'image', { x: d, y: 0, text: z('像', 'image'), side: 'below', tone: 'violet', hollow: true, show: 1 }),
      p('dim', 'front', { x: -d, y: -0.62, x2: 0, y2: -0.62, text: '{d} m', tone: 'ink', show: 2 }), p('dim', 'behind', { x: 0, y: -0.62, x2: d, y2: -0.62, text: '{d} m', tone: 'ink', show: 2, secret: true }),
      p('read', 'apart', { is: '2*d', text: z('物和像相距', 'object to image'), unit: 'm', show: 2, ask: true }), p('read', 'angle', { is: 'atan2(up,d+eye)*180/pi', text: z('入射角 = 反射角', 'angle in = angle out'), unit: '°', show: 2 }),
    ] },
  }),
  material<{ apex: number; i: number; nr: number; nv: number }>({
    name: 'prism-colours', title: ['棱镜把白光分开', 'A prism spreads white light'], course: 'optics and waves',
    cue: /棱镜|色散|光谱.{0,8}(?:分开|形成)|彩虹|偏向角|prism|dispersion of (?:white )?light|rainbow|angle of deviation/i,
    shows: 'white light goes into a glass wedge and bends twice. Violet has the larger index, so it bends more than red and the colours come apart',
    inputs: { apex: num(60, 20, 75, ['顶角 A', 'apex angle A'], { step: 1, unit: '°' }), i: num(50, 10, 85, ['入射角 i', 'angle in i'], { step: 1, unit: '°' }), nr: num(1.51, 1.2, 1.8, ['红光折射率', 'index for red'], { step: 0.01 }), nv: num(1.55, 1.2, 1.9, ['紫光折射率', 'index for violet'], { step: 0.01 }) }, end: 1,
    check: ({ apex, i, nr, nv }) => (nv < nr ? 'the index for violet has to be larger than for red' : Math.sin(i * DEG) / nv > 1 || nv * Math.sin(apex * DEG - Math.asin(Math.sin(i * DEG) / nv)) > 0.995 ? 'violet does not get out of the second face with these angles: it is reflected back inside' : undefined),
    parts: ({ apex, i, nr, nv }, z) => {
      const A = apex * DEG, H = 3, half = H * Math.tan(A / 2), top = [0, H] as const, y0 = 1.35, x0 = -half * (1 - y0 / H)
      /** 左面的法线朝外是 (−cos(A/2), sin(A/2))。光线往里走的方向按折射角转过去。 */
      const inner = A / 2, trace = (n: number): { hit: readonly [number, number]; out: readonly [number, number]; turn: number } => {
        const r1 = Math.asin(Math.sin(i * DEG) / n), r2 = A - r1, e = Math.asin(n * Math.sin(r2)), dir = r1 - inner
        // 在玻璃里的方向：法线往里是 −inner，往上偏 r1
        const [cx, cy] = [Math.cos(dir), Math.sin(dir)], k = ((half - x0) * H - (y0) * half) / (cx * H + cy * half)
        return { hit: [neat(x0 + cx * k), neat(y0 + cy * k)], out: [Math.cos(inner - e), Math.sin(inner - e)], turn: (i * DEG + e - A) / DEG }
      }
      const enter = i * DEG - inner, [red, violet] = [trace(nr), trace(nv)], far = 3.2, low = Math.min(-0.3, red.hit[1] + red.out[1] * far, violet.hit[1] + violet.out[1] * far) - 0.3
      const one = (id: string, t: ReturnType<typeof trace>, tone: string, text: string, side: string): Part[] => [p('line', `${id}in`, { x: x0, y: y0, x2: t.hit[0], y2: t.hit[1], tone, show: 1 }), p('arrow', `${id}out`, { x: t.hit[0], y: t.hit[1], x2: neat(t.hit[0] + t.out[0] * far), y2: neat(t.hit[1] + t.out[1] * far), tone, thick: true, show: 1 }), p('text', `${id}name`, { x: neat(t.hit[0] + t.out[0] * far), y: neat(t.hit[1] + t.out[1] * far), side, text, tone, show: 1 })]
      return [
        p('space', 'sheet', { x: [neat(x0 - 2.6 * Math.cos(enter) - 0.2), neat(Math.max(half, red.hit[0] + red.out[0] * far, violet.hit[0] + violet.out[0] * far) + 0.5)], y: [neat(Math.min(low, y0 - 2.6 * Math.sin(enter) - 0.2)), H + 0.3] }),
        p('poly', 'glass', { points: [top.join(), `${neat(half)},0`, `${neat(-half)},0`], tone: 'blue', fill: true }), p('text', 'apex', { x: 0, y: H - 0.72, text: '{apex}°', tone: 'blue' }),
        p('arrow', 'white', { x: neat(x0 - 2.5 * Math.cos(enter)), y: neat(y0 - 2.5 * Math.sin(enter)), x2: neat(x0), y2: y0, text: z('白光', 'white'), tone: 'ink', thick: true }), p('line', 'normal', { x: neat(x0 - 1.1 * Math.cos(inner)), y: neat(y0 + 1.1 * Math.sin(inner)), x2: neat(x0 + 0.7 * Math.cos(inner)), y2: neat(y0 - 0.7 * Math.sin(inner)), tone: 'muted', dash: true }),
        ...one('r', red, 'hot', z('红', 'red'), 'above'), ...one('v', violet, 'violet', z('紫', 'violet'), 'below'),
        p('read', 'red', { is: neat(red.turn), text: z('红光一共偏了', 'red turned by'), unit: '°', show: 1 }), p('read', 'violet', { is: neat(violet.turn), text: z('紫光一共偏了', 'violet turned by'), unit: '°', show: 1, ask: true }),
      ]
    },
  }),
  material<{ d: number; n: number; below: number; lambda: number }>({
    name: 'film-two-rays', title: ['薄膜上的两束反射光', 'Two reflections from a thin film'], course: 'optics and waves',
    cue: /薄膜(?:干涉)?|增透膜|肥皂(?:泡|膜)|油膜|半波损失|等倾|thin[- ]film|anti[- ]?reflect|soap (?:film|bubble)|half[- ]wave(?:length)? (?:loss|shift)/i,
    shows: 'light straight onto a film comes back from its top and from its bottom. The second goes 2nd further. A reflection off something denser flips the wave: both count',
    inputs: { d: num(300, 1, 20000, ['膜厚 d', 'thickness d'], { step: 10, unit: 'nm' }), n: num(1.33, 1, 4, ['膜的折射率', 'index of the film'], { step: 0.01 }), below: num(1, 1, 4, ['膜下面的折射率', 'index below'], { step: 0.01, is: 'air 1, glass 1.5' }), lambda: num(550, 300, 900, ['波长 λ', 'wavelength λ'], { step: 5, unit: 'nm' }) }, end: 2,
    check: ({ n, below }) => (n <= 1.0001 ? 'the film needs an index above 1' : Math.abs(n - below) < 1e-9 ? 'film and ground have the same index, so nothing is reflected at the bottom' : undefined),
    parts: ({ d, n, below, lambda }, z) => {
      const flips = 1 + (below > n ? 1 : 0), waves = 2 * n * d / lambda + (flips === 1 ? 0.5 : 0), off = Math.abs(waves - Math.round(waves)), light = off < 0.1 ? 0 : off > 0.4 ? 1 : 2, flip = (on: boolean): string => (on ? z('翻一次（半个波长）', 'flipped (half a wave)') : z('不翻', 'not flipped'))
      return [
        p('space', 'sheet', { x: [-4.3, 4.3], y: [-2.7, 2.7] }), p('box', 'film', { x: 0, y: -0.4, w: 8.4, h: 1.6, square: true, fill: true, tone: 'blue' }), p('box', 'ground', { x: 0, y: -1.9, w: 8.4, h: 1.4, square: true, fill: below > 1.01, tone: 'muted' }),
        p('text', 'nf', { x: -3.3, y: -0.4, text: 'n = {n}', tone: 'blue' }), p('text', 'ng', { x: -3.3, y: -1.9, text: 'n = {below}', tone: 'ink' }), p('dim', 'thick', { x: 3.6, y: 0.4, x2: 3.6, y2: -1.2, text: '{d} nm', tone: 'ink' }),
        p('arrow', 'in', { x: -2.1, y: 2.4, x2: -1.1, y2: 0.4, tone: 'ink', thick: true }), p('arrow', 'one', { x: -1.1, y: 0.4, x2: -0.1, y2: 2.4, text: '1', tone: 'hot', thick: true }),
        p('line', 'down', { x: -1.1, y: 0.4, x2: -0.45, y2: -1.2, tone: 'green', show: 1 }), p('line', 'up', { x: -0.45, y: -1.2, x2: 0.2, y2: 0.4, tone: 'green', show: 1 }), p('arrow', 'two', { x: 0.2, y: 0.4, x2: 1.2, y2: 2.4, text: '2', tone: 'green', thick: true, show: 1 }),
        p('text', 'f1', { x: 2.5, y: 0.85, text: z('上面：', 'top: ') + flip(true), tone: 'hot', show: 2 }), p('text', 'f2', { x: 1.55, y: -1.55, text: z('下面：', 'bottom: ') + flip(below > n), tone: 'green', show: 2 }),
        p('read', 'extra', { is: '2*n*d/lambda', text: z('第二束多走几个波长', 'extra path in wavelengths'), show: 1 }), p('read', 'see', { is: light, text: z('两束合起来', 'together'), options: z('加强，亮|抵消，暗|不亮不暗', 'bright|dark|in between').split('|'), show: 2, ask: true }),
      ]
    },
  }),
  material<{ R: number; lambda: number; k: number }>({
    name: 'newton-rings', title: ['牛顿环', "Newton's rings"], course: 'optics and waves',
    cue: /牛顿环|等厚干涉|newton'?s rings|fringes of equal thickness/i,
    shows: 'above, a curved lens resting on flat glass: the gap of air grows outward. Below, seen from the top: dark rings where the gap is a whole number of half waves, closer and closer together',
    inputs: { R: num(1, 0.05, 50, ['透镜的曲率半径 R', 'radius of the lens R'], { step: 0.1, unit: 'm' }), lambda: num(589, 300, 900, ['波长 λ', 'wavelength λ'], { step: 1, unit: 'nm' }), k: num(4, 1, 12, ['第几个暗环 k', 'dark ring k'], { step: 1 }) },
    parts: ({ R, lambda, k }, z) => { const many = Math.max(8, Math.round(k) + 2), far = Math.sqrt(many + 0.6), r = (i: number): number => neat(Math.sqrt(i) / far * 3); return [
      p('space', 'side', { x: [-3.4, 3.4], y: [-0.75, 1.75] }), p('space', 'top', { x: [-3.2, 3.2], y: [-3.15, 3.15] }),
      p('box', 'plate', { in: 'side', x: 0, y: -0.25, w: 6.6, h: 0.5, square: true, fill: true, tone: 'muted' }), p('curve', 'lens', { in: 'side', x: 't', y: 't^2*0.115', t: [-3.1, 3.1], tone: 'blue', thick: true }), p('line', 'lid', { in: 'side', x: -3.1, y: 1.105, x2: 3.1, y2: 1.105, tone: 'blue' }), p('dim', 'gap', { in: 'side', x: r(Math.round(k)), y: 0, x2: r(Math.round(k)), y2: neat(r(Math.round(k)) ** 2 * 0.115), tone: 'hot', text: '' }), p('text', 'gapName', { in: 'side', x: r(Math.round(k)), y: 1.4, text: z('空气隙 kλ/2', 'gap kλ/2'), tone: 'hot' }),
      p('circle', 'spot', { in: 'top', x: 0, y: 0, r: r(1) * 0.28, fill: true, tone: 'ink' }), ...range(many, 1).map((i) => p('circle', `ring${i}`, { in: 'top', x: 0, y: 0, r: r(i), tone: i === Math.round(k) ? 'hot' : 'ink' })),
      p('line', 'rk', { in: 'top', x: 0, y: 0, x2: neat(r(Math.round(k)) * 0.8), y2: neat(r(Math.round(k)) * 0.6), tone: 'hot', text: 'r_{k}'.replace('{k}', String(Math.round(k))) }),
      p('read', 'r', { is: neat(Math.sqrt(Math.round(k) * R * lambda * 1e-9) * 1000), text: z(`第 ${Math.round(k)} 个暗环的半径`, `radius of dark ring ${Math.round(k)}`), unit: 'mm', ask: true }), p('read', 'next', { is: neat((Math.sqrt((Math.round(k) + 1) * R * lambda * 1e-9) - Math.sqrt(Math.round(k) * R * lambda * 1e-9)) * 1000), text: z('到下一环还差', 'gap to the next ring'), unit: 'mm' }),
    ] },
  }),
  material<{ sight: string; off: number }>({
    name: 'eye-and-glasses', title: ['近视、远视和眼镜', 'Short sight, long sight and glasses'], course: 'optics and waves',
    cue: /近视|远视|老花|视网膜.{0,10}(?:像|前|后|焦)|眼镜(?:片)?.{0,10}(?:凹|凸|度)|(?:short|near|long|far)[- ]?sight|myopia|hyperopia|corrective lens/i,
    shows: 'light from far away in an eye that bends it too much or too little, so it meets before or behind the retina, then the lens that puts the meeting point back on the retina',
    inputs: { sight: { value: 'short', pick: ['short', 'long'] }, off: num(0.7, 0.3, 1.1, ['差多少', 'how far off'], { step: 0.1, opt: true }) }, end: 1,
    parts: ({ sight, off }, z) => {
      const near = sight === 'short', retina = 2.9, focus = near ? retina - off : retina + off, glass = -1.7, ys = [0.62, -0.62], bare = { show: 0, hide: 1 }, worn = { show: 1 }, bend = near ? 1.18 : 0.84
      return [
        p('space', 'sheet', { x: [-4, near ? 4 : Math.max(4, focus + 0.5)], y: [-2, 2] }), p('circle', 'eye', { x: 1.45, y: 0, r: 1.6, tone: 'ink' }), p('curve', 'lensA', { x: '0.16-0.2*cos(t)', y: '0.85*sin(t)', t: [-1.571, 1.571], tone: 'blue' }), p('curve', 'lensB', { x: '0.16+0.2*cos(t)', y: '0.85*sin(t)', t: [-1.571, 1.571], tone: 'blue' }),
        p('arc', 'retina', { x: 1.45, y: 0, r: 1.5, from: -48, to: 48, tone: 'green', thick: true }), p('text', 'rname', { x: 2.5, y: 1.72, text: z('视网膜', 'retina'), tone: 'green' }),
        ...ys.flatMap((y, i) => { const y2 = neat(y * bend); return [
          p('line', `a${i}`, { x: -3.8, y, x2: 0.16, y2: y, tone: 'hot', ...bare }), p('line', `b${i}`, { x: 0.16, y, x2: retina, y2: neat(y * (1 - (retina - 0.16) / (focus - 0.16))), tone: 'hot', ...bare }), ...(near ? [] : [p('line', `m${i}`, { x: retina, y: neat(y * (1 - (retina - 0.16) / (focus - 0.16))), x2: focus, y2: 0, tone: 'hot', dash: true, ...bare })]),
          p('line', `c${i}`, { x: -3.8, y, x2: glass, y2: y, tone: 'hot', ...worn }), p('line', `d${i}`, { x: glass, y, x2: 0.16, y2, tone: 'hot', ...worn }), p('line', `e${i}`, { x: 0.16, y: y2, x2: retina, y2: 0, tone: 'hot', ...worn })] }),
        p('dot', 'meet', { x: neat(focus), y: 0, tone: 'hot', ...bare }), p('dot', 'good', { x: retina, y: 0, tone: 'hot', ...worn }),
        ...lens('glass', glass, 1.15, near ? -1 : 1, 0.16).map((one) => ({ ...one, show: 1 })),
        p('text', 'say', { x: -1.9, y: -1.75, text: near ? z('会聚在视网膜前面', 'meets before the retina') : z('会聚在视网膜后面', 'meets behind the retina'), tone: 'ink', ...bare }), p('text', 'say2', { x: -1.9, y: -1.75, text: near ? z('戴凹透镜：先散开一点', 'concave lens: spread first') : z('戴凸透镜：先收一点', 'convex lens: gather first'), tone: 'ink', ...worn }),
        p('read', 'glass', { is: near ? 0 : 1, text: z('该戴', 'the glasses are'), options: z('凹透镜|凸透镜', 'concave|convex').split('|'), show: 1, ask: true }),
      ]
    },
  }),
  material<{ n1: number; n2: number; i: number }>({
    name: 'wavefront-bend', title: ['惠更斯作图：波为什么拐弯', "Huygens' construction: why waves bend"], course: 'optics and waves',
    cue: /惠更斯|波(?:阵)?面|子波|折射定律.{0,12}(?:推导|为什么|证明)|huygens|wave ?fronts?|wavelets?|why (?:light|waves) (?:bends?|refracts?)/i,
    shows: 'a flat wavefront reaches the surface at A first. While its other end still travels to C, A has sent a small wave below; the line from C touching it is the new front, tilted because the speed changed',
    inputs: { n1: num(1, 1, 3, ['上面的折射率 n₁', 'index above n₁'], { step: 0.01 }), n2: num(1.5, 1, 3, ['下面的折射率 n₂', 'index below n₂'], { step: 0.01 }), i: num(45, 5, 80, ['入射角 i', 'angle in i'], { step: 1, unit: '°' }) }, end: 2,
    check: ({ n1, n2, i }) => (n1 * Math.sin(i * DEG) / n2 > 0.995 ? 'nothing goes through with these values: total reflection' : undefined),
    parts: ({ n1, n2, i }, z) => {
      const a = i * DEG, s = n1 * Math.sin(a) / n2, r = Math.asin(s), L = 4, r2 = L * s, b = [L * Math.cos(a) ** 2, L * Math.cos(a) * Math.sin(a)] as const, d = [L * s * s, -L * s * Math.cos(r)] as const
      return [
        p('space', 'sheet', { x: [-1.9, L + 1.5], y: [-Math.max(r2, 1.4) - 0.5, Math.max(2.2, b[1] + 0.7)] }), p('line', 'face', { x: -1.8, y: 0, x2: L + 1.4, y2: 0, tone: 'ink' }), p('text', 'up', { x: -1.5, y: 0.32, text: 'n_1 = {n1}', tone: 'muted' }), p('text', 'low', { x: -1.5, y: -0.32, text: 'n_2 = {n2}', tone: 'muted' }),
        p('arrow', 'ray1', { x: neat(-1.5 * Math.sin(a)), y: neat(1.5 * Math.cos(a)), x2: 0, y2: 0, tone: 'blue' }), p('line', 'front', { x: 0, y: 0, x2: neat(b[0]), y2: neat(b[1]), tone: 'blue', thick: true }), p('text', 'B', { x: neat(b[0]), y: neat(b[1]), side: 'above', text: 'B', tone: 'blue' }), p('dot', 'A', { x: 0, y: 0, tone: 'ink' }), p('text', 'nameA', { x: -0.3, y: -0.3, text: 'A', tone: 'ink' }),
        p('arrow', 'ray2', { x: neat(b[0]), y: neat(b[1]), x2: L, y2: 0, text: 'v_1t', tone: 'blue', show: 1 }), p('dot', 'C', { x: L, y: 0, text: 'C', side: 'right', tone: 'ink', show: 1 }),
        p('arc', 'small', { x: 0, y: 0, r: neat(r2), from: -165, to: -15, tone: 'green', show: 1 }), p('arrow', 'grow', { x: 0, y: 0, x2: neat(d[0]), y2: neat(d[1]), text: 'v_2t', tone: 'green', show: 1 }),
        p('line', 'new', { x: L, y: 0, x2: neat(d[0]), y2: neat(d[1]), tone: 'hot', thick: true, show: 2 }), p('text', 'D', { x: neat(d[0]), y: neat(d[1]), side: 'below', text: z('新的波面', 'new front'), tone: 'hot', show: 2 }),
        p('read', 'r', { is: neat(r / DEG), text: z('折射角 r', 'angle r'), unit: '°', show: 2, ask: true }), p('read', 'ratio', { is: neat(n1 / n2), text: z('下面的波速是上面的几倍', 'speed below ÷ above'), show: 1 }),
      ]
    },
  }),
]
