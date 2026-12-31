import type { Collection } from './definitions.js'
import type { Params } from './lab-kit.js'
import { clamp,lab,pick,stop,tex } from './lab-kit.js'

export const truth=(v:boolean,z:boolean)=>z?v?'真':'假':v?'T':'F'
const implies=(a:boolean,b:boolean)=>!a||b
export function connectives(p:Params,t:number){
  const mode=p.right!,now=Math.min(3,Math.floor(clamp(t/5)*4))
  const rows=[0,1,2,3].map(i=>{
    const a=i>=2,b=i%2===1,left=a||b,right=mode===0?a!==b:a&&b
    return {a,b,left,right,different:left!==right}
  })
  return {now,rows,row:rows[now]!,diff:rows.filter((r,i)=>i<=now&&r.different).length}
}

export function premiseCheck(p:Params,t:number){
  const missing=p.remove!,stage=Math.floor(clamp(t/6)*3+1e-10)
  const rows=Array.from({length:8},(_,i)=>{
    const a=!!(i&4),b=!!(i&2),c=!!(i&1)
    const ok=[a,implies(a,b),implies(b,c)].every((value,j)=>j>=stage||missing===j+1||value)
    return {a,b,c,ok,counter:ok&&!c}
  })
  const live=rows.filter(r=>r.ok),against=live.filter(r=>r.counter).length
  return {stage,missing,rows,against,for:live.length-against,remaining:live.length,
    forced:against===0,example:live.find(r=>r.counter)}
}

export const forms=[
  ['肯定前件','Modus ponens'],['否定后件','Modus tollens'],
  ['肯定后件','Affirming the consequent'],['否定前件','Denying the antecedent'],
] as const
export function infer(p:Params,t:number){
  const form=p.form!,stage=Math.floor(clamp(t/6)*3+1e-10)
  const cases=[0,1,2,3].map(i=>{
    const a=i>=2,b=i%2===1,rule=implies(a,b)
    const extra=[a,!b,b,!a][form]!,claim=[b,!a,a,!b][form]!
    const live=(stage<1||rule)&&(stage<2||extra)
    return {a,b,rule,extra,claim,live,counter:stage===3&&live&&!claim}
  })
  const possible=cases.filter(r=>r.live)
  return {form,stage,cases,possible,mode:forms[form]!,exception:possible.find(r=>r.counter),
    valid:stage===3?possible.every(r=>r.claim):undefined}
}
export function outcome(p:Params,t:number,z:boolean){
  const a=infer(p,t)
  if(a.valid===undefined)return z?'还没查完':'Checking'
  return a.valid?(z?'推理有效':'Valid'):(z?'有反例':'Counterexample')
}
const tf=(v:boolean,z:boolean)=>z?truth(v,z):v?'True':'False'
const stages=(z:string,e:string)=>[stop('base','列出可能','All cases',0),stop('one','第 1 条','First premise',2),
  stop('two','第 2 条','Second premise',4),stop('end',z,e,6)]
