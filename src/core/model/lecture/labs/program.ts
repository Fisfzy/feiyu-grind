import { domain } from '../physics/controls.js'
import type { Collection } from './definitions.js'
import type { Params } from './lab-kit.js'
import { clamp,ctl, lab, pick, stop, tex } from './lab-kit.js'
import { graphModels } from './program-graph.js'
import { completion,film, type Page } from './step-film.js'

// C14. 选定两个具体操作数函数来比较；大 O 本身只是增长上界。
export function costAt(p:Params,t:number) {
  const n=Math.floor(p.n!*clamp(t/6)+1e-8)
  return {n,linear:p.factor!*n,square:n*n,cross:p.factor!}
}
export const costHint=(p:Params,t:number,zh:boolean)=>{
  const a=costAt(p,t)
  if(!a.n)return zh?'先看小输入，再拖到右边。':'Start small and drag right.'
  if(a.n===a.cross)return zh?'两种写法在这里的操作次数相同。':'Both routines do the same number of operations here.'
  return a.n<a.cross?(zh?'规模还小，平方那条少做一些。':'For this small input, the quadratic one does less work.'):
    (zh?'越过交点，平方那条增长更快。':'Beyond the crossover, the quadratic count grows faster.')
}

// C15. 步骤是预先规定的命名、绑定与写入，没有解释器。对象地址是编号。
export function binding(p:Params,t:number) {
  const i=Math.min(3,Math.floor(t)),mode=p.mode!
  const shared=i>=2&&(mode===0||mode===3||(mode===2&&i<3))
  const x=i===3&&shared?p.after!:p.before!,y=i===3?p.after!:p.before!
  const line=mode===3?['','int x = '+p.before+';','int *y = &x;','*y = '+p.after+';']:
    ['',`x = [${p.before}]`,mode===1?'y = x.copy()':'y = x',mode===2?`y = [${p.after}]`:`y[0] = ${p.after}`]
  return {i,shared,x,y,line:line[i]!}
}
function bindingNote(p:Params,t:number,zh:boolean) {
  const a=binding(p,t)
  if(a.i<2)return zh?'先给 x 一个初值。':'Start by initializing x.'
  if(p.mode===3)return zh?'指针 y 存 x 的地址。写 *y 就写到 x。':'Pointer y holds the address of x. Writing through it writes x.'
  return a.shared?(zh?'两个名字指向同一张列表。改其中一格，两边都看得到。':'Both names point at the same list. An element change is visible through both.'):
    p.mode===1?(zh?'复制出另一张列表，改 y 的元素不动 x。':'The copy is a separate list. An edit through y leaves x unchanged.'):
      (zh?'把 y 改指向新列表，原来的列表还在。':'Rebinding y leaves the old list intact.')
}

