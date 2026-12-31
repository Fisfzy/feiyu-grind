import type { Example } from './cases.js'

export const examples:Record<string,Example>={
  threephase:{
    setup:['三相电压频率 50 Hz，峰值 100 V。正峰按 ABC 到来，A 在 0 ms 达正峰。','Balanced 50 Hz phase voltages peak at 100 V in ABC order. A peaks at 0 ms.'],
    ask:['在时间轴上标出 B 的第一个正峰。','Mark the first positive peak of B on the time axis.'],
    lecture:[
      ['50 Hz 对应 20 ms 一圈。B 正峰晚 120°，也就是 20 ms 的 1/3，约 6.67 ms。','A 50 Hz cycle takes 20 ms. B peaks 120° later, one third of 20 ms or about 6.67 ms.','peakB','peakB'],
      ['再隔 1/3 圈，约 13.33 ms 时轮到 C。','Another third of a turn puts C at about 13.33 ms.','peakC','peakC'],
      ['回到起点。B 和 C 同为 −50 V，单看这一刻分不清谁先到峰顶。','At the start B and C are both −50 V. That instant alone cannot reveal which one will peak first.','start','b'],
      ['只交换 B、C，起点没变。现在先到正峰的是 C。','Exchange B and C. The starting values stay put, but C now peaks first after A.','peakC','peakC',{reverse:1}],
    ],
  },
  rotatingfield:{
    p:{pairs:2},
    setup:['50 Hz，4 极，ABC 相序。A 在 0 ms 达正峰，合场起初向右。逆时针为正。','50 Hz, four poles, ABC sequence. A peaks at 0 ms. The field starts to the right. Positive is counterclockwise.'],
    ask:['5 ms 后，蓝点会转到哪？在右图的半圆上标一下。','Where is the blue dot after 5 ms? Mark the right-hand semicircle.'],
    lecture:[
      ['5 ms 是 1/4 电周期。左图合场转过 90° 电角。右图有 2 对磁极，蓝点只转了 90° ÷ 2 = 45°。','In 5 ms the field turns through 90 electrical degrees. With two pole pairs the marked point moves only 90° ÷ 2 = 45°.','quarter','mechanical'],
      ['回到 0 ms。A 达到正峰，B、C 是负半峰。两支负分量的上下部分抵消，向右的部分与 A 相加。','At 0 ms, A peaks while B and C are at negative half peak. Their vertical parts cancel and the rightward parts add to A.','start','magnitude'],
      ['再走 5 ms，注意外圈。绕组没有转，变的是电流。点表示朝外，叉表示朝里。','Advance 5 ms. The winding slots stay still. The current changes. A dot points out of the page, a cross points in.','quarter','electrical'],
      ['只交换 B 和 C。左图合场改为顺时针走，右图蓝点到了 −45°。','Swap B and C only. The field now turns clockwise. The blue point reaches −45°.','quarter','mechanical',{reverse:1}],
      ['保持 50 Hz 和相序，换成 1 对磁极。相同的 5 ms，磁极走了 −90°，同步转速大小翻倍。','Keep 50 Hz and the new sequence, but use one pole pair. In 5 ms the point now moves −90°. Synchronous speed doubles.','quarter','speed',{pairs:1}],
    ],
  },
  neutralwire:{
    lecture:[
      ['三相基波各 10 A，相隔 120°。把三支箭头首尾相接，终点回到起点，中性线基波为 0。','Three 10 A fundamentals spaced by 120° form a closed triangle. Their neutral current is zero.','fund','fund'],
      ['只把 A 缩成 6 A。终点落到起点左边，回源的基波为 4 A，方向是 180°。','Shorten only A to 6 A. The endpoint now lies 4 A left of the start, at 180°.','fund','angle',{ia:6}],
      ['恢复三相各 10 A，再给每相加 3 A 同相三次谐波。基波仍然抵消，三次谐波却叠成了 9 A。','Restore 10 A per phase and add a 3 A third harmonic in phase on each. The fundamentals still cancel, while the thirds add to 9 A.','end','rms',{ia:10,third:3}],
    ],
  },
}
