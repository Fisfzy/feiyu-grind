/** 没写 $ 的上标、下标：认出来，按公式排。 */
import { formulaRun, upright } from './stretch.js'

const SYMBOL = '[a-zA-Zα-ωΑ-Ω]'
const DOWN = '_(?:\\{[^{}$]*\\}|(?:\\d{1,3}|[a-zA-Z][a-zA-Z\\d]{0,5})(?![a-zA-Z\\d]))'
const UP = '\\^(?:\\{[^{}$]*\\}|[-−]?\\d+|[a-zA-Z*](?![a-zA-Z\\d]))'
const SCRIPT = `(?:${DOWN}(?:${UP})?|${UP}(?:${DOWN})?)`
const COMMAND = '\\\\(?:frac\\{[^{}$]*\\}\\{[^{}$]*\\}|sqrt\\{[^{}$]*\\}|(?:alpha|beta|gamma|[dD]elta|varepsilon|epsilon|eta|theta|lambda|mu|pi|rho|[sS]igma|tau|varphi|phi|psi|[oO]mega|times|cdot|approx|leq?|geq?|neq?|infty|to|pm)(?![a-zA-Z]))'
/** 代码、`$…$` 原样留着，只看它们外面的字。 */
const KEPT = /(```[\s\S]*?(?:```|$)|`[^`\n]*`|\$\$[^$]*\$\$|\$[^$\n]+\$)/
const LOOSE = new RegExp(`(?<![\\w\\\\.@#]|(?:^|[\\s/~.])[a-zA-Z-]{2,}/|[~.]/)(?:(?:${COMMAND}|[dΔ]?${SYMBOL}|\\d+)${SCRIPT}|${COMMAND})(?![\\w[(]|\\.[a-zA-Z])`, 'g')
/** 下标是几个字母的名字（`R_tail`）排成正体，整个都在下面。 */
export const lowered = (tex: string): string => tex.replace(/_([a-zA-Z\d]{2,})/g, (_, name: string) => `_{${/^\d+$/.test(name) ? name : `\\mathrm{${name}}`}}`)
/** `\(…\)`、`\[…\]` 也是公式，换成 $。单独占一行的 `\[…\]` 是一整行的公式。 */
const delimited = (text: string): string => text
  .replace(/^([ \t]*)\\\[([\s\S]+?)\\\]([ \t]*)$/gm, (_, before: string, tex: string, after: string) => `${before}$$${tex.trim()}$$${after}`)
  .replace(/\\\(([\s\S]+?)\\\)|\\\[([\s\S]+?)\\\]/g, (_, round: string | undefined, square: string | undefined) => `$${(round ?? square)!.replace(/\s*\n\s*/g, ' ').trim()}$`)

/** 看到这些命令才当成 LaTeX。`C:\temp`、`\d+` 不是。 */
const KNOWN = new Set(('frac dfrac tfrac cfrac binom sqrt sum prod int iint iiint oint lim limsup liminf sup inf max min sin cos tan cot sec csc arcsin arccos arctan sinh cosh tanh ln log lg exp det dim ker gcd Pr ' +
  'alpha beta gamma delta epsilon varepsilon zeta eta theta vartheta iota kappa lambda mu nu xi pi rho sigma tau upsilon phi varphi chi psi omega Gamma Delta Theta Lambda Xi Pi Sigma Upsilon Phi Psi Omega ' +
  'times cdot cdots ldots dots vdots ddots div pm mp ast star circ bullet oplus otimes le leq ge geq ne neq not approx sim simeq cong equiv propto ll gg to rightarrow leftarrow Rightarrow Leftarrow leftrightarrow Leftrightarrow implies iff mapsto longrightarrow rightleftharpoons xrightarrow ' +
  'in notin ni subset subseteq supset supseteq cup cap setminus emptyset varnothing forall exists neg land lor therefore because infty partial nabla hbar ell Re Im angle triangle perp parallel mid degree prime top bot ' +
  'vec hat bar tilde dot ddot overline underline widehat widetilde overrightarrow overbrace underbrace text textbf textrm mathrm mathbf mathbb mathcal mathit mathsf boldsymbol bm operatorname boxed cancel color ' +
  'left right big Big bigg Bigg bigl bigr Bigl Bigr langle rangle lvert rvert lVert rVert lfloor rfloor lceil rceil quad qquad limits nolimits displaystyle begin end').split(' '))
/** 一整条里没有汉字、没有中文标点。 */
const STRETCH = /(?:[^\u2e80-\u9fff\uff00-\uffef\u3000-\u303f“”‘’—$`\n*]|(?<!\*)\*(?!\*)|(?<=\\(?:text|mathrm|textbf|textrm|operatorname)\{[^{}\n]*)[^{}\n$])+/g
/** 环境（矩阵、分段函数、对齐）可以占几行。 */
const ENVIRONMENT = /\\begin\{([a-zA-Z]+\*?)\}[\s\S]*?\\end\{\1\}/g
function even(tex: string): boolean {
  let depth = 0
  for (const ch of tex.replace(/\\[{}]/g, '')) { if (ch === '{') depth += 1; else if (ch === '}' && (depth -= 1) < 0) return false }
  return depth === 0
}
/** 整条都是 LaTeX：命令都认得，去掉命令以后没有英文单词，括号成对。 */
function isLatex(tex: string): boolean {
  const commands = [...tex.matchAll(/\\([a-zA-Z]+)/g)].map(([, name]) => name!)
  if (commands.length === 0 || !commands.every((name) => KNOWN.has(name)) || /[a-zA-Z]:\\/.test(tex) || !even(tex)) return false
  const words = tex.replace(/\\(?:text|textbf|textrm|mathrm|operatorname|begin|end|color)\*?\s*\{[^{}]*\}|\\[a-zA-Z]+|_[a-zA-Z\d]+/g, ' ')
  return !/[a-zA-Z]{3,}/.test(words)
}
const eachPlain = (text: string, change: (piece: string) => string): string => text.split(KEPT).map((piece, i) => (i % 2 === 1 ? piece : change(piece))).join('')
const latex = (text: string): string => eachPlain(text, (part) => part.replace(ENVIRONMENT, (all) => (isLatex(all) ? `$${all.replace(/\s*\n\s*/g, ' ')}$` : all)))
  .split(KEPT).map((piece, i) => (i % 2 === 1 ? piece : piece.replace(STRETCH, (run) => {
    const [, before = '', tex = '', after = ''] = /^((?:\s*(?:#{1,4}|[-*•]|\d{1,2}[.)])\s+)?[\s,.;:!?]*)([\s\S]*?)([\s,.;:!?]*)$/.exec(run) ?? []
    return isLatex(tex) ? `${before}$${lowered(tex)}$${after}` : run
  }))).join('')

/**
 * 导师有时忘了写 $：`v_id/2`、`R_tail = 10 kΩ`、`\frac{1}{2}mv^2`。原样显示就露出下划线和反斜杠，和写了 $ 的放在一起时好时坏。
 * 整条都是 LaTeX 的整条包上；夹在话里的，只包带上下标的那一个和认得的命令。`snake_case`、`a_b.py`、`f_x(1)` 是代码，不动。
 */
export function dollared(text: string): string {
  if (!/[_^\\]/.test(text)) return text
  const known = eachPlain(text.includes('\\') ? latex(eachPlain(text, delimited)) : text, upright)
  return eachPlain(known, (piece) => piece.replace(STRETCH, (run) => wholeRun(run) ?? oneByOne(run)))
}
const oneByOne = (run: string): string => run.replace(LOOSE, (one) => `$${lowered(one.replace(/−/g, '-')).replace(/\^(-\d+|\d{2,})/g, '^{$1}')}$`)
/** 逐个认完还露着记号的，是带括号、连着乘的一整条。「(n−1)x^n」不露，但只排后半截，前后字体不一样，也算。 */
const wholeRun = (run: string): string | undefined => (run.includes('√') || /\)[a-zα-ω][_^]/i.test(run) || /[_^]/.test(oneByOne(run).replace(/\$[^$]*\$/g, '')) ? formulaRun(run) : undefined)
/** 只包一整条的，单个的 `x^2` 留着。字幕要先做这一步，不然「(1+1/x)^x 等于 e」会从中间拆开。 */
export const wholeRuns = (text: string): string => (/[_^]/.test(text) ? eachPlain(text, (piece) => piece.replace(STRETCH, (run) => wholeRun(run) ?? run)) : text)
