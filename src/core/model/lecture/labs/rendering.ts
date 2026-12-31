import type {Collection} from './definitions.js'
import {clamp,ctl,lab,type Params,pick,tex} from './lab-kit.js'
import {quality} from './rendering-quality.js'
import {completion,film,ints,type Page} from './step-film.js'

// Triangle x+y≤cut against a full rectangle. Depth 0.25 and 0.75 by default.
// Every sample stores its own depth. Resolve only after the two draws.
export function pixel(p:Params,k:number,step:number){
  const m=p.multi?2:1
  const samples=ints(m*m).map(j=>{
    const dx=(j%m+.5)/m,dy=(Math.floor(j/m)+.5)/m
    const x=k%4+dx,y=Math.floor(k/4)+dy
    const inside=x+y<=p.cut!
    let surface=-1,depth=1
    for(const row of (p.first?[0,1]:[1,0]).slice(0,step)){
      if(!row&&!inside)continue
      const z=row?.75:p.z!
      if(p.test&&z>=depth)continue
      depth=z;surface=row
    }
    return {dx,dy,x,y,inside,surface,depth}
  })
  const frac=(k:number)=>samples.filter(v=>v.surface===k).length/samples.length
  return {samples,blue:frac(0),red:frac(1),empty:frac(-1)}
}
export const rasterFilm=film(p=>{
  const a=pixel(p,p.pixel!,2)
  return ints(4).map((i):Page&{i:number}=>{
    const near=i===1?!!p.first:!p.first
    return {i,line:i===0?['每个小点独立记录深度，数字小的离眼睛近。','Each sample has its own depth. Smaller values are nearer.']:
      i===3?['把这个像素里 '+a.samples.length+' 个采样结果平均。边缘能混合两种颜色。','Average the '+a.samples.length+' samples in this pixel. Both colors may contribute.']:
        !p.test?['深度检查关闭，后画的覆盖自己碰到的采样点。','Depth testing is off. The later draw replaces each sample it covers.']:
        near?['三角形只覆盖斜线这一侧。深度更小才写进去。','The triangle covers one side of the diagonal. Write only when closer.']:
        ['矩形覆盖全部，逐点检查 0.75 有没有更小。','The rectangle covers every sample. Test whether 0.75 is closer at each one.'],
      ...(i===3?{mark:completion('合成像素','Resolve')}:i===1?{mark:['first','先画','Draw one']}:i===2?{mark:['second','再画','Draw two']}:{})}
  })
})

