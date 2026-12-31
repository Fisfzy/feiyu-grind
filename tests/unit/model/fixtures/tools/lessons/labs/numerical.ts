import type {Example} from './cases.js'
export const examples:Record<string,Example>={
  newtonroot:{lecture:[
    ['求三次函数 x³ − 2x + 2 的零点。从 0 出发，函数值为 2，切线斜率为 −2，横轴截距是 1。','Find a zero of x³ − 2x + 2. At 0 the value is 2 and the slope is −2. The tangent hits the axis at 1.','one','x'],
    ['在 1 处，函数值和斜率都等于 1。切线又把我们送回 0。','At 1 both value and slope are 1. The tangent takes us right back to 0.','two','fx'],
    ['改用二分法。−2 和 0 处的值为 −2 和 2，先取中点 −1，再保留左半段。','Switch to bisection. The values at −2 and 0 are −2 and 2. Test −1 and keep the left half.','one','width',{bisect:1}],
    ['折半 6 次，区间宽度剩 0.03125。中点是 −1.765625，还可以继续缩窄。','After 6 halvings the width is 0.03125 and the center is −1.765625. Keep narrowing the bracket.','end','x'],
  ]},
  runge:{lecture:[
    ['取 11 个等距点。连直线做复合梯形求积，面积约 0.5512，精确值约 0.5494。','Use 11 equal-spaced samples. Straight chords give a trapezoid estimate of 0.5512, close to the integral 0.5494.','end','trap'],
    ['蓝线也穿过这 11 个点。但在 0.95 处，它给出约 1.924，真值只有约 0.0424。','The blue polynomial passes through all 11 samples. At 0.95 it gives about 1.924 versus a true 0.0424.','end','value'],
    ['加到 21 个等距点。还看 0.95，误差竟涨到约 39.995。','Use 21 equally spaced samples. The error at 0.95 grows to about 39.995.','end','err',{degree:20}],
    ['保留 21 个点，把节点往两端排密一些。别动探针，看误差怎么变。','Keep 21 samples and pack more near the endpoints. Leave the probe in place to compare errors.','end','err',{cheb:1}],
  ]},
  timestep:{lecture:[
    ['从 1 开始，衰减率每秒为 1。欧拉法一步跨 2.5 秒，先减去 2.5，得到 −1.5。','Start at 1 with decay rate 1 per second. An Euler step of 2.5 seconds subtracts 2.5 and gives −1.5.','one','factor'],
    ['连乘 4 次 −1.5，走到 10 秒变成 5.0625，精确解这时只有约 0.0000454。','Four factors of −1.5 give 5.0625 at 10 seconds. The exact value is only about 0.0000454.','end','euler'],
    ['同样的 4 步，RK4 每步乘约 0.6484。它在衰减，但到 10 秒仍有约 0.177。','For the same 4 steps RK4 multiplies by about 0.6484 each time. It decays but still gives about 0.177.','end','rk'],
    ['步长改成 1 秒。走 10 步，RK4 得到约 0.000055。','Use a 1-second step. After 10 steps RK4 gives about 0.000055.','end','rk',{h:1}],
  ]},
  linearopt:{setup:['横纵坐标非负，上限各为 4 和 3，合计最多 5。先让 2x + 2y 取最大值。','Nonnegative x and y have caps 4 and 3, with sum at most 5. First maximize 2x + 2y.'],
    ask:['最后碰到的是一个点、一条边，还是整个区域？','Does the last contact give one point, an edge or the whole region?'],lecture:[
      ['(2, 3) 和 (4, 1) 都给出 10。两点之间都满足 x + y = 5，所以整条边都取到 10。','Both (2, 3) and (4, 1) give 10. Along the edge between them x + y stays 5, so every point ties at 10.','end','best'],
      ['把 x 的系数加 1。沿原来的边走，每向右 1 个单位就多得 1。','Increase the weight of x by 1. Along the old edge each step to the right now gains 1.','mid','level',{a:3}],
      ['现在只剩 (4, 1) 得到 14。把系数改回 2，整条边又同时碰到。','Only (4, 1) reaches 14 now. Set the weight back to 2 to bring back the full edge.','end','best'],
    ]},
  stationary:{lecture:[
    ['从右坡 0.2 处开始。牛顿法用导数除以二阶导数再往回减，第一步就走到约 −0.0182。','Start at 0.2. Newton subtracts the derivative divided by the second derivative, reaching about −0.0182.','one','x'],
    ['它停在 0，导数是 0，二阶导数却是 −1。这里是两座谷之间的小山顶。','It settles at 0. The derivative vanishes but the second derivative is −1. This is the peak between two valleys.','end','curve'],
    ['从同一个起点改用动量法，步长 0.3，保留上一步位移的一半。第 10 步落在约 0.972。','From the same start use momentum with step size 0.3 and half the previous displacement. Update 10 lands near 0.972.','end','x',{newton:0}],
    ['换成开口向上的二次函数。牛顿法从 0.2 一步到 0，这一次确实在谷底。','Switch to an upward quadratic. Newton moves from 0.2 to 0 in one step. Here it is the minimum.','one','cost',{convex:1,newton:1}],
  ]},
}
