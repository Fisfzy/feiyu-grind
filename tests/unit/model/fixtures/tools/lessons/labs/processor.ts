import type { Example } from './cases.js'
export const examples:Record<string,Example>={
  fetchcycle:{lecture:[
    ['给内存地址 8 里的 5 加 1。CPU 先按 PC 从地址 0 取一个字节，放进指令寄存器 IR。','Add 1 to the 5 in data cell 8. Fetch one byte at instruction address 0 into IR.','fetch','ir'],
    ['前 2 位 01 是读入，后 6 位 001000 指向地址 8。','The first two bits 01 mean load. The last six bits 001000 point to cell 8.','decode','ir'],
    ['先把 5 读进 R1。','Read 5 into R1.','load','reg'],
    ['第 2 条指令把 R1 改成 6，内存里仍是 5。','The second instruction changes R1 to 6, but memory still holds 5.','add','reg'],
    ['第 3 条才把 6 写回地址 8。这里的一次加 1 拆成了 3 条机器指令。','The third stores 6 in cell 8. This increment took three machine instructions.','store','mem'],
  ]},
  pipeline:{lecture:[
    ['读入、加 1、写回各走 5 级。第 3 拍，这 3 条出现在同一列，却处在不同阶段。','Load, increment and store each take five stages. At cycle 3 they occupy different stages in the same column.','decode','cycle'],
    ['第 4 拍，读出的值要到这拍结束才出来。加法还不能用它，停了 1 拍。','The load produces its value only at the end of cycle 4. The add needs it earlier, so it stalls once.','wait','stalls'],
    ['第 5 拍才走完第 1 条。重叠工作省的是整批的时间。','The first instruction still takes five cycles. Overlap saves time for the batch.','first','done'],
    ['有旁路时，3 条到第 8 拍走完。','With forwarding all three finish in cycle 8.','end','cycle'],
    ['关掉旁路，后面两条都得等写回，总共用 11 拍。','Disable forwarding. Both consumers wait for write-back. That makes 11 cycles.','end','stalls',{forward:0}],
  ]},
  cache:{lecture:[
    ['4 行 4 列，地址 0 到 3 在同一块。读第 1 个字时，整块进 cache。','In a 4 by 4 matrix, addresses 0 through 3 share one block. Reading the first word brings in that whole block.','first','addr'],
    ['接着按行读，所以第 1 行剩下 3 个字都命中。','Continue along the row. All three remaining words hit.','stripe','hit'],
    ['16 次读，只有 4 次缺失。每次缺失多花 10 周期，一共 56 周期。','16 reads and just 4 misses. Ten extra cycles per miss make 56 cycles in total.','end','cost'],
    ['按列重来。块 0 和 2 都要用第 0 行，轮到地址 1 时，块 0 已经被换走。','Scan by column. Blocks 0 and 2 compete for line 0. Block 0 is gone by the time we need address 1.','next','addr',{order:1}],
    ['这次 16 次都缺失，合计 176 周期。','All 16 accesses miss this time, totaling 176 cycles.','end','cost'],
  ]},
  scheduling:{lecture:[
    ['A、B、C 同时来，各要 8、4、2 ms。每次轮到谁，先让它做 2 ms。','A, B and C arrive together and need 8, 4 and 2 ms. Give each a turn of 2 ms.','first','elapsed'],
    ['换人要 1 ms。C 到第 6 ms 才第一次运行。','Changing jobs costs 1 ms. C first runs at 6 ms.','all','response'],
    ['实际工作花 14 ms，换人 5 次，全部完成要 19 ms。','The jobs take 14 ms of CPU time and switch five times. All finish at 19 ms.','end','elapsed'],
    ['时间片减到 1 ms，C 在第 4 ms 就开始了。','With a 1 ms slice C starts at 4 ms.','all','response',{quantum:1}],
    ['代价是换了 10 次，做完反而要 24 ms。','The cost is ten switches. The last job now finishes at 24 ms.','end','elapsed'],
  ]},
  interleave:{
    setup:['A 和 B 各加 1。先读到自己的副本，再改副本，最后写回。','A and B each increment once. Each reads a copy, changes it, then writes back.'],
    ask:['按图中顺序走完，标出共享值。','Mark the final shared value for this order.'],
    lecture:[
      ['两次读都在写之前。两份副本都从 0 加到 1，后写的 1 覆盖了先写的 1。','Both reads precede either write. Both copies go from 0 to 1. The second 1 overwrites the first.','end','x'],
      ['现在用同一把互斥锁（mutex）保护完整的三步。第 4 步 B 才读，这次读到 1。','Use one mutex around the three steps. B now reads at step 4 and sees 1.','before','b',{lock:1}],
      ['B 再加 1，写回 2。点第 2 步和第 4 步，比较 B 从哪一步开始。','B adds one and writes 2. Compare steps 2 and 4 to see when B starts.','end','x'],
    ],
  },
  deadlock:{lecture:[
    ['A 手里有 R，想要 S。B 手里有 S，想要 R。沿箭头走能绕一圈。','A holds R and asks for S. B holds S and asks for R. The arrows make a cycle.','graph','r'],
    ['可 R 有 2 份，另 1 份在 C 手里。C 不用再等，能先还回 1 份。','There are two units of R. C holds the other one, needs nothing else and can release it.','release','r'],
    ['B 拿到空出的 R 就能完成，归还 S，A 也能完成。','B takes the free R, finishes and returns S. Now A can finish too.','end','order'],
    ['去掉 C 和它的那份 R。这次没有谁能先还，剩下两个进程死锁。','Remove C and its unit of R. Neither remaining process can release first. These two are deadlocked.','end','blocked',{extra:0}],
  ]},
}
