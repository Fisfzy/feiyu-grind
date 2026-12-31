/**
 * 单位换成话再交给语音：「3 mmol」有的声音念成「3 米 mol」，「mL」「mol」干脆不出声。
 * 说不准是单位还是字母的（重力 mg、2 t），照原样交出去。字幕不变，还是写 mmol。
 */
const PREFIXES: Readonly<Record<string, string>> = { G: '吉', M: '兆', k: '千', h: '百', d: '分', c: '厘', m: '毫', μ: '微', n: '纳', p: '皮' }
/** 单位、念法、前面能带什么。 */
const BASES: readonly (readonly [string, string, string])[] = [
  ['mol', '摩尔', 'kmμnp'], ['m', '米', 'kdcmμnp'], ['g', '克', 'kmμnp'], ['L', '升', 'dmμn'], ['l', '升', 'dmμ'], ['s', '秒', 'mμnp'], ['Hz', '赫', 'kMG'],
  ['W', '瓦', 'mkMG'], ['V', '伏', 'mkμ'], ['A', '安', 'mμn'], ['Ω', '欧', 'mkM'], ['N', '牛', 'mkM'], ['J', '焦', 'mkM'], ['Pa', '帕', 'hkMG'], ['eV', '电子伏', 'mkMG'],
  ['F', '法', 'mμnp'], ['H', '亨', 'mμ'], ['T', '特', 'mμ'], ['C', '库', 'mμn'], ['K', '开尔文', 'm'], ['cal', '卡', 'k'], ['M', '摩尔每升', 'mμn'], ['Da', '道尔顿', 'k'],
]
  // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment -- kept verbatim reference numerical code
const NAMES: Readonly<Record<string, string>> = {
  ...Object.fromEntries(BASES.flatMap(([unit, name, prefixes]) => [[unit, name], ...Array.from(prefixes, (one) => [`${one}${unit}`, `${PREFIXES[one]}${name}`])])),
  Hz: '赫兹', min: '分钟', h: '小时', d: '天', t: '吨', r: '转', rpm: '转每分钟', bpm: '次每分钟', rad: '弧度', dB: '分贝', atm: '大气压', mmHg: '毫米汞柱', Wb: '韦伯', lm: '流明', lx: '勒克斯', Å: '埃',
  Wh: '瓦时', kWh: '千瓦时', Ah: '安时', mAh: '毫安时', '°C': '摄氏度', '°F': '华氏度', '°': '度',
}
/** 前面没有数，也一定是单位。 */
const SURE = new Set('mol mmol μmol nmol kmol mL ml μL dL kg km cm mm Hz kHz MHz GHz kPa MPa kJ kW kWh kV keV MeV kΩ MΩ mmHg °C °F'.split(' '))
const SURE_RATES = /^(?:m\/s(?:\^2)?|r\/(?:min|s)|rad\/s)$/
/** 单写一个字母，多半不是单位：3 个 C、300 K。和别的单位连着写才算。 */
const NOT_ALONE = new Set('K C F H T M r d l'.split(' '))

const NAME = `(?:${Object.keys(NAMES).sort((a, b) => b.length - a.length).join('|')})(?![a-zA-Zα-ωΑ-Ω])`
const ATOM = `${NAME}(?:\\^-?\\d|⁻?[¹²³⁴]|(?<=m)[23](?!\\d))?`
const PRODUCT = `${ATOM}(?:[·⋅∙•]${ATOM})*`
const UNIT = `${PRODUCT}(?:/(?:${ATOM}|\\(${PRODUCT}\\)))*`
/** 单位到这里为止，后面不再连着别的字母、数、上标。 */
const ENDS = "(?![a-zA-Zα-ωΑ-Ω\\d_^'′⁰¹²³⁴-⁹⁺⁻]|\\.[a-zA-Z])"
const WHOLE = new RegExp(`^${UNIT}$`)

/** 同一个单位的几种写法，先换成一种：µ 和 μ、℃ 和 °C。 */
const alike = (text: string): string => text.replace(/µ/g, 'μ').replace(/\u2126/g, 'Ω').replace(/℃/g, '°C').replace(/℉/g, '°F')

