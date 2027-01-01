/**
 * What the tutor writes: code, `**key points**`, and formulas such as `$x^2$`. Courses, questions and tables all
 * use it, so `$` and asterisks never show raw. Built with DOM nodes only: nothing here parses HTML.
 */
import katex from 'katex';

import { codeLine } from '@/core/model/lecture/code-line';
import { healed, named, retried } from '@/core/model/lecture/heal';
import { piecesOf, plainMath } from '@/core/model/lecture/labels';
import { dollared, uncoded } from '@/core/model/lecture/loose';
import { normalizeModelText, struck } from '@/core/model/text';

/** `$5 and $10` is money: no space right after the opening `$` or right before the closing `$`, and no digit right after the closing `$`. */
const MATH = /(\$\$[^$]+\$\$|\$(?!\s)[^$\r\n]*[^$\s]\$(?!\d))/;
/** Bold. `2**3**2` and `**kwargs` are code, not bold: no letter, digit, `)`, `]` or `*` right before the opening asterisks, and no space just inside or outside. */
const BOLD = /((?<![\w)\]*])\*\*(?![\s*])[^*\r\n]*[^*\s]\*\*(?!\w))/;
const INLINE_CODE = /(?<!`)`([^`\r\n]+)`(?!`)/;

/**
 * The host (Obsidian) renders math with KaTeX too, so its style sheet and Computer Modern fonts are already on the
 * page. They are borrowed, not bundled a second time; should a version not carry them, fall back to the browser's
 * own MathML.
 */
const hosts = new WeakMap<Document, true>();
function hostDressed(doc: Document): boolean {
  if (hosts.has(doc)) return true;
  if (!doc.body) return false;
  const probe = doc.createElement('span');
  probe.className = 'katex';
  probe.hidden = true;
  const mathml = doc.createElement('span');
  mathml.className = 'katex-mathml';
  probe.appendChild(mathml);
  doc.body.appendChild(probe);
  const yes = doc.defaultView?.getComputedStyle(mathml).position === 'absolute';
  probe.remove();
  if (yes) hosts.set(doc, true);
  return yes;
}

/** When the browser lays out (−2, 0) itself it takes the minus for a dash and puts a space on both sides. Grouping 「−2」 tightens it. */
const tight = (source: string): string => source.replace(/(?<!\\)([(,]\s*)-(\d+(?:\.\d+)?|[a-zA-Z])/g, '$1{-$2}');

/** KaTeX renamed these classes by adding a `katex-` prefix in newer versions. Both names are written, so old and new style sheets both match. */
const RENAMED = new Set(['accent', 'base', 'fix', 'hbox', 'hdashline', 'hline', 'inner', 'newline', 'overlay', 'overline', 'root', 'rule', 'sizing', 'smash', 'sout', 'stretchy', 'strut', 'tag', 'thinbox', 'underline', 'vbox']);

function bothNames(root: HTMLElement): void {
  for (const element of root.querySelectorAll('[class]')) {
    const renamed = [...element.classList].filter((name) => RENAMED.has(name));
    for (const name of renamed) element.classList.add(`katex-${name}`);
  }
}

/** Keep legible text and real superscripts/subscripts when no repair works. */
function renderPlain(doc: Document, source: string, span: HTMLElement): void {
  const fallback = doc.createElement('span');
  fallback.className = 'dt2-math-plain';
  // A dangling command with no operands would otherwise be printed as a literal name.
  const withoutEmpty = source.replace(/\\(?:[dtc]?frac|d?binom|sqrt)(?![a-zA-Z])(?:\s*\{\s*\})*(?=\s*(?:$|\\right|[)\]]))/g, '');
  const label = withoutEmpty ? plainMath('$' + withoutEmpty + '$') : '';
  for (const { text, shift } of piecesOf(label)) {
    if (shift === 0) fallback.append(text);
    else {
      const script = doc.createElement(shift > 0 ? 'sup' : 'sub');
      script.textContent = text;
      fallback.append(script);
    }
  }
  span.replaceChildren(fallback);
}

const TALL = /\\(?:[td]?frac|int|sum|prod|lim)(?![a-zA-Z])/;

function renderMath(doc: Document, source: string, span: HTMLElement, roomy: boolean): void {
  const program = codeLine(source);
  if (program !== undefined) {
    const code = doc.createElement('code');
    code.className = 'dt2-math-code';
    code.textContent = program;
    span.replaceChildren(code);
    return;
  }
  const styled = hostDressed(doc);
  let tex = named(healed(source));
  if (roomy && TALL.test(tex)) tex = '\\displaystyle ' + tex;
  for (let round = 0; round < 6; round += 1) {
    const input = styled ? tex : tight(tex);
    try {
      katex.render(input, span, {
        displayMode: false,
        output: styled ? 'htmlAndMathml' : 'mathml',
        throwOnError: true,
        strict: 'ignore',
        trust: false,
      });
      if (styled) bothNames(span);
      return;
    } catch (error) {
      const next = retried(input, error instanceof Error ? error.message : '');
      if (next === undefined || next === input) break;
      tex = next;
    }
  }
  renderPlain(doc, tex, span);
}

/** Bind adjacent punctuation to short formulas. Consume closing marks first between two formulas. */
function withMath(doc: Document, text: string, out: Node[], roomy: boolean): void {
  const pieces = text.split(MATH);
  let before = pieces[0] ?? '';
  for (let i = 1; i < pieces.length; i += 2) {
    const source = pieces[i]!.replace(/^\$+|\$+$/g, '');
    const after = pieces[i + 1] ?? '';
    const short = source.replace(/\\[a-zA-Z]+|\\.|[{}^_\s]/g, '').length <= 22;
    const lead = short ? /[（(「『“‘《〈【[]+$/.exec(before)?.[0] ?? '' : '';
    const tail = short ? /^[，。、；：！？）」』”’》〉】…,.;:!?)\]％%]+/.exec(after)?.[0] ?? '' : '';
    if (before.length > lead.length) out.push(doc.createTextNode(before.slice(0, before.length - lead.length)));
    const span = doc.createElement('span');
    span.className = 'dt2-math';
    renderMath(doc, source, span, roomy);
    if (lead || tail) {
      const held = doc.createElement('span');
      held.className = 'dt2-held';
      held.append(lead, span, tail);
      out.push(held);
    } else {
      out.push(span);
    }
    before = after.slice(tail.length);
  }
  if (before) out.push(doc.createTextNode(before));
}

function dressed(doc: Document, text: string, out: Node[], roomy: boolean): void {
  dollared(struck(text)).split(BOLD).forEach((piece, i) => {
    if (i % 2 === 1) {
      const bold = doc.createElement('b');
      const inner: Node[] = [];
      withMath(doc, piece.slice(2, -2), inner, roomy);
      bold.append(...inner);
      out.push(bold);
    } else {
      withMath(doc, piece, out, roomy);
    }
  });
}

/** split keeps the captured group; odd pieces are inline code. */
function inlineParts(doc: Document, text: string, out: Node[], roomy: boolean): void {
  text.split(INLINE_CODE).forEach((piece, i) => {
    if (i % 2 === 1) {
      const code = doc.createElement('code');
      code.appendChild(doc.createTextNode(piece));
      out.push(code);
    } else {
      dressed(doc, piece, out, roomy);
    }
  });
}

/**
 * Course names, goals, key points: text that sits on one line inside a `p`, `span` or `button`. The output is all
 * inline elements. Set roomy for exercises that need full-size fractions or integral signs.
 */
export function createLine(doc: Document, text: string, roomy = false): DocumentFragment {
  const span = doc.createElement('span');
  span.className = 'dt2-rich-text';
  const out: Node[] = [];
  inlineParts(doc, uncoded(normalizeModelText(text)), out, roomy);
  span.append(...out);
  const fragment = doc.createDocumentFragment();
  fragment.appendChild(span);
  return fragment;
}

const safe = (word: string): string => word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** An English word has to match whole; Chinese is found by character; longer ones first, so 「线性组合」 is not recognized as only 「组合」. One character alone matches too easily and is not recognized. */
export function termPattern(words: readonly string[]): RegExp | null {
  const known = words.map((word) => word.trim()).filter((word) => word.length > 1).sort((a, b) => b.length - a.length);
  return known.length === 0 ? null : new RegExp(`(${known.map((word) => (/^[\x20-\x7e]+$/.test(word) ? `(?<![A-Za-z0-9])${safe(word)}(?![A-Za-z0-9])` : safe(word))).join('|')})`, 'i');
}
