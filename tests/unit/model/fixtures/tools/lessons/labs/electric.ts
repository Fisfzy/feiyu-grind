import type {Example} from './cases.js'
export const examples:Record<string,Example>={
  rcflow:{lecture:[
    ['电容器（capacitor）起初没电。10 V 全落在 1 kΩ 电阻上，电流从 10 mA 开始。','The capacitor starts uncharged. All 10 V appear across 1 kΩ, so current starts at 10 mA.','switch','i'],
    ['电容是 1000 µF，乘上电阻得到时间常数（time constant）1 s。这时电容上约有 6.32 V，电阻上只剩 3.68 V。','The capacitance is 1000 µF. Multiplying by R gives a time constant of 1 s. The capacitor now has 6.32 V, leaving 3.68 V on R.','tau','v'],
    ['6 s 后只剩约 0.025 mA。电荷越积越多，继续推动它的电压差越小。','At 6 s about 0.025 mA remains. As charge accumulates the driving voltage difference shrinks.','late','i'],
    ['让同一只电容从 10 V 开始放电。1 s 后还剩 3.68 V，电流反向，所以是负的。','Now discharge the same capacitor from 10 V. After 1 s it holds 3.68 V. Current reversed, hence the minus sign.','tau','i',{mode:1}],
  ]},
  rlcprobe:{lecture:[
    ['串联 RLC 接上 100 Hz 交流电。电源刚好处在 10 V 的峰顶，电流只有 0.0435 A。','At 100 Hz in the series RLC circuit, source voltage is at its 10 V peak. Current is only 0.0435 A.','voltage','i'],
    ['再过约 2.17 ms，电流才到 0.208 A。这段相位差（phase difference）约 78°。','About 2.17 ms later current peaks at 0.208 A. That delay corresponds to a phase difference of about 78°.','current','phase'],
    ['只把频率调到约 50.33 Hz，两个峰重合了。线圈和电容的电压相互抵消，这就是串联谐振（resonance）。','Change only the frequency to about 50.33 Hz. The peaks align as the inductor and capacitor voltages cancel at series resonance.','cycle','peak',{hertz:1/(2*Math.PI*Math.sqrt(.1*.0001))}],
  ]},
  currentprobe:{
    setup:['12 V 电源串联 4 Ω 和 8 Ω 两只电阻。电流表（ammeter）先串在回路里，可以换位置。','A 12 V source feeds 4 Ω and 8 Ω in series. Start with the ammeter in series and move it around the loop.'],
    ask:['经过两只电阻再回到电源时，电流表会读几 A？','Mark the current returning to the source after both resistors.'],
    lecture:[
      ['两只串联，总电阻是 12 Ω。12 V 除以 12 Ω，返回电源的电流是 1 A。','Total series resistance is 12 Ω. Divide 12 V by 12 Ω. The return current is 1 A.',undefined,'meter'],
      ['把电流表移回第 1 只电阻处，仍是 1 A。电阻发热消耗了电能，电荷仍沿回路流动。','Move the meter to the first resistor. Still 1 A. Electrical energy becomes heat while charge flows around the loop.','one','meter'],
      ['只把接法改成并联。4 Ω 这一路分到 12 V，流过 3 A。','Reconnect in parallel. The 4 Ω branch gets 12 V and carries 3 A.','one','meter',{parallel:1}],
      ['8 Ω 这一路流过 1.5 A。两路会在结点（junction）汇合。','The 8 Ω branch carries 1.5 A. Both branches meet at the junction.','two','meter'],
      ['回路读到 3 加 1.5，刚好 4.5 A。试着点一下其中一只电阻，断开那一路。','The return reads 3 plus 1.5, or 4.5 A. Tap either resistor to open that branch.','return','meter'],
    ],
  },
  gaussball:{lecture:[
    ['2 个 1 nC 的正电荷各距中点 1 m。这里的电场（electric field）向左、向右各 9 N/C，合起来是 0。','Two positive 1 nC charges sit 1 m from the center. Each produces 9 N/C there in opposite directions. The net field is zero.','start','field'],
    ['电势（electric potential）按正负相加。取无穷远为 0，中点是 9 加 9，得到 18 V。','Potential adds as a scalar. With zero at infinity, the midpoint has 9 plus 9, or 18 V.','end','potential'],
    ['把右边换成 −1 nC。电势现在为 0，两个电场却一起指向右，合起来是 18 N/C。','Change the right charge to −1 nC. Potential vanishes but both fields point right, totaling 18 N/C.','end','field',{q2:-1}],
    ['把高斯面（Gaussian surface）移到左边，只包住正电荷。净电通量变了，中点的读数没变。','Shift the Gaussian surface left and enclose only the positive charge. Net flux changes while midpoint readings stay put.','end','flux',{center:-1,radius:.7}],
  ]},
}
