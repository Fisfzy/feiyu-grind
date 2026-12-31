import type {Example} from './cases.js'
export const examples:Record<string,Example>={
  inclusion:{lecture:[
    ['从 A 到 E 这 5 人中选 3 人，至少含 A、B、C 中的 1 人。单算含 A 的有 6 组，三人分开算一共计了 18 次。','Choose three of A through E with at least one of A, B or C. Six groups contain A. Counting the three marks separately gives 18.','single','current'],
    ['固定任意一对，再选 1 人有 3 种。3 对共减 9 次，还剩 9。看最下一行，ABC 已经被减到 0 次。','Fix each pair and choose a third in three ways. Subtract nine and nine remain. ABC has been erased completely.','pair','copies'],
    ['把 ABC 补回 1 次，得到 10 组。这就是容斥原理。','Add ABC back once. Inclusion-exclusion gives ten groups.','triple','total'],
    ['改成选出后排成一队。每组有 3×2×1 种排法，一共 60 队。','If order counts, each group has 3 × 2 × 1 lineups. That makes 60.','end','factor',{ordered:1}],
  ]},
  eulerwalk:{lecture:[
    ['图连成一片，4 个点都是 3 度。每过一个中间点都要一进一出，只有首尾能落单。这张图一笔走不完。','The graph is connected but all four degrees are three. An interior visit pairs an entry with an exit. Only two endpoints can be unpaired.','end','odd'],
    ['拿掉 AB。这时只剩 C 和 D 是奇度点。从 A 走，最多经过 4 条边。','Remove AB. Only C and D have odd degree. From A the longest trail uses four edges.','end','path',{ab:0}],
    ['改从 C 出发，沿 C、B、D、A、C、D 走。经过了两次 C，每条边却只用了 1 次。','Start at C and go C, B, D, A, C, D. We visit C twice but each edge exactly once.','end','path',{start:2}],
    ['换成着色。A、D 都是圆形，偏偏有边相连。试着换掉 D 的颜色。','For coloring, A and D share the circle color despite being adjacent. Try changing the color of D.','end','bad',{mode:1}],
    ['改成匹配，选 BC、AD。4 个点正好各用 1 次，最多也只能选 2 条边。','For a matching, choose BC and AD. All four vertices are used exactly once. Two edges is the maximum.','end','size',{mode:2,bc:2,ad:2}],
  ]},
  modulo:{lecture:[
    ['看 6 格钟。蓝圈在 1，橙点在 4。它们相隔 3 格。','On a six-position dial blue starts at 1 and orange at 4, three positions apart.','start','x'],
    ['都乘 4。一个得到 4，一个得到 16，除以 6 的余数都是 4。现在两点重合了。','Multiply both by four. Four and sixteen have the same remainder four modulo six. The points coincide.','times','y'],
    ['6 除以 4 余 2，4 除以 2 余 0，最大公约数是 2。约掉乘数后只能保证模 3 同余，不能直接保留模 6。','Six divided by four leaves two. Four divided by two leaves zero. The GCD is two. Canceling guarantees congruence modulo three, not modulo six.','end','n'],
  ]},
  conic:{lecture:[
    ['保持半通径为 1。先量离心率 1 的曲线。蓝线到焦点，虚线到准线，两段都长 1.5。','Keep the semilatus rectum at one. For eccentricity one the solid distance to the focus and dashed distance to the directrix both equal 1.5.','test','focus'],
    ['把点拖到另一侧。两段仍一样长。左图切面平行于一条母线，得到的是抛物线。','Move to the other side. The distances stay equal. The cut is parallel to a generator, giving a parabola.','return','e'],
    ['改成 0.5。焦点距离总是准线距离的一半。现在曲线才闭合成椭圆。','Set eccentricity to 0.5. The focus distance is half the directrix distance throughout. Now the curve closes into an ellipse.','test','e',{ecc:.5}],
    ['改成 1.25。右边追踪双曲线的一支，曲线到了图边还在延伸。','At 1.25 the right panel follows one hyperbola branch. The curve continues past the edge.','test','name',{ecc:1.25}],
  ]},
  sequence:{lecture:[
    ['前 4 项是 1、4、9、16。两条线都按相邻平方数的差往前加，乙还多加一项，这几次恰好都为 0。','The terms 1, 4, 9, 16 fit two rules. Both add odd increments, but B adds an extra term that has been zero so far.','known','b'],
    ['从第 4 项到第 5 项，甲加 9 得 25。乙多加 6，因为从 3 个里面取 3 个有 1 种，结果是 31。','At step five A adds nine to reach 25. B adds another six since choosing three from three has one outcome. That gives 31.','next','bonus'],
    ['继续算，两个数列仍然都遵守各自的递推式。只知道前 4 项，还缺一个限制才能把答案定死。','Both sequences keep following their own recurrence. Four values alone do not specify a unique continuation.','end','b'],
  ]},
  cubeplane:{setup:['单位立方体以原点为中心。切面过中心，垂直于一条体对角线。','A plane through the center of the unit cube is perpendicular to a body diagonal.'],
    ask:['正对这个截面，会看到几条边？','How many edges will the face-on section have?'],
    lecture:[
      ['平面和 6 个面都相交。在右图沿边数一圈，恰好是 6 条。','This cut crosses all six faces. Count the sides in the face-on view on the right. There are six.',undefined,'count'],
      ['把面退到刚经过一组顶点的时候。3 个交点给出三角形，继续平移，每个角又分成两个顶点。','Move back to the first set of corners. Three intersections give a triangle. Moving on splits each corner into two.','corner0','count'],
      ['回到中心。相邻交点各隔半条棱，正六边形的边长是根号 2 除以 2，面积是 3 倍根号 3 除以 4。','Back at the center, adjacent edge midpoints are √2/2 apart. The regular hexagon has area 3√3/4.','center','area'],
    ]},
}
