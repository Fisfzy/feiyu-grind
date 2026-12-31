/* eslint-disable vitest/expect-expect -- migrated reference pure tests keep their original loop/helper/message assertions */
import {expect,it} from 'vitest'

import {decompose,nestedCost,recovery} from '../../../../src/core/model/lecture/labs/transactions.js'
import {delivered,httpPlan,requests,tlsTrace} from '../../../../src/core/model/lecture/labs/transactions-network.js'
import {setup,topics} from './lab-examples.js'
it('网络和数据库用语',()=>topics({
  handshake:['TLS','TLS 握手','TLS 1.3 handshake'],httpcache:['HTTP 缓存','HTTP/2','CDN','browser cache'],
  normalform:['数据库范式','函数依赖','无损分解','BCNF'],joincost:['查询优化','join order'],
  writelog:['WAL','预写日志','database crash recovery'],
},['TLS 1.2 握手','TLS 线程局部存储','连接顺序与电路','函数依赖注入']))
it('TLS 1.3 完整握手。握手流量密钥先于证书校验，身份错误不发送请求',()=>{
  expect(tlsTrace(setup('handshake'))[2]).toMatchObject({traffic:true,verified:false,app:false})
  for(const name of [0,1])for(const chain of [0,1]){
    const rows=tlsTrace({name,chain})
    expect(rows.at(-1)?.app).toBe(!!name&&!!chain)
    expect(rows.every(v=>!v.app||v.verified&&v.traffic)).toBe(true)
  }
})
it('新鲜度边界，304 节省正文，交错不增加链路传输能力',()=>{
  const p=setup('httpcache')
  expect(httpPlan(p)).toMatchObject({small:26,end:105})
  expect(httpPlan({...p,h2:0})).toMatchObject({small:105,end:105})
  expect(httpPlan({...p,cached:1})).toMatchObject({end:20,objects:0,unchanged:true})
  expect(httpPlan({...p,cached:1,age:59}).end).toBe(0)
  for(const h2 of [0,1])for(const edge of [0,1])for(const large of [.6,70,150]){
    const q={...p,h2,edge,large},a=httpPlan(q)
    requests(q).forEach((row,i)=>{
      const v=delivered(q,i)
      expect(v.small*p.small!+v.large*large).toBeCloseTo(Math.max(0,row.time-a.start))
    })
    expect(a.end).toBeCloseTo(a.rtt+large+p.small!)
  }
})
it('课程决定教室。错误的拆法可能恰巧还原，不能保证无损',()=>{
  expect(decompose(setup('normalform')).extra).toBe(2)
  for(const byStudent of [0,1])for(const same of [0,1])for(const both of [0,1]){
    const a=decompose({byStudent,same,both})
    expect(a.extra).toBe(byStudent&&both&&!same?2:0)
    expect(a.joined.length-a.extra).toBe(a.data.length)
  }
})
it('连接顺序改变中间行数，但不改变输出',()=>{
  const p=setup('joincost')
  expect(nestedCost(p)).toMatchObject({cost:720,inter:80,out:10})
  expect(nestedCost({...p,right:1})).toMatchObject({cost:160,inter:10,out:10})
  for(const a of [0,1,8,9])for(const c of [0,1,8,9]){
    const r=nestedCost({...p,a,c}),s=nestedCost({...p,a,c,right:1})
    expect(r.out).toBe(s.out)
    expect(r.cost).toBe(nestedCost({...p,c:a,a:c,right:1}).cost)
  }
})
it('同步提交的落盘点先于确认，重复重启不累加',()=>{
  expect(recovery(setup('writelog')).at(-2)).toMatchObject({ack:true,disk:100,log:2,ram:null})
  for(let cut=0;cut<=5;cut++){
    const r=recovery(setup('writelog',{cut})),a=r.at(-1)!
    expect(a.disk).toBe(cut>=3?130:100)
    expect(a.redo).toBe(cut===3||cut===4)
    expect(r.every(s=>(!s.ack||s.log===2)&&(!s.lsn||s.log===2))).toBe(true)
  }
})
