import type {Collection} from './definitions.js'
import {ctl,lab,type Params,pick,stop,tex} from './lab-kit.js'

// M21. 每个原像对应一个目标子集。关系中可以同时有两条箭头，不能静默覆盖旧箭头。
export function relation(p:Params,t:number){
  const size=p.size!,count=p.targets!,focus=Math.min(size,Math.floor(size*t/4+1e-9))
  const rows=Array.from({length:size},(_,i)=>Array.from({length:count},(_,k)=>k).filter(k=>(p['r'+i]!&(1<<k))!==0))
  const cols=Array.from({length:count},(_,j)=>rows.filter(r=>r.includes(j)).length)
  const bad=rows.findIndex(row=>row.length!==1),fn=bad<0
  const injective=fn&&cols.every(n=>n<=1),onto=fn&&cols.every(n=>n>0)
  return {rows,cols,focus,bad,fn,injective,onto,both:injective&&onto}
}
export function classify(p:Params,zh:boolean){
  const a=relation(p,4)
  if(!a.fn){
    const who='ABC'[a.bad]
    return a.rows[a.bad]!.length?(zh?who+' 有多个去处':who+' has several images'):(zh?who+' 没有去处':who+' has no image')
  }
  if(a.both)return zh?'双射':'Bijection'
  if(a.onto)return zh?'满射，非单射':'Onto only'
  if(a.injective)return zh?'单射，非满射':'One-to-one only'
  return zh?'函数，既非单射也非满射':'Function, neither injective nor onto'
}
const targetLists=['∅','1','2','1, 2','3','1, 3','2, 3','1, 2, 3']

