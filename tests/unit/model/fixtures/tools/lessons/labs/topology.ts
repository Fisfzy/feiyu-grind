import type {Example} from './cases.js'
export const examples:Record<string,Example>={
  metricplane:{lecture:[
    ['单位球上从北极到赤道，两条经线相差 90°，各长 π/2。用赤道接上，它和经线也都垂直。三个直角合起来是 270°。','On the unit sphere two meridians 90° apart each travel π/2 to the equator. Both meet the equator perpendicularly. Three right angles give 270°.','end','sum'],
    ['保持两边长度和夹角，换到平面。两个底角各 45°，现在才是 180°。','Keep the lengths and included angle on a flat plane. Two 45° angles give a total of 180°.','end','sum',{kind:0}],
    ['换到曲率 −1 的双曲平面，两个底角各约 21.73°，内角和约 133.46°。','On the hyperbolic plane of curvature −1, each base angle is about 21.73° and the total about 133.46°.','end','sum',{kind:2}],
    ['再看另一种几何里的线。平行线的间距是 2，深度为 2 时，投影的间距缩成 1。','Now look at projection. Parallel lines two units apart project to a gap of one at depth two.','middle','gap',{kind:3}],
    ['让深度一直增大，两条像线指向同一个消失点。原来的平行线在有限深度仍然分开。','At increasing depth both projected lines approach one vanishing point. The originals remain separate at every finite depth.','end','limit'],
  ]},
  surfaces:{lecture:[
    ['把环面沿两个方向各分 6 格。36 个顶点，72 条边，36 个面片。顶点减边再加面片，得到 0。','Split both torus directions into six. With 36 vertices, 72 edges and 36 faces the Euler characteristic is zero.','start','chi'],
    ['把蓝圈推到最窄处，半径还有 0.42。沿竖轴往外投到单位圆，它始终绕了 1 圈，所以没法缩成点。','The narrowest loop still has radius 0.42. Radial projection to the unit circle winds once, preventing contraction to a point.','end','loop'],
    ['把高度拉到 1.5 倍。那一圈仍在，顶点、边和面片也没改。','Stretch the height by 1.5. The winding and all three counts survive.','end','chi',{stretch:1.5}],
    ['换到球面，两极各收成 1 个点。32 − 66 + 36 得 2，蓝圈能缩到北极。','On the sphere each pole counts once. The total is 32 − 66 + 36 = 2. The loop contracts to the north pole.','end','loop',{hole:0,stretch:1}],
    ['再回环面，把网格细分到每向 8 格，64 − 128 + 64 仍是 0。','Back on the torus an eight-by-eight mesh gives 64 − 128 + 64, still zero.','end','chi',{hole:1,mesh:8}],
  ]},
  knot:{lecture:[
    ['这幅图有 6 个交叉。入口颜色 0 和 1 没能原样回来。先别靠交叉数判定有没有结。','This drawing has six crossings. The input pair 0 and 1 does not return unchanged. Can the crossing count decide knot type?','start','cross'],
    ['解开左边小圈，再撤去两对方向相反的交叉。只剩 1 个交叉，它也能解开。试遍 9 组入口，只有 3 组同色可以闭合。','Undo the curl and two opposite pairs. The one remaining crossing is removable too. Only three single-color inputs close out of nine.','end','ways'],
    ['换成三叶结。这 9 组都能闭合，其中 6 组用到多种颜色。三色着色数在这些变换下不变，所以这两个结不同。','In the trefoil all nine close, including six nonconstant inputs. The coloring count survives the moves and distinguishes these knots.','end','extra',{trefoil:1}],
    ['再看三股辫的局部变换。这里入口依次为 0、1、2。','Look locally at three strands. Their input colors are 0, 1 and 2.','start','out',{third:1}],
    ['换成交叉顺序的另一侧，底端的 3 个颜色还在原位。','Switch to the other side of the move. All three exit colors agree.','end','out'],
  ]},
  party:{p:{six:0},lecture:[
    ['5 人之间，五边形用实线，对角线用虚线，找不到同色三角形。','For five people use solid sides and dashed diagonals. No triangle has a single color.','end','tri'],
    ['加上 F。它连出 2 条实线和 3 条虚线。从同类邻居里选两个人，有 1 加 3，共 4 种选法。','Add F with two solid and three dashed links. Choosing two neighbors of the same kind gives one plus three, or four ways.','split','coeff',{six:1}],
    ['看 F 连出的 3 条虚线。C 和 E 之间也是虚线，F、C、E 就成了一个。图里一共能数到 2 个同色三角形。','Inspect F’s three dashed edges. C and E also have a dashed link, completing FCE. There are two matching triangles in all.','end','tri'],
    ['把 C 和 E 之间的虚线改成实线。F、C、E 不再同色，C、D、E 却围成了实线三角形。','Make CE solid. FCE loses its common color, but CDE now forms a solid triangle.','end','tri',{pattern:3941}],
  ]},
  maxflow:{lecture:[
    ['每条边都能走 1。先让 1 单位沿 S、A、B、T 过去，总流量是 1。','Each edge can carry one. Send one unit along S, A, B, T. Total flow is one.','first','flow'],
    ['上路入口用满，下路出口也用满，只看向前的边，两路都走不通。','The upper entrance and the lower exit are full. Neither direct route works now.','direct','ab'],
    ['沿 S、B、A、T 走。B 到 A 的虚线撤掉了中间那 1 单位。两条直路现在各走 1，总流量变成 2。','Use S, B, A, T. The dashed step from B to A cancels the middle unit. Each direct route now carries one, totaling two.','reverse','flow'],
    ['把 S 和 T 分开，共有 4 种割法。最小容量是 2，和已经送到的流量相等，没法再多了。','There are four cuts separating S from T. Their minimum capacity is two, matching the flow, so no more can pass.','end','min'],
  ]},
}
