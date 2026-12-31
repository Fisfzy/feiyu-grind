import type {Collection} from './definitions.js'
import {lab,type Params,pick,type Text} from './lab-kit.js'
import {completion,film,inputs,ints,keyInput,listControls,type Page} from './step-film.js'

type Row=Page&{mode:number;indices:number[];cursor:number;mapped:(number|null)[];kept:number[];sum:number;counter:number}
export function higherTrace(p:Params){
  const input=inputs(p,4),order=ints(4)
  if(p.reverse)order.reverse()
  const keep:number[]=[],out:Array<number|null>=input.map(()=>null),steps:Row[]=[]
  let counter=p.counter!,sum=0
  function snap(mode:number,cursor:number,line:Text,mark?:Page['mark']){
    steps.push({mode,cursor,line,indices:order,mapped:out.slice(),kept:keep.slice(),counter,sum,...(mark?{mark}:{})})
  }
  snap(0,-1,p.stateful?
    ['除了看输入值，回调还读取并改写外面的 c。','Each callback also reads and changes external c.']:
    ['这次每项只取决于自己的输入。','Each result depends only on its own input.'])
  for(const [j,i] of order.entries()){
    const before=counter,x=input[i]!
    out[i]=2*x+(p.stateful?counter:0)
    if(p.stateful)counter+=x
    snap(1,i,p.stateful?[`2 × (${x}) + (${before}) 得 ${out[i]}。随后把输入加到 c 上。`,`2 × (${x}) + (${before}) gives ${out[i]}. Then add the input to c.`]:
      [`2 × (${x}) 得 ${out[i]}，写回对应位置。`,`2 × (${x}) gives ${out[i]}. Keep its index.`],j===3?['mapped','转换完','Mapped']:undefined)
  }
  for(let i=0;i<4;i++){
    const value=out[i]!,pass=value>=p.threshold!
    if(pass)keep.push(i)
    snap(2,i,[`${value} ${pass?'≥':'<'} ${p.threshold}，${pass?'保留':'略过'}。`,`${value} ${pass?'≥':'<'} ${p.threshold}. ${pass?'Keep':'Skip'}.`],i===3?['filtered','筛完','Filtered']:undefined)
  }
  for(const i of keep){
    const prev=sum
    sum+=out[i]!
    snap(3,i,[`把 ${out[i]} 加到 ${prev} 上，得到 ${sum}。`,`Add ${out[i]} to ${prev} to get ${sum}.`])
  }
  snap(4,-1,keep.length?p.stateful?
    ['同样的输入，先处理谁会影响别人读到的 c。','Evaluation order affects the shared value seen by later calls.']:
    ['各项互不改写。换转换的计算顺序，按原位置放回，结果相同。','With independent calls restored to their indices, evaluation order makes no difference.']:
    ['没有项通过，归并保留初值 0。','Nothing passed. The fold returns its initial zero.'],completion('得到总和','Sum'))
  return steps
}

