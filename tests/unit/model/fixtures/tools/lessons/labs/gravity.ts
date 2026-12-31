import type {Example} from './cases.js'
export const examples:Record<string,Example>={
  compactstar:{lecture:[
    ['先取冷白矮星（white dwarf）。质量是太阳的 0.6 倍时，半径约 8658 km。沿曲线向右拖，半径往哪边变？','Start with a cold white dwarf. At 0.6 solar masses the radius is about 8658 km. Drag right. Which way does the radius go?','end','radius'],
    ['质量翻倍到 1.2 个太阳质量，半径反倒只剩约 3846 km。接近 1.44 时，这个近似走到了头。','Double the mass to 1.2 solar masses and the radius shrinks to about 3846 km. This approximation runs out near 1.44.','end','radius',{mass:1.2}],
    ['换中子星（neutron star）。横轴改看中心密度，纵轴是总质量。密度读数 1.5 时，总质量约 1.473 个太阳质量。','Switch to neutron stars. Now the axes show central density and total mass. At 1.5 density units the mass is about 1.473 solar masses.','end','mass',{star:1}],
    ['沿同一条状态方程走。在 3.18 附近，质量达到首峰 1.637 个太阳质量。','Keep the same equation of state. Mass reaches its first peak of 1.637 solar masses around 3.18 density units.','limit','mass',{density:6}],
    ['中心密度读数再增到 6，质量却降到 1.538。虚线是峰后的静态解，不能当成稳定恒星的演化路线。','At 6 density units, mass falls to 1.538. The dashed static solutions past the peak do not describe stable evolution.','end','mass'],
  ]},
  lastscatter:{lecture:[
    ['沿每条光路倒着看。今天收到的宇宙微波背景（CMB）来自整片天空，圆是最后散射球面的截线。','Trace each ray backward. Today’s cosmic microwave background arrives from across the sky. The circle cuts its last-scattering sphere.','middle','hot'],
    ['把观察者往右移，圆也跟着移。按红移 1090 算，今天的 2.725 K 对应当时约 2973 K。','Move the observer right. The circle follows. With redshift 1090, today’s 2.725 K corresponds to about 2973 K at emission.','end','now',{observer:.4}],
    ['单独看晚期膨胀。暗能量（dark energy）占 0.7，物质占 0.3。尺度因子到约 0.598 时，加速度过零。','For a separate late-time model use 0.7 dark energy and 0.3 matter. Acceleration changes sign at a scale factor near 0.598.','change','scale',{view:1}],
    ['固定今天的哈勃常数，把同样平坦的模型改成全是物质。尺度因子还在增大，斜率却一直在减小。','Keep today’s Hubble constant fixed but fill the flat model with matter only. Scale still grows while the slope keeps falling.','end','accel',{lambda:0}],
  ]},
  strain:{setup:['两臂各 4 km，应变振幅 10⁻²¹，偏振轴起初沿横臂。1 am 是 10⁻¹⁸ m。','Each arm is 4 km. Peak strain is 10⁻²¹ with the axis initially along X. 1 am = 10⁻¹⁸ m.'],
    ask:['正峰时，横臂比纵臂长多少？在尺上标出来。','At the positive crest, mark the X length minus the Y length.'],
    lecture:[
      ['横臂伸长 2 am，纵臂缩短 2 am，相减就是 4 am。干涉仪（interferometer）用本地激光测量这个差。','X gains 2 am, Y loses 2 am. Their difference is 4 am. An interferometer reads this using a local laser.','end','diff'],
      ['回到半个周期。100 Hz 的波过了 5 ms，两臂互换，相减变成 −4 am。','Return to half a cycle. After 5 ms at 100 Hz the changes swap and X minus Y becomes −4 am.','reverse','diff'],
      ['把偏振轴转到 45°。环里的点还在变形，两条臂长的一阶改变量却都为 0。','Turn polarization to 45°. The ring still distorts, but the first-order length changes of both arms vanish.','end','diff',{angle:45}],
    ]},
  lagrange:{lecture:[
    ['取地月近似，间距和角速度都记作 1。飞船在 L1 随双星转，共转系里它的加速度是 0。','Approximate Earth and Moon with unit separation and angular speed. At L1 the craft has zero acceleration in the rotating frame.','start','rotating'],
    ['换惯性系。实箭头指向质心，合引力加速度约 0.837，正好等于角速度的平方乘轨道半径。','In an inertial frame, the solid arrow points to the barycenter. Gravity gives about 0.837, angular speed squared times orbital radius.','end','gravity',{frame:1}],
    ['回共转系，起点往右移最近主星距离的 1%。转过 0.8 rad 后，离 L1 约 0.01034 个主星间距。','In the rotating frame, offset the start by 1% of the nearer distance to the right. After 0.8 rad the drift is about 0.01034 separations.','end','drift',{frame:0,offset:1}],
    ['再把起点移回 L1，让两颗星一样重。现在 L1 恰在质心，两股引力才正好抵消。','Return to L1 with equal masses. Now L1 sits at the barycenter, and the pulls cancel.','end','gravity',{mu:.5,offset:0}],
  ]},
}
