import {memory} from './compiler-gc.js'
import {languages} from './compiler-types.js'
import type {Collection} from './definitions.js'
import {ctl,lab,type Params,pick,type Text} from './lab-kit.js'
import {completion,film,ints,keyInput,type Page} from './step-film.js'

// The input vocabulary is closed. Only a fixed expression family is tokenized.
// Operator precedence applies to the token stream; postorder emits three-address code.
export type Branch={label:string;id:number;left?:Branch;right?:Branch}
const symbols=['+','−','×']
const precedence=(op:string)=>op==='×'?2:1
function calc(a:number,b:number,op:string){return op==='+'?a+b:op==='−'?a-b:a*b}
export function syntax(p:Params){
  const s='x'+symbols[p.leftop!]!+p.a,m=symbols[p.rightop!]!,source=(p.parens?'('+s+')':s)+m+p.b
  const tokens=source.match(/x|\d+|[+−×()]/g)!
  let next=0
  const read=(min:number):Branch=>{
    const i=next++,term=tokens[i]!
    let root:Branch
    if(term==='('){root=read(0);next++}
    else root={label:term,id:i}
    while(symbols.includes(tokens[next]!)&&precedence(tokens[next]!)>=min){
      const id=next++,label=tokens[id]!
      root={id,label,left:root,right:read(precedence(label)+1)}
    }
    return root
  }
  const tree=read(0),code:Array<{id:number;name:string;line:string;result:number}>=[]
  function generate(node:Branch):{place:string;value:number}{
    if(!node.left||!node.right)return {place:node.label,value:node.label==='x'?p.x!:Number(node.label)}
    const u=generate(node.left),v=generate(node.right),name='t'+(code.length+1),result=calc(u.value,v.value,node.label)
    code.push({id:node.id,name,line:`${name} ← ${u.place} ${node.label} ${v.place}`,result})
    return {place:name,value:result}
  }
  const out=generate(tree)
  return {tokens,source,tree,code,out}
}
function parseFrames(p:Params){
  const a=syntax(p),first=a.code[0]!
  const row=(i:number,line:Text,mark?:Page['mark'])=>({i,line,...(mark?{mark}:{})})
  return [
    row(0,['先看原式，找哪两个量该先结合。','Look at the expression. Which operands group first?']),
    row(1,[`词法分析得到 ${a.tokens.length} 个 token。多位数合成 1 个 token。`,`The lexer emits ${a.tokens.length} tokens. A multi-digit numeral is one token.`],['lex','分 token','Tokenize']),
    row(2,[`语法树的根是 ${a.tree.label}，最后才做这一层。`,`The root is ${a.tree.label}. It is applied last.`],['tree','语法树','Syntax tree']),
    row(3,[`先把子树算成 ${first.name}，本次值为 ${first.result}。`,`Evaluate the subtree as ${first.name}, worth ${first.result} here.`],['inner','第一条指令','First instruction']),
    row(4,[`再读 t1 做最外层运算，结果为 ${a.out.value}。`,`Read t1 for the outer operation. The result is ${a.out.value}.`],completion('中间代码','IR')),
  ]
}
export const parseFilm=film(parseFrames)

