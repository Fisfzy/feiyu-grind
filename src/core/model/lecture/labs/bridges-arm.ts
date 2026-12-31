import {domain} from '../physics/controls.js'
import type {Collection} from './definitions.js'
import {ctl,lab,type Params,pick,stop,tex} from './lab-kit.js'

const rad=Math.PI/180
export function planArm(p:Params){
  const a=p.upper!,b=p.lower!,x=p.x!,y=p.y!,r=Math.hypot(x,y),u=Math.atan2(y,x)
  const inner=Math.abs(a-b),outer=a+b,angle=p.sweep!*rad,eps=outer*1e-13
  const sx=p.sweep===180?-x:r*Math.cos(u-angle),sy=p.sweep===180?-y:r*Math.sin(u-angle)
  const min=p.arc?r:p.sweep===180?0:r*Math.cos(angle/2)
  const target=r>=inner-eps&&r<=outer+eps
  function point(f:number){
    if(!f)return {x:sx,y:sy}
    if(f===1)return {x,y}
    return p.arc?{x:r*Math.cos(u-angle*(1-f)),y:r*Math.sin(u-angle*(1-f))}:{x:sx+(x-sx)*f,y:sy+(y-sy)*f}
  }
  return {a,b,inner,outer,r,min,u,target,clear:target&&min>=inner-eps,eps,point}
}
// 两圆相交给出肘的位置。等长杆沿直径穿过中心时在折叠处换支，使肘的坐标连续。
export function armState(p:Params,t:number){
  const g=planArm(p),{a,b,eps}=g,f=t/6,{x,y}=g.point(f),d=Math.hypot(x,y)
  const valid=d>=g.inner-eps&&d<=g.outer+eps&&(d>0||a===b)
  const center=valid&&d<=eps&&a===b
  const count=!valid?0:center?Infinity:Math.min(Math.abs(d-g.outer),Math.abs(d-g.inner))<=eps?1:2
  const along=center?0:valid?((a-b)*(a+b)+d*d)/(2*d):0
  const normal=count===1?0:Math.sqrt(Math.max(0,(a-along)*(a+along)))
  const across=!p.arc&&a===b&&p.sweep===180
  const theta=center?g.u:Math.atan2(y,x),ux=Math.cos(theta),uy=Math.sin(theta)
  function solve(branch:number){
    const v=(branch?-1:1)*(across&&f<.5?-1:1)*normal
    const tidy=(v:number)=>Math.abs(v)<=eps?0:v
    const ex=tidy(along*ux-v*uy),ey=tidy(along*uy+v*ux)
    const q1=Math.atan2(ey,ex)/rad,q2=Math.atan2(ex*y-ey*x,ex*(x-ex)+ey*(y-ey))/rad
    return {ex,ey,q1,q2}
  }
  return {g,d,x,y,f,count,valid,center,pose:valid?solve(p.branch!):null,other:count>1?solve(1-p.branch!):null}
}
export const arms:Collection={
  robotarm:lab({
    cue:/机器人(?:逆|正)?运动学|机械臂|逆运动学|二连杆|机器人路径规划|inverse kinematics|robot(?:ic)? (?:arm|kinematics|path planning)|two.link arm/i,
    title:['机械臂逆运动学与路径规划','Robot arm inverse kinematics and path planning'],
    why:['手停在同一点，肘有几种摆法？两端都够得着，中间就一定能走直线吗？','How many elbows fit one hand position? Do reachable ends guarantee a reachable straight path?'],
    controls:[domain(ctl('x','终点 x','Target x',-6,6,3,.1,'m'),-1e5,1e5),domain(ctl('y','终点 y','Target y',-6,6,2,.1,'m'),-1e5,1e5),
      domain(ctl('upper','上臂','First link',.1,6,3,.1,'m'),.0001,1e5),domain(ctl('lower','前臂','Second link',.1,6,2,.1,'m'),.0001,1e5),
      pick('arc','手的路径','Hand path',[['直线','Line'],['圆弧','Arc']]),pick('branch','选择姿势','Elbow',[['姿势 1','Pose 1'],['姿势 2','Pose 2']]),
      ctl('sweep','两端夹角','Endpoint separation',0,180,180,5,'°')],
    duration:6,compare:['arc',1,0],
    fields:[['poses','当前姿势数','Poses here'],['qa','肩角','Shoulder','°',3],['qb','肘相对角','Relative elbow','°',3],
      ['radius','距基座','Reach','m',5],['closest','全程最近距离','Closest approach','m',5],['clear','全程可达','Reachable throughout']],
    data:(p,t,zh)=>{const z=armState(p,t);return [z.center?'∞':z.count,z.pose?.q1??'—',z.pose?.q2??'—',z.d,z.g.min,z.g.clear?zh?'是':'Yes':zh?'否':'No']},
    inline:['poses','qa','qb','clear','radius','closest'],
    marks:()=>[stop('start','起点','Start',0),stop('middle','路径中点','Midpoint',3),stop('end','终点','End',6)],
    hint:['拖终点，换肘的位置和手的路径。比较两杆的长度差与路径离基座最近的距离。','Drag the target. Change the elbow and path. Compare closest approach to the link length difference.'],
    note:(p,t,zh)=>{
      const a=armState(p,t)
      if(!a.valid)return zh?'两根杆不能同时接上这个点。这里只标出想去的位置。':'No two-link pose reaches this point. Only the requested point is shown.'
      if(a.center)return zh?'两杆一样长，折回来就能到基座。肩角任取，图中只示范两个。':'Equal links fold back to the base at any shoulder angle. Two examples are shown.'
      if(a.count===1)return zh?'到达圆环的边界，两种姿势重合。':'The two elbows coincide at the workspace boundary.'
      return zh?'两个肘都能接到同一只手。杆长不等时，离基座小于长度差的点碰不到。':'Both elbows reach the same hand. With unequal links, the inner disk is out of reach.'
    },
    assume:['平面 2 个转动关节，无角度、速度、自碰和负载限制。两端到基座等距，只查位置可达性。逆时针为正，两角按一圈等价。','Planar unrestricted two-joint arm. Equal-radius endpoints. Positional reachability only, no loads, collisions or speed limits. Counterclockwise angles modulo one turn.'],
    caption:['圆环是可达区，虚线是另一种姿势。手走不通时只显示要求的位置。','Annulus of reach. Dashed links show another pose. Unreachable locations show the requested point only.'],
    math:[tex`|L_1-L_2|\le r\le L_1+L_2`,tex`\cos q_2=\frac{r^2-L_1^2-L_2^2}{2L_1 L_2}`],
    source:'Hauser, Robotic Systems · Inverse Kinematics and Motion Planning',
  }),
}
