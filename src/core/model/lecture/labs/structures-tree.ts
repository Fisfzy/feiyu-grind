import type { Collection } from './definitions.js'
import type { Params,Text } from './lab-kit.js'
import { lab, pick, tex } from './lab-kit.js'
import type { Page } from './step-film.js'
import { completion,film, inputs, ints, keyInput, listControls } from './step-film.js'

// C01. 排序的输入可以把未平衡的搜索树拉成一条链。左右指针由实际插入和删除得到。
export interface TreeNode {key:number;left?:TreeNode|undefined;right?:TreeNode|undefined}
export interface TreeSlot {key:number;up:number|null;depth:number}
export function inorder(root?:TreeNode,up:number|null=null,depth=0):TreeSlot[]{
  return root?[...inorder(root.left,root.key,depth+1),{key:root.key,up,depth},...inorder(root.right,root.key,depth+1)]:[]
}
export const treeInput=(p:Params)=>{
  const keys=inputs(p,7)
  return p.order?keys.sort((a,b)=>p.order===1?a-b:b-a):keys
}
interface TreePage extends Page {
  slots:TreeSlot[]; path:number[]; stage:'build'|'seek'|'replace'|'finish'; used:number
  count:number; found:boolean
}
export function treeSteps(p:Params):TreePage[] {
  const keys=treeInput(p), k=p.key!, mode=p.mode!
  let root:TreeNode|undefined, count=0, used=0, found=false
  const pages:TreePage[]=[]
  function save(stage:TreePage['stage'],path:number[],line:Text,mark?:Page['mark']) {
    pages.push({stage,path:[...path],slots:inorder(root),used,line,count,found,...(mark?{mark}:{})})
  }
  function put(v:number) {
    const path:number[]=[]
    if (!root) {root={key:v};return {path,added:true}}
    let a=root
    for (;;) {
      path.push(a.key)
      if (v===a.key) return {path,added:false}
      const side=v<a.key?'left':'right'
      if (!a[side]) {a[side]={key:v};return {path,added:true}}
      a=a[side]!
    }
  }
  save('build',[],['按这排数从左到右插入。','Insert these keys from left to right.'])
  for(const v of keys) {
    const {path,added}=put(v)
    used++
    if (added) path.push(v)
    save('build',path,added?[`插入 ${v}，沿途小的走左边，大的走右边。`,`Insert ${v}. Smaller goes left, larger goes right.`]
      :[`已有 ${v}，不重复插入。`,`Key ${v} already exists. Skip the duplicate.`],
    used===keys.length?['built','建好树','Built']:undefined)
  }
  const path:number[]=[]
  let node=root, parent:TreeNode|undefined
  while (node) {
    path.push(node.key)
    count++
    found=k===node.key
    const sign=found?'=':k<node.key?'<':'>'
    const pair=`${k} ${sign} ${node.key}`
    save('seek',path,[pair+(found?'，找到了。':k<node.key?'，往左。':'，往右。'),
      pair+(found?'. Found.':k<node.key?'. Go left.':'. Go right.')],count===1?['first','比根节点','Check root']:undefined)
    if(found) break
    parent=node
    node=k<node.key?node.left:node.right
  }
  let line:Text=found?[`找到 ${k}，比较了 ${count} 次。`,`Found ${k} in ${count} checks.`]
    :[`下一条边为空，树里没有 ${k}。`,`No child here. Key ${k} is absent.`]
  if (mode===1) {
    if (found) line=[`键 ${k} 已有，树保持原样。`,`Key ${k} already exists. Nothing changes.`]
    else {put(k);path.push(k);line=[`在第 1 个空位接入 ${k}。`,`Attach ${k} at the first empty link.`]}
  }
  if (mode===2 && node) {
    let child=node.left??node.right
    if (node.left && node.right) {
      let successor=node.right,before=node
      const route=[node.key,successor.key]
      while(successor.left) {before=successor;successor=successor.left;route.push(successor.key)}
      save('replace',route,[`右子树中最小的 ${successor.key} 可以接替 ${k}。`,
        `The minimum on the right, ${successor.key}, can replace ${k}.`],['successor','找后继','Successor'])
      if(before!==node) {before.left=successor.right;successor.right=node.right}
      successor.left=node.left
      child=successor
    }
    if (!parent) root=child
    else if (parent.left===node) parent.left=child
    else parent.right=child
    path.pop()
    if (child) path.push(child.key)
    line=child?[`删掉 ${k}，由 ${child.key} 接上。中序仍递增。`,`Remove ${k}. Link ${child.key} in its place. Inorder stays sorted.`]
      :[`删掉叶节点 ${k}，其余节点不动。`,`Remove leaf ${k}. All other nodes stay in place.`]
  }
  save('finish',path,line,completion('结果','Result'))
  return pages
}
export const treeFilm=film(treeSteps)

