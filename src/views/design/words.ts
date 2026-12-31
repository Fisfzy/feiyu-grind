/**
 * What the tutor writes: code, `**key points**`, and formulas such as `$x^2$`. Courses, questions and tables all
 * use it, so `$` and asterisks never show raw. Built with DOM nodes only: nothing here parses HTML.
 */
import katex from 'katex';

import { dollared } from '@/core/model/lecture/loose';
import { normalizeModelText, struck } from '@/core/model/text';

/** `$5 and $10` is money: no space right after the opening `$` or right before the closing `$`, and no digit right after the closing `$`. */
const MATH = /(\$\$[^$]+\$\$|\$(?!\s)[^$\r\n]*[^$\s]\$(?!\d))/;
/** Bold. `2**3**2` and `**kwargs` are code, not bold: no letter, digit, `)`, `]` or `*` right before the opening asterisks, and no space just inside or outside. */
const BOLD = /((?<![\w)\]*])\*\*(?![\s*])[^*\r\n]*[^*\s]\*\*(?!\w))/;
const INLINE_CODE = /(?<!`)`([^`\r\n]+)`(?!`)/;

/** How the text outside code is drawn. */
type Plain = (doc: Document, text: string, out: Node[]) => void;
const asIs: Plain = (doc, text, out) => {
  if (text) out.push(doc.createTextNode(text));
};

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

/** A formula written wrongly shows as it is instead of breaking the page. */
function renderMath(doc: Document, source: string, span: HTMLElement): void {
  const styled = hostDressed(doc);
  try {
    katex.render(styled ? source : tight(source), span, {
      displayMode: false,
      output: styled ? 'htmlAndMathml' : 'mathml',
      throwOnError: false,
      strict: 'ignore',
      trust: false,
    });
  } catch {
    span.textContent = source;
    return;
  }
  if (styled) bothNames(span);
}

function withMath(doc: Document, text: string, plain: Plain, out: Node[]): void {
  text.split(MATH).forEach((piece, i) => {
    if (i % 2 === 1) {
      const span = doc.createElement('span');
      span.className = 'dt2-math';
      renderMath(doc, piece.replace(/^\$+|\$+$/g, ''), span);
      out.push(span);
    } else {
      plain(doc, piece, out);
    }
  });
}

const dress = (plain: Plain): Plain => (doc, text, out) => {
  dollared(struck(text)).split(BOLD).forEach((piece, i) => {
    if (i % 2 === 1) {
      const bold = doc.createElement('b');
      const inner: Node[] = [];
      withMath(doc, piece.slice(2, -2), plain, inner);
      bold.append(...inner);
      out.push(bold);
    } else {
      withMath(doc, piece, plain, out);
    }
  });
};
const dressed = dress(asIs);

/** split keeps the captured group; odd pieces are inline code. */
function inlineParts(doc: Document, text: string, plain: Plain, out: Node[]): void {
  text.split(INLINE_CODE).forEach((piece, i) => {
    if (i % 2 === 1) {
      const code = doc.createElement('code');
      code.appendChild(doc.createTextNode(piece));
      out.push(code);
    } else {
      plain(doc, piece, out);
    }
  });
}

/**
 * Course names, goals, key points: text that sits on one line inside a `p`, `span` or `button`. The output is all
 * inline elements; fenced code written here shows its fences as they are.
 */
export function createLine(doc: Document, text: string): DocumentFragment {
  const span = doc.createElement('span');
  span.className = 'dt2-rich-text';
  const out: Node[] = [];
  inlineParts(doc, normalizeModelText(text), dressed, out);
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
