/** 信号与通信：平移缩放、卷积、调制搬移、抽样重构、极点、收敛域、调幅调频、数字调制、线路码、FFT 蝶形。 */
import { neat, num, p, range, said } from './kit-parts'
import { type Material,material } from './kit-types'
import type { Part } from './types'

const short = (v: number, k = 4): number => neat(Number(v.toPrecision(k)))
const TONES = ['blue', 'hot', 'green', 'violet', 'ink', 'muted'] as const
/** 一串竖杆，像课本上的离散序列。 */
const stems = (id: string, list: readonly number[], from: number, tone: string, more: Record<string, number | string>): Part[] => list.flatMap((v, i) => [...(v ? [p('line', `${id}l${i}`, { x: from + i, y: 0, x2: from + i, y2: v, tone, thick: true, ...more })] : []), p('dot', `${id}d${i}`, { x: from + i, y: v, tone, ...more })])
export const convolve = (x: readonly number[], h: readonly number[]): number[] => range(x.length + h.length - 1).map((n) => x.reduce((s, v, k) => s + v * (h[n - k] ?? 0), 0))
const bitsOk = (text: string): boolean => /^[01]{2,10}$/.test(text)
const SHAPES: Readonly<Record<string, string>> = { ramp: 'if(u>=0,if(u<=2,u/2,0),0)', box: 'if(u>=0,if(u<=2,1,0),0)', triangle: 'max(0,1-abs(u-1))' }
/** 位倒序。 */
export const turned = (i: number, bits: number): number => range(bits).reduce((s, k) => s | (((i >> k) & 1) << (bits - 1 - k)), 0)

