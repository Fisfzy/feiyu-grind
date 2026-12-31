import type { Example, Pair } from './cases.js'
export const subject:Pair=['计算机','Computing']
export const examples:Record<string,Example>={
  bubble:{setup:['把 5、2、4、3、1 按从小到大排。','Sort 5, 2, 4, 3, 1 in ascending order.'],
    ask:['从左到右扫完第 1 趟，1 会停在第几格？','Which slot holds 1 after one pass from left to right?'],
    lecture:[
      ['轮到 1 和 5 比的时候，这趟只剩最后一次比较。1 只能往左走 1 格。','By the time 1 meets 5 it is the last comparison. The 1 only moves one place left.',undefined,'slot'],
      ['看 1 每趟只前进 1 格，而 5 在第 1 趟就到了最右边。','The 1 moves one place per pass. The 5 got to the end on the first pass.','end','swaps'],
    ]},
  recursion:{lecture:[
    ['算 4 的阶乘。先把 4 和 3 留在两层里，问下一层 2 的阶乘是多少。','For 4 factorial, keep 4 and 3 in their frames and call the function with 2.',1.2,'depth'],
    ['到 0 了。栈里有 5 层，前 4 层都还在等。','At zero, four of the five frames are waiting.','base','depth'],
    ['先返回 1。现在才开始做上一层的乘法。','Return 1 first. Only now can the caller multiply.','first','result'],
    ['每次只拿上一层留下的乘数。最后一次是 4 × 6。','Use each saved multiplier on the way back. The last one is 4 × 6.','end','result'],
  ]},
  traversal:{lecture:[
    ['从 A 出发，先把 B 和 C 放进队列。','From A, enqueue B and C.','root','path'],
    ['B 先出来，它找到 D 和 E。它们得排在 C 后面。','B comes out first. Its neighbors D and E must line up behind C.',2,'path'],
    ['沿着实线走，A 到 G 只要 3 条边。按对比，看深度优先从哪条路绕过去。','Follow the solid lines. G is three edges from A. Compare this with the DFS route.','end','length'],
  ]},
}

examples.linked={lecture:[
  ['先让 X 记住 A 原来的下一个节点 B。此时 A 仍指向 B。','Let X remember B, the old successor of A. A still points to B.','first','path'],
  ['再把 A 接到 X。沿箭头走，B 和 C 都还在。按对比，看看反过来会怎样。','Link A to X. Both B and C remain reachable. Compare the opposite order.','end','path'],
]}
examples.roundtrip={lecture:[
  ['请求的第一个比特在 2 ms 到了。电脑还在把后面的比特发出去。','The first bit arrives after 2 ms while the computer is still sending the rest.','bit','elapsed'],
  ['发完要 4 ms，最后一个比特还要走 2 ms。到 6 ms，服务器才开始回复。','Sending takes 4 ms, then the last bit travels for 2 ms. The reply starts at 6 ms.','reply','elapsed'],
  ['回复只有 500 B，2 ms 发完，再走 2 ms。总共是 10 ms。把带宽加倍，哪段时间没变？','The 500 B reply takes 2 ms to send and 2 ms to travel. Total time is 10 ms. Double the bit rate. What stayed the same?','end','elapsed'],
]}
