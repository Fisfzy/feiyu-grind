import type {Collection} from './definitions.js'
import {ctl,lab,type Params,pick,stop} from './lab-kit.js'

// 5×5 是无穷序列列表的可编辑前缀，不把序列解释成实数小数展开。
export const prefixes=[19,7,21,16,10]
export function omitted(p:Params,t:number){
  const rows=prefixes.map((_,i)=>p['r'+i]!.toString(2).padStart(5,'0')),k=Math.floor(t)
  const output=rows.map((row,j)=>Number(row[j])^(p.copy?0:1)).slice(0,k)
  const witness=output.map((bit,i)=>bit!==Number(rows[i]![i]))
  return {rows,output,witness,k,distinct:witness.filter(Boolean).length}
}
export const families=[[[1,2],[2,3],[1,3]],[[1,2],[2],[]],[[2],[1,2,3],[1,3]]] as const
export function order(p:Params,t:number){
  const mode=p.mode!,k=p.tail!,visible=Math.floor(t)
  const rows=families[p.set!]!,select=rows.map((_,j)=>p['v'+j]!)
  const hits=rows.map((row,j)=>row.some(v=>v===select[j]))
  const total=rows.reduce((n,r)=>n*r.length,1)
  // 一个从 N 到 “ω 后加 k 项” 的双射是先给新增的 k 个末项，再从 0 开始。
  const image=Array.from({length:6},(_,i)=>i<k?'★'+(i+1):String(i-k))
  const labels=mode===0?image:[...Array.from({length:6},(_,j)=>String(j)),'…',...image.slice(0,k)]
  return {mode,k,visible,rows,select,hits,total,image,labels,maximum:mode===1&&k>0}
}
export const sets:Collection={
  cantor:lab({
    cue:/康托(?:尔)?(?:的)?对角|对角线(?:法|证明|论证).{0,5}(?:基数|不可数)|不可数(?:性|集)?|无穷集合的基数|cantor.{0,8}diagonal|uncountab(?:le|ility)/i,
    title:['康托对角线与不可数性','Cantor diagonal and uncountability'],
    why:['给无限长的 0、1 串排好号，怎样写出一串，保证它和每一行都有一位不同？','Given a list of infinite bit sequences, how can one sequence differ from every row somewhere?'],
    controls:[pick('copy','对角线处理','Diagonal',[['逐位翻转','Flip each'],['原样抄','Copy']]),
      ...prefixes.map((n,i)=>ctl('r'+i,'第 '+(i+1)+' 行的 5 位数值','Row '+(i+1)+' as 5 bits',0,31,n,1,'',true))],
    duration:5,compare:['copy',1,0],
    fields:[['diff','凭对角位排除的行','Rows excluded by diagonal','',0],['word','新串前缀','New prefix'],['step','已查到第几行','Row reached','',0]],
    data:(p,t)=>{const a=omitted(p,t);return [a.distinct,a.output.join('')||'—',a.k]},
    inline:['diff','word'],
    marks:()=>[stop('start','任给列表','Start',0),stop('one','排查第 1 行','Row 1',1),stop('middle','看第 3 行','Row 3',3),stop('end','看第 5 行','Row 5',5)],
    frame:(_,t,zh)=>(zh?'已比 ':'Checked ')+Math.floor(t)+' / 5',
    hint:['点任意位改列表。每行翻转自己的对角位，再试原样抄，区分一个前缀和对任意编号的论证。','Toggle a bit. Flip or copy the diagonal. Distinguish a finite preview from an argument for every index.'],
    note:(p,t,zh)=>{
      const a=omitted(p,t)
      if(p.copy)return zh?'原样抄，不能靠第 n 位排除第 n 行。其他位置也许不同，这里还不能判相等。':'A copied digit cannot rule out row n at position n. Equality is also undecided.'
      if(!a.k)return zh?'左边的行号也是要改的列号。':'The row number gives the column to change.'
      return (zh?'第 ':'Row ')+a.k+(zh?' 行的对角位是 ':' has ')+a.rows[a.k-1]![a.k-1]+(zh?'，新串在同一位写 ':' on its diagonal. Write ')+a.output.at(-1)+(zh?'。任给行号 n，这一招都行。':'. This works for every index n.')
    },
    assume:['对象是从自然数到 {0,1} 的函数。只画给定列表的 5 行 5 列。对任意 n 构造 b(n) 才能推出不存在满射。','Sequences are functions from naturals to {0,1}. A 5-by-5 preview. The rule for arbitrary n rules out any surjection.'],
    caption:['点格子换 0、1。只展示无限表的一角。','Tap a bit to edit. Only a corner of an infinite list is visible.'],

    source:'Stony Brook MAT 250 · Cardinality and Cantor’s diagonal proof',
  }),
  ordinal:lab({
    cue:/序数(?:加法|运算|与基数|和基数|与选择|.{0,6}无穷)|^(?:讲讲)?序数(?:怎么回事)?$|选择公理|良序定理|ordinal (?:number|arithmetic|addition)|axiom of choice|well.ordering theorem/i,
    title:['序数加法与选择公理','Ordinal addition and the axiom of choice'],
    why:['把 1 项放在一列自然数前面或后面，数量都可数，次序也一样吗？','Does adding one item before or after the naturals give the same order type?'],
    controls:[pick('mode','构造','Construction',[['前添','Prepend'],['末添','Append'],['选取函数','Choice'] ],1),
      pick('tail','添加项数','Extra points',[['0','0'],['1','1'],['2','2'],['3','3']],1),
      pick('set','集合族','Family',[['每组 2 项','Pairs'],['含空集','Empty member'],['不等长','Mixed sizes']]),
      ...['A','B','C'].map((s,i)=>pick('v'+i,s+' 中选','Choose in '+s,[['不选','Skip'],['1','1'],['2','2'],['3','3']],[1,2,3][i]))],
    duration:6,compare:p=>p.mode===2?{...p,set:p.set===1?0:1}:{...p,mode:1-p.mode!},
    fields:[['max','存在最大元','Greatest element'],['keep','所示双射保序','Displayed bijection preserves order'],
      ['functions','选择函数总数','Choice functions','',0],['valid','当前选择合法','Current choices valid']],
    inline:['max','keep','functions','valid'],
    data:(p,t,zh)=>{
      const a=order(p,t),word=(v:boolean)=>v?zh?'是':'Yes':zh?'否':'No'
      return a.mode===2?['—','—',a.total,t===6?word(a.hits.every(Boolean)):'—']:[word(a.maximum),word(!a.maximum),'—','—']
    },
    marks:()=>[stop('start','看对象','Objects',0),stop('half','配到一半','Halfway',3),stop('end','核对条件','Verify',6)],
    hint:['切换新增点在前还是在后。看双射是否保序。另页从每个集合挑 1 项，再放进一个空集。','Place extra points before or after the naturals. Check order. In Choice, pick one item per set, then introduce an empty set.'],
    note:(p,t,zh)=>{
      const a=order(p,t)
      if(a.mode===2)return !a.total?(zh?'有空集就无从选择。选择公理的前提是每个成员都非空。':'An empty member has no choice. The axiom requires each member to be nonempty.'):
        (zh?'有限组逐个挑就行。选择公理说的是任意一族非空集合，即便没有现成的统一挑法。':'A finite family can be handled one set at a time. Choice concerns arbitrary families of nonempty sets without a supplied rule.')
      return a.maximum?(zh?'把 0 配给第一个星号，之后仍能配完。但这里有最后一项，自然数没有，不可能有保序双射。':'The stars can be paired first. This order has a last element and the naturals do not. No order isomorphism exists.'):
        (zh?'从头依次编号，每项仍只有有限多个前项。顺序型还是 ω。':'In order from the start, each point still has finitely many predecessors. The order type is ω.')
    },
    assume:['ω 是自然数从 0 开始的通常顺序。星号代表新增项，省略号是整个无限尾部。选择页为有限示例，不能据此证明一般的选择公理。','ω is the natural order from zero. Stars are extra points. Ellipsis represents the infinite tail. Finite choices do not establish the general axiom.'],
    caption:['箭头表示配对，不改变下面的先后顺序。选取页每组只能挑 1 项。','Arrows pair items without reordering the lower row. In Choice, select one per set.'],
    source:'Harvey Mudd College · Ordinal Numbers · Stanford Encyclopedia of Philosophy, The Axiom of Choice',
  }),
}
