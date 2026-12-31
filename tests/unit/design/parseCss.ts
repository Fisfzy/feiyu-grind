/**
 * A tiny CSS reader for the style-sheet tests: enough to walk rules, at-rule blocks and keyframes. It does not
 * validate CSS, it only splits it the way the sheets are written (one declaration per line, block comments).
 */
export interface CssRule {
  /** The at-rules the rule sits in, outermost first, e.g. `@container dt2-home (max-width: 760px)`. */
  readonly context: readonly string[];
  readonly selectors: readonly string[];
  readonly declarations: ReadonlyMap<string, string>;
}

export interface CssSheet {
  readonly rules: readonly CssRule[];
  readonly keyframes: readonly string[];
  readonly containers: readonly string[];
}

function findBlockEnd(css: string, open: number): number {
  let depth = 1;
  let quote = '';
  for (let i = open + 1; i < css.length; i += 1) {
    const c = css[i];
    if (quote) {
      if (c === '\\') i += 1;
      else if (c === quote) quote = '';
      continue;
    }
    if (c === '"' || c === "'") quote = c;
    else if (c === '{') depth += 1;
    else if (c === '}') {
      depth -= 1;
      if (depth === 0) return i;
    }
  }
  throw new Error('unbalanced braces');
}

/** Splits on `sep` outside parentheses, brackets and strings, so `:is(a, b)` stays in one piece. */
export function splitTop(text: string, sep: ',' | ';'): string[] {
  const parts: string[] = [];
  let depth = 0;
  let quote = '';
  let start = 0;
  for (let i = 0; i < text.length; i += 1) {
    const c = text[i];
    if (quote) {
      if (c === '\\') i += 1;
      else if (c === quote) quote = '';
      continue;
    }
    if (c === '"' || c === "'") { quote = c; continue; }
    if (c === '(' || c === '[') depth += 1;
    if (c === ')' || c === ']') depth -= 1;
    if (c === sep && depth === 0) { parts.push(text.slice(start, i)); start = i + 1; }
  }
  parts.push(text.slice(start));
  return parts;
}

const normalize = (s: string): string => s.replace(/\s+/g, ' ').trim();
const selectorsOf = (prelude: string): string[] => splitTop(prelude, ',').map(normalize);

export function parseCss(source: string): CssSheet {
  const css = source.replace(/\/\*[\s\S]*?\*\//g, '');
  const rules: CssRule[] = [];
  const keyframes: string[] = [];
  const containers: string[] = [];

  const walk = (text: string, context: readonly string[], inKeyframes: boolean): void => {
    let i = 0;
    while (i < text.length) {
      const c = text.charAt(i);
      if (/\s/.test(c)) { i += 1; continue; }
      const open = text.indexOf('{', i);
      const semi = text.indexOf(';', i);
      if (open === -1 || (semi !== -1 && semi < open)) {
        // a statement at-rule or stray text: skip to the next semicolon
        i = semi === -1 ? text.length : semi + 1;
        continue;
      }
      const prelude = text.slice(i, open).trim();
      const end = findBlockEnd(text, open);
      const body = text.slice(open + 1, end);
      if (prelude.startsWith('@keyframes')) {
        keyframes.push(prelude.split(/\s+/)[1] ?? '');
        walk(body, [...context, prelude], true);
      } else if (prelude.startsWith('@')) {
        if (prelude.startsWith('@container')) containers.push(prelude.replace(/\s+/g, ' '));
        walk(body, [...context, prelude.replace(/\s+/g, ' ')], inKeyframes);
      } else if (!inKeyframes) {
        const declarations = new Map<string, string>();
        for (const line of splitTop(body, ';')) {
          const colon = line.indexOf(':');
          const property = line.slice(0, colon).trim();
          if (colon === -1 || !property) continue;
          declarations.set(property, line.slice(colon + 1).trim());
        }
        rules.push({ context, selectors: selectorsOf(prelude), declarations });
      }
      i = end + 1;
    }
  };
  walk(css, [], false);
  return { rules, keyframes, containers };
}

/** Top-level rules whose selector list is exactly the given one. */
export function rulesWithSelectors(sheet: CssSheet, selector: string): readonly CssRule[] {
  const wanted = selectorsOf(selector);
  return sheet.rules.filter((rule) => rule.context.length === 0 && rule.selectors.length === wanted.length && rule.selectors.every((s, i) => s === wanted[i]));
}

/** Every rule (at any nesting) one of whose selectors matches the predicate. */
export function rulesMatching(sheet: CssSheet, test: (selector: string) => boolean): readonly CssRule[] {
  return sheet.rules.filter((rule) => rule.selectors.some(test));
}

/** All rules at any nesting whose selector list is exactly the given one, later rules last. */
export function allRulesWithSelectors(sheet: CssSheet, selector: string): readonly CssRule[] {
  const wanted = selectorsOf(selector);
  return sheet.rules.filter((rule) => rule.selectors.length === wanted.length && rule.selectors.every((s, i) => s === wanted[i]));
}