export const SIGNAL: readonly Material[] = [
  material<{ shape: string; a: number; b: number }>({
    name: 'shift-and-scale', title: ['x(at − b)：先平移还是先压缩', 'Shifting, flipping and squeezing a signal'], course: 'signals and control',
    cue: /信号的?(?:平移|时移|翻转|反褶|尺度|压缩|缩放)|(?:时移|尺度变换|反褶)|[xf]\s*\(\s*-?\d*\s*t\s*[-+−]\s*\d|time (?:shift|scal|revers)|shift.{0,10}signal|x\(at/i,
    shows: 'the signal and the changed one on one time axis: b shifts it first, a then squeezes, stretches or flips everything about t = 0. Change a and b',
    inputs: { shape: { value: 'ramp', pick: Object.keys(SHAPES) }, a: num(2, -4, 4, ['a', 'a'], { step: 0.5 }), b: num(2, -4, 4, ['b', 'b'], { step: 0.5 }) }, end: 2,
    check: ({ a }) => (Math.abs(a) < 0.25 ? 'a must not be zero' : undefined),
    parts: ({ shape, a, b }, z) => {
      const f = SHAPES[shape]!, at = (u: string): string => f.replace(/\bu\b/g, `(${u})`), ends = [b / a, (b + 2) / a].sort((m, n) => m - n), lo = Math.floor(Math.min(0, b, ends[0]!) - 0.6), hi = Math.ceil(Math.max(2, b + 2, ends[1]!) + 0.6), inner = `${a === 1 ? '' : a === -1 ? '−' : said(a)}t${b ? (b > 0 ? ` − ${b}` : ` + ${-b}`) : ''}`, mid = b ? `t ${b > 0 ? '−' : '+'} ${Math.abs(b)}` : 't', hand = hi >= -lo ? 'right' : 'left', say = neat((hi - lo) * (hi >= -lo ? 0.025 : -0.025))
      return [
        p('axes', 'plane', { x: [lo, hi], y: [-0.25, 1.75], xLabel: 't', yLabel: '' }), p('curve', 'x', { y: at('x'), from: lo, to: hi, tone: 'muted', dash: true }), p('text', 'nx', { x: say, y: 1.58, side: hand, text: z('虚线 x(t)', 'dashed: x(t)'), tone: 'muted' }),
        p('curve', 'moved', { y: at('x-b'), from: lo, to: hi, tone: 'green', show: 1, hide: 2, thick: true }), p('text', 'nm', { x: say, y: 1.33, side: hand, text: z(`先平移：x(${mid})`, `shifted: x(${mid})`), tone: 'green', show: 1, hide: 2 }), p('curve', 'y', { y: at('a*x-b'), from: lo, to: hi, tone: 'hot', thick: true, show: 2 }), p('text', 'ny', { x: say, y: 1.33, side: hand, text: a < 0 ? z(`再压缩翻转：x(${inner})`, `then flipped: x(${inner})`) : z(`再压缩：x(${inner})`, `then squeezed: x(${inner})`), tone: 'hot', show: 2 }),
        p('read', 'from', { is: neat(ends[0]!), text: z('新信号从', 'now it runs from'), show: 2, ask: true }), p('read', 'to', { is: neat(ends[1]!), text: z('到', 'to'), show: 2 }),
      ]
    },
  }),
  material<{ x: number[]; h: number[] }>({
    name: 'convolution-sum', title: ['卷积：每个输入都留下一串回声', 'Convolution as a sum of echoes'], course: 'signals and control',
    cue: /卷积(?:和|积分|定理)|(?:信号|序列|响应|输入).{0,10}卷积(?!神经|核|层|窗)|冲激响应|单位(?:脉冲|冲激|样值)响应|线性时不变|\bLTI\b|convol(?!utional)|impulse response|linear time[- ]invariant/i,
    shows: 'every input sample starts its own copy of the impulse response, in its own colour and size; adding the copies column by column gives the output',
    inputs: { x: { value: [1, 2, 1], most: 5, is: 'input samples from n = 0' }, h: { value: [2, 1, 0.5], most: 5, is: 'impulse response from n = 0' } }, end: ({ x }) => x.length + 1,
    parts: ({ x, h }, z) => {
      const y = convolve(x, h), last = x.length + 1, N = y.length, hi = Math.max(0.1, ...y, ...x, ...h), lo = Math.min(0, ...y, ...x, ...h), pad = (hi - lo) * 0.2, runs = x.map((v) => h.map((w) => neat(v * w)))
      const piles = range(N).map((n) => { let up = 0, down = 0; return x.flatMap((_, k) => { const v = runs[k]![n - k]; if (v === undefined || !v) return []; const base = v > 0 ? up : down; if (v > 0) up += v; else down += v; return [{ k, base, v }] }) })
      return [
        p('axes', 'in', { x: [-0.6, N - 0.4], y: [neat(lo - pad * 0.4), neat(Math.max(...x, ...h, 0.1) + pad)], xLabel: 'n', yLabel: '' }), ...x.flatMap((v, k) => stems(`x${k}_`, [v], k, TONES[k % 5]!, { in: 'in' })), p('text', 'nx', { x: N - 1.1, y: neat(Math.max(...x, ...h, 0.1) + pad * 0.5), text: z('输入 x[n]', 'input x[n]'), tone: 'ink', in: 'in' }),
        p('axes', 'out', { x: [-0.6, N - 0.4], y: [neat(lo - pad * 0.4), neat(hi + pad)], xLabel: 'n', yLabel: '' }), ...piles.flatMap((list, n) => list.map(({ k, base, v }) => p('box', `p${n}_${k}`, { x: n, y: neat(base + v / 2), w: 0.5, h: neat(Math.abs(v)), square: true, fill: true, tone: TONES[k % 5]!, show: k + 1, in: 'out' }))), ...y.map((v, n) => p('text', `y${n}`, { x: n, y: neat(Math.max(v, 0)), side: 'above', text: said(short(v, 3)), tone: 'ink', show: last, in: 'out' })),
        p('text', 'ny', { x: N - 1.1, y: neat(hi + pad * 0.55), text: z('输出 y[n]', 'output y[n]'), tone: 'ink', in: 'out' }), p('read', 'n', { is: N, text: z('输出有几个样值', 'samples in the output'), show: last }), p('read', 'top', { is: neat(hi === Math.max(...y) ? hi : Math.max(...y)), text: z('最大的是', 'the largest'), show: last, ask: true }),
      ]
    },
  }),
  material<{ fm: number; fc: number }>({
    name: 'spectrum-moves', title: ['调制：把频谱搬到载波两边', 'Modulation moves the spectrum'], course: 'signals and control',
    cue: /频(?:谱|移).{0,8}(?:搬移|特性|性质)|频移|(?:上|下)边带|双边带|单边带|\b(?:DSB|SSB)\b|载波频率|(?:double|single)[- ]sideband|sidebands?|frequency shift|carrier frequency/i,
    shows: 'the spectrum around zero, and after multiplying with a carrier two half-height copies around plus and minus the carrier, each twice as wide as the message',
    inputs: { fm: num(4, 0.001, 1e6, ['信号最高频率', 'highest message frequency'], { step: 0.5, unit: 'kHz' }), fc: num(20, 0.002, 1e7, ['载波频率', 'carrier'], { step: 1, unit: 'kHz' }) }, end: 1,
    check: ({ fm, fc }) => (fc < fm ? 'the carrier has to be above the message frequency, or the copies overlap' : fc / fm > 40 ? 'the message is too narrow to see beside this carrier' : undefined),
    parts: ({ fm, fc }, z) => {
      const W = neat((fc + fm) * 1.22), tri = (id: string, c: number, h: number, tone: string, show: number): Part[] => [p('poly', `${id}l`, { points: [`${neat(c - fm)},0`, `${neat(c)},${h}`, `${neat(c)},0`], fill: true, tone, show, in: show ? 'after' : 'before' }), p('poly', `${id}r`, { points: [`${neat(c)},0`, `${neat(c)},${h}`, `${neat(c + fm)},0`], fill: true, tone: tone === 'blue' ? 'violet' : tone, show, in: show ? 'after' : 'before' })]
      return [
        p('axes', 'before', { x: [-W, W], y: [0, 1.35], xLabel: 'kHz', yLabel: '' }), ...tri('m', 0, 1, 'blue', 0), p('text', 'nb', { x: neat(W * 0.55), y: 1.15, text: z('原来的频谱', 'before'), tone: 'ink', in: 'before' }), p('axes', 'after', { x: [-W, W], y: [0, 1.35], xLabel: 'kHz', yLabel: '' }), ...tri('p', fc, 0.5, 'blue', 1), ...tri('n', -fc, 0.5, 'blue', 1), p('text', 'na', { x: neat(W * 0.5), y: 1.15, text: z('乘上载波以后', 'after the carrier'), tone: 'ink', in: 'after' }),
        p('read', 'band', { is: '2*fm', text: z('占用带宽', 'bandwidth'), unit: 'kHz', show: 1, ask: true }), p('read', 'low', { is: 'fc-fm', text: z('从', 'from'), unit: 'kHz', show: 1 }), p('read', 'high', { is: 'fc+fm', text: z('到', 'to'), unit: 'kHz', show: 1 }),
      ]
    },
  }),
  material<{ samples: number[]; }>({
    name: 'sinc-rebuild', title: ['从抽样点拼回原信号', 'Rebuilding a signal from its samples'], course: 'signals and control',
    cue: /(?:信号|抽样|采样|取样).{0,8}(?:重构|重建|恢复|还原|内插)|内插(?:公式|函数)|理想低通.{0,10}(?:恢复|重构)|sinc|reconstruct.{0,14}(?:sample|signal)|interpolat.{0,14}sample/i,
    shows: 'each sample puts up one sinc wave that is zero at all other samples; adding them fills the space in between exactly',
    inputs: { samples: { value: [0.3, 1, 0.8, -0.4, -0.9, -0.2, 0.6], most: 9, is: 'the sample values, one per sampling period' } }, end: 2,
    check: ({ samples }) => (samples.length < 3 ? 'give at least three samples' : undefined),
    parts: ({ samples }, z) => {
      const N = samples.length, top = Math.max(0.1, ...samples.map(Math.abs)), sinc = (i: number): string => `(${neat(samples[i]!)})*if(abs(x-${i})<0.0001,1,sin(pi*(x-${i}))/(pi*(x-${i})))`
      return [
        p('axes', 'plane', { x: [-0.8, N - 0.2], y: [neat(-top * 1.35), neat(top * 1.5)], xLabel: 't / T', yLabel: '' }), ...samples.map((_, i) => p('curve', `s${i}`, { y: sinc(i), from: -0.8, to: N - 0.2, tone: TONES[1 + i % 3]!, thin: true, show: 1 })), p('curve', 'all', { y: samples.map((_, i) => sinc(i)).join('+'), from: -0.8, to: N - 0.2, tone: 'blue', thick: true, show: 2 }), ...stems('x', samples, 0, 'ink', {}),
        p('read', 'zero', { is: 0, text: z('每个波在别的抽样点上的值', 'each wave at the other samples'), show: 1 }), p('read', 'limit', { is: 0.5, text: z('能恢复的最高频率是抽样频率的', 'highest frequency it can hold, in sampling rates'), show: 2, ask: true }),
      ]
    },
  }),
  material<{ sigma: number; omega: number }>({
    name: 'pole-place', title: ['极点在哪，响应就长什么样', 'Where the pole is and how the response looks'], course: 'signals and control',
    cue: /极点.{0,16}(?:位置|左半|右半|响应|稳定)|零极点|s\s*(?:平面|域)|(?:系统|闭环).{0,6}稳定(?:性)?|特征根|pole.{0,16}(?:location|half|plane|stab)|s-plane|poles and zeros|left[- ]half plane/i,
    shows: 'a pole pair in the s-plane and the response it gives: left of the axis it dies away, right of it grows, the height sets how fast it swings. Drag the pole',
    inputs: { sigma: num(-1, -4, 2, ['实部 σ', 'real part σ'], { step: 0.1 }), omega: num(4, 0, 10, ['虚部 ω', 'imaginary part ω'], { step: 0.5 }) },
    parts: ({ sigma, omega }, z) => {
      const T = 5, grow = Math.exp(Math.max(0, sigma) * T), top = neat(grow * 1.3), far = Math.max(4, omega) * 1.25
      return [
        p('axes', 'plane', { x: [-4.5, 2.6], y: [neat(-far), neat(far)], xLabel: 'σ', yLabel: 'jω' }), p('box', 'left', { x: -2.25, y: 0, w: 4.5, h: neat(far * 2), square: true, fill: true, tone: 'green', in: 'plane' }), p('text', 'nl', { x: -2.6, y: neat(far * 0.88), text: z('稳定', 'stable'), tone: 'green', in: 'plane' }), p('dot', 'pole', { x: 'sigma', y: 'omega', tone: 'hot', hollow: true, move: ['sigma', 'omega'], in: 'plane' }), ...(omega > 0 ? [p('dot', 'pair', { x: 'sigma', y: '-omega', tone: 'hot', in: 'plane' })] : []),
        p('axes', 'time', { x: [0, T], y: [-top, top], xLabel: 't', yLabel: '' }), p('curve', 'h', { y: 'exp(sigma*x)*cos(omega*x)', from: 0, to: T, tone: 'blue', thick: true, in: 'time' }), p('curve', 'up', { y: 'exp(sigma*x)', from: 0, to: T, tone: 'muted', dash: true, in: 'time' }), p('curve', 'down', { y: '-exp(sigma*x)', from: 0, to: T, tone: 'muted', dash: true, in: 'time' }),
        p('read', 'state', { is: Math.abs(sigma) < 1e-9 ? 1 : sigma < 0 ? 0 : 2, text: z('这样的响应', 'the response'), options: z('会消失，系统稳定|一直荡下去，临界|越来越大，不稳定', 'dies away: stable|keeps swinging: marginal|grows: unstable').split('|'), ask: true }), ...(sigma ? [p('read', 'tau', { is: neat(1 / Math.abs(sigma)), text: z('时间常数', 'time constant'), unit: 's' })] : []),
      ]
    },
  }),
  material<{ poles: number[]; side: string }>({
    name: 'z-region', title: ['Z 变换的收敛域', 'Region of convergence of a z-transform'], course: 'signals and control',
    cue: /收敛域|[zZ]\s*(?:变换|平面|域)|单位圆.{0,10}(?:稳定|极点|收敛)|(?:右|左|双)边序列|region of convergence|z-?transform|z-plane|unit circle.{0,12}(?:stab|pole)/i,
    shows: 'the poles and the unit circle with the region of convergence shaded: outside the outermost pole for a right-sided sequence, inside the innermost for a left-sided one, a ring for both',
    inputs: { poles: { value: [0.5, 2], most: 4, is: 'real poles' }, side: { value: 'right', pick: ['right', 'left', 'two-sided'] } },
    check: ({ poles, side }) => { const radii = [...new Set(poles.map((v) => Math.abs(v)))]; return !poles.length || radii.some((v) => v === 0 || v > 20) ? 'give poles between 0 and 20 in size' : side === 'two-sided' && radii.length < 2 ? 'a two-sided sequence needs two poles of different size' : undefined },
    parts: ({ poles, side }, z) => {
      const radii = [...new Set(poles.map((v) => Math.abs(v)))].sort((a, b) => a - b), cut = radii.findIndex((v) => v > 1), split = cut > 0 ? cut : Math.max(1, radii.length - 1), [inner, outer] = side === 'right' ? [radii.at(-1)!, Infinity] : side === 'left' ? [0, radii[0]!] : [radii[split - 1]!, radii[split]!], R = neat(Math.max(1.35, radii.at(-1)! * 1.35)), far = Math.min(outer, R * 1.6), turn = (r: number, back = false): string[] => range(61).map((i) => { const a = (back ? 60 - i : i) * Math.PI / 30; return `${neat(Math.max(-R, Math.min(R, r * Math.cos(a))))},${neat(Math.max(-R, Math.min(R, r * Math.sin(a))))}` }), good = inner < 1 && outer > 1
      return [
        p('axes', 'plane', { x: [-R, R], y: [-R, R], xLabel: 'Re', yLabel: 'Im', equal: true }), p('poly', 'region', { points: inner > 0 ? [...turn(far), ...turn(inner, true)] : turn(far), fill: true, thin: true, tone: 'green' }), ...radii.map((r, i) => p('circle', `r${i}`, { x: 0, y: 0, r, tone: 'green', dash: true })), p('circle', 'unit', { x: 0, y: 0, r: 1, tone: 'ink' }), ...poles.map((v, i) => p('text', `p${i}`, { x: v, y: 0, text: '×', big: true, tone: 'hot' })),
        p('read', 'from', { is: inner, text: z('|z| 要大于', '|z| above'), ask: true }), ...(Number.isFinite(outer) ? [p('read', 'to', { is: outer, text: z('又要小于', 'and below') })] : []), p('read', 'good', { is: good ? 0 : 1, text: z('单位圆', 'the unit circle'), options: z('在收敛域里，稳定|不在收敛域里，不稳定', 'is inside: stable|is not inside: not stable').split('|') }),
      ]
    },
  }),
  material<{ how: string; fc: number; depth: number }>({
    name: 'am-and-fm', title: ['调幅和调频：信号藏在哪', 'Amplitude and frequency modulation'], course: 'signals and control',
    cue: /调幅|调频|\b(?:AM|FM)\b|包络(?:检波|线)?|调(?:制|幅)(?:指数|度|系数)|过调制|(?:amplitude|frequency) modulat|envelope|modulation (?:index|depth)|overmodulat/i,
    shows: 'the message above and the sent wave below: in AM its height follows the message, in FM its height stays and the wiggles crowd together where the message is high',
    inputs: { how: { value: 'AM', pick: ['AM', 'FM'] }, fc: num(14, 6, 24, ['一个信号周期里载波几圈', 'carrier cycles per message period'], { step: 1, opt: true }), depth: num(0.6, 0, 1.6, ['调幅度（调频时是频偏的比例）', 'depth'], { step: 0.05 }) },
    parts: ({ how, depth }, z) => {
      const am = how === 'AM', top = am ? 1 + depth : 1, send = am ? '(1+depth*cos(2*pi*x))*cos(2*pi*fc*x)' : 'cos(2*pi*fc*x+min(depth,0.8)*fc*sin(2*pi*x))'
      return [
        p('axes', 'message', { x: [0, 1.5], y: [-1.5, 1.7], xLabel: '', yLabel: '', bare: true }), p('curve', 'm', { y: 'cos(2*pi*x)', from: 0, to: 1.5, tone: 'green', thick: true, in: 'message' }), p('text', 'nm', { x: 0.5, y: 1.25, text: z('要传的信号', 'message'), tone: 'green', in: 'message' }),
        p('axes', 'sent', { x: [0, 1.5], y: [neat(-top * 1.25), neat(top * 1.45)], xLabel: '', yLabel: '', bare: true }), p('text', 'ns', { x: 0.75, y: neat(top * 1.28), text: z('送出去的波', 'the sent wave'), tone: 'blue', in: 'sent' }), ...[0, 1, 2].map((i) => p('curve', `s${i}`, { y: send, from: i / 2, to: (i + 1) / 2, tone: 'blue', in: 'sent' })), ...(am ? [p('curve', 'up', { y: '1+depth*cos(2*pi*x)', from: 0, to: 1.5, tone: 'hot', dash: true, in: 'sent' }), p('curve', 'down', { y: '-1-depth*cos(2*pi*x)', from: 0, to: 1.5, tone: 'hot', dash: true, in: 'sent' })] : []),
        p('read', 'state', am ? { is: depth > 1 ? 1 : 0, text: z('包络', 'the envelope'), options: z('和信号一个样，能直接检出来|翻过头了，检出来会失真', 'has the shape of the message|folds over: distorted').split('|'), ask: true } : { is: 0, text: z('信号藏在', 'the message is in'), options: [z('疏密里，高度不变', 'the crowding, not the height')], ask: true }), ...(am ? [p('read', 'share', { is: short(depth ** 2 / (2 + depth ** 2) * 100, 3), text: z('边带占的功率', 'power in the sidebands'), unit: '%' })] : []),
      ]
    },
  }),
  material<{ how: string; bits: string }>({
    name: 'keying', title: ['数字调制：0 和 1 用什么波来送', 'Sending bits with a carrier'], course: 'signals and control',
    cue: /数字调制|(?:幅移|频移|相移)键控|\b(?:[24]ASK|OOK|[24]?FSK|[248]?B?PSK|QPSK|(?:16|64)?QAM)\b|星座图|码元|(?:amplitude|frequency|phase)[- ]shift keying|constellation|digital modulation|symbol rate/i,
    shows: 'the bits as a square wave and the sent wave under it: ASK switches it on and off, FSK changes how fast it wiggles, PSK turns it upside down',
    inputs: { how: { value: 'PSK', pick: ['ASK', 'FSK', 'PSK'] }, bits: { value: '10110', is: 'the bits, 2 to 10' } },
    check: ({ bits }) => (bitsOk(bits) ? undefined : 'write 2 to 10 bits'),
    parts: ({ how, bits }, z) => {
      const n = bits.length, wave = (bit: string, i: number): string => (how === 'ASK' ? (bit === '1' ? `sin(4*pi*(x-${i}))` : '0') : how === 'FSK' ? `sin(${bit === '1' ? 6 : 2}*pi*(x-${i}))` : `${bit === '1' ? '' : '-'}sin(4*pi*(x-${i}))`)
      return [
        p('axes', 'plane', { x: [0, n], y: [-1.5, 4], xLabel: '', yLabel: '', bare: true }), p('poly', 'bits', { points: [...bits].flatMap((bit, i) => [`${i},${2.2 + Number(bit)}`, `${i + 1},${2.2 + Number(bit)}`]), open: true, tone: 'green', thick: true }), ...[...bits].flatMap((bit, i) => [p('text', `b${i}`, { x: i + 0.5, y: 3.55, text: bit, tone: 'green', big: true }), p('curve', `w${i}`, { y: wave(bit, i), from: i, to: i + 1, tone: bit === '1' ? 'blue' : 'hot', thick: true }), ...(i ? [p('line', `c${i}`, { x: i, y: -1.35, x2: i, y2: 3.3, tone: 'muted', dash: true, thin: true })] : [])]),
        p('read', 'what', { is: how === 'ASK' ? 0 : how === 'FSK' ? 1 : 2, text: z('0 和 1 差在', '0 and 1 differ in'), options: z('有没有波|波的快慢|波的正反', 'wave or no wave|how fast it wiggles|which way up it starts').split('|'), ask: true }), ...(how === 'PSK' ? [p('read', 'flips', { is: [...bits].filter((bit, i) => i && bit !== bits[i - 1]).length, text: z('波形翻了几次', 'times the wave flips') })] : []),
      ]
    },
  }),
  material<{ how: string; bits: string }>({
    name: 'line-code', title: ['线路码：电平怎么代表 0 和 1', 'Line codes'], course: 'signals and control',
    cue: /曼彻斯特|(?:非)?归零码|\b(?:NRZI?|RZ|AMI|HDB3)\b|线路码|基带(?:信号|传输)|自同步|位同步|manchester|line (?:code|coding)|return[- ]to[- ]zero|bipolar code/i,
    shows: 'the same bits in plain NRZ, in Manchester code with a jump in the middle of every bit, and in AMI where the ones take turns up and down',
    inputs: { bits: { value: '1011000', is: 'the bits, 2 to 10' }, how: { value: 'all', pick: ['all', 'NRZ', 'Manchester', 'AMI'], opt: true } },
    check: ({ bits }) => (bitsOk(bits) ? undefined : 'write 2 to 10 bits'),
    parts: ({ bits, how }, z) => {
      const n = bits.length, list = (['NRZ', 'Manchester', 'AMI'] as const).filter((one) => how === 'all' || how === one), y = (k: number): number => -k * 1.9
      let sign = -1
      const runs: Record<string, number[][]> = { NRZ: [...bits].map((bit, i) => [i, bit === '1' ? 1 : -1, i + 1, bit === '1' ? 1 : -1]), Manchester: [...bits].map((bit, i) => { const a = bit === '1' ? 1 : -1; return [i, a, i + 0.5, a, i + 0.5, -a, i + 1, -a] }), AMI: [...bits].map((bit, i) => { if (bit === '1') sign = -sign; const a = bit === '1' ? sign : 0; return [i, a, i + 1, a] }) }, flips = (one: string): number => { const flat = runs[one]!.flat(), levels = flat.filter((_, i) => i % 2); return levels.filter((v, i) => i && v !== levels[i - 1]).length }
      return [
        p('space', 'sheet', { x: [-2.2 * n / 7 - 0.4, n + 0.1], y: [y(list.length - 1) - 0.8, 1.35] }), ...[...bits].map((bit, i) => p('text', `b${i}`, { x: i + 0.5, y: 1.05, text: bit, tone: 'green' })), ...range(n + 1).map((i) => p('line', `g${i}`, { x: i, y: 0.8, x2: i, y2: y(list.length - 1) - 0.7, tone: 'muted', dash: true, thin: true })),
        ...list.flatMap((one, k) => [p('text', `n${one}`, { x: -0.15, y: y(k), side: 'left', text: one === 'Manchester' ? z('曼彻斯特', 'Manchester') : one, tone: 'ink' }), p('line', `z${one}`, { x: 0, y: y(k), x2: n, y2: y(k), tone: 'muted', thin: true }), p('poly', `w${one}`, { points: runs[one]!.flatMap((row) => range(row.length / 2).map((j) => `${row[j * 2]},${neat(y(k) + row[j * 2 + 1]! * 0.55)}`)), open: true, tone: TONES[k]!, thick: true })]),
        ...list.map((one) => p('read', one.toLowerCase(), { is: flips(one), text: z(`${one === 'Manchester' ? '曼彻斯特' : one} 跳变几次`, `jumps in ${one}`), ask: one === 'Manchester' })),
      ]
    },
  }),
  material<{ n: string }>({
    name: 'butterfly', title: ['FFT 的蝶形：八个点三级做完', 'The butterflies of the FFT'], course: 'signals and control',
    cue: /蝶形|快速傅里叶|\bFFT\b|基\s*[-–]?\s*2|位(?:倒|反)序|butterfl(?:y|ies)|fast fourier|radix-?2|bit[- ]revers/i,
    shows: 'inputs in bit-reversed order on the left and the crossing pairs stage by stage: every stage doubles the size of the pieces that are already done',
    inputs: { n: { value: '8', pick: ['4', '8'] } }, end: ({ n }) => Math.log2(Number(n)),
    parts: ({ n }, z) => {
      const N = Number(n), L = Math.log2(N), y = (i: number): number => -i * 0.72, x = (s: number): number => s * 2.1
      return [
        p('space', 'sheet', { x: [-1.1, x(L) + 1.1], y: [y(N - 1) - 0.5, 1.1] }), ...range(N).flatMap((i) => [p('text', `x${i}`, { x: -0.15, y: y(i), side: 'left', text: `x[${turned(i, L)}]`, tone: 'ink' }), p('text', `X${i}`, { x: x(L) + 0.15, y: y(i), side: 'right', text: `X[${i}]`, tone: 'hot', show: L })]),
        ...range(L).flatMap((s) => { const half = 2 ** s; return [p('text', `s${s}`, { x: x(s) + 1.05, y: 0.75, text: z(`第 ${s + 1} 级`, `stage ${s + 1}`), tone: 'muted', show: s + 1 }), ...range(N).flatMap((i): Part[] => { const top = !(i & half), mate = top ? i + half : i - half; return [p('line', `a${s}_${i}`, { x: x(s), y: y(i), x2: x(s + 1), y2: y(i), tone: top ? 'blue' : 'green', show: s + 1 }), p('line', `c${s}_${i}`, { x: x(s), y: y(i), x2: x(s + 1), y2: y(mate), tone: top ? 'blue' : 'green', show: s + 1 })] })] }), ...range(L + 1).flatMap((s) => range(N).map((i) => p('circle', `d${s}_${i}`, { x: x(s), y: y(i), r: 0.06, fill: true, tone: 'ink', show: s }))),
        p('read', 'fast', { is: N / 2 * L, text: z('复数乘法次数', 'complex multiplications'), show: L, ask: true }), p('read', 'slow', { is: N * N, text: z('直接算要', 'computed directly'), show: L }),
      ]
    },
  }),
]
