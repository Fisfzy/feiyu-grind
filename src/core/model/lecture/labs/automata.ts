import {searches} from './automata-search.js'
import {balanced} from './automata-tree.js'
import type {Collection} from './definitions.js'
import {ctl,lab,type Params,pick,type Text} from './lab-kit.js'
import {completion,film,ints,type Page} from './step-film.js'

export const stateList=(mask:number,d:number)=>[0,...ints(d,1).filter(i=>mask&2**(i-1))]
export const binary=(n:number,length:number)=>length?n.toString(2).padStart(length,'0').slice(-length):''
// L = words whose d-th bit from the right is 1. State 0 always loops.
// Guess a 1, then consume exactly d−1 more bits. Store state 0 implicitly.
export function buildDfa(d:number){
  const rows:Array<{mask:number;to:number[]}>=[],seen=[0]
  for(const mask of seen){
    const to=[0,1].map(x=>{
      const next=stateList(mask,d).reduce((v,q)=>q===0?v|x:q<d?v|2**q:v,0)
      if(!seen.includes(next))seen.push(next)
      return next
    })
    rows.push({mask,to})
  }
  return rows
}
export function traceDfa(p:Params){
  const d=p.distance!,word=binary(p.bits!,p.length!),rows=buildDfa(d)
  let mask=0
  function node(i:number,prev:number,line:Text,mark?:Page['mark']){
    const states=stateList(mask,d)
    return {mask,states,word,prev,i,rows,accept:states.includes(d),line,...(mark?{mark}:{})}
  }
  const steps=[node(0,0,['起点只有 0。确定型机器用一整组位置命名自己的一个状态。','Begin at 0. A DFA state names one whole set of NFA positions.'])]
  for(const [i,c] of [...word].entries()){
    const prev=mask
    mask=rows.find(r=>r.mask===prev)!.to[Number(c)]!
    steps.push(node(i+1,prev,c==='1'?['读到 1，留在 0 的同时，还可以走到 1。其余没有到头的分支各走 1 步。','On 1 stay in 0 and also branch to 1. Advance unfinished guesses.']:
      ['读到 0，0 仍在。其余分支往前走一步，已经到头的分支消失。','On 0 keep 0. Advance each unfinished guess and drop finished ones.'],
    i===0?['first','读首位','First bit']:undefined))
  }
  const last=steps.at(-1)!
  steps.push(node(word.length,mask,last.accept?
    [`读完还在 ${d} 的分支存在，DFA 的状态也含 ${d}。两边都接收。`,`An active branch reached ${d} at the end. The subset contains ${d}. Both accept.`]:
    [`最后这组位置里没有 ${d}，两边都拒绝。`,`The last subset excludes ${d}. Both reject.`],completion('核对接收','Check acceptance')))
  return steps
}
export const dfaFilm=film(traceDfa)
type StackStep=Page&{i:number;source:string;stack:number[];err:boolean;rule:string;match:number;accept:boolean}
export const bracketInput=(p:Params)=>[...binary(p.word!,p.length!)].map(v=>v==='0'?'(':')').join('')
export function parseWord(p:Params){
  const n=p.depth!,take=Math.min(p.cut!,n),proof=!!p.proof
  const original='('.repeat(n)+')'.repeat(n)
  const source=proof?'('.repeat(n+(p.repeat!-1)*take)+')'.repeat(n):bracketInput(p)
  const steps:StackStep[]=[],stack:number[]=[]
  let err=false,i=0
  function snap(line:Text,rule:string,match=-1,mark?:Page['mark'],word=source){
    steps.push({line,source:word,rule,match,i,stack:stack.slice(),err,accept:!err&&i===word.length&&!stack.length,...(mark?{mark}:{})})
  }
  if(proof)snap([`若语言正则，取泵长度 p = ${n} 作示例。前 p 格全是左括号，任何合法非空段 y 都只含左括号。`,
    `Assume regularity. Illustrate pumping length p = ${n}. Every legal nonempty y in the first p positions contains only opens.`],'xyz',-1,['base','原串','Witness'],original)
  snap(proof?[`y 中 ${take} 个左括号，重复 ${p.repeat} 次。右括号数量没变。`,`Repeat ${take} opens ${p.repeat} times. Closing count stays fixed.`]:
    ['从空栈开始。读左括号，记下它的位置。','Start with an empty stack. Push the position of each open.'],proof?'x yⁱ z':'S',-1,['begin','空栈','Empty stack'])
  for(const c of source){
    i++
    if(c==='('){
      stack.push(i)
      snap([`把第 ${i} 位入栈，等它的右括号。`,`Push position ${i} until its close appears.`],'S → ( S ) S')
    }else if(stack.length){
      const match=stack.pop()!
      snap([`第 ${i} 位配上栈顶的第 ${match} 位。`,`Position ${i} closes the open at ${match}.`],'S → ε  ·  )',match)
    }else{
      err=true
      snap(['读到右括号时栈已经空了。后面的左括号补不上这一步。','A close met an empty stack. Later opens cannot repair this prefix.'],'∅  ×  )')
      break
    }
  }
  const reason:Text=proof&&p.repeat!==1?['任意 p 和合法的 y，删去或加倍 y 都会破坏配对。正则语言的泵引理要求每个重复次数都能通过。','For any p and legal y, deleting or doubling y breaks balance. The regular pumping lemma would require every repeat count to work.']:
    err?['有右括号找不到左括号。','A close had no matching open.']:stack.length?
      ['读到末尾，栈中还有没配对的左括号。','Unmatched opens remain at the end.']:
      ['每个前缀都没有多余的右括号，读完时栈空，接收。','No prefix underflowed and the stack is empty at the end. Accept.']
  snap(reason,!err&&!stack.length?'S → ε':'×',-1,completion('查栈','Check stack'))
  return steps
}
export const stackFilm=film(parseWord)
export const models:Collection={
  ...balanced,...searches,
  subsets:lab({
    title:['NFA 与 DFA 的子集构造','NFA to DFA by subset construction'],
    cue:/\b(?:NFA|DFA)\b|有限(?:状态)?自动机|子集构造(?:法)?|幂集构造|finite automata|finite automaton|subset construction/i,
    why:['NFA 能同时沿几条路走，DFA 只能在一个状态。它会漏掉哪条路吗？','If a DFA has only one current state, does it miss any of the NFA paths?'],
    controls:[ctl('distance','倒数第几位','From right',1,3,2,1,'',true),
      ctl('bits','输入的二进制值','Input bits as integer',0,255,11,1,'',true),ctl('length','取低几位','Low bits',1,8,4,1,'',true)],
    compare:['distance',2,3],...dfaFilm.clock,
    fields:[['count','活跃状态个数','Active states'],['subset','当前子集','Current subset'],['accept','现在结束能否接收','Accept if ended'],['rows','可达子集数','Reachable subsets']],
    data:(p,t,zh)=>{const a=dfaFilm.at(p,t).now;return [a.states.length,'{'+a.states.join(',')+'}',a.accept?(zh?'接收':'Yes'):(zh?'拒绝':'No'),a.rows.length]},
    forecast:{direct:true,at:'end',label:'NFA 最后活跃几个状态',en:'Final active NFA states',unit:'',digits:0,
      scale:()=>({min:0,max:4,start:1,step:1}),read:(p,t)=>dfaFilm.at(p,t).now.states.length,
      explain:(_p,_t,zh)=>zh?'0 一直在。最后几位中，每个 1 都多留下一条路。':'State 0 persists. Each 1 in the last d bits adds a surviving branch.'},
    given:(p,zh)=>zh?'找倒数第 '+p.distance+' 位是 1 的串。':'Count from the right, starting at 1. Is bit '+p.distance+' a 1?',
    inline:['subset','count','accept'],
    hint:['翻转一位输入。读到 1 时看 NFA 分叉，再看 DFA 怎样给这一组状态编号。','Flip one bit. Watch how the DFA names all active NFA positions after a 1.'],
    assume:['无空转移。0 对 0、1 自环，读 1 还可到 1。其后每位前进 1，终点无出边。输入读完且有分支在终点才接收。反向把 DFA 的每个目的地当单元素集即可。','No epsilon transitions. State 0 loops on both bits and can branch to 1 on 1. Advance per bit. No outgoing final edge. Accept only at end. Conversely a DFA already has singleton destinations.'],
    source:'Aho, Columbia COMS W3261, finite automata and subset construction.',
  }),
  nesting:lab({
    title:['括号、下推自动机与正则泵引理','Parentheses, pushdown automata and pumping lemma'],
    cue:/上下文无关文法|下推自动机|(?:正则语言的?)?泵引理|抽水引理|括号匹配|匹配括号|正则.{0,7}嵌套|pushdown automata|pushdown automaton|context[- ]free grammar|pumping lemma|balanced parentheses/i,
    why:['要检查任意深度的括号，记住有限个状态就够吗？','Can a fixed finite set of states remember arbitrary nesting depth?'],
    controls:[pick('proof','怎么查','Check',[['配括号','Stack'],['正则泵引理','Pump']]),ctl('word','括号编码','Open 0, close 1',0,4095,11,1,'',true),ctl('length','取低几位','Low bits',0,12,6,1,'',true),
      ctl('depth','泵长度 p','Pumping length',1,6,3,1,'',true),ctl('cut','段长上限','Max block length',1,6,1,1,'',true),ctl('repeat','重复次数','Repetitions',0,2,0,1,'',true)],
    compare:p=>p.proof?{...p,repeat:p.repeat===1?0:1}:{...p,word:p.word!^1},...stackFilm.clock,inline:['depth','used','status'],
    fields:[['depth','栈深','Stack size'],['used','读了几位','Read'],['status','结果','Result']],
    data:(p,t,zh)=>{const a=stackFilm.at(p,t);return [a.now.stack.length,a.now.i,a.i<a.end?'…':a.now.accept?(zh?'接收':'Accept'):(zh?'拒绝':'Reject')]},
    hint:['点任一括号翻转它。切到泵引理，试试删去前 p 位内任意非空片段。','Tap to flip a bracket. In the proof, remove a nonempty block in the first p positions.'],
    assume:['文法 S → (S)S 或 ε。栈检查单种括号。证明模式取 p 对嵌套括号，片段长度取上限与 p 中较小者。说的是形式语言的正则，不含扩展语法的递归。','Grammar S → (S)S or ε. One bracket type. Proof uses p nested pairs. Block size is capped at p. Formal regular languages only, excluding recursive engine extensions.'],
    source:'Columbia COMS W3261 lecture 8, PDA. George Mason CS330, limitations on regular languages.',
  }),
}
