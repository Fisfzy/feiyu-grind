import type {Example} from './cases.js'
export const examples:Record<string,Example>={
  reorder:{lecture:[
    ['第 1 条读取要 6 个周期。第 2 条只算 2 加 3，不等它，第 2 周期先有了 5。','The load takes six cycles. The independent addition already gives five in cycle two.','short','done'],
    ['第 4 周期先按预测走 A，算出了 7。现在有完成的圆点，还没有提交的方块。','The predicted path A produces seven in cycle four. Circles mark completion. Nothing has retired.','spec','done'],
    ['第 7 周期分支才判明，实际走 B。撤销 A 的 7，前面的读取先提交。','The branch resolves to B in cycle seven. Discard the speculative seven and retire the earlier load.','branch','retired'],
    ['最后按 B 提交 3。乱序执行（out-of-order execution）可以先做完，提交仍然排队。','Path B finally retires three. Execution can finish out of order while retirement stays ordered.','end','value'],
  ]},
  mesi:{lecture:[
    ['x、y 在同一条缓存行。两个核分别读一次，都持有共享状态 S。','Place x and y on one cache line. Each core reads once. Both copies are shared, S.','read','bus'],
    ['CPU 0 写 x，要独占整行。CPU 1 只想读 y，也失去了有效副本。','CPU 0 needs the full line to write x. CPU 1 loses its valid copy even though it only needs y.','write','lost'],
    ['交替各写 2 次，x 和 y 都是 2，副本一共失效 4 次。这叫伪共享（false sharing）。','Two alternating increments each leave both counters at two, with four invalidations. This is false sharing.','end','lost'],
    ['把两个数分到不同行，操作完全相同，失效次数变成 0。','Separate the lines. The same operations now cause zero invalidations.','end','lost',{split:1}],
  ]},
  speedup:{lecture:[
    ['单核工作 100 s，串行部分 10 s。让 100 个核平分剩下的 90 s，每核要 0.9 s。','Of one hundred seconds, ten must run serially. Split ninety seconds over one hundred cores. Each gets 0.9 seconds.','divide','parallel'],
    ['总时长 10.9 s，理想加速比约 9.17。即使核数无限增加，这一段串行时间也省不了。','Total time is 10.9 seconds. Ideal speedup is about 9.17. More cores cannot erase those serial seconds.','end','speed'],
    ['另看下面 8 道同时发射的模型。两路各有 4 道，分两轮走，有效道占一半。','Separately, in eight lockstep lanes, four lanes take each path. Two masked issues use half the available slots.','end','use'],
    ['点到所有道都走 A，只需发射 1 轮，8 道都在做事。上面的理想时间没有变。','Switch every lane to A. All eight work in one issue. The separate ideal timing above stays the same.','end','use',{mask:255}],
  ]},
  inode:{lecture:[
    ['两个文件名 A 和 B 都指向 inode 37。硬链接（hard link）让它有了两个名字。','Names A and B both point at inode 37. A hard link gives one file two names.','both','link'],
    ['删去 A，还能从 B 打开。','Remove A. You can still open the file by B.','one','names'],
    ['再删掉 B。没有名字了，先前打开的文件描述符还能读。','Unlink B too. The earlier open descriptor can still read the nameless file.','unlink','fd'],
    ['关掉最后一个描述符，空间才可以回收。','Close the final descriptor. Blocks can now be reclaimed.','end','alive'],
    ['从 A、B 都在的状态重来，只删 A。日志已提交，目录已写回，计数还没改，此时断电。','Restart with both names and unlink only A. Cut power after the committed directory update reaches home but before the count does.','cut','link',{crash:1}],
    ['恢复时重放已提交的新值。只剩 B，链接数也修正为 1。','Redo committed values on recovery. Only B remains and the link count becomes one.','end','link'],
  ]},
  container:{lecture:[
    ['两个 Linux 容器里都能有 PID 1。进程编号各算各的，系统调用仍然交给同一个内核。','Two Linux containers can each have PID 1. Their local process numbers differ in scope, but system calls use the same kernel.','pid','kernels'],
    ['让服务 A 的内核停机。B 的调用也通不过去，两个进程一起停了。','Stop the kernel serving A. B cannot make calls either, so both stop.','end','b'],
    ['换成两台虚拟机（VM），A 的客体内核停机，B 有自己的客体内核，还能继续。','With two virtual machines, B still has a guest kernel when A’s guest kernel stops.','end','kernels',{vm:1}],
    ['如果关的是整台物理主机，两台虚拟机都要停。','Power off the physical host and both VMs stop.','end','b',{event:2}],
  ]},
}
