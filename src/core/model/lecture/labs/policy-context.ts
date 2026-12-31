import type {Collection} from './definitions.js'
import {ctl,lab,type Params,pick,tex,type Text} from './lab-kit.js'
import {completion,film,type Page} from './step-film.js'

const weights=[4,3,2,1]
export function filterTokens(p:Params){
  const kept=weights.slice(0,p.topk),total=kept.reduce((x,y)=>x+y,0)
  let sum=0,n=0
  for(const v of kept){
    sum+=v;n++
    if(sum>=p.topp!*total)break
  }
  const probabilities=weights.map((v,i)=>i<n?v/sum:0)
  let upper=0,token=n-1
  for(let i=0;i<n;i++){
    upper+=weights[i]!
    if(upper>p.draw!*sum){token=i;break}
  }
  return {n,probabilities,token,initial:weights.map(v=>v/10),kOnly:weights.map((v,j)=>j<p.topk!?v/total:0)}
}
export function contextSteps(p:Params){
  const r=filterTokens(p),n=p.length!,capacity=p.window!
  const rows:(Page&{index:number;used:number;work:number;reset:boolean;past:number;generated:boolean})[]=[]
  let work=0
  function step(index:number,used:number,past:number,line:Text,mark?:Page['mark']){
    rows.push({index,used,past,work,generated:index===3,reset:index===4,line,...(mark?{mark}:{})})
  }
  step(0,0,0,['只统计每层对多少个 token 计算了 K 和 V。','Count token positions whose K and V are computed per layer.'])
  for(let j=1;j<=n;j++){
    work+=p.cache?1:j
    step(1,j,p.cache?j-1:0,p.cache?['复用当前前缀，只有新位置要计算这对向量。','Reuse this prefix. Only the new position needs fresh K and V.']:
      ['没有缓存，每一步都重新计算整个前缀。','With no cache each step recomputes the prefix.'],j===n?['prefix','当前前缀','Prefix']:undefined)
  }
  if(n<capacity){
    step(2,n,p.cache?n-1:0,['先按 top-k 留下最靠前的候选，重新归一化。','Keep the leading top-k candidates and renormalize.'],['short','按 k 截取','Top-k'])
    step(3,n,p.cache?n-1:0,[(zhToken(r.token))+' 被抽中。只在剩余候选内取累计够 top-p 的最短前缀，再归一化。',
      'Sample '+('ABCD'[r.token])+'. Keep the shortest remaining prefix reaching top-p and renormalize.'],['draw','抽取','Sample'])
  }else{
    step(2,n,p.cache?n-1:0,['已用满窗口。本例不自动删开头，不能再放入新 token。','Window full. No automatic eviction here. No new token fits.'],['full','窗口已满','Window full'])
  }
  if(!p.separate)return rows
  work=1
  step(4,1,0,['另开独立会话，只送入 1 个新 token。上一次的 K 和 V 没有带来。','Start an independent session with one new token. No earlier K or V entries carry over.'],completion('另一会话','New session'))
  return rows
}
const zhToken=(index:number)=>'候选 '+('ABCD'[index])
export const kvFilm=film(contextSteps)
export const caching:Collection={
  kvreuse:lab({
    inline:['work','reused','sample'],
    title:['KV cache、上下文与 top-k / top-p','KV cache and top-k / top-p sampling'],
    cue:/\bKV[ -]?cache\b|KV 缓存|键值缓存|上下文(?:长度|窗口)|^top[- ][kp]$|top[- ]?[kp]\s*采样|top[- ]?[kp] sampling|nucleus sampling|context window/i,
    why:['复用前缀省了计算，另开会话后这些词也会跟过去吗？','Does reusing prefix computations carry words into a separate session?'],
    controls:[ctl('length','前缀长度','Prefix length',1,8,4,1,'token',true),ctl('window','窗口','Window',1,8,6,1,'token',true),
      pick('cache','复用','Cache',[['关','Off'],['开','On']],1),ctl('topk','top-k','top-k',1,4,3,1,'',true),
      ctl('topp','top-p','top-p',.000001,1,.7,.025),ctl('draw','抽样位置','Draw',0,.999999,.62,.01),
      pick('separate','结尾','End',[['留在本次','Stay'],['另开会话','New session']])],
    constraints:(p,zh)=>p.length!>p.window!?[zh?'前缀放不进当前窗口。本例保留每个 token，请缩短前缀或加大窗口。':'The prefix must fit the context window. This example does not discard tokens.']:[],
    ...kvFilm.clock,compare:['cache',0,1],
    fields:[['work','累计计算位置','Computed positions'],['reused','最近输入复用','Reused at last input'],['sample','本次抽中','Sample']],
    data:(p,t)=>{const a=kvFilm.at(p,t).now;return [a.work,a.past,a.index===3?'ABCD'[filterTokens(p).token]!:'—']},
    hint:['点前缀格设置长度。窗口留出空位后，改 top-k 和 top-p，比较保留的词。','Tap slots for prefix length. Leave room in the window and vary top-k and top-p.'],
    assume:['最多 8 格，逐个输入，单层。只数 K、V 投影位置，未计注意力。固定概率 40%、30%、20%、10%，先 k 后 p。两次会话独立。','Up to eight positions, fed one at a time. One layer. K/V positions only, not attention costs. Fixed weights 4,3,2,1. Top-k then top-p. Independent sessions.'],
    source:'Hugging Face Transformers, Cache explanation and GenerationConfig.',
    math:[tex`1+\cdots+n=\tfrac12 n(n+1)`],
  }),
}
