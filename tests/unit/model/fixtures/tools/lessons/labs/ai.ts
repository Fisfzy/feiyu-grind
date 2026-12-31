import type { Example, Pair } from './cases.js'
export const subject: Pair=['人工智能','AI']
export const examples:Record<string,Example>={
  descent:{
    setup:['损失是 x 的平方除以 2，在 3 的地方斜率就是 3。','The loss is half the square of x. At 3 the slope is 3.'],
    ask:['学习率取 1.5。往下走 1 步，会落在哪个横坐标？','With learning rate 1.5, where will the first update land?'],
    lecture:[
      ['从 3 减去 1.5 × 3，落在 −1.5。跨过了最低点，离它却更近了。','Subtract 1.5 × 3 from 3. We cross zero but land closer to it, at −1.5.',undefined,'position'],
      ['第 2 步回到右边，距离又减半。','The second step returns to the right, halving the distance again.','twice','position'],
      ['看损失图。左右来回，损失却在减小。换成 2.2 再试一次。','Watch the loss fall while x alternates sides. Compare a learning rate of 2.2.','last','trace'],
    ]},
  temperature:{lecture:[
    ['把分数固定为 2、1、0。温度取 1，A 的概率超过一半。','Fix the scores at 2, 1 and 0. At temperature 1, A has more than half the probability.','base','probA'],
    ['调到 2，A 仍然最高，另外两项分到的概率都变多了。','Raise the temperature to 2. A stays first, but B and C both gain probability.','end','probA'],
  ]},
  attention:{lecture:[
    ['看 C。它的键和查询都是 1，相乘得 1，是三个分数里最大的。','C’s key and the query are both 1. Their product is 1, the highest of the 3 scores.','dot','score'],
    ['做完 softmax，C 拿到约 66.5%的权重。','After softmax, C gets about 66.5% of the weight.','weights','wc'],
    ['把权重乘到值上。C 的值是 0，所以它对结果贡献了 0。对比时只把 C 的值改成 6。','C has a large weight, but multiplying it by a value of 0 gives 0. Now change only C’s value to 6.','end','out'],
  ]},
}

examples.convolution={lecture:[
  ['框内 4 个数都是 3，左右相减再相加，结果是 0。','Each of the 4 cells contains 3. Subtracting right from left gives 0 in both rows.','start','value'],
  ['向右挪 1 格，每行都是 3 减 1。两行合起来是 4。','Slide 1 cell right. Each row gives 2 when you subtract 1 from 3, so the total is 4.','next','value'],
  ['亮区内部和暗区内部都输出 0。只有跨过边界时差值才出现。','Either uniform patch gives 0. Only the window that straddles the edge sees a difference.','end','value'],
]}
examples.backprop={lecture:[
  ['输入 2，权重 −1。相乘再平方，得到 4，目标是 3。','Multiply 2 by weight −1, then square. The prediction is 4 and the target is 3.','pred','prediction'],
  ['从损失往回看。平方这一步的局部导数是 2 × (−2)，传回的梯度变成负数。','Walk back through the loss. The derivative of the square is 2 times −2, reversing the sign.','returning','inner'],
  ['再乘输入 2，权重的梯度是 −8。沿反方向挪一小步，权重会增加。','Multiply by input 2. The gradient is −8, so a short downhill step increases the weight.','end','grad'],
]}
