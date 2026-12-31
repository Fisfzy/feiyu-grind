import {domain} from '../physics/controls.js'
import type {Collection} from './definitions.js'
import {ctl,lab,type Params,pick,stop} from './lab-kit.js'

// 列是前一项，行是后一项。4 个 token 的查表例子，矩阵从 0 开始。
// 全量梯度 G 是各次 one-hot 输入上的 (softmax−正确答案) 的平均。
// 首步 B=0，故 dA=0，dB=GAᵀ。在这一步取 α=r。
export const trainingText=[0,1,2,1,3] as const
export function adaptStep(p:Params,t:number){
  const mode=p.mode!,rank=p.rank!,low=mode===2,mask=mode?[false,false,true,true]:[true,true,true,true]
  const stage=Math.floor(t/2),count=mode?2:4
  const vec=[0,1,2,3]
  const g=vec.map(i=>vec.map(j=>mask.reduce((v,use,k)=>v+(use&&trainingText[k]===j?(.25-Number(trainingText[k+1]===i))/count:0),0)))
  const A=[[1,1,0,0],[0,0,1,1],[1,-1,0,0],[0,0,1,-1]].slice(0,rank)
  const B=g.map(row=>A.map(a=>-p.rate!*row.reduce((s,v,j)=>s+v*a[j]!,0)))
  const update=g.map((row,i)=>row.map((v,j)=>low?A.reduce((s,a,k)=>s+a[j]!*B[i]![k]!,0):-p.rate!*v))
  const matrix=stage>=2?update:g.map(row=>row.map(()=>0))
  const distribution=vec.map(j=>{
    const col=matrix.map(r=>r[j]!),m=Math.max(...col),e=col.map(x=>Math.exp(x-m))
    return e.map(x=>x/e.reduce((s,y)=>s+y,0))
  })
  const loss=-mask.reduce((s,v,k)=>v?s+Math.log(distribution[trainingText[k]!]![trainingText[k+1]!]!):s,0)/count
  return {mask,count,low,stage,A,B,g,update,matrix,loss,params:low?8*rank:16,distribution,prob:distribution[p.from!]![p.to!]!}
}
// 固定纸上场景。数值运算与结果回传分开，错误时从不拿隐藏的真值补答案。
export function toolLoop(p:Params,t:number){
  const stage=Math.floor(t),limit=p.budget!,attempts=Math.min(limit,Math.ceil(stage/2),p.fail!+1)
  const done=Math.min(attempts,Math.floor(stage/2)),ok=done>p.fail!
  const stop=stage>2*done&&(ok||done===limit)
  const list=[0,...Array.from({length:attempts},(_,i)=>[1,...(i<done?[i<p.fail!?2:3]:[])]).flat(),...(stop?[ok?4:5]:[])]
  return {attempts,done,ok,stop,list,result:ok?p.packs!*p.units!:null}
}
export const training:Collection={
  adapt:lab({
    cue:/预训练|微调(?:模型|大语言模型|大模型|参数)|(?:模型|指令|全参|低秩|大语言模型)微调|^(?:讲讲)?微调(?:怎么回事)?$|低秩适配|\blora\b|\bsft\b|fine[ -]?tuning|pre[ -]?train(?:ing)?\b|agent.{0,6}(?:工具|循环|tool)|工具(?:调用|循环)|tool[- ](?:calling|use|loop)/i,
    title:['预训练、指令微调、LoRA 和工具调用','Pretraining, fine-tuning, LoRA and tool calling'],
    why:['只拿回答部分做一次更新，没拿来训练的 A → D 也会变吗？','Can one answer-only update change A → D, even though that pair never appeared?'],
    controls:[pick('mode','示例','Example',[['预训练','Pretrain'],['回答微调','Answer SFT'],['LoRA','LoRA'],['工具循环','Tool loop']],2),
      pick('from','前一个 token','Input',['A','B','C','D'].map(x=>[x,x])),
      pick('to','下一个 token','Next',['A','B','C','D'].map(x=>[x,x]),3),
      domain(ctl('rate','步长 η','Step η',0,4,2,.1),0,100),ctl('rank','LoRA 秩上限','LoRA rank cap',1,4,1,1,'',true),
      domain(ctl('packs','每次取几包','Packs',1,30,7,1,'',true),0,1000000),domain(ctl('units','每包几件','Units per pack',1,30,8,1,'',true),0,1000000),
      ctl('fail','开头失败次数','Initial failures',0,2,1,1,'',true),ctl('budget','最多调用次数','Call budget',1,2,2,1,'',true)],
    duration:6,compare:p=>p.mode===3?{...p,budget:p.budget===2?1:2}:{...p,mode:p.mode===1?2:1},
    fields:[['prob','所选转移概率','Selected probability','%',5],['loss','平均交叉熵','Mean cross entropy','nat',5],
      ['weights','可调参数','Trainable parameters','',0],['calls','已发请求','Calls sent','',0],['answer','工具已返回数值','Returned value','',0]],
    inline:['prob','weights','answer'],
    data:(p,t)=>{
      if(p.mode===3){const b=toolLoop(p,t);return ['—','—','—',b.attempts,b.result??'—']}
      const a=adaptStep(p,t);return [100*a.prob,a.loss,a.params,'—','—']
    },
    marks:p=>p.mode===3?[stop('start','提问','Question',0),stop('call','发请求','Request',1),stop('reply','第一次返回','First response',2),
      ...(p.budget===2&&p.fail?[stop('retry','重试','Retry',3),stop('second','第二次返回','Second response',4)]:[]),
      stop('end','停止','Stop',6)]:[stop('start','标训练位置','Mark targets',0),stop('grad','算梯度','Gradient',2),stop('apply','更新一次','One step',4),stop('end','再读概率','Read probabilities',6)],
    hint:['切换训练位置和更新方式，点矩阵读概率。工具模式只传回结果，调失败次数看何时停止。','Change loss positions and update rules. Select a cell for probabilities. In tool mode vary failures and retries.'],
    note:(p,t,zh)=>{
      if(p.mode===3){
        const b=toolLoop(p,t)
        return b.stop&&!b.ok?(zh?'没有拿到数值，停下来说明原因。不能把请求当成结果。':'No value returned. Report the failure and stop.'):
          (zh?'工具把结果送回这一次对话。这个循环不更新权重。':'The result goes into this conversation. The loop leaves the weights alone.')
      }
      return p.mode===2?(zh?'秩 1 的第一行是 (1, 1, 0, 0)。A 和 B 共用同一个改动，B 后面接 D 的练习也影响了 A。调高秩试试。':'At rank 1, (1, 1, 0, 0) ties A to B. Training B → D also affects A. Try a higher rank.'):
        (p.mode?(zh?'只计 B、D 这两个回答位置的误差。输入 A 对应的列没有梯度。':'Only the two answer targets B and D count. Input A gets no gradient.'):
          (zh?'4 个后继都算进误差。输入 B 有两种后继，误差要合在一起。':'All four targets count. Input B contributes through two different successors.'))
    },
    assume:['自造 4 × 4 单步算例，初值 0，one-hot 输入，平均损失。LoRA 用固定起始矩阵和零初值 B，缩放 1。工具只模拟包数乘件数，无外部请求。','Synthetic zero 4 × 4 table, one-hot inputs and mean loss. LoRA starts with fixed A, zero B and scale one. Tool calls simulate multiplication locally.'],
    caption:['课堂算例，只算 1 次更新。工具循环最多请求 2 次。','One paper update. The separate tool loop allows at most two calls.'],
    source:'Hu et al. 2021 LoRA · TRL SFTTrainer · Yao et al. 2022 ReAct',
  }),
}
