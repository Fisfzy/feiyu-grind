import type {Example} from './cases.js'

export const examples:Record<string,Example>={
  gibbs:{
    setup:['方波每隔 π 跳一次，在 0 处从 −1 跳到 1。把前 16 个奇次正弦项加起来。','The square wave jumps every π, from −1 to 1 at zero. Add the first 16 odd sine terms.'],
    ask:['右边第 1 个峰能到多高？在图上标一下。','Mark the height of the first peak to the right.'],
    lecture:[
      ['第 1 个峰高约 1.1793。超过平台约 0.1793，要除以整段跳幅 2，得到约 8.97%。','The first peak reaches 1.1793. Divide the excess 0.1793 by the full jump of 2 to get about 8.97%.',undefined,'high'],
      ['退到 4 项，峰在 0.393 rad 附近，高约 1.1842。','With four terms the peak is near 0.393 rad and about 1.1842 high.','four','x'],
      ['再加到 16 项。峰离跳变点只剩原来 1/4，高度却几乎没变。这叫吉布斯现象。','Return to 16 terms. The peak distance shrank to one quarter while the height hardly changed. This is the Gibbs phenomenon.','end','over',{zoom:1}],
    ],
  },
  pulsewidth:{lecture:[
    ['矩形脉冲（rectangular pulse）高 1 V，持续 1 s。零频率处直接算面积，得到 1 V·s。','The rectangular pulse lasts 1 s at 1 V. Its zero-frequency value is the area, 1 V·s.','dc','dc'],
    ['频率到 1 Hz，这 1 s 刚好装下 1 个周期，正负面积抵消，出现第 1 个零点。','At 1 Hz the pulse holds one whole cycle. The positive and negative areas cancel at the first null.','first','first'],
    ['电压不变，把宽度改成 0.5 s。现在要到 2 Hz 才装满 1 个周期，所以主瓣反而变宽。','Keep the voltage but shorten the pulse to 0.5 s. One cycle now needs 2 Hz, so the main lobe widens.','first','first',{width:.5}],
    ['再往右，曲线过了零点还会继续。这儿的零点并不代表后面都没有频率分量。','The spectrum continues past that zero. Higher frequencies can still contribute.','second','value'],
  ]},
  oriented:{lecture:[
    ['单位正方形的两条边依次是 (1,0)、(0,1)。从蓝边转向橙边，是逆时针。','The two sides are (1,0) and (0,1). Blue to orange turns counterclockwise.','start','turn'],
    ['变到一半，橙边压到蓝边上，面积降到 0。','Halfway through, orange lies along blue and the area drops to zero.','zero0','area'],
    ['最后两列是 (2,0)、(1,−1)，转向反了。行列式（determinant）是 2 乘 −1 减 0，得到 −2。面积取绝对值，仍有 2。','The final columns are (2,0) and (1,−1). The turn reverses. The determinant is 2 times −1 minus 0, giving −2. Its magnitude gives area 2.','end','det'],
  ]},
  coordinates:{lecture:[
    ['橙色箭头到 (3,2)。用水平和竖直两个单位向量，系数就是 3 和 2。','The orange arrow ends at (3,2). In the standard basis its coefficients are 3 and 2.','start','first'],
    ['把第 2 列换成 (1,2)。竖直的 2 靠 1 份就够了。它还带来水平的 1，所以第 1 列只要 2 份。','Change column two to (1,2). One copy supplies all of the vertical 2 and a horizontal 1. Two copies of column one finish the job.','end','second'],
    ['把第 2 列压到 (1,0)，两列都够不到竖直的 2。此时这两列已经不能当作基了。','Collapse column two to (1,0). Neither column supplies height 2. The pair no longer forms a basis.','end','count',{height:0}],
    ['再把目标换成 (3,0)。两列的系数只要加起来是 3 就行，写法有无穷多种。','Move the target to (3,0). Any coefficients summing to 3 now work. There are infinitely many pairs.','end','count',{y:0}],
  ]},
  residual:{lecture:[
    ['用 (1,1) 的倍数去接近 (3,2)。从 0 倍试起，两个差的平方加起来是 9＋4＝13。','Approximate (3,2) with a multiple of (1,1). Starting at zero gives squared error 9 + 4 = 13.','start','error'],
    ['蓝线上离目标最近的是 (2.5,2.5)。差是 (0.5,−0.5)，平方和降到了 0.5。','The nearest point is (2.5,2.5). The difference is (0.5,−0.5), and the squared error drops to 0.5.','end','error'],
    ['把差和 (1,1) 做点积，0.5 减 0.5 得到 0。残差垂直于蓝线，再往任一侧走都会增加距离。','Dot the residual with (1,1). The two halves cancel. Perpendicularity means either direction along the line increases the distance.','end','dot'],
  ]},
  singular:{lecture:[
    ['矩阵有 2 行 3 列，把 (x,y,z) 送到 (3x,2z)。在输入的 xz 平面画单位圆。沿 x 方向走 1，输出走 3。','This 2×3 matrix sends (x,y,z) to (3x,2z). Start with a unit circle in the xz plane. One unit along x maps to three units.','long','long'],
    ['转 1/4 圈，沿 z 方向走 1，输出走 2。奇异值分解（SVD）把这两个伸缩倍数读成 3 和 2。','Turn a quarter circle. A unit along z maps to two units. The singular values are the two stretch factors, 3 and 2.','short','short'],
    ['只留第 1 项。这个点掉回中心，丢掉了整段 2。','Keep only the first term. This point falls to the center, losing the full length 2.','short','gap',{truncate:1}],
    ['转到长轴另一端，点没有偏差，矩阵的误差却还是 2。它衡量整个变换。','At the other end of the long axis, point error vanishes. The matrix error remains 2 because it measures the entire transformation.','opposite','err'],
  ]},
}