// C16. 闭包携带对词法环境的引用。每次调用 make 创建新的环境；复制同一个返回函数不创建环境。
type ClosurePage=Page&{cells:number[];a:number;b:number;read:number|null;active:number;owner:string}
export function closureSteps(p:Params) {
  const cells:number[]=[],out:ClosurePage[]=[]
  let a=-1,b=-1
  const save=(active:number,owner:string,line:[string,string],mark?:Page['mark'])=>
    out.push({cells:[...cells],a,b,active,owner,read:active<0?null:cells[active]!,line,...(mark?{mark}:{})})
  save(-1,'',['外层也有一个 x。看返回的函数究竟读哪一个。','The outer scope has an x too. Which x does the returned function use?'])
  a=cells.push(p.seed!)-1
  save(-1,'a',['make 返回了。a 仍能找到这次调用里的 x。','make has returned. Function a can still reach the local x.'],['returned','函数返回','Returned'])
  b=p.share?a:cells.push(p.seed!)-1
  save(-1,'b',p.share?['b 和 a 指向同一个函数。','b and a refer to the same function.']:
    ['再调用一次 make，b 有自己的 x。','Call make again. Now b has its own x.'],['bound','绑定 b','Bind b'])
  for(const owner of ['a','b','a']){
    const cell=owner==='a'?a:b
    cells[cell]!+=p.delta!
    save(cell,owner,[`调用 ${owner}，它的 x 变为 ${cells[cell]}。外层 x 不动。`,
      `Call ${owner}. Its x becomes ${cells[cell]}. Outer x stays put.`],
      out.length===4?['second','调用 b','Call b']:out.length===5?completion('再调用 a','Call a again'):undefined)
  }
  return out
}
export const closureFilm=film(closureSteps)
const integer=(key:string,cn:string,en:string,n:number)=>domain(ctl(key,cn,en,-10,20,n,1,'',true),-99999,99999,'integer values fitting the displayed cells')
export const models:Collection={
  ...graphModels,
  growthrate:lab({
    cue:/大\s*O(?:记号|表示法|符号|复杂度)?|时间复杂度|渐近复杂度|算法复杂度|big[ -]?o\b|time complexity|asymptotic analysis/i,
    title:['大 O 与操作次数','Big O and operation counts'],
    why:['一种写法要做 100n 次，另一种做 n² 次。输入只有 10 项时哪种更省？','Compare 100n with n². Which does less work for ten items?'],
    controls:[domain(ctl('n','最大规模','Max input',10,300,200,1,'',true),1,1000000),domain(ctl('factor','线性常数','Linear factor',1,200,100,1,'',true),1,1000000)],
    compare:['factor',10,100],duration:6,inline:['n','linear','square'],
    fields:[['n','当前规模','Size'],['linear','线性次数','Linear count'],['square','平方次数','Quadratic count']],
    data:(p,t)=>{const a=costAt(p,t);return [a.n,a.linear,a.square]},
    marks:(p,end)=>{
      const x=p.factor!,n=p.n!
      return [...(n>=10&&x!==10?[stop('ten','10 项','10 items',10*end/n)]:[]),
        ...(x<=n?[stop('tie','正数交点','Positive tie',x*end/n)]:[]),stop('end','最大规模','Maximum',end)].sort((a,b)=>a.t-b.t)
    },
    frame:(p,t)=>'n = '+costAt(p,t).n,
    hint:['左右拖竖线换规模，改动线性项的系数再看交点。','Drag the cursor. Change the linear factor and locate the new crossing.'],
    note:costHint,feedback:costHint,
    assume:['大 O（Big O）是渐近上界。这里只比两个给定的精确操作次数，每步同价，整数输入。连线作趋势参考，不是实测耗时。','Big O is an asymptotic upper bound. Compare two exact counts at integer n with equal operation costs. Lines indicate trends, not timings.'],
    math:[tex`T_1=cn,\quad T_2=n^2,\quad n>0:\ T_1=T_2\iff n=c`],
    source:'Cornell CS 2110 · Searching and Asymptotic Complexity',
  }),
  binding:lab({
    cue:/变量.{0,6}(?:赋值|引用|指针)|引用赋值|引用与(?:复制|赋值)|^引用类型$|赋值.{0,6}(?:引用|复制|指针)|指针(?:解引用|与引用|的赋值|变量|怎么|是)|^指针$|(?<!时钟)解引用|object aliasing|reference assignment|pointers? and references|pointer dereferenc/i,
    title:['变量、引用与指针','Pointers and references'],
    why:['把 x 赋给 y，用 y 改一个数，x 看到的数会变吗？','Assign x to y. Will a change through y be visible through x?'],
    controls:[pick('mode','写法','Operation',[['改元素','Mutate'],['复制列表','Copy list'],['重绑 y','Rebind y'],['C 指针','C pointer']]),
      integer('before','初值','Initial',3),integer('after','写入值','New value',8)],
    compare:['mode',1,0],duration:3,inline:['x','y','same'],
    marks:()=>[stop('init','给 x 初值','Set x',1),stop('assign','给 y 赋值','Assign y',2),stop('write','写入','Write',3)],
    frame:(_,t)=>Math.floor(t)+' / 3',
    fields:[['x','从 x 读','Read via x'],['y','从 y 读','Read via y'],['same','同一位置','Same cell']],
    data:(p,t,zh)=>{const a=binding(p,t);return [a.i?a.x:'—',a.i>=2?a.y:'—',a.i<2?'—':zh?(a.shared?'是':'否'):(a.shared?'Yes':'No')]},
    hint:['点“改元素”或“重绑 y”，看箭头落在哪个格子。','Select Mutate or Rebind y. Follow the arrow to its target.'],
    note:bindingNote,feedback:bindingNote,
    assume:['Python 单层列表，元素为整数，复制只复制外层。C 模式用有效的 int 指针，假定 32 位 int。标号是示意地址。','Python list of integers. Copy is shallow. C uses a valid pointer to a 32-bit int. Cell IDs are schematic.'],
    source:'Python docs · copy and assignment. GNU C manual · Pointers',
  }),
  closure:lab({
    cue:/闭包|词法作用域|变量作用域|作用域(?:与闭包|怎么|是|$)|lexical scope|function closures?|\bclosures?\b/i,
    title:['词法作用域与闭包','Lexical scope and closures'],
    why:['make 已经返回。再调用它给的计数器，x 会从头开始吗？','After make returns, does each counter call reset x?'],
    controls:[pick('share','b 的来源','Source of b',[['再调用 make','New make call'],['直接用 a','Alias of a']],0),
      integer('seed','内部初值','Local start',0),integer('delta','每次加','Increment',1),integer('outer','外层 x','Outer x',30)],
    compare:['share',1,0],...closureFilm.clock,inline:['read','a','b','outer'],
    fields:[['read','本次返回','Return'],['a','a 的 x','Local to a'],['b','b 的 x','Local to b'],['outer','外层 x','Outer x']],
    data:(p,t)=>{const a=closureFilm.at(p,t).now;return [a.read??'—',a.cells[a.a]??'—',a.cells[a.b]??'—',p.outer!]},
    hint:['点 b 的来源。复制函数引用，和再造一个计数器，各返回什么？','Change the source of b. Compare an alias with creating a second counter.'],
    assume:['JavaScript 闭包（closure）。make 每次新建同名局部变量 x，返回的函数先更新它再返回值。外层 x 被遮蔽。','JavaScript lexical closures. Each make creates a fresh local x that shadows the outer x. Its counter updates before returning.'],
    source:'MDN · JavaScript Guide · Closures',
  }),
}
