import {digits,domain,gravity} from '../physics/controls.js'
import type {Collection} from './definitions.js'
import {ctl,lab,type Params,stop,tex} from './lab-kit.js'

type Point=[number,number,number,number]
const deg=Math.PI/180
const add=(a:Point,b:Point,h:number):Point=>[a[0]+h*b[0],a[1]+h*b[1],a[2]+h*b[2],a[3]+h*b[3]]
// 角度都相对于竖直向下。解 2×2 质量矩阵，不把第二根杆的角度当成相对第一根杆的夹角。
export function pairSystem(p:Params){
  const a=p.upper!,b=p.lower!,m=p.mass1!,n=p.mass2!,G=p.gravity!,L=a+b
  const E0=G*((m+n)*a+n*b)
  function derivative([x,y,u,v]:Point):Point{
    const s=Math.sin(x-y),c=Math.cos(x-y),den=m+n*s*s
    const f=-(m+n)*G*Math.sin(x)-n*b*v*v*s
    const g=-G*Math.sin(y)+a*u*u*s
    return [u,v,(f-n*c*g)/(a*den),((m+n)*g-c*f)/(b*den)]
  }
  function advance(z:Point,h:number){
    const s1=derivative(z),s2=derivative(add(z,s1,h/2)),s3=derivative(add(z,s2,h/2)),s4=derivative(add(z,s3,h))
    return z.map((v,j)=>v+h/6*(s1[j]!+2*s2[j]!+2*s3[j]!+s4[j]!)) as Point
  }
  function state([x,y,u,v]:Point){
    const i=a*Math.sin(x),j=a*Math.cos(x),X=i+b*Math.sin(y),Y=j+b*Math.cos(y)
    const energy=((m+n)*(a*u)**2+n*(b*v)**2)/2+n*a*b*u*v*Math.cos(x-y)
      +G*((m+n)*a*(1-Math.cos(x))+n*b*(1-Math.cos(y)))
    return {x:i,y:j,X,Y,energy,u,v}
  }
  return {advance,derivative,state,E0,L}
}
type State=ReturnType<ReturnType<typeof pairSystem>['state']>
const gap=(a:State,b:State)=>Math.hypot(a.X-b.X,a.Y-b.Y)
// 步长只由物理参数决定。只改变观察时长时，重叠时段必须沿用同一个积分网格。
const rate=(p:Params)=>50*Math.sqrt((1+p.mass2!/p.mass1!)*p.gravity!/Math.min(p.upper!,p.lower!))
export function intervals(p:Params){
  return Math.ceil(p.span!*rate(p))
}
function trajectory(p:Params){
  const count=intervals(p),system=pairSystem(p)
  const {advance,state,E0,L}=system
  const hz=rate(p),h=1/hz,initial:Point=[p.theta1!*deg,p.theta2!*deg,0,0]
  const second:Point=[initial[0]+p.gap!*deg,initial[1],0,0]
  const paths=[initial,second,initial,second].map(v=>[v])
  const base=state(initial).energy,other=state(second).energy
  let split:number|undefined
  const cap=16000,fail:number[]=[0]
  let last=0,failed=false
  // 对比中只续算新经过的区间。扩展时仍检查原来的步数上限和能量漂移。
  function extend(steps:number){
    for(let i=last+1;i<=Math.min(cap,steps)&&!failed;i++){
      for(let j=0;j<4;j++){
        const rows=paths[j]!,prev=rows[i-1]!
        rows.push(j<2?advance(advance(prev,h/2),h/2):advance(prev,h))
      }
      if(paths.some(rows=>!rows[i]!.every(Number.isFinite))){failed=true;break}
      const [a,b,c,d]=paths.map(rows=>state(rows[i]!)) as [State,State,State,State]
      if(!(Math.max(Math.abs(a.energy-base),Math.abs(b.energy-other))<=1e-4*E0)){failed=true;break}
      fail.push(Math.max(fail[i-1]!,gap(a,c),gap(b,d)))
      if(split===undefined&&gap(a,b)>=L/4)split=i*h
      last=i
    }
  }
  if(count<=cap)extend(count)
  const limit=count>cap?'size':failed?'error':'',end=limit?last*h:p.span!
  const at=(t:number)=>{
    const steps=Math.ceil(t*hz)
    if(!limit&&steps>last)extend(steps)
    const issue=limit||(steps>last?failed?'error':'size':'')
    const time=Math.max(0,issue?Math.min(t,last*h):t),offset=time/h
    const index=Math.min(last,Math.floor(offset+1e-10)),r=Math.max(0,time-index*h)
    function step(j:number){
      const row=paths[j]![index]!
      if(!r)return state(row)
      return state(j<2&&r>h/2?advance(advance(row,h/2),r-h/2):advance(row,r))
    }
    const a=step(0),b=step(1),check=Math.max(fail[index]!,gap(a,step(2)),gap(b,step(3)))
    return {a,b,check,dx:gap(a,b),drift:a.energy-base,time,issue}
  }
  return {end,get split(){return split},h,limit,L,at}
}
// 仅缓存当前参数的时间网格，拖回、改条件后计算不依赖播放顺序。
const histories=new WeakMap<Params,{key:string;trace:ReturnType<typeof trajectory>}>()
export function doublePendulum(p:Params){
  const key=[p.upper,p.lower,p.mass1,p.mass2,p.theta1,p.theta2,p.gap,p.gravity,p.span].join('/')
  let item=histories.get(p)
  if(item?.key!==key){item={key,trace:trajectory(p)};histories.set(p,item)}
  return item.trace
}
export const pendulumLimit=(issue:string,zh:boolean)=>issue==='size'?
  (zh?'这段时间要超过 16000 个粗步，缩短观察时长再试。':'Over 16000 coarse steps required. Shorten the window.'):
  (zh?'能量误差超限，停在上个可靠采样点。':'Energy drift limit exceeded. Stopped at the preceding sample.')