// C02. 数组下标从 1 示意；内部数组从 0。带原编号，两个相同的值也能跟着走。
export type HeapPage=Page & {heap:number[];lit:number[];removed:number|null;swaps:number}
export function heapSteps(p:Params):HeapPage[] {
  const values=inputs(p,7), h:number[]=[], out:HeapPage[]=[]
  let swaps=0,removed:number|null=null
  const val=(i:number)=>values[h[i]!]!
  function snap(lit:number[],line:Text,mark?:Page['mark']) {
    out.push({heap:[...h],lit,line,removed,swaps,...(mark?{mark}:{})})
  }
  const higher=(a:number,b:number)=>p.maxHeap?val(a)>val(b):val(a)<val(b)
  function swap(a:number,b:number){const v=h[a]!;h[a]=h[b]!;h[b]=v;swaps++}
  for (const id of ints(7)) {
    let i=h.length
    h.push(id)
    if(id===6) snap([i],[`先把 ${values[id]} 放进末格。`,`Put ${values[id]} in the next free slot.`],['append','放到末尾','Append'])
    while(i) {
      const j=Math.floor((i-1)/2)
      if(!higher(i,j)) break
      swap(i,j)
      if(id===6) snap([j,i],[`${val(j)} 的优先级更高，和父节点交换。`,`${val(j)} outranks its parent. Swap the two.`])
      i=j
    }
    if(id===5) {
      swaps=0
      snap([],['先看父子。左右两个孩子之间没有大小规定。','Compare parent and child. Siblings can occur in either order.'])
    }
  }
  snap([0],['现在堆顶优先级最高。下一步取出它。','The top now has highest priority. Remove it next.'],['top','上浮结束','After swim'])
  removed=h[0]!
  h[0]=h.pop()!
  snap([0],[`取出 ${values[removed]}，末尾的 ${val(0)} 补到堆顶。`,`Remove ${values[removed]}. Move the last key ${val(0)} to the root.`],['fill','末项补位','Refill root'])
  let i=0
  while(2*i+1<h.length) {
    let j=2*i+1
    if(j+1<h.length && higher(j+1,j)) j++
    if(!higher(j,i)) break
    swap(i,j)
    snap([i,j],[`选优先级更高的孩子 ${val(i)}，和父节点交换。`,`Swap with the higher-priority child, ${val(i)}.`])
    i=j
  }
  snap([0],[`新堆顶是 ${val(0)}。只有父子间的次序有保证。`,`The new top is ${val(0)}. Only parent–child order is guaranteed.`],completion('下沉结束','After sink'))
  return out
}
export const heapFilm=film(heapSteps)
export const treeModels:Collection={
  bst:lab({
    cue:/二叉(?:搜索|查找|排序)?树|\bBST\b|binary (?:search )?trees?\b/i,
    title:['二叉搜索树 · 查找、插入和删除','Binary search tree operations'],
    why:['7 个键按从小到大插入，找最大的还只要比 3 次吗？','Insert 7 increasing keys. Will 3 checks still find the largest?'],
    controls:[pick('order','插入顺序','Insert order',[['照输入','As entered'],['从小到大','Ascending'],['从大到小','Descending']],1),
      pick('mode','操作','Operation',[['查找','Search'],['插入','Insert'],['删除','Delete']]),keyInput('key','目标键','Target key',7),...listControls([4,2,6,1,3,5,7])],
    compare:['order',0,1],...treeFilm.clock,inline:['checks'],
    fields:[['checks','查找比较次数','Search checks'],['size','节点数','Nodes'],['height','树高（边数）','Height in edges'],['sorted','中序','Inorder']],
    data:(p,t)=>{
      const a=treeFilm.at(p,t).now
      return [a.count,a.slots.length,Math.max(-1,...a.slots.map(n=>n.depth)),a.slots.map(n=>n.key).join(' ')||'∅']
    },
    forecast:{direct:true,at:'end',label:'比较次数',en:'Search comparisons',unit:'',digits:0,
      scale:()=>({min:1,max:7,start:1,step:1}),read:(p,t)=>treeFilm.at(p,t).now.count,
      explain:(_,__,zh)=>zh?'查找只能从根往下走；插入顺序决定沿途要过几个节点。':'Search starts at the root. Insertion order determines the path.'},
    given:(_,zh)=>zh?'从左到右插入空树，不自动平衡。':'Insert left to right into an empty tree without balancing.',
    hint:['点一个节点，把它当成目标。换插入顺序，再走一遍。','Tap a node to target it. Change insertion order and replay.'],
    assume:['二叉搜索树（BST），不自动平衡，键相等只留 1 个。比较数只计建树后定位目标，不计找后继。空树高 −1。','Unbalanced BST. Ignore duplicates. Count target comparisons only, excluding construction and successor search. Empty height −1.'],
    math:[tex`k_\mathrm{left}<k_\mathrm{parent}<k_\mathrm{right}`],
    source:'Sedgewick & Wayne · Algorithms §3.2 · Binary Search Trees',
  }),
  heap:lab({
    cue:/优先队列|二叉堆|[大小][顶根]堆|最[小大]堆|堆的?(?:上浮|下沉|插入|删除)|^堆$|priority queue|(?:min|max|binary)[ -]heap|^heap$/i,
    title:['二叉堆与优先队列','Binary heap and priority queue'],
    why:['最小堆里，第 2 格一定排在第 3 格前面吗？','In a min-heap, must slot 2 hold a smaller key than slot 3?'],
    controls:[pick('maxHeap','优先级','Priority',[['小的先出','Min first'],['大的先出','Max first']]),...listControls([2,7,4,9,8,5,1])],
    compare:['maxHeap',1,0],...heapFilm.clock,inline:['order','top','removed'],
    fields:[['top','根的值','Root'],['order','按层读','Level order'],['removed','取出','Removed'],['swaps','交换次数','Swaps']],
    data:(p,t)=>{
      const a=heapFilm.at(p,t).now,v=inputs(p,7)
      return [v[a.heap[0]!]!,a.heap.map(i=>v[i]).join(' '),a.removed===null?'—':v[a.removed]!,a.swaps]
    },
    hint:['上下拖节点改优先级。盯住刚进来的那一项，看它走到哪层。','Drag a node vertically to change its key. Track the incoming item.'],
    assume:['前 6 项依次入二叉堆（binary heap），再插入第 7 项，取堆顶 1 次。编号从 1 开始，优先级相等时不上浮，下沉并列选左。','Build a binary heap from 6 inputs. Push item 7, then pop once. One-based slots. No swim on ties. Sink left on ties.'],
    math:[tex`\mathrm{parent}(i)=\lfloor i/2\rfloor,\quad i>1`],
    source:'Sedgewick & Wayne · Algorithms §2.4 · Priority Queues',
  }),
}
