/**
 * 一个记号都没有的式子：`B=μ0I/(2πr)`、`χ²=(n−1)S²/σ0²`。没写 $，也没有 _ ^ \，照原样显示，μ0 的 0 就和字母一样大。
 *
 * 光看记号认不出来，所以看两件事：等号两头都有东西（或者有 `μ0` 这样带编号的希腊字母在一起算），
 * 里面又有只在式子里才有的写法（希腊字母、根号、上标、带字母的加减乘除）。
 * 宁可漏掉，不可认错：`x5 = 10`、`page=1`、带单位的 `g=10 m/s²`、化学式、`x=a*b` 这样的程序都不动。
 */
import { aboutCircuits, lowerNames } from './quantity-names'
import { formulaOf, NAMED, splitRun } from './stretch'

const EQUALS = /[=≈≤≥≠∝]/
/** 后面跟着数字就是下标的希腊字母。π2 是 π 乘 2，Δ1、Σ1 也不是一个量。 */
const GREEK = '[αβγδεζηθκλμνξρστφχψωϕΦΨ]'
/** `μ0`、`σ0²`、`α2β2`、`β1x`。`TGF-β1` 是名字，`β1,4` 是糖苷键的位置，`α0.05` 的 0.05 不是编号。 */
const NUMBERED = new RegExp(`(?<![a-zA-Zα-ωΑ-Ω\\d_\\\\^]|[a-zA-Z]-)(?:${GREEK}[\\u0302\\u0304]?\\d{1,2}(?!\\d|[.,→]\\d|-\\d)[²³]?)+(?:[a-zA-Z](?![a-zA-Z\\d]))?`, 'g')
const GREEK_DIGIT = new RegExp(`(${GREEK}[\\u0302\\u0304]?)(\\d{1,2})`, 'g')

const SMALL = '₀₁₂₃₄₅₆₇₈₉₊₋₌ₐₑₕᵢⱼₖₗₘₙₒₚᵣₛₜᵤᵥₓ'
const RAISED = '⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁼ᵃᵇᶜᵈᵉᵏᵐⁿᵖᵗˣᵀⁱʲ⁽⁾'
const TINY: Readonly<Record<string, string>> = Object.fromEntries([...SMALL].map((ch, i) => [ch, '0123456789+-=aehijklmnoprstuvx'[i]!] as const)
  .concat([...RAISED].map((ch, i) => [ch, '0123456789+-=abcdekmnptxTij()'[i]!] as const)))
/** 现成的小字符换回平常大小的字。 */
export const full = (tiny: string): string => Array.from(tiny, (ch) => TINY[ch] ?? ch).join('')
/** 小字的上下标换成 _ ^ 的写法。 */
export const scripts = (text: string): string => text
  .replace(new RegExp(`[${SMALL}]+`, 'g'), (all) => `_{${full(all)}}`).replace(new RegExp(`[${RAISED}]+`, 'g'), (all) => `^{${full(all)}}`)

