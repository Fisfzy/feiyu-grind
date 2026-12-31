import type { Collection } from './definitions.js'
import type { Params } from './lab-kit.js'
import { clamp,ctl,lab,pick,stop } from './lab-kit.js'

export function attachment(p:Params,t:number){
  const noun=p.attach===1,join=clamp(t/2),reveal=clamp((t-2)/2)
  return {noun,join,reveal,target:noun?'a guide':'saw',
    paraphrase:noun?'The guide had binoculars.':'I used binoculars.',
    gloss:noun?'我看见了一位带着望远镜的向导。':'我用望远镜看见了一位向导。'}
}
export const dial=(min:number)=>'08:'+String(min).padStart(2,'0')
export function reading(p:Params,t:number){
  const start=3,end=p.put!,bell=p.bell!,now=clamp(t/6)*12
  const relation:'edge'|'before'|'after'|'inside'=bell===start||bell===end?'edge':bell<start?'before':bell>end?'after':'inside'
  return {start,end,bell,now,relation,seen:now>=bell,read:clamp(now-start,0,end-start)}
}
export function wording(p:Params,t:number,zh:boolean){
  const r=reading(p,t)
  if(!r.seen)return zh?'铃还没响':'The phone has not rung yet'
  switch(r.relation){
    case 'before':return zh?'铃响时还没开始读':'The call came before the reading.'
    case 'after':return zh?'铃响时已经读完这一段':'The call came after the reading.'
    case 'edge':return zh?'同一分钟里，先后还分不清':'Same minute. The order is unclear.'
    case 'inside':return zh?'铃响时我正在读书':'I was reading when the phone rang.'
  }
}
export function wordParts(p:Params,t:number){
  const reverse=p.first===0,level=t>=4?2:t>=2?1:0
  const prefix=reverse?'unlock':'lockable'
  return {reverse,level,bits:['un','lock','able'],inner:reverse?[0,1] as const:[1,2] as const,
    intermediate:prefix,form:level===0?'lock':level===1?prefix:'unlockable',
    meaning:reverse?'can be unlocked':'cannot be locked',zh:reverse?'能解锁的':'锁不上的',
    stage:reverse?'解锁':'可上锁的',en:reverse?'undo a lock':'able to be locked'}
}

export const models:Collection={
  attachment:lab({
    title:['介词短语的修饰对象','Prepositional phrase attachment'],
    cue:/介词短语|英语.{0,8}介词附着|prepositional phrases?|pp attachment|saw (?:a|the) guide with binoculars/i,
    why:['I saw a guide with binoculars. 望远镜在谁手里？','I saw a guide with binoculars. Who had the binoculars?'],
    controls:[pick('attach','接到哪儿','Attach to',[['动作','Action'],['名词','Noun']])],
    compare:['attach',0,1],art:['language/binoculars'],
    fields:[['target','接到','Attach to'],['reading','意思','Reading']],
    inline:['target','reading'],
    data:(p,t,z)=>{const a=attachment(p,t);return [a.join<1?(z?'正在连接':'Linking'):a.target,
      a.reveal<1?(z?'还没说完':'In progress'):z?a.gloss:a.paraphrase]},
    marks:()=>[stop('words','原句','Sentence',0),stop('link','连起来','Attach',2),stop('sense','意思','Reading',4)],
    hint:['把望远镜拖到另一边。看英文单词没换位置，哪条连线换了？','Move the binoculars. Which link changes while the words stay in place?'],
    note:['介词短语 PP 接在动词短语 VP 上，说明用什么看。接在名词短语 NP 上，说明向导带着望远镜。','The PP attaches to a VP for the instrument or to an NP for the guide’s equipment. Possession alone does not imply use.'],
    assume:['只比较本句的动词短语和名词短语两种附着。saw 标出动作所在位置，词序不变。上下文决定说话人想表达什么。','Two possible attachments in a fixed sentence. The link to saw marks the action. Context selects a reading.'],
    source:'Bear and Hobbs · Localizing expression of ambiguity, USC ISI',
  }),
  pastContinuous:lab({
    title:['过去进行时与一般过去时','Past continuous and past simple'],
    cue:/过去进行时|past continuous|past progressive/i,
    why:['I was reading when the phone rang. 铃响后我一定停下来了吗？','I was reading when the phone rang. Did I necessarily stop?'],
    controls:[ctl('bell','铃响的分钟','Minute of call',1,11,5,1,'min',true),ctl('put','放下书的分钟','Minute I stopped',6,11,9,1,'min',true)],
    compare:['put',6,9],duration:6,
    fields:[['clock','画面时间','Clock'],['bell','铃响','Call'],['relation','怎样说','Reading'],['done','已经读了','Time reading','min',1]],
    inline:['clock','bell','relation'],
    data:(p,t,z)=>{const a=reading(p,t);return [dial(Math.floor(a.now)),dial(a.bell),wording(p,t,z),a.read]},
    marks:p=>[stop('open','开始读','Start reading',1.5),stop('call','电话响','Call',p.bell!/2),
      stop('close','放下书','Put book down',p.put!/2)].sort((a,b)=>a.t-b.t),
    frame:(p,t)=>dial(Math.floor(reading(p,t).now)),
    hint:['拖动铃声的菱形，再拖读书线段的右端。只改结束时间，看看原句还合不合适。','Drag the call diamond and the end of the reading line. Does a later end change the sentence?'],
    note:['was reading 描写当时正在做的事。rang 把铃响放在过去的一个时点。这句话没有交代之后读到什么时候。','Was reading gives the ongoing background. Rang places a past event. This sentence leaves the end time open.'],
    assume:['自拟的 12 分钟记录。08:03 开始读。仅看铃响是否在读书过程中，同一分钟内不推断先后。长短不决定用哪种时态。','Invented 12-minute record. Reading starts at 08:03. Same-minute boundaries are unresolved. Length alone does not determine tense.'],
    source:'British Council · Past continuous and past simple',
  }),
  unlockable:lab({
    title:['构词顺序与歧义','Morphological ambiguity'],
    cue:/构词顺序|构词歧义|词法歧义|词缀.{0,6}(歧义|顺序)|\bunlockable\b|morphological ambiguity/i,
    why:['unlockable 到底是能解锁，还是锁不上？','Does unlockable mean that it can be unlocked or that it cannot be locked?'],
    controls:[pick('first','先接哪一部分','First attachment',[['un-','un-'],['-able','-able']])],
    duration:4,compare:['first',0,1],fields:[['word','这一步的词','Current word'],['meaning','意思','Meaning']],
    inline:['word','meaning'],
    data:(p,t,z)=>{const a=wordParts(p,t);return [a.form,a.level===0?z?'上锁':'to lock':a.level===1?z?a.stage:a.en:z?a.zh:a.meaning]},
    marks:()=>[stop('root','词根','Base',0),stop('inner','先组合','Inner part',2),stop('outer','再组合','Whole word',4)],
    hint:['左右拖动第 1 层括号的圆点。先看括号里的词能不能单独说，再读整个词。','Drag the first bracket left or right. Read the inner word before the whole one.'],
    note:['先组成 unlock，再接 -able，意思是能解锁。先组成 lockable，再加 un-，意思是不能上锁。','Here un- reverses the action in unlock, or negates the adjective lockable. Both orders are possible.'],
    assume:['只分析 unlockable 这两个读法，不按字母从左到右一律拆词，也不自动分析任意输入。','Two readings of unlockable only. Letter order does not determine grouping. No automatic parsing of other words.'],
    source:'MIT OpenCourseWare 24.900 · Lecture 11',
  }),
}
