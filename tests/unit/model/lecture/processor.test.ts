/* eslint-disable vitest/expect-expect, vitest/no-conditional-expect -- migrated reference pure tests keep their original loop/helper/message assertions */
import { expect,it } from 'vitest'

import { machine,pipe,scan } from '../../../../src/core/model/lecture/labs/processor.js'
import { race,reduceGraph,schedule } from '../../../../src/core/model/lecture/labs/processor-os.js'
import {matches} from '../../../../src/core/model/lecture/physics/choose.js'
import { setup,topics } from './lab-examples.js'
it('取指后 PC 递增，加法不写内存，8 位回绕',()=>{
  const p=setup('fetchcycle')
  expect(machine(p,1)).toMatchObject({pc:1,ir:72})
  expect(machine(p,6)).toMatchObject({mem:5,reg:6})
  expect(machine({...p,x:255},9).mem).toBe(0)
  for(const inc of [-32,-1,0,1,31]){
    const s=machine({...p,address:63,inc},6)
    expect(s.arg).toBe(inc)
    expect(machine({...p,inc},9).mem).toBe((261+inc)%256)
  }
})
it('RAW 冒险始终按数据可用时间准入，阻塞周期没有重复算 IF 的暂停',()=>{
  for(const [dependency,forward,end] of [[0,1,7],[0,0,7],[1,0,11],[1,1,8]] as const){
    const a=pipe({dependency,forward})
    expect(a.end).toBe(end)
    expect(a.rows[0]!.end).toBe(5)
    expect(7+a.stalls).toBe(end)
    for(const row of a.rows)expect(row.states.filter(x=>x&&x!=='!'&&x!=='·')).toEqual(['IF','ID','EX','M','W'])
  }
  expect(pipe(setup('pipeline')).rows[1]!.states[3]).toBe('!')
})
it('cache 行列扫描访问同一批地址，命中和缺失不重不漏',()=>{
  const p=setup('cache')
  expect(scan(p,16)).toMatchObject({hits:12,misses:4,cycles:56})
  expect(scan({...p,order:1},16)).toMatchObject({misses:16,cycles:176})
  expect(scan({...p,block:1},16).hits).toBe(0)
  for(const side of [2,5,16]){
    const r=[0,1].map(order=>scan({...p,side,order,pad:1},side**2))
    for(const a of r)expect(a.hits+a.misses).toBe(side**2)
    const sets=r.map(a=>new Set(a.log.map(b=>b.addr)))
    expect(sets[0]).toEqual(sets[1])
  }
})
it('调度只在换人时收费，零开销时总时间守恒',()=>{
  const p=setup('scheduling')
  expect(schedule(p)).toMatchObject({first:[0,3,6],switches:5,end:19})
  expect(schedule({...p,quantum:1})).toMatchObject({first:[0,2,4],switches:10,end:24})
  expect(schedule({...p,policy:1}).first).toEqual([8,3,0])
  expect(schedule({...p,policy:0}).first).toEqual([0,9,14])
  for(const policy of [0,1,2])for(const cost of [0,1,10]){
    const r=schedule({...p,policy,cost,quantum:1,a:300})
    expect(r.end).toBe(306+r.switches*cost)
    expect(r.bars.every((b,i)=>!i||r.bars[i-1]!.end+b.cost===b.start)).toBe(true)
  }
})
it('两个三步操作的 20 个交错，只有 2 个完全串行，锁保护全部交错',()=>{
  const p=setup('interleave')
  expect(race(p,6)).toMatchObject({x:1,local:[1,1],order:[0,1,0,1,0,1]})
  const seen=new Set<string>()
  let kept=0
  for(let order=1;order<=20;order++){
    const a=race({...p,order},6)
    seen.add(a.order.join(''))
    kept+=Number(a.x===2)
    expect(race({...p,order,lock:1,x:-10},6).x).toBe(-8)
  }
  expect([seen.size,kept]).toEqual([20,2])
})
it('有环不一定死锁，归还前后资源总数不变',()=>{
  const p=setup('deadlock')
  expect(reduceGraph(p).done).toEqual([2,1,0])
  expect(reduceGraph({...p,extra:0}).blocked).toBe(2)
  for(const extra of [0,1,2])for(const second of [0,1])for(let i=0;i<5;i++){
    const a=reduceGraph({extra,second},i)
    expect(a.free.map((v,k)=>v+a.hold.reduce((n,h,j)=>n+(a.done.includes(j)?0:h[k]!),0))).toEqual(a.cap)
    if(i===4)expect(a.left).toBe(!extra&&!second?2:0)
  }
})
it('普通说法和容易混的词',()=>topics({
  fetchcycle:['取指','指令周期','instruction cycle'],pipeline:['指令流水线','数据冒险','instruction pipeline'],
  cache:['cache','空间局部性','高速缓存'],scheduling:['CPU 调度','进程','时间片轮转','round robin'],
  interleave:['线程','互斥锁','竞态条件','race condition'],deadlock:['死锁','deadlock','资源分配图'],
},['工作进程','历史进程','课程进程','手术的进程','工厂流水线','谈判陷入死锁']))

it('新增的相邻课题只命中对应实验',()=>{
  expect(matches('HTTP Cache')).toEqual(['httpcache'])
  expect(matches('KV cache')).toEqual(['kvreuse'])
})
