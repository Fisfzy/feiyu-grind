import type {Example} from './cases.js'
export const examples:Record<string,Example>={
  bandflow:{lecture:[
    ['价带 12 个位置全坐满，同时移过 30°。每一项都能找到正好抵消它的另一项，合电流为 0。','All 12 valence states shift by 30°. Every contribution has a cancelling partner. The net current is zero.','end','flow'],
    ['只在中间放 5 个电子，给同样的冲量，按图中单位合起来约为 1.866。','Occupy the central five states. The same kick now gives about 1.866 in the indicated units.','end','flow',{states:0}],
    ['再看总共 12 个电子的情况。这次带边的一个从价带移到导带，留下一个空位。','Return to 12 electrons. Promote the one at the band edge across the gap. It leaves a vacancy.','start','conduction',{states:2}],
    ['相移 30° 后，空出来的位置少了 0.5，导带又贡献负 0.5。合起来为负 1。','After 30°, removing a contribution of 0.5 and adding −0.5 gives −1 in total.','end','flow'],
  ]},
  junction:{lecture:[
    ['300 K 时给 PN 结加 0.1 V 正向偏压。取反向饱和电流 1 nA，理想电流约 46.85 nA。','At 300 K apply 0.1 V forward bias. For a saturation current of 1 nA the ideal current is about 46.85 nA.','start','diodeI'],
    ['看 P 侧。右边电子向左补了一格，空位就向右移了一格，下面的离子没动。','On the P side, an electron filled a site to its left. The vacancy shifted right. The ions stayed fixed.','hop','diodeI'],
    ['改成负 0.1 V，净输运方向反过来，电流约负 0.979 nA。图上只比方向。','At −0.1 V the net direction reverses. Current is about −0.979 nA. Hops compare direction only.','mid','diodeI',{bias:-.1}],
    ['换到长沟道 nMOS。栅压 3 V，阈值 1 V。漏压升到 2 V，漏端的反型电荷趋近 0。','Switch to a long-channel nMOS. Gate at 3 V and threshold at 1 V give pinch-off at 2 V drain voltage.','pinch','regime',{device:1}],
    ['漏压再升到 4 V，漏电流仍约为 2 mA。夹断不等于断路。','Raise the drain to 4 V. Current stays at 2 mA. Pinch-off still allows current.','end','drainI'],
    ['把栅压降到 0.5 V，低于阈值。这个理想模型才给出截止。','Lower the gate to 0.5 V, below threshold. Now the ideal device is off.','end','drainI',{gate:.5}],
  ]},
  hrtrack:{lecture:[
    ['从星龄 2 亿年开始。初始质量为太阳的 1 倍，模型光度约为太阳的 0.72 倍。','Start at an age of 200 million years. The one-solar-mass model shines at about 0.72 solar luminosities.','start','luminosity'],
    ['沿着轨迹走。赫罗图越靠右温度越低，越向上光度越高。','Follow the track. Right means cooler and up means more luminous.','one','temperature'],
    ['半径涨到太阳的 3 倍时，模型星龄约 117.28 亿年。用这个大小当共同的比较点。','At three solar radii this track is about 11.728 billion years old. Use this radius as a common milestone.','giant','age'],
    ['选太阳质量的 1.7 倍。2 亿年时，燃料多了些，光度却已经达到太阳的约 8.74 倍。','Choose 1.7 solar masses. There is more fuel but luminosity at 200 Myr is already about 8.74 times solar.','start','luminosity',{track:3}],
    ['这次长到相同大小，星龄只有约 18.34 亿年。我们比的是到达同一个半径的年龄。','This track reaches the same size at about 1.834 billion years. We are comparing age at a fixed radius.','giant','age'],
  ]},
  rotationdata:{
    setup:['NGC 3198 在 11.04 kpc 处的圆速度为 155 km/s。沿半径向外走到 44.08 kpc。','NGC 3198 has a circular speed of 155 km/s at 11.04 kpc. Go out to 44.08 kpc.'],
    ask:['猜最外面的观测速度，在右边标出来。','Mark the speed you expect at the outer measurement.'],
    lecture:[
      ['最外点测到 149 km/s，表列随机误差为 3 km/s。若固定中心质量，从内侧那点外推，只有约 77.57 km/s。','The outer observation is 149 km/s with random uncertainty 3 km/s. A point mass anchored at the inner site gives only 77.57 km/s.','end','observed'],
      ['质光比取 0.5，星盘和气体的贡献合起来约 64.71 km/s。','For a mass-to-light ratio of 0.5, the disk and gas together give about 64.71 km/s.','end','visible'],
      ['试一个延伸到外圈的球形晕，远端速度 135 km/s，核心尺度 5 kpc。合速度约 148.93 km/s。','Try a spherical halo with outer speed 135 km/s and core scale 5 kpc. The combined speed is about 148.93 km/s.','end','model',{flat:135}],
      ['再看回 11.04 kpc。一个外侧点贴得近，不能代替逐点检验。','Look back at 11.04 kpc. Matching one outer site does not settle the other measurements.','reference','model'],
    ]},
  expanding:{lecture:[
    ['以 C 为原点。此时 E 在右边 10 Mpc，另取一束初始波长 500 nm 的光。','Use C as origin. E is 10 Mpc to the right. Separately, start with a wavelength of 500 nm.','start','separation'],
    ['所有间距加倍，E 到 C 变为 20 Mpc。光的波长变为 1000 nm。红移 z 等于 1。','All separations double. E is now 20 Mpc from C. Wavelength doubles to 1000 nm, giving redshift 1.','end','lambda'],
    ['取膨胀率每 Mpc 70 km/s，E 相对 C 的退行速度是 1400 km/s。','At 70 km/s per Mpc, E recedes from C at 1400 km/s.','end','speed'],
    ['改以 A 为原点。同一个 E 离它 40 Mpc，速度 2800 km/s。两组速度除以各自的距离，得到的数相同。','Switch to A. The same E lies 40 Mpc away and recedes at 2800 km/s. Dividing speed by distance gives the same result.','end','speed',{origin:0}],
  ]},
}
