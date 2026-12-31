import {digits,domain} from '../physics/controls.js'
import type {Collection} from './definitions.js'
import {clamp,ctl,fmt,lab,type Params,pick,stop,tex} from './lab-kit.js'
import {language} from './learners-context.js'
import {draws} from './statistics.js'
import {ints} from './step-film.js'

// Six centered observations (u, v) rotated together. The principal axes are known exactly.
// For the separating plane the perpendicular distance between convex hulls is 2b.
export function classAxes(p:Params){
  const a=p.spread!,b=p.gap!,r=p.angle!*Math.PI/180
  const vx=2*a*a/3,vy=b*b,tied=Math.abs(vx-vy)<=1e-12*Math.max(vx,vy)
  const normal=!!p.svm||vy>vx&&!tied
  const angle=r+(normal?Math.PI/2:0),f=Math.cos(angle),g=Math.sin(angle)
  const points=ints(6).map(i=>{
    const u=(i%3-1)*a,v=i<3?-b:b
    return {x:u*Math.cos(r)-v*Math.sin(r),y:u*Math.sin(r)+v*Math.cos(r),s:normal?v:u,cls:i<3?0:1}
  })
  return {vx,vy,f,g,points,tied,normal,kept:normal?3:0,variance:normal?vy:vx}
}
export function jacobian(p:Params,n:number){
  const m=p.weight!+(p.residual?1:0)
  const log=n===0?0:m===0?null:n*Math.log10(Math.abs(m)),sign=m<0&&n%2?-1:1
  const text=log===null?'0':log < -290?fmt(sign*10**(log-Math.floor(log)),5)+'e'+Math.floor(log):digits(m**n,6)
  return {m,log,sign,text}
}
type Point={x:number;y:number}
function gaussian(next:()=>number){
  const r=Math.sqrt(-2*Math.log(next())),a=2*Math.PI*next()
  return {x:r*Math.cos(a),y:r*Math.sin(a)}
}
export const rounds=8
export function posterior(y:number,a:number,beta:number,k:number){
  const power=(1-beta)**k
  return 1/(1+Math.exp(-2*a*Math.sqrt(power)*y/(1-power)))
}
// Equal prior at (-a,0) and (+a,0). Exact mixture reverse transition, no denoiser or network.
export function diffuse(p:Params){
  const beta=p.beta!,alpha=1-beta,a=p.dist!,u=draws(p.seed!),back=draws(p.resample!)
  const clouds:Point[][]=[ints(20).map(j=>({x:j%2?a:-a,y:0}))]
  for(let k=1;k<=rounds;k++){
    clouds.push(clouds[k-1]!.map(x=>{
      const z=gaussian(u)
      return {x:Math.sqrt(alpha)*x.x+Math.sqrt(beta)*z.x,y:Math.sqrt(alpha)*x.y+Math.sqrt(beta)*z.y}
    }))
  }
  for(let k=rounds;k>=1;k--){
    const prev=alpha**(k-1),den=1-alpha**k
    const c0=Math.sqrt(prev)*beta/den,ct=Math.sqrt(alpha)*(1-prev)/den,sd=Math.sqrt(beta*(1-prev)/den)
    clouds.push(clouds.at(-1)!.map(y=>{
      const origin=back()<posterior(y.x,a,beta,k)?a:-a
      if(k===1)return {x:origin,y:0}
      const z=gaussian(back)
      return {x:c0*origin+ct*y.x+sd*z.x,y:ct*y.y+sd*z.y}
    }))
  }
  return clouds
}
export function cloudFrame(p:Params,t:number){
  const index=Math.floor(clamp(t,0,2*rounds)),k=Math.min(index,2*rounds-index),clouds=diffuse(p)
  const now=clouds[index]!,x=now[0]!.x
  return {index,now,k,clouds,x,prob:k?posterior(x,p.dist!,p.beta!,k):Number(x>0)}
}
const seeded=(key:string,label:string,en:string,n:number)=>domain(ctl(key,label,en,1,100,n,1,'',true),0,4294967295,'a 32-bit random seed')
export const models:Collection={
  ...language,
  axesfit:lab({
    inline:['apart','var'],
    title:['主成分分析 PCA 与线性 SVM','PCA and linear SVM'],
    cue:/主成分分析|主成分方向|支持向量机|线性支持向量|\bPCA\b|\bSVM\b|principal component analysis|support vector machine/i,
    why:['把数据投到变化最大的方向，圆点和三角形就能分开吗？','Does projection onto the direction of greatest variance separate the classes?'],
    controls:[domain(ctl('spread','每排半宽','Half-width',.5,6,3,.1),.001,1e4,'positive half-width for each of two parallel rows'),
      domain(ctl('gap','半行距','Half-gap',.2,5,1,.1),.001,1e4,'positive margin for disjoint opposite classes'),ctl('angle','旋转','Rotation',-180,180,15,1,'°'),
      pick('svm','投影方向','Axis',[['PCA','PCA'],['SVM 法向','SVM normal']])],
    duration:4,compare:['svm',0,1],marks:()=>[stop('axis','选方向','Axis',1),stop('mid','投影中','Project',2.5),stop('end','落到轴上','Projected',4)],
    fields:[['apart','分开的配对','Pairs separated'],['var','沿轴方差','Variance'],['margin','SVM 间隔半宽','Half-margin']],
    data:(p,t)=>{const a=classAxes(p);return [t>=4?a.kept:'—',a.variance,p.gap!]},
    given:(_,zh)=>zh?'6 个点分两排，跨排同一列算 1 对。只看它们在一条轴上的位置。':'Three pairs across two rows. Compare positions on just one axis.',
    forecast:{direct:true,at:'end',label:'投影后分开的对数',en:'Separated pairs',unit:'',scale:()=>({min:0,max:3,start:1,step:1}),
      read:p=>classAxes(p).kept,explain:(p,_,zh)=>classAxes(p).normal?zh?'这条轴垂直两排，保留了排间差异。':'The axis is perpendicular to the rows and preserves the gap.':
        zh?'这条轴顺着两排，投影扔掉了区分类别的行距。':'This axis runs along the rows and drops the gap between classes.'},
    hint:['拖圆点改两排的间隔，比较 PCA 选的轴和分界线的法向。','Drag the dot to vary row spacing. Compare the PCA axis and the normal to the separator.'],
    note:(p,_,zh)=>{const a=classAxes(p);return p.svm?zh?'线性 SVM 取两排正中的分界线。沿法向投影，行距保留。':'The separator bisects the gap. Projection onto its normal retains row separation.':
      a.tied?zh?'两个方差相同，第一主成分不唯一，这里取沿排方向。':'The variances tie. The principal direction is nonunique. We choose the row direction.':
      zh?'只用位置算方差。沿排 '+fmt(a.vx)+'，跨排 '+fmt(a.vy)+'，PCA 取较大的方向。':'Variance along rows '+fmt(a.vx)+', across rows '+fmt(a.vy)+'. PCA uses the larger.'},
    assume:['两排各 3 个等权点，整体转动，方差除以 6。不标准化，SVM 为线性硬间隔。','Two rotated rows of three equally weighted points. Divide variance by six, no standardization. Linear hard-margin SVM.'],
    math:[tex`\sigma_u^2=\tfrac23 a^2,\quad \sigma_v^2=b^2`],
    source:'scikit-learn User Guide 2.5.1 and 1.4, PCA and SVM. Analytic symmetric example.',
  }),
  unroll:lab({
    title:['RNN 梯度消失与残差连接','RNN vanishing gradients and residual connections'],
    cue:/循环神经网络|梯度回传.{0,5}残差|梯度消失|梯度爆炸|残差连接|残差网络|\bRNN\b|vanishing gradients?|exploding gradients?|residual connection|recurrent neural network/i,
    why:['连乘 10 次，每次只剩一半。多接一条原样通过的路，梯度就一定稳定吗？','Halve the signal at every step. Does adding an identity shortcut always stabilize the gradient?'],
    controls:[domain(ctl('weight','单步系数','Weight',-1.5,1.5,.5,.05),-5,5,'scalar recurrence coefficient for a finite classroom trace'),
      domain(ctl('depth','展开步数','Unrolled steps',1,20,10,1,'',true),1,128,'1 to 128 scalar steps'),pick('residual','连接','Connection',[['普通','Plain'],['加残差','Residual']])],
    duration:p=>p.depth!,speed:2,compare:['residual',0,1],
    marks:p=>[stop('half','中途','Midway',Math.floor(p.depth!/2)),stop('end','传到起点','At start',p.depth!)],
    fields:[['grad','梯度','Derivative'],['factor','单步倍率','Factor'],['n','连乘次数','Factors']],
    data:(p,t)=>{const n=Math.floor(t),a=jacobian(p,n);return [a.text,a.m,n]},
    frame:(_,t,z)=>(z?'回传 ':'Back ')+Math.floor(t),hint:['拖图上的点回看。把系数改成 0，再比较两条回传路径。','Scrub the curve. Set the coefficient to zero and compare the two paths.'],
    note:(p,_,zh)=>{const v=Math.abs(jacobian(p,1).m);return v===1?zh?'每步大小不变，负号仍会翻转方向。':'Magnitude stays fixed. Negative factors still flip the sign.':
      v>1?zh?'每一步都放大。残差把单步系数加 1，也可能使它超过 1。':'Every step amplifies. Adding one to the factor can increase its magnitude beyond one.':
      zh?'每步缩小，回到早期的影响很快变弱。':'Each step shrinks the influence reaching earlier states.'},
    assume:['标量线性递推，共享系数，末端梯度为 1。显示绝对值的常用对数，零单列。','Scalar linear recurrence with shared weight, unit final gradient. Base-ten log magnitude. Zero separately marked.'],
    math:[tex`\frac{\partial h_T}{\partial h_{T-k}}=m^k,\quad m=w\ \text{or}\ 1+w`],
    source:'Dive into Deep Learning 8.5, BPTT. He et al., Deep Residual Learning (2016).',inline:['grad'],
  }),
  diffusion:lab({
    inline:['x'],
    title:['扩散模型的加噪与去噪','Diffusion model · noise and denoising'],
    cue:/扩散模型|扩散去噪|去噪扩散|扩散生成|\bDDPM\b|diffusion models?|denoising diffusion/i,
    why:['从同一团噪声往回抽两遍，描边的点一定回到原处吗？','If we sample twice from the same noisy cloud, must the outlined point return to its origin?'],
    controls:[domain(ctl('beta','每步噪声方差','Noise variance',.03,.8,.3,.01),.0001,.9999,'Gaussian variance strictly between 0 and 1 in this trace'),
      domain(ctl('dist','两中心半距','Half separation',.1,3,1,.1),.001,50,'two distinct symmetric support points'),seeded('seed','加噪种子','Forward seed',17),seeded('resample','反向种子','Reverse seed',5)],
    duration:2*rounds,speed:2.8,compare:['resample',5,6],
    marks:()=>[stop('noise','噪声端','Noisy end',rounds),stop('back','采样一半','Reverse halfway',12),stop('end','还原分布','Sampled',16)],
    fields:[['right','右端后验概率','Right posterior','%',3],['x','描边点横坐标','Tracked x'],['step','噪声级','Noise step']],
    data:(p,t)=>{const a=cloudFrame(p,t);return [100*a.prob,a.x,a.k]},
    frame:(_,t,z)=>(t<=rounds?z?'加噪 ':'Forward ':z?'反向 ':'Reverse ')+Math.min(Math.floor(t),16-Math.floor(t)),
    note:(p,t,z)=>{const a=cloudFrame(p,t);return t<8?z?'每步缩小当前坐标，再加独立的二维高斯噪声。':'Each step scales down the coordinates and adds independent Gaussian noise.':
      t<16?z?'只用当前位置算两个来源的相对概率，反向有多条可能的路。':'Use the current location to weight both possible origins. Several reverse paths remain possible.':
      a.x<0?z?'这次到左边，和起点相同。换一次反向抽样试试。':'This draw returned to the left. Change the reverse sample.':
        z?'这次去了右边。反向按条件分布抽取，不保存原来的身份。':'This draw went right. Reverse sampling uses a conditional distribution without original identity.'},
    hint:['点另一枚反向种子。对比第 8 步完全相同的噪声和后面的路径。','Switch the reverse seed. Compare the identical noisy step eight and later paths.'],
    assume:['两个等权点，20 个分层样本，8 步高斯链。按精确条件概率抽取。坐标无量纲，超出画面时等比缩放。','Two equal point masses, 20 stratified samples and eight Gaussian steps. Exact conditionals. Equal unitless scales expand as needed.'],
    math:[tex`x_t=\sqrt{1-\beta}\,x_{t-1}+\sqrt\beta\,\epsilon_t,\quad\epsilon_t\sim N(0,I)`],
    source:'Ho et al., Denoising Diffusion Probabilistic Models (2020), equations 2–7. Analytic two-point prior.',
  }),
}
