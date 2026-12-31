import type {Example} from './cases.js'
export const examples:Record<string,Example>={
  heatkernel:{lecture:[
    ['在无限长的细杆原点放入 1 J，热扩散率取 1 m²/s。刚放入时，2 m 处还没有热量。','Release 1 J at the origin of an infinite rod with diffusivity 1 m²/s. At that instant the probe 2 m away has no heat.','start','total'],
    ['只过 0.01 秒，曲线看起来还贴着地面，探针却读到约 1.05 × 10⁻⁴³ J/m。经典热方程在这里已经给出正值。','At just 0.01 s the graph looks flat there, yet the probe reads about 1.05 × 10⁻⁴³ J/m. The classical heat equation already gives a positive value.','early','density'],
    ['过 1 秒，这里约有 0.104 J/m。纵轴按当下的中心高度换算，热量总和仍是 1 J。','At 1 s the probe reads about 0.104 J/m. The plot rescales to the current center height. Total heat remains 1 J.','watch','ratio'],
    ['到 2 秒，这个位置才最热。刚有变化和达到峰值，差别就在这儿。','The probe itself peaks at 2 s. Peak time and onset differ.','end','density'],
  ]},
  membrane:{lecture:[
    ['正方形四边固定，最高处是 0.25。静止时，中心沿一个方向往上弯，沿另一个方向往下弯，高度是 0。','The fixed edges reach 0.25. At rest the surface bends opposite ways at the center, where its height is zero.','crest','z'],
    ['只给内部一个向上的初速度。过 1/4 周期，中心到 0.5，比四周都高。','Give the interior an initial upward velocity. A quarter period later the center reaches 0.5, above every edge.','crest','z',{wave:1}],
    ['再过 1/4 周期又回到原来的形状，这次它还在动。调和函数的最大值原理限制的是静止解。','Another quarter period restores the shape, yet the surface is moving. The harmonic maximum principle concerns the static solution.','zero','center'],
    ['现在中心到 −0.5。沿横向拖一拖探针，看看两端的边界。','Now the center reaches −0.5. Drag the probe horizontally to inspect both ends.','low','center'],
  ]},
  phaseplane:{lecture:[
    ['把猎物和捕食者的平衡数量都记成 1。从 (1.6, 1) 开始，猎物暂时不变，捕食者先增加。','Scale both equilibrium populations to 1. At (1.6, 1), prey are momentarily steady and predators increase.','start','rate'],
    ['绕过一圈，轨迹还在同一条等值线上，没被中间的点吸走。','After one circuit the path still follows the same contour. The center did not pull it in.','end','orbit'],
    ['换到双稳态，起点没动，这次轨迹靠近 (2, 1)。','Switch to bistability with the same start. Now the path approaches (2, 1).','end','x',{double:1}],
    ['把起点移到 (0.8, 1)。隔着 x = 1 这条线，终点改到 (0, 1) 附近。','Move the start to (0.8, 1). Across x = 1 the path now approaches (0, 1).','end','x',{x:.8}],
  ]},
  logistic:{setup:['蓝点和虚线的起点只差 0.000001。两边每次都把上一步的结果代回同一个式子。','Two starts differ by 0.000001. Both use the previous value in the same rule.'],ask:['从 0.2 开始，乘上 0.8 再乘 3.9。请在尺上标出下一步。','Start at 0.2. Multiply by 0.8 and then 3.9. Mark the next value.'],lecture:[
    ['第一次得到 0.624。橙色虚线从 0.200001 开始，两点几乎重合。','The first result is 0.624. The dashed line started at 0.200001. They almost coincide.','once','x'],
    ['一直把结果代回去。第 48 次，两条线已经相差约 0.098。重播时每一步还会回到原处。','Feed the result back each time. At step 48 the gap is about 0.098. Replay follows the same paths.','end','diff'],
    ['把参数改成 3.2。这两条线都收拢到高低交替的两个位置，下图这一列也分成两支。','Set the parameter to 3.2. Both paths approach the same alternating pair. The lower column splits in two.','end','x',{r:3.2}],
  ]},
  fractal:{lecture:[
    ['把三角形分成 4 份，拿掉中间那份。边长减半，还剩 3 份。','Cut the triangle into four and remove the middle. Three copies of half the side length remain.','event','count'],
    ['重复 5 遍，留下 243 块。无限重复时，放大 2 倍得到 3 份，所以维数约是 1.585。','Five rounds leave 243 copies. In the limit a factor of two gives three copies, so the dimension is about 1.585.','end','dim'],
    ['换一种构造。复数从 0 开始，每次平方再加 (0.5, 0.5)。第 5 次跑出半径 2 的圈，能确认这个参数在集合外。','Use another construction. Square zero, add (0.5, 0.5), and repeat. Escape on step 5 puts this parameter outside the set.','event','escape',{mode:1}],
    ['把参数换到 (−0.75, 0.1)。算完 32 步还在圈里，再加 1 步试试。','Move to (−0.75, 0.1). Still inside after 32 steps. Try one more.','end','escape',{real:-.75,imag:.1}],
    ['第 33 步才出去。只看前 32 步，证据还不够。','It escapes at step 33. The first 32 steps alone were inconclusive.','end','escape',{iter:33}],
  ]},
}
