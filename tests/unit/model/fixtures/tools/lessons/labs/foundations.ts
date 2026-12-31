import type {Example} from './cases.js'
export const examples:Record<string,Example>={
  quantifiers:{lecture:[
    ['A 周一、周二有空。B 周二、周三有空。看两人重合的那一列，暂时可以约周二。','A is free Monday and Tuesday. B is free Tuesday and Wednesday. Their columns overlap on Tuesday.','two','together'],
    ['C 周一、周三有空。现在每人都能挑一天，但找不到全员有空的一天。','C is free Monday and Wednesday. Everyone can pick a day, but no single day fits all.','end','one'],
    ['让 C 周二也能来。周二这一列有 3 个勾，两个说法就都成立。','Make Tuesday available for C too. The full Tuesday column witnesses both statements.','end','together',{c:7}],
  ]},
  godel:{lecture:[
    ['设 T 是能处理这段算术的形式系统。用 11 表示否定，12 表示在 T 中可证，13 表示代入后编号，14 表示变量。','Let T handle the arithmetic. Use 11 for negation, 12 for T-provability, 13 for diagonal substitution and 14 for the variable.','start','input'],
    ['原条件 φ 说“这个编号的句子不可证”。多加一步 d，得到模板 β，编号是 11 12 13 14。','The property says the numbered sentence lacks a proof. Insert d to get template β, with code 11 12 13 14.','template','input'],
    ['先填原条件的编号 111214。上面填的是 β，下面按 111214 找到的却是 φ。两串不相同。','Try the property code 111214. Above we fill β, but 111214 below identifies φ. The codes differ.','end','same'],
    ['填 β 自己的编号 11121314。两边都把同一个数填进 β，这句话谈的正是自己的编号。','Insert the template code 11121314. Both calculations substitute that number in β. The sentence refers to its own code.','end','same',{fill:0}],
    ['设 T 一致、公理能有效列出，且能核对证明。若 T 能证这句，核对那份证明又能证它可证。和这句说的正相反。','Assume T is consistent, effectively axiomatized and arithmetically strong enough. A proof in T would let T verify that proof and assert provability, contradicting this sentence.','end','claim'],
    ['把不可证换成可证。编号仍然对上。这说明光有自指还推不出不完备。','Change the property to provability. The codes still match. Self-reference alone does not establish incompleteness.','end','same',{neg:0}],
  ]},
  cantor:{lecture:[
    ['第 1 行第 1 位是 1。新串开头写 0，就排除了第 1 行。','The first row begins with 1. Write 0 at the start to rule that row out.','one','word'],
    ['前 5 个对角位是 10100。逐个翻过来得到 01011，和每行都有一处不同。','The diagonal begins 10100. Flip it to get 01011. Each displayed row disagrees somewhere.','end','diff'],
    ['把第 3 行第 3 位改成 0，新串第 3 位就变成 1。任你改哪一行 n，第 n 位都保证不同。这条规则能排除整张无限列表。','Change bit 3 of row 3 to 0. The new sequence gets a 1 there. Whatever row n you change, bit n still differs. This rule excludes every row of the infinite list.','end','word',{r2:17}],
    ['换成只抄对角位。现在少了能保证不同的那一位，不能断言新串一定在表外。','Copy the diagonal instead. Without a guaranteed difference, this argument no longer rules out the list.','end','diff',{copy:1}],
  ]},
  ordinal:{lecture:[
    ['在自然数列末尾添 1 项。用 0 配星号，1 配原来的 0，2 配原来的 1，一一配得上。','Append a star to the naturals. Pair 0 to the star, 1 to the original 0, and 2 to the original 1. This gives a bijection.','end','keep'],
    ['可下面多了最后一项，顺序型变成 ω + 1。把星号移到开头，又能从左到右数完每个有限位置，1 + ω 还是 ω。','The last point changes the order type to ω + 1. Move the star to the front. Every position is finite again and 1 + ω is ω.','end','max',{mode:0}],
    ['另看选择。3 组各有 2 项，每组挑 1 个，共 8 种选择函数。有限次挑选不用额外公理。','For choices, take one item from each of three pairs. There are eight choice functions. This finite case needs no extra axiom.','end','functions',{mode:2}],
    ['把最后一组换空，就连 1 种也没有。选择公理谈任意一族非空集合，不能删掉非空这个前提。','An empty last set leaves zero choices. The axiom of choice applies to arbitrary families of nonempty sets.','end','functions',{set:1}],
  ]},
  naturality:{lecture:[
    ['取 0、1 两个元素，f 交换它们。从数对 01 出发，先换成 10，再查上面的 η 表，得到 0。','The arrow f swaps 0 and 1. Map 01 to 10, then look up η above. The result is 0.','right','first'],
    ['换条路。先把 01 送到 0，再对调得到 1。方框没有交换。','Instead send 01 to 0 first, then flip to get 1. The square does not commute.','down','second'],
    ['把 10 的输出补成 1，η 就是取第一项。对全部 4 条箭头和 4 种输入，两条路都得到同一个值。','Set the output for 10 to 1. Now η takes the first component. All four arrows and four pairs agree.','end','count',{v2:1}],
    ['再试给 F 加一次交换。连恒等箭头都把 01 变成 10，函子的条件先坏了。','Make F swap the mapped pair. Even the identity now sends 01 to 10. The functor law fails.','end','id',{swap:1,map:1}],
  ]},
}
