import type {Example} from './cases.js'
export const examples:Record<string,Example>={
  epsilon:{lecture:[
    ['把平方函数在 1 处的值改成 2。横轴量 x 离 1 多远，纵轴量函数值与 1 的差。中心那一点不用检查。','Change the value of the square function at 1 to 2. Both axes show offsets from 1. Exclude the center itself.','start','trial'],
    ['给定 ε＝0.44，先试 δ＝0.3。取 x＝1.25，横向只差 0.25，纵向却差 0.5625，越过了横带。','For ε = 0.44 try δ = 0.3. At x = 1.25 the input differs by 0.25, but the output gap is 0.5625. It exceeds the band.','try','err'],
    ['把 δ 收到 0.2。纵向误差小于 0.2 乘 2.2，正好以 0.44 为上界。两端没取到，里面每一点都满足。','Narrow δ to 0.2. The gap is less than 0.2 times 2.2, giving an upper bound of 0.44. Open endpoints make this strict inside.','try','bound',{delta:.2}],
  ]},
  series:{lecture:[
    ['从第 2 项开始比。调和级数（harmonic series）加 1/2，平方倒数级数只加 1/4。','Compare the next term. The harmonic series adds 1/2, while reciprocal squares add 1/4.','start','block'],
    ['翻倍到第 8 项，刚多出的 4 项从 1/5 到 1/8。每项至少 1/8，所以这一块至少有 1/2。','Double from four to eight terms. The new block from 1/5 to 1/8 contributes at least four times 1/8.','at4','block'],
    ['接着看第 65 到 128 项。蓝色这一块仍超过 1/2。绿色一块的 64 项都小于 1/64²，加起来不到 1/64。','Now look at terms 65 to 128. Blue still adds over 1/2. Each of the 64 green terms is below 1/64², so together they add less than 1/64.','end','other'],
    ['看前 64 项的总和。继续翻倍，蓝色每次至少再加 1/2。绿色各块的上界却依次减半，全部加起来也有限。','Read the first 64 sums. Each doubling adds at least 1/2 to blue. The green block bounds halve each time and have finite sum.','end','h',{view:1}],
  ]},
  movinglimit:{lecture:[
    ['上限 u＝x²。取 x＝−1，上限是 1。上图梯形两边高 1、2，宽 1，面积 1.5。','Let u = x². At x = −1, u is 1. The upper trapezoid is one unit wide with heights 1 and 2, giving area 1.5.','left','area'],
    ['此刻上限的变化率是 −2。乘上边缘高度 2，得到下图切线斜率 −4。','The limit is moving at rate −2. Multiply by edge height 2 to get slope −4 in the lower graph.','left','rate'],
    ['到 x＝0，上限停下来换向。边缘还有高度 1，面积的变化率却是 0。','At x = 0 the bound reverses. The height is still 1, but the area derivative is zero.','zero','rate'],
    ['再走到 x＝1，面积又是 1.5，斜率这次变成了 4。','At x = 1 the area is again 1.5 but its slope is now 4.','right','rate'],
  ]},
  leverage:{lecture:[
    ['5 个点左右对称，最小二乘直线水平。纵坐标 4、1、0、1、4 的平均数是 2。','The original five points are symmetric. Their fitted line is horizontal at the mean of 4,1,0,1,4, which is 2.','five','b'],
    ['让 (20,40) 也参与拟合。现在 R² 约为 0.96，这一个远点改变了整条线的方向。','Include (20,40). R² reaches about 0.96. This single distant point has tilted the entire line.','end','score'],
    ['放大原来 5 点的残差（residual）。前 5 个点仍然先降后升。高 R² 没消掉这条弯路。','Zoom in on the original points. In the residual plot the original five points still fall and then rise. The high R² did not remove their curvature.','end','sse',{errors:2}],
    ['回到散点，拖橙色点。看看拟合线能转多少，原来的 5 个点一直没动。','Return to the scatter plot and drag orange. Watch the fitted line turn while the original points stay fixed.','end','k',{errors:0}],
  ]},
  testtail:{lecture:[
    ['10 次里成功 9 次，检验成功率是否超过 1/2。按 1/2 算，恰好 9 次的概率是 10/1024。看上排蓝线，为什么还多划了 1 格？','Test for a rate above 1/2. With 10 trials at 1/2, exactly 9 successes have probability 10/1024. Why does the blue line cover an extra bar?','tail','exact'],
    ['还要算上更极端的 10 次，概率是 1/1024。两项相加，单侧 p 值是 11/1024。这是成功率为 1/2 时，至少成功 9 次的概率。','Include 10 successes too, with probability 1/1024. The one-sided p-value is 11/1024. This is the chance of at least 9 successes at a rate of 1/2.','tail','prob'],
    ['门槛是 9 次。下排把真实成功率换到 0.8，成功 8 次以下或刚好 8 次都漏掉了，概率约 62.4%。','With a threshold of nine, the lower row at a true rate of 0.8 misses every count through eight. Its miss probability is about 62.4%.','end','two'],
    ['把显著性水平调到 0.1。门槛降到 8 次，漏掉的概率降到约 32.2%，上排误拒的概率却升到约 5.47%。','Raise the level to 0.1. The threshold drops to eight, misses fall to about 32.2%, and false rejections at the boundary rise to about 5.47%.','end','one',{alpha:.1}],
  ]},
}
