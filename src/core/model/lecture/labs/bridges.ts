import {digits,domain} from '../physics/controls.js'
import {arms} from './bridges-arm.js'
import {delivery} from './bridges-delivery.js'
import type {Collection} from './definitions.js'
import {ctl,lab,type Params,pick,stop,tex} from './lab-kit.js'

export const strings=[['RAIN','TRAIN'],['CART','CARAT'],['TONE','NOTE'],['ABA','AA'],['','CAT']] as const
export function align(p:Params,t:number){
  const [a,b]=strings[p.pair!]!,n=a.length,m=b.length
  const score=(x:string,y:string)=>!x||!y?-p.gap!:x===y?p.match!:-p.change!
  const total=n*m,filled=Math.min(total,Math.floor(t*total/5+1e-8))
  const table=Array.from({length:n+1},(_,i)=>Array.from({length:m+1},(_,j)=>0-(i+j)*p.gap!))
  const choices=(i:number,j:number)=>[table[i-1]![j-1]!+score(a[i-1]!,b[j-1]!),table[i-1]![j]!-p.gap!,table[i]![j-1]!-p.gap!]
  for(let i=1;i<=n;i++)for(let j=1;j<=m;j++)table[i]![j]=Math.max(...choices(i,j))
  const naive=Array.from({length:Math.max(n,m)},(_,i)=>score(a.charAt(i),b.charAt(i))).reduce((s,v)=>s+v,0)
  let x=n,y=m
  const path=[{x,y,top:'',bottom:''}]
  while(x||y){
    // 等分时优先对角，再向上、向左。记一条最优路，不声称它唯一。
    const moves=x&&y?choices(x,y):[]
    const dir=!x?2:!y?1:moves.indexOf(table[x]![y]!)
    const top=dir===2?'–':a[--x]!,bottom=dir===1?'–':b[--y]!
    path.push({x,y,top,bottom})
  }
  const trace=t<5?[]:path.slice(0,1+Math.floor((t-5)*(path.length-1)/3+1e-8))
  const top=trace.map(v=>v.top).reverse().join(''),bottom=trace.map(v=>v.bottom).reverse().join('')
  const i=filled?Math.ceil(filled/m):0,j=filled?(filled-1)%m+1:0
  return {a,b,naive,filled,total,table,path,trace,top,bottom,i,j,values:i?choices(i,j):[],optimal:table[n]![m]!}
}
export function amplify(p:Params,t:number){
  const on=Array.from({length:8},(_,i)=>(8+i-p.start!)%8<p.marked!)
  let amp=on.map(()=>1/Math.sqrt(8))
  const step=Math.floor(t)
  for(let k=0;k<step;k++){
    const mid=amp.reduce((x,v)=>x+v,0)/8
    amp=amp.map((v,i)=>k%2?2*mid-v:on[i]?-v:v)
  }
  const mean=amp.reduce((x,v)=>x+v,0)/8
  const prob=amp.map(x=>x*x)
  const success=Math.min(1,prob.reduce((x,v,i)=>on[i]?x+v:x,0))
  return {on,amp,step,mean,prob,success}
}
export const models:Collection={
  ...delivery,...arms,
  alignment:lab({
    cue:/序列比对|全局比对|字符串对齐|序列对齐|全局对齐|needleman.?wunsch|sequence alignment|global alignment/i,
    title:['序列比对与全局对齐','Sequence alignment with Needleman–Wunsch'],
    why:['RAIN 前多了一个 T，为什么按位置比较会说 4 个字母全变了？','Add T to the front of RAIN. Why does a position-by-position comparison miss every match?'],
    controls:[pick('pair','字符串','Strings',strings.map(([a,b])=>[(a||'∅')+' / '+b,(a||'∅')+' / '+b])),
      ...['match','change','gap'].map((key,i)=>domain(ctl(key,['匹配得分','替换扣分','空位扣分'][i]!,['Match','Substitution cost','Gap cost'][i]!,0,5,i===2?1:2,.5),0,1e6))],
    compare:['gap',4,1],duration:8,
    fields:[['best','最优总分','Best score'],['straight','对头排的得分','Flush left score'],['cell','当前格得分','Current score'],['done','已填内部格','Cells filled','',0]],
    data:(p,t)=>{const a=align(p,t);return [a.total===a.filled?a.optimal:'—',a.naive,a.table[a.i]![a.j]!,a.filled]},
    inline:['best','straight','cell'],
    marks:()=>[stop('start','空串边界','Empty borders',0),stop('half','填到一半','Halfway',2.5),stop('corner','右下角','Corner',5),stop('end','回溯完','Traced back',8)],
    frame:(p,t,zh)=>{const a=align(p,t);return t<=5?a.filled+' / '+a.total:(zh?'往回走 ':'Backtrack ')+(a.trace.length-1)},
    hint:['点格子，查来自左上、上、左的 3 个分数。换空位代价，再看最优对齐有没有变化。','Pick a cell and compare diagonal, up and left. Change the gap cost and trace a best alignment.'],
    note:(p,t,zh)=>{
      const a=align(p,t)
      if(!a.total||!a.filled)return zh?'一边是空串时，另一边每多一个字母就要付 1 次空位代价。':'Against an empty string each letter costs one gap.'
      if(t<5)return (zh?'按左上、上、左依次试 ':'Diagonal, up, left give ')+a.values.map(v=>digits(v,6)).join(' / ')+(zh?'，留最大值。':'. Keep the maximum.')
      return zh?'从右下角倒着走。斜走配一对，横走或竖走留一个空位。同分时只画一条路。':'Trace back from the corner. Diagonals pair letters. Other steps add a gap. Ties show one optimum.'
    },
    assume:['固定普通英文词，整串计分。空位逐个扣分，包括首尾；平分先取斜向，再取上方。','Toy words with full-length scoring. Linear gap cost including ends. Prefer diagonal, then up on ties.'],
    caption:['表格表示两段前缀的最佳分数。点格子查看当时的选择。','Cells are optimal prefix scores. Select one to revisit that decision.'],
    math:[tex`S_{ij}=\max(S_{i-1,j-1}+s,\ S_{i-1,j}-g,\ S_{i,j-1}-g)`],
    source:'Needleman–Wunsch global alignment · Hampton, Mathematical Methods, ch. 2',
  }),
  grover:lab({
    cue:/Grover|格罗弗算法|量子搜索(?:算法)?|量子振幅放大|quantum search|amplitude amplification/i,
    title:['Grover 算法与振幅放大','Grover search and amplitude amplification'],
    why:['把标记项的振幅变号，马上测量就能认出它吗？再多做几轮一定更好吗？','Does flipping a sign make a marked item more likely right away? Do extra rounds always help?'],
    controls:[ctl('marked','标记个数','Marked boxes',1,8,1,1,'',true),ctl('start','从哪格标起','First index',0,7,2,1,'',true)],
    compare:['marked',2,1],duration:8,
    fields:[['success','测得标记的概率','Success probability','%',6],['mean','平均振幅','Mean amplitude','',6],['round','完整轮数','Full iterations','',0]],
    inline:['success','mean'],
    data:(p,t)=>{const a=amplify(p,t);return [100*a.success,a.mean,Math.floor(a.step/2)]},
    marks:()=>[stop('start','均匀起点','Uniform start',0),stop('sign','只变号','Sign flip',1),stop('one','第 1 轮','Round 1',2),
      stop('two','第 2 轮','Round 2',4),stop('three','第 3 轮','Round 3',6),stop('end','第 4 轮','Round 4',8)],
    frame:(_,t,zh)=>Math.floor(t)%2?(zh?'变号后':'After marking'):(zh?'完整轮数 ':'Full rounds ')+Math.floor(t/2),
    forecast:{at:'two',direct:true,label:'2 轮命中概率',en:'Hit after 2 rounds',unit:'%',
      scale:()=>({min:0,max:100,step:.1,start:50}),read:(p,t)=>100*amplify(p,t).success,
      explain:(_,__,zh)=>zh?'变号不改振幅的平方。绕平均值反射才会重新分配概率，重复太多还会转回来。':'A sign flip preserves squares. Reflection about the mean redistributes probability. Too many rounds can overshoot.'},
    given:(p,zh)=>zh?'8 格等幅开始，标记 '+p.marked+' 格。每轮先给标记变号，再把所有振幅绕均值反射。':'Eight equal amplitudes, '+p.marked+' marked. Flip marked signs and reflect all amplitudes about their mean per round.',
    hint:['点格子改变标记起点。对照变号前后、反射后，以及多做一轮的读数。','Choose the first marked slot. Compare a flip, reflection, and an extra round.'],
    note:(_,t,zh)=>Math.floor(t)%2?(zh?'负号会影响下一步的干涉。单看这一步，概率没变。':'The sign affects the next interference step. Probabilities are unchanged so far.'):
      (zh?'每次只读到一个编号。下排方块的填充高度表示每格概率，上面是有正负的振幅。':'One measurement returns one index. Lower fills show probability. The upper bars are signed amplitudes.'),
    assume:['8 格理想实振幅，按编号循环连续标记。无噪声，无中途测量。显示概率分布，不模拟读出所有结果。','Eight ideal real amplitudes. Consecutive marks wrap around. No noise or intermediate measurement. The display shows a distribution.'],
    caption:['菱形表示目标。虚线是平均振幅。下方每格全高代表 100%。','Diamonds mark targets. Dashed mean amplitude. A full lower box means 100%.'],
    math:[tex`a'_j=2\bar a-a_j`,tex`P(j)=|a_j|^2`],
    source:'IBM Quantum Learning · Grover’s algorithm and amplitude amplification',
  }),
}
