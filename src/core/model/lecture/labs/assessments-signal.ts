import {digits,domain} from '../physics/controls.js'
import type {Collection} from './definitions.js'
import {ctl,lab,type Params,pick,stop,tex} from './lab-kit.js'

export type Rect={x:number;y:number;w:number;h:number}
// 题面与拖动的数以可往返的十进制写法为准。先在同一整数刻度上求交，
// 否则 (12.2 + 20) − 12.2 会把完全包含的 20 px 算大，改变严格阈值的判断。
function span(startA:number,sizeA:number,startB:number,sizeB:number){
  const parts=[startA,sizeA,startB,sizeB].map(n=>{
    const [s,e='0']=String(n).split('e'),[whole,rest='']=s!.split('.')
    return {units:BigInt(whole+rest),places:rest.length-Number(e)}
  })
  const places=Math.max(...parts.map(n=>n.places))
  const at=(i:number)=>parts[i]!.units*10n**BigInt(places-parts[i]!.places)
  const leftA=at(0),a=at(1),leftB=at(2),b=at(3)
  const rightA=leftA+a,rightB=leftB+b
  const length=(rightA<rightB?rightA:rightB)-(leftA>leftB?leftA:leftB)
  return {a,b,common:length>0n?length:0n,places}
}

// 大整数面积分别转换会舍入两次。仅在取最终比值时舍入，保留阈值两侧的相邻数。
function areaRatio(n:bigint,d:bigint){
  if(!n||d<=BigInt(Number.MAX_SAFE_INTEGER))return Number(n)/Number(d)
  const gap=d.toString(2).length-n.toString(2).length
  // IoU 在 [0, 1] 内，保留尾数的 52 位，并以最小可表示单位 2⁻¹⁰⁷⁴ 为界。
  const shift=Math.min(1074,52+gap+Number((n<<BigInt(gap))<d))
  const scaled=n<<BigInt(shift),whole=scaled/d,twice=2n*(scaled%d)
  const up=twice>d||twice===d&&whole%2n===1n
  return Number(whole+BigInt(up))*2**-shift
}

export function overlap(a:Rect,b:Rect){
  const x=Math.max(a.x,b.x),y=Math.max(a.y,b.y)
  const u=span(a.x,a.w,b.x,b.w),v=span(a.y,a.h,b.y,b.h)
  const shared=u.common*v.common,total=u.a*v.a+u.b*v.b-shared
  const w=Number(u.common+'e-'+u.places),h=Number(v.common+'e-'+v.places)
  const area=(n:bigint)=>Number(n+'e-'+(u.places+v.places))
  return {x,y,w,h,intersection:area(shared),union:area(total),iou:areaRatio(shared,total)}
}
export const iouOrder=(iou:number,cut:number)=>iou===cut?0:iou>cut?1:-1
export const reference:Rect={x:20,y:10,w:40,h:30}
export function proposals(p:Params,t:number){
  const boxes=[{...reference,x:10},{x:p.x!,y:p.y!,w:p.width!,h:p.height!},{...reference,x:30}]
  const scores=[.9,p.winner?.95:.8,.7],order=[0,1,2].sort((i,j)=>scores[j]!-scores[i]!)
  const kept:number[]=[],removed:number[]=[]
  let active=-1
  for(let step=0;step<Math.floor(t/2);step++){
    const winner=order.shift()
    if(winner===undefined)break
    active=winner;kept.push(winner)
    for(let k=order.length-1;k>=0;k--){
      const j=order[k]!
      if(iouOrder(overlap(boxes[j]!,boxes[winner]!).iou,p.cut!)>0){removed.push(j);order.splice(k,1)}
    }
  }
  const pair=overlap(boxes[0]!,boxes[1]!),against=boxes.map(q=>overlap(reference,q).iou)
  return {boxes,scores,kept,removed,active,pair,against,order}
}

