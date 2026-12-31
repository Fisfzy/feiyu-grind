import type {Example} from './cases.js'
export const examples:Record<string,Example>={
  idealclasses:{lecture:[
    ['令 ω² = −5。把 1 + ω 和 1 − ω 相乘，得到 1 − ω² = 6。另一边是 2 × 3。','Let ω² = −5. The product of 1 + ω and 1 − ω is 1 − ω² = 6. Another product is 2 × 3.','start','norm'],
    ['1 + ω 的范数是 6。再拆成非单位，就得有范数 2 和 3。a² + 5b² 取不到这两个数。','The norm of 1 + ω is 6. A further nonunit split needs norms 2 and 3. Neither occurs as a² + 5b².','norm','norm'],
    ['换成看主理想，(1 + ω) 分成 P 和 Q。乘积的格指数是 2 × 3 = 6。','The principal ideal (1 + ω) splits into P and Q. The index of the product is 2 × 3 = 6.','ideals','index'],
    ['把 (6) 的两条路线合起来查。P² 乘 QR，或 PQ 乘 PR，都给 P、P、Q、R。','For (6), multiply P² by QR or PQ by PR. Both give P, P, Q, R.','end','same',{factor:4}],
  ]},
  elliptic:{lecture:[
    ['取 P = (0, 1)，Q = (1, 1)。坐标相加是 (1, 2)，左边 4，右边 1，已经离开曲线。','Take (0, 1) and (1, 1). Adding coordinates gives (1, 2). The equation would read 4 = 1, off the curve.','start','mode'],
    ['过两点的直线是 y = 1。代入得到 x³ − x = 0，第三个交点是 (−1, 1)。','On the line y = 1 we get x³ − x = 0. The third intersection is (−1, 1).','third','third'],
    ['把纵坐标取负，曲线上的和是 (−1, −1)。','Negate the y coordinate. The sum on the curve is (−1, −1).','end','result'],
    ['同一组整数按模 5 来看，−1 对应 4。点的和写成 (4, 4)，只画格点。','Modulo 5, −1 is represented by 4. The sum appears at (4, 4) in a discrete grid.','end','result',{modular:1}],
    ['再换回实数，让 Q 和 P 重合。取切线，得斜率 −1/2。','Back over the reals bring Q onto P. Use the tangent of slope −1/2.','end','slope',{modular:0,second:1}],
  ]},
  bezout:{p:{offset:1},lecture:[
    ['让直线 y = 1 穿过 y = x²。交点的横坐标是 −1 和 1。','Intersect y = 1 with y = x². The x coordinates are −1 and 1.','end','visible'],
    ['把直线降到 y = 0。两个交点合成一个，x² = 0 的根 0 计 2 次。','Lower the line to y = 0. Two intersections merge. The root 0 of x² = 0 counts twice.','end','weighted',{offset:0}],
    ['再降到 −1。实点没了，两个复根是 i 和 −i。','Move to −1. There are no real intersections. The two complex roots are i and −i.','end','complex',{offset:-1}],
    ['换成竖线 x = −1。一个有限点在 (−1, 1)，另一个是射影平面里的无穷远点。','For the vertical line x = −1, one finite point is (−1, 1). The other point is at infinity in the projective plane.','end','infinity',{vertical:1}],
  ]},
  infinitesimal:{p:{shape:0},lecture:[
    ['试 u = 1，也就是把 ε 代入 x。只知道 ε² = 0，不能说 ε 本身等于 0，所以没有通过 x = 0。','Set x to ε using u = 1. Knowing ε² = 0 does not make ε zero. The test fails for x = 0.','end','ok'],
    ['换成 x² = 0。实点还是原点，这个方向却通过了。切空间从 0 维变成 1 维。','With x² = 0 the real point stays put but the test passes. Tangent dimension grows from 0 to 1.','end','dimension',{shape:1}],
    ['换到 y = x²，方向 (1, 0) 可以通过一阶检验。整条 x 轴却不在抛物线上。','On y = x², direction (1, 0) passes the first-order test. The x axis itself is not on the parabola.','end','ok',{shape:2,v:0}],
    ['两条线交叉时，一阶项全没了。原点的切空间是 2 维，超过局部维数 1。','At a crossing the linear terms vanish. Tangent dimension two exceeds the local dimension one.','end','regular',{shape:3}],
  ]},
  persistence:{lecture:[
    ['距离上限从 0 增到 1，左边 4 条边围出一个洞。','Raise the threshold from zero to one. Four edges form a hole on the left.','event0','holes'],
    ['上限到 1.3，右边也围上了。现在两个洞都存在。','At 1.3 the right side closes too. Both holes exist.','event1','holes'],
    ['左边对角线长 √2。距离刚到 √2 就补入三角形，左边的洞消失，右边还在。','The left diagonal is √2. At that distance the triangles fill in. The right hole remains.','event2','holes'],
    ['到 √2.69，右边也填上了。横条右端画空心圈，表示这一刻已经不算。','At √2.69 the right one fills too. The hollow endpoint excludes this moment.','event3','holes'],
  ]},
}
