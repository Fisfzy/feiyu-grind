import {digits,domain} from '../physics/controls.js'
import {geometry} from './approximations-cells.js'
import type {Collection} from './definitions.js'
import {ctl,lab,type Params,stop,tex} from './lab-kit.js'

// ℓ²(N₀) 中的单位向量 x_j=e^(−ijθ)/√n, j<n。右移后的第 n 项不能截掉。
export function unilateral(p:Params){
  const r=p.radius!,angle=p.angle!*Math.PI/180,n=p.terms!,c=1/Math.sqrt(n)
  const head=Array.from({length:Math.min(8,n)},(_,j)=>({re:c*Math.cos(j*angle),im:-c*Math.sin(j*angle)}))
  const first=r*c,inside=Math.abs(1-r)*c,last=c
  const residual=Math.hypot(first,Math.sqrt(n-1)*inside,last)
  return {r,angle,n,head,c,first,inside,last,residual,re:r*Math.cos(angle),im:r*Math.sin(angle),part:r<1?0:r===1?1:2}
}
const spectrumTerms=[['剩余谱','Residual spectrum'],['连续谱','Continuous spectrum'],['预解集','Resolvent set']] as const
export const spectrumName=(i:number,zh:boolean)=>spectrumTerms[i]![zh?0:1]

// 长度 16，正交规范。细节从细到粗保存，重建时反向逐级添加。
export function multiresolution(p:Params,level:number){
  const input=Array.from({length:16},(_,i)=>Number((i-p.start!+16)%16<p.width!))
  const bins=input.map((_,k)=>{
    let re=0,im=0
    input.forEach((v,i)=>{re+=v*Math.cos(k*i*Math.PI/8);im-=v*Math.sin(k*i*Math.PI/8)})
    // 连续 w 个 1 的 DFT 在 k·w 是 16 的倍数（k 非 0）时严格为 0。
    if(k&&k*p.width!%16===0)return {mod:0,phase:0}
    const tol=64*Number.EPSILON*p.width!
    return {mod:Math.hypot(re,im),phase:Math.atan2(Math.abs(im)<tol?0:im,Math.abs(re)<tol?0:re)*180/Math.PI}
  })
  const bands:number[][]=[]
  let u=input
  while(u.length>1){
    const d:number[]=[],a:number[]=[]
    for(let i=0;i<u.length;i+=2){
      a.push((u[i]!+u[i+1]!)*Math.SQRT1_2)
      d.push((u[i]!-u[i+1]!)*Math.SQRT1_2)
    }
    bands.push(d);u=a
  }
  const mean=u[0]!,energy=bands.flat().reduce((s,v)=>s+v*v,mean*mean)
  for(let i=bands.length-1;i>=0;i--){
    u=u.flatMap((v,k)=>{
      const d=i>=4-level?bands[i]![k]!:0
      return [(v+d)*Math.SQRT1_2,(v-d)*Math.SQRT1_2]
    })
  }
  // 16 个等权点的 Haar 逆变换只产生分母为 16 的约数的二进制分数。
  u=u.map(v=>Math.round(v*16)/16)
  return {input,bins,bands,mean,energy,out:u,error:Math.sqrt(input.reduce((s,v,i)=>s+(v-u[i]!)**2,0))}
}

