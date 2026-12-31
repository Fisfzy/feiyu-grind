import type {Example,Pair} from './cases.js'

export const subject:Pair=['模拟与数字电路','Analog and digital circuits']
export const examples:Record<string,Example>={
  cmosgate:{
    setup:['空载 CMOS 反相器接 3.3 V 电源。两管强度相同，阈值大小都是 0.65 V。输入从零升到 1.65 V。','An unloaded CMOS inverter runs on 3.3 V. The devices have equal drive strength and threshold magnitudes of 0.65 V. Sweep the input from zero to 1.65 V.'],
    ask:['输入为 1.65 V 时，输出是多少伏？','At an input of 1.65 V, what is the output voltage?'],
    lecture:[
      ['平衡点在 1.65 V。两管对称，上拉和下拉的电流正好相等。此时输出在两条电源轨之间，没法直接写成 0 或 1。','The output settles at 1.65 V. Symmetry makes the pull-up and pull-down currents equal there. Halfway between the rails, the output has no definite bit.','end','output'],
      ['从零再走一遍，这回一直扫到 3.3 V。现在上面的 p 管导通，把输出拉高。下面的 n 管截止，电源到地的通路断了。','Start over at zero and sweep all the way to 3.3 V. The upper pMOS pulls the output high. The lower nMOS is off, breaking the path to ground.','start','pmos',{level:100}],
      ['输入直接加在 n 管的栅源之间。刚到 0.65 V，按这里的模型，n 管电流仍为零。再升一点才开始导通。','The input is the nMOS gate-to-source voltage. At exactly 0.65 V this model still gives zero nMOS current. A further rise turns it on.','nEdge','nmos'],
      ['到 1.15 V，沿箭头看，电源到地有了通路。输出仍高达约 3.20 V，却已经有约 0.145 毫安流过两只管。','At 1.15 V follow the arrows from supply to ground. The output is still near 3.20 V, yet about 0.145 mA flows through both devices.','bridge','current'],
      ['回到实线上输入等于输出的点，记作 VM。两管都在饱和区，流过约 0.541 毫安。虚线把这段陡坡简化成了一步跳变。','At VM on the solid curve, input equals output. Both devices are in saturation, carrying about 0.541 mA. The dashed step simplifies this steep slope.','trip','vm'],
      ['再抬高输入，p 管的源栅电压反而变小。到 2.65 V 时，3.3 减 2.65 等于 0.65 V，p 管刚好截止。','Raising the input reduces the pMOS source-to-gate voltage. At 2.65 V in, subtracting from 3.3 V leaves 0.65 V. The pMOS just cuts off.','pEdge','pmos'],
      ['输入升到 3.3 V，n 管把输出拉到地。它仍然导通，稳态电流却为零。检查电源到地的路径就能看出原因。','At 3.3 V in, the nMOS pulls the output to ground. It is still on, yet the steady current is zero. Trace the supply path to see why.','end','current'],
      ['把输入放回 1.65 V，只把上拉强度加倍。翻转点右移到约 1.82 V。同样的输入，现在输出约 2.96 V。','Return to 1.65 V in and double only the pull-up strength. The trip point moves right to about 1.82 V. That same input now gives about 2.96 V out.','end','output',{level:50,beta:2}],
    ],
  },
  diodeload:{
    setup:['1 V 电源串联 1 kΩ 电阻和正向二极管。温度 300 K，反向饱和电流 1 pA，理想因子为 1。','A 1 V supply drives a 1 kΩ resistor and a forward diode in series. Use 300 K, a saturation current of 1 pA and ideality 1.'],
    ask:['这只二极管分到多少伏？','What voltage appears across the diode?'],
    lecture:[
      ['看两条线的交点。二极管分到约 0.517 V，电阻分到约 0.483 V。加起来正好是电源的 1 V。','At the intersection, the diode drops about 0.517 V and the resistor about 0.483 V. The two drops add to the 1 V supply.','end','vd'],
      ['把电源降到 0.5 V。蓝线的左端降到 0.5 毫安，橙色的二极管特性没变。交点仍有大约 45 微安流过。','Reduce the supply to 0.5 V. The blue line now starts at 0.5 mA, and the orange curve stays put. The intersection still gives about 45 microamps.','half','current'],
      ['回到 1 V。沿蓝线看，二极管分得越多，留给电阻的就越少。只有交点处，电阻和二极管要求的电流才相同。','Back at 1 V, the blue line slopes down. A larger diode drop leaves less voltage for the resistor. Only at the intersection do both components carry the same current.','end','vr'],
      ['保留这只电阻，把电源升到 5 V。超过 4.4 V 落在电阻上。电流达到约 4.426 毫安，二极管电压只升到了约 0.574 V。','Keep the resistor and raise the supply to 5 V. The resistor takes over 4.4 V. Current reaches about 4.426 mA, while the diode voltage rises only to about 0.574 V.','end','current',{supply:5}],
      ['电阻加倍到 2 千欧。蓝线变平，交点向左下移。电流约 2.222 毫安，二极管电压变成约 0.556 V。','Double the resistance to 2 kΩ. The blue line flattens. The intersection moves down and left to about 2.222 mA and 0.556 V.','end','vd',{r:2}],
      ['电阻调回 1 千欧，记住现在的交点。再看同一个电路换一只二极管会怎样。','Restore 1 kΩ and remember this point. Now try a different diode in the same circuit.','end','vd',{r:1}],
      ['把饱和电流换成 100 皮安。蓝线不动，橙线左移，二极管分到约 0.456 V。常用的 0.7 V 只是一种近似。','Raise the saturation current to 100 pA. The blue line stays fixed while the orange curve shifts left. The drop is now about 0.456 V. The familiar 0.7 V is an approximation.','end','vd',{isat:100}],
    ],
  },
  opamp:{
    setup:['理想同相运放接负反馈。Rf 为 20 kΩ，Rg 为 10 kΩ，输出限于 ±6 V。先把输入调到 3 V。','An ideal non-inverting op-amp has Rf = 20 kΩ, Rg = 10 kΩ and output limits of ±6 V. Set the input to 3 V.'],
    ask:['输入 3 V 时，输出能到多少伏？','At 3 V in, what voltage appears at the output?'],
    lecture:[
      ['输出停在 6 V。只套增益公式会算到 9 V。看曲线右边，斜线在这里已经转平。','The output stops at 6 V. The gain formula alone predicts 9 V. The curve has already flattened on the right.','end','output'],
      ['先退到输入 1 V。线性增益等于一加反馈电阻与接地电阻之比，算出三倍。输出 3 V。','Go back to 1 V in. The linear gain is one plus Rf over Rg. That gives a gain of three and an output of 3 V.','linear','gain'],
      ['看负端。输入电流为零，两只电阻通过相同电流。接地的 10 千欧分到三分之一的电压，送回 1 V，正好等于正端。','Follow the path to the − input. No current enters it, so both resistors carry the same current. The 10 kΩ leg gets a third of the output, returning 1 V to match the + input.','linear','minus'],
      ['往右到拐点。输入 2 V，输出刚好 6 V，分压得到 2 V。此时仍能用虚短。','At the knee, 2 V in gives exactly 6 V out. Feedback returns 2 V. The virtual short still holds here.','knee','error'],
      ['把输入再推到 3 V。输出不能再升，负端仍是 2 V，两输入端现在差了 1 V。','Raise the input to 3 V. The output cannot rise further, so the − input stays at 2 V. The inputs differ by 1 V.','end','error'],
      ['保持 3 V 输入，把反馈电阻减到 5 kΩ。线性增益变为 1.5，输出 4.5 V，负端重新跟上了。','Keep 3 V in and reduce Rf to 5 kΩ. The linear gain falls to 1.5. With 4.5 V out, the − input catches up again.','end','gain',{rf:5}],
      ['把反馈电阻恢复到 20 kΩ，输入换成负 3 V。这次输出卡在负 6 V。分压支路的电流也换了方向。','Restore Rf to 20 kΩ and set the input to −3 V. The output clips at −6 V and the divider current reverses.','end','output',{rf:20,vin:-3}],
    ],
  },
}
