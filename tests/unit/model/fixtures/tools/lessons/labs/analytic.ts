import type {Example} from './cases.js'
export const examples:Record<string,Example>={
  conformal:{lecture:[
    ['在 (1, 0.5) 附近把复数平方。步长 1 时，往右一步的差商是 (3, 1)，往上一步是 (2, 2)。','Square complex numbers near (1, 0.5). At step 1 the right quotient is (3, 1), and the upward quotient is (2, 2).','start','gap'],
    ['步长缩到 0.01，两个差商只差约 0.01414。展开平方，差商总是 2z 加上增量，任何方向都会趋向 (2, 1)。','At step 0.01 their gap is about 0.01414. Expanding the square gives 2z plus the increment, so every direction tends to (2, 1).','small','gap'],
    ['把点拖到原点。导数变成 0，射线的夹角会加倍。可导也有不保角的地方。','Move to zero. The derivative vanishes and angles between rays double. Differentiability alone does not guarantee angle preservation.','end','right',{x:0,y:0}],
    ['现在只把纵坐标加倍。它作为实平面变换很平滑，可两个方向的复差商一直是 1 和 2，合不到一起。','Now simply double the vertical coordinate. This smooth real map keeps the two complex quotients at 1 and 2. They cannot agree.','end','gap',{stretch:1}],
  ]},
  contour:{lecture:[
    ['从 −1 和 1 各牵一根线到蓝点。逆时针走半圈，左边那根也转了半圈。','Join both poles to the blue point. Halfway around, the left spoke has also turned half a revolution.','half','left'],
    ['闭合时，左边转了 1 圈，右边净转数是 0。左边的留数为 1，积分就是 2πi。','On closure the left spoke made one turn and the right made zero net turns. The left residue is 1, giving 2πi.','end','sum'],
    ['把半径改成 1.5，两个转数仍是 1 和 0。圆变大了，积分没变。','At radius 1.5 the turns remain 1 and 0. A larger circle gives the same integral.','end','sum',{radius:1.5}],
    ['半径恰好是 2 时，圆穿过右极点。这里的普通围道积分没有定义。','At exactly 2 the circle hits the right pole. The ordinary contour integral does not exist.','end','sum',{radius:2}],
    ['扩大到 2.5，两根线各转 1 圈。右边的留数是 −1，合起来正好抵消。','At 2.5 each spoke makes one turn. The right residue is −1 and they cancel.','end','sum',{radius:2.5}],
  ]},
  hilbert:{lecture:[
    ['取两条长度为 1 的正弦做基函数。下图的 f 用第一条的 3 倍加第二条的 4 倍组成。投到第一条上，余项长度是 4。','Take two unit sine functions. Below, f is three times the first plus four times the second. Project onto the first and the residual norm is 4.','start','error'],
    ['投到第二条，系数变成 4。上面两条的内积是 0，距离平方是 1 加 1。','Project onto the second and the coefficient becomes 4. The two upper functions are orthogonal, so their squared distance is 1 plus 1.','two','distance'],
    ['换到第 6 条，投影为 0。任意两个不同序号的距离都是 √2，所以从这些单位向量里挑不出收敛子列。','At mode 6 the projection is zero. Every distinct pair lies √2 apart, ruling out a convergent subsequence of these unit vectors.','end','coeff'],
  ]},
  geodesic:{lecture:[
    ['从北纬 45° 出发，到同纬度、经度差 90° 的地方。左边经纬图上，虚线沿水平方向走。','Start at 45° north and cross 90° of longitude to the same latitude. The dashed line runs horizontally on the left map.','start','travel'],
    ['蓝线沿大圆短弧走了约 1.047 个半径，纬线约 1.111 个半径。经纬图把高纬度的东西距离拉宽了。','The blue great-circle arc is about 1.047 radii, versus 1.111 on the parallel. The map stretches east-west distances at high latitudes.','end','travel'],
    ['把起点拖到赤道。赤道本身就是大圆，这两条路重合了。','Move to the equator. It is a great circle, so the routes agree.','end','other',{lat:0}],
    ['换到鞍面，沿对称截面走到中心。这里高斯曲率是 −1，和单位球上的 +1 符号相反。','Switch to the saddle and follow its symmetry section to the center. Gaussian curvature there is −1, opposite the unit sphere’s +1.','middle','curvature',{saddle:1}],
  ]},
  transport:{setup:['从北极沿经线走到赤道，箭头起初顺着这条路。沿赤道向东走 90°，再沿经线回到北极。','Start at the north pole with the arrow along a meridian. Walk to the equator, go east 90°, then head north.'],
    ask:['全程让箭头平行移动。回来时从北极上方看，它转过多少度？','Parallel transport the arrow. Looking down on the pole, how far does it turn?'],lecture:[
      ['走到赤道时箭头朝南，沿赤道走时一直指向南。换一条经线回到北极，和出发方向正好差 90°。','At the equator the arrow points south and stays south along it. The new meridian returns it 90° from its start.','end','turn'],
      ['单位球上围住了整个球面的 1/8，面积为 π/2。乘上高斯曲率 1，正好是 π/2 弧度。','This triangle covers one eighth of the unit sphere. Its area π/2 times curvature 1 gives π/2 radians.','end','area'],
      ['半径改成 2 m，面积变为原来的 4 倍，曲率缩到 1/4。转角仍然是 90°。','Double the radius to 2 m. Area quadruples while curvature falls to a quarter. The turn remains 90°.','end','curvature',{radius:2}],
    ]},
}