// M22. 区分逐点为真和被给定论证推出。全称结论由恒等式与步幅决定，绝不从有限次检验外推。
export function induction(p:Params,t:number){
  const m=p.cut!,mode=p.claim!,step=p.stride!+1
  const holds=(n:number)=>mode===0||mode===2&&n<=m
  const base=!!p.base&&holds(1)
  const cursor=Math.min(10,1+Math.floor(9*t/5+1e-8))
  const entries=Array.from({length:10},(_,i)=>{
    const n=i+1,source=n-step,link=source>0&&(!holds(source)||holds(n))
    const proven=base&&holds(n)&&i%step===0
    return {n,source,link,trueAt:holds(n),proven,sum:n*n}
  })
  return {entries,base,step,cursor,all:mode===0&&step===1&&base,m,mode,now:entries[cursor-1]!}
}
const proofNote=(p:Params,t:number,zh:boolean)=>{
  const a=induction(p,t)
  if(a.mode===1)return zh?'两边都能加 2n＋1，第一项却是 1≠2。没有真的起点。':'The same increment works on both sides but 1 ≠ 2. The base statement is false.'
  if(a.mode===2)return zh?`到 ${a.m} 仍然成立。走到 ${a.m+1}，平方变成 ${(a.m+1)**2}，超过 ${a.m*a.m}。`:
    `The bound holds through ${a.m}. At ${a.m+1} the sum reaches ${(a.m+1)**2}, above ${a.m*a.m}.`
  if(!a.base)return zh?'递推关系只能把已知的一步传下去。现在没有核过起点。':'The implication needs a proven starting case.'
  if(a.step===2)return zh?'由 1 每次跨 2，只能覆盖奇数。偶数还需要另一个起点。':'Starting at 1 and advancing by two covers only odd indices. Even indices need their own base.'
  return zh?'n² 加下一个奇数 2n＋1 就是 (n＋1)²。这个式子对任意正整数 n 都成立。':'Adding the next odd number 2n+1 to n² gives (n+1)² for every positive integer n.'
}
export const relations:Collection={
  mapping:lab({
    title:['关系、函数与双射','Relations, functions and bijections'],
    cue:/单射|满射|双射|函数与关系|关系与函数|关系、函数|映射的定义|injective|surjective|surjection|bijection|relations? and functions?|one.to.one (?:mapping|function)/i,
    why:['每个点都连到了线，就能叫函数吗？','Is a relation a function if every point touches an arrow?'],
    controls:[ctl('size','左边的个数','Domain size',2,3,3,1,'',true),ctl('targets','右边的个数','Codomain size',2,3,3,1,'',true),
      ...['A','B','C'].map((s,i)=>pick('r'+i,s+' 的去处','Images of '+s,targetLists.map(v=>[v,v]),[1,6,4][i]))],
    compare:['r1',2,6],duration:4,inline:['class','function','one','onto'],
    fields:[['class','判定','Verdict'],['function','是函数','Function'],['one','单射','Injective'],['onto','满射','Surjective']],
    data:(p,t,zh)=>{const a=relation(p,t),yes=(b:boolean)=>b?(zh?'是':'Yes'):(zh?'否':'No')
      return [classify(p,zh),yes(a.fn),a.fn?yes(a.injective):'—',a.fn?yes(a.onto):'—']},
    marks:()=>[stop('start','看两组点','Sets',0),stop('end','逐个核完','Check all',4)],
    hint:['从左点拖到右点，或点右边表格的格子。再连一次就撤掉这条线。','Drag left to right or tap a cell in the grid. Repeat a link to erase it.'],
    note:(p,t,zh)=>!relation(p,t).fn?classify(p,zh):zh?'从左看，每个点只出 1 条线。从右看，每点至多收 1 条是单射，至少收 1 条是满射。':'Each input needs one output. At most one incoming arrow per output means injective. At least one means onto.',
    assume:['两边各 2 或 3 点。只看当前集合里的连线，缩小再放大集合可以恢复原线。单射和满射按函数判定。','Sets have 2 or 3 points. Only active endpoints count, and expanding a set restores its links. Test injection and surjection only for functions.'],
    source:'Discrete Mathematics · Functions, injective and surjective maps',
  }),
  domino:lab({
    title:['数学归纳法与归纳步','Mathematical induction and induction steps'],
    cue:/数学归纳法|归纳证明|归纳步|mathematical induction|induction step|proof by induction/i,
    why:['前面好几项都对，归纳步也能跨两格。这样就证明了每一个正整数吗？','Several cases check out and the step can jump two. Does that prove every positive integer?'],
    controls:[pick('claim','命题','Claim',[['平方恒等式','Square identity'],['多写了 1','Extra one'],['固定上界','Fixed cap']]),
      pick('base','核对 n＝1','Check n = 1',[['不检查','Skip'],['检查','Check']],1),
      pick('stride','步幅','Step',[['加 1','Add 1'],['加 2','Add 2']],1),
      ctl('cut','上界 m² 的 m','Cap parameter m',1,9,5,1,'',true)],
    compare:['stride',0,1],duration:5,inline:['all','n','sum','true'],
    fields:[['all','这条证明完整','Complete proof'],['n','检查到 n','Index'],['sum','前 n 个奇数的和','Odd sum'],['true','当前命题为真','True here'],['proven','从起点推到','Reached by proof']],
    data:(p,t,zh)=>{const a=induction(p,t),yes=(v:boolean)=>v?(zh?'是':'Yes'):(zh?'否':'No')
      return [yes(a.all),a.cursor,a.now.sum,yes(a.now.trueAt),yes(a.now.proven)]},
    marks:p=>[stop('first','起点','Base',0),...(p.claim===2?[stop('failure','第一个反例','First failure',5*p.cut!/9)]:[]),stop('end','前 10 个','First ten',5)],
    frame:(p,t)=>'n = '+induction(p,t).cursor,
    hint:['切换命题、步幅和起点。分开看碰巧是真的与能从上一步推出。','Change the claim, stride or base. Compare truth with reachability.'],
    note:proofNote,feedback:proofNote,
    assume:['Sₙ 是前 n 个正奇数之和。上排按恒等式核对，下排只标本次论证能推出的项。画前 10 项，全称结论另外用任意 n 的代数式。','Sₙ sums the first n positive odd integers. The top row checks truth, the bottom traces the proof. Only ten terms are drawn. The general claim uses algebra for arbitrary n.'],
    math:[tex`S_n=\sum_{k=1}^n(2k-1)`,tex`(n+d)^2-n^2=2nd+d^2`],
    source:'Levin · Discrete Mathematics: An Open Introduction, Induction',
  }),
}
