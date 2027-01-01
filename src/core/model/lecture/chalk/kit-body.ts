/** 生理：动作电位、血液循环、心电图、肾小管、突触、反射弧、激素调节、气体分压、肌节、血型、两次免疫。 */
import { neat, num, p, range } from './kit-parts'
import { type Material,material } from './kit-types'
import type { Part } from './types'

/** 从 a 平滑走到 b 的一段，时间从 t0 到 t1。 */
const ease = (a: string | number, b: string | number, t0: number, t1: number): string => `((${a})+((${b})-(${a}))*(1-cos(pi*(x-${t0})/${neat(t1 - t0)}))/2)`
/** 血走过的站，顺着走一圈。前四站在右边的循环里，是静脉血。 */
const ROUTE = [['上下腔静脉', 'venae cavae'], ['右心房', 'right atrium'], ['右心室', 'right ventricle'], ['肺动脉', 'pulmonary artery'], ['肺部毛细血管', 'lung capillaries'], ['肺静脉', 'pulmonary veins'], ['左心房', 'left atrium'], ['左心室', 'left ventricle'], ['主动脉', 'aorta'], ['全身毛细血管', 'body capillaries']] as const
const STOPS = ['vena cava', 'right atrium', 'right ventricle', 'pulmonary artery', 'lungs', 'pulmonary vein', 'left atrium', 'left ventricle', 'aorta', 'body'] as const
const PLACE: readonly (readonly [number, number])[] = [[-3.4, -1.75], [-3.4, 0], [-1, 0], [-1, 1.75], [0, 3.3], [3.4, 1.75], [3.4, 0], [1, 0], [1, -1.75], [0, -3.3]]
const TYPES = ['A', 'B', 'AB', 'O'] as const
const clumps = (giver: string, taker: string): string[] => [...giver].filter((one) => one !== 'O' && !taker.includes(one))

