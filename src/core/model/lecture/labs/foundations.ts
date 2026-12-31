import type {Collection} from './definitions.js'
import {logical} from './foundations-logic.js'
import {sets} from './foundations-set.js'
import {lab,type Params,pick,stop,tex,type Text} from './lab-kit.js'

// 源范畴只有一个对象 X，箭头是所有自映射。目标范畴是 Set。编号 f 的两位给出 f(0)、f(1)。
export const pairWord=(i:number)=>i.toString(2).padStart(2,'0')
const four=[0,1,2,3]
const image=(f:number,u:number)=>(f>>(1-u))&1
const compose=(g:number,f:number)=>2*image(g,image(f,0))+image(g,image(f,1))
function act(f:number,w:number,swap:boolean){
  const u=image(f,w>>1),v=image(f,w&1)
  return swap?2*v+u:2*u+v
}
export function square(p:Params){
  const swap=!!p.swap,eta=four.map(i=>p['v'+i]!)
  const id=four.every(w=>act(1,w,swap)===w)
  let failed=0
  for(const f of four)for(const g of four)for(const w of four){
    if(act(compose(g,f),w,swap)!==act(g,act(f,w,swap),swap))failed++
  }
  function route(f:number,w:number){
    const top=act(f,w,swap),left=eta[w]!,right=eta[top]!,bottom=image(f,left)
    return {f,w,top,left,right,bottom,same:right===bottom}
  }
  const all=four.flatMap(f=>four.map(w=>route(f,w)))
  const errors=all.filter(a=>!a.same)
  return {id,failed,eta,all,now:route(p.map!,p.pair!),errors,natural:id&&!failed&&!errors.length}
}
const values:Text[]=[['0','0'],['1','1']]
export const models:Collection={
  ...logical,...sets,
  naturality:lab({
    cue:/自然变换|函子(?:律|性)?|交换图(?:表)?|图表交换|范畴论入门|natural transformation|commutative diagram|\bfunctors?\b/i,
    title:['函子、交换图与自然变换','Functors, commutative diagrams and natural transformations'],
    why:['沿一个方框走两条路，这次终点相同，换个输入或换一条箭头还相同吗？','Two routes agree for this input. What happens when you change the input or the arrow?'],
    controls:[pick('map','箭头 f','Arrow f',[['常值 0','Always 0'],['恒等','Identity'],['对调','Flip'],['常值 1','Always 1']],2),
      pick('pair','输入对','Input pair',four.map(n=>[pairWord(n),pairWord(n)]),1),
      ...four.map(i=>pick('v'+i,'η 对 '+pairWord(i),'η on '+pairWord(i),values,Number(i===3))),
      pick('swap','F 的规则','F rule',[['逐项作用','Map each'],['映射后交换','Map and swap']])],
    duration:6,compare:['v2',1,0],
    fields:[['count','不交换的输入数','Mismatched cases','',0],['first','先向右的终点','Right first','',0],['second','先向下的终点','Down first','',0],
      ['id','保持恒等','Identity preserved'],['compose','复合失败数','Composition failures','',0],['ok','自然变换','Natural transformation']],
    inline:['first','second','count','ok','id','compose'],
    data:(p,t,zh)=>{
      const a=square(p),yn=(v:boolean)=>v?zh?'是':'Yes':zh?'否':'No'
      return [t===6?a.errors.length:'—',t>=2?a.now.right:'—',t>=4?a.now.bottom:'—',yn(a.id),a.failed,t===6?yn(a.natural):'—']
    },
    marks:()=>[stop('start','看输入','Input',0),stop('right','先向右','Right first',2),stop('down','先向下','Down first',4),stop('end','查遍箭头','All arrows',6)],
    hint:['点 η 表里的输出补箭头。逐项映射后再取值，和先取值再映射比较。再检查恒等与复合。','Edit η. Map a pair before selecting a value or select before mapping. Check identity and composition too.'],
    note:(p,t,zh)=>{
      const a=square(p)
      if(!a.id)return zh?'把恒等箭头送过去，01 竟变成 10。连函子的恒等律都没过。':'The identity sends 01 to 10 after the swap. This already violates the functor identity law.'
      if(t<6)return zh?'先右后下看 η 对新数对的输出。先下后右看原来的输出经 f 到哪里。':'Right then down applies η to the new pair. Down then right applies f to the old output.'
      const b=a.errors[0]
      return !b?(zh?'4 条箭头、每条 4 对输入全都对得上。这是这里的自然变换。':'All four arrows agree on all four inputs. This is natural here.'):
        (zh?'有反例。f 把 01 依次送到 ':'A counterexample. Images of 0,1 are ')+pairWord(b.f)+(zh?'，输入 ':' and input is ')+pairWord(b.w)+(zh?'，两路分别得到 ':' with outputs ')+b.right+' / '+b.bottom
    },
    assume:['源范畴只有 X={0,1} 和 4 个自映射。目标是 Set，F 送到有序对，G 是包含函子。复合检查 4 × 4 × 4 次。结论只限此范畴。','One source object X={0,1}, all four endomorphisms. Target Set. F takes pairs and G is inclusion. Check composition on 64 inputs.'],
    caption:['01 表示有序对 (0, 1)。点上面的表改 η，点左上角换输入。','01 denotes (0, 1). Edit η in the top row. Tap the upper left to change input.'],
    math:[tex`\eta_X\circ F(f)=G(f)\circ\eta_X`],
    source:'The Stacks Project · Categories, 4.2, Functors and morphisms of functors',
  }),
}
