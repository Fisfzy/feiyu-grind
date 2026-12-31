import type {Collection} from './definitions.js'
import {lab,type Params,pick,type Text} from './lab-kit.js'
import {completion,film,type Page} from './step-film.js'

export function substitution(p:Params){
  const arg=['y','v','x'][p.arg!]!,inner=p.inner?'z':'y'
  const clash=arg===inner,protect=!!p.safe&&clash,name=protect?'z':inner
  const captured=clash&&!protect
  const input=(v:string)=>`(λx. λ${v}. x ${v}) ${arg}`
  const after=`λ${name}. ${arg} ${name}`
  const final=(captured?'w':arg)+' w'
  return {arg,inner,clash,name,captured,input,after,final,protect}
}
export function lambdaSteps(p:Params){
  const a=substitution(p)
  const step=(i:number,term:string,line:Text,mark?:Page['mark'])=>({i,term,free:i>=2&&a.captured?'∅':a.arg,line,...(mark?{mark}:{})})
  return [
    step(0,a.input(a.inner),[`右边的 ${a.arg} 没被任何 λ 绑住。要用它替换函数体里的 x。`,`The argument ${a.arg} is free. Substitute it for x in the body.`]),
    step(1,a.input(a.name),a.protect?['先把内部 y 和它管的出现一起改成 z，右边的自由 y 不动。','Rename the inner binder and its bound y to z. Leave the free y alone.']:
      a.clash?['内层名字和参数同名。现在故意照字面代入，看哪里出错。','The binder collides with the argument. Try literal replacement to see the error.']:
      ['名字没有冲突，直接代入即可。','There is no conflict. Substitute directly.'],['rename','检查同名','Check binder']),
    step(2,a.after,a.captured?['这里是故意做错的结果。自由 y 被内层 λy 捕获了。','Deliberate error: the free y has been captured by λy.']:
      [`β 化简后，${a.arg} 仍是自由变量。`,`After β reduction, ${a.arg} remains free.`],['beta','代入后','Substitution']),
    step(3,'('+a.after+') w',['用同一个 w 再试一次，区分两个表达式。','Apply the result to the same test variable w.']),
    step(4,a.final,a.captured?['照字面替换得到了 w w。原来该留下的 y 消失了。','Literal substitution gave w w and lost the original y.']:
      [`只有内层绑定的位置换成 w，所以得到 ${a.final}。`,`Only the bound occurrence becomes w, giving ${a.final}.`],completion('试用 w','Apply to w')),
  ]
}
export const lambdaFilm=film(lambdaSteps)

