import type {Example} from './cases.js'
export const examples:Record<string,Example>={
  guardcells:{lecture:[
    ['这段数组只有 4 格。第 1 格编号 0，写完下标 3，框内位置刚好用完。','The array has four cells. The first index is zero. Index three fills the last available slot.','last','inside'],
    ['第 5 次写指向下标 4。纸上划到了别处，真实程序未必当场报错。','The fifth write targets index four. On paper it crosses the boundary. Actual behavior need not include an immediate error.','end','cross'],
    ['换成每次写之前先查下标。4 已经等于长度，这一步停下，框外的圆点留下了。','Check the index before each write. Four equals the length, so the write stops and the dot outside stays.','end','blocked',{check:1}],
  ]},
  trustboundary:{lecture:[
    ['这是一个已经登录的账号。假设跨站请求带上了自动附加的登录态，只看这项就会接受偏好更改。','Assume an authenticated cookie accompanies this cross-site request. Checking the cookie alone would allow the change.','end','result'],
    ['改成还要查防伪凭证。这个请求缺了凭证，服务器拒绝更改。这项检查用来防 CSRF。','Also require an anti-CSRF token. It is missing. The server now refuses the change.','end','result',{safe:1}],
    ['切到同源策略（same-origin policy）。只改端口，默认就读不到另一页。限制读取，不能替代刚才的写入检查。','Under the same-origin policy, changing the port blocks this read by default. Read protection cannot replace the previous write check.','end','result',{kind:0}],
    ['防 XSS 的这一步只处理普通正文。留言交给文本节点，原样显示。','For this ordinary HTML body, use a text node. The comment is displayed literally.','end','result',{kind:1}],
    ['查询时也分开结构和数据。搜索词只填参数位置，查询结构已经定好。','For a lookup, separate syntax and data too. The search term fills a parameter in an already fixed statement.','end','result',{kind:3}],
  ]},
  astar:{lecture:[
    ['从 S 到 A 花 2，估计还要 8，合起来 10。到 B 花 1，估计还要 5，合起来 6。先取 B。','S to A costs two plus an estimate of eight, giving ten. B scores one plus five, or six. Pop B first.','open','next'],
    ['经 B 发现了目标。把代价 7 的 G 放回候选，和 A 的 10 比。','We discover the goal via B. Put G with cost seven on the frontier beside A with ten.','found','next'],
    ['取出 G 就结束，代价 7。可上面那条路 2 加 2 只要 4。A 的估计 8 把便宜的路推迟了。','The search pops G at seven. The upper route costs only two plus two. The estimate of eight postponed the cheaper path.','end','cost'],
    ['将 A 的估计改成 2，不动任何一条边。先取 A，再取 G，代价是 4。','Set the estimate at A to two without changing an edge. Now A is popped before G. The cost is four.','end','cost',{ha:2}],
  ]},
  minimax:{lecture:[
    ['上层选大，对手选小。左边 4、8、6，对手能把收益压到 4。走左边至少有 4。','The root maximizes and the opponent minimizes. Among four, eight and six, the opponent chooses four. Left guarantees four.','left','value'],
    ['右边刚看到 2 就能停。对手已经有办法把收益压到 2 或更低，不可能让我们拿到比左边更高的保底。','Stop after seeing two on the right. The opponent can hold us to at most two, already below the left guarantee.','skip','skip'],
    ['只读了 4 片叶子，选左边，收益 4。','Inspecting four leaves gives the left move with payoff four.','end','seen'],
    ['关掉剪枝，读全 6 片。右边确实最低 2，最终仍选左。','With pruning off, read all six. The right minimum is two. The chosen move is unchanged.','end','value',{prune:0}],
  ]},
}
