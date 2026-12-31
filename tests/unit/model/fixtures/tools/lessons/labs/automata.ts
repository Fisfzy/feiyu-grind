import type {Example} from './cases.js'
export const examples:Record<string,Example>={
  rotations:{p:{take:3},lecture:[
    ['按 30、10、20 的次序插入。30 左边深了 2 层，新来的 20 却在 10 的右边。','Insert 30, 10, 20. Node 30 is two levels heavier on the left, but 20 is to the right of 10.','before','height'],
    ['先在 10 这里左旋（left rotation）。20 上去，10 留在它左边。按左、根、右读，还是 10、20、30。','Rotate left at 10. The new parent is 20, with 10 on its left. Inorder still gives 10, 20, 30.','after','order'],
    ['再在 30 这里右旋。20 现在是根，左右各有 1 层。','Rotate right at 30. The new root is 20 with one level on either side.','end','turns'],
    ['同样顺序用左倾红黑树（LLRB）插入。它还要翻色，按大小读出来仍是这 3 个数。','Use a left-leaning red-black tree with the same input. It also flips colors. Check the same three keys in order.','end','order',{method:1}],
  ]},
  kmp:{lecture:[
    ['在 ABABABAC 里找 ABABAC。前 5 个全对上了，下标 5 却是 B，模式串要的是 C。','Find ABABAC inside ABABABAC. Five matched, but text index 5 holds B and the pattern needs C.','miss','text'],
    ['已经对上的 ABABA，结尾的 ABA 也是开头。这 3 格直接沿用，原文仍看下标 5。','In ABABA the suffix ABA is also a prefix. Reuse three letters and keep the text cursor at index 5.','shift','prefix'],
    ['接着比 B、A、C，找到起点 2。KMP 的查找阶段共比了 9 次。','Compare B, A, C next. KMP finds the match at 2 in nine search comparisons.','end','checks'],
    ['换成朴素查找。失配后从原文下标 1 再来，这回找到同一处用了 13 次。','Naive search restarts at index 1 after the miss. It uses thirteen comparisons to find the same match.','end','checks',{naive:1}],
  ]},
  amortized:{lecture:[
    ['从容量 1 开始，装满就翻倍。加到第 8 个，写入 8 次、搬移 7 次，共 15 次。','Starting with capacity 1, double when full. Eight appends and seven copies mean fifteen writes.','penultimate','total'],
    ['第 9 个单独要写 9 次。前 9 个一共写了 24 次，没超出每次预留 3 次的总预算 27。','Append 9 alone takes nine writes. All nine use twenty-four writes, below the budget of twenty-seven.','end','work'],
    ['均摊分析（amortized analysis）给任何前缀算总账。刚才没有先猜哪种输入更常见。','Amortized analysis bounds every prefix. We assumed no input distribution.','end','witness'],
    ['换个问题看另一种保证。星形图的每条边至少选中一端。选一条边的两端用了 2 个点，选中心 1 个就够。','A different guarantee: cover every edge of a star. Taking both ends of one edge costs two vertices. Its center alone suffices.','end','total',{method:1}],
    ['在链上选 3 条不共享端点的边，任何覆盖至少要 3 个点。取两端共 6 个，这个近似算法保证用点数不超过最少的 2 倍。','Three disjoint edges on this path need at least three vertices. Taking both ends uses six, at most twice optimum.','end','limit',{shape:0}],
  ]},
  subsets:{
    setup:['先输入 1011。状态 0 读任何一位都能留下，读 1 还可以到 1。从 1 再读一位到 2，2 没有出边。','Start with 1011. State 0 can stay on either bit and can also branch to 1 on a 1. Another bit goes from 1 to 2. No edge leaves 2.'],
    ask:['全部读完，NFA 能同时停在几个不同的位置？','How many distinct NFA positions can remain active at the end?'],
    lecture:[
      ['末尾的 1 让一条路刚到 1，倒数第 2 个 1 让另一条路到 2。加上始终都在的 0，一共 3 个位置。','The last 1 starts one path. The preceding 1 gets another to 2. With persistent state 0 there are three positions.','end','count'],
      ['把集合 {0,1,2} 当作确定有限自动机（DFA）的 1 个状态。它含有终点 2，两台机器都接收。','Name one DFA state by the set {0,1,2}. It includes final position 2. Both machines accept.','end','subset'],
      ['把输入改成 1001。最后只剩 0 和 1，没有 2，两边又一起拒绝。','Change the word to 1001. Only 0 and 1 remain. Without 2 both machines reject.','end','accept',{bits:9}],
    ]},
  nesting:{lecture:[
    ['查 (()())。左括号把自己的位置放到栈顶。读第 3 位时，先配上第 2 位。','Check (()()). Push the position of each open. At position 3 the close matches position 2.',3,'depth'],
    ['到末尾正好配完。下推自动机（PDA）的栈能随嵌套层数增长。','The stack empties just at the end. A pushdown automaton can grow its stack with nesting depth.','end','status'],
    ['假定普通正则语言的泵长度是 p。拿 p 对嵌套括号，这里画 p 等于 3。前 3 位能选到的非空片段全是左括号。','Assume a regular pumping length p. Nest p pairs, shown for p equal to three. Every nonempty block in the first three places contains only opens.','base','used',{proof:1}],
    ['删掉选中的一段，必有右括号没法配。换任意正整数 p，前 p 位也全是左括号，这个理由仍成立。','Delete that block. Some closes now have no partners. The same argument works for every positive p because its first p characters are opens.','end','status'],
  ]},
}
