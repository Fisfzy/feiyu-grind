import type { Example } from './cases.js'

export const subject:[string,string]=['芯片工艺与时序','Chip fabrication and timing']
export const examples:Record<string,Example>={
  lithography:{
    setup:['铜线宽 160 nm。正胶的透光窗口宽 120 nm，中心向右偏 40 nm。100 nm 厚的介质恰好刻穿。',
      'A 160 nm copper trace lies under 100 nm of dielectric. A 120 nm window in positive resist is shifted 40 nm right. Etch through the film.'],
    ask:['沿这条截线，会露出多宽的铜？在下边的尺上标一下。','Mark the total width of copper exposed in this section.'],
    lecture:[
      ['以铜线中心为 0，铜占 −80 到 80 nm。窗口从 −20 到 100 nm，两者重合的 −20 到 80 nm 才能露铜，共 100 nm。',
        'Set zero at the wire centre. Copper spans −80 to 80 nm. The window spans −20 to 100 nm. The overlap from −20 to 80 exposes 100 nm.','strip','exposed'],
      ['倒回显影。正胶见光的地方被洗掉，露出的是浅蓝色介质。铜还在下面。',
        'Rewind to development. The exposed positive resist washes off. What you see is the blue dielectric. Copper is still buried.','develop','stage'],
      ['这里少刻 20 nm。窗口没偏得更远，但剩下的介质把铜全盖着。',
        'Stop the etch 20 nm short. Alignment has not changed, but the remaining dielectric covers all the copper.','etch','left',{depth:80}],
      ['恢复刻深，把窗口移回正中。窗口比铜窄，最多能露出 120 nm。',
        'Etch through again and centre the window. It is narrower than the wire, so it exposes only 120 nm.','strip','exposed',{depth:100,shift:0}],
      ['位置不动，换负胶。见光处现在留下，两边各露出 20 nm，加起来 40 nm。',
        'Keep the mask centred. Negative resist stays where light hit. Two 20 nm strips of metal are exposed, 40 nm in total.','strip','exposed',{negative:1}],
    ],
  },
  chipvia:{
    setup:['A 经 50 Ω 接 1 V，B 经 50 Ω 接地。Z 是高阻输入。实心铜点是过孔。','A goes to 1 V and B to ground, each through 50 Ω. Z draws no DC. Solid dots are vias.'],
    ask:['看这张俯视图，标出从 A 到 B 的电流，单位 mA。','Read the plan. Mark the current from A to B in mA.'],
    lecture:[
      ['看 B 跟 Y 交叉的地方。中间没铜柱，电流从 A 走不到 B，所以是 0 mA。',
        'Look at the crossing of B and Y. There is no copper post. No current reaches B from A, so the reading is 0 mA.','layers','ab'],
      ['顺着两根铜柱走，A 接到 Y，再接到 Z。接收端不取电流，Z 就是 1 V。',
        'Follow the two copper vias from A to Y and on to Z. With no DC load, Z is at 1 V.','layers','z'],
      ['再接上 B，两个驱动互相顶住。1 V 加在 100 Ω 上，电流是 10 mA。中点只剩 0.5 V，不能稳读成 0 或 1。',
        'Connect B as well. Now 1 V across 100 Ω gives 10 mA. The midpoint is 0.5 V, outside both guaranteed logic levels.','path','ab',{viaB:1}],
      ['拔掉通往 Z 的过孔。Z 悬空，下面两路仍连着，10 mA 没有消失。',
        'Lift the via to Z. Z now floats. The lower loop still conducts 10 mA.','path','z',{viaZ:0}],
      ['断开 A，把 Z 接回 Y。这次有一条到地的通路，才能确定是 0 V。',
        'Disconnect A and reconnect Z to Y. There is now a path only to ground, so Z is at 0 V.','path','z',{viaZ:1,viaA:0}],
    ],
  },
  wirelag:{
    setup:['线宽 0.5 µm，每方块 0.1 Ω，每微米 0.2 fF，只计线自身。500 µm 的线升到 0.5 V 用 6.93 ps。现在拉到 1000 µm，仍送入 1 V 阶跃。',
      'Wire only. Width 0.5 µm, sheet resistance 0.1 Ω/sq, capacitance 0.2 fF/µm. A 500 µm line reaches 0.5 V in 6.93 ps. Double its length at the same 1 V step.'],
    ask:['在横轴标出长线升到 0.5 V 的时刻。','Mark when the longer wire reaches 0.5 V.'],
    lecture:[
      ['线长翻倍，线阻从 100 Ω 变成 200 Ω，线电容从 100 fF 变成 200 fF。两个 2 相乘，到半高用时变成 4 倍，约 27.73 ps。',
        'Doubling length changes 100 Ω to 200 Ω and 100 fF to 200 fF. Two factors of two give four times the delay, about 27.73 ps.','half','half'],
      ['现在走完 1 个时间常数，40 ps。收端到 0.632 V。半高的交点在它左边。',
        'One time constant is 40 ps. The receiver is at 0.632 V. The half-rise crossing is to its left.','tau','voltage'],
      ['两条线都加上 100 Ω 驱动电阻和 100 fF 负载。长线的时间常数是 90 ps，半长线是 40 ps。现在只差 2.25 倍。',
        'Add a 100 Ω driver and 100 fF load to both. The two time constants are 90 and 40 ps. The delay ratio is now 2.25.','half','factor',{driver:100,load:100}],
    ],
  },
  clockslack:{
    setup:['A 在 0 ns 发射，B 的同一拍晚到 0.06 ns。B 要保持 0.10 ns，建立 0.12 ns。周期 1 ns。两条路径分别用 0.12 ns 和 1.02 ns。',
      'A launches at 0 ns. B sees that edge 0.06 ns later. Hold 0.10 ns, setup 0.12 ns, period 1 ns. Path delays are 0.12 and 1.02 ns.'],
    ask:['在上排标出快路径至少要用多少 ns，才能满足保持时间。','On the upper scale mark the minimum path delay that satisfies hold.'],
    lecture:[
      ['B 在 0.06 ns 收到时钟。再守住 0.10 ns，数据最早要到 0.16 ns 才能变。快路径在 0.12 ns 就可能变，抢早了 0.04 ns。',
        'B sees the edge at 0.06 ns. Hold for another 0.10 ns, through 0.16 ns. A change at 0.12 ns could arrive 0.04 ns too early.','review','holdSlack'],
      ['看下排。B 的下一拍在 1.06 ns，要提前 0.12 ns 稳定。期限是 0.94 ns，慢路径 1.02 ns 才到，晚了 0.08 ns。',
        'The next capture is at 1.06 ns. Allowing 0.12 ns of setup gives a 0.94 ns deadline. Settling at 1.02 ns misses it by 0.08 ns.','capture','setupSlack'],
      ['只把周期拉到 1.4 ns。下一沿向右移，建立余出 0.32 ns。上排那一拍没挪，保持仍差 0.04 ns。',
        'Stretch only the period to 1.4 ns. The next edge moves right and setup gains 0.32 ns of slack. The same-edge hold shortage is still 0.04 ns.','review','setupSlack',{period:1.4}],
      ['只把快路径延到 0.18 ns。保持现在余 0.02 ns。刚才的负数表示不能保证采对，并不等于每次都会出错。',
        'Delay just the fast path to 0.18 ns. Hold now has 0.02 ns to spare. Negative slack meant a lost guarantee, not a certain wrong bit.','review','holdSlack',{early:.18}],
    ],
  },
}
