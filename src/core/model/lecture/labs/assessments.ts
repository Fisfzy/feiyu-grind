import {digits,domain} from '../physics/controls.js'
import {protocols} from './assessments-proof.js'
import {signals} from './assessments-signal.js'
import type {Collection} from './definitions.js'
import {ctl,lab,type Params,pick,stop,tex} from './lab-kit.js'
import {draws} from './statistics.js'

export function cosine(a:readonly number[],b:readonly number[]){
  const norm=Math.hypot(...a)*Math.hypot(...b)
  return norm?Math.min(1,a.reduce((v,x,i)=>v+x*b[i]!,0)/norm):null
}
// 每列是一位历史读者。新来的读者看过频道 A，可继续收到 B 或 C 的新文章。
export const readers=[[1,1,1,1,0,0],[1,1,1,0,1,0],[0,0,0,1,1,1]] as const
export function feed(p:Params,t:number){
  const next=draws(p.seed!),history=[0],n=Math.floor(t*p.turns!/8+1e-9)
  const score=(j:number)=>history.reduce((s,i)=>s+cosine(readers[i]!,readers[j]!)!,0)/history.length
  const rows=Array.from({length:n},(_,i)=>{
    const b=score(1),c=score(2),chosen=i===0&&p.offer?2:b>=c?1:2,u=next()
    const hit=u<(chosen===1?p.b!:p.c!)/100
    if(hit)history.push(chosen)
    return {chosen,u,hit,b,c}
  })
  const shown=rows.filter(v=>v.chosen===2).length
  return {rows,n,b:score(1),c:score(2),shown,clicks:history.length-1,clicked:history.filter(i=>i===2).length}
}
// 14 段独立双词语料。词向量只看原始左邻频次，不含平滑时的伪计数。
export const totals=[[3,1,0],[2,2,1],[0,1,4]] as const
export function pairLanguage(p:Params,t:number){
  const r=p.prev!,c=p.next!,α=p.alpha!,row=totals[r]!,sum=row.reduce((u:number,v)=>u+v,0)
  const ps=row.map(v=>(v+α)/(sum+3*α))
  const vectors=[0,1,2].map(j=>totals.map(v=>v[j]!)),a=vectors[0]!,b=vectors[c]!
  const size=Math.floor(t/2),parts=b.map((x,j)=>j<size?x*a[j]!:0),partial=parts.reduce((s,x)=>s+x,0)
  return {r,c,row,sum,ps,a,b,parts,partial,count:row[c]!,conditional:ps[c]!,sim:cosine(a,b)!,size}
}
export const models:Collection={
  ...protocols,...signals,
  recommender:lab({
    cue:/协同过滤|推荐系统|推荐算法|推荐反馈循环|信息茧房|collaborative filtering|recommend(?:er|ation) systems?|recommendation feedback/i,
    title:['协同过滤与推荐反馈循环','Collaborative filtering and recommender systems'],
    why:['如果从来没推过 C，能从 0 次点击看出他不喜欢 C 吗？','If C was never shown, do zero clicks tell us whether the reader likes it?'],
    controls:[pick('offer','第一轮','First impression',[['按排名','Top ranked'],['先展示 C','Show C first']]),
      ctl('b','看见 B 后点击率','B click chance',0,100,40,1,'%'),ctl('c','看见 C 后点击率','C click chance',0,100,80,1,'%'),
      domain(ctl('turns','展示轮数','Rounds',2,12,8,1,'',true),1,100),domain(ctl('seed','种子','Seed',1,99,17,1,'',true),0,4294967295)],
    compare:['offer',1,0],duration:8,
    fields:[['shown','C 展示次数','C impressions','',0],['clicked','C 点击次数','C clicks','',0],
      ['clicks','全部新增点击','All new clicks','',0],['scoreB','B 排名分','B score','',6],['scoreC','C 排名分','C score','',6]],
    inline:['shown','clicked','scoreB','scoreC'],
    data:(p,t)=>{const a=feed(p,t);return [a.shown,a.clicked,a.clicks,a.b,a.c]},
    marks:p=>[stop('start','看过 A','Read A',0),...(p.turns!>1?[stop('first','第一次展示','First impression',8/p.turns!)]:[]),stop('end','最后一轮','End',8)],
    frame:(p,t)=>feed(p,t).n+' / '+p.turns,
    hint:['改变首轮展示，保持偏好和种子不变。对照每次展示、点击和下一轮排名。','Change the first impression. Keep preferences and seed fixed. Compare exposures, clicks and the next ranking.'],
    note:(p,t,zh)=>{
      const a=feed(p,t),last=a.rows.at(-1)
      if(!last)return zh?'表里每列是一位老读者。新读者只点过 A，先算 A 和 B、C 两行各有多像。':'Each column is a previous reader. The new reader clicked A. Compare A with rows B and C.'
      const fact=(last.chosen===1?'B':'C')+' · '+digits(last.u,4)+(last.hit?' < ':' ≥ ')+digits((last.chosen===1?p.b!:p.c!)/100)+'　'
      return fact+(last.hit?(zh?'这次点击会进入后续排名。':'Click added to ranking history.'):(zh?'看见了，没点。未展示的频道没有新信息。':'No click. No evidence on the unseen channel.'))
    },
    assume:['自造 6 人二值记录。每轮推荐 B 或 C 的新文章，按已经点过的频道取余弦相似度均值，重复点击重复计入。同分取 B。点击概率固定。','Six synthetic binary histories. Offer fresh items in B or C by mean cosine to earlier clicks, with repeats and ties to B. Fixed click probabilities.'],
    caption:['只换首轮展示的策略。每轮使用相同种子序列中的一次抽样。','Policies differ only on round one. Shared seeded draws by round.'],
    math:[tex`s(j)=\frac1{|H|}\sum_{i\in H}\frac{x_i\cdot x_j}{\|x_i\|\|x_j\|}`],
    source:'Carleton College collaborative filtering · Chaney, Stewart and Engelhardt 2018, Algorithmic Confounding',
  }),
  wordpairs:lab({
    cue:/^(?:词向量|word vectors?)$|二元语言模型|二元语法|词向量.{0,5}(?:共现|上下文|相似度)|共现(?:矩阵|向量)|词频向量|加一平滑|\bn.?grams?\b|n.?(?:gram模型|元语言模型)|bigram|word co.occurrence|add.one smoothing|count.based word vectors?/i,
    title:['n-gram 与共现词向量','n-gram and count-based word vectors'],
    why:['短语在小语料里 1 次都没出现，下一次出现的概率就只能是 0 吗？','If a phrase never appeared in a small corpus, must its next probability be zero?'],
    controls:[pick('prev','前词','Previous',[['读','read'],['借','borrow'],['折','fold']]),
      pick('next','后词','Next',[['书','book'],['报','paper'],['地图','map']],2),
      domain(ctl('alpha','每格伪计数','Pseudo-count',0,2,0,.1),0,1e7)],
    duration:6,compare:['alpha',1,0],
    fields:[['prob','后词条件概率','Conditional probability','%',6],['count','语料中的次数','Observed count','',0],
      ['total','前词出现次数','Context total','',0],['dot','累积点积','Partial dot product','',0],['similar','与“书”的余弦','Cosine to book','',6]],
    data:(p,t)=>{const a=pairLanguage(p,t);return [a.conditional*100,a.count,a.sum,a.partial,t>=6?a.sim:'—']},
    inline:['prob','dot','similar'],
    marks:()=>[stop('start','读出一行','Select row',0),stop('one','第一维','First coordinate',2),stop('two','第二维','Second coordinate',4),stop('end','归一化','Normalize',6)],
    frame:(_,t,zh)=> (zh?'点积 ':'Dot ')+Math.floor(t/2)+' / 3',
    hint:['点一个格子选词对。沿行读下一个词的概率，再沿列比较两个词常出现在什么地方。','Pick a pair. Read across for a conditional probability, then down for word contexts.'],
    note:(p,_t,zh)=>!p.alpha?(zh?'没见过时，直接用次数相除会给出 0。小样本的 0 次不能证明这句话不可能。':'Raw counts give zero to unseen pairs. That is a property of this sample.'):
      (zh?'每个候选都加相同的伪计数，分母也得加 3 份。下面的词向量仍然用原始次数。':'Add the same pseudo-count to all three candidates, including three shares in the denominator. Word vectors still use observed counts.'),
    assume:['14 条自造双词短语，后词只有 3 种。bigram 行内平滑。列向量是左邻计数，余弦只描述这份语料里的搭配。','Fourteen invented bigrams with three possible endings. Smooth within rows. Cosines use left-context counts in this corpus.'],
    caption:['表格是原始次数。上色的一行给概率，一列给词向量。','Raw counts. Highlighted row for prediction and column for the vector.'],
    math:[tex`P(v\mid u)=\frac{C(u,v)+\alpha}{C(u)+3\alpha}`,tex`\cos(x,y)=\frac{x^\top y}{\|x\|\|y\|}`],
    source:'Jurafsky & Martin, Speech and Language Processing · n-gram models and vector semantics',
  }),
}
