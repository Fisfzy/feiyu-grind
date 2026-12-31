import { domain, niceTop } from '../physics/controls.js'
import type { Collection } from './definitions.js'
import type { Params } from './lab-kit.js'
import { clamp, ctl, fmt, lab, pick, stop, tex, trend } from './lab-kit.js'

export function probabilities(xs:number[],tau=1){
  const m=Math.max(...xs), weights=xs.map(x=>Math.exp((x-m)/tau)),total=weights.reduce((x,y)=>x+y,0)
  return weights.map(x=>x/total)
}
export function soften(p:Params,t:number){
  const tau=1+(p.tau!-1)*clamp(t/4)
  return {tau,probs:probabilities([p.logitA!,p.logitB!,p.logitC!],tau)}
}
// 看给定起点与学习率所在的范围选尺子，预测时不拿第一步的落点定边界。
export function gradientScale(p:Params){
  const reach=Math.abs(p.start!)*(p.rate!>2.25?5:1.25)
  const span=reach===0||reach>=1&&reach<=5?5:niceTop(reach)
  return {min:-span,max:span,start:0,step:span/50}
}
export function descent(p:Params,t:number){
  const step=Math.min(6,Math.floor(t+1e-8)),xs=[p.start!]
  for(let j=0;j<step;j++)xs.push(xs[j]!*(1-p.rate!))
  const x=xs.at(-1)!
  return {step,xs,x,loss:.5*x*x}
}
/** 起点就在谷底：斜率是 0，学习率取多少都留在原地。 */
export const atMinimum=(p:Params)=>p.start===0
export function attend(p:Params,t:number){
  const step=Math.min(5,Math.floor(t+1e-8)),keys=[p.keyA!,p.keyB!,p.keyC!],values=[2,4,p.last!]
  const scores=keys.map(k=>k*p.query!),weights=probabilities(scores)
  const subtotal=weights.map((w,i)=>w*values[i]!)
  const out=subtotal.slice(0,Math.max(0,step-2)).reduce((a,b)=>a+b,0)
  return {step,keys,values,scores,weights,subtotal,out}
}
export const models: Collection={
  descent:lab({
    cue:/梯度下降|学习率|gradient descent|\blearning rates?\b/i,
    title:['梯度下降和学习率','Gradient descent'],
    why:['越过最低点就一定跑飞了吗？','Does crossing the minimum always mean divergence?'],
    controls: [
      domain(ctl('rate','学习率','Learning rate',0,2.25,1.5,.05),0,5,'nonnegative constant learning rate for a six-step quadratic example'),
      domain(ctl('start','起点 x','Initial x',-4,4,3,.1),-100,100),
    ],
    // 起点在谷底时，换学习率看不出差别，另一组改从 3 出发。
    duration:6,primary:'rate',compare:p=>atMinimum(p)?{...p,start:3}:{...p,rate:p.rate===2.2?1.5:2.2},
    still:p=>atMinimum(p)?'the ball never moves here: start=0 is already the minimum of x²/2, the slope is 0 and every learning rate leaves it there. To show the steps, start it away from 0, for example start=3':undefined,
    fields:[['position','当前位置 x','Parameter x'],['loss','损失','Loss','',5],['step','已更新','Updates']],
    data:(p,t)=>{const v=descent(p,t);return [v.x,v.loss,v.step]},
    marks:(_,e)=>[stop('initial','起点','Initial',0),stop('first','第 1 步','Step 1',1),stop('twice','第 2 步','Step 2',2),stop('last','第 6 步','Step 6',e)],
    frame:(p,t,zh)=>(zh?'更新 ':'Step ')+descent(p,t).step,
    trace:[trend('loss','损失','Loss','','blue',(p,t)=>descent(p,t).loss,true)],
    forecast:{at:'first',direct:true,label:'第 1 步的 x',en:'x after one step',unit:'',
      scale:gradientScale,read:(p,t)=>descent(p,t).x,
      explain:(p,_,zh)=>zh?`从 ${p.start} 减去学习率和斜率的乘积。这里的斜率刚好也是 ${p.start}。`:`Subtract the learning rate times the slope from ${p.start}. Here the slope equals the initial x.`},
    given:(p,zh)=>zh?`从 x = ${p.start} 开始，学习率取 ${p.rate}。`:`Start at x = ${p.start} with learning rate ${p.rate}.`,
    hint:['左右拖空心起点。比较每次更新后离 0 是更近还是更远。','Drag the open starting point. Compare the distance to zero after each update.'],
    feedback:(p,t,zh)=>{const n=descent(p,t).step
      if(atMinimum(p))return zh?'0 就是最低点，斜率是 0，所以每次更新都不动。把空心点拖开再试。':'0 is the minimum. The slope is 0, so no update moves it. Drag the open point away and try again.'
      if(p.rate===0)return zh?'学习率是 0，每次更新都不动。把它调大一点。':'With learning rate 0 no update moves it. Raise it a little.'
      return n===0?(zh?'从空心点出发。':'Begin at the open point.'):
      zh?`每更新 1 次，到 0 的距离就乘 ${fmt(Math.abs(1-p.rate!))}。`:`Each update multiplies the distance to zero by ${fmt(Math.abs(1-p.rate!))}.`},
    note:['学习率超过 1 就会跨过 0。只有超过 2，非零起点才会越走越远。','Above 1 the steps cross zero. Above 2 a nonzero start moves farther away.'],
    math:[tex`L(x)=x^2/2,\quad L'(x)=x`,tex`x_{k+1}=x_k-\eta x_k=(1-\eta)x_k`],
    assume:['固定一元二次损失 x²/2，常数学习率，只走 6 步。坐标超出时整张图换刻度。不能用这个阈值推断一般网络。','Only the scalar loss x²/2, six steps, constant learning rate. Axes expand as needed. Thresholds are specific to this loss.'],
    source:'Dive into Deep Learning · Gradient descent',
  }),
  temperature:lab({
    cue:/\bsoftmax\b|温度.{0,5}概率分布|temperature scaling|logit.{0,5}概率/i,
    title:['softmax 的温度','Softmax temperature'],
    why:['调高温度，原来排第 1 的选项会换成另一个吗？','Does raising the temperature change which option has the largest probability?'],
    controls: [
      domain(ctl('tau','目标温度','Target temperature',.2,5,2,.1),0.01,100,'softmax divides by the temperature, which must be positive'),
      ...['A','B','C'].map((v,i)=>domain(ctl('logit'+v,'分数 '+v,'Logit '+v,-4,4,2-i,.1),-100,100)),
    ],
    compare:['tau',.5,2],
    fields:[['probA','A 的概率','P(A)','%'],['probB','B 的概率','P(B)','%'],['probC','C 的概率','P(C)','%'],['sum','概率和','Total','%']],
    data:(p,t)=>{const v=soften(p,t).probs;return [...v.map(x=>x*100),100*v.reduce((a,b)=>a+b,0)]},
    marks:(_,e)=>[stop('base','温度 1','T = 1',0),stop('half','变到一半','Halfway',e/2),stop('end','目标温度','Target',e)],
    frame:(p,t)=>'T = '+fmt(soften(p,t).tau,2),
    hint:['左右拖上方的分数点。给 3 个分数加同一个数，看看概率变不变。','Move a score horizontally. Add the same constant to all three scores and compare.'],
    note:['温度越高，整体分配越接近均匀。正温度下分数顺序不变。分数相同时概率也相同。','Higher temperatures narrow the gaps. Positive temperature preserves order, including ties.'],
    math:[tex`p_i=\frac{\exp((z_i-m)/T)}{\sum_j\exp((z_j-m)/T)},\quad m=\max_j z_j`],
    assume:['3 个自拟 logit。温度从 1 变到目标值。只算概率，不抽词。显示的百分比有舍入。','Three sample logits. Temperature goes from 1 to the target. No sampling. Rounded percentages.'],
    source:'Stanford CS224N · Softmax temperature; Keras · temperature scaling',
  }),
  attention:lab({
    cue:/注意力(?:机制|分数|权重|计算)|自注意力|缩放点积|点积注意力|(?:dot.product|self|transformer)[ -]attention\b|\battention (?:mechanisms?|weights?|scores?)\b/i,
    title:['缩放点积注意力','Scaled dot-product attention'],
    why:['注意力权重最大的 token 会独占输出吗？','Does the token with the highest attention weight determine the entire output?'],
    controls: [
      domain(ctl('query','查询 q','Query q',-3,3,1,.1),-30,30),
      ...['A','B','C'].map((v,i)=>domain(ctl('key'+v,'键 '+v,'Key '+v,-3,3,i-1,.1),-30,30)),
      domain(ctl('last','C 的值','Value C',-6,8,0,.5),-100,100),
    ],
    inline:['wc','score'],duration:5,compare:['last',6,0],
    fields:[['out','已加到的值','Partial output','',4],['wc','C 的权重','Weight of C','%'],['sum','权重和','Total weight','%'],['score','C 的分数','Score C']],
    data:(p,t)=>{const a=attend(p,t);return [a.step>2?a.out:'—',a.step>=2?a.weights[2]!*100:'—',a.step>=2?a.weights.reduce((x,y)=>x+y,0)*100:'—',a.step?a.scores[2]!:'—']},
    marks:(_,e)=>[stop('dot','算点积','Dot products',1),stop('weights','分配权重','Softmax',2),stop('two','加完 A 和 B','A and B',4),stop('end','加完 3 项','Output',e)],
    frame:(p,t)=>attend(p,t).step+' / 5',
    hint:['拖查询点改变分配。再只改 C 的值，看看权重有没有动。','Drag the query to change the weights. Then change only the value of C.'],
    feedback:(p,t,zh)=>attend(p,t).step<2?zh?'查询和键只负责算分数。':'Queries and keys determine scores.':
      zh?'权重乘的是值。把 C 的值改成 0，权重要乘的数也变成了 0。':'Weights multiply values. A zero value contributes zero, even with a large weight.',
    note:['先用查询和键算出各项权重，再把值加权求和。','Compute weights from the query and keys. The output is a weighted sum of the values.'],
    caption:['自拟的 3 个 token，未读取真实模型','Three example tokens, no model run'],
    math:[tex`s_i=q k_i/\sqrt{d},\quad d=1`,tex`\alpha=\operatorname{softmax}(s),\quad o=\sum_i\alpha_i v_i`],
    assume:['单头、单个查询、键维度 1。A 和 B 的值为 2、4，C 可变。不含掩码和输出投影，不能据此解读模型意图。','One head, one query, scalar keys. Values 2, 4 and a variable C. No mask or projection. Teaching numbers only.'],
    source:'Dive into Deep Learning · Attention scoring functions',
  }),
}

