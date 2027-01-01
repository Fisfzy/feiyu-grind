import { describe, expect, it } from 'vitest';

import { createLine, termPattern } from '@/views/design/words';

const render = (text: string): HTMLElement => {
  const host = document.createElement('p');
  const fragment = createLine(document, text);
  expect(fragment).toBeInstanceOf(DocumentFragment);
  host.appendChild(fragment);
  return host;
};
const tags = (text: string): string[] => [...render(text).querySelectorAll('*')].map((el) => `${el.parentElement?.tagName}>${el.tagName}`);
const text = (text: string): string => render(text).textContent ?? '';

describe('createLine', () => {
  it('wraps one line of text in the rich-text span', () => {
    const host = render('今天学导数');
    const span = host.firstElementChild;
    expect(host.childElementCount).toBe(1);
    expect([span?.tagName, span?.className]).toEqual(['SPAN', 'dt2-rich-text']);
    expect(span?.textContent).toBe('今天学导数');
    expect(span?.childElementCount).toBe(0);
    expect(text('')).toBe('');
  });

  it('renders inline code as a code element, never as markup', () => {
    expect(tags('用 `x_1` 表示')).toEqual(['P>SPAN', 'SPAN>CODE']);
    expect(render('用 `x_1` 表示').querySelector('code')?.textContent).toBe('x_1');
    expect(render('``a`` 和 ```b```').querySelector('code')).toBeNull();
    const twice = render('`a` 和 `b`').querySelectorAll('code');
    expect([...twice].map((c) => c.textContent)).toEqual(['a', 'b']);
  });

  it('bolds **key points** but leaves code-like asterisks alone', () => {
    expect(render('这是**重点**内容').querySelector('b')?.textContent).toBe('重点');
    const codeLike = ['2**3**2 和 **kwargs', '** 两边不贴空格 **', 'a**b**c'].map((piece) => render(piece).querySelector('b'));
    expect(codeLike).toEqual([null, null, null]);
    // like the original, the markers of a bold run do not reach across an inline code span
    expect(render('**重点**和 `代码`').querySelector('b')?.textContent).toBe('重点');
    expect(render('**重点**和 `代码`').querySelector('code')?.textContent).toBe('代码');
    expect(render('**加粗里的 `代码`**').querySelector('b')).toBeNull();
    expect(render('**加粗里的 `代码`**').querySelector('code')?.textContent).toBe('代码');
  });

  it('sets formulas apart and knows money when it sees it', () => {
    const math = render('面积是 $x^2$ 平方米').querySelector('span.dt2-math');
    expect(math).not.toBeNull();
    expect(math?.textContent).not.toContain('$');
    expect(render('$$a^2 + b^2 = c^2$$').querySelectorAll('.dt2-math')).toHaveLength(1);
    expect(text('花了 $5 和 $10')).toBe('花了 $5 和 $10');
    expect(text('$ x $ 中间有空格')).toBe('$ x $ 中间有空格');
    expect(render('**$a$ 和 $b$ 都对**').querySelectorAll('b .dt2-math')).toHaveLength(2);
  });

  it('finds formulas the tutor forgot to mark', () => {
    expect(render('动能是 \\frac{1}{2}mv^2').querySelectorAll('.dt2-math')).toHaveLength(1);
    expect(render('电压为 R_tail = 10').querySelectorAll('.dt2-math')).toHaveLength(1);
    // `snake_case`, `a_b.py` and `f_x(1)` are code and stay as they are
    expect(render('变量 snake_case 和 a_b.py 以及 f_x(1)').querySelector('.dt2-math')).toBeNull();
  });

  it('keeps punctuation with short formulas without duplicating marks between them', () => {
    const line = render('看「$x$」，（$y$）。');
    line.querySelectorAll('annotation').forEach((el) => el.remove());
    expect([...line.querySelectorAll('.dt2-held')].map((el) => el.textContent)).toEqual(['「x」，', '（y）。']);
    expect(line.textContent).toBe('看「x」，（y）。');
    expect(render('（$a+b+c+d+e+f+g+h+i+j+k+l+m$）。').querySelector('.dt2-held')).toBeNull();
  });

  it('uses full-size fractions for roomy exercises and keeps simple expressions inline', () => {
    const line = createLine(document, '**$\\frac{1}{2}$** 和 $x$', true);
    expect([...line.querySelectorAll('annotation')].map((el) => el.textContent)).toEqual(['\\displaystyle \\frac{1}{2}', 'x']);
  });

  it('falls back to plain text for incomplete input without exposing TeX commands', () => {
    const host = render('$\\frac{$');
    expect(host.querySelector('.dt2-math-plain')).not.toBeNull();
    expect(host.textContent).not.toMatch(/frac|[{}$]/);
    expect(host.querySelector('.katex-error')).toBeNull();
    expect(host.querySelector('script, [onclick]')).toBeNull();
  });

  it('repairs escaped newlines that arrived in one piece', () => {
    expect(text('第一行\\n第二行 ```')).toBe('第一行\n第二行 ```');
  });

  it('never turns text into elements: markup, script and event handlers stay plain text', () => {
    // the bold and code markers are the sheet's own markup and are consumed; everything else stays as written
    const attacks: readonly [input: string, shown: string][] = [
      ['<img src=x onerror=alert(1)>', '<img src=x onerror=alert(1)>'],
      ['<script>alert(1)</script>', '<script>alert(1)</script>'],
      ['<svg onload=alert(1)>', '<svg onload=alert(1)>'],
      ['"><iframe src="javascript:alert(1)">', '"><iframe src="javascript:alert(1)">'],
      ['<a href="javascript:alert(1)">点我</a>', '<a href="javascript:alert(1)">点我</a>'],
      ['**<b onclick="alert(1)">x</b>**', '<b onclick="alert(1)">x</b>'],
      ['`<img src=x onerror=alert(1)>`', '<img src=x onerror=alert(1)>'],
    ];
    const allowed = new Set(['P', 'SPAN', 'B', 'CODE']);
    const results = attacks.map(([input]) => {
      const host = render(input);
      return {
        tags: [...host.querySelectorAll('*')].every((element) => allowed.has(element.tagName)),
        attributes: host.querySelector('[onclick], [onerror], [onload], [href], [src]') === null,
        text: host.textContent,
      };
    });
    expect(results.map((result) => result.tags)).toEqual(attacks.map(() => true));
    expect(results.map((result) => result.attributes)).toEqual(attacks.map(() => true));
    expect(results.map((result) => result.text)).toEqual(attacks.map(([, shown]) => shown));
  });

  it('refuses to trust formulas: links and HTML inside KaTeX stay inert', () => {
    const host = render('$\\href{javascript:alert(1)}{x}$ 和 $\\htmlClass{foo}{y}$ 和 $\\includegraphics{evil}$');
    expect(host.querySelector('a, img')).toBeNull();
    expect(host.querySelector('[href], [src]')).toBeNull();
    expect(host.querySelector('[class*="foo"]')).toBeNull();
  });

  it('normalizes a split "not equal" sign', () => {
    expect(text('a ≠ b')).toBe('a ≠ b');
  });
});

