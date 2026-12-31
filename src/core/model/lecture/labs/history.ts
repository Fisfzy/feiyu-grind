import type { Collection } from './definitions.js'
import type { Params,Text } from './lab-kit.js'
import { clamp,lab,pick,stop } from './lab-kit.js'

/** Locations are regional anchors. An ordinal selects a record, never an interpolated ship position. */
type RecordAt = { date:Text; place:Text; event:Text; lon:number; lat:number }
export const ports:RecordAt[]=[
  {date:['1519 年 8 月 10 日','10 Aug 1519'], place:['塞维利亚','Seville'],
    event:['5 艘船启程','Five ships depart'],lon:-6,lat:37.4},
  {date:['1520 年 10–11 月','Oct–Nov 1520'],place:['麦哲伦海峡','Strait of Magellan'],
    event:['船队通过南美洲南端的海峡','Passage at the tip of South America'],lon:-71,lat:-53.4},
  {date:['1521 年 4 月 27 日','27 Apr 1521'],place:['麦克坦岛','Mactan'],
    event:['麦哲伦在战斗中身亡','Magellan dies in battle'],lon:124,lat:10.3},
  {date:['1521 年 11 月','Nov 1521'],place:['马鲁古群岛','Maluku Islands'],
    event:['船队到达马鲁古群岛','The fleet reaches the Malukus'],lon:127.4,lat:.7},
  {date:['1522 年 9 月 6 日','6 Sep 1522'],place:['圣卢卡尔','Sanlúcar'],
    event:['埃尔卡诺带领维多利亚号返航抵港','Elcano brings Victoria back to port'],lon:-6.4,lat:36.8},
  {date:['1522 年 9 月 8 日','8 Sep 1522'],place:['塞维利亚','Seville'],
    event:['维多利亚号回到起点','Victoria returns to the starting city'],lon:-6,lat:37.4},
]
export function voyage(p:Params,t:number){
  const stage=Math.floor(clamp(t/5)*5+1e-8)
  const at=p.follow===1?Math.min(2,stage):stage
  return {stage,at,person:p.follow===1,record:ports[at]!,current:ports[stage]!}
}

type Dated = { day:number; title:Text; where:Text }
const day=(month:number,date:number,year=1945)=>Date.UTC(year,month-1,date)/86400000
export const events:Dated[]=[
  {day:day(5,7),title:['兰斯签署投降书','Surrender signed at Reims'],where:['欧洲','Europe']},
  {day:day(5,8),title:['柏林签署投降书','Surrender signed in Berlin'],where:['欧洲','Europe']},
  {day:day(8,15),title:['日本广播终战诏书','Surrender broadcast in Japan'],where:['亚洲','Asia']},
  {day:day(9,2),title:['日本签署投降书','Japan signs the instrument'],where:['亚洲','Asia']},
]
export function dateLabel(day:number,zh:boolean){
  const d=new Date(day*86400000)
  return zh?`${d.getUTCMonth()+1} 月 ${d.getUTCDate()} 日`:`${d.getUTCDate()} ${['May','Jun','Jul','Aug','Sep'][d.getUTCMonth()-4]}`
}
export function timeline(p:Params,t:number){
  const from=events[p.from!]!.day, span=events[3]!.day-from, days=Math.floor(span*clamp(t/6)+1e-8)
  const current=from+days
  const index=events.filter(e=>e.day<=current).length-1
  return {from,current,days,span,index,stop:events[index]!,max:span>30?150:30}
}
const anchor=(p:Params,i:number)=>{
  const {from,span}=timeline(p,0)
  return 6*(events[i]!.day-from)/span
}
const pieces:Text[]=[
  ['开垦与水土保持不足','Cultivation and poor conservation'],
  ['1930–31、1934 年干旱','Droughts in 1930–31 and 1934'],
  ['1935 年 4 月 14 日冷锋过境','Cold front on 14 Apr 1935'],
  ['1935 年 4 月 27 日立法','Legislation on 27 Apr 1935'],
]
export function dust(p:Params,t:number){
  const stage=Math.min(3,Math.floor(clamp(t/6)*3+1e-8))
  // Filter evidence, not the underlying weather. Policy cannot serve as evidence of a prior cause.
  const present=pieces.map((_,i)=>i<=stage&&(p.lens===0||p.lens===i+1))
  const before=present.slice(0,3).filter(Boolean).length
  return {stage,present,before,interval:stage===3?day(4,27,1935)-day(4,14,1935):0,record:pieces[stage]!}
}