const positive=(key:string,label:string,en:string,unit:string)=>domain(ctl(key,label,en,.05,3,1,.05,unit),1e-3,1e4)
export const twins:Collection={
  doublebob:lab({
    cue:/双摆|复合双摆|两级摆|混沌摆|双重摆|double pendulum|chaotic pendul/i,
    title:['双摆与初值敏感性','Double pendulum and sensitive dependence'],
    why:['两套双摆按同样的方程走，上杆只差一点角度。过几秒还会只差一点吗？','Two double pendulums follow the same laws. If their top angles barely differ, must their tips stay close?'],
    controls:[positive('upper','上杆长度','Upper length','m'),positive('lower','下杆长度','Lower length','m'),
      positive('mass1','上球质量','Upper mass','kg'),positive('mass2','下球质量','Lower mass','kg'),
      domain(ctl('theta1','上杆起角','Upper angle',-180,180,120,1,'°'),-3600,3600),domain(ctl('theta2','下杆起角','Lower angle',-180,180,-10,1,'°'),-3600,3600),
      domain(ctl('gap','第二套多转','Extra on second',-1,1,.1,.01,'°'),-360,360),
      domain(ctl('span','时长','Duration',.2,12,8,.1,'s'),.1,120),gravity],
    constraints:(p,zh)=>{const z=doublePendulum(p);return z.limit?[pendulumLimit(z.limit,zh)]:[]},
    duration:p=>Math.max(.001,doublePendulum(p).end),sharedEnd:true,compare:['gap',0,.1],primary:'gap',
    fields:[['gap','下球间距','Tip separation','m',7],['E','甲总能量','First energy','J',7],['drift','甲能量漂移','First energy drift','J',9],
      ['error','两步长最大偏差','Peak step discrepancy','m',8],['dt','细步长','Fine step','s',8]],
    data:(p,t)=>{const a=doublePendulum(p),v=a.at(t);return v.issue?['—','—','—','—',a.h/2]:[v.dx,v.a.energy,v.drift,v.check,a.h/2]},
    marks:p=>{const a=doublePendulum(p),end=Math.max(.001,a.end)
      return [stop('start','松手','Release',0),stop('half','一半','Halfway',end/2),
        ...(a.split&&a.split<end-1e-7&&Math.abs(a.split-end/2)>1e-7?[stop('apart','首次采到相距总长 1/4','First sampled gap ≥ ¼ length',a.split)]:[]),
        stop('end','最后一刻','Last instant',end)].sort((a,b)=>a.t-b.t)},
    frame:(p,t)=>digits(doublePendulum(p).at(t).time,6)+' s',
    hint:['沿圆弧拖两根杆的起角。把两套起角差设为 0，再和轻微偏差对照。','Drag the initial angles along the arcs. Set the mismatch to zero, then compare with a small offset.'],
    note:(p,t,zh)=>{const a=doublePendulum(p),v=a.at(t);if(v.issue)return pendulumLimit(v.issue,zh)
      return v.check>.01*a.L?(zh?'两种步长的末端偏差已超过总长 1%，不能再把轨迹细节当成精确预测。':'Step refinements differ by over 1% of total length. Fine trajectory details are unreliable.'):
        (zh?'同一起点可重放。大摆幅时微小初值差能被放大，间距也可能暂时缩小。':'Identical starts replay. Large swings can amplify tiny differences, though distances may shrink again.')},
    assume:['平面质点，轻杆，无阻力，角度从竖直向下算，静止释放。RK4 两种步长复核，漂移按重力势能尺度的万分之一限停。轨迹只留最近一段。','Planar point masses, massless rods, no drag, angles from downward vertical, released from rest. Check RK4 at two resolutions. Halt if energy drift exceeds 0.01% of the gravity energy scale. Short trails.'],
    math:[tex`T=\tfrac12(m_1+m_2)l_1^2\dot\theta_1^2+\tfrac12m_2l_2^2\dot\theta_2^2`,
      tex`\quad{}+m_2l_1l_2\dot\theta_1\dot\theta_2\cos(\theta_1-\theta_2)`,tex`\frac d{dt}\frac{\partial T}{\partial\dot\theta_i}=\frac{\partial(T-V)}{\partial\theta_i}`],
    source:'Erik Neumann · myPhysicsLab, Double Pendulum, equations of motion',inline:['gap','error'],
  }),
}
