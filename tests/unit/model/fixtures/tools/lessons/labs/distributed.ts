import type {Example} from './cases.js'
export const examples:Record<string,Example>={
  causalclock:{lecture:[
    ['A1 发出消息，表上 3 s。它带着向量 (1,0)，表示只经历过 A 上的 1 件事。','A1 sends at local time three seconds. The vector (1,0) knows one event at A.','send','vec'],
    ['B 慢 4 s，接收时才指到 0 s。看 B3 的向量 (1,3)，第 1 格说明它已经收到 A1。','The clock at B lags four seconds. At receipt it reads zero. The vector (1,3) at B3 includes A1.','test','vec'],
    ['让消息晚到 B4。B3 的逻辑时间还是 3，但向量变成 (0,3)。它和 (1,0) 各有一格大，推不出先后。','Delay the message until B4. B3 still has Lamport time three. Its vector (0,3) is incomparable to (1,0). There is no causal order between them.','test','stamp',{delay:1}],
    ['收到的那一步才把第 1 格填上，B4 变成 (1,4)。','Only the receipt fills in the first slot. B4 has (1,4).','end','vec'],
  ]},
  capnet:{lecture:[
    ['两地原来都是 0。网络断开后，在 A 把值改成 7，收到写成功的答复。','Both sides start at zero. After the split, the writer stores seven at A and gets a success reply.','ack','left'],
    ['现在去 B 读，它只看自己的副本，答了 0。这次读在写完成之后，线性一致性（linearizability）就被打破了。','A later read at B returns its local zero. This read began after the write finished. That breaks linearizability.','read','reply'],
    ['再连上，B 也变成了 7。可刚才交给读者的 0 已经收不回来了。','On reconnection B catches up to seven. The previous reply stays zero.','end','right'],
    ['若坚持向 A 核实，网络一直断就要一直等。CAP 说的是遇到这种分区时的取舍。','If B insists on checking A, a permanent split means waiting forever. This is where the CAP tradeoff arises.','read','reply',{wait:1}],
  ]},
  raft:{lecture:[
    ['A、B 已经存下 X，旧主 A 在任期 1 提交了它。第 1 格的 P 三台都有。','In term one, A has committed X on A and B. All three have P in slot one.',0,'committed'],
    ['A 断联后，C 先参选。它和 B 末条记录任期相同，但短 1 格。B 不给它票，C 只有 1 票。','A loses contact. C runs first. Its last term ties B but it is one entry shorter. B refuses. C has only its own vote.','vote','votes'],
    ['下一任期 B 拿到 2 票，把 X 补给 C，再和 C 一起存下新记录 Y。','In the next term B gets two votes. It copies X to C and replicates Y on both.','majority','committed'],
    ['A 重连，3 台都是 P、X、Y。','On rejoining, A also has P, X and Y.','end','committed'],
    ['改成 X 原来只写到 A。B、C 一样新，C 当选。A 重连时，未提交的 X 被 Y 替换，P 还在。','If X had reached only A, C could win with a log as fresh as B. When A returns, Y replaces uncommitted X. P remains.','end','committed',{saved:0}],
  ]},
  bft:{lecture:[
    ['3 台机器，允许 1 台说两套话。两边各拿 2 票，最少只重合中间这 1 票。','With three nodes and one possible double voter, two majorities of two can share only the middle vote.','both','shared'],
    ['把重合的那 1 票划掉，两组就没有共同的正常票了。','Cross out that shared vote. No guaranteed correct voter remains in common.','safe','certain'],
    ['增到 4 台，每组至少 3 票。3 加 3 减 4，重合至少 2 票。扣掉 1 张可疑票，仍有 1 张正常票。','With four replicas each needs three. Three plus three minus four gives two shared votes. One must be correct.','safe','certain',{extra:1}],
    ['全票看似更稳，但如果那 1 台沉默，最多只有 3 票。','Unanimity sounds safer. One silent replica leaves only three available votes.','end','available',{rule:2}],
  ]},
  hashring:{setup:['12 格各存 1 份，数据顺时针交给遇到的第 1 台机器，包含本格。','Twelve slots hold one key each. Walk clockwise to the first machine, counting the starting slot.'],ask:['D 加在 6 号格，12 份数据里要搬几份？','D joins at slot six. How many of the twelve keys move?'],lecture:[
    ['每格 1 份，顺时针找第 1 台，包含本格。5 和 6 原先交给 C，现在先遇到 D。只有这 2 份搬走。','Walk clockwise from each slot including itself. Keys five and six used to hit C but reach D first now. Only these two move.',undefined,'moved'],
    ['把 D 放到 11。9、10、11 原先越过 0 点交给 A，现在都交给 D。','Move D to slot eleven. Keys nine through eleven used to wrap to A. All three now meet D first.','end','moved',{slot:11}],
  ]},
}
