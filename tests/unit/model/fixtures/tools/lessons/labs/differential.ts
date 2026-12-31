import type { Example } from './cases.js'
export const examples:Record<string,Example>={
  slopes:{lecture:[
    ['方向场（direction field）里每一笔都给出当地的斜率。从 (0, 1) 出发，x 减 y 等于 −1，先往下。','Each stroke in a direction field gives a local slope. At (0, 1), x minus y is −1, so the solution heads down.','start','slope'],
    ['走到 x 和 y 都约为 0.693，斜率变成 0。','At x and y about 0.693 the slope reaches zero.','flat','x'],
    ['再往右，曲线开始上升，横坐标 4 处高度约 3.037。','Further right the solution rises, reaching about 3.037 at x = 4.','end','y'],
    ['把起点拖到 (0, −1)。短线都没动，现在的解却是一条斜率为 1 的直线。','Drag the start to (0, −1). The field stays put but this solution is a straight line of slope 1.','end','slope',{y:-1}],
  ]},
  damping:{lecture:[
    ['从 1 m 处静止松手，固有角频率取 2 rad/s。临界阻尼下，到 2 秒时还差约 0.092 m。','Release from rest at 1 m, with natural angular frequency 2 rad/s. At critical damping the gap at 2 seconds is about 0.092 m.','look','x'],
    ['把阻尼比从 1 提到 2，同样过 2 秒却还差约 0.369 m。','Raise the damping ratio from 1 to 2. At the same time the gap is about 0.369 m.','look','x',{zeta:2}],
    ['降到 0.2，大约 0.904 秒就穿过了 0。这个瞬间速度还不为 0。','Reduce it to 0.2. The displacement crosses zero around 0.904 seconds, with nonzero velocity.','cross','v',{zeta:.2}],
    ['继续看，它又从另一边回来。经过一次和稳定下来是两回事。','Keep watching. It comes back from the far side. A crossing is different from settling.','end','x'],
  ]},
  gradient:{lecture:[
    ['站在 (1, 1)，最高点是原点。往左走一点，高度增加；往下走同样一点，增加得更多。两个偏导分别是 −2 和 −8。','Stand at (1, 1). The peak is at the origin. A small move down gains more than the same move left. The partial derivatives are −2 and −8.','parts','gy'],
    ['合成蓝色梯度（gradient），它更偏向下，最大斜率是 68 的平方根，约 8.246。','Combine them into the blue gradient. It points mostly down. The largest slope is the square root of 68, about 8.246.','steep','best'],
    ['橙色短杆正朝山顶，方向导数却只有约 7.071。看脚下这条椭圆，蓝箭头才垂直于它。','The orange handle points straight at the peak but the slope is only about 7.071. The blue arrow is perpendicular to this ellipse.','peak','rate'],
    ['把纵向系数改成 1。等高线变成圆，这时两个方向才重合。','Set the vertical weight to 1. The contours become circles and these directions coincide.','peak','rate',{b:1}],
  ]},
  multiplier:{lecture:[
    ['沿半径 2 的圆走，让 3x 加 4y 尽量大。先到 (2, 0)，目标值是 6。','Walk along a radius-two circle to maximize 3x plus 4y. At (2, 0) the value is 6.','start','value'],
    ['把点拖到 (1.2, 1.6)。等值线刚好贴住圆。3 乘 1.2 加 4 乘 1.6，得到 10。','At (1.2, 1.6) the level line just touches the circle. Three times 1.2 plus four times 1.6 gives 10.','max','value'],
    ['在这个最大点，目标梯度仍是 (3, 4)，长度 5。它朝圆外，沿圆能用上的分量才是 0。','At the maximum the gradient is still (3, 4), length 5. It points outward. Only its tangential component vanishes.','max','size'],
    ['圆对面的点也相切。那里取到 −10，所以光凭相切还分不出最大还是最小。','The opposite point also has tangency. It gives −10. Tangency alone does not tell us which extreme we found.','min','value'],
  ]},
  orderarea:{lecture:[
    ['要量曲线下面的面积。横坐标从 0 到 2。把竖片放在 x 等于 1，它从 y 等于 0 伸到 0.25。','Measure area under the curve from x = 0 to 2. At x = 1 the vertical slice runs from y = 0 to 0.25.','middle','hi'],
    ['把这些竖片加起来，面积是 2/3。','Adding all the vertical slices gives area 2/3.','end','value'],
    ['让横片经过刚才的点 (1, 0.25)。现在左端在曲线上，右端在 x 等于 2。','Take a horizontal slice through the same (1, 0.25). Its left end lies on the curve. Its right end is x = 2.','quarter','lo',{horizontal:1}],
    ['所以先从 2 倍根号 y 积到 2，再让 y 从 0 到 1。扫完仍然是 2/3。','Integrate from twice the square root of y to 2, then take y from 0 to 1. The total is still 2/3.','end','value'],
  ]},
  circulation:{lecture:[
    ['点涡绕原点转。在单位圆上流速沿切线，大小为 1。走半圈，环量是 π。','The point vortex circles the origin. On the unit circle the tangential speed is 1. A half-turn gives circulation π.','half','gamma'],
    ['整圈是 2π。可除了原点，各处旋度都是 0。原点没有定义，不能把格林公式直接用在整个圆盘上。','The full turn gives 2π. Curl is zero away from the origin. The field is undefined at the origin, so Green’s theorem cannot be used on the entire disk.','end','curl'],
    ['把圆心拖到 (2, 0)。这回圆盘避开了原点，一整圈的环量是 0。','Move the center to (2, 0). The disk avoids the origin and the full circulation is zero.','end','gamma',{center:2}],
    ['在同一个圆上换成刚体旋转。旋度是 2，乘圆盘面积 π，环量又是 2π。','On that same disk use rigid rotation. Curl is 2. Multiply by area π to obtain circulation 2π.','end','gamma',{vortex:0}],
  ]},
}