// C54. Single-assignment IR. Operands are immediate integers, external inputs,
// or the name of an earlier definition. Only the final name is observed.
type Operand=string|number
type Inst={key:string;op:string;left:Operand;right:Operand}
export const written=(q:Inst)=>q.key+' ← '+(q.op?q.left+' '+q.op+' '+q.right:q.left)
export function program(p:Params){
  const raw:Inst[]=[
    {key:'k',op:'×',left:p.factor!,right:p.times!},
    {key:'d',op:'+',left:'a',right:1},
    {key:'u',op:'+',left:'a',right:'k'},
    {key:'v',op:'+',left:'b',right:4},
    {key:'r',op:'×',left:'u',right:p.observe?'d':'v'},
  ]
  const known=new Map<string,number>()
  function replace(x:Operand){return typeof x==='number'?x:known.get(x)??x}
  const folded=raw.map(q=>{
    const a=replace(q.left),b=replace(q.right)
    if(typeof a==='number'&&typeof b==='number'){
      known.set(q.key,calc(a,b,q.op))
      return {...q,op:'',left:known.get(q.key)!}
    }
    return {...q,left:a,right:b}
  })
  const live=new Set<Operand>(['r'])
  for(const q of folded.slice().reverse()){
    if(live.has(q.key)){live.add(q.left);if(q.op)live.add(q.right)}
  }
  const pruned=folded.filter(q=>live.has(q.key))
  const input=new Map<string,number>([['a',p.a!],['b',p.b!]])
  function run(list:Inst[]){
    const values=new Map(input),read=(x:Operand)=>typeof x==='number'?x:values.get(x)!
    for(const q of list)values.set(q.key,q.op?calc(read(q.left),read(q.right),q.op):read(q.left))
    return values.get('r')!
  }
  return {raw,folded,pruned,live,run,result:run(pruned)}
}
type Allocation={reg:string[];slot:string;stores:number;loads:number;event:Text}
export function assignRegisters(p:Params){
  const {pruned}=program(p),reg=Array<string>(p.slots!).fill(''),out:Allocation[]=[]
  let slot='',stores=0,loads=0
  // External inputs can be read as memory operands. A binary result may overwrite
  // its left operand. A spilled left operand can also be read directly at last use.
  for(const [i,q] of pruned.entries()){
    let event:Text=[q.key+' 写入空寄存器。','Write '+q.key+' into a free register.']
    const future=pruned.slice(i+1),used=(k:string)=>future.some(v=>v.left===k||v.right===k)
    const useSlot=!!slot&&(q.left===slot||q.right===slot)
    if(useSlot){
      event=[`读回 ${slot}，用完后把结果写回寄存器。`,`Read spilled ${slot} and place the result in the register.`]
      slot='';loads++
    }
    let j=reg.findIndex(k=>!k||!used(k))
    if(j<0){
      j=0;slot=reg[j]!;stores++
      event=[`${slot} 以后还要用，先暂存到内存，再把 ${q.key} 写入寄存器。`,`Spill live ${slot} before storing ${q.key} in the register.`]
    }else if(reg[j]&&!useSlot)event=[`${reg[j]} 最后一次使用完了，位置交给 ${q.key}。`,`After its last use, ${reg[j]} gives its slot to ${q.key}.`]
    for(const k of ints(reg.length))if(!used(reg[k]!))reg[k]=''
    reg[j]=q.key
    out.push({reg:reg.slice(),slot,stores,loads,event})
  }
  return out
}
function optimization(p:Params){
  const {raw,folded,pruned}=program(p),allocation=assignRegisters(p)
  function row(i:number,list:Inst[],line:Text,mark?:Page['mark']){
    return {i,list,a:allocation[i-4],line,...(mark?{mark}:{})}
  }
  return [
    row(0,raw,['只看输出 r。先找出不用知道输入就能计算的那一行。','Only r is observable. Find an instruction independent of the inputs.']),
    row(1,folded,['常量相乘可以提前算，再把结果填进用到它的指令。','Multiply constants now and propagate the value into its uses.'],['fold','常量折叠','Fold']),
    row(2,folded,['从输出往回找，只有被用到的定义需要留下。','Follow definitions backwards from the output. Only live ones are needed.'],['live','标活跃','Live']),
    row(3,pruned,['删掉没用到、也没有副作用的指令。','Delete unused instructions with no side effects.'],['prune','删死代码','Prune']),
    ...allocation.map((s,j)=>row(j+4,pruned,s.event,j===allocation.length-1?completion('分配完','Allocated'):j===1?['peak','两值相遇','Two live values']:undefined)),
  ]
}
export const optimFilm=film(optimization)
const operation=(name:string,cn:string,en:string,k:number)=>pick(name,cn,en,[['+','+'],['−','−'],['×','×']],k)
export const models:Collection={
  ...languages,...memory,
  parsing:lab({
    title:['编译器的词法分析与语法树','Compiler tokens and syntax trees'],
    cue:/词法分析|语法分析|语法树|抽象语法树|中间代码|运算符优先级|编译器.{0,6}token|compiler tokens?|syntax tree|lexical analysis|intermediate code|operator precedence/i,
    why:['从左往右读 x + 3 × 4，为什么加号反而最后才算？','Read x + 3 × 4 left to right. Why does addition run last?'],
    controls:[pick('parens','左侧括号','Group first two',[['没有','None'],['加括号','Group']]),keyInput('x','x','x',2),
      ctl('a','第 1 个常数','First literal',0,9999,3,1,'',true),ctl('b','第 2 个常数','Second literal',0,9999,4,1,'',true),
      operation('leftop','左操作符','Left operator',0),operation('rightop','右操作符','Right operator',2)],
    compare:['parens',0,1],...parseFilm.clock,
    fields:[['count','token 数','Tokens'],['root','树根','Root'],['inner','t1','t1'],['value','结果','Result']],
    data:(p,t)=>{const a=syntax(p);return [t>=1?a.tokens.length:'…',t>=2?a.tree.label:'…',t>=3?a.code[0]!.result:'…',t>=4?a.out.value:'…']},
    inline:['count','root','inner','value'],
    hint:['点操作符换成加、减或乘，再给前两项加括号。看树根和第一条指令。','Tap an operator or group the first pair. Find the root and first instruction.'],
    assume:['固定表达式模板，乘法优先，同级左结合。用优先级解析并后序生成三地址代码。括号不保留在抽象语法树上。只演示自带算术。','Fixed grammar. Multiplication binds first, ties left. Precedence parsing and postorder three-address emission. Parentheses are absent from the abstract syntax tree.'],
    source:'Cornell CS4120: lexical analysis, grammars, recursive descent and IR.',
  }),
  optimize:lab({
    title:['常量折叠、死代码与寄存器分配','Constant folding, dead code and register allocation'],
    cue:/常量折叠|死代码|寄存器分配|编译器优化|活跃变量分析|constant folding|dead code|register allocation|compiler optimi[sz]ation/i,
    why:['删了两行，结果还一样吗？只剩 1 个寄存器，两个还要用的值放哪？','Can we remove two lines without changing the answer? Where do two live values go with one register?'],
    controls:[ctl('slots','寄存器数','Registers',1,3,1,1,'',true),pick('observe','最后乘哪项','Final factor',[['v','v'],['d','d']]),
      keyInput('a','输入 a','Input a',2),keyInput('b','输入 b','Input b',3),keyInput('factor','常数 1','Literal 1',2),keyInput('times','常数 2','Literal 2',3)],
    compare:['slots',1,2],...optimFilm.clock,inline:['n','out','save','load'],
    fields:[['n','指令数','IR instructions'],['out','输出 r','Output r'],['save','额外暂存','Spill stores'],['load','额外读取','Spill loads']],
    data:(p,t)=>{const r=optimFilm.at(p,t).now;return [r.list.length,program(p).result,r.a?.stores??0,r.a?.loads??0]},
    hint:['换最后使用的变量，再从 r 往上追。试 1 个和 2 个寄存器，数额外访存。','Switch the final operand. Trace r backwards. Compare spills with one and two registers.'],
    assume:['直线整数程序，无异常和副作用，只有 r 可见。输入可直接读。结果可覆盖刚用完的寄存器。暂存槽可作内存操作数，计数只算额外搬运。','Straight-line integer IR. No side effects or exceptions. Only r observed. Inputs available directly. Results reuse dead registers. Spill slots can be memory operands. Count extra transfers.'],
    source:'Cornell CS4120, optimizations and register allocation.',
  }),
}
