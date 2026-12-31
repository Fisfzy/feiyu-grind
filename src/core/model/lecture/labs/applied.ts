import {domain} from '../physics/controls.js'
import {regulation} from './applied-control.js'
import {analysis} from './applied-inference.js'
import type {Collection} from './definitions.js'
import {ctl,lab,type Params,pick,stop,tex} from './lab-kit.js'

export type Tree={name:string;size:number;children?:[Tree,Tree]}
export const letters=['A','B','C','D']
export function mergeCodes(p:Params,t:number){
  const leaves=letters.map(name=>({name,size:p[name.toLowerCase()]!})).filter(a=>a.size>0)
  const forest:Tree[]=leaves.slice(),merges:Tree[]=[]
  const sum=leaves.reduce((n,v)=>n+v.size,0),codes:Record<string,string>={}
  const entropy=-leaves.reduce((h,v)=>h+v.size/sum*Math.log2(v.size/sum),0)
  const order=(a:Tree,b:Tree)=>a.size-b.size||(a.name<b.name?-1:1)
  forest.sort(order)
  const states=[forest.slice()]
  while(forest.length>1){
    const x=forest.shift()!,y=forest.shift()!
    const parent:Tree={name:x.name+y.name,size:x.size+y.size,children:[x,y]}
    merges.push(parent);forest.push(parent);forest.sort(order)
    states.push(forest.slice())
  }
  function encode(v:Tree,word:string){
    if(!v.children)codes[v.name]=word||'0'
    else v.children.forEach((c,i)=>encode(c,word+i))
  }
  if(forest[0])encode(forest[0],'')
  const bits=leaves.reduce((n,v)=>n+codes[v.name]!.length*v.size,0)
  const step=Math.floor(t*merges.length/6+1e-10)
  const overhead=p.header!,packed=bits+overhead,raw=2*sum
  return {sum,leaves,states,step,merges,codes,bits,entropy,raw,packed,tree:states[step]!,average:sum?bits/sum:0}
}