const partsOf = (unit: string): { readonly name: string; readonly power: number }[] => unit.split('/').flatMap((side, i) =>
  side.replace(/[()]/g, '').split(/[·⋅∙•]/).map((atom) => {
    const [, name = '', power = '1'] = /^(.*?)(?:\^?([-⁻]?[\d¹²³⁴]))?$/.exec(atom)!
    return { name, power: Number(power.replace('⁻', '-').replace(/[¹²³⁴]/, (one) => String('¹²³⁴'.indexOf(one) + 1))) * (i > 0 ? -1 : 1) }
  }))

/** `mmol/mL` →「毫摩尔每毫升」，`m/s^2` →「米每二次方秒」。 */
function wordsOf(unit: string): string {
  const parts = partsOf(unit)
  const say = (list: typeof parts): string => list.map(({ name, power }, i) => {
    const size = Math.abs(power)
    const word = name === 'h' && i > 0 ? '时' : NAMES[name]!
    return `${size === 1 ? '' : /m$/.test(name) && size < 4 ? ['平方', '立方'][size - 2] : `${'零一二三四五六七八九'[size]}次方`}${word}`
  }).join('')
  const below = say(parts.filter(({ power }) => power < 0))
  return `${say(parts.filter(({ power }) => power > 0))}${below && '每'}${below}`
}

/** 有多像单位。`sure`：什么时候都是；`counted`：前面有数才是；`letter`：还得和数隔开一格，「3 m」是，「3m」说不准。 */
function sureness(unit: string): 'sure' | 'counted' | 'letter' | undefined {
  const parts = partsOf(unit)
  if (SURE_RATES.test(unit) || parts.some(({ name }) => SURE.has(name))) return 'sure'
  const short = parts.every(({ name }) => /^[a-zA-Z]$/.test(name))
  if (parts.length > 1) return short ? 'letter' : 'counted'
  const [{ name, power }] = parts as [typeof parts[number]]
  if (NOT_ALONE.has(name) || (short && power !== 1 && name !== 'm')) return undefined
  return short && power === 1 ? 'letter' : 'counted'
}
/** `number`：紧挨着的那个数。三位以上的后面没空格也算，「3000m」不会是 3000 乘 m。 */
const isUnit = (unit: string, number: string | undefined, spaced: boolean): boolean => {
  const level = sureness(unit)
  return level === 'sure' || (number !== undefined && (level === 'counted' || (level === 'letter' && (spaced || /^\d{3}/.test(number)))))
}

