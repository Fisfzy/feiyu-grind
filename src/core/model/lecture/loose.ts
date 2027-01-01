/** 没写 $ 的公式认出来，$ 没配上对的配好，写坏的补好（`heal.ts`），都理成 $…$ 按公式排。 */
import { COMMANDS, HALF, halves, healed, nearest, unbroken, unswallowed } from './heal.js'
import { aboutCircuits, lowerNames } from './quantity-names.js'
import { formulaOf, formulaRun, NAMED, splitRun, upright } from './stretch.js'

/**
 * 一个记号都没有的式子：`B=μ0I/(2πr)`、`χ²=(n−1)S²/σ0²`。没写 $，也没有 _ ^ \，照原样显示，μ0 的 0 就和字母一样大。
 *
 * 光看记号认不出来，所以看两件事：等号两头都有东西（或者有 `μ0` 这样带编号的希腊字母在一起算），
 * 里面又有只在式子里才有的写法（希腊字母、根号、上标、带字母的加减乘除）。
 * 宁可漏掉，不可认错：`x5 = 10`、`page=1`、带单位的 `g=10 m/s²`、化学式、`x=a*b` 这样的程序都不动。
 */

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
const full = (tiny: string): string => Array.from(tiny, (ch) => TINY[ch] ?? ch).join('')
/** 小字的上下标换成 _ ^ 的写法。 */
const scripts = (text: string): string => text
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
const WITH_UNITS = /(?<![\wα-ωΑ-Ω.])\d+(?:\.\d+)?\s*(?:[Ω°℃%]|[mkMGnpμµ]?(?:Hz|Pa|eV|mol|Ω)(?![a-zA-Z]))|(?<![\wα-ωΑ-Ω.])\d+(?:\.\d+)?\s+[a-zA-Zμµ]|(?<![\wα-ωΑ-Ω./])\d+(?:\.\d+)?(?:[cmk]m|kg|[mμ]s|k[NJWV]|m[VA])(?![a-zA-Z])|[²³]\s*(?:m|s|cm|km)(?![a-zA-Z])/
/** 光说一个量等于几：`λ=5`、`x1 = 8`、`v=(1,1)`。原样看得清，也可能是程序里的变量。 */
const PLAIN_VALUE = /^(?:[a-zA-Z]{1,2}\d*|[α-ωΑ-Ω])\s*[=≈≤≥≠]\s*(?:[-−+]?[\d.,/]+|\([-−\d.,\s/]+\)|[a-zA-Z]\d*)$/
/** `F=ma`、`U=IR`：一个量等于两个量相乘。 */
const PRODUCT = '^[a-zA-Z]\\s?=\\s?[a-zA-Z]{2}$'
/** `i=i+1` 是程序在数数。 */
const COUNTING = /^(\w+)\s*=\s*\1\s*[-+−]\s*\w+$/
const EVIDENCE = new RegExp(`${PRODUCT}|[α-ωΑ-Ω√∫∑∏∂½∞${SMALL}${RAISED}]|[a-zA-Z)\\]′']\\s*[-+−·×÷/]|[-+−·×÷/]\\s*[a-zA-Z(]|\\d[a-zA-Z(]`)
/** 两头是算符的，只是半条：另一半导师写了 $，或者是电路里的量名。 */
const INCOMPLETE = /[-+−·×÷/([=≈≤≥≠∝Σ∑∏∫√]$|^[·×÷/)\]=≈≤≥≠∝]/
/** 两个小写字母单独站着的，多半是别的语言里的词。`dx`、`uv` 留着。 */
const WORD = /(?<![^\s])(?!d[a-zA-Z]|uv)[a-z]{2}(?![^\s])/