export function game(p:Params,t:number){
  const match=!!p.match,bonus=p.bonus!,x=p.row!,y=p.col!
  const cells=match?[[bonus,-bonus],[-1,1],[-1,1],[1,-1]]:[[3,3],[0,5],[5,0],[1,1]]
  const probs=[x*y,x*(1-y),(1-x)*y,(1-x)*(1-y)]
  const pay=(i:number)=>cells.reduce((s,row,j)=>s+probs[j]!*row[i]!,0)
  const moveRow=[0,2].map(j=>y*cells[j]![0]!+(1-y)*cells[j+1]![0]!)
  const moveCol=[0,1].map(j=>x*cells[j]![1]!+(1-x)*cells[j+2]![1]!)
  const pa=pay(0),pb=pay(1),da=Math.max(0,Math.max(...moveRow)-pa),db=Math.max(0,Math.max(...moveCol)-pb)
  const eq=match?2/(bonus+3):0
  const best=Math.max(...cells.map(c=>c[0]!+c[1]!))
  return {x,y,match,cells,probs,moveRow,moveCol,pa,pb,da,db,eq,best,phase:t>=6?3:t>=4?2:t>=2?1:0}
}
const count=(key:string,v:number)=>domain(ctl(key,key.toUpperCase(),key.toUpperCase(),0,24,v,1,'',true),0,1e8)
export const models:Collection={
  huffman:lab({
    cue:/信息熵|香农熵|(?:哈夫曼|霍夫曼|赫夫曼)(?:编码|树|码)?|前缀码|Huffman|Shannon entropy|information entropy|prefix code/i,
    title:['信息熵与霍夫曼编码','Information entropy and Huffman coding'],
    why:['最常见的符号只用 1 位，整个文件就一定更小吗？','If the most frequent symbol needs just 1 bit, must the file shrink?'],
    controls:[count('a',8),count('b',4),count('c',2),count('d',2),
      domain(ctl('header','码表等开销','Codebook overhead',0,64,16,1,'bit',true),0,1e9)],
    constraints:(p,zh)=>p.a!+p.b!+p.c!+p.d!?[]:[zh?'样本为空，至少一个符号需要出现 1 次。':'An empty sample has no empirical distribution'],
    duration:6,compare:p=>p.a!+p.b!+p.c!+p.d!?{...p,header:p.header?0:16}:{...p,a:8},primary:'a',
    fields:[['bits','编码后总长','With header','bit',0],['raw','原定长','Fixed length','bit',0],['payload','码字共用','Payload','bit',0],['entropy','信息熵','Entropy','bit',5],['mean','平均码长','Mean length','bit',5]],
    data:(p,t)=>{const a=mergeCodes(p,t);return a.sum?[t===6?a.packed:'—',a.raw,t===6?a.bits:'—',a.entropy,t===6?a.average:'—']:['—',0,'—','—','—']},
    marks:p=>{const a=mergeCodes(p,0);return[stop('start','原频数','Counts',0),
      ...a.merges.slice(0,-1).map((v,i)=>stop('join'+i,'并成 '+v.size,'Merge to '+v.size,6*(i+1)/a.merges.length)),stop('end','读码字','Read codes',6)]},
    hint:['点一个符号增加它的次数。每步合并最轻的两棵树。最后改码表开销，比较总长。','Tap a symbol to increase its count. Merge the two lightest trees at each step. Change overhead and compare lengths.'],
    note:(p,t,zh)=>!mergeCodes(p,t).sum?(zh?'至少给一个符号正次数。':'Use at least one positive count.'):
      (zh?'沿树从根读到叶，左记 0，右记 1。次数乘码长再相加，只算出了正文。':'Read root to leaf, left 0 and right 1. Counts times lengths add up to the payload only.'),
    assume:['原格式每符号 2 位。只编码出现过的符号，只有一种时约定用 0。同权按名字选。码表等开销单列，不做字节对齐。','Original 2 bits per symbol. Encode observed symbols, using 0 for a singleton. Break ties by name. Explicit overhead, no byte padding.'],
    math:[tex`H=-\sum_i p_i\log_2 p_i`,tex`B=\sum_i n_i\ell_i+B_0`],
    source:'MIT 6.02 · Chapter 3, Compression Algorithms',inline:['raw','bits','payload','entropy','mean'],
  }),
  bestreply:lab({
    cue:/囚徒困境|纳什均衡|混合策略|博弈论|猜硬币博弈|Nash equilibr|game theory|prisoner.?s? dilemma|mixed strateg|matching pennies/i,
    title:['囚徒困境与混合策略','Prisoner’s dilemma and mixed strategies'],
    why:['两个人都不能靠自己改招多拿分，他们的总分就最高吗？','Neither player can gain by switching alone. Is their total as high as possible?'],
    controls:[pick('match','博弈','Game',[['囚徒困境','Prisoner’s dilemma'],['猜硬币','Matching pennies']]),
      ctl('row','甲选第一行的概率','First row probability',0,1,0,.01),ctl('col','乙选第一列的概率','First column probability',0,1,0,.01),
      domain(ctl('bonus','双正面时甲得分','Row payoff on HH',0,8,1,.1),0,1e6)],
    duration:6,compare:['match',0,1],inline:['gain','row','column','total','best','eq'],
    fields:[['gain','单方最多多得','Largest unilateral gain','',7],['row','甲期望','Row payoff','',6],['column','乙期望','Column payoff','',6],['total','合计','Combined','',6],['best','最高合计','Best total','',6],['eq','均衡时各选第一项的概率','Equilibrium first probability','',8]],
    data:(p,t)=>{const a=game(p,t);return[a.phase===3?Math.max(a.da,a.db):'—',a.pa,a.pb,a.pa+a.pb,a.best,a.phase===3?a.eq:'—']},
    marks:()=>[stop('start','当前搭配','Current play',0),stop('row','甲单独改','Row switches',2),stop('col','乙单独改','Column switches',4),stop('end','各自能多得','Gains',6)],
    hint:['点格子换双方的选择。拖两条概率尺试混合策略，再看谁单独换招能得更多。','Tap a cell or drag the two probability scales. Check which player can gain by switching alone.'],
    note:(p,_t,zh)=>p.match?(zh?'两人得分相反。混合策略均衡要让对方换成任一纯策略都一样合算。':'Payoffs cancel. At the mixed equilibrium each side makes the other indifferent.'):
      (zh?'固定对方的选择，只算自己改变能多拿多少。总分高低要另算。':'Hold the opponent fixed and check what switching gains. Total payoff is a separate comparison.'),
    assume:['同时独立选招，只玩一次。格子内先甲后乙，收益单位为分。猜硬币模式双正面奖金可调，其余得失 1 分。','Independent simultaneous choices, one round. Row points first. In matching pennies only the HH prize varies.'],
    math:[tex`u_A=p^{\mathsf T}Aq`,tex`\Delta_A=\max_i(Aq)_i-u_A`],
    source:'Stanford · Game Theory Refresher 3.2 · Levin, Solution Concepts',
  }),
  ...regulation,
  ...analysis,
}