export const models:Collection={
  voyage:lab({
    title:['麦哲伦与首次环球航行','Magellan and the first circumnavigation'],
    cue:/麦哲伦|首次环球航行|埃尔卡诺|first circumnavigation|\bmagellan\b|elcano/i,
    why:['维多利亚号回到塞维利亚时，麦哲伦也在船上吗？','Was Magellan on Victoria when she returned to Seville?'],
    controls:[pick('follow','跟着谁','Follow',[['船队','Expedition'],['麦哲伦','Magellan']])],
    duration:5,art:['history/land'],compare:['follow',0,1],
    fields:[['site','最后到达','Last location'],['date','所看日期','Date in view'],['fact','当地记录','Record at location']],
    data:(p,t,z)=>{
      const a=voyage(p,t),i=z?0:1
      // 船队的时间线继续走。人物没有新记录时，给导师的旧事件必须自带日期。
      const fact=a.at===a.stage?a.record.event[i]:a.record.date[i]+' · '+a.record.event[i]
      return [a.record.place[i],a.current.date[i],fact]
    },
    inline:['site','date','fact'],
    marks:()=>[stop('passage','过海峡','Passage',1),stop('mactan','麦克坦岛','Mactan',2),stop('port','返港','Return to port',4),stop('home','回起点','Seville',5)],
    hint:['拖下方的圆点翻记录。切换到麦哲伦，找他和船队分开的那一站。','Drag along the records. Switch to Magellan and find the last shared stop.'],
    note:['1521 年 4 月麦哲伦身亡。9 月埃尔卡诺才出任维多利亚号船长。','Magellan died in April 1521. Elcano took command of Victoria in September.'],
    frame:(p,t,z)=>voyage(p,t).current.date[z?0:1],
    assume:['选了 6 条记录。地点为近似位置，间距不代表时长。现代海岸线仅供定位，不画疆界。','Six selected records. Approximate places, ordinal steps. Modern coastline for orientation only. No borders.'],
    caption:['虚线只连已知地点，不代表实际航迹。','Dashed links show sequence, not a ship’s track.'],
    source:'Armada Española · Memoria Chilena · NHCP · Fundación Elkano · Natural Earth',
  }),
  surrender:lab({
    title:['1945 年投降时间线','Surrender dates in 1945'],
    cue:/1945.{0,15}(投降|二战结束|surrender)|日本.{0,5}投降.{0,7}(日期|时间|签字|广播)|surrender dates in 1945|1945.{0,20}end of world war ii/i,
    why:['广播终战诏书和在投降书上签字，隔了几天？','How long after Japan’s broadcast was the document signed?'],
    controls:[pick('from','从哪天数','Day zero',[['兰斯签字','Reims'],['柏林签字','Berlin'],['日本广播','Japan broadcast']],2)],
    duration:6,compare:['from',2,0],
    fields:[['days','相隔','Elapsed','d',0],['date','当前日期','Date'],['record','最近记录','Latest event']],
    data:(p,t,z)=>{const a=timeline(p,t);return [a.days,dateLabel(a.current,z),a.stop.title[z?0:1]]},
    inline:['days','date','record'],
    marks:p=>events.flatMap((e,i)=>i < p.from! ? []:[stop(['reims','berlin','radio','signature'][i]!,dateLabel(e.day,true),dateLabel(e.day,false),anchor(p,i))]),
    forecast:{at:'signature',direct:true,label:'到签字的间隔',en:'Days until signing',unit:'d',
      scale:p=>({min:0,max:timeline(p,0).max,step:1,start:0}),
      read:(p,t)=>timeline(p,t).days,
      explain:(p,_t,z)=>p.from===2?z?'8 月还剩 16 天，9 月再走 2 天。广播和签字是两件事。':'16 more days in August plus 2 in September. Broadcast and signature were distinct.':
        z?'数的是两个地点记载的日期差，起点当天算 0。':'The first date is day zero. We compare recorded dates, not exact hours.'},
    given:(p,z)=>z?`1945 年 ${dateLabel(events[p.from!]!.day,true)}算第 0 天。`:`Day 0 is ${dateLabel(events[p.from!]!.day,false)} 1945.`,
    frame:(p,t,z)=>dateLabel(timeline(p,t).current,z),
    hint:['拖动时间线上的点，按日历数到签字那天。','Drag the date marker to count calendar days up to the signature.'],
    note:['兰斯文本规定 5 月 8 日中欧时间 23:01 停止军事行动。这里分开记录签署日与广播日。','The Reims text specified a halt to operations at 23:01 CET on 8 May. Signing and broadcast dates are separate entries.'],
    assume:['只对照列出的 4 条记录。按当地公历日期相减，不换算时区。起始日不计入天数。','Four selected records. Subtract local Gregorian dates without time-zone conversion. Exclude the first day.'],
    source:'US National Archives · National Diet Library of Japan',
  }),
  dustBowl:lab({
    title:['美国黑风暴与干旱','Dust Bowl and drought'],
    cue:/黑风暴|美国.{0,5}尘暴|1935.{0,7}沙尘暴|dust bowl|black sunday dust storm/i,
    why:['1935 年 4 月的冷锋，能独自解释这场尘暴吗？','Does the April 1935 cold front alone explain the dust storm?'],
    controls:[pick('lens','翻看材料','Evidence',[['一起看','All'],['耕作','Farming'],['干旱','Drought'],['冷锋','Front'],['立法','Act']])],
    duration:6,compare:['lens',0,3],
    fields:[['record','当前记录','Record'],['count','成因材料','Evidence of causes','',0],['after','立法距风暴','Act after storm']],
    data:(p,t,z)=>{const a=dust(p,t);return [a.record[z?0:1],a.before,a.interval?`${a.interval} d`:(z?'尚未立法':'Not enacted yet')]},
    inline:['record','count','after'],
    marks:()=>[stop('dry','干旱','Drought',2),stop('wind','风暴当天','Storm',4),stop('act','立法','Act',6)],
    hint:['拖到风暴当天，只看冷锋，再把开垦和干旱两份材料放回来。','Drag to the storm. Isolate the cold front, then bring back cultivation and drought.'],
    note:['冷锋解释为什么在当天扬尘。耕作和干旱材料解释地面为什么容易起尘。','The front helps explain timing. Cultivation and drought help explain vulnerability.'],
    frame:(p,t,z)=>dust(p,t).record[z?0:1],
    assume:['取美国大平原的部分记录，比较证据，不预测天气。计数无权重。立法在风暴之后，先后顺序不能证明它只有一个原因。','Selected Great Plains records. Evidence counts are unweighted, never weather predictions. Sequence alone cannot establish why a law passed.'],
    caption:['换材料只改变视野，不改史实。','Filtering evidence does not change events.'],
    source:'National Drought Mitigation Center · NOAA / NWS · USDA NRCS',
  }),
}