export const models:Collection={
  connectives:lab({
    title:['逻辑或与异或的真值表','Truth table for OR and XOR'],
    cue:/真值表|异或(?:运算|逻辑|与或)|逻辑或|析取与异或|truth table|inclusive or|exclusive or/i,
    why:['一张卡片有图也有字，符合「有图或有字」吗？','Does a card with both text and a picture satisfy “text or picture”?'],
    controls:[pick('right','右边的规则','Right column',[['异或','XOR'],['并且','AND']])],
    compare:['right',0,1],duration:5,
    fields:[['left','逻辑或','Inclusive OR'],['right','右列结果','Other result'],['count','已发现不同','Differences seen']],
    inline:['left','right','count'],
    data:(p,t,z)=>{const m=connectives(p,t);return [tf(m.row.left,z),tf(m.row.right,z),m.diff]},
    marks:()=>[stop('neither','都没有','Neither',0),stop('onlyB','只有字','Text only',1.25),
      stop('onlyA','只有图','Picture only',2.5),stop('both','图和字都有','Both',3.75),stop('end','查完','Done',5)],
    frame:(p,t,z)=>z?`第 ${connectives(p,t).now+1} 行`:`Row ${connectives(p,t).now+1}`,
    hint:['上下拖左边的圆点，换一行看。右列换成「并且」，还有哪几行不同？','Move the dot to another row. Switch the last column to AND. Which rows differ now?'],
    note:['逻辑或只要有一项真就成立，包括两项都真。异或只接受恰好一项真。「并且」要求两项都真。','Inclusive OR accepts one or both. XOR accepts exactly one. AND requires both.'],
    assume:['A 表示有图，B 表示有字。这里只比较经典二值逻辑里的联结词。日常说的「或」需要看语境。','A means a picture, B means text. Classical two-valued logic. In ordinary speech the intended reading depends on context.'],
    math:[tex`A\lor B`,tex`A\oplus B\equiv (A\lor B)\land\neg(A\land B)`],
    source:'forall x Calgary · Ch. 10 Truth-functional connectives',
  }),
  premises:lab({
    title:['前提依赖与反例','Premise dependence and counterexamples'],
    cue:/前提依赖|移去前提|去掉.{0,4}前提|逻辑蕴涵|前提.{0,5}必然推出|premise dependence|remove a premise|logical entailment/i,
    why:['拿掉一条前提，原来的结论就一定是假的吗？','Does dropping a premise make the old conclusion false?'],
    controls:[pick('remove','拿掉哪一条','Remove',[['都保留','Keep all'],['有票','Ticket'],['入场规则','Entry rule'],['领册规则','Guide rule']])],
    compare:['remove',0,2],duration:6,
    fields:[['remaining','还可能有几种','Possible cases'],['yes','能领册的情况','Can get a guide'],['no','不能领册的情况','Cannot get a guide'],['entails','能否推出','Follows']],
    inline:['remaining','yes','no','entails'],
    data:(p,t,z)=>{const a=premiseCheck(p,t);return [a.remaining,a.for,a.against,a.forced?(z?'能推出':'Follows'):(z?'不能保证':'Not guaranteed')]},
    marks:()=>stages('第 3 条','Third premise'),
    hint:['把圆点拖到要拿掉的前提。看有几列还符合条件，它们最后一格都一样吗？','Move the dot to drop a premise. Inspect the last cell of each surviving column.'],
    note:['一列就是一种可能。只要有一列符合所有保留的前提，最后一格却是假，就没法保证结论。','A column is a possible situation. A single column satisfying the remaining premises but making the conclusion false blocks the inference.'],
    assume:['自拟规则。A 有票，B 可以入场，C 可以领手册。只看列出的前提，没说持票是入场的唯一办法。只演示经典命题逻辑。','Invented rules. A has a ticket, B may enter, C may collect a guide. Only the stated premises apply. A ticket need not be the only way to enter. Classical propositional logic.'],
    math:[tex`A,\;A\to B,\;B\to C \models C`,tex`A,\;B\to C \not\models C`],
    source:'forall x Calgary · Ch. 12 Semantic concepts, Ch. 14 Truth table shortcuts',
  }),
  inference:lab({
    title:['条件推理与肯定后件','Conditional inference and affirming the consequent'],
    cue:/条件推理|肯定后件|否定前件|否定后件|肯定前件|逆命题.{0,4}逻辑|conditional inference|affirming the consequent|denying the antecedent|modus (?:ponens|tollens)/i,
    why:['假定下雨路就湿。现在路湿了，能确定下过雨吗？','Suppose rain guarantees a wet road. Does a wet road establish rain?'],
    controls:[pick('form','第 2 条前提','Given',[['下雨','Rain'],['路没湿','Dry road'],['路湿','Wet road'],['没下雨','No rain']],2)],
    compare:['form',2,0],duration:6,
    fields:[['verdict','检验结果','Verdict'],['live','还可能有几种','Surviving cases'],['name','推理形式','Form']],
    inline:['verdict','name','live'],
    data:(p,t,z)=>{const a=infer(p,t);return [outcome(p,t,z),a.possible.length,a.mode[z?0:1]]},
    marks:()=>stages('核对结论','Test conclusion'),
    hint:['拖动上面的圆点。比较「下雨」和「路湿」分别作为第 2 条前提时，哪一行成了反例。','Change the second premise with the dot. Which surviving case contradicts the new conclusion?'],
    note:['反例要同时满足全部前提，并且使结论为假。即使结论碰巧是真的，这个推法也可能无效。','A counterexample satisfies every premise and falsifies the conclusion. A conclusion can happen to be true even when the inference is invalid.'],
    assume:['只在假定下雨就会路湿的情境讨论。A 是下雨，B 是路湿。没有给出反向保证。这里判断能否必然推出，不估算可能性。','Assume rain guarantees a wet road. A means rain, B means a wet road. No converse is assumed. This checks deduction, not probability.'],
    math:[tex`A\to B\equiv \neg A\lor B`,tex`A\to B,\;B \not\models A`],
    source:'OpenStax · Introduction to Philosophy 5.4 Types of Inferences / forall x Calgary · Ch. 12',
  }),
}