// Safety checks quantify over every read/write admitted by the exposed type,
// independently of whether a specific operation would happen to succeed.
const types=['Cat','Animal'] as const
const subtype=(a:string,b:string)=>a===b||b==='Animal'
export function varianceCheck(p:Params){
  const store=types[p.actual!]!,view=types[p.view!]!,read=p.mode!==1,write=p.mode!==0
  const readOK=!read||subtype(store,view),writeOK=!write||subtype(view,store)
  const candidate=p.dog?'Dog':'Cat',admits=subtype(candidate,view),fits=subtype(candidate,store)
  return {store,view,read,write,readOK,writeOK,safe:readOK&&writeOK,candidate,admits,fits}
}
export function typeSteps(p:Params){
  const {store,view,read,write,readOK,writeOK,safe,candidate,admits,fits}=varianceCheck(p)
  function step(i:number,rule:string,line:Text,mark?:Page['mark']){
    return {i,rule,line,...(mark?{mark}:{})}
  }
  return [
    step(0,'a : Array<T>',[`实参是 ${store}[]，把元素类型 T 推为 ${store}。`,`Unify the argument ${store}[] with T[]. Infer T = ${store}.`]),
    step(1,'a[0] : T',[`取出 a[0] 得到 ${store}。能否当作 ${view} 读？`,`The element type is ${store}. Is it readable as ${view}?`],['infer','推元素类型','Infer type']),
    step(2,read?store+' <: '+view:'—',!read?['只写接口没有读约束。','No read constraint on a write-only view.']:
      readOK?['每个能取出的元素都是接口承诺的类型。','Every readable element fits the promised type.']:
      ['Animal 数组可能拿出 Dog，不能保证读到 Cat。','An Animal array may yield a Dog where Cat was promised.'],['read','检查读','Read check']),
    step(3,write?view+' <: '+store:'—',!write?['只读接口没有写约束。','No write constraint on a read-only view.']:
      writeOK?['接口允许写入的每种值，原数组都能收。','Every permitted write fits the actual array.']:
      ['接口允许写 Dog，可实际存储只能放 Cat。','The view accepts Dog but the store requires Cat.'],['write','检查写','Write check']),
    step(4,write?'a[0] ← '+candidate:'a[0]',!write?['没有提供写入口。','No write operation is exposed.']:!admits?
      ['这次调用在接口这一步就被拒绝。','The interface rejects this particular call.']:!fits?
      ['接口放行，实际类型不收。Java 会在写入时抛 ArrayStoreException。','The view permits a value that does not fit. Java throws ArrayStoreException on this store.']:
      ['这一次能写入。单个例子不代表每个合法调用都安全。','This write fits. A single example does not establish safety for every call.']),
    step(5,safe?'✓':'×',safe?['这个视图允许的每次操作都符合实际类型。','Every operation admitted by this view fits the store.']:
      ['有一种合法操作会违反原类型，不能当作无条件安全的替换。','At least one permitted operation can violate the contract.'],completion('核对替换','Substitutability')),
  ]
}
export const typeFilm=film(typeSteps)
const typePick=(name:string,label:string,en:string,i:number)=>pick(name,label,en,[['Cat','Cat'],['Animal','Animal']],i)
export const languages:Collection={
  capture:lab({
    title:['λ 演算与变量捕获','Lambda calculus and variable capture'],
    cue:/(?:[λΛ]|lambda)\s*演算|拉姆达演算|变量捕获|避免捕获|[αβ]\s*(?:变换|换名|归约|化简)|lambda calculus|beta reduction|alpha conversion|variable capture/i,
    why:['把 x 换成右边的 y，原来自由的 y 会不会突然归另一个 λ 管？','When replacing x with y, could a free y become bound by a different lambda?'],
    controls:[pick('safe','替换规则','Substitution',[['故意照抄','Literal trial'],['避开捕获','Avoid capture']],1),
      pick('arg','参数','Argument',[['y','y'],['v','v'],['x','x']]),pick('inner','内层绑定','Inner binder',[['y','y'],['z','z']])],
    compare:['safe',0,1],...lambdaFilm.clock,
    fields:[['term','项','Term'],['free','原参数仍自由','Original argument still free'],['caught','捕获错误','Capture error']],
    data:(p,t)=>{const a=lambdaFilm.at(p,t).now;return [a.term,a.free,Number(a.i>=2&&substitution(p).captured)]},
    inline:['term','free'],hint:['换一个参数名，找出照抄会错的情形。再用 w 检查结果。','Change the argument name. Find when literal replacement fails, then test with w.'],
    assume:['无类型 λ 演算（lambda calculus）的一族固定项，应用左结合。α 换名同步改变绑定点和受它约束的出现。照抄是错误对照，不当作合法归约。','Fixed family of untyped lambda terms. Left-associative application. Alpha-renaming updates binder and bound occurrences together. Unsafe substitution is a counterexample.'],
    source:'Cornell CS3110, 10.2.3, Capture-Avoiding Substitution.',
  }),
  variance:lab({
    title:['类型推导与型变','Type inference and variance'],
    cue:/类型推导|类型推断|型变|逆变与协变|数组协变|协变数组|泛型协变|type inference|(?:co|contra)variance (?:in |of )?(?:types|arrays)|array covariance|type variance/i,
    why:['Cat 能当 Animal，既能读又能写的 Cat 数组也能安全替代 Animal 数组吗？','Is a mutable Cat array always a safe substitute for an Animal array?'],
    controls:[pick('mode','接口','View',[['只读','Read'],['只写','Write'],['读写','Both']],2),
      typePick('actual','实际元素类型','Store element',0),typePick('view','视图元素类型','View element',1),
      pick('dog','试写一个','Try writing',[['Cat','Cat'],['Dog','Dog']],1)],
    compare:['mode',0,2],...typeFilm.clock,inline:['type','read','write','safe'],
    fields:[['type','推断元素类型','Inferred element'],['read','读约束通过','Read safe'],['write','写约束通过','Write safe'],['safe','整体安全','Safe view']],
    data:(p,t)=>{const a=varianceCheck(p);return [a.store,t>=2&&a.read?Number(a.readOK):'—',t>=3&&a.write?Number(a.writeOK):'—',t>=5?Number(a.safe):'…']},
    hint:['点只读、只写或读写。把试写的 Dog 换成 Cat，检查整个接口的结论会不会跟着变。','Switch capabilities. Try Cat instead of Dog. Does one successful write change the safety of the entire view?'],
    assume:['从数组参数推断 T 并传给索引表达式。Cat 和 Dog 都是 Animal。A <: B 表示 A 可当 B 用。视图按读写能力判断静态安全。Java 数组允许协变赋值，写时另查实际类型。','Infer T from a nonempty array and propagate to indexing. Cat and Dog are Animal subtypes. A <: B means A fits B. Capability analysis. Java array covariance also needs a runtime store check.'],
    source:'Cornell CS4120 type inference. Java Language Specification 10.5, Array Store Exception.',
  }),
}
