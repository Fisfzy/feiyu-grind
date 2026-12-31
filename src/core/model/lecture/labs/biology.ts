import { domain } from '../physics/controls.js'
import type { Collection } from './definitions.js'
import type { Params,Text } from './lab-kit.js'
import { clamp,ctl,fmt,lab,pick,stop,tex } from './lab-kit.js'

const types:Text[]=[['PP','PP'],['Pp','Pp'],['pp','pp']]
export function peas(p:Params,t:number){
  const a=types[p.a!]![0],b=types[p.b!]![0],n=Math.floor(clamp(t/4)*4)
  const grid=Array.from({length:4},(_,i)=>[a[i%2]!,b[Math.floor(i/2)]!].sort().join(''))
  const white=grid.filter(v=>v==='pp').length
  return {a,b,n,grid,white,rate:white*25}
}
export function growth(p:Params,t:number){
  const n=p.start!,k=p.limit!,r=p.rate!
  // 以 expm1 算出刚开始的微小增量，避免 N₀ 远大于 K 时两个近似值相减。
  const f=-Math.expm1(-r*t),total=k*n/(k*(1-f)+n*f),change=r*total*(1-total/k)
  const middle=n<k/2?Math.log(k/n-1)/r:0
  return {total,change,middle}
}
export function water(p:Params,t:number){
  // 只插值转移了多少水，不假设一个根据实验标定的流速。
  const start=p.left!,sol=p.blue!,end=100*sol/(sol+p.gold!)
  const now=start+(end-start)*clamp(t/4)
  const c1=sol/now,c2=p.gold!/(100-now)
  return {now,c1,c2,end,move:now-start,dir:Math.abs(c1-c2)<1e-10?0:Math.sign(c1-c2)}
}
const concentration=(x:number)=>fmt(x,3)+' mmol/mL'
export function stock(p:Params,t:number){
  const generation=Math.floor(6*clamp(t/6))
  const shares=[p.share!]
  for(let step=0;step<generation;step++){
    const a=shares[step]!*p.factor!,b=100-shares[step]!
    shares.push(100*a/(a+b))
  }
  const fraction=shares[generation]!
  return {generation,shares,fraction,other:100-fraction}
}
export function split(p:Params,t:number,meiosis:boolean){
  const n=p.pairs!,phase=Math.floor(clamp(t/3)*3)
  const cells=phase<2?1:meiosis&&phase===3?4:2
  const count=meiosis&&phase>=2?n:2*n
  const doubled=phase===1||meiosis&&phase===2
  return {cells,count,doubled,phase,dna:count*(doubled?2:1)}
}
export const models:Collection={
  mendel:lab({
    cue:/孟德尔|单因子杂交|豌豆花色|旁氏方格|遗传方格|Punnett square|monohybrid|Mendelian inheritance/i,
    title:['豌豆花色与遗传方格','Pea flowers and the Punnett square'],
    why:['同样开紫花，两株的等位基因组合也相同吗？','Must two purple flowers have identical allele pairs?'],
    controls:[pick('a','上方亲本','Top parent',types,1),pick('b','左方亲本','Side parent',types,1)],
    art:['biology/pea-violet','biology/pea-white'],compare:['a',0,1],
    fields:[['white','开白花的概率','White flowers','%'],['hidden','杂合的概率','Heterozygous','%'],['cases','已配对','Cells shown']],
    data:(p,t)=>{const a=peas(p,t);return [a.n===4?a.rate:'—',a.n===4?25*a.grid.filter(x=>x==='Pp').length:'—',a.n]},
    marks:(_,e)=>[stop('one','第 1 格','First pair',1),stop('two','上面一行','Top row',2),stop('all','四种配对','Four pairings',e)],
    frame:(p,t)=>peas(p,t).n+' / 4',
    hint:['拖上方亲本下的小圆点换一种组合。看开紫花的格子里有几种写法。','Drag the top parent selector. Count how many different pairs produce purple.'],
    note:['每格从两个亲本各取 1 个等位基因。只要有 P 就开紫花。方格说明单次概率，连续 4 株未必要凑齐四格。','One allele from each parent. A single P gives purple. Four equally likely combinations do not dictate four actual offspring.'],
    caption:['按等可能的配对计数 · 花朵为示意','Equally likely combinations · schematic flowers'],
    math:[tex`\Pr(pp)=\Pr(p_A)\Pr(p_B)`],
    assume:['单基因两种等位基因，P 对 p 完全显性。亲本分别独立地等概率贡献一个等位基因，无选择偏差。','One locus, two alleles. Complete dominance, independent segregation and no viability differences.'],
    source:'OpenStax · Laws of inheritance',
  }),
  population:lab({
    cue:/种群(?:数量|大小|规模|密度)?(?:增长|变化|增加|变动|曲线)|环境容纳量|逻辑斯蒂增长|逻辑斯谛增长|logistic growth|carrying capacity|population (?:size|growth|change)/i,
    title:['种群增长与环境容纳量','Logistic growth and carrying capacity'],
    why:['种群数量最大时，每年增加的数量也最大吗？','Is the population growing fastest when it is largest?'],
    controls: [
      { ...domain(ctl('start','初始数量','Initial count',5,120,20,5),1,1000000,'positive initial population'),
        crossing:p=>p.limit! },
      domain(ctl('limit','环境容纳量','Capacity',40,200,100,10),1,1000000,'positive carrying capacity'),
      domain(ctl('rate','内禀增长率','Intrinsic rate',.1,1,.5,.05,'/yr'),0.001,3,'constant positive logistic growth rate'),
    ],
    compare:p=>({...p,limit:p.limit===100?160:p.limit===160?100:p.limit!<=500000?p.limit!*2:p.limit!/2}),
    duration:12,speed:2,pairHeight:208,
    fields:[['change','此刻年增长量','Current growth rate','/yr'],['total','种群数量','Population'],['year','经过时间','Elapsed','yr']],
    data:(p,t)=>{const v=growth(p,t);return [v.change,v.total,t]},
    marks:(p,e)=>{
      const peak=growth(p,0).middle
      return [stop('start','开始','Start',0),...(peak>0&&peak<e?[stop('peak','增长量最大','Fastest growth',peak)]:[]),stop('end','第 12 年','Year 12',e)]
    },
    frame:(_,t)=>fmt(t,2)+' yr',
    hint:['左右拖动曲线上的点，同一条竖线下比较数量和每年的变化。','Drag the dot to compare population and growth at the same time.'],
    note:['上图越陡，下图的年增长量越大。数量低于容量时，增长量在容量的一半处最大。超过容量时数量会减少。','The lower curve measures the slope above. Growth peaks at half capacity. Above capacity, the population declines.'],
    math:[tex`\dot N=rN(1-N/K)`,tex`N(t)=K/(1+(K/N_0-1)e^{-rt})`],
    assume:['封闭种群，增长率和环境容纳量固定。年为时间单位。连续曲线描述数量的近似值，忽略季节和随机波动。','Closed population, fixed r and K. Years. A continuous abundance approximation with no seasonality or noise.'],
    source:'OpenStax · Environmental limits to population growth',
  }),
  osmosis:lab({
    cue:/渗透作用|渗透现象|半透膜|水的渗透|跨膜渗透|osmosis|semipermeable membrane/i,
    title:['半透膜两边的渗透作用','Osmosis across a semipermeable membrane'],
    why:['只有水能通过时，两边最后一定各占一半吗？','If only water can cross, must the volumes end up equal?'],
    controls: [
      domain(ctl('blue','左边溶质','Left solute',1,8,3,1,'mmol'),0.01,20,'positive solute amount for an interior equilibrium'),
      domain(ctl('gold','右边溶质','Right solute',1,8,1,1,'mmol'),0.01,20,'positive solute amount for an interior equilibrium'),
      domain(ctl('left','左边起始体积','Initial left volume',15,85,50,5,'mL'),1,99,'both compartments must contain water'),
    ],
    compare:['blue',1,3],
    fields:[['left','左边体积','Left volume','mL'],['right','右边体积','Right volume','mL'],['diff','左侧净流入','Net into left','mL'],['l','左边浓度','Left concentration'],['r','右边浓度','Right concentration']],
    data:(p,t)=>{const v=water(p,t);return [v.now,100-v.now,v.move,concentration(v.c1),concentration(v.c2)]},
    marks:(_,e)=>[stop('start','初始','Start',0),stop('half','转移一半','Half the transfer',e/2),stop('balance','平衡','Balance',e)],
    forecast:{at:'balance',direct:true,label:'左边平衡体积',en:'Final left volume',unit:'mL',scale:()=>({min:0,max:100,start:50,step:.5}),
      read:(p,t)=>water(p,t).now,explain:(_p,_t,zh)=>zh?'水能过膜，溶质留在原侧。两侧等压，平衡时体积比等于溶质的量之比。':'Only water crosses. At equal pressure the final volumes follow the amounts of dissolved particles.'},
    given:(p,zh)=>zh?`总量 100 mL，左右等压。溶质各有 ${p.blue} 和 ${p.gold} mmol。`:`100 mL total at equal pressure. Solutes: ${p.blue} and ${p.gold} mmol.`,
    hint:['拖竖膜改变起始体积再放手。回到开头看水的净流向。','Drag the membrane to set the starting volumes, then release. Rewind to see net water movement.'],
    note:['左边浓度高时，水净流向左边，左边体积增加。平衡后两个方向仍有水分子通过，净流量为 0。','When the left side is more concentrated, water flows into it on balance. At equilibrium exchange continues with zero net transfer.'],
    caption:['等压可动膜 · 箭头只示意方向和强弱，不计时','Movable membrane · qualitative flux arrows, no clock'],
    math:[tex`c_i=n_i/V_i,\quad c_L=c_R\;\text{at equilibrium}`,tex`V_L=V_{\rm total}\,n_L/(n_L+n_R)`],
    assume:['同温等压。理想稀溶液，非电解质溶质不过膜，忽略溶质的体积。无摩擦隔膜可移动，不考虑静水压差。体积用 mL，物质的量用 mmol。','Same temperature and pressure. Ideal dilute solution. Impermeant non-electrolytes of negligible volume. Free membrane, no hydrostatic head. Volumes in mL, amounts in mmol.'],
    source:'OpenStax · Passive transport',
  }),
  selection:lab({
    cue:/自然选择|定向选择|natural selection|directional selection/i,
    title:['自然选择与群体比例','Natural selection and population shares'],
    why:['一种特征越来越常见，说明每个个体都朝那个方向变了吗？','Does a more common trait mean that every individual changed?'],
    controls: [
      ctl('share','甲的起始占比','Initial share of A',0,100,20,1,'%'),
      domain(ctl('factor','相对繁殖成功率','Relative fitness of A',.5,2,2,.1),0.05,5,'positive relative fitness'),
    ],
    duration:6,compare:['factor',1,2],
    fields:[['a','甲的占比','A share','%'],['b','乙的占比','B share','%'],['step','代数','Generation']],
    data:(p,t)=>{const v=stock(p,t);return [v.fraction,v.other,v.generation]},
    marks:(_,e)=>[stop('start','亲代','Parents',0),stop('one','下一代','Offspring',1),stop('two','第 2 代','Generation 2',2),stop('end','第 6 代','Generation 6',e)],
    frame:(p,t,zh)=>zh?`第 ${stock(p,t).generation} 代`:`Gen. ${stock(p,t).generation}`,
    hint:['拖第 0 代的分界线，把甲的起始占比降到 0%，再看后代。','Drag the first split down to 0% and inspect the next generations.'],
    note:['图形从亲代传给后代。每代留下的后代数不同，比例就会变。若起初没有甲，这套规则也不会产生甲。','Shapes pass from parents to offspring. Different reproductive contributions change their shares. A missing type cannot appear in this model.'],
    caption:['图形代表可遗传的两类 · 每行按 100% 画','Two inherited types · each row totals 100%'],
    math:[tex`p_{t+1}=\frac{w p_t}{w p_t+1-p_t}`],
    assume:['只演示两类性状完全传递、相对适合度固定的理想大群体。乙的相对适合度为 1。代际分开，忽略漂变、突变和迁入。','Two types inherited without mixing. Fixed relative fitness, B = 1. Large population, discrete generations, no drift, migration or mutation.'],
    source:'OpenStax · Adaptive evolution',
  }),
  division:lab({
    cue:/细胞分裂|有丝分裂|减数分裂|分裂时染色体|meiosis|mitosis|mitotic division|cell division/i,
    title:['有丝分裂和减数分裂','Mitosis and meiosis'],
    why:['染色体复制以后，单个细胞里的染色体数就翻倍了吗？','Does DNA replication double the chromosome count per cell?'],
    controls:[ctl('pairs','同源染色体对数','Homologous pairs',1,2,1,1,'',true)],
    duration:3,compare:['pairs',2,1],
    fields:[['m','有丝每个细胞的染色体数','Chromosomes per mitotic cell'],['r','减数每个细胞的染色体数','Chromosomes per meiotic cell'],['dna','减数每个细胞的 DNA 分子','DNA molecules per meiotic cell']],
    data:(p,t)=>{const b=split(p,t,true);return [split(p,t,false).count,b.count,b.dna]},
    marks:(_,e)=>[stop('before','复制前','Before copying',0),stop('copy','复制后','After copying',1),stop('first','第 1 次分裂后','After first division',2),stop('second','减数分裂结束','After meiosis II',e)],
    frame:(p,t)=>split(p,t,true).phase+' / 3',
    hint:['拖阶段点看分开的是哪一对。同一位置的小圆点表示一起计数的着丝粒。','Drag the stage dot. Follow the centromere dots to see which pairs separate.'],
    note:['复制后 X 的两条姐妹染色单体仍连在一起，记作 1 条染色体。减数第 1 次分裂先分同源染色体，第 2 次才分姐妹。','A replicated X counts as one chromosome. Meiosis I separates homologues, meiosis II separates sister chromatids.'],
    caption:['只画复制与分裂的前后 · 两行不按耗时对齐','Snapshots only · the two rows do not share a time scale'],
    math:[tex`2n\xrightarrow{\text{mitosis}}2\times(2n)`,tex`2n\xrightarrow{\text{I}}2\times n\xrightarrow{\text{II}}4\times n`],
    assume:['二倍体细胞。只取一个可能的同源染色体分配，不画交换与分裂中期。DNA 分子数只计算核染色体。','Diploid cell. One possible assortment. Crossing over and intermediate states omitted. Counts refer only to nuclear chromosomes.'],
    source:'OpenStax · The process of meiosis',
  }),
}
