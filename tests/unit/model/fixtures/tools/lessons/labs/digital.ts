import type { Example } from './cases.js'
export const examples:Record<string,Example>={
  complement:{
    setup:['先用 4 位补码（two’s complement），两个数是 0111 和 0001。','Start with 0111 and 0001 in four-bit two’s complement.'],
    ask:['在数轴上标出相加后按补码读到的数。','Mark the signed value of the four output bits.'],
    lecture:[
      ['7 加 1 得 1000。最高位的权是 −8，下面 3 位都是 0，所以读作 −8。','7 plus 1 gives 1000. The top bit weighs −8. All other bits are zero, so the word means −8.','read','signed'],
      ['换成 8 位，同一个 1 现在在倒数第 4 位，权是正 8。','With eight bits, that one now has positive weight 8.','read','signed',{width:8}],
      ['再看 4 位的 −1 加 1。1111 加 0001 向外进了 1，留下 0000。结果是 0，没超过范围。','Back to four bits. −1 plus 1 carries out of 1111, leaving 0000. Zero fits, even with a carry out.','read','carry',{width:4,a:-1}],
    ],
  },
  floating:{lecture:[
    ['按十进制写，0.1 加 0.2 是 0.3。看存入的分数，两个值都比原来的数大了一点。','In decimal, 0.1 plus 0.2 is 0.3. Both stored fractions are slightly larger than the decimal inputs.','store','a'],
    ['把这两个分数相加，先不舍入。竖线正好落在相邻两格中间。','Add these exact fractions before rounding. The marker falls halfway between the two neighboring numbers.','between','tie'],
    ['一样近时取末位为 0 的格，这次在右边。写成最短十进制是 0.30000000000000004。','A tie goes to the neighbor ending in bit 0, here on the right. Its shortest decimal spelling is 0.30000000000000004.','round','rounded'],
    ['把左边的输入换成 0.3。它存得稍小，正好抵掉 0.2 存得偏大的部分，结果落在 0.5 上。','Try 0.3 instead. Its small downward error cancels the upward error in 0.2. The sum lands on 0.5.','round','rounded',{a:.3}],
  ]},
  ripple:{lecture:[
    ['从右边开始，1 和 1 半加得到 0，向左传 1。','From the right, half-adding 1 and 1 gives 0 and sends 1 to the left.','first','carry'],
    ['下一位是 1 和 0，还要接上刚传来的 1。这个全加器也写 0，传 1。','The next stage adds 1 and 0, then includes that incoming 1. This full adder also writes 0 and carries 1.',2,'low'],
    ['进位传过 4 级，连同传出的 1 读作 10000，也就是 16。','The carry crosses four stages. Including the carry out gives 10000, or 16.','end','sum'],
    ['点灭倒数第 2 位。现在是 13 加 1，进位到第 2 级就停了。','Clear the second bit from the right. Now it is 13 plus 1. The carry stops at the second stage.','end','carry',{a:13}],
  ]},
  latchclock:{
    setup:['周期 2 ns，第 1 个上升沿在 1 ns。D 只在 1.5 到 2.5 ns 为 1。沿前后各留 0.05 ns。',
      'Period 2 ns, first rise at 1 ns. D is high from 1.5 to 2.5 ns. Protect 0.05 ns on either side of each rising edge.'],
    ask:['看 5 个上升沿。在图上标出能稳读到 1 的次数。','Look at five rising edges. Mark how many reliably capture a 1.'],
    lecture:[
    ['从每个上升沿往下看。蓝色脉冲落在第 1、2 个沿之间，5 次都读到 0。',
      'Follow each rising edge down. The pulse fits between the first two edges. All five sample 0.','edge5','ones'],
    ['看 D 触发器（D flip-flop）的输入。1.5 ns 到 2.5 ns 之间是 1。','The input D is high from 1.5 ns until 2.5 ns.',2,'in'],
    ['两次上升沿在 1 ns 和 3 ns，都没赶上这个脉冲。Q 仍是 0。','Rising edges at 1 ns and 3 ns both miss the pulse. Q stays at 0.','edge2','out'],
    ['把脉冲往左拖 1 ns。第 1 条上升沿读到了 1，D 降下去，Q 还保留着 1。','Move the pulse left by 1 ns. The first edge reads 1. Even after D falls, Q holds that 1.',2,'out',{rise:.5}],
    ['如果 D 紧贴着沿变，这次读到什么就没有保证。这里用 X 标出来。','If D changes right at the edge, the sample is not guaranteed. We mark that interval X.','edge1','out',{rise:1}],
  ]},
}