// −u''=δ_a，P1 Galerkin。刚度条目 (−n, 2n, −n)，载荷是帽函数在 a 处的值。
export function elements(p:Params){
  const a=p.load!,n=p.elements!,j=Math.min(n-1,Math.floor(n*a)),f=n*a-j
  const rhs=Array<number>(n+1).fill(0),u=rhs.slice(),diag=rhs.slice()
  rhs[j]=1-f;rhs[j+1]=f
  for(let i=1;i<n;i++){
    const fac=i===1?0:n/diag[i-1]!
    diag[i]=2*n-fac*n;u[i]=rhs[i]!+fac*u[i-1]!
  }
  for(let i=n-1;i>=1;i--)u[i]=(u[i]!+n*u[i+1]!)/diag[i]!
  const exact=a*(1-a),value=u[j]!*(1-f)+u[j+1]!*f
  return {u,rhs,j,f,exact,value,error:Math.abs(exact-value),a,n}
}
const stages=(t:number)=>Math.min(4,Math.floor(Math.max(t-2,0)))
export const models:Collection={
  ...geometry,
  spectrumshift:lab({
    cue:/算子(?:的)?谱|单侧(?:右)?移位|右移算子|^移位算子$|算子.{0,4}连续谱|operator spectrum|spectrum of (?:an? |the )?(?:bounded )?(?:operator|(?:unilateral |right )?shift)|unilateral shift/i,
    title:['算子的谱与单侧右移','Operator spectrum and the unilateral shift'],
    why:['右移找不到非零特征向量。是不是每个 λ 都能把移位方程倒过来解？','No nonzero eigenvectors for the right shift. Can we invert the shifted equation for every λ?'],
    controls:[domain(ctl('radius','λ 的模','Modulus of λ',0,1.5,1,.05),0,1000),
      domain(ctl('angle','辐角','Argument',-180,180,0,15,'°'),-36000,36000),
      domain(ctl('terms','非零项 N','Nonzero terms N',1,128,8,1,'',true),1,1e8,'finite sequence length N from 1 to 10⁸')],
    duration:6,compare:['terms',128,8],
    fields:[['zone','位置','Region'],['residual','残差范数','Residual norm','',7],['tail','尾项模','Tail magnitude','',7],
      ['eigen','有非零特征向量','Has eigenvector'],['resolvent','逆范数上界','Inverse norm bound','',6]],
    inline:['zone','residual','tail','eigen'],
    data:(p,t,zh)=>{const a=unilateral(p);return [t>=6?spectrumName(a.part,zh):'—',t>=4?a.residual:'—',t>=4?a.last:'—',t>=2?zh?'无':'No':'—',a.r>1&&t>=6?1/(a.r-1):'—']},
    marks:()=>[stop('start','右移补 0','Shift',0),stop('exact','比较首项','First term',2),stop('ends','算两端残差','End terms',4),stop('end','定位谱','Spectrum',6)],
    hint:['拖动半径，点单位圆内、边界或圆外。固定模 1 增大 N，观察右移后末端多出的一项。','Drag the radius or choose a region. With modulus 1, raise N and keep the new tail term after shifting.'],
    note:(p,t,zh)=>{
      const a=unilateral(p)
      if(t<4)return zh?'右移在最前面添 0。若 λ 非零，从首项依次推出每项都是 0。λ 为 0 时，右移也不会丢掉任何项。':'The shift inserts zero. For nonzero λ the first equation forces all terms to vanish in turn. At zero the shift still loses no entries.'
      if(a.r===1)return zh?'中间各项抵消。首尾各剩 1/√N，合起来趋近 0。若有有界逆，单位向量也得趋近 0，矛盾。':'Only two ends of size 1/√N survive. A bounded inverse would force these unit vectors to shrink to zero.'
      return a.r<1?(zh?'想让 (S−λI)x 等于首项为 1、其余为 0 的向量，λ=0 时首项对不上，其余情形递推会越长越大。':'To reach (1,0,…) under S−λI, zero λ fails at the first entry. Otherwise the required entries grow in magnitude.'):
        (zh?'圆外的 1/λ 模小于 1。逆可以按 S/λ 的幂展开，范数由几何级数控制。':'Outside the disk, powers of S/λ form a convergent inverse expansion. A geometric series bounds the norm.')
    },
    assume:['复数平方可和序列，单侧右移 S。图只取前 8 项方向，范数计入全部 N+1 项。圆内值域不稠密，因伴随左移有对应特征向量。','Complex square-summable sequences. First eight phases shown. Norm uses N+1 entries. Adjoint eigenvectors obstruct dense range inside.'],
    caption:['箭头只画相位，柱高是残差的模。尾项单独列出。','Arrows show phase only. Bars show residual magnitudes, including the tail.'],
    math:[tex`Sx=(0,x_0,x_1,\ldots)`,tex`x_j=e^{-ij\theta}/\sqrt{N}\ (0\le j<N)`,tex`\|(S-\lambda I)x\|^2=\frac{r^2+(N-1)(1-r)^2+1}{N}`],
    source:'P. Garrett, University of Minnesota, Examples of spectra of operators, one-sided shifts',
  }),
  haar:lab({
    cue:/小波(?:分析|分解|变换|与多分辨率)|^(?:讲讲)?小波(?:怎么回事)?$|多分辨率分析|(?:哈尔|Haar\s*)小波|haar (?:transform|basis)|wavelet(?:s|\b)|multiresolution analysis/i,
    title:['Haar 小波与多分辨率分析','Haar wavelets and multiresolution analysis'],
    why:['脉冲从第 3 格移到第 11 格，只看各频率的幅度，能看出它何时出现吗？','Move the pulse from slot 3 to 11. Can Fourier magnitudes alone tell when it occurred?'],
    controls:[ctl('start','起点编号（从 0 数）','Start index (zero-based)',0,15,2,1,'',true),
      ctl('width','脉冲格数','Pulse width',1,16,1,1,'',true)],
    duration:6,compare:p=>({...p,start:(p.start!+8)%16}),
    fields:[['distance','重建误差范数','Reconstruction error','',6],['amp','第 1 频格幅度','DFT bin 1 magnitude','',5],
      ['phase','第 1 频格相位','DFT bin 1 phase','°',4],['energy','系数平方和','Sum of coefficient squares','',5],['level','已加细节层','Detail layers','',0]],
    inline:['distance','amp','phase'],
    data:(p,t)=>{const k=stages(t),a=multiresolution(p,k),b=a.bins[1]!
      return [t>=2?a.error:'—',t>=1?b.mod:'—',t>=1&&b.mod>1e-10?b.phase:'—',t>=6?a.energy:'—',k]},
    marks:()=>[stop('start','移脉冲','Pulse',0),stop('fft','看幅度','Magnitude',1),stop('mean','只留均值','Mean',2),stop('half','加两层','Two details',4),stop('end','补全细节','All details',6)],
    hint:['拖脉冲起点，按层补回细节。平移前后对照幅度、相位和每层系数的位置。','Drag the pulse start and add detail layers. Compare magnitude, phase and coefficient location before and after a shift.'],
    note:(_p,t,zh)=>t<2?(zh?'循环平移让各频格多一个相位因子，模保持原样。丢掉相位会丢掉这部分时间信息。':'A cyclic shift multiplies each Fourier bin by a phase factor. Its magnitude stays fixed.'):
      (zh?'一对数的和与差各除以 √2。先把均值铺满，再从粗到细加回差别。格子中的正负号给出方向。':'Divide each pair sum and difference by √2. Start with the mean, then add differences from coarse to fine. Signs indicate direction.'),
    assume:['16 格，单位脉冲块在末尾循环接回。DFT 正变换不归一化，零幅相位未定义。正交 Haar 用 4 级二分。','16 samples with a wrapped unit-height block. Unscaled forward DFT, no phase at zero magnitude. Four orthonormal Haar levels.'],
    caption:['频率行按 k 排，其余按时间格对齐。小波的 ± 是差的符号。','Frequency row uses bin k. Other rows align with time. ± gives detail sign.'],
    math:[tex`a=(x+y)/\sqrt2,\quad d=(x-y)/\sqrt2`,tex`|X'_k|=|e^{-2\pi i k s/16}X_k|`],
    source:'Caltech, Wavelets at home, Haar multiresolution · DFT shift theorem',
  }),
  finiteelement:lab({
    cue:/有限元(?:法|分析|近似|网格)?|伽辽金法|伽略金法|finite element|\bFEM\b|galerkin method/i,
    title:['有限元网格与误差','Finite element mesh and error'],
    why:['先用 2 段，把折点放在节点上。换成 3 段更细，折点高度也一定更准吗？','Two elements catch the kink at a node. Will a finer mesh of three give a better peak?'],
    controls:[domain(ctl('elements','均匀单元数','Elements',1,16,3,1,'',true),1,4096,'up to 4096 linear elements in this direct solve'),
      ctl('load','集中力位置 a','Point load a',0,1,.5,.01)],
    duration:6,compare:['elements',2,3],
    fields:[['height','折点处有限元值','FEM value at load','',7],['exact','真值','Exact','',7],
      ['error','最大绝对误差','Maximum absolute error','',7],['step','单元长度','Element length','',6],['left','左节点权重','Left weight','',6]],
    inline:['height','exact','error','left'],
    data:(p,t)=>{const a=elements(p);return [t>=4?a.value:'—',t>=6?a.exact:'—',t>=6?a.error:'—',1/a.n,1-a.f]},
    marks:()=>[stop('start','标载荷','Load',0),stop('load','分给节点','Assemble',2),stop('solve','解节点值','Solve',4),stop('end','对照真值','Check exact',6)],
    forecast:{at:'end',label:'集中力位置的有限元高度',en:'FEM height under the point load',unit:'',direct:true,
      scale:()=>({min:0,max:.3,step:.001,start:.15}),read:(p)=>elements(p).value,
      explain:(p,_t,zh)=>{const a=elements(p)
        return a.error<1e-11?(zh?'折点正好在节点上，两段直线都能表示。':'The kink falls on a node, so both straight pieces fit exactly.'):
          (zh?'折点在单元内部。有限元把两端点用直线接起来，低了 '+digits(a.error,5)+'。':'The kink lies inside an element. Joining its ends cuts off '+digits(a.error,5)+' of the peak.')}},
    given:(p,zh)=>zh?'长 1，两端固定，单位集中力在 '+p.load+'，真解峰高 '+digits(p.load!*(1-p.load!),6)+'。把区间均分成 '+p.elements+' 段，用直线连接节点。':'Unit interval, fixed ends. Unit load at '+p.load+', exact peak '+digits(p.load!*(1-p.load!),6)+'. Join nodes of '+p.elements+' equal elements.',
    hint:['先标估计高度，再拖集中力。让折点落到节点上，再移入单元内部。','Mark a height, then drag the load onto a node and into an element.'],
    note:(p,t,zh)=>{const a=elements(p)
      if(t<4)return zh?'把单位载荷按左右帽函数的值分到两个节点。固定端上的份额由支座承担。':'Distribute the unit load by the two hat functions. Fixed ends take their share as reactions.'
      return a.error<1e-11?(zh?'这次折点在节点上，两段直线能拼出真解。':'The kink is a node. The linear pieces reproduce the exact solution.'):
        (zh?'含折点的那段只能连直线。两端值都对，段内还是削掉了峰。':'The element containing the kink draws one straight line. Accurate end values still miss the peak.')
    },
    assume:['无量纲单位区间，线性单元，零边界，单位点载荷。边界受力由固定端承受。三对角消元求节点，真解分段线性，最大误差在折点。','Dimensionless unit interval with linear elements, zero end values and unit point load. End loads go to supports. Tridiagonal solve. Piecewise linear exact solution gives peak error at the kink.'],
    caption:['虚线为真解。蓝线为单元解。节点太密时抽画标记，求解仍用全网格。','Dashed exact, blue FEM. Dense node markers thinned only for display.'],
    math:[tex`-u''=\delta_a,\quad u(0)=u(1)=0`,tex`u(x)=\min(x,a)(1-\max(x,a))`,tex`K_{i,:}=n(-1,2,-1),\quad f_i=\phi_i(a)`],
    source:'Driscoll & Braun, Fundamentals of Numerical Computation 10.6, Galerkin FEM · 1D Green function verified by the derivative jump',
  }),
}
