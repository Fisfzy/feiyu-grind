import { describe, expect, it } from 'vitest'

import { healed } from '@/core/model/lecture/heal'
import { dollared } from '@/core/model/lecture/loose'
import { createLine } from '@/views/design/words'

function visible(line: DocumentFragment): string {
  line.querySelectorAll('annotation').forEach((element) => element.remove())
  return line.textContent ?? ''
}

describe('公式写坏了也不露代码', () => {
  it.each([
    ['少了开头的 $', String.raw`动能 \frac{1}{2}mv^2$ 是标量`], ['少了结尾的 $', String.raw`动能 $\frac{1}{2}mv^2 是标量`],
    ['$ 里面有空格', String.raw`动能 $ \frac{1}{2}mv^2 $ 是标量`], ['话里夹着 $$', String.raw`动能 $$\frac{1}{2}mv^2$$ 是标量`],
    ['包在反引号里', '动能 `\\frac{1}{2}mv^2` 是标量'], ['反引号里还有 $', '动能 `$\\frac{1}{2}mv^2$` 是标量'], ['代码块', '动能\n```latex\n\\frac{1}{2}mv^2\n```'],
    ['反斜杠写了两遍', String.raw`面积 $a \\times \\frac{b}{2}$`], ['反斜杠被吃掉', '面积 $a \times \frac{b}{2}$，角 $\beta$'], ['反斜杠全丢了', '面积 $a times frac{b}{2}$'],
    ['少一个 }', String.raw`一半 $\frac{1}{2$`], ['多一个 }', String.raw`一半 $\frac{1}{2}}$`], ['少一个 {', String.raw`密度 $\rho = \fracm}{V}$`],
    ['少了 \\right', String.raw`$\left( \frac{a}{b} )^2$`], ['少了 \\end', String.raw`$\begin{pmatrix} 1 & 0 \\ 0 & 1$`], ['换不了的环境', String.raw`\begin{align*} a &= b \\ c &= d \end{align*}`],
    ['命令打错', String.raw`面积 $a \tims b$`], ['没有的命令', String.raw`面积 $\foobarbaz{a} + b$`], ['多打的转义', String.raw`$v\_0 \* t$`], ['两个上标', '$a^2^3$'],
    ['中文括号', String.raw`$f（x）＝\frac{1}{2}$`], ['公式里换了行', '面积 $\\frac{a}{2}\n+ b$ 就是'], ['化学式', String.raw`$\ce{2H2 + O2 -> 2H2O}$`],
  ])('%s', (_, text) => {
    const line = createLine(document, text)
    expect(line.querySelector('.dt2-math math')).not.toBeNull()
    expect(line.querySelector('.katex-error')).toBeNull()
    expect(visible(line)).not.toMatch(/\\|\$|[\t\f\b]|frac|sqrt|times|begin/)
  })

  it('补的是写法，意思不变', () => {
    expect(healed(String.raw`\frac{1}{2`)).toBe(String.raw`\frac{1}{2}`)
    expect(healed('a \times b')).toBe(String.raw`a \times b`)
    expect(healed(String.raw`\left( a )`)).toBe('( a )')
    // `%` 是注释，不补的话后面的 `+1` 会悄悄没掉
    expect(healed('50%+1')).toBe(String.raw`50\%+1`)
    expect(visible(createLine(document, '$50%+1$'))).toContain('+1')
  })
  it.each([
    String.raw`\frac{1}{2}mv^2`, String.raw`\begin{pmatrix} 1 & 0 \\ 0 & 1 \end{pmatrix}`, String.raw`\begin{cases} x & x > 0 \\[2pt] -x & x \le 0 \end{cases}`, String.raw`\left\{ x \mid x > 0 \right\}`,
    String.raw`v_{max} = 5\ \text{m/s}`, String.raw`50\%`, String.raw`\text{a in b, times}`, String.raw`\hat{y} = \operatorname{sign}(x)`, 'x_1, x_2', String.raw`\|v\| = \sqrt{v \cdot v}`,
  ])('写对了的一个字不动：%s', (right) => { expect(healed(right)).toBe(right) })

  it.each(['苹果 $5，梨 $10', '从 $5 涨到 $10', '营收 $20B，利润 $5B', '每月 $5-$10', '$x = 5; $y = $x + 1;', "awk '{print $1, $2}'", '正则 ^a$ 匹配一个 a', '变量 `x_train` 和 `a[0]`', '用 `$HOME` 找到家目录', '换行用 `\\n`', 'LaTeX 里写 `\\frac{1}{2}`'])('钱、代码、在讲 LaTeX 的，不动：%s', (text) => { expect(dollared(text)).toBe(text); expect(createLine(document, text).querySelector('.dt2-math')).toBeNull() })
  it('修复失败时仍保留下标、上标和正文', () => {
    const line = createLine(document, '$V_{CC}+e^{xy}\\over\\over$')
    expect(line.querySelector('.dt2-math-plain sub')?.textContent).toBe('CC')
    expect(line.querySelector('.dt2-math-plain sup')?.textContent).toBe('xy')
    expect(visible(line)).not.toMatch(/[\\{}^_$]/)
  })
})
