import type {Example} from './cases.js'
export const examples:Record<string,Example>={
  huffman:{lecture:[
    ['16 个符号，本来每个 2 位，一共 32 位。先合并最少的 C 和 D，各 2 次，合起来是 4。','16 symbols at 2 bits each take 32 bits. Merge the two smallest counts. C and D have 2 each, totaling 4.','join0','raw'],
    ['把 B 的 4 次和这 4 次合并。每往上合并一次，下面的每个符号都要多写 1 位。','Merge B’s 4 with that 4. Each merge adds one bit to every occurrence below it.','join1','entropy'],
    ['最后合成 16。从根往下读，A 用 0，B 用 10。正文长度是 4 加 8 加 16，合计 28 位。','Merge to 16. From the root, A uses 0 and B uses 10. The payload is 4 plus 8 plus 16, or 28 bits.','end','payload'],
    ['这里另算了 16 位开销，合起来就变成 44 位。如果两边事先约好了码表，免掉这 16 位，才省 4 位。','The chosen 16 bits of overhead make 44 in all. Share the codebook in advance and save those 16 bits. Only then do we save 4 bits overall.','end','bits',{header:0}],
  ]},
  bestreply:{lecture:[
    ['双方都选背离，各得 1 分。固定乙的选择，甲单独改为合作，只得到 0 分。','Both defect and get 1 each. Keep the column fixed. If the row player cooperates alone, the payoff falls to 0.','row','row'],
    ['乙单独换也一样。这是纳什均衡，可两个人的总分只有 2。','The other player faces the same loss. This Nash equilibrium gives only 2 points in total.','end','total'],
    ['两人一起改为合作，总分升到 6。现在任何一人都能单独换招，把自己的 3 分变成 5 分。','Switch together to cooperation for 6 in total. Now either player could go from 3 to 5 by switching alone.','end','gain',{row:1,col:1}],
    ['换成猜硬币。两人各用一半概率选正面，谁单独改也不能多得。拖一边的概率试试。','Switch to matching pennies. At half heads each, neither side can gain alone. Drag one probability.','end','eq',{match:1,row:.5,col:.5}],
  ]},
  pidcontrol:{lecture:[
    ['1 kg 小车在 0 处静止。目标 1 m，第一下推 4 N，保持 0.1 秒，走了 0.02 m。','A 1 kg cart starts at rest at zero. Target 1 m. The first 4 N held for 0.1 s moves it 0.02 m.','one','x'],
    ['约 1.066 秒到达 1 m。这时位置误差为 0，车速还有约 0.828 m/s。','At about 1.066 s the cart reaches 1 m. The position error vanishes but speed is about 0.828 m/s.','first','v'],
    ['车继续往前，到约 1.254 m 才掉头。比例增益是 4，微分项按速度帮它刹车。','It continues to about 1.254 m before reversing. The proportional gain is 4 and the derivative term brakes according to velocity.','peak','x'],
    ['只把比例增益加到 64。推力每 0.1 秒才改一次，6 秒内最远冲到约 30.04 m。','Raise only the proportional gain to 64. With force held for each 0.1 s, it reaches about 30.04 m at its highest point in 6 s.','end','peak',{kp:64}],
  ]},
  groupmeans:{lecture:[
    ['3 组各 3 个值，组内标准差都为 1。甲乙丙的均值分别是 −1.1、0、1.1。','Three groups have 3 observations each and a common sample deviation of 1. Their means are −1.1, 0 and 1.1.','means','within'],
    ['三组一起算，组间平方和 7.26 除以 2，再除以组内均方 1。F 等于 3.63，整体 p 约 0.0926。','Divide between-group sum of squares 7.26 by 2 and then by within mean square 1. F is 3.63, giving global p about 0.0926.','global','test'],
    ['只看 A 和 C，双侧 p 约 0.0358。整体检验和挑出的一对问的事情不同。','For A versus C alone the two-sided p is about 0.0358. That comparison and the overall test ask different questions.','end','count'],
    ['若要同时比 3 对，用 Bonferroni 把 0.05 分给 3 对。每对阈值约 0.0167，这次没有一对低于它。','Bonferroni splits 0.05 among 3 pairs. No pair is below the resulting cutoff of about 0.0167.','end','cut',{correct:1}],
    ['换成成功次数，每组做 20 次，成功 3、10、17 次。二项模型比较共用的一半和各组的比例。','Now use counts. Out of 20 trials each, successes are 3, 10 and 17. A binomial model compares a common one half with group proportions.','end','test',{binary:1}],
  ]},
  priorupdate:{setup:['按独立、同一成功率来算。先验是 Beta(8, 2)，先看 10 次失败后接着 10 次成功的情形。','Assume independent trials with a common success rate. Use a Beta(8, 2) prior. Start with 10 failures followed by 10 successes.'],
    ask:['原先估 0.8，样本里一半成功。最后的后验均值是多少？','Prior mean 0.8, half succeed. Where will the posterior mean finish?'],lecture:[
      ['10 次成功加到 8，10 次失败加到 2。更新成 Beta(18, 12)，均值是 18 除以 30，也就是 0.6。','Add 10 successes to 8 and 10 failures to 2. Beta(18, 12) has mean 18 over 30, or 0.6.','end','mean'],
      ['前 10 次都分给 A，后 10 次给 B。只看两组成功率会差 1，顺序本身就能造成这个差。','Give the early 10 to A and the late 10 to B. Their success rates differ by 1 from timing alone.','end','diff'],
      ['每相邻 2 次随机分给 A、B 各 1 次。两组都成功一半。顺序和合计没动，一阶自相关仍为 0.85。','Randomly split each neighboring pair between A and B. Both now succeed half the time. Lag-one autocorrelation is still 0.85.','end','lag',{block:1}],
      ['仍用这个先验，把失败、成功各增到 100 次。独立假设下的均值约 0.514，先验只占约 4.76%。','Keep the prior and use 100 of each outcome. Under independence the mean is about 0.514. The prior weight falls to about 4.76%.','end','weight',{hits:100,misses:100}],
    ]},
}