/** 念成话的单位两头做个记号，前面的数要跟着一起换。`numbers.ts` 换完就去掉。 */
export const [OPEN, CLOSE] = ['\uf000', '\uf001']
const AFTER_DIGIT = new RegExp(`(?<=(?<![a-zA-Z_][\\d.,]*)(\\d[\\d.,]*))(\\s*)(${UNIT})${ENDS}`, 'g')
const AT_START = new RegExp(`^(\\s*)(${UNIT})${ENDS}`)
const BY_ITSELF = new RegExp(`(?<![a-zA-Zα-ωΑ-Ω\\d_^·.@#\\-${OPEN}]\\/?)(${UNIT})${ENDS}`, 'g')
const EACH = new RegExp(`(?<=\\d\\s*[\\u3400-\\u9fff]{1,3})\\s*/\\s*(${UNIT})${ENDS}`, 'g')
/** 「3 A 点」「2 s 轨道」「2 A + B → C」「2 m = 6」里的字母不是单位；「5 m = 500 cm」是。 */
const NOT_UNIT = /^\s*(?:[点组型级类队班区列行层项]|选项|轨道|电子|亚层|[、和与](?!\s*\d)|[+→⇌](?!\s*\d)|=(?!\s*\d[\d.,]*\s*[a-zA-ZμΩ°])|\/\s*[a-zA-Z(]|\()/
const LABEL = /(?:[图表题例选第]|步骤|选项)\s*$/
const ORBITS = /轨道|亚层|壳层|电子排布/
const MARKS: Readonly<Record<string, string>> = { '=': '等于', '≈': '约等于', '×': '乘', '÷': '除以', '/': '除以', '+': '加', '-': '减', '−': '减' }

/** 不在公式里的一段话。`before`：前面紧挨着的公式末尾的那个数。 */
function inText(text: string, before: string | undefined): string {
  const mark = (unit: string): string => `${OPEN}${wordsOf(unit)}${CLOSE}`
  const pick = (all: string, number: string, space: string, unit: string, at: number, whole: string): string => {
    const letter = sureness(unit) === 'letter'
    if (letter && (NOT_UNIT.test(whole.slice(at + all.length)) || LABEL.test(whole.slice(0, at).replace(/[\d.,]+$/, '')) || ORBITS.test(whole))) return all
    // 「30°13′」是经纬度
    if (unit === '°' && /^\s*\d/.test(whole.slice(at + all.length))) return all
    return isUnit(unit, number, space !== '') ? ` ${mark(unit)}` : all
  }
  const first = alike(text)
  return (before === undefined ? first : first.replace(AT_START, (all, space: string, unit: string) => pick(all, before, space, unit, 0, first)))
    .replace(AFTER_DIGIT, pick)
    .replace(EACH, (_, unit: string) => `每${mark(unit)}`)
    .replace(BY_ITSELF, (all, unit: string) => (isUnit(unit, undefined, false) ? mark(unit) : all))
    // 「3 mmol / 50 mL = 0.06 mmol/mL」：量和量之间的记号也念出来
    .replace(new RegExp(`(?<=${CLOSE})\\s*/\\s*(?=[\\u3400-\\u9fff])`, 'g'), '每')
    .replace(new RegExp(`(?<=${CLOSE})\\s*([=≈×÷/+])\\s*(?=[\\da-zA-Z($])|(?<=${CLOSE})\\s+([-−])\\s+(?=\\d)`, 'g'), (_, sign?: string, minus?: string) => ` ${MARKS[sign ?? minus!]} `)
    .replace(new RegExp(`\\s*([=≈])\\s*(?=[-−]?\\d[\\d.,]*\\s*${OPEN})`, 'g'), (_, sign: string) => ` ${MARKS[sign]} `)
}

const FORMULA = /(\$(?!\s)[^$\r\n]*[^$\s]\$(?!\d))/
/** 公式末尾的那个数：「$5$ mL」「$5 \times 10^{-3}$ mol」。`x_1` 的 1 不是。 */
const lastNumber = (tex: string): string | undefined => /(?<![a-zA-Z_\d.][\d.]*|_\{)(\d[\d.]*)(?:\s*\^\s*(?:\{\s*[-−]?\d+\s*\}|\d))?\s*$/.exec(tex)?.[1]
  ?? (/\\[dt]?frac\s*(?:\{[^{}]*\}\s*){2}$/.test(tex) ? '1' : undefined)

/** 一句中文里，写在公式外面的单位。公式里的由 `unitsInTex` 换。 */
export const unitsInText = (say: string): string => say.split(FORMULA).map((piece, i, all) =>
  (i % 2 === 1 ? piece : inText(piece, i > 0 ? lastNumber(all[i - 1]!.slice(1, -1)) : undefined))).join('')

const SPACE = '(?:\\s|~|\\\\[ ,;:!]|\\\\quad(?![a-zA-Z])|\\{\\})'
const WRAP = '\\\\(?:text|textrm|mathrm|operatorname)\\*?\\s*\\{(?:[^{}]|\\{[^{}]*\\})*\\}'
const PIECE = new RegExp(`${SPACE}+|${WRAP}|\\^\\s*(?:\\{\\s*(?:[-−]?\\d|\\\\circ)\\s*\\}|\\d|\\\\circ(?![a-zA-Z]))\\s*|\\\\(?:cdot|mu|Omega)(?![a-zA-Z])\\s*|[/()·²³]|(?<=\\\\circ\\s*\\}?\\s*)[CF](?![a-zA-Z_])`, 'y')
const TEX_SIGNS: Readonly<Record<string, string>> = { '\\cdot': '·', '\\mu': 'μ', '\\Omega': 'Ω', '\\circ': '°' }
/** 公式的写法换成平常的写法：`\mathrm{mol\cdot L^{-1}}` → `mol·L^-1`。 */
const flat = (tex: string): string => alike(tex.replace(/\\(?:cdot|mu|Omega|circ)(?![a-zA-Z])\s*/g, (sign) => TEX_SIGNS[sign.trim()]!)
  .replace(new RegExp(WRAP, 'g'), (all) => all.slice(all.indexOf('{') + 1, -1)).replace(new RegExp(`${SPACE}+`, 'g'), ' ')
  .replace(/\^\s*\{\s*([^{}]*?)\s*\}/g, '^$1').replace(/−/g, '-').replace(/\^°/g, '°')).replace(/\s*([·/()^°])\s*/g, '$1').trim().replace(/ +/g, '·')

const BARE = new RegExp(`(?<=(?<![a-zA-Z_\\d.}]|_\\{)\\d[\\d.]*)(${SPACE}*)(${UNIT})(?![a-zA-Z\\d_({\\\\^])`, 'g')

/** 公式里的单位换成 `\text{毫摩尔}`。下标里的不动：`v_{\text{cm}}` 是质心的速度。 */
export function unitsInTex(tex: string): string {
  const written = tex.replace(/\{\s*\\rm\s+([^{}]*)\}/g, '\\mathrm{$1}').replace(/\\rm\s*(?=\{)/g, '\\mathrm')
    .replace(/(?<=\d(?:\s|\\[ ,;:]|~)*)([kM])\s*\\Omega(?![a-zA-Z])/g, '\\text{$1Ω}')
    .replace(/(?<=\d(?:\\[ ,;:]|~)\s*)\\mu\s*(mol|[msgLAF])(?![a-zA-Z_])/g, '\\text{μ$1}')
    .replace(/\\[dt]?frac\s*\{\s*(\\(?:text|mathrm)\s*\{[^{}]*\})\s*\}\s*\{\s*(\\(?:text|mathrm)\s*\{[^{}]*\})\s*\}/g, (all, top: string, bottom: string) => {
      const unit = `${flat(top)}/${flat(bottom)}`
      return WHOLE.test(unit) && sureness(unit) === 'sure' ? `\\text{${unit}}` : all
    })
    // `\text{18 g/mol}`：数放到外面来
    .replace(/(\\(?:text|mathrm)\s*\{)\s*(\d[\d.]*\s*)(?=[a-zA-Zμ°\\])/g, '$2$1')
    // 没包起来直接写的 `3 mmol`。`2 mg`、`2 nm` 可能是几个字母相乘
    .split(new RegExp(`(${WRAP})`)).map((piece, i) => (i % 2 === 1 ? piece : piece.replace(BARE, (all, space: string, unit: string) =>
      (sureness(unit) === 'sure' && (space !== '' || /^[a-zA-Z]{3}/.test(unit)) ? `${space}\\text{${unit}}` : all)))).join('')
  const reacting = /\\(?:long)?(?:right|left)arrow|\\to(?![a-zA-Z])|\\rightleftharpoons|→|⇌/.test(written)
  let out = ''
  for (let at = 0; at < written.length;) {
    if (!/^(?:\\(?:text|mathrm|operatorname|mu|Omega)|\^|℃|°)/.test(written.slice(at, at + 14))) { out += written[at]; at += 1; continue }
    const ends: number[] = []
    for (let next = at; next < written.length; ends.push(next)) {
      PIECE.lastIndex = next
      const piece = PIECE.exec(written)
      if (!piece) break
      next = PIECE.lastIndex
    }
    const signed = /^(?:℃|°C(?![a-zA-Z]))/.exec(written.slice(at))
    if (signed) ends.push(at + signed[0].length)
    const front = out.replace(new RegExp(`${SPACE}+$`), '')
    const number = lastNumber(front)
    const spaced = front !== out || /^\\\w+\*?\s*\{\s/.test(written.slice(at))
    const end = /_\s*\{?$/.test(front) ? undefined : ends.sort((a, b) => b - a).find((one) => {
      const unit = flat(written.slice(at, one))
      return WHOLE.test(unit) && unit !== '°' && isUnit(unit, number, spaced) && !(reacting && sureness(unit) === 'letter')
    })
    if (end !== undefined) { out += `\\text{${wordsOf(flat(written.slice(at, end)))}}`; at = end; continue }
    // `\text{ mL 水}`：和字写在一起的
    PIECE.lastIndex = at
    const whole = PIECE.exec(written)?.[0] ?? written[at]!
    const words = /^(\\text\s*\{)([^{}]*[\u3400-\u9fff][^{}]*)\}$/.exec(whole)
    out += words ? `${words[1]}${inText(words[2]!, number).replace(new RegExp(`[${OPEN}${CLOSE}]`, 'g'), '')}}` : whole
    at += whole.length
  }
  return out
}