/** 程序、十六进制、`1e5`、画成一行的示意图。 */
const CODE = /[*#"&;?~%\\@`]|0x[\da-f]|\d[eE][+-]?\d|\.[a-zA-Z]{2,}|[=!<>]=|=>|\w\(\)|--|\s{2,}|\[\[/i
/** `pH`、`pKa`、`Ka` 是化学里的名字；`H₂O`、`CO₂`、`Na⁺` 是化学式，都用正体。 */
const CHEMICAL = /p(?:H|K|OH)(?![a-z])|(?<![a-zA-Z])K[abwp](?![a-zA-Z])|(?<![a-z])(?:[A-Z][a-z]?[₂-₉]?)*(?:[A-Z][a-z]?[₂-₉](?=[A-Z(])|(?<=[A-Z][a-z]?)[A-Z][a-z]?[₂-₉])|[A-Z][a-z]?[₂-₉]?[²³]?[⁺⁻](?![¹²³⁴-⁹\d])|[↑↓⇌]/
/** `C+O2=CO2`：每一项都是元素，其中有两种元素连着的，是反应方程式。`I1+I2=I3` 不是。 */
const ELEMENTS = '(?:(?:He|Li|Be|Ne|Na|Mg|Al|Si|Cl|Ar|Ca|Ti|Cr|Mn|Fe|Co|Ni|Cu|Zn|As|Se|Br|Ag|Cd|Sn|Ba|Pt|Au|Hg|Pb|H|B|C|N|O|F|P|S|K|I)\\d*)'
const MOLECULES = new RegExp(`^\\s*\\d*(?:${ELEMENTS}|\\(${ELEMENTS}+\\)\\d*)+\\s*$`)
const isReaction = (body: string): boolean => {
  const terms = body.split(/[+=→]/)
  return terms.length > 2 && /\d/.test(body) && terms.every((term) => MOLECULES.test(term)) && terms.some((term) => new RegExp(`${ELEMENTS}{2}`).test(term))
}
/** 数后面跟着单位：单位要正体，不能一起排成斜的。 */
const MEASURED = /(?<![\wα-ωΑ-Ω.])\d+(?:\.\d+)?\s*(?:[Ω°℃%]|[mkMGnpμµ]?(?:Hz|Pa|eV|mol|Ω)(?![a-zA-Z]))|(?<![\wα-ωΑ-Ω.])\d+(?:\.\d+)?\s+[a-zA-Zμµ]|(?<![\wα-ωΑ-Ω./])\d+(?:\.\d+)?(?:[cmk]m|kg|[mμ]s|k[NJWV]|m[VA])(?![a-zA-Z])|[²³]\s*(?:m|s|cm|km)(?![a-zA-Z])/
/** 光说一个量等于几：`λ=5`、`x1 = 8`、`v=(1,1)`。原样看得清，也可能是程序里的变量。 */
const PLAIN_VALUE = /^(?:[a-zA-Z]{1,2}\d*|[α-ωΑ-Ω])\s*[=≈≤≥≠]\s*(?:[-−+]?[\d.,/]+|\([-−\d.,\s/]+\)|[a-zA-Z]\d*)$/
/** `F=ma`、`U=IR`：一个量等于两个量相乘。 */
const PRODUCT = '^[a-zA-Z]\\s?=\\s?[a-zA-Z]{2}$'
/** `i=i+1` 是程序在数数。 */
const COUNTING = /^(\w+)\s*=\s*\1\s*[-+−]\s*\w+$/
const EVIDENCE = new RegExp(`${PRODUCT}|[α-ωΑ-Ω√∫∑∏∂½∞${SMALL}${RAISED}]|[a-zA-Z)\\]′']\\s*[-+−·×÷/]|[-+−·×÷/]\\s*[a-zA-Z(]|\\d[a-zA-Z(]`)
/** 两头是算符的，只是半条：另一半导师写了 $，或者是电路里的量名。 */
const HALF = /[-+−·×÷/([=≈≤≥≠∝Σ∑∏∫√]$|^[·×÷/)\]=≈≤≥≠∝]/
/** 两个小写字母单独站着的，多半是别的语言里的词。`dx`、`uv` 留着。 */
const WORD = /(?<![^\s])(?!d[a-zA-Z]|uv)[a-z]{2}(?![^\s])/

/** `Acos(ωt)`、`BScosθ`：函数名前面紧贴着别的量，隔开才认得出是余弦。`asin(x)` 是程序里的函数名。 */
const apart = (body: string): string => body.replace(/(?<![a-zA-Z])(?!arc|co|a?r)([a-zA-Z]{1,3})(sin|cos|tan|ln|lg|log)(?=[²\dα-ωΑ-Ω]|\s*\(|\s?[a-zA-Z](?![a-zA-Z]))/g,
  (all, before: string, name: string, at: number, whole: string) => (/^[ah]$/.test(before) && /^\s*\(/.test(whole.slice(at + all.length)) ? all : `${before} ${name}`))

/**
 * 字母后面的数是不是下标。0 和 1 一定是；2 以后的可能是平方没打上去（`x2+y2=r2`），
 * 同一个字母还有别的编号（`x1+x2`），或者后面另有平方（`S2²`），才算。
 */
function lowered(body: string): string {
  const numbers = new Map<string, Set<string>>()
  const names = new RegExp(`(?:${NAMED.source})\\d*|([a-zA-Z])(\\d{1,2})(?![\\d.])`, 'g')
  for (const [, , letter, digits] of body.matchAll(names)) if (letter) numbers.set(letter, (numbers.get(letter) ?? new Set()).add(digits!))
  return body.replace(GREEK_DIGIT, '$1_{$2}').replace(names, (all, _name: string | undefined, letter: string | undefined, digits: string | undefined, at: number, whole: string) => (letter === undefined
    || !(/^[01]$/.test(digits!) || numbers.get(letter)!.size > 1 || /^[²³]/.test(whole.slice(at + all.length))) ? all : `${letter}_{${digits}}`))
}

/** 没有等号，可是带编号的希腊字母在和别的量一起算：`μ0I/(2πr)`、`(n−1)S²/σ0²`。 */
const reckons = (body: string): boolean => new RegExp(NUMBERED.source).test(body) && /[+−·×÷/]|[\d)]-/.test(body)

/** 一整条式子写成 LaTeX。不像式子的返回 undefined。 */
function equation(written: string): string | undefined {
  const body = apart(written)
  if (!(EQUALS.test(body) || reckons(body)) || CODE.test(body) || CHEMICAL.test(body) || MEASURED.test(body) || COUNTING.test(body) || isReaction(body) || PLAIN_VALUE.test(body) || HALF.test(body) || WORD.test(body) || !EVIDENCE.test(body)) return undefined
  if (body.split(new RegExp(EQUALS, 'g')).some((side) => side.trim() === '') || !/[a-zA-Zα-ωΑ-Ω]/.test(body)) return undefined
  return formulaOf(scripts(lowered(body)), true)
}

const RUN = /(?:\$(?!\s)[^$\n\\_^]*[^$\s\\_^]\$(?!\d)|[^\u2e80-\u9fff\uff00-\uffef\u3000-\u303f“”‘’—$`\n*]|(?<!\*)\*(?!\*))+/g
const KEPT = /(```[\s\S]*?(?:```|$)|`[^`\n]*`|\$\$[^$]*\$\$|\$(?!\s)(?:[^$\n]*[^$\s])\$(?!\d))/
const outside = (text: string, change: (piece: string) => string): string => text.split(KEPT).map((piece, i) => (i % 2 === 1 ? piece : change(piece))).join('')

/**
 * 认出来的整条包上 $。同一句话里又单独提到式子里的量（「距导线 r 处宽 dr 的窄条」），也跟着排，不然前后像两样东西。
 * 没认出式子的话，只放低希腊字母后面的编号。
 */
export function unmarked(text: string, around = text): string {
  if (!/[=≈≤≥≠∝]|[α-ωϕΦΨ][\u0302\u0304]?\d/.test(text)) return text
  const names = new Set<string>()
  const circuit = aboutCircuits(around)
  const whole = text.split(/(```[\s\S]*?(?:```|$)|`[^`\n]*`|\$\$[^$]*\$\$)/).map((piece, i) => (i % 2 === 1 ? piece : piece.replace(RUN, (run) => {
    // 等号都在 $ 里的，导师已经写好了
    const own = run.replace(/\$[^$]*\$/g, ' ')
    if (!(EQUALS.test(own) || reckons(own)) || /[_^\\]/.test(run)) return run
    return splitRun(run.replace(/\$/g, ''), (body, cut) => {
      // 电路里的量名（`Au=uo/ui`）归 `lowerNames` 管，它知道哪个字母是下标
      const tex = !cut && lowerNames(body, circuit, () => '') === body ? equation(body) : undefined
      if (tex !== undefined) for (const [name] of body.matchAll(/[a-zA-Zα-ωΑ-Ω]\d?/g)) names.add(name)
      return tex
    }) ?? run
  }))).join('')
  const numbered = outside(whole, (piece) => piece.replace(NUMBERED, (all) => `$${scripts(all.replace(GREEK_DIGIT, '$1_{$2}'))}$`))
  if (names.size === 0) return numbered
  return outside(numbered, (piece) => piece.replace(/(?<=(?:^|[\u2e80-\u9fff\uff00-\uffef\u3000-\u303f“”])[ ]?)(d?)([a-zA-Zα-ωΑ-Ω]\d?)(?=[ ]?(?:[\u2e80-\u9fff\uff00-\uffef\u3000-\u303f“”]|$))/g, (all, small: string, name: string) => (names.has(name) || (small && /[α-ωΑ-Ω]/.test(name))
    ? `$${small}${name.replace(/^(.)(\d)$/, '$1_{$2}')}$` : all)))
}
