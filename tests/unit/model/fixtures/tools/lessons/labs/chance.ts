import type {Example} from './cases.js'
export const examples:Record<string,Example>={
  causal:{lecture:[
    ['Z 同时影响两个开关。看全部，A 开时 B 有 68% 的机会开，A 关时只有 32%。','Z influences both switches. In the full population B is on 68% of the time when A is on, but only 32% when A is off.','all','difference'],
    ['只看 Z＝1。每一行里，B 开的比例都是 80%。固定共同原因，刚才的差消失了。','Select Z = 1. In each row B is on 80% of the time. Conditioning on the common cause removes the difference.','end','difference'],
    ['换一套接线。A、B 各自独立，以 0.8 的概率开，任一个开都会亮灯 Z。先看全部，两行都是 80%。','Rewire. Independent switches each have probability 0.8 of being on. Either turns on lamp Z. With everyone included both rows read 80%.','all','difference',{collider:1}],
    ['只看灯亮。A 关着，B 必然开，比例 100%。A 开着，B 仍是 80%。固定共同结果反而造成了差异。','Select a lit lamp. When A is off, B must be on, so its rate is 100%. When A is on, B still has rate 80%. Conditioning on the effect introduced an association.','end','difference'],
  ]},
  expectation:{setup:['先从 1 到 6 等概率抽取，每次独立抽 1 个整数。','Start with independent, uniform draws from 1 through 6.'],
    ask:['长期平均会靠近哪儿？在横轴上标出你的预测。','Mark the point the long-run average should approach.'],
    lecture:[
      ['1 和 6，2 和 5，3 和 4，每一对都加到 7。总和 21 除以 6，期望（expected value）是 3.5，单次根本抽不到。','Each opposite pair sums to seven. The total 21 divided by six gives expected value 3.5, impossible on a single draw.',undefined,'mean'],
      ['这次抽 100 次，实际平均是 3.25。有限样本会波动。','These 100 draws average 3.25. A finite sample fluctuates.','end','avg'],
      ['改成数 6 次里成功几次，每次成功概率 1/4。期望是 1.5，这次最可能的整数是 1。','Now count successes in six trials at a rate of 1/4. The expected count is 1.5 while the most likely integer is one.','end','mean',{kind:2}],
    ]},
  steady:{lecture:[
    ['开始全在 A。每步 A 有 30% 去 B，B 有 20% 回来。先看总体的蓝线。','Start everyone in A. At each step 30% of A goes to B, and 20% of B returns. Watch the blue distribution.','start','prob'],
    ['到第 20 步，在 A 的概率已接近 0.4。','At step 20 the probability of A is already close to 0.4.','end','prob'],
    ['把起点直接放在 0.4。下一步出去 0.4×0.3＝0.12，回来 0.6×0.2＝0.12。','Start at 0.4. The outgoing flow is 0.4 × 0.3 = 0.12 and the incoming flow is 0.6 × 0.2 = 0.12.','start','out',{initial:.4}],
    ['这叫平稳分布（stationary distribution）。蓝线没变，下面这条样本路径却换了 6 次边。','This is a stationary distribution. The blue line stays level, yet this one path switches six times.','end','changes'],
  ]},
  mapping:{lecture:[
    ['左边 A、B、C 都有线。看 B，它同时指向 2 和 3，一个输入有两个输出，所以这还不是函数。','A, B and C all have links. B points to both 2 and 3. That input has two outputs, so this relation is not a function.','end','class'],
    ['撤掉 B 到 3。现在每个输入都有唯一输出，右边也各收到 1 条。这是双射（bijection）。','Remove B to 3. Every input has a unique output, and every output receives one incoming arrow. This is a bijection.','end','onto',{r1:2}],
    ['把 C 也连到 2，撤掉它去 3 的线。输入仍各有一个去处，但 2 收了两条，3 没人去。单射和满射都不满足。','Redirect C to 2. Every input still has one output. Now 2 has two incoming links and 3 has none. The function is neither injective nor onto.','end','one',{r2:2}],
  ]},
  domino:{lecture:[
    ['上排逐项验算前 n 个奇数的和。下排只看这条证明能走到哪儿。从 1 开始每次加 2，漏掉了所有偶数。','The top row checks the sum of the first n odd numbers. The bottom traces the proof. Starting at 1 and stepping by 2 misses every even index.','end','all'],
    ['改成加 1。只要前 n 个的和是 n²，再加 2n＋1 就是 (n＋1)²。这一步对每个正整数都成立。','Advance by 1. If the sum is n², adding 2n+1 gives (n+1)². This step works for any positive integer.','end','all',{stride:0}],
    ['把右边多写 1，递推仍接得上，但第 1 项是 1，并不等于 2。起点坏了。','Add an extra one to the proposed formula. The step still works but the first sum is 1, not 2. The base case fails.','end','all',{claim:1}],
    ['再试一条，和总不超过 25。前 5 项都对，到第 6 项，25 再加 11 得到 36。这一步就是反例。','Try claiming the sum never exceeds 25. The first five cases pass. Adding 11 to 25 gives 36 at case six. There is the counterexample.','failure','true',{claim:2}],
  ]},
}
