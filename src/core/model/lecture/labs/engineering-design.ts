import {digits,domain} from '../physics/controls.js'
import type {Collection} from './definitions.js'
import {ctl,lab,type Params,pick,stop,tex} from './lab-kit.js'

export function fittsLaw(p:Params){
  const ratio=p.distance!/p.width!,id=Math.log2(1+ratio)
  return {ratio,id,ms:p.offset!+p.slope!*id}
}
export function chartScale(p:Params,t:number){
  const data=[p.a!,p.b!],min=Math.min(...data),max=Math.max(...data),area=p.form!>=2
  const base=p.form===1?min*(p.cut!/100)*Math.min(1,t/4):0
  const top=max||1
  const size=data.map(v=>area?(p.form===2?Math.sqrt(v/top):v/top):(v-base)/(top-base))
  const marks=size.map(x=>area?x*x:x)
  return {data,area,base,top,size,marks,actual:p.a!?p.b!/p.a:null,apparent:marks[0]?marks[1]!/marks[0]:null}
}
export const hci:Collection={
  fitts:lab({
    cue:/菲[茨兹]定律|费[茨兹]定律|目标获取任务|\bfitts(?:['’]s?)?(?:定律| law|\b)/i,
    title:['Fitts 定律与指向动作','Fitts’ law and pointing'],
    why:['近处的窄条和远处的宽条，哪一个更容易点中？','Is a thin target close by easier to hit than a wide one farther away?'],
    controls:[domain(ctl('distance','中心距 D','Distance D',60,300,120,5,'px'),.001,1e6),
      domain(ctl('width','沿移动方向的宽 W','Width W',8,96,16,2,'px'),.001,1e6),
      domain(ctl('offset','截距 a','Intercept a',0,200,80,5,'ms'),-1e5,1e5),
      domain(ctl('slope','斜率 b','Slope b',10,250,100,5,'ms/bit'),0,1e5)],
    duration:4,compare:p=>({...p,width:p.width===64?16:64}),
    fields:[['id','难度指数','Index of difficulty','bit',4],['estimate','预计用时','Estimated time','ms',2],['ratio','距离 / 宽度','Distance / width','',4]],
    inline:['id','estimate','ratio'],
    data:p=>{const a=fittsLaw(p);return [a.id,a.ms>=0?a.ms:'—',a.ratio]},
    marks:()=>[stop('start','找起点','Locate start',0),stop('aim','对照宽度','Compare width',2),stop('end','估计用时','Estimate time',4)],
    hint:['点起点，再点目标条。比较远宽和近窄。用同一设备，分清单次计时和一组动作的预测。','Press start, then hit the strip. Compare a wide distant target with a narrow near one. Separate a single trial from a fitted estimate.'],
    note:(p,_,zh)=>fittsLaw(p).ms<0?(zh?'这组系数外推到负时间。请换用在这段距离和宽度上标定的系数。':'These coefficients extrapolate to negative time. Refit for this range.'):
      (zh?'D 和 W 同倍放大，难度指数不变。自己试时从按下起点计到按中目标，按偏可以继续。':'Scaling both D and W leaves the index unchanged. Timing runs from pressing start to hitting the target, including misses.'),
    assume:['Shannon 写法。横向点选，用名义宽度。a、b 是示例值，实际要分设备和人测。画面等比适配，实测只留在当前画面，键盘不计时。','Horizontal pointing with nominal width. Illustrative a and b require calibration by device and user. D and W scale together. Local pointer times only.'],
    caption:['横向等比缩放。点按时间含反应和纠偏，单次用时有波动。','Horizontal lengths rescaled together. Single trials include reaction and corrections.'],
    math:[tex`ID=\log_2(1+D/W)`,tex`MT=a+b\,ID`],
    source:'MacKenzie, Fitts’ law, Handbook of Human-Computer Interaction (2018)',
  }),
  encoding:lab({
    cue:/可视化编码|图表误导|误导(?:性|的)?(?:图表|坐标轴)|截断(?:纵轴|坐标轴)|柱状图.{0,5}(?:零|起点)|面积编码|visual encoding|misleading (?:chart|ax[ei]s)|truncated (?:y.?axis|axis)|proportional symbols?/i,
    title:['可视化编码与误导的坐标轴','Visual encoding and misleading axes'],
    why:['80 和 100 差 25%。为什么两根柱子能画出 3 倍多的差距？','Why can 80 and 100 look more than threefold apart on a bar chart?'],
    controls:[pick('form','画法','Encoding',[['从 0 画柱','Zero bars'],['截断纵轴','Cut axis'],['面积正比','Area ∝ value'],['半径正比','Radius ∝ value']],1),
      ...['a','b'].map((key,i)=>domain(ctl(key,'数值 '+'AB'[i],'Value '+'AB'[i],0,160,i?100:80,1),0,1e10)),
      domain(ctl('cut','起点占较小值','Base / smaller',0,95,90,1,'%'),0,99.9999,'起点须低于较小的正值 / base must lie below the smaller positive value')],
    duration:4,compare:p=>({...p,form:p.form!^1}),
    fields:[['seen','B / A 图形比','Mark ratio B / A','',6],['data','B / A 数值比','Data ratio B / A','',6],['base','纵轴起点','Axis base','',6]],
    inline:['seen','data','base'],
    data:(p,t)=>{const a=chartScale(p,t);return [a.apparent??'—',a.actual??'—',a.area?'—':a.base]},
    marks:()=>[stop('start','看原数','Values',0),stop('half','量图形','Measure marks',2),stop('end','对照比例','Check ratios',4)],
    hint:['柱子量长度，圆量面积。把纵轴起点往上拉，再把圆的半径改成与数值成正比。','Measure bars by length and circles by area. Raise the baseline or map values to radii.'],
    note:(p,t,zh)=>{
      const a=chartScale(p,t)
      if(!p.a)return zh?'A 为 0，不能拿它当分母。':'A is zero. Division by A is undefined.'
      if(a.area)return p.form===3?(zh?'半径放大几倍，面积就放大这个倍数的平方。':'A radius ratio gets squared in the area.'):(zh?'要让面积比对上数值比，半径得按平方根变。':'Square-root radii make areas proportional.')
      return (zh?'从同一个起点量柱长。可见高度分别对应 ':'Visible bar lengths represent ')+a.data.map(v=>digits(v-a.base,5)).join('、')+(zh?'。看完整数值还要加回起点。':'. Add the baseline back to recover the values.')
    },
    assume:['比较非负量用柱长或圆面积，纵轴线性。只核对几何比例，没有把它当作眼睛判断的倍数。','Nonnegative values encoded as length or area on linear scales. Ratios are geometric, not estimates of perceived size.'],
    caption:['图形比按可见长度或面积算。横线标出每根柱子从哪里开始。','Ratios use visible length or area. The baseline marks the start of each bar.'],
    source:'UK ONS Service Manual, Bar charts · ArcGIS Pro, Proportional symbols',
  }),
}
