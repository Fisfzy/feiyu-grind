import {digits,domain} from '../physics/controls.js'
import type {Collection} from './definitions.js'
import {ctl,lab,type Params,pick,stop,tex} from './lab-kit.js'

export const earthRadius=6371
const radians=Math.PI/180
export function earthRay(p:Params,angle=p.angle!){
  const R=earthRadius,c=p.radius!,theta=angle*radians,b=R*Math.sin(theta),v=p.shear?7.2:13
  const touches=!!p.layer&&b<c,halt=touches&&p.shear===1&&p.layer===1
  const w=p.shear?4:p.speed!,i=touches?Math.asin(b/c):0,j=halt?0:Math.asin(Math.min(1,w*Math.sin(i)/v))
  // 射线从北极出发，角度沿顺时针量。无核或恰切核心时用整条弦。
  const inner=touches&&!halt?2*c*Math.cos(j):0
  const entry=touches?R*Math.cos(theta)-c*Math.cos(i):R*Math.cos(theta)
  const alpha=touches?i-theta:Math.PI/2-theta
  const exit=alpha+(touches&&!halt?Math.PI-2*j:0)
  const delta=halt?null:exit+alpha
  const point=(r:number,a:number,t:number)=>({x:r*Math.sin(a),y:r*Math.cos(a),t})
  const nodes=[point(R,0,0),point(touches?c:b,alpha,entry/v)]
  if(touches&&!halt)nodes.push(point(c,exit,entry/v+inner/w))
  if(delta!==null)nodes.push(point(R,delta,2*entry/v+inner/w))
  const end=nodes[nodes.length-1]!.t
  const walk=(f:number)=>{
    const time=f*end
    const part=nodes.filter(z=>z.t<=time)
    const last=part[part.length-1]!,next=nodes[part.length]
    if(!next||next.t===last.t)return part
    const u=(time-last.t)/(next.t-last.t)
    return [...part,{x:last.x+(next.x-last.x)*u,y:last.y+(next.y-last.y)*u,t:time}]
  }
  return {v,w,b,i,j,alpha,entry,inner,touches,halt,delta,nodes,end,walk,
    distance:delta===null?null:Math.min(delta,2*Math.PI-delta)/radians,
    limit:Math.asin(c/R)/radians,ray:b/v,through:touches&&!halt}
}
export const interior:Collection={
  seismic:lab({
    cue:/地震波|P\s*波[和与、]\s*S\s*波|地球内部(?:结构)?|地震阴影|地震影区|地核与地幔|[PS]波(?:影区|穿过|传播)|seismic waves?|seismic shadow|earth.?s interior|core.mantle boundary|地球物理学/i,
    title:['地震波与地球内部','Seismic waves and Earth’s interior'],
    why:['台站没收到直达 S 波，能推断它经过了什么地方吗？让同方向的 P 波再走一次。','A station misses the direct S wave. What might lie inside? Send a P wave along the same initial direction.'],
    controls:[
      pick('shear','波型','Wave',[['纵波 P','P wave'],['横波 S','S wave']]),
      pick('layer','内部假设','Structure',[['均匀','Uniform'],['液态核','Liquid core'],['固态核假设','Solid test']],1),
      domain(ctl('angle','离开垂线的角度','Angle from inward radius',0,80,20,1,'°'),0,89.999,'inward launch angle below horizontal'),
      domain(ctl('radius','核半径','Core radius',2000,4500,3480,50,'km'),1,6370,'a concentric inner sphere smaller than 6371 km'),
      domain(ctl('speed','核内 P 波速度','Core P speed',6,12,8,.2,'km/s'),.01,13,'this two-speed direct branch assumes a core no faster than the mantle (13 km/s)')],
    duration:6,primary:'layer',compare:p=>({...p,layer:p.layer===1?(p.shear?2:0):1}),
    fields:[['distance','震中距','Epicentral angle','°',6],['time','传播时间','Travel time','s',7],
      ['p','射线参数','Ray parameter','s/rad',7],['i','入射角','Incidence','°',6],['j','折射角','Refraction','°',6],
      ['limit','擦核出射角','Grazing launch angle','°',6],['state','路径','Path']],
    data:(p,t,zh)=>{const a=earthRay(p)
      return [t<6?'—':a.distance??(zh?'无直达波':'No direct arrival'),a.end*t/6,a.ray,
        a.touches?a.i/radians:'—',a.through?a.j/radians:'—',p.layer?a.limit:'—',
        a.halt?zh?'截止于核幔界面':'Stops at core':a.through?zh?'穿核':'Core crossing':zh?'不穿核':'No core crossing']},
    inline:['distance','time','i','j','state'],
    marks:p=>{
      const a=earthRay(p)
      return [stop('start','发出','Launch',0),...(a.through?[stop('core','进入核','Core entry',6*a.nodes[1]!.t/a.end),
        stop('out','离开核','Exit',6*a.nodes[2]!.t/a.end)]:!a.halt?[stop('bottom','最深处','Deepest',3)]:[]),
        stop('end',a.halt?'到达液态核':'抵达台站',a.halt?'Liquid boundary':'Arrival',6)]
    },
    frame:(p,t)=>digits(earthRay(p).end*t/6,6)+' s',
    hint:['拖震源下方的圆点调方向。把内部换成均匀、液态核、假想的固态核，比较台站能否等到同类波。','Drag the launch handle. Compare the same wave type through a uniform body, liquid core, or hypothetical solid core.'],
    note:(p,_t,zh)=>{
      const a=earthRay(p)
      return a.halt?(zh?'液体不能传递体剪切波。这条 S 波在界面截止。真实记录还可能有反射、转换等其他波。':'A fluid cannot transmit a bulk shear wave. The direct S branch stops. Real records may include reflections and conversions.'):
        a.through?(zh?'过界面时，半径乘入射角的正弦再除以波速保持不变。台站收到的方向和时间会约束内部模型。':'Radius times sine of incidence divided by speed stays fixed across the boundary. Arrivals constrain possible interiors.'):
        (zh?'这条弦没有穿核。只看这一条，分不出核心是固体还是液体。':'This chord misses the core. Alone it cannot distinguish a solid core from a liquid one.')
    },
    assume:['球半径 6371 km，表面点源，两层内各自匀速。壳层 P、S 分别取 13、7.2 km/s，假想固态核的 S 取 4。只追同类透射，无反射、转换、衍射。','Surface point source on a 6371 km sphere. Uniform speeds by layer. Mantle P and S use 13 and 7.2 km/s. Hypothetical solid core S uses 4. Same-mode direct rays only.'],
    caption:['两层简化球，浅线为其他发射方向。台站角度由模型算得，不代表实测影区界限。','Two-layer sphere. Faint rays show other launch directions. Arrival angles are model results, not observed shadow boundaries.'],
    math:[tex`p=r\sin i/v,\quad T=\sum_j\ell_j/v_j`],
    source:'MIT Essentials of Geophysics, ch. 4 · USGS Shadow Zone · IRIS Earth layers',
  }),
}
