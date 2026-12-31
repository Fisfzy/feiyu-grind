import type {Example} from './cases.js'
export const examples:Record<string,Example>={
  addressmap:{lecture:[
    ['每页 4096 字节。8483 除以 4096，商 2 余 291。虚页号是 2，偏移是 291。','Pages have 4096 bytes. Divide 8483 by 4096 to get virtual page 2 and offset 291.','split','offset'],
    ['先查 TLB。这里是空的，还不能断定缺页。','Check the TLB. It is empty but that alone tells us nothing about a page fault.','tlb','fault'],
    ['查页表，第 2 页就在第 5 个页框里。这里按 0 开始编号。','The page table maps virtual page 2 to frame 5. Both are numbered from zero.','pte','page'],
    ['只换页号，保留偏移。5 乘 4096 再加 291，物理地址是 20771。','Change only the page number. Five times 4096 plus 291 gives physical address 20771.','address','address'],
    ['再看页表也说这页还没调入的情形，这次才要处理缺页。','Try the case where the page table marks this valid page absent. This access faults.','fault','fault',{mode:2}],
    ['系统把页调进页框 5 后，才可以按同一个偏移读数据。','After the OS fills frame 5, the same offset locates our byte.','data','address'],
  ]},
  eviction:{lecture:[
    ['先用 3 个页框。FIFO 按进入顺序换出。第 7 次读完，队列里有 1、2、5。','Use three frames and FIFO. After the seventh access the queue holds 1, 2 and 5.','seven','resident'],
    ['后两次访问 1 和 2 都命中，整串实际缺页 9 次。','The next visits to 1 and 2 both hit. The whole trace has nine faults.','end','faults'],
    ['改成 4 个页框。第 5、6 次访问命中，没把 1 和 2 移到队尾，所以第 7 次把 1 换出去了。','Now use four frames. Hits on 1 and 2 leave them at the front, so access seven evicts page 1.','seven','out',{frames:4}],
    ['接下来连续换页，结果多 1 个页框却缺页 10 次。这叫 Belady 异常。','The replacements cascade. One more frame leads to ten faults. This is Belady’s anomaly.','end','faults'],
    ['同样 4 个页框，LRU 在命中时也记下谁刚用过，这次是 8 次缺页。','Keep four frames but use LRU, which tracks hits as recent use. This time there are eight faults.','end','faults',{policy:1}],
  ]},
  parity:{lecture:[
    ['65 写成 01000001，已经有 2 个 1。为了凑偶数，最后补 0。','65 is 01000001, already with two ones. Append zero for even parity.','encode','check'],
    ['翻转末尾两个数据位，65 变成 66。','Flip the last two data bits. 65 becomes 66.','send','byte'],
    ['收到的仍是 2 个 1，校验通过了。校验通过也可能有错。','The receiver still sees two ones. The altered byte passes.','verify','warn'],
    ['只翻转最右边的数据位，剩 1 个 1。这次能报错，仍然不知道是哪一位。','Flip only the rightmost data bit. One one remains. Now we detect an error without locating it.','verify','warn',{mask:2}],
  ]},
  iproute:{lecture:[
    ['192.0.2.203 同时符合 3 条路由。/26 的前缀最长，所以只决定下一跳交给 C。','192.0.2.203 matches all three routes. The /26 prefix is longest, so this hop forwards to C.','route','via'],
    ['4000 字节数据，MTU 1500，扣掉 20 字节首部，先分成 1480、1480、1040。','The payload is 4000 bytes. With MTU 1500 and a 20-byte header the pieces are 1480, 1480 and 1040 bytes.','first','n'],
    ['下一跳 MTU 只有 620。原来的 3 片再分成 8 片。字节 1500 所在片从 1480 开始，偏移仍填 185。','The next MTU is only 620. The three fragments become eight. Byte 1500 sits in a fragment starting at 1480, still offset 185 in eight-byte units.','next','offset'],
    ['同一个包禁止分片，第一跳就过不去。','Set DF on the same packet. It cannot cross even the first link.','first','n',{df:1}],
  ]},
  tcpwindow:{lecture:[
    ['每段 100 字节，窗口容纳 4 段。发送端能连发 4 段再等反馈。','Each segment holds 100 bytes. With a four-segment cap we can send four before any feedback.','burst','sent'],
    ['第 2 段丢了。第 3、4 段先存着，接收端还是要从字节 101 补起。','Segment 2 is lost. Segments 3 and 4 wait in the buffer. Byte 101 is still needed.',8,'ack'],
    ['第 5 段到达，收到第 3 次重复 ACK，发送端补发第 2 段。','Segment 5 arrives. The third duplicate ACK triggers retransmission of segment 2.','retry','retry'],
    ['缺口补上，前 5 段就连起来了。累计 ACK 从 101 跳到 501。','The gap closes. All five segments are now contiguous. ACK jumps from 101 to 501.',12,'ack'],
    ['把窗口改成 1 段，后面的段还没机会发。这次只能等超时。','With a one-segment cap, later segments cannot be sent yet. Recovery has to wait for timeout.','retry','retry',{window:1}],
  ]},
  congestion:{lecture:[
    ['窗口从 1 段起，慢启动先走 1、2、4、8。阈值是 8，接下来每轮加 1。','Start at one segment. Slow start goes 1, 2, 4, 8. At threshold 8 switch to one more per round.',3,'cwnd'],
    ['第 7 轮窗口到 12，这里设定发生丢包。','In round 7 the window reaches our loss point of twelve.','loss','cwnd'],
    ['3 次重复 ACK 让发送端提前发现缺口，退出快速恢复时窗口是 6。','Three duplicate ACKs reveal the gap early. At the end of fast recovery the window is six.','after','cwnd'],
    ['再走几轮，增长和回落交替，曲线出现锯齿。','Repeat. Growth and reductions form a sawtooth.','end','cwnd'],
    ['同样从 12 丢包，若等到超时，阈值仍是 6，窗口却要从 1 开始。','Lose data at twelve but wait for timeout. The threshold is six, while the window restarts at one.','after','cwnd',{timeout:1}],
  ]},
}
