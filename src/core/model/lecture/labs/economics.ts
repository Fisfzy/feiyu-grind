import { domain } from '../physics/controls.js'
import type { Collection } from './definitions.js'
import type { Params } from './lab-kit.js'
import { clamp,ctl,fmt,lab,stop,tex } from './lab-kit.js'

export function allocation(p:Params,t:number){
  const h=p.hours!*clamp(t/5),rest=p.hours!-h,wheat=h*p.grain!,machines=rest*p.machine!
  return {h,rest,wheat,machines,cost:p.grain!/p.machine!,maxX:p.hours!*p.grain!,maxY:p.hours!*p.machine!}
}
// C 是零价需求量。高于截距时没有人买，不能用负数延长直线。
const intercept=domain(ctl('intercept','免费时的需求量','Demand at zero price',20,400,100,10),1,100000,'positive demand intercept in units')
const quantityAt=(c:number,price:number)=>Math.max(0,c-10*price)
export function demand(p:Params,t:number){
  const c=p.intercept??100,price=t>=2?p.after!:p.before!+(p.after!-p.before!)*clamp(t/2)
  const shift=p.shift!*clamp((t-2)/2),base=quantityAt(c,price),amount=quantityAt(c+shift,price)
  return {price,c,base,amount,shift,move:amount-base}
}
export function shortage(p:Params,t:number){
  const eq=p.peak!/2,cap=eq+(p.cap!-eq)*clamp(t/4),price=Math.min(cap,eq)
  const supplied=p.units!*price/p.peak!,wanted=p.units!-supplied
  return {eq,cap,price,supplied,wanted,traded:Math.min(supplied,wanted),lack:Math.max(0,wanted-supplied)}
}
const price=(key:string,label:string,en:string,x:number)=>domain(ctl(key,label,en,1,8,x,.5,'¥'),0,10000,'a nonnegative price in yuan')
export function elasticity(p:Params,t:number){
  const c=p.intercept??100,a=p.a!,b=t>=4?p.b!:a+(p.b!-a)*clamp(t/4)
  const quantity=quantityAt(c,b),initial=quantityAt(c,a)
  const meanPrice=(a+b)/2,meanUnits=(quantity+initial)/2
  const dp=meanPrice?(b-a)/meanPrice:undefined,dq=meanUnits?(quantity-initial)/meanUnits:undefined
  const ratio=dp&&dq!==undefined?Math.abs(dq/dp):undefined
  return {c,a,b,quantity,initial,dp,dq,ratio}
}
export function balance(p:Params,t:number){
  const year=Math.floor(clamp(t/5)*p.years!+1e-8)
  const index=(1+p.inflation!/100)**year,nominal=p.cash!*(1+p.interest!/100)**year
  return {year,index,nominal,real:nominal/index}
}
export function loan(p:Params,t:number){
  const n=p.periods!,rate=p.rate!/100
  // 从剩余期数的现值直接算每一行。按上期余额迭代，舍入误差会随期数放大。
  const log=Math.log1p(rate),discount=(k:number)=>-Math.expm1(-k*log)
  const payment=rate===0?p.principal!/n:p.principal!*rate/discount(n)
  const k=Math.floor(clamp(t/5)*n+1e-8)
  const rows=Array.from({length:n},(_,j)=>{
    const left=n-j
    const debt=p.principal!*(rate===0?(left-1)/n:discount(left-1)/discount(n))
    const interest=payment*discount(left),principal=payment*Math.exp(-left*log)
    return {debt,interest,principal}
  })
  return {rows,k,payment,debt:k?rows[k-1]!.debt:p.principal!,part:k?rows[k-1]:undefined}
}
export const models:Collection={
  frontier:lab({
    cue:/机会成本|生产可能性(?:曲线|边界)|\bopportunity costs?\b|production possibilit(?:y|ies) (?:curve|frontier)|\bPPF\b/i,
    title:['生产可能性边界与机会成本','Production possibilities frontier and opportunity cost'],
    why:['多造 1 台机器，放弃的是 1 小时里收的全部小麦吗？','Does one more machine cost a full hour of wheat?'],
    controls: [
      domain(ctl('hours','可用工时','Time available',2,24,10,1,'h'),1,1000,'at least one hour for the one-hour marker'),
      domain(ctl('grain','每小时收麦（斤）','Wheat per hour (jin)',1,40,10,.5),0.01,1000,'positive output per hour'),
      domain(ctl('machine','每小时造机器（台）','Machines per hour',.5,10,2,.5),0.01,1000,'positive output per hour'),
    ],
    duration:5,compare:['machine',4,2],art:['economics/grain'],
    fields:[['pair','小麦与机器','Wheat and machines'],['cost','每台放弃的小麦（斤）','Wheat cost per machine (jin)'],['hours','收麦用时','Wheat time','h'],['lost','少造的机器（台）','Machines forgone']],
    data:(p,t)=>{const a=allocation(p,t);return [`(${fmt(a.wheat)}, ${fmt(a.machines)})`,a.cost,a.h,a.maxY-a.machines]},
    frame:(p,t,zh)=>(zh?'收麦 ':'Wheat ')+fmt(allocation(p,t).h,2)+' h',
    marks:(p,e)=>[stop('start','全造机器','Only machines',0),stop('hour','收麦 1 h','Wheat for 1 h',e/p.hours!),stop('half','各用一半','Equal time',e/2),stop('end','全收小麦','Only wheat',e)],
    hint:['沿直线拖圆点。上方看工时怎么分，下方看两种产量一起变。','Drag the dot along the line. Compare time above with both outputs below.'],
    note:['固定工时下，先算造 1 台要用多久。把这段时间换成能收的小麦，就是它的机会成本。','One machine takes the reciprocal of hourly machine output in hours. The wheat forgone in those hours is the opportunity cost.'],
    caption:['同一批工时 · 产量按可分的等效数量计算','Fixed work hours · divisible equivalent output'],
    math:[tex`x=ah,\quad y=b(H-h)`,tex`-\Delta x/\Delta y=a/b`],
    assume:['固定效率，只用工时，不另计材料。H、h 以小时计，x 为斤，y 为台，允许连续分配。a 和 b 分别为每小时的收麦量和机器产量。','Constant rates, only labor is scarce. Hours H and h, x in jin, y in machines. Divisible output, rates a and b per hour.'],
    source:'OpenStax · The production possibilities frontier',
  }),
  market:lab({
    cue:/需求曲线|需求量的?变动|需求变动|需求移动|需求与需求量|demand curve|shift in demand|quantity demanded/i,
    title:['沿需求曲线移动和整条线移动','Moving along or shifting a demand curve'],
    why:['涨价后少买了 20 份，需求曲线也要向左挪吗？','If a price rise cuts purchases by 20, must the demand curve shift left?'],
    controls: [
      price('before','原来单价','Initial price',4),
      price('after','后来单价','Next price',6),
      domain(ctl('shift','需求截距的变化','Intercept shift',-20,40,20,5),-100,500),
      intercept,
    ],
    compare:['shift',0,20],
    fields:[['amount','需求量（份）','Quantity demanded'],['price','单价','Price','¥'],['shift','同价时多买（份）','Change at same price']],
    data:(p,t)=>{const a=demand(p,t);return [a.amount,a.price,a.move]},
    marks:(_,e)=>[stop('start','原来','Original',0),stop('along','只变价格','Price only',2),stop('end','再变需求','Demand shifts',e)],
    frame:(_,t,zh)=>t<=2?zh?'先变价格':'Price changes':zh?'保持价格':'Price held',
    hint:['拖图上的点先看价格变化，再看同一价格下的需求变化。','Drag the point through the price change, then through a shift at a fixed price.'],
    note:['价格变时，点沿原来的线走。别的条件改变时看整条线。价格太高时，线挪了，买的人也可能还是 0。','Price moves the point along a curve. Other changes can shift the curve even if nobody buys at this high price.'],
    math:[tex`Q_D=\max(0,C-10P+\Delta)`],
    assume:['C 是零价需求量，默认 100。P 为每份价格，单位元，Q 为同一时期的份数。先只调价格，后只改截距。只画非负的量。','Zero-price quantity C defaults to 100, yuan per item and units per period. First vary price, then shift the intercept. Only nonnegative quantities drawn.'],
    source:'OpenStax · Shifts in demand and supply',
  }),
  ceiling:lab({
    cue:/价格上限|限价与短缺|最高限价|price ceiling|binding price cap/i,
    title:['价格上限与短缺','Price ceiling and shortage'],
    why:['把最高价压下来，想买的人增加，买到的数量也一定增加吗？','Does a lower price ceiling let more people actually buy?'],
    controls: [
      domain(ctl('cap','价格上限','Price cap',0,12,3,.5,'¥'),0,10000,'a nonnegative price ceiling'),
      domain(ctl('peak','需求降到 0 时的单价','Choke price',6,16,10,1,'¥'),0.1,10000,'positive choke price'),
      domain(ctl('units','免费时的需求量','Demand at zero price',20,200,100,10),1,100000,'positive quantity intercept'),
    ],
    compare:['cap',10,3],
    fields:[['traded','最多成交（份）','Maximum traded'],['supply','供给量（份）','Supplied'],['demand','需求量（份）','Demanded'],['gap','短缺（份）','Shortage'],['price','成交单价','Price','¥']],
    data:(p,t)=>{const v=shortage(p,t);return [v.traded,v.supplied,v.wanted,v.lack,v.traded>0?v.price:'—']},
    marks:(_,e)=>[stop('start','原均衡','Original',0),stop('half','调整一半','Halfway',e/2),stop('end','新上限','New cap',e)],
    forecast:{at:'end',direct:true,label:'最多成交的份数',en:'Maximum traded quantity',unit:'',scale:p=>({min:0,max:p.units!,step:p.units!/100,start:p.units!/2}),
      read:(p,t)=>shortage(p,t).traded,explain:(p,t,zh)=>{const v=shortage(p,t)
        if(v.cap>=v.eq)return zh?'上限没有压低均衡价格，供需仍在交点相等。':'The cap does not bind. Supply and demand still meet.'
        return zh?`买家想要 ${fmt(v.wanted)} 份，还差 ${fmt(v.lack)} 份。成交量受卖家愿意拿出的数量限制。`:`Buyers want ${fmt(v.wanted)}, leaving ${fmt(v.lack)} unfilled. Supply limits sales.`}},
    given:(p,zh)=>zh?`每份最高 ${p.cap} 元。圆点是需求，方块是供给。`:`Price cap ¥${p.cap}. Circle for demand, square for supply.`,
    hint:['上下拖动限价线，超过两条线的交点再看。','Drag the cap vertically across the intersection.'],
    note:['若上限高于均衡价，成交价仍按交点算。上限低于均衡价时，短缺是需求量减去供给量。','Above equilibrium the ceiling does not bind. Below equilibrium the excess of demand over supply measures the shortage.'],
    math:[tex`Q_S=NP/P_0,\quad Q_D=N-Q_S`,tex`P=\min(P_{\rm cap},P_0/2)`],
    assume:['线性供需，N 是零价需求量，P₀ 是需求归零价格。每期以份计，价格以元计。只算最多成交量，忽略配给损耗和其他途径。','Linear curves, N units demanded at zero price, choke price P₀ in yuan. Maximum feasible trades per period, no rationing losses or secondary market.'],
    source:'OpenStax · Price ceilings and price floors',
  }),
  elasticity:lab({
    cue:/需求价格弹性|需求的价格弹性|需求弹性.{0,6}(?:中点|价格|百分比)|中点法.{0,5}(?:需求|弹性)|price elasticity of demand|midpoint elasticity/i,
    title:['需求价格弹性与中点法','Price elasticity of demand by the midpoint method'],
    why:['沿着同一条直线，斜率相同，弹性也相同吗？','Does constant slope imply constant elasticity along a straight line?'],
    controls:[price('a','起点价格','Start price',2),price('b','终点价格','End price',4),intercept],
    compare:['a',6,2],pairHeight:206,
    fields:[['elasticity','需求价格弹性（绝对值）','Absolute elasticity'],['dp','价格变化率','Price change','%'],['dq','需求量变化率','Quantity change','%']],
    data:(p,t)=>{const a=elasticity(p,t);return [a.ratio??'—',a.dp===undefined?'—':100*a.dp,a.dq===undefined?'—':100*a.dq]},
    marks:(_,e)=>[stop('start','同一点','Same point',0),stop('end','第二个价格','Second price',e)],
    hint:['上下拖动两端，菱形表示中点。两点重合时不报弧弹性。','Drag either price. The diamond marks the midpoint. Use two distinct prices to measure arc elasticity.'],
    note:(p,t,zh)=>{
      const v=elasticity(p,t)
      if(v.dq===undefined)return zh?'两处的需求量都是 0。用中点法要除以平均需求量，这里除不了。':'Both quantities are zero. The midpoint formula would divide by zero.'
      if(v.a===v.b)return zh?'两个价格相同，价格没变，算不出这段的弹性。':'The two prices coincide. There is no price change to divide by.'
      return zh?'把价格差除以平均价格，再把数量差除以平均数量。两种变化率的比值取绝对值。':'Divide each change by its own midpoint. Take the absolute ratio of the quantity change rate to the price change rate.'
    },
    math:[tex`Q=\max(0,C-10P)`,tex`|E|=\left|\frac{\Delta Q/\bar Q}{\Delta P/\bar P}\right|`],
    assume:['C 是零价需求量，默认 100 份。单价以元计。价格相同或平均数量为 0 时，弧弹性没有定义。','Price in yuan. Q=max(0, C−10P), with C=100 unless given. No arc elasticity at equal prices or zero mean quantity.'],
    source:'OpenStax · Price elasticity of demand',
  }),
  purchasing:lab({
    cue:/复利|名义收益|实际购买力|通胀.{0,6}(?:购买力|储蓄)|compound interest|purchasing power|real returns/i,
    title:['复利与实际购买力','Compound interest and purchasing power'],
    why:['余额每年都增加，能买到的东西就一定更多吗？','Does a growing balance always buy more?'],
    controls: [
      domain(ctl('cash','起始金额','Starting amount',100,10000,1000,100,'¥'),1,100000000,'positive principal in yuan'),
      domain(ctl('interest','年利率','Annual interest',0,15,5,.5,'%'),-10,30),
      domain(ctl('inflation','年通胀率','Annual inflation',-3,15,8,.5,'%'),-10,30),
      domain(ctl('years','年数','Years',2,20,5,1,'yr',true),1,100,'whole years of compounding'),
    ],
    duration:5,compare:['inflation',0,8],
    fields:[['real','按起初物价折算','At initial prices','¥',2],['nominal','账面余额','Nominal balance','¥',2],['index','价格倍数','Price multiple']],
    data:(p,t)=>{const a=balance(p,t);return [a.real,a.nominal,a.index]},
    marks:(p,e)=>[stop('start','存入时','Deposit',0),stop('one','满 1 年','After year 1',e/p.years!),stop('end','期末','Last year',e)],
    frame:(p,t,zh)=>balance(p,t).year+(zh?' 年':' yr'),
    hint:['拖动年份。把通胀率调得和利率相同，看看虚线。','Drag through the years. Match inflation to interest and check the dashed line.'],
    note:['把账面金额除以物价变成原来的多少倍，才可以按同一年的价格比较。','Divide by the price multiple to compare amounts at the same base-year prices.'],
    caption:['每年末结算 · 连线只连接各年末','Annual compounding · lines connect year-end values'],
    math:[tex`B_n=B_0(1+r)^n`,tex`R_n=B_n/(1+\pi)^n`],
    assume:['教学算例。固定年有效利率和通胀率，无税费和新增存取。金额为元，实际金额按第 0 年物价折算。','Hypothetical fixed effective annual rates. No fees, taxes or cash flows. Yuan, with real amounts in year-zero prices.'],
    source:'OpenStax · Compound interest / St. Louis Fed · Adjusting for inflation',
  }),
  repay:lab({
    cue:/等额本息|摊还贷款|贷款摊销|等额还款|loan amortization|amortizing loan/i,
    title:['等额本息与贷款摊销','Loan amortization with level payments'],
    why:['每期还同样的钱，欠的本金就每次少同样多吗？','Do equal payments reduce principal by equal amounts?'],
    controls: [
      domain(ctl('principal','借款本金','Initial principal',100,50000,1000,100,'¥'),1,100000000,'positive loan amount in yuan'),
      domain(ctl('rate','每期利率','Rate per period',0,12,10,.5,'%'),0,12,'a nonnegative percentage per payment period'),
      domain(ctl('periods','期数','Periods',2,18,3,1,'',true),1,600,'whole level payments, in periods rather than years'),
    ],
    duration:5,compare:['rate',0,10],
    fields:[['principal','当期归还本金','Principal paid','¥',2],['interest','当期利息','Current interest','¥',2],['debt','剩余本金','Balance','¥',2],['payment','每期还款','Payment','¥',2]],
    data:(p,t)=>{const a=loan(p,t);return [a.part?.principal??0,a.part?.interest??0,a.debt,a.payment]},
    marks:(p,e)=>[stop('first','第 1 期','First payment',e/p.periods!),stop('end','最后一期','Last payment',e)],
    frame:(p,t)=>loan(p,t).k+' / '+p.periods,
    hint:['拖列下方的圆点切到另一期。把利率改成 0 再对照。','Drag the ring below the columns to pick another period. Compare with zero interest.'],
    note:['利息按期初还欠的本金算。欠得越少，固定还款额里能拿来还本金的就越多。','Interest uses the opening balance. Less outstanding debt leaves more of the payment for principal.'],
    caption:['自拟例子 · 每期等长，金额展示到分','Classroom example · equal periods, display rounded to cents'],
    math:[tex`A=Pr/(1-(1+r)^{-n}),\quad A(0)=P/n`,tex`I_k=rB_{k-1},\quad B_k=B_{k-1}+I_k-A`],
    assume:['固定每期利率，期末支付，无其他费用。P 为元，r 为每期利率。中间不舍入，仅显示时四舍五入，分项显示相加偶尔差 0.01 元。','Fixed per-period rate, end-of-period payments. No fees. Yuan. No intermediate rounding. Displayed cents may differ by one cent in a sum.'],
    source:'OpenStax · Loan amortization',
  }),
}
