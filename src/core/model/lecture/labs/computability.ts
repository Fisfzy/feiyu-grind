import {paradigms} from './computability-paradigms.js'
import type {Collection} from './definitions.js'
import {ctl,lab,type Params,pick,tex,type Text} from './lab-kit.js'
import {completion,film,ints,type Page} from './step-film.js'

// C46. Blank cells on either side are all this finite run can visit.
type Tape=Page&{input:string;cells:string[];state:string;head:number;was:number;rule:string;writes:number}
export function increment(p:Params) {
  const input=p.value!.toString(2),cells=['□',...input,'□'],pages:Tape[]=[]
  let head=1,state='scan',writes=0
  const snap=(was:number,rule:string,line:Text,mark?:Page['mark'])=>
    pages.push({input,cells:cells.slice(),head,state,was,writes,rule,line,...(mark?{mark}:{})})
  snap(-1,'scan',['从最左边一位出发，先找右边界。','Start at the first bit and find the right edge.'])
  while(state!=='halt'){
    const was=head,c=cells[head]!
    if(state==='scan'){
      if(c!=='□'){
        head++;snap(was,`scan, ${c} → ${c}, R, scan`,['抄回原字符，读写头右移 1 格。','Leave the symbol unchanged and move right.'])
      }else{
        head--;state='carry'
        snap(was,'scan, □ → □, L, carry',['见到空白，向左回到个位，开始加 1。','At a blank move left to the units bit and add one.'],['edge','最低位','Units bit'])
      }
    }else{
      writes++
      if(c==='1'){
        cells[head]='0';head--
        snap(was,'carry, 1 → 0, L, carry',['1 加 1，写 0，把进位带到左边。','One plus one writes zero and carries left.'])
      }else{
        cells[head]='1';state='halt'
        snap(was,`carry, ${c} → 1, S, halt`,c==='□'?['还有进位，用左边的空白写出新的最高位 1。','The carry reaches a blank. Write a new leading one.']:
          ['0 加 1 得 1，不再进位，停机。','Zero becomes one. No further carry. Halt.'],completion('写完','Halt'))
      }
    }
  }
  return pages
}
export const tapeFilm=film(increment)
export function contradict(p:Params){
  const halt=!!p.prediction,invert=!!p.invert
  const reply=halt?['停','halt']:['不停','loop'],actual=halt!==invert?['停','halt']:['不停','loop']
  const a=(i:number,expr:string,line:Text,mark?:Page['mark'])=>({i,expr,line,halt,invert,ends:halt!==invert,...(mark?{mark}:{})})
  return [
    a(0,'H(P, x)',['假设 H 对任意程序和输入都能停下，且总能判对它会不会停。','Suppose H always halts and correctly decides halting for every program and input.']),
    a(1,'H(P, ⟨P⟩)',['把程序的描述当输入。H 既然能判任意一对，也必须能判这一对。','Use the description as input. A universal decider must also handle this pair.']),
    a(2,'D(⟨P⟩)',invert?['造一个 D。H 说会停，D 就一直转。H 说不停，D 就停。','Build D: loop if H predicts halting and halt otherwise.']:
      ['作对照，D 照 H 说的做。这次不反过来。','Control: make D follow the prediction without flipping it.'],['build','构造 D','Build D']),
    a(3,'H(D, ⟨D⟩)',[`让 D 接受自己的描述。假定 H 这次回答“${reply[0]}”。`,`Feed D its own description. Suppose H says “${reply[1]}”.`],['self','自己作输入','Self-input']),
    a(4,'D(⟨D⟩)',[`按 D 的规则，D 实际会${actual[0]}。`,`By construction D will ${actual[1]}.`]),
    a(5,'D(⟨D⟩)',invert?['换另一个回答照样矛盾。错在假定存在总能停下且总判对的 H。','The other answer also contradicts H. A total, correct halting decider cannot exist.']:
      ['这次没有矛盾。照做得不到反证，也没有证明 H 存在。','No contradiction here. Agreement does not prove that H exists.'],completion('核对假设','Check premise')),
  ]
}
export const diagonalFilm=film(contradict)
export function certificate(p:Params){
  const nodes=ints(5),mask=p.chosen!
  const possible=nodes.flatMap(i=>nodes.slice(i+1).map(j=>[i,j] as const))
  const edges=possible.filter((_,i)=>p.graph!>>i&1),active=(i:number)=>!!(mask>>i&1)
  const selected=nodes.filter(active),rest=nodes.filter(i=>!active(i)),conflicts=edges.filter(([i,j])=>active(i)&&active(j))
  const enough=selected.length>=p.target!,size=5-p.target!
  return {selected,rest,conflicts,enough,size,edges,ok:!conflicts.length&&enough}
}
export function verifyGraph(p:Params){
  const g=certificate(p),n=g.edges.length
  function step(i:number,line:Text,mark?:Page['mark']){
    const failed=g.edges.slice(0,i).filter(e=>g.conflicts.includes(e))
    return {...g,failed,i,line,...(mark?{mark}:{})}
  }
  return [
    step(0,[`选至少 ${p.target} 个点，两两不连边。把余下最多 ${g.size} 个点作为覆盖候选。`,
      `Try at least ${p.target} pairwise nonadjacent vertices. Test the complement as a cover of size at most ${g.size}.`]),
    ...g.edges.map((e,i)=>step(i+1,g.conflicts.includes(e)?
      [`边 ${e.join('–')} 的两端都被选中，补集就漏掉这条边。`,`Both ends of ${e.join('–')} are selected, so the complement misses it.`]:
      [`边 ${e.join('–')} 至少有一端在补集里。`,`At least one end of ${e.join('–')} is in the complement.`])),
    step(n,g.ok?['独立集通过，补集的大小和每条边也都通过。验证这个答案只需查点和边。','Both witnesses pass. Checking a proposed solution needs just the vertices and edges.']:
      !g.enough?['选的点太少，补集太大。只能否定这份候选，还不能断言题目无解。','Too few selected. Complement too large. Rejecting this witness does not rule out others.']:
      ['选中的相邻点，正好对应补集漏掉的边。试着换一个点。','An adjacent pair is exactly an uncovered edge in the complement. Try a different witness.'],completion('检查证书','Check certificate')),
  ]
}
export const reductionFilm=film(verifyGraph)
export const models:Collection={
  ...paradigms,
  tape:lab({
    title:['图灵机逐格加 1','Turing machine · binary increment'],
    cue:/图灵机|纸带机|turing machine|binary increment/i,
    why:['一次只能改一格，111 加 1 时，多出来的最高位写在哪？','Changing one cell at a time, where does the new bit of 111 + 1 go?'],
    controls:[ctl('value','输入整数','Input integer',0,255,7,1,'',true)],...tapeFilm.clock,compare:['value',7,6],
    fields:[['writes','改写格数','Changed cells'],['cells','纸带','Tape'],['state','控制状态','State'],['head','读写头位置','Head index']],
    data:(p,t)=>{const a=tapeFilm.at(p,t).now;return [a.writes,a.cells.join(''),a.state,a.head]},
    inline:['writes','cells','state'],
    forecast:{direct:true,at:'end',label:'改写格数',en:'Changed cells',unit:'',digits:0,scale:()=>({min:1,max:9,start:1,step:1}),
      read:(p,t)=>tapeFilm.at(p,t).now.writes,explain:(_,__,zh)=>zh?'从右边起，末尾的每个 1 都变 0，再把前面的 0 或空白变 1。':'Flip each trailing one to zero, then change the next zero or blank to one.'},
    given:(p,zh)=>p.value!.toString(2)+(zh?' 加上 1。□ 是空白。':' plus one. □ is blank.'),
    hint:['点一位翻转输入。拖到进位阶段，看读写头怎样利用左边的空白。','Flip an input bit. Scrub across the carry into the leading blank.'],
    assume:['图灵机（Turing machine）纸带两侧可继续延伸，只画本次访问范围。初始输入不保留前导 0。S 表示停在原格。只数内容改变的格。逐步模拟讨论可计算性，速度另论。','Unbounded tape, only visited span shown. No leading zeros. S stays. Count changed symbols only. Simulation concerns computability, not practical speed.'],
    source:'Aho, Columbia COMS W3261 lecture 12, Turing machines. Original increment machine.',
  }),
  diagonal:lab({
    title:['停机问题的对角线论证','Halting problem by diagonalization'],
    cue:/停机问题|停机不可判定|不可判定性|halting problem|undecidability/i,
    why:['给假想的判定器任选一种回答，能让它在自己的反例上答对吗？','Can either answer make the hypothetical decider correct on its diagonal case?'],
    controls:[pick('prediction','假设 H 回答','Suppose H says',[['不停','Loop'],['停','Halt']],1),
      pick('invert','D 的规则','D rule',[['照做','Follow'],['反过来','Flip']],1)],
    compare:['prediction',0,1],...diagonalFilm.clock,
    fields:[['expr','当前构造','Expression'],['expect','H 判定','H predicts'],['actual','D 的行为','D behavior'],['conflict','矛盾','Contradiction']],
    data:(p,t,zh)=>{const a=diagonalFilm.at(p,t).now,act=(v:boolean)=>v?zh?'停':'Halt':zh?'不停':'Loop'
      return [a.expr,a.i>=3?act(a.halt):'…',a.i>=4?act(a.ends):'…',a.i===5?String(Number(a.invert)):'…']},
    inline:['expr','expect','actual','conflict'],
    hint:['点 H 的另一个回答。再把 D 改成照做，哪一步不再矛盾？','Change H’s answer. Then let D follow H. Which step loses the contradiction?'],
    assume:['停机问题（halting problem）反证。程序能用有限字符串表示。只构造逻辑关系，不执行程序。对一般判定器的结论不排除能判断某些特定程序。','Reductio. Finite program encodings. No program runs. This rules out a general decider. Individual instances may be decidable.'],
    source:'UC Davis ECS 120, diagonalization and undecidability of the halting problem.',
  }),
  reduction:lab({
    title:['P、NP 与独立集归约','P versus NP · independent set reduction'],
    cue:/\bNP(?:完全|问题|困难|[- ](?:complete|hard))?\b|独立集归约|多项式(?:时间)?归约|复杂度类|独立集与顶点覆盖|polynomial[- ]time reduction|independent set reduction/i,
    why:['能很快检查一份答案，就能同样快地找出一份答案吗？','Does quickly checking a proposed answer give us an equally fast way to find one?'],
    controls:[ctl('chosen','候选点掩码','Vertex mask',0,31,21,1,'',true),ctl('target','至少几个点','Minimum size',0,5,3,1,'',true),
      ctl('graph','连边掩码','Edge mask',0,1023,657,1,'',true)],...reductionFilm.clock,compare:['chosen',21,13],
    inline:['chosen','other'],
    fields:[['chosen','选中数','Selected'],['other','补集大小','Complement'],['bad','已查到的冲突边数','Conflicts so far'],['result','证书','Certificate']],
    data:(p,t,zh)=>{const x=reductionFilm.at(p,t),a=x.now;return [a.selected.length,a.rest.length,a.failed.length,x.i<x.end?'…':a.ok?zh?'通过':'Pass':zh?'不通过':'Fail']},
    hint:['点一组不相邻的点，再检查补集能否盖住所有边。同时核对两边的数量要求。','Pick nonadjacent nodes and check if the complement covers every edge. Check both size bounds.'],
    assume:['5 点无向简单图，边按 01、02、03、04、12、13、14、23、24、34 从低位编码。P 可在多项式时间判定，NP 的肯定答案可用多项式长度证书快速验证。P 包含于 NP，是否相等仍未知。','Five vertices. Edge bits in lexicographic order, low to high. P has polynomial decision time. NP has polynomial-length witnesses verifiable in polynomial time. P is in NP. Equality is open.'],
    math:[tex`(G,k)\mapsto (G,|V|-k)`,tex`S\text{ independent}\iff V\setminus S\text{ covers }E`],
    source:'OpenDSA · Reduction of Independent Set to Vertex Cover. Illinois CS374 · Karp reductions.',
  }),
}
