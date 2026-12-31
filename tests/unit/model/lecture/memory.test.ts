/* eslint-disable vitest/expect-expect -- migrated reference pure tests keep their original loop/helper/message assertions */
import {expect,it} from 'vitest'

import {atAddress,pager,parityWord,translate} from '../../../../src/core/model/lecture/labs/memory.js'
import {routeIP,saw,windowTrace} from '../../../../src/core/model/lecture/labs/memory-net.js'
import {setup,topics} from './lab-examples.js'
it('映射只换页号，TLB 未命中仍可常驻',()=>{
  const p=setup('addressmap')
  expect(translate(p)).toMatchObject({vpn:2,pfn:5,offset:291,pa:20771})
  expect(atAddress(p,4)).toMatchObject({miss:true,fault:false,valid:true})
  for(const virtual of [0,4095,4096,2**32-1])for(const mode of [0,1,2]){
    const a=atAddress({...p,virtual,mode},translate({...p,mode}).path.length-1)
    expect(a.pa%a.bytes).toBe(virtual%a.bytes)
    expect(a.fault).toBe(mode===2)
  }
})
it('FIFO 的 Belady 反例与 LRU 包含关系',()=>{
  const p=setup('eviction')
  expect([3,4].map(frames=>pager({...p,frames}).faults)).toEqual([9,10])
  expect(pager({...p,frames:4,policy:1}).faults).toBe(8)
  expect(pager({...p,frames:1,v1:1,v2:1,v3:1,v4:1,v5:1}).faults).toBe(1)
  for(let t=1;t<=12;t++)for(let frames=1;frames<=5;frames++){
    const x={...p,frames,policy:1},larger=pager({...x,frames:frames+1},t)
    expect(pager(x,t).queue.every(v=>larger.queue.includes(v))).toBe(true)
  }
})
it('偶校验只检出奇数次翻转',()=>{
  const p=setup('parity')
  expect(parityWord(p)).toMatchObject({data:66,count:2,detected:0})
  for(const byte of [0,65,255])for(let mask=0;mask<=511;mask++){
    const a=parityWord({byte,mask})
    if(a.detected!==a.count%2||a.sent!==(a.received^mask))throw Error('parity')
  }
})
it('逐跳选择最具体路由，二次分片偏移可重组，禁止分片时明确丢弃',()=>{
  const p=setup('iproute')
  const r=routeIP(p)
  expect([0,127,128,191,192,255].map(dest=>routeIP({...p,dest}).chosen.bits)).toEqual([24,24,25,25,26,26])
  expect(r.first.map(v=>v.size)).toEqual([1480,1480,1040])
  expect(r.next.map(v=>v.start/8)).toEqual([0,75,150,185,260,335,370,445])
  expect(routeIP({...p,df:1}).drop).toBe(1)
  expect(routeIP({...p,df:1,payload:1000}).drop).toBe(2)
  for(const payload of [1,48,49,4000,65515])for(const next of [68,619,621,1500,65535]){
    const a=routeIP({...p,payload,next})
    let start=0
    for(const b of a.next){
      if(start!==b.start||b.start%8||b.size+20>next||b.more!==(start+b.size<payload))throw Error('fragment boundary')
      start+=b.size
    }
    expect(start).toBe(payload)
  }
})
it('滑窗不越界，缺口不能提前确认，每个单丢段都可恢复',()=>{
  const p=setup('tcpwindow')
  const log=windowTrace(p)
  expect(log[11]).toMatchObject({kind:'fast',retry:2,base:1})
  expect(log[12]!.base).toBe(5)
  expect(windowTrace({...p,window:1}).some(v=>v.kind==='timeout')).toBe(true)
  for(let window=1;window<=8;window++)for(let loss=0;loss<=8;loss++){
    const a=windowTrace({window,loss})
    expect(a.at(-1)).toMatchObject({base:8,retry:loss})
    for(const v of a)if(v.next-v.base>window||v.stored.includes(v.base+1)||v.base>v.stored.length)throw Error('bad ACK')
  }
})
it('Reno 轮次近似，增长、减半、超时重启互相区分',()=>{
  const p=setup('congestion')
  expect(saw(p).slice(0,9).map(v=>v.cwnd)).toEqual([1,2,4,8,9,10,11,12,6])
  expect(saw({...p,timeout:1})[8]).toMatchObject({cwnd:1,threshold:6})
  for(const lossAt of [4,9,32])for(const threshold of [2,32])for(const timeout of [0,1]){
    const a=saw({lossAt,threshold,timeout})
    expect(a.every((v,i)=>!i||a[i-1]!.cwnd<lossAt||v.threshold===Math.max(2,Math.floor(a[i-1]!.cwnd/2)))).toBe(true)
  }
})
it('内存和传输课题，排除同名算法和日常问题',()=>topics({
  addressmap:['虚拟内存','页表','TLB','virtual memory'],eviction:['页面置换','LRU','Belady 异常','page replacement'],
  parity:['奇偶校验','偶校验','parity bit'],iproute:['IP 分片','最长前缀匹配','IPv4 fragmentation'],
  tcpwindow:['TCP 滑动窗口','丢包重传 TCP 滑动窗口','TCP flow control'],
  congestion:['拥塞控制','TCP 拥塞窗口','TCP congestion control'],
},['工作表格','交通拥塞控制','滑动窗口算法题','身份证校验位','字符串最长前缀']))
