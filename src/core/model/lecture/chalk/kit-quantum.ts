/** 近代物理：能级和谱线、玻尔轨道、光电效应、物质波、康普顿散射、X 射线、半衰期、三种射线、链式反应、质量亏损。 */
import { neat, num, p, range } from './kit-parts'
import { type Material,material } from './kit-types'
import type { Part } from './types'

const short = (v: number, k = 4): number => neat(Number(v.toPrecision(k)))
const RAD = Math.PI / 180
/** 氢原子一类的能级差对应的波长，nm。 */
export const waveOf = (Z: number, a: number, b: number): number => 1239.842 / (13.6057 * Z * Z * Math.abs(1 / a ** 2 - 1 / b ** 2))

export const QUANTUM: readonly Material[] = [
  material<{ from: number; to: number; Z: number }>({
    name: 'level-jump', title: ['能级跃迁：吸收或放出一份光', 'A jump between energy levels'], course: 'modern physics',
    cue: /能级(?:图|跃迁|差)?|跃迁|氢原子(?:光谱|能级)|巴耳末|莱曼|帕邢|里德伯|发射光谱|吸收光谱|energy levels?|balmer|lyman|paschen|rydberg|(?:emission|absorption) (?:spectrum|line)/i,
    shows: 'the levels of hydrogen getting closer towards zero, the jump as an arrow with its energy, and the photon that goes in or out with its wavelength',
    inputs: { from: num(3, 1, 7, ['从 n', 'from n'], { step: 1 }), to: num(2, 1, 7, ['到 n', 'to n'], { step: 1 }), Z: num(1, 1, 3, ['核电荷数 Z', 'nuclear charge Z'], { step: 1, opt: true }) }, end: 1,
    check: ({ from, to }) => (from === to ? 'start and end are the same level' : undefined),
    parts: ({ from, to, Z }, z) => {
      const E = (n: number): number => -13.6057 * Z * Z / n ** 2, gap = E(to) - E(from), out = gap < 0, wave = waveOf(Z, from, to), H = 5.6, y = (n: number): number => neat(-H * Math.sqrt(1 / n ** 2) * (1 / n) ** 0.15), tops = range(7, 1), x = 2.6, see = wave >= 380 && wave <= 750
      return [
        p('space', 'sheet', { x: [-1.25, 6.9], y: [-H - 0.5, 0.75] }), p('line', 'zero', { x: 0, y: 0, x2: 4.6, y2: 0, tone: 'muted', dash: true }), p('text', 'n0', { x: 4.7, y: 0.05, side: 'right', text: '0 eV', tone: 'muted' }),
        ...tops.flatMap((n) => { const used = n === from || n === to; return [p('line', `l${n}`, { x: 0, y: y(n), x2: 4.6, y2: y(n), tone: used ? 'ink' : 'muted', thick: used }), ...(n <= 3 || (used && Math.abs(n - (n === from ? to : from)) > 0 && n <= 5) ? [p('text', `t${n}`, { x: -0.1, y: y(n), side: 'left', text: `n=${n}`, tone: used ? 'ink' : 'muted' }), p('text', `e${n}`, { x: 4.7, y: y(n), side: 'right', text: `${short(E(n), 3)} eV`.replace('-', '−'), tone: used ? 'ink' : 'muted' })] : [])] }),
        p('arrow', 'jump', { x, y: y(from), x2: x, y2: y(to), tone: 'hot', thick: true, show: 1 }), p('curve', 'photon', { t: [0, 1], x: out ? `${x + 0.35}+1.35*t` : `${x - 1.7}+1.35*t`, y: `${neat((y(from) + y(to)) / 2)}+0.13*sin(6*pi*t)`, tone: 'violet', thick: true, show: 1 }), p('text', 'say', { x: out ? x + 1.05 : x - 1.05, y: neat((y(from) + y(to)) / 2 - 0.25), side: 'below', text: out ? z('放出', 'out') : z('吸收', 'in'), tone: 'violet', show: 1 }),
        p('read', 'E', { is: short(Math.abs(gap)), text: out ? z('放出的光子能量', 'photon energy given out') : z('要吸收的光子能量', 'photon energy needed'), unit: 'eV', show: 1, ask: true }), p('read', 'wave', { is: short(wave), text: z('波长', 'wavelength'), unit: 'nm', show: 1 }), p('read', 'see', { is: see ? 1 : wave < 380 ? 0 : 2, text: z('这是', 'that is'), options: z('紫外线|看得见的光|红外线', 'ultraviolet|visible light|infrared').split('|'), show: 1 }),
      ]
    },
  }),
  material<{ n: number }>({
    name: 'bohr-orbits', title: ['玻尔轨道：一圈刚好几个波', 'Bohr orbits: a whole number of waves'], course: 'modern physics',
    cue: /玻尔(?:模型|理论|轨道|半径|原子)|轨道半径.{0,10}(?:量子|n\^?2)|定态|角动量量子化|电子.{0,8}驻波|bohr (?:model|orbit|radius|atom)|quanti[sz]ed (?:orbit|angular momentum)/i,
    shows: 'the allowed orbits with radii growing as 1, 4, 9, 16, and on the chosen one the electron wave closing on itself after exactly n wavelengths',
    inputs: { n: num(3, 1, 5, ['量子数 n', 'quantum number n'], { step: 1 }) }, end: 1,
    parts: ({ n }, z) => {
      const k = Math.round(n), big = k + 1, R = (i: number): number => i ** 2 / big ** 2 * 3, r = R(k), a = Math.min(0.26, r * 0.22)
      return [
        p('space', 'sheet', { x: [-3.7, 3.7], y: [-3.5, 3.5] }), ...range(big, 1).map((i) => p('circle', `o${i}`, { x: 0, y: 0, r: neat(R(i)), tone: i === k ? 'ink' : 'muted', dash: i !== k })), p('circle', 'core', { x: 0, y: 0, r: 0.07, tone: 'hot', fill: true }), p('curve', 'wave', { t: [0, 1], x: `(${neat(r)}+${neat(a)}*sin(2*pi*${k}*t))*cos(2*pi*t)`, y: `(${neat(r)}+${neat(a)}*sin(2*pi*${k}*t))*sin(2*pi*t)`, tone: 'blue', thick: true, show: 1 }),
        p('read', 'r', { is: short(0.0529177 * k * k, 4), text: z('轨道半径', 'radius'), unit: 'nm', ask: true }), p('read', 'E', { is: short(-13.6057 / k ** 2), text: z('能量', 'energy'), unit: 'eV' }), p('read', 'waves', { is: k, text: z('一圈几个波长', 'wavelengths round the orbit'), show: 1 }),
      ]
    },
  }),
  material<{ f: number; W: number }>({
    name: 'photoelectric', title: ['光电效应：频率不够，再亮也没用', 'The photoelectric effect'], course: 'modern physics',
    cue: /光电效应|逸出功|截止(?:频率|电压)|遏止电压|极限频率|光电子|photoelectric|work function|stopping (?:voltage|potential)|threshold frequency/i,
    shows: 'largest energy of the electrons against the frequency of the light: nothing below the threshold, a straight line with slope h above it. Drag the frequency',
    inputs: { f: num(8, 0, 40, ['光的频率', 'frequency of the light'], { step: 0.1, unit: '×10¹⁴ Hz' }), W: num(2.3, 0.5, 8, ['逸出功', 'work function'], { step: 0.05, unit: 'eV' }) },
    parts: ({ f, W }, z) => {
      const h = 0.4135667, f0 = W / h, wide = neat(Math.max(f0 * 2, f * 1.2, 12)), top = neat(Math.max(h * wide - W, 1) * 1.1)
      return [
        p('axes', 'plane', { x: [0, wide], y: [neat(-W * 1.15), top], xLabel: '×10¹⁴ Hz', yLabel: 'eV' }), p('line', 'below', { x: 0, y: '-W', x2: neat(f0), y2: 0, tone: 'muted', dash: true }), p('curve', 'E', { y: `${h}*x-W`, from: neat(f0), to: wide, tone: 'blue', thick: true }), p('text', 'nW', { x: neat(wide * 0.03), y: '-W', side: 'right', text: '−W = −{W}', tone: 'muted' }), p('dot', 'f0', { x: neat(f0), y: 0, tone: 'green', text: z('极限频率', 'threshold'), side: 'above' }), p('dot', 'here', { x: 'f', y: `max(0,${h}*f-W)`, tone: 'hot', hollow: true, move: ['f'] }),
        p('read', 'E', { is: `max(0,${h}*f-W)`, text: z('光电子最大动能', 'largest energy of the electrons'), unit: 'eV', ask: true }), p('read', 'f0', { is: short(f0), text: z('极限频率', 'threshold frequency'), unit: '×10¹⁴ Hz' }), p('read', 'light', { is: `${h}*f`, text: z('一个光子的能量', 'energy of one photon'), unit: 'eV' }),
      ]
    },
  }),
  material<{ U: number; d: number; L: number }>({
    name: 'electron-fringes', title: ['电子的双缝：一个个来，还是有条纹', 'Electrons through two slits'], course: 'modern physics',
    cue: /电子.{0,8}(?:双缝|干涉|衍射)|德布罗意|物质波|波粒二象性|electron (?:diffraction|interference)|double[- ]slit.{0,20}electron|de broglie|matter wave|wave[- –]particle/i,
    shows: 'single electrons landing one after another: at first they look scattered at random, after many the same fringes appear that a wave of wavelength h/p would make',
    inputs: { U: num(50, 1, 1e5, ['加速电压', 'accelerating voltage'], { step: 10, unit: 'V' }), d: num(200, 1, 1e5, ['缝距', 'slit distance'], { step: 10, unit: 'nm' }), L: num(1, 0.01, 100, ['到屏的距离', 'distance to the screen'], { step: 0.1, unit: 'm' }) }, end: 3,
    parts: ({ U, d, L }, z) => {
      const wave = 1.226426 / Math.sqrt(U) / Math.sqrt(1 + U * 9.784756e-7), step = wave / d * L * 1000, W = 6, counts = [12, 60, 190, 420], spots: [number, number][] = []
      let seed = 7; const dice = (): number => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648 }
      while (spots.length < 420) { const x = (dice() - 0.5) * W, y = dice() * 2.3; if (dice() < Math.cos(Math.PI * x) ** 2 * Math.exp(-((x / 2.4) ** 2))) spots.push([neat(x), neat(y)]) }
      return [
        p('space', 'sheet', { x: [-W / 2 - 0.2, W / 2 + 0.2], y: [-0.95, 3.75] }), p('box', 'screen', { x: 0, y: 1.15, w: W + 0.2, h: 2.5, square: true, tone: 'ink' }), ...[0, 1, 2, 3].flatMap((k) => spots.slice(k ? counts[k - 1]! : 0, counts[k]).map(([x, y], i) => p('circle', `e${k}_${i}`, { x, y, r: 0.028, fill: true, tone: 'blue', show: k }))),
        p('curve', 'chance', { y: '2.55+0.95*cos(pi*x)^2*exp(-(x/2.4)^2)', from: -W / 2, to: W / 2, tone: 'hot', thick: true, show: 3 }), p('dim', 'gap', { x: 0, y: -0.45, x2: 1, y2: -0.45, text: `${short(step, 3)} mm`, tone: 'ink', show: 2 }), p('read', 'wave', { is: short(wave * 1000), text: z('电子的波长', 'wavelength of the electron'), unit: 'pm', ask: true }), p('read', 'gap', { is: short(step), text: z('条纹间距', 'distance of the fringes'), unit: 'mm', show: 2 }),
      ]
    },
  }),
  material<{ wave: number; angle: number }>({
    name: 'compton', title: ['康普顿散射：光子撞了电子，波长变长', 'Compton scattering'], course: 'modern physics',
    cue: /康普顿|光子.{0,8}(?:撞|碰|散射).{0,6}电子|散射角.{0,10}波长|compton|photon.{0,12}(?:hits|scatter).{0,12}electron/i,
    shows: 'photon in, photon out at an angle with a longer wave, electron kicked the other way: the change depends only on the angle. Turn the angle',
    inputs: { wave: num(71, 0.1, 1e5, ['入射波长', 'wavelength before'], { step: 1, unit: 'pm' }), angle: num(90, 0, 180, ['散射角', 'scattering angle'], { step: 1, unit: '°' }) },
    parts: ({ wave, angle }, z) => {
      const more = 2.42631 * (1 - Math.cos(angle * RAD)), next = wave + more, E = (w: number): number => 1239.842 / w, kick = E(wave) - E(next), back = Math.atan2(E(next) * Math.sin(angle * RAD), E(wave) - E(next) * Math.cos(angle * RAD)), [cx, sx] = [Math.cos(angle * RAD), Math.sin(angle * RAD)], waves = (n: number, x0: number, dx: number, dy: number, y0: number, from: number, to: number): Record<string, string | number[]> => ({ t: [from, to], x: `${neat(x0)}+${neat(dx)}*t-${neat(0.16 * dy)}*sin(2*pi*${n}*t)`, y: `${neat(y0)}+${neat(dy)}*t+${neat(0.16 * dx)}*sin(2*pi*${n}*t)` })
      return [
        p('space', 'sheet', { x: [-3.5, 3.5], y: [-2.5, 2.7] }), p('line', 'axis', { x: 0, y: 0, x2: 3.3, y2: 0, tone: 'muted', dash: true }), p('curve', 'in', { ...waves(2.4, -3.3, 1, 0, 0, 0, 2.9), tone: 'blue', thick: true }), p('text', 'nIn', { x: -2.2, y: -0.28, side: 'below', text: 'λ = {wave} pm', tone: 'blue' }), p('circle', 'e', { x: 0, y: 0, r: 0.13, fill: true, tone: 'green' }),
        p('curve', 'out', { ...waves(1.6, 0, cx, sx, 0, 0.3, 2.3), tone: 'hot', thick: true }), ...(kick > 1e-6 * E(wave) ? [p('arrow', 'kick', { x: 0, y: 0, x2: neat(1.7 * Math.cos(-back)), y2: neat(1.7 * Math.sin(-back)), tone: 'green', thick: true }), p('text', 'nE', { x: neat(2.05 * Math.cos(-back)), y: neat(2.05 * Math.sin(-back)), text: z('电子', 'electron'), tone: 'green' })] : []), ...(angle > 12 ? [p('arc', 'theta', { x: 0, y: 0, r: 0.75, from: 0, to: 'angle', tone: 'ink', text: angle > 35 ? '{angle}°' : '' })] : []),
        p('read', 'more', { is: short(more), text: z('波长变长了', 'wavelength longer by'), unit: 'pm', ask: true }), p('read', 'next', { is: short(next), text: z('散射后的波长', 'wavelength after'), unit: 'pm' }), p('read', 'kick', { is: short(kick), text: z('电子得到', 'energy of the electron'), unit: 'keV' }),
      ]
    },
  }),
  material<{ U: number; Z: number }>({
    name: 'xray-spectrum', title: ['X 射线谱：连续的一片加两根尖峰', 'An X-ray spectrum'], course: 'modern physics',
    cue: /X\s*(?:射|光)线?(?:谱|管|的产生)|轫致辐射|特征(?:谱线|X)|莫塞莱|最短波长|x-?ray (?:spectrum|tube)|bremsstrahlung|characteristic (?:line|x-?ray)|moseley|cut-?off wavelength/i,
    shows: 'intensity against wavelength: a smooth hump that starts abruptly at the shortest wavelength the voltage allows, with the two sharp lines of the target metal on it. Drag the voltage',
    inputs: { U: num(35, 2, 200, ['管电压', 'tube voltage'], { step: 1, unit: 'kV' }), Z: num(42, 20, 80, ['靶的原子序数', 'atomic number of the target'], { step: 1 }) },
    parts: ({ U, Z }, z) => {
      const least = 1239.842 / U, ka = 1239.842 / (10.2043e-3 * (Z - 1) ** 2), kb = 1239.842 / (12.0939e-3 * (Z - 1) ** 2), edge = 13.6057e-3 * (Z - 1) ** 2, lines = U > edge, wide = neat(Math.max(least * 4.5, lines ? ka * 1.4 : 0)), top = 0.55, peak = (x: number, h: number): Part => p('poly', x === ka ? 'Ka' : 'Kb', { points: [`${neat(x - wide * 0.007)},${neat(hump(x, least) * top)}`, `${neat(x)},${h}`, `${neat(x + wide * 0.007)},${neat(hump(x, least) * top)}`], open: true, tone: 'hot', thick: true })
      return [
        p('axes', 'plane', { x: [0, wide], y: [0, 1.22], xLabel: 'pm', yLabel: z('强度', 'intensity') }), p('poly', 'hump', { points: range(81).map((i) => { const x = least + (wide - least) * i / 80; return `${neat(x)},${neat(hump(x, least) * top)}` }), open: true, tone: 'blue', thick: true }), ...(lines ? [peak(ka, 1), peak(kb, 0.74), p('text', 'nA', { x: neat(ka), y: 1.02, side: 'above', text: 'Kα', tone: 'hot' }), p('text', 'nB', { x: neat(kb - wide * 0.012), y: 0.74, side: 'left', text: 'Kβ', tone: 'hot' })] : []),
        p('dot', 'cut', { x: neat(least), y: 0, tone: 'green' }), p('read', 'least', { is: short(least), text: z('最短波长', 'shortest wavelength'), unit: 'pm', ask: true }), p('read', 'lines', { is: lines ? 0 : 1, text: z('特征谱线', 'the sharp lines'), options: z('打得出来|电压不够，打不出来', 'appear|need a higher voltage').split('|') }), ...(lines ? [p('read', 'ka', { is: short(ka, 3), text: z('Kα 大约在', 'Kα at about'), unit: 'pm' })] : []),
      ]
    },
  }),
  material<{ half: number; t: number; start: number; unit: string }>({
    name: 'half-life', title: ['半衰期：每过一段就剩一半', 'Half-life'], course: 'modern physics',
    cue: /(?:放射|碘|镭|铀|钴|同位素|原子核|核素).{0,12}半衰期|半衰期.{0,12}(?:放射|原子核|核素|同位素|衰变)|放射性(?:衰变|元素)|衰变(?:规律|常数|曲线)|碳\s*[-–]?\s*14|(?:radioactive|isotope|nucle|sample).{0,20}half[- ]?li(?:fe|ves)|half[- ]?li(?:fe|ves).{0,20}(?:radioactive|isotope|nucle|sample)|radioactive decay|decay constant|carbon[- ]14/i,
    shows: 'a block of 100 nuclei of which more and more have decayed, and the falling curve with a mark after every half-life. Drag the time',
    inputs: { half: num(8, 1e-6, 1e12, ['半衰期', 'half-life'], { step: 0.5 }), t: num(16, 0, 1e13, ['过了多久', 'time passed'], { step: 1 }), start: num(100, 1e-9, 1e12, ['原来有', 'at the start'], { step: 10, opt: true }), unit: { value: '天', en: 'days', opt: true, is: 'unit of time' } },
    check: ({ half, t }) => (t / half > 12 ? 'after more than twelve half-lives nothing is left to see' : undefined),
    parts: ({ half, t, start, unit }, z) => {
      const left = 2 ** (-t / half), many = Math.round(left * 100), wide = neat(Math.max(4.4, t / half * 1.12) * half), marks = range(Math.min(4, Math.floor(wide / half)), 1), order = range(100).map((i) => (i * 37 + 11) % 100)
      return [
        p('space', 'block', { x: [-0.8, 9.8], y: [-0.8, 9.8] }), ...order.map((spot, i) => p('circle', `n${i}`, { x: spot % 10, y: Math.floor(spot / 10), r: 0.36, fill: true, tone: i < many ? 'hot' : 'muted', in: 'block' })),
        p('axes', 'plane', { x: [0, wide], y: [0, neat(start * 1.15)], xLabel: unit, yLabel: z('还剩', 'left') }), p('curve', 'N', { y: 'start*2^(-x/half)', from: 0, to: wide, tone: 'blue', thick: true, in: 'plane' }), ...marks.map((k) => p('line', `m${k}`, { x: neat(k * half), y: 0, x2: neat(k * half), y2: neat(start / 2 ** k), tone: 'muted', dash: true, in: 'plane' })), p('dot', 'here', { x: 't', y: 'start*2^(-t/half)', tone: 'hot', hollow: true, move: ['t'], in: 'plane' }),
        p('read', 'left', { is: 'start*2^(-t/half)', text: z('还剩', 'left'), ask: true }), p('read', 'share', { is: short(left * 100), text: z('占原来的', 'share of the start'), unit: '%' }), p('read', 'halves', { is: short(t / half), text: z('过了几个半衰期', 'half-lives passed') }),
      ]
    },
  }),
  material<{ how: string }>({
    name: 'three-rays', title: ['三种射线：谁偏、谁不偏、谁挡得住', 'Alpha, beta and gamma rays'], course: 'modern physics',
    cue: /[αβγ]\s*(?:射线|粒子|衰变)|三种射线|(?:阿尔法|贝塔|伽马|伽玛)射线|穿透(?:力|能力|本领)|(?:alpha|beta|gamma) (?:rays?|particles?|decay|radiation)|penetrating power/i,
    shows: 'the three rays leaving one source: in a magnetic or electric field alpha bends a little one way, beta a lot the other way, gamma not at all; or how far each gets through paper, aluminium and lead',
    inputs: { how: { value: 'magnetic', pick: ['magnetic', 'electric', 'shield'], is: 'what they pass: a magnetic field into the board, an electric field, or sheets' } }, end: 1,
    parts: ({ how }, z) => {
      const names = ['α', 'β', 'γ'], tones = ['hot', 'blue', 'green']
      if (how === 'shield') {
        const walls = [1.7, 3.3, 5], reach = [1.55, 3.15, 5.75], sheets = z('纸|铝板|铅块', 'paper|aluminium|lead').split('|')
        return [p('space', 'sheet', { x: [-0.9, 6.4], y: [-2.1, 1.5] }), ...walls.map((x, i) => p('box', `w${i}`, { x, y: 0, w: [0.08, 0.28, 0.9][i]!, h: 2.7, square: true, fill: true, tone: 'muted' })), ...sheets.map((text, i) => p('text', `s${i}`, { x: walls[i]!, y: -1.7, text, tone: 'ink' })), ...names.flatMap((text, i) => [p('text', `n${i}`, { x: -0.35, y: 0.95 - i * 0.95, text, big: true, tone: tones[i]! }), p('arrow', `r${i}`, { x: 0, y: 0.95 - i * 0.95, x2: reach[i]!, y2: 0.95 - i * 0.95, tone: tones[i]!, thick: true, show: 1, dash: i === 2 })]), p('read', 'through', { is: 2, text: z('穿得最远的是', 'the one that gets furthest'), options: names, show: 1, ask: true })]
      }
      const magnetic = how === 'magnetic', bend = (sign: number, k: number): Record<string, string | number[]> => (magnetic ? { t: [0, k > 1 ? 1.9 : 0.335], x: `${sign * (k > 1 ? 1.3 : 10)}*(1-cos(t))`, y: `${k > 1 ? 1.3 : 10}*sin(t)` } : { t: [0, 1], x: `${sign * (k > 1 ? 2.4 : 0.9)}*t^2`, y: `${k > 1 ? 2.3 : 3.1}*t` })
      return [
        p('space', 'sheet', { x: [-3.3, 3.3], y: [-1.15, 3.9] }), p('box', 'block', { x: 0, y: -0.55, w: 1.3, h: 0.8, square: true, fill: true, tone: 'muted' }), p('circle', 'source', { x: 0, y: -0.35, r: 0.1, fill: true, tone: 'ink' }),
        ...(magnetic ? range(4).flatMap((i) => range(5).map((j) => p('text', `x${i}_${j}`, { x: -2.85 + j * 1.425, y: 0.35 + i * 0.95, text: '×', tone: 'muted' }))) : [p('box', 'minus', { x: -2.95, y: 1.7, w: 0.2, h: 3, square: true, fill: true, tone: 'blue' }), p('box', 'plus', { x: 2.95, y: 1.7, w: 0.2, h: 3, square: true, fill: true, tone: 'hot' }), p('text', 'm', { x: -2.95, y: 3.5, text: '−', big: true, tone: 'blue' }), p('text', 'pl', { x: 2.95, y: 3.5, text: '+', big: true, tone: 'hot' })]),
        p('arrow', 'gamma', { x: 0, y: -0.15, x2: 0, y2: 3.3, tone: 'green', thick: true, show: 1 }), p('curve', 'alpha', { ...bend(-1, 1), tone: 'hot', thick: true, show: 1 }), p('curve', 'beta', { ...bend(1, 3), tone: 'blue', thick: true, show: 1 }), p('text', 'nG', { x: 0, y: 3.6, text: 'γ', big: true, tone: 'green', show: 1 }), p('text', 'nA', { x: magnetic ? -1.05 : -0.95, y: magnetic ? 3.5 : 3.45, text: 'α', big: true, tone: 'hot', show: 1 }), p('text', 'nB', { x: magnetic ? 2.05 : 2.45, y: magnetic ? 1.0 : 2.62, text: 'β', big: true, tone: 'blue', show: 1 }),
        p('read', 'straight', { is: 2, text: z('不偏的是', 'the one that goes straight'), options: names, show: 1, ask: true }),
      ]
    },
  }),
  material<{ k: number; rounds: number }>({
    name: 'chain-reaction', title: ['链式反应：一代比一代多还是少', 'A chain reaction'], course: 'modern physics',
    cue: /链式反应|(?:核|铀).{0,4}裂变|增殖(?:系数|因数)|临界(?:质量|体积)|控制棒|chain reaction|(?:nuclear )?fission|multiplication factor|critical mass|control rod/i,
    shows: 'neutrons splitting nuclei generation by generation: with every split setting off k new ones, the number explodes for k above 1, holds at 1 and dies out below it',
    inputs: { k: num(2, 0.5, 3, ['每次裂变再引起几次', 'new splits per split, k'], { step: 0.1 }), rounds: num(4, 2, 60, ['看几代', 'generations'], { step: 1 }) }, end: 3,
    parts: ({ k, rounds }, z) => {
      const counts = range(4).map((g) => Math.round(k ** g)), slim = k < 1.5, gap = (g: number): number => Math.min(0.55, 4.9 / Math.max(1, counts[g]!)), x = (g: number): number => g * 1.75, y = (g: number, i: number): number => neat(((counts[g]! - 1) / 2 - i) * gap(g)), many = Math.round(rounds), wide = Math.max(4, many), top = Math.max(1, k ** wide)
      return [
        p('space', 'split', { x: [-0.6, 6], y: [-2.6, 2.6] }), ...range(4).flatMap((g) => range(counts[g]!).flatMap((i): Part[] => [p('circle', `u${g}_${i}`, { x: x(g), y: y(g, i), r: slim ? 0.25 : neat(Math.min(0.2, gap(g) * 0.42)), fill: true, tone: 'hot', show: g, in: 'split' }), ...(g ? [p('arrow', `n${g}_${i}`, { x: x(g - 1) + 0.3, y: y(g - 1, Math.floor(i * counts[g - 1]! / counts[g]!)), x2: x(g) - 0.3, y2: y(g, i), tone: 'blue', thin: counts[g]! > 9, show: g, in: 'split' })] : []), ...(slim && counts[g] === 1 && g < 3 ? [0.75, -0.75].map((dy, s) => p('arrow', `lost${g}_${s}`, { x: x(g) + 0.22, y: dy * 0.35, x2: x(g) + 0.85, y2: dy * 1.25, tone: 'muted', dash: true, show: g, in: 'split' })) : [])])),
        p('axes', 'plane', { x: [0, wide], y: [0, neat(top * 1.12)], xLabel: z('代', 'generation'), yLabel: z('裂变数', 'splits') }), p('curve', 'grow', { y: 'k^x', from: 0, to: wide, tone: k > 1 ? 'hot' : k < 1 ? 'green' : 'blue', thick: true, in: 'plane' }), p('dot', 'end', { x: many, y: neat(k ** many), tone: 'ink', in: 'plane' }),
        p('read', 'many', { is: short(k ** many), text: z(`第 ${many} 代`, `generation ${many}`), show: 3, ask: true }), p('read', 'state', { is: Math.abs(k - 1) < 1e-9 ? 1 : k > 1 ? 0 : 2, text: z('所以反应', 'so the reaction'), options: z('越来越猛|稳稳地烧|自己熄掉', 'runs away|burns steadily|dies out').split('|'), show: 3 }),
      ]
    },
  }),
  material<{ before: string[]; after: string[]; m1: number[]; m2: number[] }>({
    name: 'mass-defect', title: ['质量亏损：少掉的质量变成能量', 'Mass defect: the missing mass is energy'], course: 'modern physics',
    cue: /质量亏损|结合能|(?:核|氘|氚).{0,4}聚变|核(?:反应|能).{0,10}(?:释放|能量)|质能方程|E\s*=\s*mc|mass defect|binding energy|nuclear (?:fusion|fission)|fusion (?:of|reaction|reactor).{0,16}(?:nucle|hydrogen|deuter|helium)|mass[- –]energy/i,
    shows: 'the nuclei going in and the ones coming out on a balance: the products are lighter, and the missing mass times c² is the energy set free',
    inputs: { before: { value: ['²H', '³H'], most: 3, is: 'what goes in' }, m1: { value: [2.014102, 3.016049], most: 3, is: 'their masses in u' }, after: { value: ['⁴He', 'n'], most: 4, is: 'what comes out' }, m2: { value: [4.002602, 1.008665], most: 4, is: 'their masses in u' } }, end: 2,
    check: ({ before, after, m1, m2 }) => (before.length !== m1.length || after.length !== m2.length ? 'every nucleus needs its mass' : m1.concat(m2).some((v) => v < 0) ? 'masses are positive' : undefined),
    parts: ({ before, after, m1, m2 }, z) => {
      const a = m1.reduce((s, v) => s + v, 0), b = m2.reduce((s, v) => s + v, 0), lost = a - b, E = lost * 931.494, tilt = lost > 0 ? 0.28 : lost < 0 ? -0.28 : 0, pan = (side: number, names: readonly string[], sum: number, show: number, tone: string): Part[] => { const x = side * 2.2, y = 0.9 + side * tilt; return [p('line', `s${side}a`, { x, y, x2: x - 1.1, y2: y - 1.1, tone: 'muted' }), p('line', `s${side}b`, { x, y, x2: x + 1.1, y2: y - 1.1, tone: 'muted' }), p('line', `pan${side}`, { x: x - 1.3, y: y - 1.1, x2: x + 1.3, y2: y - 1.1, tone: 'ink', thick: true }), ...names.flatMap((text, i) => { const at = x + (i - (names.length - 1) / 2) * 0.66; return [p('circle', `c${side}_${i}`, { x: at, y: y - 0.78, r: 0.3, fill: true, tone, show }), p('text', `t${side}_${i}`, { x: at, y: y - 0.78, text, tone: 'ink', show })] }), p('text', `m${side}`, { x, y: y - 1.45, text: `${neat(sum)} u`, tone, show })] }
      return [
        p('space', 'sheet', { x: [-3.8, 3.8], y: [-2.1, 1.7] }), p('line', 'post', { x: 0, y: 0.9, x2: 0, y2: -1.7, tone: 'ink', thick: true }), p('line', 'foot', { x: -0.7, y: -1.7, x2: 0.7, y2: -1.7, tone: 'ink', thick: true }), p('line', 'beam', { x: -2.2, y: 0.9 - tilt, x2: 2.2, y2: 0.9 + tilt, tone: 'ink', thick: true }), ...pan(-1, before, a, 0, 'blue'), ...pan(1, after, b, 1, 'green'), ...(lost > 0 ? [p('text', 'free', { x: 0, y: 1.4, text: z(`少了 ${neat(Number(lost.toFixed(6)))} u`, `${neat(Number(lost.toFixed(6)))} u missing`), tone: 'hot', show: 2 })] : []),
        p('read', 'lost', { is: neat(Number(lost.toFixed(6))), text: z('质量少了', 'mass lost'), unit: 'u', show: 2 }), p('read', 'E', { is: short(E), text: E >= 0 ? z('放出能量', 'energy set free') : z('能量（负的是要吸收）', 'energy, negative when it is taken in'), unit: 'MeV', show: 2, ask: true }),
      ]
    },
  }),
]
/** 连续谱的形状：从最短波长起，冒个头再慢慢落。 */
function hump(x: number, least: number): number { const t = x / least; return t <= 1 ? 0 : (t - 1) / t ** 3 / (4 / 27) }
