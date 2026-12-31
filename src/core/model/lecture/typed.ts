/**
 * 没包进 $…$、直接打出来的式子：`x→0`、`a+b`、`tan x`、`sinx/x`。原样交给语音，记号不出声，斜线会丢。
 * 这里把它们包成公式，念法就和公式是同一套。只管念，字幕不动。
 *
 * 宁可漏掉，不可认错：`p-n 结`、`C++`、`A/B 测试`、`F-16`、日期都不动。
 */
import { lowered } from './loose.js'

const FUNCTION = 'arcsin|arccos|arctan|sin|cos|tan|cot|sec|csc|lim|log|ln|lg'
const GREEK: Readonly<Record<string, string>> = {
  α: 'alpha', β: 'beta', γ: 'gamma', δ: 'delta', ε: 'epsilon', ϵ: 'epsilon', ζ: 'zeta', η: 'eta', θ: 'theta', ϑ: 'theta', κ: 'kappa', λ: 'lambda', μ: 'mu', ν: 'nu', ξ: 'xi', π: 'pi', ρ: 'rho', σ: 'sigma', τ: 'tau', φ: 'phi', ϕ: 'phi', χ: 'chi', ψ: 'psi', ω: 'omega',
  Γ: 'Gamma', Δ: 'Delta', Θ: 'Theta', Λ: 'Lambda', Ξ: 'Xi', Π: 'Pi', Σ: 'Sigma', Φ: 'Phi', Ψ: 'Psi', Ω: 'Omega',
}
const SUBSCRIPT = /(?<=(?:^|[^a-zA-Z\d_])[dΔ]?[a-zA-Zα-ωΑ-Ω])_[a-zA-Z\d]{1,6}(?![a-zA-Z\d_])/g
const SYMBOLS: Readonly<Record<string, string>> = {
  '∞': '\\infty', '±': '\\pm', '∓': '\\mp', '∈': '\\in', '∉': '\\notin', '∩': '\\cap', '∪': '\\cup', '∠': '\\angle', '△': '\\triangle', '⋅': '\\cdot', '∂': '\\partial', '∫': '\\int', '∑': '\\sum',
  '⊥': '\\perp', '∥': '\\parallel', '⊂': '\\subset', '⊆': '\\subseteq', '∴': '\\therefore', '∵': '\\because', '⇒': '\\Rightarrow', '⇔': '\\Leftrightarrow',
}
const LOW = '₀₁₂₃₄₅₆₇₈₉'
const HIGH = '⁰¹²³⁴⁵⁶⁷⁸⁹'
const SMALL: Readonly<Record<string, string>> = { 'ₙ': 'n', 'ₖ': 'k', 'ᵢ': 'i', 'ⱼ': 'j', 'ₘ': 'm', 'ₓ': 'x', '₊': '+', '₋': '-', '⁻': '-', '⁺': '+', 'ⁿ': 'n' }

/** 直接打出来的 θ、∞、√、x₁ 换成公式里的写法。 */
export const asTex = (text: string): string => text
  .replace(/√\s*(\d+(?:\.\d+)?|[a-zA-Zα-ω]|\([^()]*\))/g, (_, of: string) => `\\sqrt{${of.replace(/^\((.*)\)$/, '$1')}}`)
  .replace(/[₀-₉ₙₖᵢⱼₘₓ₊₋]+/g, (all) => `_{${Array.from(all, (ch) => SMALL[ch] ?? LOW.indexOf(ch)).join('')}}`)
  .replace(/[⁰¹²³⁴-⁹⁻⁺ⁿ]+/g, (all) => `^{${Array.from(all, (ch) => SMALL[ch] ?? HIGH.indexOf(ch)).join('')}}`)
  .replace(/′/g, "'").replace(/\.{2,}|…+|⋯/g, '\\cdots ')
  .replace(/[α-ωϑϕϵΓΔΘΛΞΠΣΦΨΩ](?![\u0302-\u0308])/g, (ch) => (GREEK[ch] ? `\\${GREEK[ch]} ` : ch))
  .replace(/[∞±∓∈∉∩∪∠△⋅∂∫∑⊥∥⊂⊆∴∵⇒⇔]/g, (ch) => `${SYMBOLS[ch]} `)

const CHARS = 'a-zA-Zα-ωϑϕϵΓΔΘΛΞΠΣΦΨΩ\\d₀-₉ₙₖᵢⱼₘₓ₊₋⁰¹²³⁴-⁹⁻⁺ⁿ\u0302-\u0305\u0307\u0308'
  // eslint-disable-next-line no-misleading-character-class -- intentional grapheme character class in text model
