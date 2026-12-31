import type { Example, Pair } from './cases.js'
export const subject:Pair=['数学','Math']
export const examples:Record<string,Example>={
  secant:{
    setup:['沿着平方函数的图像，从 P (1, 1) 出发。','Start at P (1, 1) on the square function.'],
    ask:['过 P 的切线有多陡？拖空心点，把线摆到你猜的方向。','How steep is the tangent at P? Drag the handle to set the direction.'],
    lecture:[
      ['看 Q 向 P 靠近。两点还没重合时，蓝线的斜率已经越来越接近 2。','Watch Q approach P. The slope nears 2 while the points are still distinct.',undefined,'slope'],
      ['往回一点。现在横向还差 0.5，纵向差 1.25，除出来是 2.5。','Rewind. A rise of 1.25 over a run of 0.5 gives a slope of 2.5.','half','slope'],
      ['两点重合时不能用 0 除以 0。切线取的是刚才这些斜率趋近的值。','At coincidence, 0 over 0 is undefined. Use the limit of the slopes instead.','limit','slope'],
    ],
  },
  riemann:{
    lecture:[
      ['从 0 到 2 切成 2 份。按左端的高度画，第一条高 0，第二条高 1，合起来只有 1。','Split [0, 2] in two. Left heights are 0 and 1. The area sum is only 1.','two','sum'],
      ['切到 16 份。蓝色矩形没盖住的窄缝变小了。把取样点挪到右端，会多算哪一块？','With 16 strips, the gaps shrink. Move the sample to the right. Which parts are extra?','last','sum'],
    ],
  },
  sine:{p:{angle:150},
    setup:['单位圆从最右端开始，逆时针转 150°。','Turn 150° counterclockwise from the rightmost point on the unit circle.'],
    ask:['转到终点时，正弦是多少？在右边竖线上标出高度。','What will the sine be? Mark the height on the right.'],
    lecture:[
      ['越过最高点，圆上的点开始往下走。沿着横线看，150° 对应的高度是 0.5。','Past the top the point moves down. Follow the guide to a height of 0.5 at 150°.',undefined,'height'],
      ['退到 90°。圆上最高的点对应曲线的峰顶。','At 90°, the top of the circle marks the peak of this curve.','deg90','height'],
    ],
  },
  elimination:{lecture:[
    ['用第 2 行减去第 1 行的 2 倍。4x 消掉了，右边也要算 −2 − 2 × 5，得到 −12。','Subtract twice row 1 from row 2. The 4x cancels. On the right, −2 − 2 × 5 gives −12.','first','row'],
    ['第 3 行开头是 −2x，加第 1 行正好抵消。右边变成 9 + 5。','Add row 1 to row 3 to cancel −2x. Add 9 and 5 on the right.','second','row'],
    ['看第 2、3 行，−8y 和 8y 相加是 0。把和放进第 3 行。','Rows 2 and 3 have opposite y coefficients. Add them and replace row 3.','third','row'],
    ['最后一行只剩 1 个 z，右边是 2。','Row 3 has just one z and 2 on the right.','backZ','z'],
    ['把 2 代回第 2 行，−8y − 4 = −12，所以 y 是 1。','Put 2 in row 2. Then −8y − 4 = −12, giving y = 1.','backY','y'],
    ['第 1 行减去 1 和 2，得到 2x = 2。把这组解放回原来 3 行都成立。','Subtract 1 and 2 from 5. That leaves 2x = 2. These values satisfy all three original rows.','end','x'],
  ]},
  eigen:{lecture:[
    ['横向挤到 0 的时候，水平箭头缩成了一个点。','When the horizontal factor reaches zero, the horizontal arrow collapses to a point.','zero','det'],
    ['继续到 −1.5。箭头朝左了，仍在原来的直线上。把原向量转到 45° 再试。','Continue to −1.5. It points left but lies on the same line. Try 45° instead.','mapped','direction'],
  ]},
  complex:{lecture:[
    ['把幅角 30° 的复数乘 i，模仍为 1。点逆时针走了 90°，到了 120°。','Multiply by i at 30°. The modulus remains 1. A 90° turn takes the point to 120°.','product','arg'],
    ['回到起点。对比时只改乘数的模，看两条半径。','Return to the start. Change just the multiplier modulus and compare radii.','input','mod'],
  ]},
  transform:{lecture:[
    ['先盯住横坐标 2 的空心点，它的高度是 4。','Track the open point at x = 2, height 4.','old','y'],
    ['括号里变成 2x。要让输入仍等于 2，横坐标只需 1。','With 2x inside, we keep an input of 2 by using x = 1.','new','x'],
  ]},
  inscribed:{lecture:[
    ['先看 P 靠近 A 时的角。它对着右边 100° 的弧。','Start near A. The angle at P intercepts the 100° arc on the right.','start','angle'],
    ['P 移动了，两条边也在变。它们仍夹住同一段弧，所以角还是 50°。','P moves and the chords change length. They still intercept the same arc, so the angle stays 50°.','end','angle'],
  ]},
  taylor:{lecture:[
    ['只留到二次项，在 2 弧度处，多项式算出 −1。和虚线之间还有一截。','The quadratic gives −1 at 2 radians. See the gap to the dashed line.','second','error'],
    ['再加到 8 次，两点几乎贴上。把观察线拖到 3 弧度，比较误差。','At degree 8 the two points nearly coincide. Drag to 3 radians and compare the error.','end','error'],
  ]},
}
