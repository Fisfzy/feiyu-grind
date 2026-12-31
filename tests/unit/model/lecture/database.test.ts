/* eslint-disable vitest/expect-expect -- migrated reference pure tests keep their original loop/helper/message assertions */
import {expect,it} from 'vitest'

import {btree,joinRows,ledger,resolveDemo} from '../../../../src/core/model/lecture/labs/database.js'
import {setup,topics} from './lab-examples.js'
it('同一个域名存在两份不同的时效答案，恰好到期必重取',()=>{
  const p=setup('dnscache')
  expect(resolveDemo(p,5)).toMatchObject({warm:'192.0.2.8',cold:'192.0.2.19',age:30,remain:30})
  expect(resolveDemo({...p,wait:50},5)).toMatchObject({remain:60,queries:3,warm:'192.0.2.19'})
  expect(resolveDemo({...p,ttl:0,change:0,wait:0},5).hit).toBe(false)
  for(const wait of [0,1,25,49,50,604800]){
    const s=resolveDemo({...p,wait},5)
    expect(s.hit?s.remain+s.age:p.ttl).toBe(p.ttl)
    expect(s.warm===s.cold).toBe(!s.hit)
  }
})
it('SQL 外连接按左行保留，NULL 与 NULL 也不按等号配对',()=>{
  const p=setup('rowjoin')
  expect(joinRows(p).out).toEqual([{a:0,b:0},{a:0,b:1},{a:1,b:null},{a:2,b:null}])
  expect(joinRows({...p,nullable:1}).log[10]!.equal).toBeNull()
  expect(joinRows({...p,b:1,u:1}).out).toHaveLength(7)
  for(const a of [1,2,3,42])for(const b of [1,2,3,42])for(const nullable of [0,1]){
    const x=joinRows({...p,a,b,nullable}),y=joinRows({...p,a,b,nullable,outer:0})
    expect(x.out.length).toBe(y.out.length+3-y.distinct)
    expect(x.distinct).toBe(3)
  }
})
it('B+ 树的根只复制分隔键，沿叶页取闭区间等价于过滤有序键',()=>{
  const p=setup('bplus')
  expect(btree(p,5)).toMatchObject({sep:[5],leaves:[[2,4],[5,6,8]]})
  expect(btree(p)).toMatchObject({matches:[5,6,8,10,12],visits:3,writes:15,splits:3})
  expect(btree({...p,order:3}).writes).toBe(11)
  expect(btree({...p,hi:4}).visits).toBe(0)
  for(const order of [2,3,4])for(const v1 of [-10,4,100])for(const lo of [2,5,9]) {
    const a=btree({...p,order,v1,lo}),keys=[...new Set(a.keys)].sort((x,y)=>x-y)
    expect(a.leaves.flat()).toEqual(keys)
    expect(a.sep).toEqual(a.leaves.slice(1).map(r=>r[0]))
    expect(a.leaves.every(l=>l.length<=2*order&&(a.leaves.length===1||l.length>=order))).toBe(true)
    expect(a.matches).toEqual(keys.filter(v=>v>=lo&&v<=12))
  }
})
it('两次查询相加可能没在库里出现过，提交前后总数不变',()=>{
  const p=setup('snapshot')
  expect(ledger(p,5).combined).toBe(180)
  for(const isolation of [0,1])for(const late of [0,1])for(const amount of [-50,0,20])for(let i=0;i<=5;i++){
    const a=ledger({...p,isolation,late,amount},i)
    expect(a.actualA+a.actualB).toBe(160)
    expect(a.combined).toBe(i<a.read?null:160+(!isolation&&!late?amount:0))
  }
})
it('DNS 和数据库的常见题名',()=>topics({
  dnscache:['DNS','域名解析','DNS 缓存','DNS lookup'],rowjoin:['LEFT JOIN','左连接','关系代数','JOIN'],
  bplus:['B+ 树','B+ tree','数据库索引'],snapshot:['事务隔离','隔离级别','可重复读','transaction isolation'],
},['join the team','字符串 join','右连接','DNSSEC','线程 join']))
