/** 人工智能：拟合直线、过拟合、阈值和 ROC、混淆矩阵、交叉验证、神经元、网络参数量、激活函数、下降路线、卷积池化、感受野、决策树、近邻、正则、注意力形状、softmax。 */
import { lineThrough } from './kit-assay'
import { neat, num, p, range, roomy, rowOf, said, through, wordWide } from './kit-parts'
import { type Material,material } from './kit-types'
import type { Part } from './types'

const bounds = (list: readonly number[], pad = 0.15): [number, number] => { const [a, b] = [Math.min(...list), Math.max(...list)], room = (b - a || 1) * pad; return [neat(a - room), neat(b + room)] }
/** 最小二乘多项式：先把 x 缩到 −1 到 1，再解正规方程。返回算值的函数。 */
export function polyFit(x: readonly number[], y: readonly number[], degree: number): (v: number) => number {
  const [lo, hi] = [Math.min(...x), Math.max(...x)], to = (v: number): number => (hi === lo ? 0 : (v - lo) / (hi - lo) * 2 - 1), n = degree + 1, rows = x.map((v) => range(n).map((k) => to(v) ** k))
  const m = range(n).map((i) => [...range(n).map((j) => rows.reduce((s, row) => s + row[i]! * row[j]!, 0)), rows.reduce((s, row, r) => s + row[i]! * y[r]!, 0)])
  for (let c = 0; c < n; c++) { const best = range(n - c, c).reduce((a, b) => (Math.abs(m[b]![c]!) > Math.abs(m[a]![c]!) ? b : a), c); [m[c], m[best]] = [m[best]!, m[c]!]; for (let r = 0; r < n; r++) if (r !== c) { const f = m[r]![c]! / m[c]![c]!; for (let k = c; k <= n; k++) m[r]![k]! -= f * m[c]![k]! } }
  const w = m.map((row, i) => row[n]! / row[i]!)
  return (v) => w.reduce((s, k, i) => s + k * to(v) ** i, 0)
}
/** 正例比反例分高的比例，就是 ROC 下面的面积。 */
export const aucOf = (yes: readonly number[], no: readonly number[]): number => yes.reduce((s, a) => s + no.reduce((t, b) => t + (a > b ? 1 : a === b ? 0.5 : 0), 0), 0) / (yes.length * no.length)
export const impurity = (counts: readonly number[], how: string): number => { const all = counts.reduce((a, b) => a + b, 0), share = counts.map((v) => v / all).filter((v) => v > 0); return how === 'gini' ? 1 - share.reduce((s, v) => s + v * v, 0) : -share.reduce((s, v) => s + v * Math.log2(v), 0) }
const ACTS: Readonly<Record<string, readonly [string, string]>> = { sigmoid: ['1/(1+exp(-x))', 'exp(-x)/(1+exp(-x))^2'], tanh: ['(exp(x)-exp(-x))/(exp(x)+exp(-x))', '1-((exp(x)-exp(-x))/(exp(x)+exp(-x)))^2'], relu: ['max(0,x)', 'if(x>0,1,0)'], 'leaky relu': ['if(x>0,x,0.1*x)', 'if(x>0,1,0.1)'], step: ['if(x>=0,1,0)', '0'] }
const act = (how: string, v: number): number => (how === 'sigmoid' ? 1 / (1 + Math.exp(-v)) : how === 'tanh' ? Math.tanh(v) : how === 'relu' ? Math.max(0, v) : how === 'leaky relu' ? (v > 0 ? v : 0.1 * v) : how === 'step' ? Number(v >= 0) : v)
const short = (v: number, k = 3): number => neat(Number(v.toFixed(k)))
const TONES = ['blue', 'hot', 'green', 'violet', 'ink', 'muted']

