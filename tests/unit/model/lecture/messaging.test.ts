/* eslint-disable vitest/expect-expect -- migrated reference pure tests keep their original loop/helper/message assertions */
import {createCipheriv,createHash,generateKeyPairSync,sign,verify} from 'node:crypto'

import {expect,it} from 'vitest'

import {buckets,deliveries} from '../../../../src/core/model/lecture/labs/messaging.js'
import {arithmetic,vectorBlocks,verification} from '../../../../src/core/model/lecture/labs/messaging-primitives.js'
import {setup,topics} from './lab-examples.js'
it('消息、批处理和公开运算的标题',()=>topics({
  redelivery:['消息队列','幂等性','idempotency'],shuffle:['MapReduce','数据倾斜','shuffle phase'],
  blockmode:['ECB','分组密码模式','CTR mode'],keymath:['RSA','Diffie-Hellman','密钥交换'],digest:['哈希','数字签名','hashing','salted hash'],
},['ECB 利率','HTTP 幂等性','幂等矩阵','音乐随机播放','点击率 CTR']))
it('最多 8 次丢确认，逻辑编号没变。原子去重只加 1 次',()=>{
  expect(deliveries(setup('redelivery')).at(-1)).toMatchObject({balance:10,ack:true})
  for(const once of [0,1])for(let lost=0;lost<=8;lost++){
    const a=deliveries({once,lost,amount:7}).at(-1)!
    expect(a.delivered).toBe(lost+1)
    expect(a.balance).toBe((once?1:lost+1)*7)
    expect(a.entries).toBe(once)
  }
})
it('分片计数守恒，拆分 A 要合并部分和',()=>{
  const p=setup('shuffle')
  expect(buckets(p)).toMatchObject({loads:[10,4],full:10})
  expect(buckets({...p,workers:4,split:1})).toMatchObject({loads:[2,4,4,4],tail:4,full:8})
  for(const split of [0,1])for(let workers=1;workers<=8;workers++)for(const hot of [0,1,7,21]){
    const a=buckets({...p,split,workers,hot})
    expect(a.loads.reduce((x,y)=>x+y)).toBe(hot+6)
    a.cells.forEach((row,k)=>expect(row.reduce((x,y)=>x+y)).toBe(a.keys[k]))
  }
})
it('逐块核对固定的 AES 公开测试向量。单块和满 4 块结果前缀不变',()=>{
  for(const counter of [0,1]){
    const cipher=createCipheriv(counter?'aes-128-ctr':'aes-128-ecb',Buffer.alloc(16),counter?Buffer.alloc(16):null)
    cipher.setAutoPadding(false)
    const out=Buffer.concat([cipher.update(Buffer.alloc(64)),cipher.final()])
    const blocks=vectorBlocks({counter,blocks:4})
    expect(blocks[0]!.prefix).toBe('66e94bd4')
    expect(blocks.slice(0,1)).toEqual(vectorBlocks({counter,blocks:1}))
    blocks.forEach((v,i)=>expect(v.prefix).toBe(out.subarray(16*i,16*i+4).toString('hex')))
  }
})
it('小整数的正向运算。两端一致，交换角色不改变结果，RSA 输入含 0 与 54',()=>{
  const p=setup('keymath')
  expect(arithmetic(p)).toEqual({a:8,b:19,alice:2,bob:2,sent:3,returned:42})
  for(let message=0;message<55;message++)expect(arithmetic({...p,message}).returned).toBe(message)
  for(let a=1;a<=21;a++)for(let b=1;b<=21;b++){
    const v=arithmetic({...p,a,b})
    expect(v.alice).toBe(v.bob)
    expect(v.alice).toBe(arithmetic({...p,a:b,b:a}).alice)
  }
})
it('6 个公开文本样例用完整摘要比较。另以一次性测试签名核对验签表，不写入任何材料',()=>{
  const {privateKey,publicKey}=generateKeyPairSync('ed25519')
  const signature=sign(null,Buffer.from('blue'),privateKey)
  const hash=(s:string)=>createHash('sha256').update(s).digest('hex')
  for(const salt of [0,1,2])for(const changed of [0,1]){
    const d=verification({salt,changed})
    const a=hash(d.salt+'blue'),b=hash(d.salt+d.message)
    expect(d.original).toBe(a.slice(0,8))
    expect(d.received).toBe(b.slice(0,8))
    expect(d.matched).toEqual(a===b)
    expect(verify(null,Buffer.from(d.message),publicKey,signature)).toBe(d.verifies)
  }
})