/** `Acos(ωt)`、`BScosθ`：函数名前面紧贴着别的量，隔开才认得出是余弦。`asin(x)` 是程序里的函数名。 */
const apart = (body: string): string => body.replace(/(?<![a-zA-Z])(?!arc|co|a?r)([a-zA-Z]{1,3})(sin|cos|tan|ln|lg|log)(?=[²\dα-ωΑ-Ω]|\s*\(|\s?[a-zA-Z](?![a-zA-Z]))/g,
  (all, before: string, name: string, at: number, whole: string) => (/^[ah]$/.test(before) && /^\s*\(/.test(whole.slice(at + all.length)) ? all : `${before} ${name}`))

/**
 * 字母后面的数是不是下标。0 和 1 一定是；2 以后的可能是平方没打上去（`x2+y2=r2`），
 * 同一个字母还有别的编号（`x1+x2`），或者后面另有平方（`S2²`），才算。
 */
function lowerDigits(body: string): string {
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
  if (!(EQUALS.test(body) || reckons(body)) || CODE.test(body) || CHEMICAL.test(body) || WITH_UNITS.test(body) || COUNTING.test(body) || isReaction(body) || PLAIN_VALUE.test(body) || INCOMPLETE.test(body) || WORD.test(body) || !EVIDENCE.test(body)) return undefined
  if (body.split(new RegExp(EQUALS, 'g')).some((side) => side.trim() === '') || !/[a-zA-Zα-ωΑ-Ω]/.test(body)) return undefined
  return formulaOf(scripts(lowerDigits(body)), true)
}

const UNMARKED_RUN = /(?:\$(?!\s)[^$\n\\_^]*[^$\s\\_^]\$(?!\d)|[^\u2e80-\u9fff\uff00-\uffef\u3000-\u303f“”‘’—$`\n*]|(?<!\*)\*(?!\*))+/g
const MARKED_TEXT = /(```[\s\S]*?(?:```|$)|`[^`\n]*`|\$\$[^$]*\$\$|\$(?!\s)(?:[^$\n]*[^$\s])\$(?!\d))/
const outside = (text: string, change: (piece: string) => string): string => text.split(MARKED_TEXT).map((piece, i) => (i % 2 === 1 ? piece : change(piece))).join('')

/**
 * 认出来的整条包上 $。同一句话里又单独提到式子里的量（「距导线 r 处宽 dr 的窄条」），也跟着排，不然前后像两样东西。
 * 没认出式子的话，只放低希腊字母后面的编号。
 */
function unmarked(text: string, around = text): string {
  if (!/[=≈≤≥≠∝]|[α-ωϕΦΨ][\u0302\u0304]?\d/.test(text)) return text
  const names = new Set<string>()
  const circuit = aboutCircuits(around)
  const whole = text.split(/(```[\s\S]*?(?:```|$)|`[^`\n]*`|\$\$[^$]*\$\$)/).map((piece, i) => (i % 2 === 1 ? piece : piece.replace(UNMARKED_RUN, (run) => {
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

const SYMBOL = '[a-zA-Zα-ωΑ-Ω]'
const DOWN = '_(?:\\{[^{}$]*\\}|[+\\-−](?![\\w+\\-−.])|(?:\\d{1,3}|[a-zA-Z][a-zA-Z\\d]{0,5})(?![a-zA-Z\\d]))'
const UP = '\\^(?:\\{[^{}$]*\\}|[-−]?\\d+|[a-zA-Z*](?![a-zA-Z\\d]))'
const SCRIPT = `(?:${DOWN}(?:${UP})?|${UP}(?:${DOWN})?)`
const COMMAND = '\\\\(?:frac\\{[^{}$]*\\}\\{[^{}$]*\\}|sqrt\\{[^{}$]*\\}|(?:alpha|beta|gamma|[dD]elta|varepsilon|epsilon|eta|theta|lambda|mu|pi|rho|[sS]igma|tau|varphi|phi|psi|[oO]mega|times|cdot|approx|leq?|geq?|neq?|infty|to|pm)(?![a-zA-Z]))'
/** 代码、`$…$`、书名号里的文件名（《L3_memory》）原样留着，只看它们外面的字。《估计 R_0》里的还是公式。 */
const KEPT = /(```[\s\S]*?(?:```|$)|`[^`\n]*`|《[^《》$\\^\n]*(?:_[^\W_]{2}|[^\W_]{2}_|\d_)[^《》$\\^\n]*》|\$\$[^$]*\$\$|\$(?!\s)(?:[^$\n]*[^$\s])\$(?!\d))/
const LOOSE = new RegExp(`(?<![\\w\\\\.@#]|(?:^|[\\s/~.])[a-zA-Z-]{2,}/|[~.]/)(?:(?:${COMMAND}|[dΔ]?${SYMBOL}|(?!0\\d+_|\\d+_[a-zA-Z]{2})\\d+)${SCRIPT}|${COMMAND})(?![\\w[(]|\\.[a-zA-Z])`, 'g')
/** 下标是几个字母的名字（`R_tail`）排成正体，整个都在下面。 */
export const lowered = (tex: string): string => tex.replace(/_([a-zA-Z\d]{2,})/g, (_, name: string) => `_{${/^\d+$/.test(name) ? name : `\\mathrm{${name}}`}}`)
/** `\(…\)`、`\[…\]` 也是公式，换成 $。单独占一行的 `\[…\]` 是一整行的公式。 */
const delimited = (text: string): string => text
  .replace(/^([ \t]*)\\\[([\s\S]+?)\\\]([ \t]*)$/gm, (_, before: string, tex: string, after: string) => `${before}$$${tex.trim()}$$${after}`)
  .replace(/\\\(([\s\S]+?)\\\)|\\\[([\s\S]+?)\\\]/g, (_, round: string | undefined, square: string | undefined) => `$${(round ?? square)!.replace(/\s*\n\s*/g, ' ').trim()}$`)

/** 一整条里没有汉字、没有中文标点。 */
const STRETCH = /(?:[^\u2e80-\u9fff\uff00-\uffef\u3000-\u303f“”‘’—$`\n*]|(?<!\*)\*(?!\*)|(?<=\\(?:text|mathrm|textbf|textrm|operatorname)\{[^{}\n]*)[^{}\n$])+/g
/** 环境（矩阵、分段函数、对齐）可以占几行。 */
const ENVIRONMENT = /\\begin\{([a-zA-Z]+\*?)\}[\s\S]*?\\end\{\1\}/g
/** 去掉命令和 `\text{…}` 里的字，看还有没有英文单词。 */
const wordy = (tex: string, long = 3): boolean => new RegExp(`[a-zA-Z]{${long},}`).test(tex.replace(/\\(?:text|textbf|textrm|mathrm|operatorname|begin|end|color|mbox|ce|label|tag)\*?\s*\{[^{}]*\}|\\[a-zA-Z]+|_[a-zA-Z\d]+/g, ' '))
/** 整条都是 LaTeX：命令都认得（差一个字母的也算），去掉命令以后没有英文单词。少个括号不要紧，排的时候会补。 */
function isLatex(tex: string): boolean {
  const commands = [...tex.matchAll(/\\([a-zA-Z]+)/g)].map(([, name]) => name!)
  if (HALF.test(tex) || /(?<![a-zA-Z_])[A-Z]:\\(?!math)/.test(tex)) return false
  if (commands.length === 0 ? !/\\[,;!]/.test(tex) && !(/\\[ :{}|]/.test(tex) && /[=^_<>]/.test(tex)) : !commands.some((name) => COMMANDS.has(name) || /[{^_]/.test(tex))) return false
  return commands.every((name) => COMMANDS.has(name) || (name.length > 3 && nearest(name) !== undefined)) && !wordy(tex)
}

const ENGLISH = /(?<![a-zA-Z])(?:if|is|in|to|or|of|an|as|at|be|by|do|go|he|it|me|my|no|on|so|up|us|vs|we)(?![a-zA-Z])/i
/** 只有字母、数和算符的短式子：`x+1`、`f(x) = 2`。`5`、`20` 这样光有数的，前面的 $ 多半是钱。 */
const isShort = (tex: string): boolean => !/^[_^]|[=+\-−*/<>(]$|^\d[\d.,]*(?:\s+|\/)[a-zA-Z]{2}/.test(tex) && (/^(?:[([][-−\d.,\s]+[)\]]|[-−]\d[\d.]*|\d+\/\d+|(?!.*,\d{3}(?!\d))-?\d+(?:\s*,\s*-?\d+)+)$/.test(tex) || /^[a-zA-Zα-ωΑ-Ω\d\s+\-−*/=<>≤≥≠≈±×÷·→∞∈()[\]|.,:'′!^_{}√∂∫∑]+$/.test(tex) && /[a-zA-Zα-ω=^_]/.test(tex) && !/^\d[\d,.]*\s*[a-zA-Z]?$/.test(tex) && !wordy(tex) && !ENGLISH.test(tex))
const isFormula = (tex: string): boolean => isLatex(tex) || isShort(tex) || /^(?:[-−+\d.,()[\]/%\s]|\\[ ,;])+$/.test(tex) || /^\$[^$]*\$$/.test(formulaRun(tex) ?? '')
/** 两头的标点、列表的记号不算在式子里。 */
const cored = (run: string): readonly [string, string, string] => {
  const [, before = '', tex = '', after = ''] = /^((?:\s*(?:#{1,4}|[-*•]|\d{1,2}[.)])\s+)?[\s,.;:!?]*)([\s\S]*?)([\s,.;:!?]*)$/.exec(run) ?? []
  return [before, tex, after]
}

/** `\(…\)` 有一头少打了反斜杠：`((a^m)^n=a^{mn}\)`，照原样排整行会变红。多出来的那个括号就是少了反斜杠的，两头一起换成 $。 */
function halved(run: string): string {
  const half = halves(run)
  if (!half) return run
  const { at, end, forward } = half
  const [before, tex, after] = cored(forward ? run.slice(at + 2, end) : run.slice(end + 1, at))
  const math = isLatex(tex) ? `$${lowered(tex)}$` : (/[_^]/.test(tex) ? formulaRun(tex) : undefined) ?? (isFormula(tex) ? `$${tex}$` : undefined)
  return math === undefined ? run : run.slice(0, forward ? at : Math.max(end, 0)) + before + math + after + run.slice(forward ? end + 1 : at + 2)
}

/** 一对 $ 中间的，是不是公式。以前紧贴着的都算；中间说着话的（`$a$ 和 b$ 和 $c$`）是没配上对。 */
function belongs(inner: string, after: string): boolean {
  const bare = inner.replace(/\\(?:text|mathrm|textbf|textrm|operatorname|mbox)\s*\{[^{}]*\}/g, '')
  if (inner.trim() === '' || /\n\s*\n|[，。；、：]\s*$/.test(inner)) return false
  // `$50 - $30`、`**$5** 和 **$10**`：两头都是钱
  if (/^\d/.test(inner) && /^\d/.test(after) && !/[\\^_]/.test(inner)) return false
  if (/[\u3400-\u9fff]/.test(bare)) return inner.trim() === inner && !inner.includes('\n') && (/\\begin/.test(bare) || !/[，。；：！？、]/.test(bare)) && !/^\d[\d.,]*[\u3400-\u9fff]/.test(bare)
  if (inner.trim() !== inner || inner.includes('\n')) return isFormula(inner.replace(/\s+/g, ' ').trim())
  return !/^\d/.test(after) || /[\\^_=]/.test(inner)
}
/** 落单的 $ 旁边的那一条，像式子就包上。后面的步骤自己认得出来的，去掉 $ 就行。 */
function beside(run: string): string | undefined {
  const [before, tex, after] = cored(run)
  if (tex === '') return undefined
  if (isLatex(tex) || isShort(tex)) return `${before}$${tex}$${after}`
  return formulaRun(run) ?? (oneByOne(run) === run ? undefined : run)
}
/** 英文句子里的：只取挨着 $ 的那一截，`$x > 0 then` 里的 `x > 0`。 */
const near = (run: string, ahead: boolean): string | undefined => {
  const all = beside(run)
  if (all !== undefined) return all
  const at = ahead ? run.search(/\s+[a-zA-Z]{2,}(?![a-zA-Z{(])/) : (/^.*(?<!\\)\b[a-zA-Z]{2,}\s+/.exec(run)?.[0].length ?? -1)
  if (at <= 0) return undefined
  const [mine, rest] = ahead ? [run.slice(0, at), run.slice(at)] : [run.slice(at), run.slice(0, at)]
  const math = beside(mine)
  return math === undefined ? undefined : ahead ? math + rest : rest + math
}
/** 命令行、PHP、awk 里的 $ 是变量名的开头。 */
const SCRIPTED = /\$_[A-Z]|\$\{\w+\}(?![_^$])|\$\([a-zA-Z]{3,}|\{\s*print|;\s*\$[a-zA-Z]\w*\s*=|(?:^|\n)\s*\$ [a-z]/
const RUN = '[^\\u2e80-\\u9fff\\uff00-\\uffef\\u3000-\\u303f“”‘’—$`\\n]+'
const AHEAD = new RegExp(`^${RUN}`)
const BEHIND = new RegExp(`${RUN}$`)
/** $ 配成对：少一头的、里面多空了格的、换了行的、夹在话里的 `$$…$$`，都理成 `$…$`。单独占一行的 `$$…$$` 留着。 */
function paired(text: string): string {
  if (SCRIPTED.test(text)) return text
  let [out, i, done] = ['', 0, 0]
  const put = (tex: string, to: number): void => { out += `$${tex.replace(/\s+/g, ' ').trim()}$${/^\d/.test(text.slice(to)) ? ' ' : ''}`; done = out.length; i = to }
  for (;;) {
    const at = text.slice(i).search(/(?<!\\)\$/)
    if (at < 0) return out + text.slice(i)
    out += text.slice(i, i + at)
    i += at
    if (text.startsWith('$$', i)) {
      const end = text.indexOf('$$', i + 2)
      const inner = end < 0 ? '' : text.slice(i + 2, end)
      if (inner.trim() !== '' && !inner.includes('$')) {
        if (/(?:^|\n)[ \t]*$/.test(out) && /^[ \t]*(?:\n|$)/.test(text.slice(end + 2))) { out += `$$${inner}$$`; done = out.length; i = end + 2 } else put(inner, end + 2)
        continue
      }
    }
    const from = i + (text.startsWith('$$', i) ? 2 : 1)
    const end = text.indexOf('$', from)
    const inner = end < 0 ? '' : unbroken(text.slice(from, end))
    if (belongs(inner, text.slice(end + 1))) { put(inner, end + 1); continue }
    const [ahead, behind] = [AHEAD.exec(text.slice(from))?.[0] ?? '', BEHIND.exec(out.slice(done))?.[0] ?? '']
    // `$5` 是钱，跟前面的字没关系
    const [next, last] = [near(ahead, true), /^\d/.test(text.slice(from)) ? undefined : near(behind, false)]
    if (next !== undefined) { out += next; i = from + ahead.length } else if (last !== undefined) { out = out.slice(0, out.length - behind.length) + last; i = from } else { if (done !== out.length || done === 0) out += text.slice(i, from); i = from }
    if (next !== undefined || last !== undefined) done = out.length
  }
}

/** 在教 LaTeX 怎么写，反引号里的就是要看代码。 */
const ABOUT = /(?<![\\a-zA-Z])(?:la|ka)?tex(?![a-zA-Z])|命令|代码|源码|语法|写法|command|code|syntax/i
/** 公式包在反引号里，会当成代码显示。 */
function unticked(code: string): string {
  const fenced = /^```(?:latex|tex|math|katex)\s*\n([\s\S]*?)\n?```$/.exec(code)
  if (fenced) return `$$${fenced[1]!.replace(/^\s*\$+|\$+\s*$/g, '')}$$`
  const inner = code.startsWith('```') ? '' : code.slice(1, -1).trim()
  const bare = /^\$+([^$]+)\$+$/.exec(inner)?.[1]?.trim()
  return bare !== undefined && isFormula(bare) ? `$${bare}$` : isLatex(inner) ? `$${inner}$` : code
}
const raised = (text: string): string => text.replace(/(?<=[\w)\]])<(sup|sub)>([^<>]{1,12})<\/\1>/g, (_, how: string, inner: string) => `${how === 'sup' ? '^' : '_'}{${inner}}`)
export const uncoded = (text: string): string => (!text.includes('`') || ABOUT.test(text.replace(/```\w+/g, '')) ? text : text.replace(/```[\s\S]*?```|`[^`\n]+`/g, unticked))
/** 只配对、补好已经写了 $ 的，不去认没写 $ 的。 */
export function repaired(text: string): string {
  if (!/[$`\t\f\b\v\r]|<su[bp]>/.test(text)) return text
  return uncoded(text).split(/(```[\s\S]*?(?:```|$)|`[^`\n]*`)/).map((piece, i) => (i % 2 === 1 ? piece : mendedMath(paired(unswallowed(raised(piece)))))).join('')
}
const mendedMath = (text: string): string => text.split(KEPT).map((piece, i) => (i % 2 === 0 || !piece.startsWith('$') ? piece
  : piece.startsWith('$$') ? `$$${healed(piece.slice(2, -2))}$$` : `$${healed(piece.slice(1, -1))}$`)).join('')
const eachPlain = (text: string, change: (piece: string) => string): string => text.split(KEPT).map((piece, i) => (i % 2 === 1 ? piece : change(piece))).join('')
const latex = (text: string): string => eachPlain(text, (part) => part.replace(ENVIRONMENT, (all) => (isLatex(all.replace(/(?<![\\a-zA-Z])[a-zA-Z]{3,}(?![a-zA-Z]*\*?\})/g, 'x')) ? `$${all.replace(/\s*\n\s*/g, ' ')}$` : all)))
  .split(KEPT).map((piece, i) => (i % 2 === 1 ? piece : piece.replace(STRETCH, (run) => {
    const [before, tex, after] = cored(run)
    return isLatex(tex) ? `${before}$${lowered(tex)}$${after}` : run
  }))).join('')

const LIMITS = new RegExp(`([∫∬∮∑∏])([₀-₉₊₋₌ₐₑₕᵢⱼₖₗₘₙₒₚᵣₛₜᵤᵥₓ]+)([⁰¹²³⁴-⁹⁺⁻⁼ᵃᵇᶜᵈᵉᵏᵐⁿᵖᵗˣᵀ]+)?`, 'g')
/** `∫ₐᵇ`、`∑ᵢ₌₁ⁿ` 的上下限写成了现成的小字符，大小不一，也不在积分号的上下。换回真的上下标，整条按公式排。 */
const limits = (text: string): string => (LIMITS.test(text) ? text.split(/(```[\s\S]*?(?:```|$)|`[^`\n]*`)/).map((piece, i) => (i % 2 === 1 ? piece
  : piece.replace(LIMITS, (_, sign: string, low: string, high: string | undefined) => `${sign}_{${full(low)}}${high ? `^{${full(high)}}` : ''}`))).join('') : text)

/**
 * 导师有时忘了写 $：`v_id/2`、`R_tail = 10 kΩ`、`\frac{1}{2}mv^2`。原样显示就露出下划线和反斜杠，和写了 $ 的放在一起时好时坏。
 * 整条都是 LaTeX 的整条包上；夹在话里的，只包带上下标的那一个和认得的命令。`snake_case`、`a_b.py`、`f_x(1)` 是代码，不动。
 */
export const dollared = (source: string): string => dollaredIn(source, source)
/** `around`：这句话周围写着什么。表格单独一格的「RE」，要看整张表才知道在讲电路。 */
export function dollaredIn(source: string, around: string): string {
  const text = limits(unslashed(source))
  const circuit = aboutCircuits(around)
  const whole = unmarked(eachPlain(repaired(text), (piece) => (piece.includes('$') ? piece : lowerNames(piece, circuit, (head, low) => `$${lowered(`${head}_${low}`)}$`))), around)
  if (!/[_^\\]/.test(whole)) return whole
  const known = eachPlain(whole.includes('\\') ? latex(eachPlain(eachPlain(whole, delimited), (part) => part.replace(STRETCH, halved))) : whole, upright)
  return mendedMath(eachPlain(equations(known), (piece) => piece.replace(STRETCH, (run) => wholeRun(run) ?? oneByOne(run))))
}
/** 照 Markdown 的规矩多写了一个反斜杠的 `X\_L`，和全角的下划线。 */
const unslashed = (text: string): string => (/\\_|＿/.test(text) ? eachPlain(text, (piece) => piece.replace(/(?<=[^\W_])(?:\\_|＿)(?=[\w{])/g, '_')) : text)
/** 数后面跟着单位的，单位要正体，不能一起排成斜的：`r_e≈25 Ω`、`v_0=5 m/s`。 */
const MEASURED = /(?:(?<![\w.^]|\^-)\d+(?:\.\d+)?|10\^\{?-?\d+\}?)(?:\s*(?:[Ω°℃%]|[mkMGnpμµ]?(?:Hz|Pa|eV|mol|Ω)(?![a-zA-Z]))|\s+[a-zA-Zμµ])|(?:(?<![\w./^]|\^-)\d+(?:\.\d+)?|10\^\{?-?\d+\}?)(?:[cmk]?m|k?g|[mμ]?s|k?N|k?J|[mk]?V|[mμ]?A|k?W|K)(?![\w^(])|10\^\{?-?\d+\}?\s*[CTFH](?![\w^(])/
const EQUATION = /(?:\$(?!\s)(?:[^$\n]*[^$\s])\$(?!\d)|[^\u2e80-\u9fff\uff00-\uffef\u3000-\u303f“”‘’—$`\n*]|(?<!\*)\*(?!\*))+/g
/**
 * 等号连着的是一条式子，要排就整条排：`X_L=2πfL` 只排前头的 X_L，后面的 2πfL 还是平常的字，看着像两样东西。
 * 导师只给前头写了 $ 的（`$X_L$=2πfL`）也一样。
 */
const equations = (text: string): string => (/[=≈≤≥≠∝]/.test(text) ? text.split(/(```[\s\S]*?(?:```|$)|`[^`\n]*`|\$\$[^$]*\$\$)/).map((piece, i) => (i % 2 === 1 ? piece : piece.replace(EQUATION, (run) => {
  const bare = run.replace(/\$/g, '')
  const left = run.includes('$') ? run.replace(/\$[^$]*\$/g, '') : oneByOne(run).replace(/\$[^$]*\$/g, '')
  if (!/[_^]/.test(bare) || bare.includes('\\') || !/[=≈≤≥≠∝]/.test(left) || !/[a-zA-Zα-ωΑ-Ω]/.test(left) || MEASURED.test(bare)) return run
  const whole = formulaRun(bare)
  // 英文句子里冠词 a 挨着式子，分不清是不是一个量。紧挨着还有字母没排进去的，是从中间切断了
  return whole === undefined || /[\w(]\uE000|\uE000[\w(]/.test(whole.replace(/\$[^$]*\$/g, '\uE000')) || /[=≈≤≥≠∝]/.test(whole.replace(/\$[^$]*\$/g, '')) || /\$[aAI]\\,/.test(whole) ? run : whole
}))).join('') : text)
const oneByOne = (run: string): string => run.replace(LOOSE, (one) => `$${lowered(one.replace(/−/g, '-')).replace(/\^(-\d+|\d{2,})/g, '^{$1}')}$`)
/** 逐个认完还露着记号的，是带括号、连着乘的一整条。「(n−1)x^n」不露，但只排后半截，前后字体不一样，也算。 */
const wholeRun = (run: string): string | undefined => (run.includes('√') || /\)[a-zα-ω][_^]/i.test(run) || /[_^]/.test(oneByOne(run).replace(/\$[^$]*\$/g, '')) ? formulaRun(run) : undefined)
/** 只包一整条的，单个的 `x^2` 留着。字幕和念的都要先做这一步，不然「(1+1/x)^x 等于 e」「v_t=v_0+at」会从中间拆开。 */
export const wholeRuns = (source: string): string => {
  const text = unmarked(source)
  return /[_^＿]/.test(text) ? eachPlain(equations(unslashed(text)), (piece) => piece.replace(STRETCH, (run) => wholeRun(run) ?? run)) : text
}