export function filterAt(p:Params,t:number){
  const index=Math.min(8,Math.floor(t/.62+1e-8))
  const input=Array.from({length:16},(_,i)=>i%4<p.cut!?p.light!:p.dark!)
  const kernel=p.kind===0?[1,-1,1,-1]:[.25,.25,.25,.25]
  const cells=(i:number)=>[0,1,4,5].map(dx=>dx+i%3+4*Math.floor(i/3))
  const outputs=Array.from({length:9},(_,i)=>cells(i).reduce((s,k,j)=>s+input[k]!*kernel[j]!,0))
  return {input,kernel,index,outputs,area:cells(index),out:outputs[index]!}
}
export function chain(p:Params,t:number) {
  const z=p.x!*p.weight!,f=z*z,r=f-p.target!,dz=2*z*r+0
  return {step:Math.min(6,Math.floor(t+1e-8)),z,f,loss:r*r/2,df:r,dz,dw:p.x!*dz+0}
}
models.convolution=lab({
  cue:/卷积(?:核|窗口|层|运算|神经)|二维互相关|convolution(?:al)? (?:filter|layer|window|kernel)|cross.correlation.{0,8}image/i,
  title:['卷积窗口与互相关','Convolution window'],
  why:['同一块亮区，中间和边缘的输出会一样吗？','Does the same bright patch give the same response inside and at its edge?'],
  controls: [
    ctl('cut','左边占几列','Left columns',0,4,2,1,'',true),
    domain(ctl('light','左边的值','Left value',0,5,3,.5),0,255),
    domain(ctl('dark','右边的值','Right value',0,5,1,.5),0,255),
    pick('kind','核','Kernel',[['左右差','Contrast'],['平均','Mean']]),
  ],
  duration:4.96,compare:['kind',1,0],inline:['value'],
  fields:[['value','窗口结果','Current output'],['row','输出行','Output row'],['col','输出列','Output column']],
  data:(p,t)=>{const a=filterAt(p,t);return [a.out,Math.floor(a.index/3)+1,a.index%3+1]},
  marks:(_,e)=>[stop('start','左上角','First',0),stop('next','右移 1 格','Right one',.62),stop('row','换一行','Next row',1.86),stop('end','右下角','Last',e)],
  frame:(p,t)=>filterAt(p,t).index+1+' / 9',
  hint:['拖蓝框。对比时同一个窗口换成平均核。','Drag the window. Compare the same patch under an averaging kernel.'],
  note:['同一组系数在每个位置重复使用。左右差核把常数区域抵消，平均核则保留它。','The kernel is shared. A contrast kernel cancels constant regions while a mean kernel preserves them.'],
  math:[tex`Y_{ij}=\sum_{u,v=0}^1 X_{i+u,j+v}K_{uv}`],
  assume:['单通道 4 × 4 输入，各行相同。2 × 2 核不翻转，步幅 1，无补边，无偏置。采用深度学习常用的互相关。','Single 4 by 4 array with identical rows. 2 by 2 cross-correlation, no flipping, padding or bias. Stride 1.'],
  source:'Dive into Deep Learning · Convolutions for images',
})
models.backprop=lab({
  cue:/反向传播|反传梯度|链式法则.{0,5}梯度|backpropagation|backward propagation/i,
  title:['反向传播','Backpropagation'],
  why:['输出偏大，权重就一定该调小吗？','When a prediction is too large, should the weight always decrease?'],
  controls: [
    domain(ctl('weight','权重 w','Weight w',-2,2,-1,.1),-10,10),
    domain(ctl('x','输入 x','Input x',-3,3,2,.1),-20,20),
    domain(ctl('target','目标 y','Target y',0,8,3,.5),-100,100),
  ],
  duration:6,compare:p=>({...p,weight:p.weight===0?1:-p.weight!}),
  fields:[['grad','对 w 的梯度','Gradient for w'],['prediction','预测值','Prediction'],['loss','损失','Loss'],['inner','对 z 的梯度','Gradient for z']],
  data:(p,t)=>{const v=chain(p,t);return [v.step>=6?v.dw:'—',v.step>=2?v.f:'—',v.step>=3?v.loss:'—',v.step>=5?v.dz:'—']},
  inline:['grad','prediction','inner','loss'],
  marks:(_,e)=>[stop('pred','平方后','Prediction',2),stop('loss','算出损失','Loss',3),stop('returning','反传到 z','Gradient for z',5),stop('end','反传到 w','Gradient for w',e)],
  frame:(p,t,zh)=>chain(p,t).step<=3?(zh?'前向':'Forward'):(zh?'反向':'Backward'),
  hint:['把 w 从负数换成相反数。看损失和梯度分别怎么变。','Flip the sign of w. Compare loss and gradient separately.'],
  note:['平方让正负输入得到同一输出，局部导数却可能符号相反。梯度下降沿梯度的反方向调权重。','Squaring hides the sign. Its derivative keeps it. Gradient descent moves against the gradient.'],
  math:[tex`z=wx,\quad f=z^2,\quad L=(f-y)^2/2`,tex`\frac{\partial L}{\partial w}=(f-y)2zx`],
  assume:['自拟标量计算图，一个样本，演示向前计算和反向求导，不更新权重。','Scalar graph for one example, with a square activation and squared loss. No training update.'],
  source:'Dive into Deep Learning · Forward and backward propagation',
})