type Vec=[number,number]
const rad=(x:number)=>x*Math.PI/180
export const axis=(theta:number):Vec=>[Math.sin(rad(theta)),Math.cos(rad(theta))]
export const dot=(a:Vec,b:Vec)=>a[0]*b[0]+a[1]*b[1]
export function specular(p:Params,theta:number){
  const view=axis(p.view!),light=axis(p.light!),n=axis(theta)
  const hit=dot(n,light),visible=dot(n,view)>1e-12
  const reflection:Vec=[2*hit*n[0]-light[0],2*hit*n[1]-light[1]]
  const brightness=visible&&hit>1e-12?clamp(dot(view,reflection))**p.shine!:0
  return {reflection,visible,hit,brightness,view,light,n}
}
export function traceLight(p:Params,t:number){
  const peak=(p.light!+p.view!)/2
  const u=clamp(t/5),theta=peak+(u<.5?(2*u-1)*(peak-(p.view!-90)):(2*u-1)*(p.view!+90-peak))
  const a=specular(p,theta),s=dot(a.n,a.view)
  const origin:Vec=[a.n[0]+(2.55-s)*a.view[0],a.n[1]+(2.55-s)*a.view[1]]
  return {...a,theta,peak,origin}
}
export const models:Collection={
  ...quality,
  raster:lab({
    inline:['blue','red','n'],
    title:['光栅化、深度缓冲与抗锯齿','Rasterization, depth buffer and antialiasing'],
    cue:/光栅化|深度缓冲|深度测试|多重采样抗锯齿|抗锯齿|\bMSAA\b|rasteri[sz]ation|depth buffer|z.buffer|antialiasing/i,
    why:['近处的三角形画完后，又画了远处的矩形。三角形会被盖掉吗？','Does a farther rectangle drawn last always cover a nearer triangle?'],
    controls:[pick('first','先画','First draw',[['矩形','Rectangle'],['三角形','Triangle']],1),
      pick('test','深度检查','Depth test',[['关','Off'],['小于','Less']],1),pick('multi','每格采样','Samples per pixel',[['1','1'],['4','4']],1),
      ctl('pixel','像素编号','Pixel index',0,15,9,1,'',true),ctl('cut','斜边截距','Edge intercept',0,8,4,.05),ctl('z','三角形深度','Triangle depth',0,1,.25,.05)],
    compare:['test',0,1],...rasterFilm.clock,
    fields:[['blue','三角覆盖','Triangle','%'],['red','矩形覆盖','Rectangle','%'],['n','每格采样','Samples']],
    data:(p,t)=>{const a=pixel(p,p.pixel!,Math.floor(t));return [100*a.blue,100*a.red,a.samples.length]},
    hint:['点放大的像素格，核对每个采样点。换绘制顺序，试试等深时谁留下。','Pick a pixel and inspect its samples. Reverse the order. What if depths tie?'],
    assume:['4×4 像素，左上编号 0，向右向下递增。边上算三角形内。矩形深度 0.75，初始深度 1。每个样本等权。','4 by 4, index zero at top left, row major. Include the diagonal. Rectangle depth 0.75, clear depth one. Equal sample weights.'],
    math:[tex`x+y\le c,\quad z_{\rm new}<z_{\rm old}`],source:'LearnOpenGL, Depth testing and Anti Aliasing.',
  }),
  lightpath:lab({
    inline:['angle','peak','i'],
    title:['光线追踪与镜面高光','Ray tracing and specular highlights'],
    cue:/光线追踪|光线跟踪|光追渲染|镜面高光|Phong 着色|ray tracing|specular highlight|phong shading/i,
    why:['灯和球固定，换一个地方看，球面最亮的那一点还在原处吗？','Keep the light and sphere fixed. Does a change of viewpoint move the highlight?'],
    controls:[ctl('view','观察方向','View',-75,75,40,1,'°'),ctl('light','灯的方向','Light',-75,75,-40,1,'°'),
      ctl('shine','高光指数','Shininess',1,256,16,1,'',true)],
    duration:5,compare:['view',40,-20],
    marks:()=>[{key:'peak',zh:'最亮处',en:'Peak',t:2.5},{key:'end',zh:'扫过球面',en:'Sweep end',t:5}],
    fields:[['angle','当前法向角','Normal angle','°'],['peak','最亮处角度','Peak angle','°'],['i','相对高光','Specular term']],
    data:(p,t)=>{const a=traceLight(p,t);return [a.theta,a.peak,a.brightness]},
    note:(p,t,zh)=>{const a=traceLight(p,t);return !a.visible||a.hit<=0?zh?'当前点在轮廓上或背光，镜面项取 0。':'At a silhouette or unlit point this specular term is zero.':
      zh?'反射方向和观察方向对齐时最亮。改变指数只会改变亮区宽度。':'The highlight peaks when reflection and view align. The exponent changes its width.'},
    hint:['拖观察箭头，停在最亮处。把观察角改变 20°，看高光移了多少。','Drag the view direction. Pause at peak. Shift the view twenty degrees and track the highlight.'],
    assume:['单位球截面，正交观察，平行光。角度从竖直向右为正。只画 Phong 镜面项，箭长示意。','Unit sphere section. Orthographic view and directional light. Angles clockwise from vertical. Phong specular term only. Arrow lengths schematic.'],
    math:[tex`R=2(N\cdot L)N-L,\quad I=\max(0,R\cdot V)^s`],
    source:'Ray Tracing in One Weekend, sphere intersections. LearnOpenGL, Basic Lighting.',
  }),
}
