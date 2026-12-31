import type {Collection} from './definitions.js'
import {ctl,lab,type Params,type Text} from './lab-kit.js'
import {completion,film,ints,type Page} from './step-film.js'

export const words=(zh:boolean)=>zh?['周一','图书馆','开门','9 点','周二','图书馆','开门','10 点']:['Mon','Library','Opens','9 am','Tue','Library','Opens','10 am']
// Exactly eight word units. A retrieved substring has to include the four Tuesday units together.
export function lookup(p:Params){
  const width=p.chunk!,parts=ints(Math.ceil(8/width)).map(i=>{
    const indexes=ints(Math.min(8-i*width,width),i*width)
    const score=new Set(indexes.map(j=>words(true)[j]!).filter(w=>words(true).slice(4,7).includes(w))).size
    return {indexes,score,i}
  })
  const sorted=[...parts].sort((a,b)=>b.score-a.score||a.i-b.i)
  const top=sorted.slice(0,p.top),indices=top.flatMap(group=>group.indexes),visible=indices.slice(0,p.budget)
  const all=(x:number[])=>x.join(',').includes('4,5,6,7')
  return {parts,sorted,top,indices,visible,found:all(indices),complete:all(visible)}
}
export const retrievalFilm=film(p=>{
  const a=lookup(p)
  const steps:Text[]=[
    ['问题是周二图书馆几点开门。资料中有两天，不能把时间串起来。','When does the library open on Tuesday? The source contains two days.'],
    ['按固定字词数切块。短块可能把日期和钟点拆开。','Use fixed-size word chunks. A boundary may separate a day from its time.'],
    ['数每块命中了几个不同的查询词。同分时先取靠前的。','Count distinct query words per chunk. Earlier blocks win ties.'],
    a.found?['选出的片段中有连续的周二记录。还要看能放入多少。','The selected chunks contain the whole Tuesday record. Now check the budget.']:
      ['原文有这条记录，但检索结果没有完整带回。','The source has the record. The retrieved chunks lack a complete match.'],
    a.complete?['周二、图书馆、开门、10 点都在。这里只核对依据，不预测生成结果。','The full Tuesday record with ten am is present. This checks evidence, not generated answers.']:
      a.found?['检索带回来了，放入上下文时却截掉了一部分。','Retrieval succeeded. A piece was lost when fitting the context.']:
        ['当前上下文缺少完整依据，不能沿用周一的时间。','The context lacks the full record. Do not reuse Monday’s time.'],
  ]
  return steps.map((line,i):Page&{i:number}=>({line,i,...(i===4?{mark:completion('放入上下文','In context')}:i===3?{mark:['hit','取回','Retrieved']}:i===2?{mark:['score','打分','Score']}:{} )}))
})
export const language:Collection={
  retrieval:lab({
    inline:['evidence','slots'],
    title:['RAG 切块、检索与上下文','RAG retrieval and context budget'],
    cue:/\bRAG\b|检索增强生成|检索增强问答|文档切块|知识库检索|retrieval[- ]augmented generation|document chunking/i,
    why:['原文写清了周二几点开门，放到回答前的那几格里还看得见吗？','Will Tuesday’s opening time survive both retrieval and the context limit?'],
    controls:[ctl('chunk','每块字词数','Units per chunk',1,8,3,1,'',true),ctl('top','最多取几块','Top chunks',1,8,1,1,'',true),
      ctl('budget','上下文能放几格','Context slots',1,8,4,1,'',true)],
    ...retrievalFilm.clock,compare:['chunk',3,4],
    fields:[['evidence','连续的周二记录','Tuesday evidence'],['slots','放入的格数','Included'],['count','块数','Chunks']],
    data:(p,t,z)=>{const a=lookup(p);return [t<3?'—':(t>=4?a.complete:a.found)?z?'齐全':'Complete':z?'不全':'Partial',t>=4?a.visible.length:0,a.parts.length]},
    hint:['点原文的第几格，就按几格切。再改上下文容量，看丢在哪一步。','Tap the source row to set chunk length. Then change the budget. Find where the evidence disappears.'],
    assume:['8 个自编字词单元，不重叠。按相异查询词命中数排名，按取回次序拼接。只查连续证据，不调用模型。','Eight made-up units. Non-overlapping chunks ranked by distinct query matches, joined in rank order. Contiguous evidence only. No model.'],
    source:'Lewis et al., Retrieval-Augmented Generation (2020). Illustrative lexical ranker, not the paper’s learned retriever.',
  }),
}