export const LEARN: readonly Material[] = [
  material<{ x: number[]; y: number[]; k: number; b: number }>({
    name: 'fit-line', title: ['拟合一条直线：让误差平方加起来最小', 'Fitting a line by least squares'], course: 'machine learning',
    cue: /最小二乘|线性回归|回归(?:直线|方程)|残差|均方误差|\bMSE\b|拟合(?:直线|一条)|least squares|linear regression|residuals?|best[- ]fit line|mean squared error/i,
    shows: 'points and a line with the gap at every point drawn in. Drag the line: the mean of the squared gaps changes, and the dashed line is the one where it is smallest',
    inputs: { x: { value: [1, 2, 3, 4, 5], most: 14, is: 'x of the points' }, y: { value: [2, 4, 5, 4, 6], most: 14, is: 'y of the points' }, k: num(0.4, -50, 50, ['斜率', 'slope'], { step: 0.05 }), b: num(2, -500, 500, ['截距', 'intercept'], { step: 0.1 }) }, end: 1,
    check: ({ x, y }) => (x.length !== y.length || x.length < 3 ? 'x and y need the same number of entries, at least three' : new Set(x).size < 2 ? 'the x values are all the same' : undefined),
    parts: ({ x, y, k, b }, z) => {
      const best = lineThrough(x, y), [x0, x1] = bounds(x, 0.12), mse = (s: number, c: number): number => x.reduce((sum, v, i) => sum + (y[i]! - s * v - c) ** 2, 0) / x.length, end = neat(x1 - (x1 - x0) * 0.06), [y0, y1] = bounds([...y, best.k * x0 + best.b, best.k * x1 + best.b, k * x0 + b, k * x1 + b], 0.1)
      return [
        p('axes', 'plane', { x: [Math.min(0, x0), x1], y: [Math.min(0, y0), y1] }), ...x.map((v, i) => p('line', `g${i}`, { x: v, y: y[i]!, x2: v, y2: `k*${v}+b`, tone: 'hot' })), p('curve', 'line', { y: 'k*x+b', tone: 'blue', thick: true }), p('curve', 'best', { y: `${neat(best.k)}*x+${neat(best.b)}`, tone: 'green', dash: true, show: 1 }), ...x.map((v, i) => p('dot', `p${i}`, { x: v, y: y[i]!, tone: 'ink' })),
        p('dot', 'grip', { x: end, y: `k*${end}+b`, tone: 'blue', hollow: true, move: ['k'] }), p('read', 'mse', { is: short(mse(k, b)), text: z('现在的均方误差', 'mean squared error now'), ask: true }), p('read', 'least', { is: short(mse(best.k, best.b)), text: z('最小能到', 'smallest possible'), show: 1 }), p('read', 'slope', { is: short(best.k), text: z('那时斜率', 'slope there'), show: 1 }), p('read', 'cut', { is: short(best.b), text: z('截距', 'intercept there'), show: 1 }),
      ]
    },
  }),
  material<{ x: number[]; y: number[]; degree: number }>({
    name: 'fit-degree', title: ['欠拟合和过拟合：曲线该有多弯', 'Underfitting and overfitting'], course: 'machine learning',
    cue: /过拟合|欠拟合|泛化|模型复杂度|偏差.{0,4}方差|验证(?:集)?误差|(?:over|under)fitting|generali[sz]ation|bias[- ]variance|model complexity|training error/i,
    shows: 'a polynomial through the filled points, tested on the hollow ones. Raise the degree: the error on the filled points keeps falling, the one on the hollow points turns up again',
    inputs: { x: { value: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10], most: 16, is: 'x of the points' }, y: { value: [1.2, 2.9, 3.5, 5.6, 4.9, 6.3, 5.2, 5.4, 3.4, 3.1, 0.8], most: 16, is: 'y of the points' }, degree: num(2, 1, 6, ['多项式次数', 'degree'], { step: 1 }) },
    check: ({ x, y }) => (x.length !== y.length || x.length < 11 ? 'x and y need the same number of entries, at least eleven' : new Set(x).size !== x.length ? 'the x values have to differ' : undefined),
    parts: ({ x, y, degree }, z) => {
      const d = Math.round(degree), held = (i: number): boolean => i % 3 === 1, tx = x.filter((_, i) => !held(i)), ty = y.filter((_, i) => !held(i)), f = polyFit(tx, ty, d), error = (want: boolean): number => { const list = x.flatMap((v, i) => (held(i) === want ? [(f(v) - y[i]!) ** 2] : [])); return list.reduce((a, b) => a + b, 0) / list.length }, [y0, y1] = bounds(y, 0.35), lo = Math.min(...x), hi = Math.max(...x)
      const pts = range(121).map((i) => { const v = lo + (hi - lo) * i / 120; return [v, f(v)] as const }), runs: (readonly [number, number])[][] = [[]]; for (const one of pts) { if (one[1] < y0 || one[1] > y1) { if (runs.at(-1)!.length) runs.push([]) } else runs.at(-1)!.push(one) }
      return [
        p('axes', 'plane', { x: bounds(x, 0.05), y: [y0, y1] }), ...runs.filter((run) => run.length > 1).map((run, i) => p('poly', `c${i}`, { points: through(run), open: true, tone: 'blue', thick: true })), ...x.map((v, i) => p('dot', `p${i}`, { x: v, y: y[i]!, tone: held(i) ? 'hot' : 'ink', hollow: held(i) })),
        p('read', 'train', { is: short(error(false)), text: z('学过的点（实心）误差', 'error on filled points') }), p('read', 'test', { is: short(error(true)), text: z('没学过的点（空心）误差', 'error on hollow points'), ask: true }),
      ]
    },
  }),
  material<{ yes: number[]; no: number[]; cut: number }>({
    name: 'score-cut', title: ['阈值一动，抓对和抓错一起变（ROC）', 'Moving the threshold along a ROC curve'], course: 'machine learning',
    cue: /ROC|AUC|(?:分类)?阈值.{0,14}(?:召回|精确|误报|分类|模型)|真(?:正|阳)(?:例|性)率|假(?:正|阳)(?:例|性)率|灵敏度.{0,6}特异度|(?:true|false) positive rate|sensitivity.{0,8}specificity|classification threshold/i,
    shows: 'the scores of both classes on a line with the threshold between, and next to it the point this threshold gives on the ROC curve. Drag the threshold',
    inputs: { yes: { value: [0.95, 0.85, 0.8, 0.6, 0.4], most: 20, is: 'scores of the real positives, 0 to 1' }, no: { value: [0.7, 0.5, 0.35, 0.2, 0.1], most: 20, is: 'scores of the real negatives, 0 to 1' }, cut: num(0.55, 0, 1, ['阈值', 'threshold'], { step: 0.01 }) },
    check: ({ yes, no }) => ([...yes, ...no].some((v) => v < 0 || v > 1) ? 'scores go from 0 to 1' : undefined),
    parts: ({ yes, no, cut }, z) => {
      const rate = (list: readonly number[], t: number): number => list.filter((v) => v >= t - 1e-9).length / list.length, marks = [1.01, ...[...new Set([...yes, ...no])].sort((a, b) => b - a)], [tpr, fpr] = [rate(yes, cut), rate(no, cut)]
      return [
        p('space', 'line', { x: [-0.65, 4.2], y: [-1, 1.9] }), p('line', 'ax', { x: 0, y: -0.3, x2: 4, y2: -0.3, tone: 'muted' }), ...[0, 0.5, 1].map((v, i) => p('text', `a${i}`, { x: v * 4, y: -0.35, side: 'below', text: String(v), tone: 'muted' })), ...yes.map((v, i) => p('dot', `y${i}`, { x: neat(v * 4), y: 0.9, tone: 'hot', hollow: v < cut - 1e-9 })), ...no.map((v, i) => p('dot', `n${i}`, { x: neat(v * 4), y: 0.2, tone: 'blue', hollow: v < cut - 1e-9 })),
        p('text', 'nY', { x: -0.15, y: 0.9, side: 'left', text: z('正', '+'), tone: 'hot' }), p('text', 'nN', { x: -0.15, y: 0.2, side: 'left', text: z('反', '−'), tone: 'blue' }), p('line', 'wall', { x: '4*cut', y: -0.3, x2: '4*cut', y2: 1.35, tone: 'ink', dash: true }), p('dot', 'grip', { x: '4*cut', y: 1.35, tone: 'ink', hollow: true, move: ['cut'] }), p('text', 'right', { x: 2, y: 1.72, text: z('线右边都判成正', 'right of the line: called positive'), tone: 'ink' }),
        p('axes', 'plane', { x: [0, 1.08], y: [0, 1.12], xLabel: z('误报率', 'false positive'), yLabel: z('抓到率', 'true positive') }), p('poly', 'roc', { points: marks.map((t) => `${neat(rate(no, t))},${neat(rate(yes, t))}`), open: true, tone: 'green', thick: true, in: 'plane' }), p('line', 'luck', { x: 0, y: 0, x2: 1, y2: 1, tone: 'muted', dash: true, in: 'plane' }), p('dot', 'here', { x: neat(fpr), y: neat(tpr), tone: 'hot', in: 'plane' }),
        p('read', 'tpr', { is: neat(tpr), text: z('抓到率', 'true positive rate'), ask: true }), p('read', 'fpr', { is: neat(fpr), text: z('误报率', 'false positive rate') }), p('read', 'auc', { is: short(aucOf(yes, no)), text: 'AUC' }),
      ]
    },
  }),
  material<{ tp: number; fp: number; fn: number; tn: number }>({
    name: 'confusion-grid', title: ['混淆矩阵：精确率和召回率各看哪几格', 'Confusion matrix, precision and recall'], course: 'machine learning',
    cue: /混淆矩阵|精确率|查准率|召回率|查全率|F1\s*(?:值|分数|得分)|准确率.{0,10}(?:精确|召回|不平衡)|confusion matrix|\bprecision\b.{0,12}\brecall\b|F1[- ]score|(?:true|false) (?:positives?|negatives?)/i,
    shows: 'the four counts in a two by two table: precision reads down the column of what was called positive, recall along the row of what really is',
    inputs: { tp: num(40, 0, 1e7, ['真是，判是', 'true positives'], { step: 1 }), fp: num(10, 0, 1e7, ['不是，判是', 'false positives'], { step: 1 }), fn: num(20, 0, 1e7, ['真是，判不是', 'false negatives'], { step: 1 }), tn: num(130, 0, 1e7, ['不是，判不是', 'true negatives'], { step: 1 }) }, end: 2,
    check: ({ tp, fp, fn }) => (tp + fp === 0 || tp + fn === 0 ? 'nothing is called positive, or nothing is' : undefined),
    parts: ({ tp, fp, fn, tn }, z) => {
      const P = tp / (tp + fp), R = tp / (tp + fn), cell = (id: string, x: number, y: number, v: string, good: boolean): Part => p('box', id, { x, y, w: 2, h: 1.1, square: true, fill: good, tone: good ? 'green' : 'muted', text: v })
      return [
        p('space', 'sheet', { x: [-3.1, 6.3], y: [-1.9, 2] }), cell('a', 0, 0.55, '{tp}', true), cell('b', 2, 0.55, '{fn}', false), cell('c', 0, -0.55, '{fp}', false), cell('d', 2, -0.55, '{tn}', true), p('text', 'c1', { x: 0, y: 1.4, text: z('判成是', 'called yes'), tone: 'ink' }), p('text', 'c2', { x: 2, y: 1.4, text: z('判成不是', 'called no'), tone: 'ink' }), p('text', 'r1', { x: -1.15, y: 0.55, side: 'left', text: z('真的是', 'really yes'), tone: 'ink' }), p('text', 'r2', { x: -1.15, y: -0.55, side: 'left', text: z('真的不是', 'really no'), tone: 'ink' }),
        p('poly', 'col', { points: ['-1.07,1.17', '1.07,1.17', '1.07,-1.17', '-1.07,-1.17'], thick: true, tone: 'blue', show: 1 }), p('text', 'nCol', { x: 0, y: -1.5, text: z(`精确率 ${short(P)}`, `precision ${short(P)}`), tone: 'blue', show: 1 }), p('poly', 'row', { points: ['-1.13,1.23', '3.13,1.23', '3.13,-0.03', '-1.13,-0.03'], thick: true, tone: 'hot', show: 2 }), p('text', 'nRow', { x: 3.25, y: 0.55, side: 'right', text: z(`召回率 ${short(R)}`, `recall ${short(R)}`), tone: 'hot', show: 2 }),
        p('read', 'P', { is: short(P), text: z('精确率', 'precision'), show: 1, ask: true }), p('read', 'R', { is: short(R), text: z('召回率', 'recall'), show: 2 }), p('read', 'F', { is: short(tp ? 2 * P * R / (P + R) : 0), text: 'F1', show: 2 }), p('read', 'A', { is: short((tp + tn) / (tp + fp + fn + tn)), text: z('准确率', 'accuracy'), show: 2 }),
      ]
    },
  }),
  material<{ k: number; scores: number[] }>({
    name: 'k-fold', title: ['K 折交叉验证：轮流留一份来考', 'K-fold cross-validation'], course: 'machine learning',
    cue: /交叉验证|[kK]\s*折|训练集.{0,8}验证集|数据集(?:的)?划分|cross[- ]?validation|k[- ]?fold|train(?:ing)?[/ -]+(?:validation|test) split/i,
    shows: 'the data cut into k parts, one row per round: each part is kept back once for the test while the others train, and the scores are averaged',
    inputs: { k: num(5, 2, 10, ['几折', 'folds'], { step: 1 }), scores: { value: [0.8, 0.84, 0.78, 0.82, 0.86], most: 10, opt: true, is: 'the score of each round' } }, end: ({ k }) => Math.round(k),
    parts: ({ k, scores }, z) => {
      const n = Math.round(k), full = scores.length === n, w = 0.95
      return [
        p('space', 'sheet', { x: [-1.5, n * w + (full ? 1.1 : 0)], y: [-n * 0.62 - 0.45, 0.75] }), ...range(n).flatMap((r) => [p('text', `r${r}`, { x: -0.6, y: -r * 0.62, side: 'left', text: z(`第 ${r + 1} 轮`, `round ${r + 1}`), tone: 'ink', show: r + 1 }), ...range(n).map((c) => p('box', `c${r}_${c}`, { x: c * w, y: -r * 0.62, w: w * 0.94, h: 0.5, square: true, tone: r === c ? 'hot' : 'blue', fill: true, text: r === c ? z('考', n > 8 ? '' : 'test') : '', show: r + 1 })), ...(full ? [p('text', `s${r}`, { x: n * w - 0.25, y: -r * 0.62, side: 'right', text: String(scores[r]!), tone: 'hot', show: r + 1 })] : [])]),
        p('text', 'key', { x: (n - 1) * w / 2, y: -n * 0.62 - 0.15, text: z('橙：留着考　蓝：拿来学', 'orange: kept for the test, blue: training'), tone: 'muted' }), p('read', 'share', { is: short((n - 1) / n * 100, 1), text: z('每轮拿来学的占', 'used for training each round'), unit: '%', show: n, ask: true }), ...(full ? [p('read', 'mean', { is: short(scores.reduce((a, b) => a + b, 0) / n), text: z('平均分', 'mean score'), show: n })] : []),
      ]
    },
  }),
  material<{ x: number[]; w: number[]; b: number; how: string }>({
    name: 'one-neuron', title: ['一个神经元：乘、加、再过激活函数', 'What one neuron does'], course: 'machine learning',
    cue: /(?:人工)?神经元.{0,14}(?:权重|激活|加权|输入|计算)|感知机|加权(?:求)?和|(?:权重|偏置).{0,8}(?:激活|神经元)|perceptron|(?:artificial )?neuron.{0,20}(?:weight|activation|bias|comput)|weighted sum/i,
    shows: 'inputs times weights along the lines, the sum with the bias in the middle, then the activation: the numbers of the lesson all the way through',
    inputs: { x: { value: [1, 2, -1], most: 6, is: 'the inputs' }, w: { value: [0.5, -0.3, 0.8], most: 6, is: 'the weights' }, b: num(0.1, -100, 100, ['偏置', 'bias'], { step: 0.1 }), how: { value: 'relu', pick: ['relu', 'sigmoid', 'tanh', 'step'] } }, end: 3,
    check: ({ x, w }) => (x.length !== w.length ? 'x and w need the same number of entries' : undefined),
    parts: ({ x, w, b, how }, z) => {
      const n = x.length, y = (i: number): number => ((n - 1) / 2 - i) * 1.1, off = (i: number): number => (i > (n - 1) / 2 ? -0.24 : 0.24), sum = x.reduce((s, v, i) => s + v * w[i]!, 0) + b, out = act(how, sum), half = Math.max(1.35, (n - 1) / 2 * 1.1 + 0.55)
      return [
        p('space', 'sheet', { x: [-0.75, 9.2], y: [-half - 0.55, half] }), ...x.flatMap((v, i) => [p('circle', `x${i}`, { x: 0, y: y(i), r: 0.42, tone: 'blue', fill: true }), p('text', `v${i}`, { x: 0, y: y(i), text: said(v), tone: 'ink' }), p('arrow', `a${i}`, { x: 0.47, y: y(i), x2: 4.02, y2: y(i) * 0.16, tone: w[i]! < 0 ? 'violet' : 'green' }), p('text', `w${i}`, { x: 1.25, y: y(i) * 0.79 + off(i), text: w[i]! < 0 ? `×(${said(w[i]!)})` : `×${w[i]!}`, tone: w[i]! < 0 ? 'violet' : 'green' }), p('text', `m${i}`, { x: 2.75, y: y(i) * 0.43 + off(i), text: said(short(v * w[i]!)), tone: 'hot', show: 1 })]),
        p('circle', 'sum', { x: 4.6, y: 0, r: 0.55, tone: 'ink' }), p('text', 'nSum', { x: 4.6, y: 0, text: 'Σ', big: true, tone: 'ink', hide: 2 }), p('text', 'vSum', { x: 4.6, y: 0, text: said(short(sum)), tone: 'hot', show: 2 }), p('text', 'bias', { x: 4.6, y: -0.72, side: 'below', text: z('偏置 {b}', 'bias {b}'), tone: 'ink' }), p('arrow', 'go', { x: 5.18, y: 0, x2: 5.95, y2: 0, tone: 'ink' }), p('box', 'act', { x: 6.75, y: 0, w: 1.55, h: 0.85, text: how, tone: 'violet' }), p('arrow', 'out', { x: 7.55, y: 0, x2: 8.2, y2: 0, tone: 'ink' }), p('text', 'vOut', { x: 8.25, y: 0, side: 'right', text: said(short(out)), big: true, tone: 'hot', show: 3 }),
        p('read', 'sum', { is: short(sum, 4), text: z('加起来', 'the sum'), show: 2 }), p('read', 'out', { is: short(out, 4), text: z('输出', 'output'), show: 3, ask: true }),
      ]
    },
  }),
  material<{ sizes: number[] }>({
    name: 'layer-sizes', title: ['全连接网络有多少个参数', 'Counting the parameters of a network'], course: 'machine learning',
    cue: /(?:网络|模型|全连接|隐藏层).{0,10}参数(?:量|个数|数量)|全连接(?:层|网络)|多层感知机|隐藏层|\bMLP\b|(?:number of|count(?:ing)?) parameters|fully connected|hidden layers?|dense layers?/i,
    shows: 'the layers as columns of dots with every line between them: between two layers there are as many weights as lines, and one bias for every dot it ends in',
    inputs: { sizes: { value: [4, 5, 3], most: 6, is: 'how many units in each layer, input first' } }, end: ({ sizes }) => Math.max(1, sizes.length - 1),
    check: ({ sizes }) => (sizes.length < 2 || sizes.some((v) => v < 1 || !Number.isInteger(v)) ? 'give at least two layers, whole numbers' : undefined),
    parts: ({ sizes }, z) => {
      const shown = (v: number): (number | '⋮')[] => (v <= 6 ? range(v) : [0, 1, 2, '⋮', v - 1]), cols = sizes.map(shown), y = (list: readonly unknown[], i: number): number => ((list.length - 1) / 2 - i) * 0.78, parts = sizes.slice(1).map((v, i) => (sizes[i]! + 1) * v), gap = Math.max(2.4, wordWide(parts.map((v, c) => `${sizes[c]!}×${sizes[c + 1]!}+${sizes[c + 1]!}=${v}`)) * 1.15 + 0.3), top = Math.max(...cols.map((c) => c.length)) / 2 * 0.78
      return [
        p('space', 'sheet', { x: [-0.9, (sizes.length - 1) * gap + 0.9], y: [-top - 1.15, top + 0.35] }), ...cols.slice(1).flatMap((col, c) => cols[c]!.flatMap((from, i) => col.flatMap((to, j) => (from === '⋮' || to === '⋮' ? [] : [p('line', `l${c}_${i}_${j}`, { x: c * gap + 0.25, y: y(cols[c]!, i), x2: (c + 1) * gap - 0.25, y2: y(col, j), tone: 'muted', thin: true, show: c + 1 })])))),
        ...cols.flatMap((col, c) => col.map((v, i) => (v === '⋮' ? p('text', `d${c}_${i}`, { x: c * gap, y: y(col, i), text: '⋮', tone: 'ink' }) : p('circle', `d${c}_${i}`, { x: c * gap, y: y(col, i), r: 0.24, fill: true, tone: c === 0 ? 'blue' : c === sizes.length - 1 ? 'hot' : 'green' })))), ...sizes.map((v, c) => p('text', `n${c}`, { x: c * gap, y: -top - 0.25, text: String(v), tone: 'ink' })), ...parts.map((v, c) => p('text', `p${c}`, { x: (c + 0.5) * gap, y: -top - 0.75, text: `${sizes[c]!}×${sizes[c + 1]!}+${sizes[c + 1]!}={${v}}`, tone: 'hot', show: c + 1 })),
        p('read', 'all', { is: parts.reduce((a, b) => a + b, 0), text: z('一共几个参数', 'parameters in all'), show: parts.length, ask: true }),
      ]
    },
  }),
  material<{ how: string; input: number }>({
    name: 'activation', title: ['激活函数和它的导数', 'An activation function and its slope'], course: 'machine learning',
    cue: /激活函数|sigmoid|\bReLU\b|\btanh\b|饱和区.{0,8}梯度|梯度(?:消失|饱和)|activation functions?|vanishing gradients?/i,
    shows: 'the function and, dashed, its derivative: where the curve is flat the derivative is almost nothing and learning stops there. Drag the point',
    inputs: { how: { value: 'sigmoid', pick: ['sigmoid', 'tanh', 'relu', 'leaky relu'] }, input: num(2, -6, 6, ['输入', 'input'], { step: 0.1 }) },
    parts: ({ how }, z) => {
      const [f, d] = ACTS[how]!, top = how.includes('relu') ? 4 : 1.25, put = (source: string): string => source.replace(/\bx\b/g, '(input)')
      return [
        p('axes', 'plane', { x: [-6, 6], y: [how === 'tanh' ? -1.25 : how.includes('relu') ? -1 : -0.2, top] }), p('curve', 'f', { y: f, tone: 'blue', thick: true }), p('curve', 'd', { y: d, tone: 'hot', dash: true }), p('dot', 'here', { x: 'input', y: put(f), tone: 'blue', hollow: true, move: ['input'] }), p('dot', 'slope', { x: 'input', y: put(d), tone: 'hot' }),
        p('read', 'f', { is: put(f), text: z('输出', 'output') }), p('read', 'd', { is: put(d), text: z('导数（虚线）', 'derivative (dashed)'), ask: true }),
      ]
    },
  }),
  material<{ a: number; b: number; rate: number; steps: number }>({
    name: 'descent-path', title: ['梯度下降在等高线上怎么走', 'Gradient descent on a contour map'], course: 'machine learning',
    cue: /梯度下降.{0,16}(?:路径|等高线|震荡|之字|锯齿|发散)|学习率.{0,10}(?:太大|过大|震荡|发散)|特征(?:缩放|归一化)|病态(?:条件)?|(?:gradient descent|optimizer).{0,24}(?:path|contour|zig|oscillat|diverg)|learning rate too (?:large|big|high)|feature scaling/i,
    shows: 'ellipses of equal loss a·x² + b·y² with the steps drawn on them: in a narrow valley the path zigzags, and above a certain rate it flies out. Drag the learning rate',
    inputs: { a: num(1, 0.1, 20, ['x 方向多陡', 'steepness along x'], { step: 0.1 }), b: num(8, 0.1, 20, ['y 方向多陡', 'steepness along y'], { step: 0.1 }), rate: num(0.1, 0.005, 1, ['学习率', 'learning rate'], { step: 0.005 }), steps: num(12, 1, 30, ['走几步', 'steps'], { step: 1, opt: true }) },
    parts: ({ a, b, rate, steps }, z) => {
      const pts: [number, number][] = [[-4, 1.5]]
      for (let i = 0; i < Math.round(steps); i++) { const [x, y] = pts.at(-1)!; pts.push([x * (1 - 2 * a * rate), y * (1 - 2 * b * rate)]) }
      const loss = ([x, y]: readonly [number, number]): number => a * x * x + b * y * y, out = pts.findIndex(([x, y]) => Math.abs(x) > 4.6 || Math.abs(y) > 2.9), path = out < 0 ? pts : pts.slice(0, out), limit = 1 / Math.max(a, b), rings = [0.08, 0.25, 0.55, 1].map((f) => loss(pts[0]!) * f)
      return [
        p('axes', 'plane', { x: [-5, 5], y: [-3, 3], equal: true, bare: true }), ...rings.flatMap((c, i) => { const all = range(73).map((k) => [Math.sqrt(c / a) * Math.cos(k * Math.PI / 36), Math.sqrt(c / b) * Math.sin(k * Math.PI / 36)] as const), runs: (readonly [number, number])[][] = [[]]; for (const one of all) { if (Math.abs(one[0]) > 5 || Math.abs(one[1]) > 3) { if (runs.at(-1)!.length) runs.push([]) } else runs.at(-1)!.push(one) } return runs.filter((run) => run.length > 1).map((run, k) => p('poly', `r${i}_${k}`, { points: through(run), open: true, tone: 'muted', thin: true })) }),
        ...(path.length > 1 ? [p('poly', 'path', { points: through(path), open: true, tone: 'hot', thick: true })] : []), ...path.map(([x, y], i) => p('dot', `d${i}`, { x: neat(x), y: neat(y), tone: 'hot', hollow: i === 0 })), p('dot', 'low', { x: 0, y: 0, tone: 'green' }),
        p('read', 'loss', { is: neat(loss(pts.at(-1)!)), text: z('走完以后的损失', 'loss after these steps') }), p('read', 'limit', { is: neat(limit), text: z('学习率超过它就发散', 'it diverges above a rate of'), ask: true }), p('read', 'how', { is: rate > limit + 1e-9 ? 2 : rate > limit / 2 + 1e-9 ? 1 : 0, text: z('现在', 'now'), options: z('平稳地下去|来回摆着下去|越走越远', 'goes down smoothly|zigzags down|flies out').split('|') }),
      ]
    },
  }),
  material<{ grid: string[]; kernel: string[]; how: string; stride: number; pad: number }>({
    name: 'window-grid', title: ['窗口一格格滑：卷积和池化怎么算', 'Sliding a window: convolution and pooling'], course: 'machine learning',
    cue: /卷积(?:核|层|运算|神经网络)|(?:最大|平均)?池化|特征图|步长.{0,8}(?:填充|卷积|池化)|\bCNN\b|convolution(?:al)? (?:layer|kernel|network)|(?:max|average|avg)[- ]?pool|feature map|stride.{0,10}padding/i,
    shows: 'the input grid with the window on it, the output filling up one cell at a time, so the size of the output and every number can be followed',
    inputs: { grid: { value: ['1 2 0 1', '3 1 2 0', '0 2 1 3', '1 0 2 1'], most: 7, is: 'the input, one string per row' }, kernel: { value: ['1 0', '0 -1'], most: 5, is: 'the kernel, one string per row; for pooling only its size counts' }, how: { value: 'conv', pick: ['conv', 'max', 'avg'] }, stride: num(1, 1, 4, ['步长', 'stride'], { step: 1 }), pad: num(0, 0, 2, ['填充', 'padding'], { step: 1, opt: true }) },
    end: ({ grid, kernel, stride, pad }) => { const k = kernel.length, h = Math.floor((grid.length + 2 * pad - k) / stride) + 1, w = Math.floor((rowOf(grid[0]!).length + 2 * pad - rowOf(kernel[0]!).length) / stride) + 1; return Math.max(1, Math.min(36, h * w)) },
    check: ({ grid, kernel, stride, pad }) => { const a = grid.map(rowOf), k = kernel.map(rowOf); if ([a, k].some((m) => m.some((row) => !row.length || row.length !== m[0]!.length || row.some((v) => !Number.isFinite(v))))) return 'every row needs the same number of numbers'; if (a[0]!.length > 7) return 'at most seven columns'; const h = Math.floor((a.length + 2 * pad - k.length) / stride) + 1, w = Math.floor((a[0]!.length + 2 * pad - k[0]!.length) / stride) + 1; return h < 1 || w < 1 ? 'the window is larger than the input' : h * w > 36 ? 'the output has more than 36 cells; take a smaller input' : undefined },
    parts: ({ grid, kernel, how, stride, pad }, z) => {
      const s = Math.round(stride), q = Math.round(pad), a = grid.map(rowOf), k = kernel.map(rowOf), H = a.length + 2 * q, W = a[0]!.length + 2 * q, kh = k.length, kw = k[0]!.length, h = Math.floor((H - kh) / s) + 1, w = Math.floor((W - kw) / s) + 1, at = (r: number, c: number): number => a[r - q]?.[c - q] ?? 0, ox = W + 1.3, n = h * w
      const value = (r: number, c: number): number => { const all = range(kh).flatMap((i) => range(kw).map((j) => [at(r * s + i, c * s + j), k[i]![j]!] as const)); return how === 'conv' ? all.reduce((t, [v, m]) => t + v * m, 0) : how === 'max' ? Math.max(...all.map(([v]) => v)) : all.reduce((t, [v]) => t + v, 0) / all.length }
      const low = -Math.max(H, h + (how === 'conv' ? kh + 1.4 : 0)) + 0.4
      return [
        p('space', 'sheet', { x: [-0.65, ox + Math.max(w, how === 'conv' ? kw : 0) - 0.35], y: [low, 1.15] }), ...range(H).flatMap((r) => range(W).map((c) => { const real = r >= q && c >= q && r < H - q && c < W - q; return p('box', `a${r}_${c}`, { x: c, y: -r, w: 1, h: 1, square: true, text: said(at(r, c)), tone: real ? 'ink' : 'muted', dash: !real }) })),
        ...range(h).flatMap((r) => range(w).flatMap((c) => { const i = r * w + c + 1; return [p('box', `w${i}`, { x: c * s + (kw - 1) / 2, y: -(r * s + (kh - 1) / 2), w: kw, h: kh, square: true, fill: true, tone: 'hot', show: i, ...(i < n ? { hide: i + 1 } : {}) }), p('box', `o${r}_${c}`, { x: ox + c, y: -r, w: 1, h: 1, square: true, tone: 'green' }), p('text', `v${i}`, { x: ox + c, y: -r, text: said(short(value(r, c), 2)), tone: 'hot', show: i })] })),
        p('text', 'nIn', { x: (W - 1) / 2, y: 0.85, text: z(`输入 ${a.length}×${a[0]!.length}`, `input ${a.length}×${a[0]!.length}`), tone: 'ink' }), p('text', 'nOut', { x: ox + (w - 1) / 2, y: 0.85, text: z(`输出 ${h}×${w}`, `output ${h}×${w}`), tone: 'green' }), ...(how === 'conv' ? [...k.flatMap((row, r) => row.map((v, c) => p('box', `k${r}_${c}`, { x: ox + c, y: -h - 1.1 - r, w: 1, h: 1, square: true, text: said(v), tone: 'hot' }))), p('text', 'nK', { x: ox + (kw - 1) / 2, y: -h - 0.3, text: z('卷积核', 'kernel'), tone: 'hot' })] : []),
        p('read', 'size', { is: n, text: z('输出几个数', 'numbers in the output'), show: n }), p('read', 'last', { is: short(value(h - 1, w - 1)), text: z('最后一格', 'last cell'), show: n, ask: true }),
      ]
    },
  }),
  material<{ kernels: number[]; strides: number[] }>({
    name: 'receptive-field', title: ['感受野：上面一个点看到下面多宽', 'The receptive field'], course: 'machine learning',
    cue: /感受野|(?:两|三|多)层\s*3\s*[x×]\s*3|receptive field|stack(?:ed|ing) (?:of )?(?:3 ?[x×] ?3|convolution)/i,
    shows: 'one unit on top and, layer by layer below it, all the units it depends on: the strip widens with every kernel, and faster after a stride',
    inputs: { kernels: { value: [3, 3, 3], most: 5, is: 'kernel size of each layer, first layer first' }, strides: { value: [1, 1, 1], most: 5, opt: true, unsaid: ({ kernels }) => Array.isArray(kernels) ? kernels.map(() => 1) : [], is: 'stride of each layer' } }, end: ({ kernels }) => kernels.length,
    check: ({ kernels, strides }) => { if (kernels.length !== strides.length) return 'kernels and strides need the same number of entries'; let n = 1; for (let i = kernels.length - 1; i >= 0; i--) n = (n - 1) * strides[i]! + kernels[i]!; return kernels.some((v) => v < 1) || strides.some((v) => v < 1) ? 'sizes start at 1' : n > 31 ? 'this field is wider than 31; take fewer layers' : undefined },
    parts: ({ kernels, strides }, z) => {
      const L = kernels.length, seen = [1]; for (let i = L - 1; i >= 0; i--) seen.push((seen.at(-1)! - 1) * strides[i]! + kernels[i]!)
      const wide = seen.at(-1)!, w = Math.min(0.9, 11 / wide), y = (k: number): number => -k * 1.25
      return [
        p('space', 'sheet', { x: [-Math.max(wide * w / 2, 2) - 2.1, Math.max(wide * w / 2, 2) + 0.3], y: [y(L) - 0.6, 0.6] }), ...seen.flatMap((n, k) => [...range(n).map((i) => p('box', `c${k}_${i}`, { x: neat((i - (n - 1) / 2) * w), y: y(k), w: neat(w * 0.94), h: 0.5, square: true, fill: true, tone: k === 0 ? 'hot' : k === L ? 'blue' : 'green', show: k })), p('text', `n${k}`, { x: -Math.max(wide * w / 2, 2) - 0.15, y: y(k), side: 'left', text: k === L ? z(`输入：${n}`, `input: ${n}`) : z(`第 ${L - k} 层：${n}`, `layer ${L - k}: ${n}`), tone: 'ink', show: k }), ...(k ? [-1, 1].map((s) => p('line', `e${k}_${s + 1}`, { x: neat(s * seen[k - 1]! * w / 2), y: y(k - 1) - 0.27, x2: neat(s * n * w / 2), y2: y(k) + 0.27, tone: 'muted', dash: true, show: k })) : [])]),
        p('read', 'field', { is: wide, text: z('感受野有几格宽', 'receptive field'), show: L, ask: true }),
      ]
    },
  }),
  material<{ parent: number[]; children: string[]; names: string[]; how: string }>({
    name: 'split-gain', title: ['决策树：这一刀切得好不好', 'How good is a split of a decision tree'], course: 'machine learning',
    cue: /决策树|信息增益|基尼(?:系数|指数|不纯度)|信息熵.{0,12}(?:划分|分裂|特征)|\bID3\b|\bC4\.5\b|\bCART\b|decision tree|information gain|gini (?:impurity|index)|entropy.{0,16}(?:split|tree|node)/i,
    shows: 'the node and the parts it is cut into as bars of two colours with their impurity: the cleaner the parts, the bigger the gain',
    inputs: { parent: { value: [9, 5], most: 4, is: 'how many of each class before the cut' }, children: { value: ['2 3', '4 0', '3 2'], most: 5, is: 'the same counts in every part, one string each' }, names: { value: ['晴', '阴', '雨'], en: ['sunny', 'overcast', 'rain'], most: 5, opt: true, unsaid: ({ children }) => Array.isArray(children) ? children.map((_, i) => String(i + 1)) : [], is: 'names of the parts' }, how: { value: 'entropy', pick: ['entropy', 'gini'] } }, end: 1,
    check: ({ parent, children }) => { const sets = children.map(rowOf); return sets.some((set) => set.length !== parent.length || !set.some((v) => v > 0)) ? 'every part needs one count per class' : parent.some((v, i) => v !== sets.reduce((s, set) => s + set[i]!, 0)) ? 'the parts do not add up to the parent' : undefined },
    parts: ({ parent, children, names, how }, z) => {
      const sets = children.map(rowOf), total = parent.reduce((a, b) => a + b, 0), sizes = sets.map((set) => set.reduce((a, b) => a + b, 0)), I = impurity(parent, how), after = sets.reduce((s, set, i) => s + sizes[i]! / total * impurity(set, how), 0), W = 9, gap = 0.7, unit = (W - gap * (sets.length - 1)) / total
      const bar = (id: string, x: number, y: number, set: readonly number[], more: Record<string, number>): Part[] => { let at = x; return set.flatMap((v, i) => { if (!v) return []; const w = v * unit, part = [p('box', `${id}${i}`, { x: neat(at + w / 2), y, w: neat(w), h: 0.7, square: true, fill: true, tone: TONES[i]!, text: String(v), ...more })]; at += w; return part }) }
      const from = (i: number): number => sizes.slice(0, i).reduce((a, b) => a + b * unit + gap, 0), word = how === 'gini' ? z('基尼', 'gini') : z('熵', 'entropy'), px = (W - total * unit) / 2
      return [
        p('space', 'sheet', { x: [-0.7, W + 0.7], y: [-3.6, 1] }), ...bar('p', px, 0, parent, {}), p('text', 'nP', { x: W / 2, y: 0.7, text: `${word} {${short(I)}}`, tone: 'ink' }), ...sets.flatMap((set, i) => { const mid = from(i) + sizes[i]! * unit / 2; return [p('arrow', `a${i}`, { x: neat(px + total * unit * (i + 0.5) / sets.length), y: -0.42, x2: neat(mid), y2: -1.6, tone: 'muted', show: 1 }), ...bar(`c${i}_`, from(i), -2, set, { show: 1 }), p('text', `n${i}`, { x: neat(mid), y: -2.65, text: names[i] ?? String(i + 1), tone: 'ink', show: 1 }), p('text', `e${i}`, { x: neat(mid), y: -3.2, text: `{${short(impurity(set, how))}}`, tone: 'hot', show: 1 })] }),
        p('read', 'after', { is: short(after), text: z(`切完以后平均的${word}`, `mean ${word} after`), show: 1 }), p('read', 'gain', { is: short(I - after), text: z('增益', 'gain'), show: 1, ask: true }),
      ]
    },
  }),
  material<{ red: string[]; blue: string[]; qx: number; qy: number; k: number }>({
    name: 'nearest-vote', title: ['K 近邻：看最近的几个是哪一类', 'K nearest neighbours vote'], course: 'machine learning',
    cue: /[kK]\s*近邻|最近邻|\bKNN\b|k[- ]nearest|nearest neighbou?rs?/i,
    shows: 'two kinds of points and a new one: the circle reaches just to the k-th nearest, and the majority inside decides. Drag the new point',
    inputs: { red: { value: ['1,4', '2,5', '2,3', '3,4.5', '4.5,4'], most: 14, is: 'points of class A as "x,y"' }, blue: { value: ['5,2', '6,3', '5.5,1', '7,2', '4,1.5'], most: 14, is: 'points of class B' }, qx: num(4, -1e4, 1e4, ['新点 x', 'new x'], { step: 0.1 }), qy: num(3, -1e4, 1e4, ['新点 y', 'new y'], { step: 0.1 }), k: num(3, 1, 9, ['看几个', 'k'], { step: 1 }) },
    check: ({ red, blue, k }) => ([...red, ...blue].some((one) => rowOf(one).length !== 2 || rowOf(one).some((v) => !Number.isFinite(v))) ? 'write points as "x,y"' : k > red.length + blue.length ? 'k is larger than the number of points' : undefined),
    parts: ({ red, blue, qx, qy, k }, z) => {
      const all = [...red.map((one) => ({ at: rowOf(one), red: true })), ...blue.map((one) => ({ at: rowOf(one), red: false }))].map((one) => ({ ...one, far: Math.hypot(one.at[0]! - qx, one.at[1]! - qy) })), near = [...all].sort((a, b) => a.far - b.far).slice(0, Math.round(k)), reach = near.at(-1)!.far, votes = near.filter((one) => one.red).length, other = near.length - votes, xs = bounds([...all.map(({ at }) => at[0]!), qx], 0.18), ys = bounds([...all.map(({ at }) => at[1]!), qy], 0.18)
      return [
        p('axes', 'plane', { x: xs, y: ys, equal: true }), ...(reach > 0 ? [p('circle', 'reach', { x: 'qx', y: 'qy', r: neat(reach * 1.01), tone: 'green', dash: true })] : []), ...near.map(({ at }, i) => p('line', `l${i}`, { x: 'qx', y: 'qy', x2: at[0]!, y2: at[1]!, tone: 'muted', thin: true })), ...all.map(({ at, red: yes }, i) => p('dot', `p${i}`, { x: at[0]!, y: at[1]!, tone: yes ? 'hot' : 'blue' })), p('dot', 'new', { x: 'qx', y: 'qy', tone: 'ink', hollow: true, move: ['qx', 'qy'] }),
        p('read', 'a', { is: votes, text: z('橙色几票', 'orange votes') }), p('read', 'b', { is: other, text: z('蓝色几票', 'blue votes') }), p('read', 'class', { is: votes > other ? 0 : votes < other ? 1 : 2, text: z('判成', 'it becomes'), options: z('橙色|蓝色|平票', 'orange|blue|a tie').split('|'), ask: true }),
      ]
    },
  }),
  material<{ w1: number; w2: number; size: number; how: string }>({
    name: 'penalty-shape', title: ['L1 和 L2 正则：为什么 L1 会把权重压成 0', 'Why L1 makes weights zero and L2 does not'], course: 'machine learning',
    cue: /正则(?:化|项)|\bL\s*[12]\b.{0,8}(?:正则|范数|惩罚)|权重衰减|稀疏(?:解|性|权重)|套索|岭回归|regulari[sz]|\bL[12]\b.{0,8}(?:penalty|norm)|weight decay|\blasso\b|\bridge regression/i,
    shows: 'rings of equal loss around the best weights and the allowed region: a diamond with corners on the axes for L1, a circle for L2. Drag the best weights and watch where they touch',
    inputs: { w1: num(3, -4, 4, ['不加限制时 w₁', 'free w₁'], { step: 0.1 }), w2: num(1, -3, 3, ['不加限制时 w₂', 'free w₂'], { step: 0.1 }), size: num(1.5, 0.2, 3, ['允许多大', 'size allowed'], { step: 0.1 }), how: { value: 'L1', pick: ['L1', 'L2'] } },
    parts: ({ w1, w2, size, how }, z) => {
      const one = how === 'L1', inside = (one ? Math.abs(w1) + Math.abs(w2) : Math.hypot(w1, w2)) <= size, [a, b] = [Math.abs(w1), Math.abs(w2)], cut = Math.abs(a - b) >= size ? Math.max(a, b) - size : (a + b - size) / 2, soft = (v: number): number => Math.sign(v) * Math.max(0, Math.abs(v) - cut), far = Math.hypot(w1, w2), [u, v] = inside ? [w1, w2] : one ? [soft(w1), soft(w2)] : [w1 / far * size, w2 / far * size], gap = Math.hypot(w1 - u, w2 - v)
      return [
        p('axes', 'plane', { x: [-5, 5], y: [-3.6, 3.6], equal: true, xLabel: 'w₁', yLabel: 'w₂' }), one ? p('poly', 'zone', { points: [`${size},0`, `0,${size}`, `${-size},0`, `0,${-size}`], fill: true, tone: 'green' }) : p('circle', 'zone', { x: 0, y: 0, r: 'size', fill: true, tone: 'green' }), ...(gap > 0.05 ? [0.5, 1].map((f, i) => p('circle', `r${i}`, { x: 'w1', y: 'w2', r: neat(gap * f), tone: 'blue', dash: f < 1 })) : []),
        p('dot', 'free', { x: 'w1', y: 'w2', tone: 'blue', hollow: true, move: ['w1', 'w2'] }), p('dot', 'got', { x: neat(u), y: neat(v), tone: 'hot' }), p('read', 'u', { is: short(u), text: z('加了限制 w₁', 'w₁ with the limit') }), p('read', 'v', { is: short(v), text: 'w₂', ask: true }),
      ]
    },
  }),
  material<{ tokens: number; width: number; heads: number }>({
    name: 'attention-shapes', title: ['自注意力里每一步的形状', 'Shapes through self-attention'], course: 'machine learning',
    cue: /多头注意力|自注意力|注意力(?:机制|矩阵|头).{0,14}(?:形状|维度|矩阵|计算)|\bQ\b.{0,6}\bK\b.{0,6}\bV\b|multi[- ]?head|self[- ]attention|attention (?:matrix|scores?|heads?|shapes?)|transformer.{0,16}(?:shape|dimension|block)/i,
    shows: 'the sizes from tokens × width to queries, keys and values for each head, the square table of scores, and back to tokens × width at the end',
    inputs: { tokens: num(6, 1, 1e6, ['几个 token', 'tokens'], { step: 1 }), width: num(512, 2, 1e5, ['每个多宽', 'width'], { step: 8 }), heads: num(8, 1, 128, ['几个头', 'heads'], { step: 1 }) }, end: 4,
    check: ({ width, heads }) => (width % heads ? 'the width has to be divisible by the number of heads' : undefined),
    parts: ({ tokens, width, heads }, z) => {
      const T = tokens, d = width, h = heads, e = d / h, box = (id: string, x: number, y: number, w: number, tall: number, name: string, size: string, tone: string, show: number): Part[] => [p('box', id, { x, y, w, h: tall, square: true, fill: true, tone, text: name, show }), p('text', `${id}s`, { x, y: y - tall / 2, side: 'below', text: size, tone, show })]
      return [
        p('space', 'sheet', { x: [-1.3, 11.2], y: [-2.9, 2.9] }), ...box('X', 0, 0, 1.9, 1.3, 'X', `${T}×${d}`, 'blue', 0), ...(['Q', 'K', 'V'] as const).flatMap((name, i) => [...box(name, 3.3, 1.9 - i * 1.9, 1.2, 0.95, name, `${T}×${e}`, 'green', 1), p('arrow', `a${i}`, { x: 1, y: 0.35 - i * 0.35, x2: 2.65, y2: 1.9 - i * 1.9, tone: 'muted', show: 1 })]), p('text', 'times', { x: 3.3, y: 2.65, text: z(`${h} 个头，每个头一套`, `${h} heads, one set each`), tone: 'ink', show: 1 }),
        ...box('S', 6.3, 0.95, 1.2, 1.2, 'QKᵀ', `${T}×${T}`, 'hot', 2), p('arrow', 'b0', { x: 3.95, y: 1.9, x2: 5.65, y2: 1.15, tone: 'muted', show: 2 }), p('arrow', 'b1', { x: 3.95, y: 0, x2: 5.65, y2: 0.75, tone: 'muted', show: 2 }), ...box('Z', 8.2, -1.3, 1.2, 0.95, z('加权', 'mix'), `${T}×${e}`, 'violet', 3), p('arrow', 'c0', { x: 6.95, y: 0.5, x2: 7.9, y2: -0.75, tone: 'muted', show: 3 }), p('arrow', 'c1', { x: 3.95, y: -1.95, x2: 7.55, y2: -1.45, tone: 'muted', show: 3 }), ...box('O', 10.1, 1, 1.9, 1.3, z('拼起来', 'joined'), `${T}×${d}`, 'blue', 4), p('arrow', 'd0', { x: 8.85, y: -0.85, x2: 9.15, y2: 0.45, tone: 'muted', show: 4 }),
        p('read', 'each', { is: e, text: z('每个头多宽', 'width of each head'), show: 1, ask: true }), p('read', 'cells', { is: T * T * h, text: z('分数一共几个', 'scores in all'), show: 2 }),
      ]
    },
  }),
  material<{ logits: number[]; names: string[]; heat: number }>({
    name: 'softmax-bars', title: ['softmax：分数怎么变成概率', 'From scores to probabilities with softmax'], course: 'machine learning',
    cue: /softmax|温度(?:系数|参数|采样)|交叉熵|logits?\b|temperature (?:sampling|parameter|scaling)|cross[- ]entropy/i,
    shows: 'the scores on the left and the probabilities they turn into on the right, always adding up to 1. Raise the temperature and they even out; lower it and the largest takes all',
    inputs: { logits: { value: [2, 1, 0.1], most: 7, is: 'the scores' }, names: { value: ['猫', '狗', '鸟'], en: ['cat', 'dog', 'bird'], most: 7, opt: true, unsaid: ({ logits }) => Array.isArray(logits) ? logits.map((_, i) => String(i + 1)) : [], is: 'what each stands for' }, heat: num(1, 0.05, 10, ['温度', 'temperature'], { step: 0.05 }) },
    check: ({ logits }) => (logits.length < 2 ? 'give at least two scores' : undefined),
    parts: ({ logits, names, heat }, z) => {
      const top = Math.max(...logits), raw = logits.map((v) => Math.exp((v - top) / heat)), sum = raw.reduce((a, b) => a + b, 0), P = raw.map((v) => v / sum), best = P.indexOf(Math.max(...P)), n = logits.length, big = roomy(Math.max(...logits.map(Math.abs), 1)), y = (i: number): number => -i * 0.72, side = Math.max(0.5, wordWide(names) + 0.25), low = Math.min(0, ...logits) / big * 1.9, zero = side + 0.1 - low + (low < 0 ? 0.65 : 0), px = zero + 3.3
      return [
        p('space', 'sheet', { x: [-0.1, px + 3.9], y: [y(n - 1) - 0.5, 0.95] }), p('text', 'h0', { x: zero + 0.6, y: 0.7, text: z('分数', 'score'), tone: 'muted' }), p('text', 'h1', { x: px + 1.4, y: 0.7, text: z('概率', 'probability'), tone: 'muted' }), p('line', 'zero', { x: zero, y: 0.36, x2: zero, y2: y(n - 1) - 0.36, tone: 'muted' }), p('line', 'base', { x: px, y: 0.36, x2: px, y2: y(n - 1) - 0.36, tone: 'muted' }),
        ...logits.flatMap((v, i) => { const w = v / big * 1.9; return [p('text', `n${i}`, { x: side - 0.05, y: y(i), side: 'left', text: names[i] ?? String(i + 1), tone: 'ink' }), ...(Math.abs(w) > 0.01 ? [p('box', `s${i}`, { x: neat(zero + w / 2), y: y(i), w: neat(Math.abs(w)), h: 0.46, square: true, fill: true, tone: 'blue' })] : []), p('text', `v${i}`, { x: neat(zero + w), y: y(i), side: w < 0 ? 'left' : 'right', text: said(v), tone: 'blue' }), p('box', `p${i}`, { x: neat(px + P[i]! * 1.4), y: y(i), w: neat(Math.max(0.02, P[i]! * 2.8)), h: 0.46, square: true, fill: true, tone: i === best ? 'hot' : 'green' }), p('text', `q${i}`, { x: neat(px + P[i]! * 2.8), y: y(i), side: 'right', text: String(short(P[i]!)), tone: i === best ? 'hot' : 'green' })] }),
        p('read', 'top', { is: short(P[best]!, 4), text: z(`${names[best] ?? best + 1}的概率`, `probability of ${names[best] ?? best + 1}`), ask: true }), p('read', 'loss', { is: short(-Math.log(P[best]!), 4), text: z('如果它就是答案，交叉熵', 'cross-entropy if that is the answer') }),
      ]
    },
  }),
]
