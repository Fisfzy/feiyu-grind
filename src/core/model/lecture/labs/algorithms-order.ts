import type { Collection } from './definitions.js'
import type { Params,Text } from './lab-kit.js'
import { lab, pick, tex } from './lab-kit.js'
import { completion, film, inputs, ints, keyInput, listControls, type Page } from './step-film.js'

// C07. 半开区间 [l,r)。保留未排序的输入，让人能检验究竟丢掉了哪一段。
export function bounds(p:Params) {
  const a=inputs(p,7),key=p.key!,right=p.right===1
  const test=(v:number)=>right?v>key:v>=key
  const answer=a.findIndex(test),linear=answer<0?a.length:answer
  const sorted=a.every((v,i)=>!i||a[i-1]!<=v)
  const out:(Page&{lo:number;hi:number;mid:number;linear:number;sorted:boolean})[]=[]
  let lo=0,hi=a.length
  const edge=right?'＞':'≥',en=right?'>':'≥'
  const save=(mid:number,line:Text,mark?:Page['mark'])=>out.push({lo,hi,mid,linear,sorted,line,...(mark?{mark}:{})})
  save(-1,[`找第 1 个 ${edge} ${key} 的数。`,`Find the first value ${en} ${key}.`])
  while(lo<hi) {
    const mid=lo+Math.floor((hi-lo)/2),v=a[mid]!,keep=test(v)
    save(mid,keep?[`${v} ${edge} ${key}。位置 ${mid} 也可能是答案，把右边界移到这里。`,
      `${v} ${en} ${key}. Slot ${mid} is still possible. Move the upper bound here.`]:
      [`位置 ${mid} 不符合，左边界越过它。`,`Slot ${mid} fails. Set the lower bound one past it.`],
      out.length===1?['mid','看中点','Midpoint']:undefined)
    if(keep)hi=mid
    else lo=mid+1
    if(out.length===2) save(-1,['看留下的区间，右边界也可能是插入点。','The upper bound is a possible insertion point.'],['shrink','缩小区间','Narrow'])
  }
  save(-1,sorted?[`两端在 ${lo} 相遇。下标从 0 开始，7 表示末尾。`,
    `Both bounds meet at ${lo}. Indices start at 0. Index 7 means the end.`]:
    [`输入没排好。二分给 ${lo}，从左逐项检查给 ${linear}。即使碰巧相同也不保证正确。`,
    `Unsorted. Bisection gives ${lo}, linear scan ${linear}. Agreement would be a coincidence.`],completion('两端相遇','Bounds meet'))
  return out
}
export const boundFilm=film(bounds)

