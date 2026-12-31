import { domain } from '../physics/controls.js'
import type { Collection } from './definitions.js'
import type { Params } from './lab-kit.js'
import { clamp,ctl,fmt,lab,pick,stop,tex } from './lab-kit.js'

export const rad=Math.PI/180
export function sunshine(p:Params,t:number){
  const lon=360*clamp(t/8),lat=p.lat!
  const delta=lon%180===0?0:Math.asin(Math.sin(p.tilt!*rad)*Math.sin(lon*rad))/rad
  const noon=90-Math.abs(lat-delta),pole=Math.abs(lat)===90
  // 极点在分点的太阳中心恰在地平线上，不把 tan(90°) 和 sin(π) 的浮点余差当成昼长。
  const horizon=pole&&delta===0
  const span=pole?(horizon?Math.PI/2:lat*delta>0?Math.PI:0):
    Math.acos(clamp(-Math.tan(lat*rad)*Math.tan(delta*rad),-1,1))
  return {delta,noon,hours:span*24/Math.PI,angle:(lat-delta)*rad,lon,horizon}
}
export function lunar(p:Params,t:number){
  const age=Math.min(p.cycle!,Math.max(0,t)),a=age/p.cycle!*2*Math.PI
  return {age,a,lit:(1-Math.cos(a))*50,wax:a<=Math.PI}
}
export function altitude(p:Params,x:number,y:number){
  return p.height!*Math.exp(-((x/p.width!)**2+(y/.75)**2))
}
export function hill(p:Params,t:number){
  const y=2.6*clamp(t/5)-1.3,peak=altitude(p,0,y)
  const lines=[.2,.4,.6,.8].map(k=>{
    const r=Math.sqrt(-Math.log(k)),z=k*p.height!,u=r*r-(y/.75)**2
    return {z,rx:r*p.width!,ry:.75*r,cross:u<0?null:Math.sqrt(u)*p.width!}
  })
  return {y,peak,lines}
}
const seasons=['3 月分点','6 月至点','9 月分点','12 月至点','次年分点']
const dates=['March equinox','June solstice','September equinox','December solstice','Next equinox']
const wrap=(x:number,n:number)=>(x%n+n)%n
export const dial=(t:number)=>{
  const m=wrap(Math.round(t*60),1440)
  return [Math.floor(m/60),m%60].map(v=>String(v).padStart(2,'0')).join(':')
}
export function meridian(p:Params,t:number){
  const base=t*3,shift=p.east!/15,raw=base+shift,local=wrap(raw,24)
  return {base,shift,raw,local,date:Math.floor(raw/24)-Math.floor(base/24),angle:(raw-12)*Math.PI/12}
}
export const umbra=2.6
export function shadow(p:Params,t:number){
  // 天北朝上，天东在左。x 是屏幕向右的坐标，时间增加时月球向东运动。
  const x=5-10*clamp(t/6),y=p.offset!,d=Math.hypot(x,y)
  const total=umbra-1,outer=umbra+1
  const kind=d>=outer-1e-10?0:d<=total+1e-10?2:1
  // 两圆相交的面积。外切为 0，内切及以内为整个月面。
  let area=kind===2?Math.PI:0
  if(kind===1){
    const m=(d*d+1-umbra*umbra)/(2*d),n=(d-m)/umbra
    area=Math.acos(clamp(m,-1,1))+umbra**2*Math.acos(clamp(n,-1,1))-d*Math.sqrt(Math.max(0,1-m*m))
  }
  return {x,y,d,kind,cover:100*area/Math.PI}
}
const solar=(t:number)=>wrap(t,8)
const terms=[['没进本影','Outside umbra'],['部分在本影里','Partly inside'],['整个在本影里','Entirely inside']] as const
export const shadowName=(kind:number,zh:boolean)=>terms[kind]![zh?0:1]
export const models:Collection={
  seasons:lab({
    cue:/地轴倾角|地轴倾斜|太阳直射点|四季|太阳高度角|昼夜长短|axial tilt|\bseasons\b|solar declination/i,
    title:['地轴倾斜、四季与昼长','Axial tilt, seasons and daylight'],
    why:['北半球白天最长那天，南半球也一样吗？','Is the longest day in the north also the longest in the south?'],
    controls: [
      domain(ctl('lat','纬度（北为正）','Latitude (north +)',-80,80,40,1,'°'),-90,90,'geographic latitude in degrees'),
      ctl('tilt','地轴倾角','Obliquity',0,30,23.44,.5,'°'),
    ],
    duration:8,compare:p=>({...p,lat:p.lat===0?40:-p.lat!}),
    fields:[['day','白昼','Daylight','h',2],['night','黑夜','Night','h',2],['noon','正午太阳高度','Noon altitude','°',2],['subsolar','直射点纬度','Subsolar latitude','°',2]],
    data:(p,t)=>{const a=sunshine(p,t);return [a.hours,24-a.hours,a.noon,a.delta]},
    marks:()=>seasons.map((s,i)=>stop(['march','june','september','december','year'][i]!,s,dates[i]!,2*i)),
    frame:(_,t,zh)=>t%2===0?(zh?seasons:dates)[t/2]!:fmt(45*t,1)+'°',
    forecast:{at:'june',direct:true,label:'白昼长度',en:'Day length',unit:'h',scale:()=>({min:0,max:24,start:12,step:.1}),
      read:(p,t)=>sunshine(p,t).hours,explain:(p,t,zh)=>{
        const {hours:len,horizon}=sunshine(p,t)
        if(horizon)return zh?'太阳中心整天在地平线上。12 h 是从相邻纬度取的极限。':'The solar center stays on the horizon. 12 h is the limit from nearby latitudes.'
        if(Math.abs(len-12)<1e-9)return zh?'这一纬圈在明暗两面各占一半。':'Half this latitude circle is in daylight.'
        return zh?(len>12?'这个纬圈在亮面走过的弧更长，白天超过 12 小时。':'这个纬圈在暗面走过的弧更长，白天不到 12 小时。'):(len>12?'More than half the latitude circle is sunlit.':'Less than half the latitude circle is sunlit.')
      }},
    given:(p,zh)=>zh?`纬度 ${p.lat}°，北为正。地轴倾角 ${p.tilt}°。`:`Latitude ${p.lat}° (north positive). Tilt ${p.tilt}°.`,
    hint:['上下拖地球边缘的小点换纬度。对照南北两个纬圈的亮弧。','Drag the rim point to change latitude. Compare sunlit arcs in opposite hemispheres.'],
    note:(p,t,zh)=>sunshine(p,t).horizon
      ?(zh?'极点上太阳中心整天贴着地平线。图中的 12 h 是相邻纬度的极限值。':'The solar center stays on the horizon at this pole. 12 h is a limit from nearby latitudes.')
      :zh?'地轴方向近似不变。太阳直射点随公转南北移动，同一纬圈落在亮面的部分也随之改变。':'The axis stays nearly fixed in space. The subsolar latitude moves, changing the sunlit share of a latitude circle.',
    caption:['朝太阳的剖面与纬圈俯视 · 非天文日历','Sun-facing section and latitude ring · idealized year'],
    math:[tex`\sin\delta=\sin\varepsilon\sin L`,tex`D=\frac{24}{\pi}\arccos\big(\operatorname{clip}(-\tan\phi\tan\delta,-1,1)\big)`,tex`h=90^\circ-|\phi-\delta|`],
    assume:['球形地球、匀速圆轨道，春分黄经为 0°。以太阳中心到地平线为界，忽略折射和太阳半径。极点上太阳中心恰在地平线时，12 h 只表示相邻纬度的极限。截面里倾的是直射点与赤道的相对方向。','Spherical Earth on a circular orbit. Longitude starts at March equinox. Solar center on horizon, no refraction. At a pole with zero declination 12 h denotes a latitude limit only. The section shows relative solar direction.'],
    source:'NASA · Seasons / NOAA · Solar equations',
  }),
  moonPhase:lab({
    cue:/月相|上弦月|下弦月|朔望月|月亮的盈亏|moon phases?|lunar phases?|synodic month/i,
    title:['月相与朔望月','Moon phases and the synodic month'],
    why:['上弦月缺了半边，是地球挡住光了吗？','Is Earth blocking the missing half at first quarter?'],
    controls:[pick('up','月面朝向','View orientation',[['北朝上','North up'],['南朝上','South up']]),ctl('cycle','朔望月长度','Cycle length',29,30,29.53,.01,'d')],
    duration:p=>p.cycle!,speed:5,compare:['up',1,0],
    fields:[['lit','月面可见亮部','Illuminated disk','%',2],['age','月龄','Age','d',2],['angle','相对转角','Relative angle','°',1]],
    data:(p,t)=>{const m=lunar(p,t);return [m.lit,m.age,m.a/rad]},
    marks:(_,e)=>[stop('new','新月','New',0),stop('first','上弦','First quarter',e/4),stop('full','满月','Full',e/2),stop('last','下弦','Last quarter',3*e/4),stop('next','下一次新月','Next new moon',e)],
    frame:(_,t)=>fmt(t,2)+' d',
    hint:['围着地球拖月球，再换上下朝向。比较同样的亮面占比。','Drag the Moon around Earth. Reverse the viewing orientation and compare the illuminated fraction.'],
    note:['月球总有一半朝向太阳。我们看到的亮面取决于从地球望过去的角度。月食还要月球进入地球的影子。','Half the Moon faces the Sun. The visible sunlit area depends on the viewing angle. An eclipse also requires alignment with Earth’s shadow.'],
    caption:['俯视轨道 · 天体放大，只算相位，不计月食','Bodies enlarged · phase geometry only, no eclipse'],
    math:[tex`\theta=2\pi t/T,\quad f=(1-\cos\theta)/2`],
    assume:['理想圆轨道匀速转过相对太阳的角度，太阳光平行，忽略距离变化和轨道倾角。北朝上时上弦右侧亮。月龄与周期都用日。','Uniform relative angle in a circular orbit. Parallel sunlight. Ignore orbital tilt, varying distance and eclipses. Time in days. North-up first quarter lit on right.'],
    source:'NASA · Moon phases',
  }),
  contours:lab({
    cue:/等高线|地形剖面|等高距|地形截面|contour (?:map|lines?)|topographic profile/i,
    title:['等高线与地形剖面','Contour lines and topographic profiles'],
    why:['同一幅图上，等高线越挤，那里的海拔就越高吗？','Do tightly packed contours always mean higher ground?'],
    controls: [
      domain(ctl('width','东西尺度','East–west scale',.35,1,.8,.05,'km'),0.1,100,'positive horizontal extent in kilometres'),
      domain(ctl('height','峰高','Peak',200,1200,800,100,'m'),10,9000,'positive summit height in metres'),
      ctl('tilt','视角','View tilt',0,60,0,5,'°'),
    ],
    duration:5,compare:['width',.4,.8],
    fields:[['high','剖面最高处','Section maximum','m',1],['spacing','等高距','Elevation interval','m',1],['north','距中心向北','North of center','km',2]],
    data:(p,t)=>{const a=hill(p,t);return [a.peak,p.height!/5,a.y]},
    marks:()=>[stop('south','南坡','South',0),stop('ridge','穿过山顶','Summit',2.5),stop('north','北坡','North',5)],
    hint:['上下拖剖切线。把视角调到 45°，看线圈如何贴在山坡上。','Slide the section north or south. Tilt the map to 45° to see the contours wrap around the hill.'],
    note:['同一根线上的点一样高。穿过相同的高度差，走的水平距离越短，坡度就越大。','A contour joins equal elevations. For the same vertical rise, a shorter horizontal run means a steeper slope.'],
    caption:['虚构山丘 · 北在上，各轴按标注读数','Synthetic hill · north up, axes scaled separately'],
    math:[tex`z=H\exp[-(x/a)^2-(y/0.75)^2]`,tex`(x/a)^2+(y/0.75)^2=\ln(H/z)`],
    assume:['高程用 m，平面用 km。四条线依次为峰高的 20%、40%、60%、80%。线框透明，图上东西、南北方向分别缩放，剖面横轴为东西距离，纵轴随峰高调整。','Elevation in m, horizontal distances in km. Four levels at fifths of peak height. Transparent wireframe, independent horizontal scales. Profile shows east–west distance and elevation scaled to summit.'],
    source:'USGS · Topographic maps',
  }),
  longitude:lab({
    cue:/地方平太阳时|经度.{0,8}(?:时差|地方时|时间差)|地方时.{0,6}经度|local mean solar time|longitude and (?:local )?time/i,
    title:['经度和地方平太阳时','Longitude and local mean solar time'],
    why:['向东走 30°，当地的太阳时比原来快几个小时？','How much does local solar time advance over 30 degrees east?'],
    controls:[ctl('east','经度（东为正）','Longitude (east +)',-180,180,30,5,'°')],
    duration:8,compare:p=>({...p,east:p.east===0?30:-p.east!}),
    fields:[['shift','相对 0° 的时差','Ahead of 0°','h'],['local','地方平太阳时','Local mean time'],['origin','0° 地方时','Mean time at 0°']],
    data:(p,t)=>{const a=meridian(p,t);return [a.shift,dial(a.local),dial(a.base)]},
    marks:p=>[stop('local','当地正午','Local noon',solar(4-p.east!/45)),stop('base','0° 正午','0° noon',4),
      stop('midnight','当地子夜','Local midnight',solar(-p.east!/45))].sort((a,b)=>a.t-b.t),
    frame:(_,t)=>'0° '+dial(t*3),
    hint:['拖外圈圆点选经度。播放时两条经线一起转，时差保持不变。','Drag the outer point to change longitude. Both meridians rotate together and keep the same time difference.'],
    note:['24 小时转 360°，每 15° 相差 1 小时。东边的经线先转到正午。法定时区还要另查当地规定。','One turn in 24 hours means 15 degrees per hour. Eastern meridians reach noon first. Civil time zones follow local rules.'],
    caption:['从北极上空看 · 平太阳时，不表示法定时间','View from the north pole · mean solar time only'],
    math:[tex`\Delta t=\lambda/15^\circ\;\mathrm{h}`,tex`t_{\rm local}=(t_0+\Delta t)\bmod 24`],
    assume:['匀速自转、平太阳位于赤道平面。用小时计算，在表盘上显示到分钟。经度以 0° 为基准，东正西负。忽略均时差和民用时区。','Uniform rotation, mean Sun in the equatorial plane. Hours, displayed to the nearest minute. Positive eastward degrees from 0°. No equation of time or civil time zones.'],
    source:'USNO · Equation of time / NOAA · Longitude',
  }),
  eclipse:lab({
    cue:/月食|月全食|月偏食|地球本影|lunar eclipse|earth.s umbra/i,
    title:['满月与月食','Full moon and lunar eclipse'],
    why:['到了满月，月球就一定穿过地球的本影吗？','Does every full Moon enter Earth’s umbra?'],
    controls:[ctl('offset','轨道偏离影心','Track offset',-4,4,4,.1,'R')],
    duration:6,compare:['offset',0,4],
    fields:[['cover','月面进入本影的面积','Disk in umbra','%',2],['kind','位置','Position'],['distance','两圆心距离','Center distance','R']],
    data:(p,t,zh)=>{const a=shadow(p,t);return [a.cover,shadowName(a.kind,zh),a.d]},
    marks:(p,e)=>{
      const y=Math.abs(p.offset!),events=[stop('nearest','离影心最近','Closest',e/2)]
      for(const full of [false,true]){
        const d=umbra+(full?-1:1)
        if(y>=d)continue
        const dt=e*Math.sqrt(d*d-y*y)/10
        events.push(full?stop('whole','整个进入','Fully in',e/2-dt):stop('touch','初亏','First contact',e/2-dt))
        events.push(full?stop('part','开始露出','Emergence',e/2+dt):stop('out','复圆','Last contact',e/2+dt))
      }
      return events.sort((a,b)=>a.t-b.t)
    },
    frame:(p,t,zh)=>shadowName(shadow(p,t).kind,zh),
    hint:['上下拖亮圆改变轨道偏离的距离。下方的圆点往左拖，跟着月球向东走。','Drag the lunar disk vertically to move its track. Drag the lower point left to follow the Moon eastward.'],
    note:['月球轨道有倾角，多数满月从影子上面或下面经过。只有轨迹和本影有重叠时才出现本影月食。','The lunar orbit is tilted. Most full Moons pass above or below the umbra. Umbral eclipses require overlap.'],
    caption:['R 为月球半径 · 忽略半影、大气与真实时长','R = lunar radius · no penumbra, atmosphere or real timing'],
    math:[tex`R_{\rm u}=2.6R,\quad d=\sqrt{x^2+y^2}`,tex`d\le1.6R\Longrightarrow\text{totality}`],
    assume:['天北朝上，东在左。满月附近用直线近似视轨迹。平均距离下本影半径近似取月球半径的 2.6 倍，面积按两圆交叠计算。颜色只标示遮挡，不模拟亮度。','Celestial north up, east left. Local straight path near full Moon. Approximate umbra radius of 2.6 lunar radii at mean distance. Area by circle overlap. Color indicates coverage, not brightness.'],
    source:'Ohio State University · Eclipses of the Sun and Moon / NASA GSFC · Lunar Eclipse Figures',
    inline:['kind'],
  }),
}