const RUN = new RegExp(`[${CHARS}∞√∠△∂∫∑(|∴∵−-][${CHARS}∞√∠△∂∫∑()|+\\-−×÷·⋅*/=<>≤≥≠≈±∓→∈∉∩∪⊥∥⊂⊆⇒⇔^_.…⋯'′ ]*`, 'g')
const SURE = /[+×÷⋅*=<>≤≥≠≈±∓→∈∉∩∪⊥∥⊂⊆⇒⇔√∠△∂∫∑∞α-ωϑϕϵΓΔΘΛΞΠΣΦΨΩ₀-₉]/
const CALLS = new RegExp(`(?<![a-zA-Z])(?:${FUNCTION})(?=\\s*(?:\\(|[a-zA-Zα-ω\\d²³⁻])|[₀-₉])`)
/** `sinx`、`sinθ`、`tan 2x`。后面再连着两个字母的是单词：`since`、`tank`。 */
const NAMED = new RegExp(`(?<![a-zA-Z])(${FUNCTION})(?=[a-zA-Z]?(?![a-zA-Z]))`, 'g')
/** 末尾光一个运算符号，或者连着两个：`A+`、`C++`、`a--b`。 */
const BROKEN = /[+\-−×÷·⋅*/=<>≤≥≠≈±→]\s*$|[+*/=<>→]\s*[+*/=<>→]|--/
/** 两个字母的单词和缩写，还有基因型 `Pp`、`pp`（念大小写的事归 `cases.ts`）。 */
const PLAIN = /^(?:if|is|in|to|or|of|an|as|at|be|by|do|go|he|it|me|my|no|on|so|up|us|we|ph|ip|ok|ai|id|pc|tv|vs|ph|(.)\1)$/i
const CODES = /^(?:p-n|n-p|a-z|[A-Z]-[A-Z\d]+|[a-z]-\d{2,})$/

/** 一段连着的字母、数、记号，是不是式子。 */
function isMath(run: string): boolean {
  if (run.replace(SUBSCRIPT, '').includes('_')) return false
  const words = run.replace(SUBSCRIPT, '').replace(NAMED, ' ').match(/[a-zA-Z]+/g) ?? []
  // 有单词的不是：`x-ray`。几个字母连着的，只认 dx、几何里的 AB 和 ABC、`F=ma` 这样两个字母相乘的
  const product = /[=+₀-₉²³]/.test(run)
  if (words.some((word) => word.length > 1 && !/^d[a-z]$/.test(word) && !(/^[A-Z]{2,3}$/.test(word) && /[∠△⊥∥]/.test(run)) && !(product && word.length === 2 && !PLAIN.test(word)))) return false
  if (BROKEN.test(run) || CODES.test(run)) return false
  if (CALLS.test(run) || SURE.test(run) || run.includes('_') || /^[-−](?:[a-z]|\d*[xy])$|^−\d+(?:\.\d+)?$|(?<![a-zA-Z])[a-zA-Z\d)]\s*·\s*[a-zA-Z\d(](?![a-zA-Z])/.test(run)) return true
  // 减号也是连字符。`x-1`、`1-p`、`a - b` 是减，两头都是数的可能是范围
  return /[a-z)]\s*[-−]\s*[a-z\d(]|\d\s*[-−]\s*[a-z(]|[a-zA-Z)] [-−] [a-zA-Z\d(]/.test(run)
}

const count = (text: string, ch: string): number => text.split(ch).length - 1
/** 两边多出来的括号和空格不算在式子里。 */
function trimmed(run: string): readonly [string, string, string] {
  let [head, body, tail] = ['', run, '']
  while (/^[(\s]/.test(body) && (!body.startsWith('(') || count(body, '(') > count(body, ')'))) { head += body[0]; body = body.slice(1) }
  while (/[)\s.]$/.test(body) && (!body.endsWith(')') || count(body, ')') > count(body, '('))) { tail = body.slice(-1) + tail; body = body.slice(0, -1) }
  return [head, body, tail]
}

/** 把话里的式子包成 $…$。给进来的话里不能已经有 $。 */
export const typedMath = (text: string): string => text.replace(RUN, (run) => {
  const [head, body, tail] = trimmed(run)
  if (!isMath(body)) return run
  const tex = asTex(lowered(body).replace(/lim\s*\(([^()]*→[^()]*)\)/g, 'lim_{$1}').replace(NAMED, '\\$1 '))
  return `${head}$${tex.trim()}$${tail}`
})

/** 中文的声音念不准这些英文单词，换成课上念的字。要等大写小写说完（`cases.ts`）再换。 */
const IN_CHINESE: Readonly<Record<string, string>> = {
  'arc sine': '反正弦', 'arc cosine': '反余弦', 'arc tangent': '反正切', sine: '正弦', cosine: '余弦', tangent: '正切', cotangent: '余切', secant: '正割', cosecant: '余割',
  alpha: '阿尔法', beta: '贝塔', gamma: '伽马', delta: '德尔塔', epsilon: '艾普西隆', zeta: '泽塔', eta: '伊塔', theta: '西塔', iota: '约塔', kappa: '卡帕', lambda: '兰姆达', mu: '缪', nu: '纽', xi: '克西', rho: '柔',
  sigma: '西格玛', tau: '陶', upsilon: '宇普西隆', phi: '斐', chi: '凯', psi: '普赛', omega: '欧米伽',
}
const WORDS = new RegExp(`(?<![a-zA-Z\\d_.-])(${Object.keys(IN_CHINESE).join('|')})(?![a-zA-Z\\d_.-]|\\s*(?:版|测试|通道|阶段|用户))`, 'gi')
export const inChinese = (text: string): string => text.replace(WORDS, (word) => IN_CHINESE[word.toLowerCase()]!).replace(/(?<=[\u3400-\u9fff]) (?=[\u3400-\u9fff])/g, '')
