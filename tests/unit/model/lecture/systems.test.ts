/* eslint-disable vitest/expect-expect, vitest/no-conditional-expect -- migrated reference pure tests keep their original loop/helper/message assertions */
import {expect,it} from 'vitest'

import {directories,isolation} from '../../../../src/core/model/lecture/labs/systems.js'
import {coherence,parallel,reorderFilm,reorderPlan} from '../../../../src/core/model/lecture/labs/systems-cpu.js'
import {setup,topics} from './lab-examples.js'
it('乱序、并行、文件系统及隔离的题目',()=>topics({
  reorder:['分支预测','乱序执行','out of order execution'],mesi:['MESI','伪共享','cache coherence'],
  speedup:['SIMD','GPU 并行','Amdahl law'],inode:['inode','硬链接','journal recovery'],
  container:['Docker','虚拟机','容器','容器与虚拟机','container isolation','virtual machines'],
},['盛水容器','密闭容器','Redis 缓存一致性','Java 虚拟机','物流容器']))
it('乱序完成、有序提交。分支方向唯一决定最终结果',()=>{
  expect(reorderPlan(setup('reorder'))).toMatchObject({ready:[6,2,7,9],retire:[7,8,9,10]})
  for(const cycles of [4,8,18])for(const ordered of [0,1])for(const predict of [0,1])for(const taken of [0,1]){
    const p={cycles,predict,taken,ordered},v=reorderPlan(p)
    expect(v.retire.every((c,i)=>c>v.ready[i]!&&c>(v.retire[i-1]??0))).toBe(true)
    expect(reorderFilm.at(p,v.end).now.output).toBe(taken?7:3)
    expect(reorderFilm.at(p,v.branch).now.squash).toBe(!ordered&&predict!==taken)
  }
})
it('MESI 先共享、再独占、再交接。同一行没有两份修改态',()=>{
  const a=coherence(setup('mesi'))
  expect(a[2]!.pages).toEqual([['S','I'],['S','I']])
  expect(a.at(-1)!.invalid).toBe(4)
  for(const rounds of [1,2,12])for(const split of [0,1]){
    const rows=coherence({rounds,split})
    expect(rows.at(-1)!.invalid).toBe(split?0:rounds*2)
    expect(rows.at(-1)!.data).toEqual([rounds,rounds])
    for(const row of rows)for(const k of [0,1]){
      const c=row.pages.map(q=>q[k])
      if(c.includes('M')||c.includes('E'))expect(c).toContain('I')
    }
  }
})
it('Amdahl 两端和 SIMT 分支互补',()=>{
  const p=setup('speedup')
  expect(parallel(p,4).span).toBeCloseTo(10.9)
  expect(parallel({...p,serial:0},4).speed).toBe(100)
  expect(parallel({...p,serial:100},4).speed).toBe(1)
  expect(parallel({...p,mask:0},4).util).toBe(100)
  expect(parallel(p,4).util).toBe(50)
  for(let mask=0;mask<256;mask++)expect(parallel({...p,mask},4).util).toBe(parallel({...p,mask:255-mask},4).util)
})
it('名字和打开状态独立。日志有提交才重放，恢复后目录计数相符',()=>{
  expect(directories({open:1})[3]).toMatchObject({exists:true,n:0})
  expect(directories({open:0})[3]!.exists).toBe(false)
  for(let cut=0;cut<=4;cut++){
    const rows=directories({cut,crash:1}),f=rows.at(-1)!
    expect(f.n).toBe(cut<2?2:1)
    expect(f.n).toBe(+f.A + +f.B)
    if(cut===3)expect(rows.at(-2)).toMatchObject({A:false,B:true,n:2})
  }
})
it('容器共享内核，虚拟机共享宿主。故障按依赖传播',()=>{
  expect(isolation(setup('container')).b).toBe(false)
  expect(isolation({vm:1,event:1}).b).toBe(true)
  for(const vm of [0,1])for(const event of [0,1,2]){
    const a=isolation({vm,event})
    expect(a.a).toBe(false)
    expect(a.b).toBe(event===0||event===1&&!!vm)
    expect(a.b&&(!a.host||!a.kernelB)).toBe(false)
  }
})
