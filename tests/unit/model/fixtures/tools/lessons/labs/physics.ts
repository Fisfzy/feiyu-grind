import type { Example, Pair } from './cases.js'

export const subject: Pair = ['物理实验','Physics']
export const examples: Record<string,Example> = {
  heat:{setup:['两杯水用能传热的隔板隔开，不混合，也不向外散热。','A conducting wall separates two samples of water. There is no mixing or heat loss.'],p:{hot:80,cold:20,mass:300},ask:['隔板只传热，两边最后会到几度？','Heat crosses the wall. Mark the final temperature.'],lecture:[
    ['左边 300 g 降了 24 °C，右边 200 g 升了 36 °C。两边交换的热量相同。','300 g cools by 24 °C while 200 g warms by 36 °C. The heat exchanged is equal.',undefined,'hot'],
    ['把这次传热放回曲线上。左边每降 2 °C，右边就升 3 °C，最后两条线都接近 56 °C。','For each 2 °C lost on the left, the right gains 3 °C. Both approach 56 °C.','equilibrium','trace']]},
  buoyancy:{setup:['把木块完全按进水里。以水面为 0 cm，看木块中心。','Submerge the block. Use the surface as 0 cm and follow the centre.'],ask:['按到水下再松手，物块中心最后停在哪儿？','Where will the centre settle?'],lecture:[
    ['物块排开的水有 0.6 kg 时，水就能托住它了。','Displacing 0.6 kg of water balances its weight.',undefined,'balance'],
    ['露出水面以后，排开的水变少。看浮力曲线从哪儿开始下降。','Less water is displaced as it emerges. Find where the lift starts to fall.','end','trace']]},
  projectile:{setup:['球从高处斜向上飞出，地面水平，忽略空气阻力。','A ball leaves a platform at an upward angle. Assume level ground and no drag.'],ask:['小球第一次落地，离起点正下方多远？','Mark the first landing point.'],lecture:[
    ['水平方向没有阻力。球下落时还在向前走。','Without drag, the ball keeps moving forward on its way down.',undefined,'x'],
    ['回到最高点，向上的速度降到 0，向右的箭头还在。','At the top only the vertical component reaches zero. The right arrow remains.','apex','vy']]},
  spring:{setup:['弹簧左端固定，木块在光滑水平面上。原长的位置是 0 m。','The spring is fixed on the left. The track is frictionless. The natural length marks 0 m.'],ask:['拉到右边再松手，木块在哪里跑得最快？','Mark where the block is fastest after release.'],lecture:[
    ['回到中间时弹力刚好变成 0，木块还在往左走。','The force vanishes at the centre, but the block is still moving left.','equilibrium','v'],
    ['到左端速度才降为 0。看力和速度分别什么时候过零。','At the left end the velocity reaches zero. Compare its timing with the force.','compressed','trace']]},
  pressure:{setup:['探头从海面开始往下放。表压只量海水多压了多少。','Lower the probe from the sea surface. Measure the added pressure of the water.'],p:{depth:3,gravity:10,fluid:1030},ask:['海水里下潜到 3 m，表压是多少？','Mark the gauge pressure at 3 m in seawater.'],lecture:[
    ['每平方米上方有 3 立方米海水，重 30900 N。所以表压是 30.9 kPa。','A 3 m column over 1 m² weighs 30900 N, giving 30.9 kPa of gauge pressure.',undefined,'gauge'],
    ['绝对压强还要加上液面的大气压。','Absolute pressure also includes atmospheric pressure.','target','absolute']]},
  phase:{setup:['给一杯纯冰持续加热，外界是标准大气压。','Heat pure ice at constant power under standard atmospheric pressure.'],ask:['从 −20 °C 开始加热，冰熔化一半时是几度？','Starting at −20 °C, what is the temperature when half the ice melts?'],lecture:[
    ['横线还在向右走。这段能量让 100 g 冰变成水，温度停在 0 °C。','The line extends to the right. The energy melts 100 g while the temperature stays at 0 °C.',undefined,'temperature'],
    ['再看沸腾。水变成蒸气时，曲线又平了。','The curve flattens again as liquid turns to vapour.','boiling','water']]},
  gas:{p:{temperature:300,volume:8},lecture:[
    ['把 0.2 mol 气体封在 8 L 的气缸里。温度保持 300 K，先记下曲线上的起点。','Seal 0.2 mol of gas in 8 L at 300 K. Locate the starting point on the curve.',undefined,'pressure'],
    ['把体积压到 4 L，温度仍是 300 K。图上的点往左上方走，绝对压强从 62.36 kPa 加倍到 124.72 kPa。','Now compress it to 4 L at the same temperature. The point moves up and left. Absolute pressure doubles from 62.36 to 124.72 kPa.',undefined,'pressure',{volume:4}]]},
  motion:{setup:['以出发点为 0 m，向右为正。小车的初速度朝左。','Set the start to 0 m, positive right. The initial velocity points left.'],ask:['向左出发，向右加速。6 s 后车在哪里？','It starts left and accelerates right. Where is it at 6 s?'],lecture:[
    ['前 2 s 向左走 4 m，接着向右走 16 m，停表时离起点向右 12 m。','It travels 4 m left and 16 m right, ending 12 m to the right of the start.',undefined,'x'],
    ['算路程时把两段都加上，一共走了 20 m。','The distance adds both legs, giving 20 m.','end','distance']]},
  force:{setup:['一个箱子放在水平面上。保持水平推力不变，推 3 s。','Push a box on a level surface for 3 seconds with a constant horizontal force.'],p:{mass:2,force:10,friction:.25,gravity:10},ask:['箱子从静止开始推，3 s 后有多快？','Push the box from rest. How fast after 3 s?'],lecture:[
    ['推力 10 N，摩擦力 5 N。剩下的 5 N 让 2 kg 的箱子每秒加快 2.5 m/s。','The push is 10 N and friction 5 N. The net 5 N adds 2.5 m/s each second.',undefined,'v'],
    ['速度图上，每过 1 s 就升高同样的一截。','The velocity rises by equal amounts each second.','end','trace']]},
  collision:{setup:['两辆小车在直轨上正碰。向右为正，碰撞很快，忽略外力冲量。','Two carts collide on a straight track. Right is positive. Ignore external impulse.'],ask:['甲撞上静止的乙。碰完那一刻，甲往哪边走，有多快？','A hits stationary B. Mark A’s signed velocity just after impact.'],lecture:[
    ['甲向左弹回，乙向右走。把两辆车的动量带上方向相加。','A rebounds left and B travels right. Keep the signs when adding their momenta.',undefined,'v1'],
    ['把画面拨回碰前。两车总动量相同，动能条的长度却有变化。','Rewind to before impact. Total momentum is unchanged, but kinetic energy changes.','before','momentum']]},
  incline:{p:{angle:30,friction:0.2,mass:1,gravity:10},lecture:[
    ['斜面倾角 30°，摩擦系数 0.2，g 取 10 m/s²。1 kg 的木块从静止滑 1 s，记住它停表时的位置。','On a 30° slope with friction coefficient 0.2, use g = 10 m/s². Watch where a 1 kg block is 1 s after release.',1,'a'],
    ['只把质量改成 5 kg。沿坡的重力分量和摩擦力都变成原来的 5 倍，加速度没变，1 s 后还是同一位置。','Change only the mass to 5 kg. Both the downhill pull and friction scale by 5. Acceleration stays the same, so the block reaches the same point after 1 s.',1,'a',{mass:5}],
    ['这次保留 5 kg，去掉摩擦。加速度变成 5 m/s²，同样 1 s，木块滑到了斜面的中点。','Keep the 5 kg block but remove friction. It now accelerates at 5 m/s², reaching the midpoint of the ramp in the same second.',1,'a',{friction:0}]]},
  pendulum:{lecture:[['到最低点时，摆球正好从右往左穿过去。','At the lowest point the bob is passing from right to left.','bottom','speed'],['到左端它才停下来，再往回摆。','At the far end it stops and reverses.','opposite','speed']]},
  circular:{lecture:[['看切线箭头。它转了 90°，长度没变。','The tangent arrow turns 90° without changing length.','quarter','speed'],['要让速度不断转向，加速度始终指向圆心。','The acceleration that turns the velocity points inward.','half','a']]},
  pulley:{lecture:[['左边向下加速，绳子向上拉的力比左边的重量小。','The left mass accelerates down, so tension is less than its weight.','half','tension'],['同一根轻绳拉右边，张力却大于右边的重量。','The same tension exceeds the weight on the right.','end','tension']]},
  lever:{p:{left:4,right:2,arm:1.5,gravity:10},lecture:[
    ['从水平位置松手，g 取 10 N/kg。左边 4 kg 挂在 1.5 m 处，起初的力矩是 60 N·m，大于右边 2 kg 挂在 2 m 处的 40 N·m。','Release the level bar with g = 10 N/kg. The 4 kg mass at 1.5 m starts with 60 N·m, more than the 40 N·m from 2 kg at 2 m.',0,'left'],
    ['只把左边的挂点移到距支点 1 m 处。两边各是 40 N·m，松手后杆不转。','Move the left mass to 1 m from the pivot. Both torques have magnitude 40 N·m and the bar stays level.','end','net',{arm:1}],
    ['再移到 0.5 m 处。左边仍然更重，力臂却太短了，下沉的是右边。','Move it to 0.5 m. The left mass is still heavier, but its lever arm is too short. The right side drops.','end','net',{arm:0.5}]]},
  orbit:{p:{height:400},lecture:[
    ['先看离地 400 km 的圆轨道。速度沿切线，引力指向地心，速度方向不断改变。','Start with a circular orbit 400 km up. Velocity is tangent to the path. Gravity points inward and turns it.','quarter','speed'],
    ['卫星回到出发点，轨道周期约为 92.41 min。','Back at the starting point, the satellite has taken about 92.41 min for one orbit.','cycle','period'],
    ['换成离地 2000 km 的圆轨道。路更长，绕行速度也更小，一圈要约 127.04 min。','Compare a circular orbit at 2000 km. The path is longer and the orbital speed lower, so a lap takes about 127.04 min.','cycle','period',{height:2000}]]},
  wave:{lecture:[['看红结下方的 2 m 刻度。此刻绳结刚好在波峰。','Look beneath the knot at 2 m. It is at a crest now.','crest','shift'],['波峰往右去了，绳结回到中线，横坐标还是 2 m。','The crest moves right. The knot returns to the midline, still at 2 m.','quarter','shift']]},
  sound:{lecture:[['盯住一个红点。密部往前走，它只在原来的位置附近来回振动。','Follow one red point. A compression travels past while the particle oscillates near home.','dense','shift'],
    ['在密部中心，红点经过原位。再过 ¼ 周期，红点向右移到最远处。','The red dot passes its home position at peak compression. It moves farthest right a quarter-cycle later.','right','shift'],
    ['过完 1 个周期，红点又回到虚线。','One cycle after peak compression, the dot returns to the dashed line.','cycle','trace']]},
  interference:{setup:['两列正弦波同向传播，频率和波长也相同。','Two sinusoids travel in the same direction at the same frequency and wavelength.'],ask:['两列波相差 90°，叠加后振幅是多少？','The waves differ by 90°. Mark the combined amplitude.'],lecture:[
    ['两列波各有 2.5 cm 振幅，波峰没同时到。合振幅小于 5 cm。','Each amplitude is 2.5 cm. Their peaks do not coincide, so the result is below 5 cm.',undefined,'amplitude'],
    ['在同一个位置看，前两条线的位移相加，才是第 3 条线的位移。','At the same position, add both displacements to obtain the third trace.',4,'trace']]},
  induction:{lecture:[['磁通量达到最大时，曲线的切线水平，感应电动势为 0。','At maximum flux the slope is zero. There is no induced emf.','initial','emf'],['磁通量经过 0，变化最快，电动势的绝对值最大。','At zero flux the curve is steepest and the emf magnitude peaks.','quarter','emf']]},
  field:{p:{source:2,radius:0.5,probe:1},lecture:[
    ['正电荷 Q 的右侧 0.5 m 处放一个 +1 nC 的试探电荷。上面的电场箭头和下面的受力箭头都朝右。','Place a +1 nC test charge 0.5 m to the right of positive Q. The field arrow above and force arrow below both point right.',undefined,'field'],
    ['位置不动，只把试探电荷换成 −1 nC。下面的力掉头了，上面的电场仍由 Q 决定，大小和方向都没变。','Leave it in place and change only the probe to −1 nC. The lower force arrow reverses. The upper field arrow still depends on Q and stays unchanged.',undefined,'field',{probe:-1}]]},
  magnetic:{p:{speed:150,field:1},lecture:[
    ['质子以 150 km/s 向上进入磁场。看起点，磁力 F 向右，和速度 v 垂直。','A proton enters the field at 150 km/s pointing up. At the start the force F points right, perpendicular to the velocity v.',0,'force'],
    ['走过 ¼ 圈，速度朝右，磁力朝下。力始终垂直于速度，没给质子增加动能。','A quarter turn later, velocity points right and force points down. The perpendicular force adds no kinetic energy.','quarter','force'],
    ['半圈后，速度箭头从向上变成向下，长度没变。速率仍是 150 km/s。','After half a turn the velocity arrow points down instead of up. Its length is unchanged and the speed is still 150 km/s.','half','force']]},
  lens:{p:{distance:30,focal:10},lecture:[
    ['焦距是 10 cm。小旗放在镜前 30 cm 处，两条实际光线在镜后 15 cm 处相交，光屏能接到倒立的实像。','The lens has a focal length of 10 cm. With the flag 30 cm in front, the rays meet 15 cm behind it. A screen there catches an inverted real image.',undefined,'image'],
    ['把旗移到焦点，物距正好是 10 cm。两条出射光线平行，再远的光屏也接不到清晰的像。','Move the flag to the focus, 10 cm away. The emerging rays are parallel. No finite screen distance brings them to a focus.',undefined,'image',{distance:10}],
    ['再移到 6 cm 处。实际光线散开了，只有往回延长的虚线相交，所以看到的是正立的虚像。','Move closer to 6 cm. The rays spread out. Only their dashed backward extensions meet, forming an upright virtual image.',undefined,'image',{distance:6}]]},
  photoelectric:{p:{wavelength:620,work:2.3,flux:1},lecture:[
    ['先用 620 nm 的光。每个光子只有约 2 eV，低于金属的逸出功 2.3 eV，打不出电子。','At 620 nm each photon carries about 2 eV. This is below the 2.3 eV work function, so no electrons escape.',undefined,'photon'],
    ['只把光子通量加倍。每秒来的光子多了，每个光子的能量没变，仍然没有电子逸出。','Double only the photon flux. More photons arrive each second but each has the same energy. Still no emission.',undefined,'photon',{flux:2}],
    ['保持现在的通量，把波长缩到 400 nm。每个光子约有 3.1 eV，扣掉逸出功，电子最多还能带走约 0.8 eV。','Keep that flux and shorten the wavelength to 400 nm. Each photon now carries about 3.1 eV. After paying the work function, an electron can leave with up to 0.8 eV.',undefined,'kinetic',{wavelength:400}]]},
}