// 4 kHz 解析试验信号。截取周期 Hann 窗，直接求傅里叶和。振幅使用窗的相干增益归一化。
export const signal=(p:Params,s:number)=>{
  const t=s/4000,a=Math.cos(2*Math.PI*500*t),b=Math.cos(2*Math.PI*p.tone!*t)
  return p.kind?s<320?a:b:(a+b)*.5
}
export function analyze(p:Params,center:number){
  const N=p.samples!,middle=Math.floor(N/2)
  const a=Array.from({length:N},(_,i)=>signal(p,center-middle+i)*(.5-.5*Math.cos(2*Math.PI*i/N)))
  // 周期 Hann 窗只把整数频点搬到本格及相邻 2 格。只有窗口内确实是整段余弦，
  // 且正、负频率的移位都在这些格以外时才判为严格的零。跨换音点时直接求和。
  const start=center-middle
  const tones=!p.kind?[500,p.tone!]:start+N-1<320?[500]:start+1>=320?[p.tone!]:[]
  const nullBin=(hz:number)=>{
    const k=Math.abs(hz)*N/4000
    return Number.isInteger(k)&&k>1&&k<N-1
  }
  return (hz:number)=>{
    if(tones.length&&tones.every(q=>nullBin(hz-q)&&nullBin(hz+q)))return 0
    let x=0,y=0
    for(let i=0;i<N;i++){
      const θ=2*Math.PI*hz*i/4000
      x+=a[i]!*Math.cos(θ);y-=a[i]!*Math.sin(θ)
    }
    return (hz===0||hz===2000?2:4)*Math.hypot(x,y)/N
  }
}
export const centers=Array.from({length:41},(_,i)=>16*i)
export const bins=Array.from({length:49},(_,i)=>31.25*i)
// 两组对照反复拖时间时复用各自的纯数值图。缓存无课文、学生或会话数据。
const spectra=new Map<string,number[][]>()
export function spectrum(p:Params){
  const key=[p.kind,p.samples,p.tone].join(',')
  const hit=spectra.get(key)
  if(hit)return hit
  const m=centers.map(c=>bins.map(analyze(p,c)))
  if(spectra.size>=4)spectra.delete(spectra.keys().next().value!)
  spectra.set(key,m)
  return m
}
export function frameSpec(p:Params,t:number){
  const ms=160*t/8,at=analyze(p,4*ms),span=p.samples!/4
  return {ms,span,delta:4000/p.samples!,a:at(500),b:at(p.tone!),midpoint:at((500+p.tone!)/2),at}
}
const coordinate=(key:string,zh:string,en:string,v:number,length=false)=>domain(ctl(key,zh,en,length?1:0,80,v,1,'px'),length?.001:-1e5,1e5)
export const signals:Collection={
  nms:lab({
    cue:/目标检测|交并比|非极大(?:值)?抑制|边界框|\bIoU\b|\bNMS\b|non.maximum suppression|object detection|intersection over union/i,
    title:['目标检测的 IoU 与非极大值抑制','Object detection, IoU and non-maximum suppression'],
    why:['置信度最高的框，一定最贴近标注吗？框 A 压掉 B，B 还能再压掉 C 吗？','Does the highest score guarantee the best fit? If A suppresses B, can B still suppress C?'],
    controls:[coordinate('x','B 左边','B left',20),coordinate('y','B 上边','B top',10),
      coordinate('width','B 宽','B width',40,true),coordinate('height','B 高','B height',30,true),
      ctl('cut','抑制阈值','NMS threshold',0,1,.5,.01),pick('winner','B 置信度','B score',[['0.80','0.80'],['0.95','0.95']])],
    duration:6,compare:['winner',1,0],art:['computer/nms-car'],
    fields:[['iou','A 与 B 的 IoU','IoU of A and B','',5],['area','相交面积','Intersection','px²',5],
      ['union','并集面积','Union','px²',5],['target','B 与标注的 IoU','B with truth','',5],['kept','已保留','Kept'],['removed','已抑制','Suppressed']],
    inline:['iou','kept','removed','target'],
    data:(p,t)=>{const a=proposals(p,t),names=(v:number[])=>v.map(j=>'ABC'[j]).join(' ')||'—'
      return [a.pair.iou,a.pair.intersection,a.pair.union,a.against[1]!,names(a.kept),names(a.removed)]},
    marks:p=>{const n=proposals(p,6).kept.length
      return [stop('start','候选框','Candidates',0),stop('first','选最高分','Highest score',2),
        ...(n>2?[stop('second','选次高分','Next score',4)]:[]),stop('end','剩下的框','Kept',6)]},
    frame:(p,t,zh)=>{const a=proposals(p,t);return a.active<0?'IoU':(zh?'选中 ':'Pick ')+'ABC'[a.active]},
    hint:['拖 B 中心。把阈值调到两框 IoU，再让 B 的分数最高。点框下的字可切分数。','Drag B. Match the threshold to the IoU. Raise B to the top score using the score row.'],
    note:(_p,t,zh)=>t<2?(zh?'与标注的重叠评价定位。候选框之间的重叠用于去重。':'Overlap with truth evaluates localization. Overlap between candidates drives suppression.'):
      (zh?'每次只让当前最高分的框抑制其余框。被删的框不能再去抑制别人。等于阈值时保留。':'Only the top remaining box suppresses others. Removed boxes never suppress. Equality at the threshold survives.'),
    assume:['同类、互异分数、轴对齐连续矩形。按面积算，不给边长加 1。IoU 严格大于阈值时抑制。','One class, distinct scores, continuous axis-aligned rectangles. No plus-one convention. Strict IoU threshold.'],
    caption:['虚线是固定标注，点线表示已抑制，位置按像素等比例缩放。','Dashes are ground truth, dots suppressed boxes. Equal scale on both axes.'],
    math:[tex`{\rm IoU}(A,B)=\frac{|A\cap B|}{|A|+|B|-|A\cap B|}`],
    source:'Torchvision ops.nms · strict IoU threshold',
  }),
  windowed:lab({
    cue:/频谱图.{0,5}(?:窗口|窗长|时频)|语谱图|声谱图|时频分辨率|短时傅里叶|短时频谱|语音频谱|(?:窗口|窗长).{0,6}频谱图|\bSTFT\b|spectrogram|short.time Fourier|time.frequency resolution/i,
    title:['语音分析的声谱图与短时傅里叶变换','Spectrogram and short-time Fourier transform'],
    why:['两个频率挨得近，又想看清换音的时刻。把分析窗加长，两件事都会更清楚吗？','Will a longer window sharpen both nearby frequencies and the instant of a change?'],
    controls:[domain(ctl('samples','窗内样本','Window samples',16,256,16,16,'',true),8,1024),
      domain(ctl('tone','第二个频率','Second tone',500,1300,625,25,'Hz'),1,1500),
      pick('kind','信号','Signal',[['两个音同时响','Together'],['80 ms 换音','Switch at 80 ms']])],
    duration:8,compare:['samples',256,16],
    fields:[['span','窗长','Window time','ms',5],['delta','原始频点间隔','Unpadded bin spacing','Hz',6],
      ['low','500 Hz 振幅','500 Hz amplitude','',5],['high','第二频率振幅','Second amplitude','',5],['middle','中间频率振幅','Midpoint amplitude','',5]],
    inline:['span','delta','middle'],
    data:(p,t)=>{const a=frameSpec(p,t);return [a.span,a.delta,a.a,a.b,a.midpoint]},
    marks:()=>[stop('start','开始','Initial',0),stop('before','切换前 8 ms','72 ms',3.6),stop('mid','80 ms','80 ms',4),stop('end','末帧','End',8)],
    frame:(_,t)=>digits(t*20,5)+' ms',
    hint:['拖窗中心，比较 16 和 256 个样本。再切到 80 ms 换音，看换音前 8 ms 的切片。','Drag the center. Compare 16 and 256 samples. Switch tones at 80 ms and inspect the slice 8 ms earlier.'],
    note:(p,_t,zh)=>p.kind?(zh?'窗只要跨过 80 ms，就会同时收进前后两段。拖到换音前，长窗仍可能收到后半段。':'A window straddling 80 ms includes both segments. Long windows may include the later tone even before the change.'):
      (zh?'随时间拖动，两个音一直都在。短窗中两峰可能挤成一个，出现亮暗起伏。加长窗再看中间的谷。':'Both tones persist. A short window can blend them and vary in brightness. Try a longer window and check the valley.'),
    assume:['自造余弦信号，采样率 4 kHz。周期 Hann 窗，边缘用原信号延拓。图按 4 ms、31.25 Hz 取样，频点间隔不能直接当分辨率。','Synthetic cosines sampled at 4 kHz. Periodic Hann, signal continued at edges. Display every 4 ms and 31.25 Hz. Bin spacing alone is not resolution.'],
    caption:['颜色越深振幅越大，右侧是同一时刻的振幅切片。无录音。','Stronger shading means higher amplitude. Right slice follows the time cursor. Synthetic signal.'],
    math:[tex`T=N/f_s,\quad\Delta f=f_s/N`,tex`X_t(f)=\sum_{j=0}^{N-1} x_{t+j-\lfloor N/2\rfloor} w_j e^{-2\pi i f j/f_s}`,
      tex`w_j=(1-\cos(2\pi j/N))/2`],
    source:'librosa.stft · window length · Handbook of Speech Processing 11.5',
  }),
}