describe('termPattern', () => {
  it('matches a whole English word but only the characters of a Chinese one', () => {
    const pattern = termPattern(['derivative', '导数']);
    expect(pattern).not.toBeNull();
    expect(['the derivative is', 'derivatives', '导数', '高阶导数', '别的'].map((piece) => pattern?.test(piece))).toEqual([true, false, true, true, false]);
    expect(pattern?.flags).toContain('i');
  });

  it('finds the longer one first and ignores single characters and blanks', () => {
    expect(termPattern(['a', ' ', '组', '线性组合', '组合'])?.source.startsWith('(线性组合|组合)')).toBe(true);
    expect([termPattern(['x']), termPattern([]), termPattern(['', '  '])]).toEqual([null, null, null]);
  });

  it('escapes regular-expression characters in a term', () => {
    const pattern = termPattern(['c++', 'a.b']);
    expect(['写 c++ 和 aXb', 'cXX', 'aXb'].map((piece) => pattern?.test(piece))).toEqual([true, false, false]);
    expect(() => new RegExp(pattern?.source ?? '')).not.toThrow();
  });
});

describe('programs and typed equations', () => {
  it('shows code in math delimiters literally and keeps assembly registers intact', () => {
    expect(render('先写 $MOV R_1, \\#2$').querySelector('code.dt2-math-code')?.textContent).toBe('MOV R1, #2');
    const loop = render('$for (int i = 0; i < n; i++) {$');
    expect(loop.querySelector('code')?.textContent).toBe('for (int i = 0; i < n; i++) {');
    expect(render('$int x dx$').querySelector('code')).toBeNull();
  });

  it('typesets Greek indices and the quantities from the same sentence', () => {
    const host = render('取距导线 r 处宽 dr 的窄条，用 B=μ0I/(2πr) 写 dΦ 再积分');
    expect(host.querySelectorAll('.dt2-math')).toHaveLength(4);
    expect(host.querySelector('msub')?.textContent).toBe('μ0');
  });
});
