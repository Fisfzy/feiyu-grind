import katex from 'katex'
import { describe, expect, it } from 'vitest'

import { findSnippet, parseInk, unitsOf } from '@/core/model/lecture/ink'
import { dollared } from '@/core/model/lecture/loose'
import { linesOf } from '@/core/model/lecture/said'

const failed = (text: string): string[] => [...text.matchAll(/\$([^$]+)\$/g)].map(([, tex]) => tex!).filter((tex) => katex.renderToString(tex, { throwOnError: false, strict: 'ignore' }).includes('katex-error'))
const outside = (text: string): string => text.replace(/\$[^$]*\$/g, '')

// 大半是从真课里找出来的
describe('没写 $ 的一整条式子', () => {
  it.each([
    ['(1+1/x)^x 在 x 趋近无穷大时', '$(1+1/x)^{x}$ 在 x 趋近无穷大时'], ['导数是 nx^(n−1)', '导数是 $nx^{n-1}$'], ['把 y=e^(rx) 代入', '把 $y=e^{rx}$ 代入'],
    ['套公式后，[uv]_a^b 要代入', '套公式后，$[uv]_{a}^{b}$ 要代入'], ['x_{k+1} = Ax_k 趋向哪里', '$x_{k+1} = Ax_{k}$ 趋向哪里'], ['第 i 个样本 x^(i)', '第 i 个样本 $x^{(i)}$'],
    ['The limit of (1+1/x)^x is e.', 'The limit of $(1+1/x)^{x}$ is e.'], ['a_1x_1+a_2x_2=b', '$a_{1}x_{1}+a_{2}x_{2}=b$'], ['选 (n−1)x^n', '选 $(n-1)x^{n}$'],
  ])('%s', (written, shown) => { expect(dollared(written)).toBe(shown); expect(dollared(shown)).toBe(shown) })
  it.each(['F(x)=∫_a^x f(t)dt', 'y=e^(−∫P dx)(∫Q e^(∫P dx) dx+C)', '∑a_n(x−x0)^n', 'R_i ← R_i + kR_j', 'w ← w − η·(1/N)∑∇L_i(w)', 'e^(-5λ) λ^(y1+...+y5) / y!', 'σ^2=E[(X-μ)^2]', 'C_n^k p^k (1-p)^(n-k)', '√(b^2-4ac)', 'log_2(8)=3',
    'sin^2(x)+cos^2(x)=1', 'lim_(x→0) sin(x)/x=1', 'e^(iπ)+1=0', 'n_i^2=N_cN_v e^(-E_g/kT)', "f'(x)=2x^(2-1)", '||x||_2', 'P_(B←C)', 'f_i(e_j)', 'e^(At)=Ve^(Λt)V⁻¹', 'x̄_n'])('%s 排得出来，不露记号', (text) => {
    const out = dollared(`这里 ${text}，再看`)
    expect(failed(out)).toEqual([])
    expect(outside(out)).not.toMatch(/[_^]/)
  })
  it.each([
    ['以 softmax(QK^T/√d_k)V 计算输出', '以 $\\operatorname{softmax}(QK^{T}/\\sqrt{d_{k}})V$ 计算输出'], ['FFN(x)=max(0, xW_1+b_1)W_2+b_2', '$\\operatorname{FFN}(x)=\\max (0, xW_{1}+b_{1})W_{2}+b_{2}$'],
    ['PE(pos,2i)=sin(pos/10000^(2i/d_model))', '$\\operatorname{PE}(\\mathrm{pos},2i)=\\sin (\\mathrm{pos}/10000^{2i/d_{\\mathrm{model}}})$'], ['除以 √d_k 再算', '除以 $\\sqrt{d_{k}}$ 再算'],
    ['head_i=Attention(QW_i^Q, KW_i^K, VW_i^V)', '$\\mathrm{head}_{i}=\\operatorname{Attention}(QW_{i}^{Q}, KW_{i}^{K}, VW_{i}^{V})$'],
  ])('论文里的 %s', (written, shown) => { expect(dollared(written)).toBe(shown); expect(failed(shown)).toEqual([]) })
  it.each(['my_func(QK^T)', 'softmax(scores_list)', 'head_i 是第 i 个头'])('%s 照旧不动', (text) => { expect(dollared(text)).toBe(text) })
  it.each(['a[i]^b[j]', '[^abc]', 'git@x_y.com', 'https://a.com/x_y^2', 'learning_rate_1', 'max_len = 3', 'log_file', '`(a)^x`', 'f_x(1)', 'x_train_set'])('%s 不是式子，不动', (text) => { expect(dollared(text)).toBe(text) })
  it('单位和化学式写成正体', () => {
    expect(['9.8 m/s^2', '5 cm^3', 'H_2O 和 CO_2', 'SO_4^2-', 'Fe^3+ 和 Na^+', 'Ca(OH)_2'].map(dollared)).toEqual(['9.8 m/s²', '5 cm³', 'H₂O 和 CO₂', 'SO₄²⁻', 'Fe³⁺ 和 Na⁺', 'Ca(OH)₂'])
    // 一个字母的是一个量，不是元素
    expect(dollared('原假设 H_0')).toBe('原假设 $H_0$')
  })
  it('字幕里也不从中间拆开', () => {
    expect(linesOf('极限 (1+1/x)^x 等于 e。')[0]!.text).toBe('极限 $(1+1/x)^{x}$ 等于 $e$。')
    expect(linesOf('样本均值 x̄ 靠近 μ。')[0]!.text).toBe('样本均值 $x̄$ 靠近 μ。')
  })
  it('板书里照原话圈得到', () => {
    const units = unitsOf(parseInk('导数是 nx^(n−1)，水是 H_2O，w ← w − η·g_t。'))
    for (const words of ['nx^(n−1)', 'nx^(n-1)', '导数是 nx^(n−1)', 'H_2O', 'w ← w − η·g_t']) expect(findSnippet(units, words), words).not.toBeNull()
  })
})

