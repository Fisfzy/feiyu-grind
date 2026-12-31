export type Params = Record<string, number>

export interface Control {
  key: string
  label: string
  en: string
  /** 计算范围。滑块在给定条件附近另取一段。 */
  min: number
  max: number
  step: number
  slider?: { min: number; max: number }
  /** 只为题面没指定的显示范围选初值，不能改动已给条件。 */
  windowFor?: (p: Params) => number
  /** 教学中需要跨过的临界值，只依赖同题的其他条件。 */
  crossing?: (p: Params) => number
  /** 量尺上额外可停的位置，物距等于焦距等。 */
  notch?: number
  limit?: string
  /** 只有离散个数（如样本量）才限制整数。连续量不受滑块步长约束。 */
  count?: boolean
  choices?: [string,string][]
  initial: number
  unit: string
}
export interface Metric {
  label: string
  en: string
  value: number | string
  unit: string
  digits?: number
}
export interface PhysicsSpec {
  title: string
  en: string
  controls: Control[]
  /** 只有能让人先标出位置的实验才指定这个关键时刻。 */
  predictAt?: string
  focuses?: readonly string[]
  duration: (p: Params) => number
  /** 演示窗口结束后仍有解析解时，对比可算到两组中较晚的终点。 */
  sharedEnd?: boolean
  loop?: boolean
  illustrative?: boolean
  speed?: number
  sample: (p: Params, t: number, zh: boolean) => {
    metrics: Metric[]
    /** 自己试时还能改变条件，但不显示已经超出假设的计算结果。 */
    issue?: string
    formula: string
    note: string
  }
}
export interface SceneProps {
  /** 只有学习者主动操作时才开启临时试验。 */
  trying?: boolean
  name: string
  p: Params
  t: number
  zh: boolean
  uid: string
  /** 窄栏改画 400 × 400，宽栏 640 × 320。 */
  compact?: boolean
  /** 拖动中不变的标尺，可供同一刻度上的器材和图线共用。 */
  rulers?: readonly Control[]
  /** 定格时标出位置，播放中不让数字反复闪动。 */
  still?: boolean
  /** 老师此刻正在讲的量。学生自己试时留空，恢复完整画面。 */
  reference?: Params | undefined
  /** 并排对比时，另一组的条件用来确定共同的坐标范围。 */
  counterpart?: Params | undefined
  /** 窄屏上下对比里的独立排版，高度是 SVG 坐标，宽度 400。 */
  pairHeight?: number | undefined
  paired?: boolean
  elapsed?: number
  graph?: boolean
  focus?: string | undefined
}

/** 所有学科都交给同一个播放台。read 必须和画面从同一个状态求值。 */
export interface Trace {
  /** 与对应读数的 decimal 精度一致。 */
  digits?: number
  key: string
  label: string
  en: string
  unit: string
  tone: 'blue' | 'warm' | 'green' | 'accent'
  read: (p: Params, t: number) => number
  /** 离散实验保留每一步，不能把两个状态之间的直线当成结果。 */
  steps?: boolean
}
export interface Forecast {
  /** 只影响读数和差值的显示。坐标、轨迹和时刻保留原值。 */
  digits?: number
  label: string
  en: string
  unit: string
  scale: (p: Params) => { min: number; max: number; step: number; start: number }
  read: (p: Params, t: number) => number
  explain: (p: Params, t: number, zh: boolean) => string
}
export interface Study {
  forecast?: Forecast
  directMark?: boolean
  pairHeight?: number
  oneReading?: boolean
  inline?: string[]
  sketch?: string
  sketchEn?: string
  why: string
  whyEn: string
  /** 只放仓库里的 TeX，不把学习者或模型写的文本当公式。 */
  tex: string[]
  assumption: string
  assumptionEn: string
  source: string
  traces?: Trace[]
  primary?: string
  /** 同轴叠画保留原轨迹，否则让两个画面并排。 */
  overlay?: boolean
  compare?: (p: Params) => Params
  frame?: (p: Params, t: number, zh: boolean) => string
  onBoard?: string
}