export const BODY: readonly Material[] = [
  material<{ rest: number; threshold: number; peak: number; stim: number }>({
    name: 'action-potential', title: ['动作电位：到了阈值才爆发', 'The action potential'], course: 'physiology',
    cue: /动作电位|静息电位|阈(?:电位|刺激|值).{0,10}(?:神经|兴奋|去极化)|去极化|复极化|超极化|action potential|resting potential|depolari[sz]|repolari[sz]|all[- ]or[- ]none/i,
    shows: 'membrane voltage over a few milliseconds. Drag the stimulus: below the threshold it just fades, above it the same full spike comes every time',
    inputs: { rest: num(-70, -95, -40, ['静息电位', 'resting potential'], { step: 1, unit: 'mV' }), threshold: num(-55, -80, -20, ['阈电位', 'threshold'], { step: 1, unit: 'mV' }), peak: num(35, 0, 60, ['峰值', 'peak'], { step: 1, unit: 'mV' }), stim: num(20, 0, 40, ['刺激让电位升高', 'the stimulus lifts it by'], { step: 1, unit: 'mV' }) },
    check: ({ rest, threshold }) => (threshold <= rest ? 'the threshold has to be above the resting potential' : undefined),
    parts: ({ rest, threshold, peak, stim }, z) => {
      const fires = rest + stim >= threshold, low = rest - 12, pieces = fires ? `if(x<0.5,rest,if(x<1,${ease('rest', 'rest+stim', 0.5, 1)},if(x<1.5,${ease('rest+stim', 'peak', 1, 1.5)},if(x<2.5,${ease('peak', low, 1.5, 2.5)},if(x<4,${ease(low, 'rest', 2.5, 4)},rest)))))` : `if(x<0.5,rest,if(x<1,${ease('rest', 'rest+stim', 0.5, 1)},rest+stim*exp(-(x-1)*2)))`
      return [
        p('axes', 'plane', { x: [0, 5], y: [neat(rest - 30), neat(Math.max(peak, 0) + 25)], xLabel: 'ms', yLabel: 'mV' }), p('line', 'limit', { x: 0, y: 'threshold', x2: 5, y2: 'threshold', tone: 'hot', dash: true }), p('text', 'nLimit', { x: 4.95, y: 'threshold', side: 'above', text: z('阈电位', 'threshold'), tone: 'hot' }),
        p('curve', 'v', { y: pieces, from: 0, to: 5, tone: 'blue', thick: true }), ...(fires ? [p('text', 'up', { x: 1.16, y: neat(threshold * 0.45), side: 'left', text: z('Na⁺ 进', 'Na⁺ in'), tone: 'green' }), p('text', 'down', { x: 2.08, y: neat(threshold * 0.45), side: 'right', text: z('K⁺ 出', 'K⁺ out'), tone: 'violet' })] : []),
        p('dot', 'push', { x: 1, y: 'rest+stim', tone: 'hot', hollow: true, move: ['stim'] }), p('read', 'fires', { is: fires ? 1 : 0, text: z('这次刺激', 'this stimulus'), options: z('没到阈值，慢慢消失|爆发一次完整的动作电位', 'stays below threshold and fades|sets off one full spike').split('|'), ask: true }), p('read', 'need', { is: 'threshold-rest', text: z('至少要升高', 'it needs at least'), unit: 'mV' }),
      ]
    },
  }),
  material<{ start: string; target: string }>({
    name: 'blood-route', title: ['血液循环：一站一站怎么走', 'The route of the blood'], course: 'physiology',
    cue: /(?:体|肺|血液)循环|(?:左|右)心(?:房|室)|(?:主|肺)动脉|肺静脉|腔静脉|(?:systemic|pulmonary) circulation|(?:left|right) (?:atrium|ventricle)|blood (?:flow|circulation).{0,20}heart/i,
    shows: 'the four chambers, the lungs above and the body below, joined by the big vessels. It follows the blood from any station to any other and counts the passes through the heart',
    inputs: { start: { value: 'vena cava', pick: STOPS }, target: { value: 'body', pick: STOPS } }, end: ({ start, target }) => ((STOPS.indexOf(target as never) - STOPS.indexOf(start as never) + 10) % 10) || 10,
    parts: ({ start, target }, z) => {
      const a = STOPS.indexOf(start as never), steps = (STOPS.indexOf(target as never) - a + 10) % 10 || 10, order = range(steps + 1).map((k) => (a + k) % 10), red = (i: number): boolean => i >= 5 && i <= 8, sides = order.slice(0, -1).filter((i) => i === 2 || i === 7).length + (order.at(-1) === 2 || order.at(-1) === 7 ? 1 : 0)
      const size = (i: number): readonly [number, number] => (i === 4 || i === 9 ? [3.2, 0.9] : [1, 2, 6, 7].includes(i) ? [2, 0.96] : [2.1, 0.9]), when = (i: number): number => order.indexOf(i)
      return [
        p('space', 'sheet', { x: [-4.6, 4.6], y: [-3.85, 3.85] }), p('box', 'heart', { x: 0, y: 0, w: 9, h: 1.5, dash: true, tone: 'muted' }), ...ROUTE.flatMap(([cn, en], i): Part[] => { const [w, h] = size(i), [x, y] = PLACE[i]!, tone = i === 4 || i === 9 ? 'violet' : red(i) ? 'hot' : 'blue', k = when(i), base = { x, y, w, h, square: [1, 2, 6, 7].includes(i), text: z(cn, en) }; return k < 0 ? [p('box', `s${i}`, { ...base, tone: 'muted' })] : [...(k > 0 ? [p('box', `s${i}`, { ...base, tone: 'muted', hide: k })] : []), p('box', `t${i}`, { ...base, tone, fill: true, show: k })] }),
        ...range(steps).map((k) => { const i = order[k]!, j = order[k + 1]!; return p('arrow', `a${k}`, { from: `t${i}`, to: `${k + 1 === 10 ? 't' + String(a) : 't' + String(j)}`, tone: i >= 4 && i <= 8 ? 'hot' : 'blue', show: k + 1 }) }),
        p('read', 'steps', { is: steps, text: z('走了几站', 'stations on the way'), show: steps }), p('read', 'pumps', { is: sides, text: z('经过几次心室', 'ventricles passed'), show: steps, ask: true }),
      ]
    },
  }),
  material<{ rate: number; pr: number; qrs: number; qt: number }>({
    name: 'ecg-beat', title: ['心电图：一次心跳的几个波', 'One heartbeat on an ECG'], course: 'physiology',
    cue: /心电图|P\s*波|QRS|T\s*波|PR\s*间期|QT\s*间期|RR\s*间期|窦性心律|\bECG\b|\bEKG\b|electrocardiogram|(?:PR|QT|RR) interval/i,
    shows: 'two beats on squared paper where one large square is 0.2 s, with P, QRS and T marked and the intervals measured off. Drag the next beat to change the rate',
    inputs: { rate: num(75, 30, 200, ['心率', 'heart rate'], { step: 1, unit: '次/分' }), pr: num(160, 80, 400, ['PR 间期', 'PR interval'], { step: 10, unit: 'ms', opt: true }), qrs: num(80, 60, 200, ['QRS 宽度', 'QRS width'], { step: 10, unit: 'ms', opt: true }), qt: num(380, 200, 600, ['QT 间期', 'QT interval'], { step: 10, unit: 'ms', opt: true }) },
    check: ({ rate, pr, qt }) => ((qt + pr) / 1000 + 0.05 > 60 / rate ? 'at this rate the T wave would run into the next P wave; lower the rate or shorten QT' : undefined),
    parts: ({ rate, pr, qrs, qt }, z) => {
      const gap = 60 / rate, lead = 0.1, q = lead + pr / 1000, w = qrs / 1000, r = q + w / 2, t = q + qt / 1000 - 0.08, bump = (at: number, high: number, wide: number, k: number): string => `${high}*exp(-((x-${neat(at + k * gap)})/${neat(wide)})^2)`, beat = (k: number): string => [bump(lead + Math.min(0.045, pr / 3000), 0.16, 0.025, k), bump(q + w * 0.12, -0.14, w * 0.11, k), bump(r, 1.2, w * 0.16, k), bump(q + w * 0.86, -0.28, w * 0.12, k), bump(t, 0.3, 0.05, k)].join('+').replace(/\+-/g, '-'), wide = neat(gap + q + qt / 1000 + 0.15)
      const mark = (id: string, x1: number, x2: number, y: number, text: string, tone: string): Part[] => [p('line', `${id}l`, { x: neat(x1), y, x2: neat(x2), y2: y, tone, thick: true }), p('text', `${id}t`, { x: neat((x1 + x2) / 2), y, side: 'below', text, tone })]
      return [
        p('axes', 'plane', { x: [0, wide], y: [-1.25, 1.75], xLabel: '', yLabel: '', bare: 'x' }), ...range(Math.floor(wide / 0.2) + 1).map((i) => p('line', `g${i}`, { x: neat(i * 0.2), y: -0.4, x2: neat(i * 0.2), y2: 1.5, tone: 'muted', thin: true })), ...[-0.4, 0.5, 1, 1.5].map((y, i) => p('line', `h${i}`, { x: 0, y, x2: wide, y2: y, tone: 'muted', thin: true })),
        p('curve', 'trace', { y: `${beat(0)}+${beat(1)}`, from: 0, to: wide, tone: 'ink', thick: true }), ...mark('pr', lead, q, -0.5, 'PR', 'blue'), ...mark('qt', q, q + qt / 1000, -0.85, 'QT', 'green'),
        p('text', 'P', { x: neat(lead + Math.min(0.045, pr / 3000)), y: 0.24, side: 'above', text: 'P', tone: 'blue' }), p('text', 'T', { x: neat(t), y: 0.38, side: 'above', text: 'T', tone: 'green' }), p('text', 'Q', { x: neat(r + w * 0.3), y: 0.95, side: 'right', text: 'QRS', tone: 'hot' }), p('line', 'rr', { x: neat(r), y: 1.35, x2: neat(r + gap), y2: 1.35, tone: 'hot', dash: true }), p('text', 'nRR', { x: neat(r + gap / 2), y: 1.35, side: 'below', text: 'RR', tone: 'hot' }), p('dot', 'next', { x: `${neat(r)}+60/rate`, y: 1.35, tone: 'hot', hollow: true, move: ['rate'] }),
        p('read', 'squares', { is: '300/rate', text: z('两个 R 隔几个大格', 'large squares between R waves'), ask: true }), p('read', 'rate', { is: 'rate', text: z('心率', 'rate'), unit: z('次/分', '/min') }), p('read', 'long', { is: pr > 200 ? 2 : pr < 120 ? 0 : 1, text: z('PR 间期', 'PR interval'), options: z('偏短|正常|偏长', 'short|normal|long').split('|') }),
      ]
    },
  }),
  material<{ gfr: number; plasma: number; most: number }>({
    name: 'tubule-limit', title: ['肾糖阈：为什么血糖高了尿里才有糖', 'Renal threshold for glucose'], course: 'physiology',
    cue: /肾糖阈|尿糖|糖尿(?!病)|肾小管.{0,10}重吸收|最大(?:转运|重吸收)|滤过(?:率|负荷)|肾小球滤过|renal threshold|transport maximum|tubular reabsorption|filtered load|glomerular filtration|\bGFR\b/i,
    shows: 'filtered, taken back and lost amounts against the level in plasma: the taking-back line goes flat at its maximum, and only from there on does anything appear in urine. Drag the plasma level',
    inputs: { gfr: num(125, 10, 200, ['滤过率', 'filtration rate'], { step: 5, unit: 'mL/min' }), plasma: num(400, 0, 1000, ['血糖浓度', 'plasma glucose'], { step: 10, unit: 'mg/100 mL' }), most: num(375, 50, 800, ['最多重吸收', 'most it can take back'], { step: 5, unit: 'mg/min' }) },
    parts: ({ gfr, plasma, most }, z) => {
      const edge = most / gfr * 100, wide = neat(Math.max(edge * 1.9, plasma * 1.15)), top = neat(Math.max(wide * gfr / 100, most) * 1.1)
      return [
        p('axes', 'plane', { x: [0, wide], y: [0, top], xLabel: 'mg/100 mL', yLabel: 'mg/min' }), p('curve', 'filtered', { y: 'gfr*x/100', from: 0, to: wide, tone: 'blue', text: z('滤过', 'filtered') }), p('curve', 'back', { y: 'min(gfr*x/100,most)', from: 0, to: wide, tone: 'green', thick: true, text: z('重吸收', 'taken back') }), p('curve', 'lost', { y: 'max(0,gfr*x/100-most)', from: 0, to: wide, tone: 'hot', thick: true, text: z('尿里', 'in urine') }),
        p('line', 'now', { x: 'plasma', y: 0, x2: 'plasma', y2: 'gfr*plasma/100', tone: 'ink', dash: true }), p('dot', 'here', { x: 'plasma', y: 'gfr*plasma/100', tone: 'blue', hollow: true, move: ['plasma'] }), p('dot', 'edge', { x: 'most/gfr*100', y: 0, tone: 'ink' }),
        p('read', 'lost', { is: 'max(0,gfr*plasma/100-most)', text: z('每分钟从尿里丢掉', 'lost in urine'), unit: 'mg', ask: true }), p('read', 'edge', { is: 'most/gfr*100', text: z('从这个浓度开始有尿糖', 'glucose appears from'), unit: 'mg/100 mL' }),
      ]
    },
  }),
  material<{ filtered: number; unit: string; taken: number[] }>({
    name: 'nephron-flow', title: ['肾单位：滤出来的怎么一段段收回去', 'Along the nephron'], course: 'physiology',
    cue: /肾单位|原尿|终尿|近(?:端|曲)小管|髓袢|远(?:端|曲)小管|集合管|尿(?:液)?的(?:形成|生成)|nephron|proximal tubule|loop of henle|distal tubule|collecting duct|urine formation/i,
    shows: 'the tubule as a band that gets thinner: how much is left after the proximal tubule, the loop, the distal tubule and the collecting duct, in the numbers of the lesson',
    inputs: { filtered: num(180, 0.1, 1e6, ['滤出来多少', 'filtered'], { step: 1 }), unit: { value: 'L', is: 'unit of the amount, such as L or mmol' }, taken: { value: [65, 15, 10, 9], most: 4, is: 'percent of the filtered amount taken back in the proximal tubule, loop, distal tubule, collecting duct' } }, end: 4,
    check: ({ taken }) => (taken.length !== 4 || taken.some((v) => v < 0) || taken.reduce((a, b) => a + b, 0) >= 100 ? 'give four percentages that add up to less than 100' : undefined),
    parts: ({ filtered, unit, taken }, z) => {
      const left = [100, ...taken.map((_, i) => 100 - taken.slice(0, i + 1).reduce((a, b) => a + b, 0))], names = z('近端小管|髓袢|远端小管|集合管', 'proximal|loop|distal|collecting').split('|'), h = (v: number): number => Math.max(0.05, v / 100 * 2)
      return [
        p('space', 'sheet', { x: [-1.7, 9.2], y: [-1.95, 2.45] }), p('circle', 'ball', { x: -0.75, y: 0, r: 0.75, fill: true, tone: 'hot' }), p('text', 'nBall', { x: -0.75, y: 0, text: z('肾小球', 'glomerulus'), tone: 'ink' }), p('text', 'in', { x: -0.75, y: 0.8, side: 'above', text: `{${neat(filtered)}} ${unit}`, tone: 'ink' }),
        ...names.flatMap((name, i) => { const x = i * 2, a = h(left[i]!), b = h(left[i + 1]!); return [p('poly', `b${i}`, { points: [`${x + 0.05},${-a / 2}`, `${x + 0.05},${a / 2}`, `${x + 1.95},${b / 2}`, `${x + 1.95},${-b / 2}`], fill: true, tone: 'blue', show: i + 1 }), p('text', `n${i}`, { x: x + 1, y: -1.4, text: name, tone: 'ink', show: i + 1 }), ...(taken[i]! > 0 ? [p('arrow', `u${i}`, { x: x + 1, y: neat((a + b) / 4 + 0.08), x2: x + 1, y2: neat((a + b) / 4 + 0.75), tone: 'green', show: i + 1 }), p('text', `t${i}`, { x: x + 1, y: neat((a + b) / 4 + 0.8), side: 'above', text: `{${taken[i]!}}%`, tone: 'green', show: i + 1 })] : [])] }),
        p('read', 'left', { is: neat(filtered * left[4]! / 100), text: z('最后进尿里', 'ends up in urine'), unit, show: 4, ask: true }), p('read', 'back', { is: neat(100 - left[4]!), text: z('收回去了', 'taken back'), unit: '%', show: 4 }),
      ]
    },
  }),
  material<{ messenger: string; effect: string }>({
    name: 'synapse-steps', title: ['突触：信号怎么从一个神经元传到下一个', 'How a signal crosses a synapse'], course: 'physiology',
    cue: /突触|神经递质|突触(?:前|后)膜|突触(?:小泡|间隙)|乙酰胆碱|(?:兴奋|抑制)性(?:突触|递质)|synap(?:se|tic)|neurotransmitter|acetylcholine|vesicles? (?:release|fuse)/i,
    shows: 'the end of one nerve cell, the gap and the next cell: the impulse lets Ca²⁺ in, vesicles empty into the gap, and the receptors open for Na⁺ or for Cl⁻',
    inputs: { messenger: { value: '乙酰胆碱', en: 'ACh', is: 'the transmitter' }, effect: { value: 'excite', pick: ['excite', 'inhibit'] } }, end: 4,
    parts: ({ messenger, effect }, z) => {
      const on = effect === 'excite', ball = (id: string, x: number, y: number, more: Record<string, number>): Part => p('circle', id, { x, y, r: 0.27, tone: 'violet', ...more }), bits = [-1.5, -1.1, -0.7, 0.35, 0.75, 1.15]
      return [
        p('space', 'sheet', { x: [-4.9, 5], y: [-2.75, 3.4] }), p('poly', 'end', { points: ['-0.5,3.3', '-0.5,2.4', '-2.2,1.7', '-2.3,0.55', '2.3,0.55', '2.2,1.7', '0.5,2.4', '0.5,3.3'], open: true, tone: 'blue', thick: true }), p('poly', 'next', { points: ['-3.3,-0.75', '3.3,-0.75', '3.1,-1.6', '-3.1,-1.6'], tone: 'green', fill: true }),
        p('text', 'nEnd', { x: 2.5, y: 1.5, side: 'right', text: z('突触前', 'sending cell'), tone: 'blue' }), p('text', 'nGap', { x: 2.5, y: -0.1, side: 'right', text: z('突触间隙', 'the gap'), tone: 'muted' }), p('text', 'nNext', { x: 0, y: -1.2, text: z('突触后', 'receiving cell'), tone: 'green' }), ...[-1.1, 0.75].map((x, i) => p('box', `r${i}`, { x, y: -0.66, w: 0.5, h: 0.3, tone: 'green', fill: true })),
        ball('v0', -1.2, 1.35, {}), ball('v1', 0, 1.6, {}), ball('v2', 1.1, 1.35, {}), p('arrow', 'spike', { x: 0, y: 3.2, x2: 0, y2: 2.15, tone: 'hot', thick: true, show: 1 }), p('text', 'nSpike', { x: 0.65, y: 2.95, side: 'right', text: z('兴奋传到末梢', 'impulse arrives'), tone: 'hot', show: 1 }), p('arrow', 'ca', { x: -3.6, y: 1.15, x2: -2, y2: 1.15, text: 'Ca²⁺', tone: 'hot', show: 2 }),
        ...bits.map((x, i) => p('dot', `m${i}`, { x, y: [0.25, 0, -0.25][i % 3]!, tone: 'violet', show: 3 })), p('text', 'nBits', { x: -2.5, y: 0, side: 'left', text: messenger, tone: 'violet', show: 3 }), ...[-1.1, 0.75].map((x, i) => p('arrow', `i${i}`, { x, y: -0.45, x2: x, y2: -2.1, tone: on ? 'hot' : 'blue', show: 4 })), p('text', 'nIon', { x: 1.05, y: -2.05, side: 'right', text: z(on ? 'Na⁺ 流进来' : 'Cl⁻ 流进来', on ? 'Na⁺ flows in' : 'Cl⁻ flows in'), tone: on ? 'hot' : 'blue', show: 4 }),
        p('read', 'then', { is: on ? 1 : 0, text: z('下一个细胞', 'the next cell'), options: z('更难兴奋（更负）|更容易兴奋（去极化）', 'is harder to fire (more negative)|gets closer to firing (depolarised)').split('|'), show: 4, ask: true }),
      ]
    },
  }),
  material<{ cut: string }>({
    name: 'reflex-arc', title: ['反射弧：断在哪里，还有没有反应、有没有感觉', 'A reflex arc and where it is cut'], course: 'physiology',
    cue: /反射弧|反射.{0,10}(?:感受器|效应器|神经中枢)|传(?:入|出)神经|膝跳|缩手反射|非条件反射|reflex arc|(?:knee[- ]jerk|withdrawal) reflex|(?:afferent|efferent|sensory|motor) (?:nerve|neuron)/i,
    shows: 'receptor, sensory nerve, spinal cord, motor nerve and muscle, with the way up to the brain. Cut it anywhere and see what still works: the movement, the feeling, both or neither',
    inputs: { cut: { value: 'none', pick: ['none', 'sensory nerve', 'spinal centre', 'motor nerve', 'way to the brain'] } }, end: 1,
    parts: ({ cut }, z) => {
      const moves = cut === 'none' || cut === 'way to the brain', feels = cut === 'none' || cut === 'motor nerve', at: Readonly<Record<string, readonly [number, number]>> = { 'sensory nerve': [-1.9, 0.9], 'spinal centre': [1.9, 0], 'motor nerve': [-1.9, -0.9], 'way to the brain': [1.9, 1.55] }, spot = at[cut]
      const live = (want: readonly string[]): string => (want.includes(cut) ? 'muted' : 'hot')
      return [
        p('space', 'sheet', { x: [-5.2, 3.9], y: [-1.9, 3.2] }), p('box', 'skin', { x: -4.2, y: 0.9, w: 1.6, h: 0.72, text: z('感受器', 'receptor'), tone: 'blue', fill: true }), p('box', 'muscle', { x: -4.2, y: -0.9, w: 1.6, h: 0.72, text: z('效应器', 'muscle'), tone: 'green', fill: true }), p('circle', 'cord', { x: 1.9, y: 0, r: 1.55, ry: 1.15, tone: 'ink' }), p('text', 'nCord', { x: 2.15, y: 0, text: z('脊髓', 'cord'), tone: 'ink' }), p('box', 'brain', { x: 1.9, y: 2.6, w: 1.9, h: 0.72, text: z('大脑皮层', 'brain'), tone: 'violet', fill: true }),
        p('arrow', 'in', { x: -3.35, y: 0.9, x2: 1.15, y2: 0.45, tone: live(['sensory nerve']) }), p('text', 'nIn', { x: -1.1, y: 1.05, side: 'above', text: z('传入神经', 'sensory nerve'), tone: 'ink' }), p('arrow', 'mid', { x: 1.2, y: 0.38, x2: 1.2, y2: -0.38, tone: live(['sensory nerve', 'spinal centre']) }), p('arrow', 'out', { x: 1.15, y: -0.45, x2: -3.35, y2: -0.9, tone: live(['sensory nerve', 'spinal centre', 'motor nerve']) }), p('text', 'nOut', { x: -1.1, y: -1.05, side: 'below', text: z('传出神经', 'motor nerve'), tone: 'ink' }),
        p('arrow', 'up', { x: 1.9, y: 0.75, x2: 1.9, y2: 2.2, tone: live(['sensory nerve', 'spinal centre', 'way to the brain']) }), ...(spot ? [p('text', 'cut', { x: spot[0], y: spot[1] === 0.9 ? 0.75 : spot[1] === -0.9 ? -0.75 : cut === 'spinal centre' ? 0 : spot[1], text: '✕', big: true, tone: 'ink', ...(cut === 'spinal centre' ? { x: 1.2 } : {}) })] : []),
        p('read', 'moves', { is: moves ? 1 : 0, text: z('刺激感受器，肌肉', 'touch the receptor: the muscle'), options: z('不动|会动', 'stays still|moves').split('|'), show: 1, ask: true }), p('read', 'feels', { is: feels ? 1 : 0, text: z('感觉', 'feeling'), options: z('没有|有', 'none|yes').split('|'), show: 1 }),
      ]
    },
  }),
  material<{ hormones: string[]; change: string }>({
    name: 'hormone-axis', title: ['激素分级调节和负反馈', 'A hormone axis with negative feedback'], course: 'physiology',
    cue: /(?:负|正)反馈.{0,14}(?:激素|调节|垂体|甲状腺)|下丘脑|垂体|促(?:甲状腺|性腺|肾上腺)|分级调节|甲状腺激素|皮质醇|hypothalam|pituitary|negative feedback.{0,20}hormone|\bTSH\b|\bACTH\b|cortisol|thyroid hormone/i,
    shows: 'hypothalamus, pituitary and gland below each other with their hormones, and the dashed lines by which the last one holds the first two back. Change one of them and each level goes up or down',
    inputs: { hormones: { value: ['TRH', 'TSH', '甲状腺激素'], en: ['TRH', 'TSH', 'thyroid hormone'], most: 3, is: 'the three hormones, top to bottom' }, change: { value: 'gland weak', pick: ['gland weak', 'gland overactive', 'pituitary weak', 'pituitary overactive', 'hormone given'] } }, end: 1,
    check: ({ hormones }) => (hormones.length !== 3 ? 'name three hormones, top to bottom' : undefined),
    parts: ({ hormones, change }, z) => {
      const way = ({ 'gland weak': [1, 1, -1], 'gland overactive': [-1, -1, 1], 'pituitary weak': [1, -1, -1], 'pituitary overactive': [-1, 1, 1], 'hormone given': [-1, -1, 1] } as Record<string, number[]>)[change]!, names = z('下丘脑|垂体|腺体', 'hypothalamus|pituitary|gland').split('|'), say = z(({ 'gland weak': '腺体功能减退', 'gland overactive': '腺体功能亢进', 'pituitary weak': '垂体功能减退', 'pituitary overactive': '垂体分泌过多', 'hormone given': '从外面补充激素' } as Record<string, string>)[change]!, change), at = change.startsWith('pituitary') ? 1 : 2, ys = [3.2, 1.6, 0, -1.6]
      return [
        p('space', 'sheet', { x: [-4.7, 4.5], y: [-2.1, 3.75] }), ...names.map((name, i) => p('box', `b${i}`, { x: 0, y: ys[i]!, w: 2.2, h: 0.72, text: name, tone: i === at && change !== 'hormone given' ? 'hot' : 'blue', fill: true })), p('box', 'b3', { x: 0, y: ys[3]!, w: 2.2, h: 0.72, text: z('全身细胞', 'body cells'), tone: 'muted' }), ...hormones.flatMap((name, i) => [p('arrow', `a${i}`, { from: `b${i}`, to: `b${i + 1}`, tone: 'green' }), p('text', `h${i}`, { x: 0.2, y: (ys[i]! + ys[i + 1]!) / 2, side: 'right', text: name, tone: 'green' }), p('text', `w${i}`, { x: -0.25, y: (ys[i]! + ys[i + 1]!) / 2, side: 'left', text: way[i]! > 0 ? '↑' : '↓', big: true, tone: way[i]! > 0 ? 'hot' : 'blue', show: 1 })]),
        p('poly', 'back', { points: ['-1.15,-1.6', '-3,-1.6', '-3,3.2', '-1.35,3.2'], open: true, dash: true, tone: 'violet' }), p('arrow', 'back1', { x: -3, y: 3.2, x2: -1.15, y2: 3.2, tone: 'violet', dash: true }), p('arrow', 'back2', { x: -3, y: 1.6, x2: -1.15, y2: 1.6, tone: 'violet', dash: true }), p('text', 'minus', { x: -3.15, y: 0.7, side: 'left', text: z('负反馈 −', 'feedback −'), tone: 'violet' }), p('text', 'say', { x: 1.35, y: ys[at]!, side: 'right', text: say, tone: 'hot' }),
        ...hormones.map((name, i) => p('read', `r${i}`, { is: way[i]! > 0 ? 1 : 0, text: name, options: z('降低|升高', 'low|high').split('|'), show: 1, ...(i === 1 ? { ask: true } : {}) })),
      ]
    },
  }),
  material<{ oxygen: number[]; carbon: number[] }>({
    name: 'gas-pressure-steps', title: ['气体交换：分压一级级往下走', 'Gas exchange down the pressure steps'], course: 'physiology',
    cue: /气体交换|氧分压|二氧化碳分压|肺泡.{0,10}(?:交换|血液|扩散)|P\s*O\s*[₂2]|P\s*CO\s*[₂2]|gas exchange|partial pressure of (?:oxygen|carbon)|alveol(?:i|ar)/i,
    shows: 'two rows of bars, oxygen and carbon dioxide, in alveoli, arterial blood, cells and venous blood. Oxygen runs down the steps to the cells, carbon dioxide down the other way',
    inputs: { oxygen: { value: [104, 95, 40, 40], most: 4, is: 'O₂ pressure in alveoli, arterial blood, cells, venous blood, mmHg' }, carbon: { value: [40, 40, 46, 45], most: 4, is: 'the same for CO₂' } }, end: 1,
    check: ({ oxygen, carbon }) => (oxygen.length !== 4 || carbon.length !== 4 || [...oxygen, ...carbon].some((v) => v < 0 || v > 760) ? 'give four pressures from 0 to 760 for each gas' : undefined),
    parts: ({ oxygen, carbon }, z) => {
      const names = z('肺泡|动脉血|组织细胞|静脉血', 'alveoli|arterial|cells|venous').split('|'), row = (list: readonly number[], base: number, id: string, tone: string, gas: string): Part[] => { const top = Math.max(...list, 1); return [p('text', `${id}g`, { x: -0.85, y: base + 0.7, side: 'left', text: gas, tone }), p('line', `${id}l`, { x: -0.7, y: base, x2: 6.7, y2: base, tone: 'muted' }), ...list.flatMap((v, i) => [p('box', `${id}${i}`, { x: i * 2, y: neat(base + v / top * 0.75), w: 1, h: neat(Math.max(0.02, v / top * 1.5)), square: true, fill: true, tone }), p('text', `${id}v${i}`, { x: i * 2, y: neat(base + v / top * 1.5), side: 'above', text: `{${v}}`, tone })])] }
      return [
        p('space', 'sheet', { x: [-1.9, 7], y: [-3.1, 2.35] }), ...row(oxygen, 0, 'o', 'hot', 'O₂'), ...row(carbon, -2.5, 'c', 'blue', 'CO₂'), ...names.map((name, i) => p('text', `n${i}`, { x: i * 2, y: -2.8, text: name, tone: 'ink' })),
        ...(oxygen[1]! > oxygen[2]! ? [p('arrow', 'oa', { x: 2.65, y: 0.35, x2: 3.35, y2: 0.35, tone: 'ink', thick: true, show: 1 })] : []), ...(carbon[2]! > carbon[3]! ? [p('arrow', 'ca', { x: 4.65, y: -2.15, x2: 5.35, y2: -2.15, tone: 'ink', thick: true, show: 1 })] : []),
        p('read', 'o', { is: neat(oxygen[1]! - oxygen[2]!), text: z('动脉血比细胞高（O₂）', 'O₂: blood above cells by'), unit: 'mmHg', show: 1, ask: true }), p('read', 'c', { is: neat(carbon[2]! - carbon[1]!), text: z('细胞比动脉血高（CO₂）', 'CO₂: cells above blood by'), unit: 'mmHg', show: 1 }),
      ]
    },
  }),
  material<{ length: number }>({
    name: 'sarcomere', title: ['肌节：缩短时哪一段变、哪一段不变', 'A sarcomere shortening'], course: 'physiology',
    cue: /肌节|粗肌丝|细肌丝|肌丝滑行|明带|暗带|[AIH]\s*带|横桥|肌(?:动|球)蛋白|sarcomere|sliding filament|(?:thick|thin) filament|\b[AIH][- ]band|cross[- ]bridge|actin|myosin/i,
    shows: 'thick filaments in the middle and thin ones from both Z lines. Drag a Z line: the thin ones slide in, the light bands and the H zone shrink, the dark band keeps its length',
    inputs: { length: num(2.6, 2, 3.6, ['肌节长度', 'sarcomere length'], { step: 0.05, unit: 'μm' }) },
    parts: ({ length }, z) => {
      const half = length / 2, thick = 0.8, thin = 1, h = Math.max(0, half - thin), band = (id: string, a: number, b: number, y: number, text: string, tone: string): Part[] => (b - a < 0.05 ? [] : [p('line', id, { x: neat(a), y, x2: neat(b), y2: y, tone, thick: true }), p('text', `${id}t`, { x: neat((a + b) / 2), y, side: 'below', text, tone })])
      return [
        p('space', 'sheet', { x: [-2, 2], y: [-1.45, 0.85] }), ...[-1, 1].map((s) => p('line', `z${s + 1}`, { x: `${s}*length/2`, y: -0.5, x2: `${s}*length/2`, y2: 0.5, tone: 'ink', thick: true })), p('text', 'nZ', { x: 'length/2', y: 0.55, side: 'above', text: z('Z 线', 'Z line'), tone: 'ink' }),
        ...[-0.25, 0.25].map((y, i) => p('line', `m${i}`, { x: -thick, y, x2: thick, y2: y, tone: 'hot', thick: true })), ...[-0.4, 0, 0.4].flatMap((y, i) => [-1, 1].map((s) => p('line', `a${i}_${s + 1}`, { x: `${s}*length/2`, y, x2: `${s}*(length/2-${thin})`, y2: y, tone: 'blue' }))), p('dot', 'pull', { x: 'length/2', y: 0, tone: 'ink', hollow: true, move: ['length'] }),
        ...band('A', -thick, thick, -0.72, z('暗带 A', 'A band'), 'hot'), ...band('H', -h, h, -1.08, z('H 区', 'H zone'), 'violet'), ...band('I', thick, half, -0.72, z('半个明带', 'half I band'), 'blue'),
        p('read', 'a', { is: thick * 2, text: z('暗带', 'A band'), unit: 'μm' }), p('read', 'i', { is: neat(length - thick * 2), text: z('明带', 'I band'), unit: 'μm', ask: true }), p('read', 'h', { is: neat(h * 2), text: z('H 区', 'H zone'), unit: 'μm' }),
      ]
    },
  }),
  material<{ giver: string; taker: string }>({
    name: 'blood-match', title: ['ABO 血型：谁能输给谁', 'ABO blood groups, who can give to whom'], course: 'physiology',
    cue: /血型|输血|凝集(?:原|素|反应)?|\bABO\b|交叉配血|blood (?:group|type|transfusion)|agglutinat|cross[- ]?match/i,
    shows: 'the red cells of the giver with their antigens next to the antibodies in the plasma of the taker, and the whole four by four table with this pair marked',
    inputs: { giver: { value: 'A', pick: TYPES }, taker: { value: 'O', pick: TYPES } }, end: 1,
    parts: ({ giver, taker }, z) => {
      const own = [...giver].filter((one) => one !== 'O'), anti = ['A', 'B'].filter((one) => !taker.includes(one)), bad = clumps(giver, taker), cells = TYPES.flatMap((from, r) => TYPES.map((to, c) => ({ from, to, r, c, bad: clumps(from, to).length > 0 })))
      return [
        p('space', 'sheet', { x: [-4.9, 5.4], y: [-2.7, 2.2] }), p('circle', 'cell', { x: -3, y: 0.9, r: 0.8, fill: true, tone: 'hot' }), p('text', 'nCell', { x: -3, y: 0.9, text: z(`${giver} 型红细胞`, `${giver} cells`), tone: 'ink' }), p('text', 'nGive', { x: -4.1, y: 2, side: 'right', text: z('供血者', 'giver'), tone: 'ink' }), p('text', 'own', { x: -2.05, y: 0.9, side: 'right', text: own.length ? z(`抗原 ${own.join('、')}`, `antigen ${own.join(', ')}`) : z('没有 A、B 抗原', 'no A or B'), tone: 'hot' }),
        p('box', 'plasma', { x: -3, y: -1.45, w: 2, h: 1.1, fill: true, tone: 'blue', text: z(`${taker} 型血浆`, `${taker} plasma`) }), p('text', 'nTake', { x: -4.1, y: -0.55, side: 'right', text: z('受血者', 'taker'), tone: 'ink' }), p('text', 'anti', { x: -1.85, y: -1.45, side: 'right', text: anti.length ? anti.map((one) => z(`抗 ${one}`, `anti-${one}`)).join(z('、', ', ')) : z('没有抗体', 'no antibody'), tone: 'blue' }),
        ...TYPES.flatMap((one, i) => [p('text', `c${i}`, { x: 2.3 + i * 0.8, y: 1.45, text: one, tone: one === taker ? 'blue' : 'muted' }), p('text', `r${i}`, { x: 1.6, y: 0.85 - i * 0.7, text: one, tone: one === giver ? 'hot' : 'muted' })]), p('text', 'top', { x: 3.5, y: 2, text: z('受血者', 'taker'), tone: 'muted' }), ...cells.map(({ from, to, r, c, bad: no }) => p('box', `g${r}${c}`, { x: 2.3 + c * 0.8, y: 0.85 - r * 0.7, w: 0.76, h: 0.66, square: true, text: no ? '✗' : '✓', tone: no ? 'muted' : 'green', fill: from === giver && to === taker, show: 1 })),
        p('box', 'now', { x: 2.3 + TYPES.indexOf(taker as never) * 0.8, y: 0.85 - TYPES.indexOf(giver as never) * 0.7, w: 0.8, h: 0.7, square: true, tone: 'hot', show: 1 }), p('read', 'match', { is: bad.length ? 1 : 0, text: z(`${giver} 输给 ${taker}`, `${giver} to ${taker}`), options: z('不会凝集|会凝集，不能输', 'no clumping|clumps, not allowed').split('|'), show: 1, ask: true }),
      ]
    },
  }),
  material<{ second: number }>({
    name: 'antibody-twice', title: ['第二次遇到同一种抗原：更快、更多', 'First and second immune response'], course: 'physiology',
    cue: /二次免疫|初次免疫|记忆(?:B|T)?\s*细胞|抗体.{0,8}(?:浓度|产生|水平)|加强针|疫苗.{0,12}(?:原理|接种|第二)|(?:primary|secondary) (?:immune )?response|memory (?:B |T )?cells?|booster|antibody (?:level|titer)/i,
    shows: 'antibody over days: a slow low rise after the first meeting, a fast high one after the second, because memory cells are waiting. Drag the second day; the heights are for the shape, not exact',
    inputs: { second: num(40, 20, 90, ['第二次在第几天', 'second meeting on day'], { step: 1, unit: '天' }) }, end: 2,
    parts: ({ second }, z) => {
      const one = (day: string): string => `if(${day}<7,0,1*((${day}-7)/7)^2*exp(2-2*(${day}-7)/7))`, two = (day: string): string => `if(${day}<2,0,6*((${day}-2)/5)^2*exp(2-2*(${day}-2)/5*0.8)*0.64)`, wide = second + 40
      return [
        p('axes', 'plane', { x: [-4, wide], y: [-1.2, 8], xLabel: '', yLabel: '', bare: 'x' }), p('text', 'nY', { x: 0, y: 7.5, side: 'right', text: z('抗体浓度', 'antibody level'), tone: 'ink' }), p('text', 'nX', { x: wide - 1, y: 0, side: 'above', text: z('天', 'days'), tone: 'ink' }), p('curve', 'first', { y: one('x'), from: 0, to: 'second', tone: 'blue', thick: true }), p('arrow', 'm1', { x: 0, y: -1, x2: 0, y2: -0.1, tone: 'blue' }), p('text', 'n1', { x: 1, y: -0.75, side: 'right', text: z('第 1 次接触', 'first meeting'), tone: 'blue' }),
        p('curve', 'later', { y: `${one('x')}+${two('(x-second)')}`, from: 'second', to: wide, tone: 'hot', thick: true, show: 1 }), p('arrow', 'm2', { x: 'second', y: -1, x2: 'second', y2: -0.1, tone: 'hot', show: 1 }), p('text', 'n2', { x: second + 1, y: -0.75, side: 'right', text: z('第 2 次', 'second'), tone: 'hot', show: 1 }), p('dot', 'when', { x: 'second', y: 0, tone: 'hot', hollow: true, move: ['second'], show: 1 }),
        p('read', 'first', { is: 7, text: z('第一次要等几天才有', 'first time, days until any'), show: 2 }), p('read', 'again', { is: 2, text: z('第二次只要几天', 'second time'), show: 2, ask: true }),
      ]
    },
  }),
]