const OPTION = '取距导线 r 处宽 dr 的窄条，用 B=μ0I/(2πr) 写 dΦ 再积分'

// 大半是从真课里找出来的
describe('没写 $，也没有 _ ^ \\ 的式子', () => {
  it('摸底题的选项：整条按公式排，话里的 r、dr、dΦ 也一样', () => {
    expect(dollared(OPTION)).toBe('取距导线 $r$ 处宽 $dr$ 的窄条，用 $B=μ_{0}I/(2πr)$ 写 $dΦ$ 再积分')
  })
  it.each([
    ['χ²=(n−1)S²/σ0²', '$χ^{2}=(n-1)S^{2}/σ_{0}^{2}$'], ['Y=β0+β1x+ε', '$Y=β_{0}+β_{1}x+ε$'], ['F=S1²/S2²', '$F=S_{1}^{2}/S_{2}^{2}$'], ['n1sinθ1=n2sinθ2', '$n_{1}\\sin θ_{1}=n_{2}\\sin θ_{2}$'],
    ['dB=μ0Idl/(4πr²)', '$dB=μ_{0}Idl/(4πr^{2})$'], ['μ0I/(2πr)', '$μ_{0}I/(2πr)$'], ['$B$=μ0I/(2πr)', '$B=μ_{0}I/(2πr)$'], ['Φ=BScosθ', '$Φ=BS\\,\\cos θ$'],
    ['x=[−b±√(b²−4ac)]/(2a)', '$x=[-b±\\sqrt{b^{2}-4ac}]/(2a)$'], ["ds=√(1+(y')²)dx", "$ds=\\sqrt{1+(y')^{2}}dx$"], ['B=S⁻¹AS', '$B=S^{-1}AS$'], ['F=ma', '$F=ma$'], ['I1+I2=I3', '$I_{1}+I_{2}=I_{3}$'],
  ])('%s', (written, shown) => {
    expect(dollared(`由 ${written}，得`)).toBe(`由 ${shown}，得`)
    expect(dollared(`由 ${shown}，得`)).toBe(`由 ${shown}，得`)
    expect(failed(shown)).toEqual([])
  })
  it('单独提到的 μ0、β1，编号也放低', () => {
    expect(dollared('μ0 是真空磁导率，β1 是斜率')).toBe('$μ_{0}$ 是真空磁导率，$β_{1}$ 是斜率')
  })
  it('RC 电路的截止频率是 R 乘 C，不是集电极电阻', () => {
    expect(dollared('截止频率 f = 1/(2πRC)')).toBe('截止频率 $f = 1/(2πRC)$')
    expect(dollared('输出电阻约等于 RC，接在集电极')).toContain('$R_C$')
  })
  it.each(['先执行 x5 = 10，再看 page=1', 'i=i+1', 'a = b*2', 'x = y == 3', 'url?a=b/c', 'TGF-β1 和 β1,4-糖苷键', '2H₂+O₂=2H₂O', 'C+O2=CO2', 'CaCO₃=CaO+CO₂↑', 'pH=7，Ka=1.75×10⁻⁵', 'g=10 m/s²', 'λ=500 nm', '选 A，不选 B', 'El valor de la x/2=y es'])('%s 不是式子，或者该用正体，不动', (text) => {
    expect(dollared(text)).toBe(text)
  })
  it('字幕不从中间切开，念得完整', () => {
    const [line] = linesOf('检验用 χ²=(n−1)S²/σ0²。')
    expect(line!.text).toBe('检验用 $χ^{2}=(n-1)S^{2}/σ_{0}^{2}$。')
    expect(linesOf('用 B=μ0I/(2πr) 求。')[0]!.aloud).toMatch(/B 等于缪\s?0 I 除以 2 派 r/)
  })
})
