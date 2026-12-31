/* eslint-disable vitest/expect-expect -- migrated reference pure tests keep their original loop/helper/message assertions */
import {expect,it} from 'vitest'

import {partitionTrace,relocate,ringFilm,stamps,vacant} from '../../../../src/core/model/lecture/labs/distributed.js'
import {elect,overlap} from '../../../../src/core/model/lecture/labs/distributed-consensus.js'
import {checkModel} from '../../../../src/core/model/lecture/physics/registry.js'
import {setup,topics} from './lab-examples.js'
it('网络与故障用语消歧',()=>topics({
  causalclock:['向量时钟','逻辑时钟','Lamport clock'],capnet:['CAP','CAP 定理','线性一致性','network partition'],
  raft:['Raft','Raft 选主'],bft:['PBFT','拜占庭容错','Byzantine fault tolerance'],hashring:['一致性哈希','hash ring'],
},['拜占庭帝国','Raft 游戏','baseball cap','market cap','Java happens-before relation']))
it('墙上时间平移不改变消息因果。逻辑时间大小不能反推因果',()=>{
  const x=stamps(setup('causalclock'))
  expect(x[2]).toMatchObject({local:3,v:[1,0]})
  expect(x[3]).toMatchObject({local:0,v:[1,3],logical:3})
  for(const delay of [0,1]){
    const a=stamps({delay,offset:0}),b=stamps({delay,offset:7})
    expect(a[3]).toMatchObject({v:[1-delay,3],logical:3})
    expect(a.map(s=>s.v)).toEqual(b.map(s=>s.v))
    expect(a.at(-1)!.v).toEqual([1,4])
  }
})
it('已返回的读不能由事后恢复追平',()=>{
  expect(partitionTrace(setup('capnet')).at(-1)).toMatchObject({a:7,b:7,read:0})
  for(const cut of [0,1])for(const wait of [0,1]){
    const s=partitionTrace({cut,wait,newValue:9})
    expect(s[3]!.read).toBe(cut?wait?null:0:9)
    expect(s[4]!.read).toBe(cut&&!wait?0:9)
    expect(s[4]!.a).toBe(s[4]!.b)
  }
})
it('Raft 日志新旧先比末任期，旧项同任期时才比长度。提交的前缀从不丢',()=>{
  expect(elect(setup('raft'))[2]).toMatchObject({votes:1,term:2})
  for(const saved of [0,1])for(const tryC of [0,1]){
    const s=elect({saved,tryC}),last=s.at(-1)!
    expect(last.leader).toBe(!saved&&tryC?'C':'B')
    expect(last.logs).toEqual(Array(3).fill(saved?'PXY':'PY'))
    s.forEach((a,i)=>{
      expect(a.commit).toBeGreaterThanOrEqual(s[Math.max(i-1,0)]!.commit)
      expect(a.logs.filter(row=>row.startsWith(last.logs[0]!.slice(0,a.commit))).length).toBeGreaterThanOrEqual(2)
    })
  }
})
it('只过半仍可能双投。逐个核对交集下界及沉默时的余量',()=>{
  expect(overlap(setup('bft'))).toMatchObject({q:2,both:1,honest:0,live:true})
  expect(overlap({faults:1,rule:2,extra:1}).live).toBe(false)
  for(let f=1;f<52;f++)for(const extra of [0,1]){
    const v=overlap({faults:f,extra,rule:1})
    expect(v.honest).toBe(extra)
    expect(v.live).toBe(true)
    expect(Array.from({length:v.n},(_,i)=>i+1).some(q=>q<=v.n-f&&2*q>v.n+f)).toBe(!!extra)
  }
})
it('只有 D 接管的弧段需要迁移，环首的归属不会丢',()=>{
  expect(ringFilm.at(setup('hashring'),12).now.count).toBe(2)
  expect(relocate({slot:11})[11]).toMatchObject({old:0,now:3})
  expect(checkModel({type:'physics',model:'hashring',id:'r',params:[{key:'slot',value:4}]})).not.toHaveLength(0)
  for(const slot of vacant){
    const a=relocate({slot}),m=a.filter(v=>v.old!==v.now)
    expect(m).toHaveLength(slot%4)
    expect(m.every(v=>v.now===3)).toBe(true)
  }
})