// C08. 基准在右端的 Lomuto 分区，和自顶向下的稳定归并。两边只数键之间的比较。
export type SortStep=Page & {
  ids:number[]; lo:number; hi:number; keys:number[]; pivot:number; buffer:number[]; count:number; kind:'merge'|'partition'|'done'|'start'
}
export function sortSteps(p:Params) {
  const ids=ints(8),v=inputs(p,8),quick=p.method!==0
  const pages:SortStep[]=[]
  let count=0,passes=0
  function snap(lo:number,hi:number,keys:number[],line:Text,pivot=-1,buffer:number[]=[],mark?:Page['mark']) {
    pages.push({lo,hi,ids:[...ids],keys,line,pivot,buffer:[...buffer],count,
      kind:!pages.length?'start':mark?.[0]==='end'?'done':quick?'partition':'merge',...(mark?{mark}:{})})
  }
  const val=(i:number)=>v[ids[i]!]!
  const swap=(a:number,b:number)=>{const k=ids[a]!;ids[a]=ids[b]!;ids[b]=k}
  function divide(l:number,r:number) {
    if (r<=l) return
    const m=(l+r)>>1
    if (quick) {
      if(p.method===2) swap(m,r)
      const key=val(r)
      let j=l
      for(let i=l;i<r;i++) {
        const a=val(i),left=a<=key
        count++
        if(left)swap(i,j++)
        snap(l,r,[left?j-1:i,r],left?[`${a} ≤ ${key}，归到左边。`,`${a} ≤ ${key}. Move it into the left partition.`]:
          [`${a} ＞ ${key}，暂留在右边。`,`${a} > ${key}. Leave it to the right.`],r,ids.slice(l,j))
      }
      swap(j,r); passes++
      snap(l,r,[j],[`基准 ${key} 就位，两边还剩 ${j-l} 和 ${r-j} 项。`,
        `Pivot ${key} is fixed. Remaining sizes are ${j-l} and ${r-j}.`],j,[],
        passes===1?['first','首次分区','First partition']:undefined)
      divide(l,j-1);divide(j+1,r)
    } else {
      divide(l,m);divide(m+1,r)
      let a=l,b=m+1
      const sorted:number[]=[]
      while(a<=m&&b<=r){
        const keys=[a,b],id=ids[val(a)<=val(b)?a++:b++]!
        count++
        sorted.push(id)
        snap(l,r,keys,[`比较两段的首项，先取 ${v[id]}。`,`Compare the fronts. Take ${v[id]} first.`],-1,sorted)
      }
      sorted.push(...ids.slice(a,m+1),...ids.slice(b,r+1))
      ids.splice(l,sorted.length,...sorted);passes++
      snap(l,r,[],['剩下一段直接接到尾部，不再比较。','Append the remainder without more comparisons.'],-1,sorted,
        passes===1?['first','首次归并','First merge']:undefined)
    }
  }
  snap(0,7,[],['同一排 8 个键，只算键和键比较的次数。','Eight keys. Count only key-to-key comparisons.'])
  divide(0,7)
  snap(0,7,[],[`排完了，共比较 ${count} 次。换一种分法再看。`,`Sorted in ${count} comparisons. Try a different split.`],-1,[],completion('排完','Sorted'))
  return pages
}
export const sortFilm=film(sortSteps)
export const orderModels:Collection={
  bisect:lab({
    title:['二分查找的左右边界','Binary search boundaries'],
    cue:/二分查找|二分搜索|折半查找|二分.{0,4}左右边界|\bbinary search(?! trees?)|bisect_(?:left|right)|lower_bound|upper_bound/i,
    why:['中点正好是 2。找最左边的 2，能停吗？','The midpoint equals 2. Can we stop if we need the leftmost 2?'],
    controls:[pick('right','找哪一端','Boundary',[['第 1 个 ≥','First ≥'],['第 1 个 ＞','First >']]),keyInput('key','目标值','Target',2),...listControls([1,2,2,2,4,6,9])],
    compare:['right',1,0],...boundFilm.clock,inline:['left','upper'],
    fields:[['left','左边界','Lower bound'],['upper','右边界','Upper bound'],['mid','中点下标','Midpoint'],['check','有序','Sorted']],
    data:(p,t,zh)=>{const a=boundFilm.at(p,t).now;return [a.lo,a.hi,a.mid<0?'—':a.mid,zh?(a.sorted?'是':'否'):(a.sorted?'Yes':'No')]},
    forecast:{direct:true,at:'end',label:'算法停下的下标',en:'Final index',unit:'',digits:0,
      scale:()=>({min:0,max:7,start:3,step:1}),read:(p,t)=>boundFilm.at(p,t).now.lo,
      explain:(p,_,zh)=>zh?(p.right?'相等时还要往右找。':'相等时还要往左找。'):(p.right?'Move right on ties.':'Keep looking left on ties.')},
    given:(p,zh)=>(zh?'下标从 0 开始。找第 1 个 ':'Zero-based. Find the first ')+(p.right?'> ':'≥ ')+p.key,
    hint:['上下拖一个数，打破顺序，再和逐个检查比较。','Drag a value vertically to break the order. Compare with a linear scan.'],
    assume:['二分查找（binary search），7 项。查找区间左闭右开。完整升序足够，实际只需判断条件由假变真。未排序输入保留作反例。','Seven keys. Half-open interval. Ascending order suffices. Only a false-to-true partition is required. Unsorted cases are for checking the assumption.'],
    math:[tex`m=l+\lfloor(r-l)/2\rfloor`],source:'Python library reference · bisect_left / bisect_right',
  }),
  partition:lab({
    title:['快速排序与归并排序','Quicksort and mergesort'],
    cue:/快速排序|快排|归并排序|quick[ -]?sort|merge[ -]?sort|Lomuto/i,
    why:['给快速排序一排已经有序的数，每次拿末项分，会很省事吗？','For a sorted input, is a last-key quicksort pivot cheap?'],
    controls:[pick('method','分法','Split',[['归并','Merge'],['快排 · 末项','Quick · last'],['快排 · 中项','Quick · middle']],1),...listControls(ints(8,1))],
    compare:['method',0,1],...sortFilm.clock,inline:['count','values','buffer','pivot'],
    fields:[['count','键比较次数','Key comparisons'],['values','当前顺序','Current order'],['pivot','基准值','Pivot'],['buffer','临时结果','Partial result']],
    data:(p,t)=>{const a=sortFilm.at(p,t).now,v=inputs(p,8);return[a.count,a.ids.map(i=>v[i]).join(' '),a.pivot<0?'—':v[a.ids[a.pivot]!]!,a.buffer.map(i=>v[i]).join(' ')||'—']},
    hint:['上下拖一个数，再看第一次分区左右各几项。','Drag a key vertically. Check the size of each side after one partition.'],
    assume:['8 项。快速排序（quicksort）不打乱，末项或靠左中点作基准，等值放左边。归并排序（mergesort）平分，遇到相等先取左侧。只比较键，播放时间不计。','Eight keys. Lomuto quicksort without shuffle, last or lower-middle pivot. Ties go left. Top-down mergesort takes left on ties. Count key comparisons, not playback time.'],
    math:[tex`1+2+\cdots+(n-1)=n(n-1)/2`],source:'Sedgewick & Wayne · Algorithms §§2.2–2.3',
  }),
}
