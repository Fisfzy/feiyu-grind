/* eslint-disable vitest/no-conditional-expect, vitest/valid-expect -- migrated reference pure tests keep their original loop/helper/message assertions */
import { expect, it } from 'vitest'

import { inputs, ints } from '../../../../src/core/model/lecture/labs/step-film.js'
import { ancestors, roots, unionSteps } from '../../../../src/core/model/lecture/labs/structures.js'
import { arraySteps,hashSteps, home, lanes } from '../../../../src/core/model/lecture/labs/structures-linear.js'
import { heapSteps,treeSteps } from '../../../../src/core/model/lecture/labs/structures-tree.js'
import { checkModel,modelOf, studies } from '../../../../src/core/model/lecture/physics/registry.js'
import { LAB_INPUTS, StepSchema } from '../../../../src/core/model/lecture/schema.js'
import { setup, topics } from './lab-examples.js'

it('C01–06 短课题互不抢占；讲稿和圈选能带齐本题的键',()=>{
  topics({bst:['二叉树','二叉搜索树','BST','binary search tree'],heap:['优先队列','最小堆','binary heap'],
    probing:['哈希表','散列表','linear probing'],lifo:['栈','队列','栈和队列','stack and queue'],
    growing:['动态数组','数组扩容','dynamic array'],disjoint:['并查集','union-find','path compression']},
  ['技术栈','龙门客栈','堆内存','分配堆区','二叉堆排序','工作进程'])
  for(const model of Object.keys(studies))expect(modelOf(model)!.controls.length,model).toBeLessThanOrEqual(LAB_INPUTS)
  const action={type:'physics',id:'tree',model:'bst',params:Object.entries(setup('bst')).map(([key,value])=>({key,value}))} as const
  expect(StepSchema.safeParse({say:'查找。',do:action}).success).toBe(true)
  expect(checkModel(action)).toEqual([])
  expect(checkModel({...action,params:[{key:'key',value:1.5}]})).not.toEqual([])
})

it('C01 查同一个 7 用 7 次或 3 次。删叶、删单支和有两支的根后，中序仍是去重的升序',()=>{
  const run=(mode=0,key=7,order=0)=>treeSteps(setup('bst',{order,mode,key})).at(-1)!
  expect([run(0,7,1).count,run().count]).toEqual([7,3])
  expect(run(2,4).slots.find(x=>x.up===null)!.key).toBe(5)
  for (const order of [0,1,2]) for (const mode of [0,1,2]) for(const key of ints(9)) {
    const wanted=new Set(ints(7,1))
    if (mode===1) wanted.add(key)
    if (mode===2) wanted.delete(key)
    const nodes=run(mode,key,order).slots
    expect(nodes.map(n=>n.key)).toEqual([...wanted].sort((a,b)=>a-b))
    for(const node of nodes.filter(n=>n.up!==null)) expect(nodes.find(u=>u.key===node.up)?.depth).toBe(node.depth-1)
  }
  const same=setup('bst',{mode:2,key:-8,...Object.fromEntries(ints(7,1).map(i=>['v'+i,-8]))})
  expect(treeSteps(same).at(-1)!.slots).toEqual([])
})

it('C02 兄弟无须排序，出队只有最高优先级的一个。重复键也不丢',()=>{
  for(const maxHeap of [0,1])for(const v7 of [1,4,9,-2]){
    const p=setup('heap',{maxHeap,v7}),v=inputs(p,7),pages=heapSteps(p)
    if(!maxHeap) expect(pages[0]!.heap.map(i=>v[i])).toEqual([2,7,4,9,8,5])
    for(const a of pages.filter(x=>x.mark?.[0]==='top'||x.mark?.[0]==='end')) {
      for(let j=1;j<a.heap.length;j++) {
        const parent=v[a.heap[(j-1)>>1]!]!,child=v[a.heap[j]!]!
        expect(maxHeap?parent>=child:parent<=child).toBe(true)
      }
    }
    const end=pages.at(-1)!
    expect(v[end.removed!]).toBe(maxHeap?Math.max(...v):Math.min(...v))
    expect([...end.heap,end.removed].sort()).toEqual(ints(7))
  }
})

it('C03 19 的路径随扩容从 3→4→5 变成 3→4。负数、绕回和未命中，重放不漏键',()=>{
  const run=(extra={})=>hashSteps(setup('probing',extra)).at(-1)!
  expect(run({limit:1}).trail).toEqual([3,4,5])
  expect(run().trail).toEqual([3,4])
  expect(home(-1,8)).toBe(7)
  const a=run({limit:1,v1:-1,v2:7,v3:15,v4:23,v5:23,key:31})
  expect(a.hit).toBe(false)
  expect(a.trail).toEqual([7,0,1,2,3])
  expect(a.cells.size).toBe(4)
  for (const slots of [2,3,5,17,100003]) {
    const m=run({slots})
    expect([...m.cells.values()].sort((x,y)=>x-y)).toEqual([3,5,7,11,19])
    expect(m.cells.get(m.trail.at(-1)!)).toBe(19)
  }
})

it('C04 先放 2 个就取，栈和队列的后续顺序。只放 1 个时首项相同，每个编号恰好出一次',()=>{
  for(const after of ints(5,1)) {
    const a=lanes(setup('lifo',{after})).at(-1)!
    if(after===2) expect(a.popped).toEqual([1,4,3,2,0])
    expect(a.popped[0]).toBe(after-1)
    expect(a.served).toEqual(ints(5))
    expect(a.popped.sort()).toEqual(a.served)
  }
})

it('C05 翻倍和逐个增容，固定数组满时失败。即使快进也守住总写入数',()=>{
  for(const n of [1,4,5,9,33,67,1000000]) for(const cap of [1,4,10,37])for (const growth of [0,1,2]){
    const end=arraySteps(setup('growing',{n,cap,growth})).at(-1)!
    const size=growth===2?Math.min(n,cap):n
    let capacity=cap
    while (capacity<size) capacity*=2
    const sum=growth===1?Math.max(0,(size-cap)*(size+cap-1)/2):capacity-cap
    expect([end.copied,end.size]).toEqual([sum,size])
    expect(end.cap).toBeGreaterThanOrEqual(size)
  }
  expect(arraySteps(setup('growing'))[7]).toMatchObject({size:5,cap:8,writes:5,copied:4})
})

it('C06 7→6→4→0 变成 7→0。每条捷径前后根和分组完全相同，未合并的单点也成立',()=>{
  for (const joins of ints(8))for(const key of ints(8)){
    const a=unionSteps(setup('disjoint',{joins,key})), before=a.find(x=>x.stage==='find')!,end=a.at(-1)!
    if (joins===7&&key===7)expect(ancestors(before.parent,key)).toEqual([7,6,4,0])
    expect(roots(before.parent)).toEqual(roots(end.parent))
    expect(new Set(roots(end.parent)).size).toBe(8-joins)
    expect(ancestors(end.parent,key).length).toBeLessThanOrEqual(2)
  }
})