// Both overloads exist on Base. Sub overrides handle(Shape) and optionally
// handle(Circle). The argument object is always a Circle in these examples.
export function resolveCall(p:Params){
  const declared=p.declaration?'Sub':'Base',type=p.sub||p.declaration?'Sub':'Base',param=p.arg?'Circle':'Shape'
  const signature='handle('+param+')',override=type==='Sub'&&(!p.arg||p.override===1)
  const owner=override?'Sub':'Base'
  return {declared,type,param,signature,owner,override}
}
export function dispatchSteps(p:Params){
  const {declared,type,param,owner,signature}=resolveCall(p)
  const row=(i:number,line:Text,mark?:Page['mark'])=>({i,line,...(mark?{mark}:{})})
  return [
    row(0,[`变量 r 写的是 ${declared}，它指向 ${type} 对象。参数 x 声明为 ${param}，对象是 Circle。`,`Variable r: ${declared}, object: ${type}. Argument x: ${param}, object: Circle.`]),
    row(1,[`编译时按 x 的声明类型在两个重载里选 ${signature}。`,`At compile time x’s declared type selects the overload ${signature}.`],['compile','选重载','Overload']),
    row(2,[`运行时先在接收对象的类 ${type} 里找这个签名。`,`At runtime look for this signature in the receiver class ${type}.`],['lookup','查接收者','Lookup']),
    row(3,type!==owner?['子类没有重写这个版本，沿继承关系回父类。','No override for this signature. Follow the superclass link.']:
      [`${type} 里就有实现。`,`Found an implementation in ${type}.`]),
    row(4,[`最后调用 ${owner}.${signature}。运行时不会重新挑一次重载。`,`Call ${owner}.${signature}. Runtime dispatch does not repeat overload resolution.`],completion('调用目标','Target')),
  ]
}
export const mapFilm=film(higherTrace)
export const callFilm=film(dispatchSteps)
export const paradigms:Collection={
  higher:lab({
    title:['map、filter、reduce 与可变状态','Map, filter, reduce and mutable state'],
    cue:/函数式编程|高阶函数|纯函数|(?:map|映射).{0,9}filter|filter.{0,9}reduce|functional programming|pure functions?|higher[- ]order functions?/i,
    why:['把循环改写成 map，按相反顺序计算再放回原位，结果一定相同吗？','Does using map guarantee the same output if callbacks run in reverse and keep their original slots?'],
    controls:[pick('stateful','回调','Callback',[['只读输入','Pure'],['也改外部 c','Shared c']]),pick('reverse','计算方向','Evaluation',[['从左到右','Left first'],['从右到左','Right first']]),
      keyInput('threshold','筛选下限','Keep at least',5),keyInput('counter','c 的初值','Initial c',0),...listControls([1,2,3,4])],
    compare:['reverse',0,1],...mapFilm.clock,
    fields:[['sum','累计和','Running sum'],['counter','外部 c','Shared c'],['mapped','转换结果','Mapped'],['kept','保留数','Kept count']],
    data:(p,t)=>{const a=mapFilm.at(p,t).now;return [a.sum,a.counter,a.mapped.map(x=>x??'·').join(' '),a.kept.length]},
    inline:['sum','counter','mapped'],
    hint:['拖输入值。选共享 c，换个计算方向。留意同一个输入读到的 c。','Drag inputs. Enable shared c and change direction. Watch what the same input reads.'],
    assume:['用教学步骤比较两种调度，结果按原位置排列。原生 JavaScript 数组 map 按升序调用。filter 保留达到门槛的项，reduce 从 0 求和。','A teaching scheduler changes evaluation order while preserving indices. Native JavaScript Array.map calls in ascending order. Filter by minimum. Reduce starts at zero.'],
    source:'MDN Array.prototype.map, filter and reduce. Reordered evaluation is a counterfactual comparison.',
  }),
  dispatch:lab({
    title:['方法重载与动态分派','Method overloading and dynamic dispatch'],
    cue:/动态分派|动态派发|动态绑定方法|方法重写|方法重载|运行时多态|虚方法|面向对象的?多态|dynamic dispatch|method over(?:loading|riding)|runtime polymorphism/i,
    why:['变量声明是 Base，指向 Sub 对象。最后执行的方法一定在 Base 里吗？','A Base variable refers to a Sub. Does the method body have to come from Base?'],
    controls:[pick('sub','Base 变量所指对象','Object for Base reference',[['Base','Base'],['Sub','Sub']],1),
      pick('arg','参数声明','Argument type',[['Shape','Shape'],['Circle','Circle']]),
      pick('override','子类重写 Circle 版','Override Circle also',[['不重写','Inherit'],['重写','Override']]),
      pick('declaration','接收者声明','Receiver declaration',[['Base','Base'],['Sub','Sub']])],
    compare:p=>p.declaration?{...p,arg:1-p.arg!}:{...p,sub:1-p.sub!},...callFilm.clock,
    fields:[['signature','重载签名','Signature'],['receiver','接收对象','Receiver'],['owner','执行的方法','Body']],
    data:(p,t)=>{const a=resolveCall(p);return [t>=1?a.signature:'…',a.type,t>=3?a.owner+'.'+a.signature:'…']},
    inline:['signature','receiver','owner'],
    hint:['点参数的声明或接收对象。看哪一个会改变重载，哪一个会改变方法体。','Change the declared argument or the receiver object. Which changes the selected overload?'],
    assume:['按 Java 公有实例方法演示。Sub 继承 Base，必重写 Shape 版。Circle 继承 Shape。声明为 Sub 的变量只配 Sub 对象。不含泛型、静态方法和空引用。','Java public instance methods. Sub extends Base and overrides handle(Shape). Circle extends Shape. A Sub reference always uses Sub here. No generics, static calls or null.'],
    source:'Java Language Specification 21, 15.12.2 and 15.12.4.4.',
  }),
}
