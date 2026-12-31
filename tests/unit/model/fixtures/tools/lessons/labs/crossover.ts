import type {Example} from './cases.js'
export const examples:Record<string,Example>={
  plasma:{lecture:[
    ['取电子数密度每立方米 10¹⁶ 个、热能 1 eV。走到 1 个德拜长度（Debye length），电势只剩裸电荷的 36.8%，球内净电荷还剩 73.6%。','Take 10¹⁶ electrons per cubic meter and 1 eV. At one Debye length, potential retains 36.8% of the bare value and enclosed net charge retains 73.6%.','debye','charge'],
    ['把球扩大到半径 0.1 mm。它纳入更多补偿电荷，净电荷降到约 61.1%。','Expand the probe to 0.1 mm. More compensating charge falls inside, leaving about 61.1% net charge.','end','charge'],
    ['单看一颗质子。磁场 10 mT，垂直初速 10 km/s，沿场初速 5 km/s。每绕 1 圈，它还会沿场走 32.8 mm。','Now follow a proton. At 10 mT with 10 km/s across and 5 km/s along the field, it advances 32.8 mm per turn.','turn','pitch',{kind:1}],
    ['只把沿场速度改成 0。端面上的圆半径仍是约 10.44 mm，侧面不再向前走。','Set only the axial speed to zero. The end view keeps its 10.44 mm radius but there is no advance.','end','radius',{along:0}],
  ]},
  channelvoltage:{setup:['膜电位从 −90 mV 开始。钾通道一直开，钠通道只开 5 ms。向外的正离子流记正。','Voltage starts at −90 mV. Potassium stays open. Sodium opens for 5 ms. Outward positive charge counts positive.'],
    ask:['钠通道关闭前，膜电位会到哪儿？在竖线上标出来。','Mark the membrane voltage immediately before sodium channels close.'],
    lecture:[
      ['钠离子向内、钾离子向外。5 ms 时，膜电位（membrane potential）约 0.79 mV，离钠的 50 mV 还很远。','Sodium enters and potassium leaves. At 5 ms the membrane is at about 0.79 mV, well short of sodium’s 50 mV.','close','voltage'],
      ['倒回刚打开的一刻。钠电流是 0.3 × (−90 − 50) = −42 µA/cm²，膜电位还来不及变。','At opening, sodium current is 0.3 × (−90 − 50) = −42 µA/cm². Voltage has not had time to change.','start','na'],
      ['如果两路一直开，电流相抵的电位是 (0.3 × 50 − 0.1 × 90) / 0.4 = 15 mV。','Held open, the two currents would cancel at (0.3 × 50 − 0.1 × 90) / 0.4 = 15 mV.','tau','asymptote'],
      ['钠通道关掉，再过 5 ms，钾离子继续外流，膜电位回落到约 −34.93 mV。','Five milliseconds after sodium closes, potassium still flows out. Voltage has fallen to about −34.93 mV.','end','voltage'],
    ]},
  seismic:{lecture:[
    ['从地表向下，偏离垂线 20°。P 波进入较慢的核心，入射角约 38.77°，折射角约 22.66°。','Launch 20° from the inward radius. At the slower core boundary, P incidence is about 38.77° and refraction about 22.66°.','core','j'],
    ['沿这条折线走到地表。台站和震源相隔约 172.21°，这就是简化模型算出的震中距。','Follow the bent ray to the surface. This simplified model gives an epicentral angle of about 172.21°.','end','distance'],
    ['方向不变，改发 S 波。液态核不能传递这种体剪切波，远端收不到这条直达波。','Keep the launch angle but send S. The liquid core cannot transmit a bulk shear wave. There is no direct arrival on this branch.','end','state',{shear:1}],
    ['假设核心能以 4 km/s 传 S 波，同样方向会在约 176.82° 外收到。用到站情况检验内部假设。','A hypothetical solid core carrying S at 4 km/s would yield an arrival about 176.82° away. Arrival patterns test the proposed interior.','end','distance',{layer:2}],
  ]},
  longrun:{lecture:[
    ['振子从 x=1、v=0 开始，步长取 0.8。第 1 步辛欧拉的能量比为 0.7696，RK4 约 0.99665。','Start an oscillator at x=1, v=0 with step 0.8. First-step energy ratios are 0.7696 for symplectic Euler and about 0.99665 for RK4.','first','rk'],
    ['用同一步长走 2000 步，RK4 只剩初始能量的约 0.12%。辛欧拉在蓝带里摆动，当前能量比约 1.116。','After 2000 equal steps RK4 retains about 0.12% of initial energy. Symplectic Euler oscillates within the blue band, now at about 1.116.','end','sym'],
    ['另看蒙特卡罗（Monte Carlo）抽样。2000 个点里有 1567 个落入四分之一圆，4 × 1567 / 2000 = 3.134。','Now switch to Monte Carlo. Of 2000 samples, 1567 land inside the quarter disk. Four times the hit rate gives 3.134.','end','estimate',{method:1}],
    ['只换种子，估计变成 3.096。样本数没变，理论标准误还在约 0.0367。','Change only the seed. The estimate becomes 3.096, but the same sample size gives the same theoretical SE near 0.0367.','end','se',{seed:43}],
  ]},
  uncertainty:{lecture:[
    ['量一块 100 × 50 mm 的板。尺子每次多读 1 mm。哪怕没有随机噪声，面积也会多出 101 × 51 − 100 × 50 = 151 mm²。','Measure a 100 × 50 mm board with a ruler reading 1 mm high. Even without noise, area would be high by 101 × 51 − 100 × 50 = 151 mm².','first','error'],
    ['各量 100 次，单次随机标准差 0.5 mm，均值的随机标准差降到 0.05 mm。面积偏差还在约 151.42 mm²。','At 100 repeats per side a single-reading SD of 0.5 mm falls to 0.05 mm for the mean. Area error still sits near 151.42 mm².','end','error'],
    ['用同一批读数，扣除已知偏差后，面积偏差降到约 0.36 mm²。共用校准仍贡献约 37.51 mm² 的标准不确定度。','Subtract the known bias from the same readings. Area error drops to about 0.36 mm². Shared calibration still contributes about 37.51 mm² of standard uncertainty.','end','shared',{correct:1}],
    ['假设两把尺的剩余校准误差独立，各为 0.25 mm 的标准不确定度。合成标准不确定度从约 37.93 降到 28.52 mm²。','With independent calibrations, each with 0.25 mm standard uncertainty, the combined uncertainty falls from about 37.93 to 28.52 mm².','end','combined',{independent:1}],
  ]},
}
