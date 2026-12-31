import type {Example} from './cases.js'
export const examples:Record<string,Example>={
  kvreuse:{lecture:[
    ['依次送入 4 个 token。前缀的 K、V 可以复用，每次只算新位置，累计算 4 个位置。','Feed four tokens one at a time. Reuse the prefix K and V. Four positions in total need fresh projections.','prefix','work'],
    ['给定候选概率 40%、30%、20%、10%。先留前 3 个，再截到累计达到 0.7，剩 A 和 B。0.62 落在 B 的区间。','From weights four, three, two, one, keep the top three. Top-p at 0.7 then retains A and B. The draw at 0.62 falls in B.','draw','sample'],
    ['关掉复用，1 加 2 加 3 加 4，共算 10 个位置。这份固定抽样表没有变。','Without reuse, one plus two plus three plus four gives ten computed positions. The fixed sampling table is unchanged.','prefix','work',{cache:0}],
    ['开回复用，另起一次独立会话，只送进 X。现在能复用上一场的有 0 格。','Enable caching. Start an independent session and send only X. Zero slots carry over.','end','reused',{cache:1,separate:1}],
    ['回看最初的前缀，比较复用开和关。输入第 4 个 token 时能复用前面的 3 个位置。','Return to the original prefix and compare cache on and off. The fourth input reuses three preceding positions.','prefix','reused',{separate:0}],
  ]},
  qgrid:{lecture:[
    ['S 向右马上得 2 分并结束，向下先得 0 分。这是第 1 轮，更新向下那一步时，下一格还没见过 5 分。','Right pays two immediately and ends. Down pays zero. On the first update of down, the next cell has yet to see its reward of five.','second','down'],
    ['走完远路，D 这里已经记住 5，起点的向下仍是 0。','At the end of this pass D has value five but the estimate for down at S remains zero.','once','future'],
    ['再回放一轮，0 加上 0.8 乘 5 等于 4，起点向下超过向右的 2。','Replay once more. Zero plus 0.8 times five is four, above two for right.','end','down'],
    ['改为先更新 D，再更新朝 D 走的那一步。第 1 轮就能算到 4。','Replay D before the step into D. The estimate reaches four on the first pass.','once','down',{backward:1}],
  ]},
  bandit:{lecture:[
    ['这次 A 先中 1 次，B 没中。只按已有均值选，B 的下一次机会降成 0。','A succeeds on its first try and B misses. The greedy probability of choosing B next is zero.','initial','next'],
    ['做满 20 次，B 仍只试过 1 次，合计 7 分。看竖线，设定的 B 成功率其实是 80%。','After twenty pulls B still has one attempt. Total reward is seven. The vertical mark for B shows an underlying rate of eighty percent.','end','total'],
    ['改成有 30% 的机会在两边等可能地试，B 被试了 14 次，这回累计 13 分。换种子不保证还多 6 分。','Explore uniformly thirty percent of the time. This run tries B fourteen times and scores thirteen. A different seed need not gain six.','end','used',{mode:1}],
    ['策略梯度看奖励比此前均值高多少，直接改选 B 的概率。这次结束时，下次选 B 的概率约为 87.7%。','A policy gradient uses the reward relative to the previous mean to adjust the probability of B. The final next-choice probability here is about 87.7 percent.','end','next',{mode:2}],
  ]},
  perspective:{lecture:[
    ['尖端原来在 (1,0,4) m。绕原点逆时针转 90°，前两个坐标变成 (0,1)。成像面距离是深度的一半，投影在 (0,0.5) m。','The tip starts at (1,0,4) m. A quarter turn gives (0,1) in the first two coordinates. The image scale is one half, so the tip projects to (0,0.5) m.','first','y'],
    ['向右移 2 m 后，尖端在 (2,1,4)，投影到 (1,0.5) m。','Shift right two meters. The tip reaches (2,1,4) and projects to (1,0.5) m.','end','x'],
    ['把顺序互换。先右移到 (3,0,4)，再转到 (0,3,4)，投影落在 (0,1.5) m。','Reverse the order. Shift to (3,0,4), rotate to (0,3,4), and project to (0,1.5) m.','end','y',{movefirst:1}],
    ['物体深度改成 8 m。尖端投影到 (0,0.75) m，离中心的距离减半。','At a depth of eight meters the projected tip is (0,0.75) m, half as far from the center.','end','scale',{depth:8}],
  ]},
}
