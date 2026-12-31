import { expect,it } from 'vitest'

import { bubble, edges,passes, stack, walk } from '../../../../src/core/model/lecture/labs/computer.js'

it('冒泡 · 最小数一趟只向左挪一格，每一步都是原数组的置换',()=>{
  const p={v1:5,v2:2,v3:4,v4:3,v5:1}
  expect(bubble(p,3.2).order).toEqual([1,2,3,4,0])
  expect(bubble(p,3.2).slot).toBe(4)
  for(const q of [p,{...p,v2:1,v3:0,v4:5},{...p,v1:0,v2:0,v3:0,v4:0,v5:0}]){
    const {frames,order,values}=passes(q)
    expect(order).toEqual([0,1,2,3,4].sort((a,b)=>values[a]!-values[b]!))
    for(const f of frames)expect([...f.order].sort()).toEqual([0,1,2,3,4])
  }
  expect(passes({v1:0,v2:0,v3:0,v4:0,v5:0}).frames).toHaveLength(4)
})
it('阶乘 · 调用和返回次数相等，0 的阶乘为 1',()=>{
  expect(stack({input:4},2.4).frames).toEqual([4,3,2,1,0])
  expect(stack({input:0},.6).returned).toBe(1)
  expect(stack({input:4},5.4).returned).toBe(24)
  for(let input=0;input<=7;input++){
    const limit=2*input+1
    for(let t=0;t<=limit;t++)expect(stack({input},t*.6).level).toBe(Math.min(t+1,limit-t))
    expect(stack({input},limit*.6).frames).toEqual([])
  }
})
it('图搜索 · 无向边双向等长，广度优先还原最短路，深度优先会绕远',()=>{
  const route=(root:number,method:number,end:number)=>{
    const a=walk({root,method},7)
    expect(new Set(a.order).size).toBe(7)
    let count=0
    for(let j=end-1;j!==root-1;j=a.parent[j]!){
      expect(edges.some(pair=>pair.includes(j)&&pair.includes(a.parent[j]!))).toBe(true)
      expect(++count).toBeLessThan(7)
    }
    return count
  }
  expect(route(1,0,7)).toBe(3)
  expect(route(1,1,7)).toBe(5)
  expect(route(7,0,7)).toBe(0)
  for(let i=1;i<=7;i++)expect(route(i,0,7)).toBe(route(7,0,i))
})

import { flight,links } from '../../../../src/core/model/lecture/labs/computer.js'

it('改接 · 原尾段仍在，顺序颠倒会自环',()=>{
  for(const after of [0,1]){
    const ok=links({after,order:0},6),broken=links({after,order:1},6)
    expect(ok.path).toEqual(after?[0,1,3,2]:[0,3,1,2])
    expect(ok.path.filter(i=>i!==3)).toEqual([0,1,2])
    expect(broken.next[3]).toBe(3);expect(broken.cycle).toBe(true)
    expect(links({after,order:1},0).next).toEqual([1,2,-1,-1])
  }
})
it('请求 · 两端互换往返时间相同，带宽加倍只缩短发送',()=>{
  const p={request:1000,reply:500,rate:2,distance:400}
  expect(flight(p,0).end).toBe(10)
  expect(flight(p,1).forward.received).toBe(0)
  expect(flight(p,5).back.received).toBe(1)
  expect(flight({...p,rate:4},1).end).toBe(7)
  expect(flight({...p,request:500,reply:1000},1).end).toBe(flight(p,1).end)
})

it('零传播距离仍有串行发送时长，首尾比特坐标都在链路上',()=>{
  const p={distance:0,rate:1000,request:1_000_000,reply:500}
  expect(flight(p,0).send).toBe(8)
  for(const t of [0,2,4,4.002]){
    const {forward,back}=flight(p,t)
    for(const f of [forward,back]){
      expect(f.front>=f.back&&f.back>=0&&f.front<=1).toBe(true)
      expect(f.received>=0&&f.received<=1).toBe(true)
    }
  }
  expect(flight(p,2).forward.received).toBe(.5)
  expect(flight(p,5).back.received).toBe(1)
  expect(stack({input:18},23).returned).toBe(6402373705728000)
})
