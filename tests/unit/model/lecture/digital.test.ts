/* eslint-disable vitest/expect-expect, vitest/no-conditional-expect -- migrated reference pure tests keep their original loop/helper/message assertions */
import { expect, it } from 'vitest'

import { adder,addWord,binary,modulus,sampled,signed } from '../../../../src/core/model/lecture/labs/digital.js'
import { binarySum,decimalSum,exactRatio,units } from '../../../../src/core/model/lecture/labs/digital-float.js'
import { setup,topics } from './lab-examples.js'
it('补码的最高位带负权，进位与溢出分开算',()=>{
  expect(addWord(setup('complement'))).toMatchObject({word:8,exact:8,value:-8,carry:false,overflow:true})
  expect(addWord({a:-1,b:1,width:32})).toMatchObject({carry:true,value:0,overflow:false})
  expect(binary(-1,1)).toBe('1')
  for(let w=1;w<=10;w++)for(let n=0;n<2**w;n++) {
    const v=signed(n,w)
    if(modulus(v,w)!==n||v<-(2**(w-1))||v>=2**(w-1))throw Error('range or round trip')
  }
})
it('binary64 先对齐再算离两端的距离，中点向偶数舍入，包括负数和次正规数',()=>{
  const x=binarySum(setup('floating'))
  expect([x.low,x.high,x.half,x.f,x.result,x.target]).toEqual([.3,.30000000000000004,true,.5,.30000000000000004,'0.3'])
  expect(exactRatio(.1)).toBe('3602879701896397/36028797018963968')
  expect(decimalSum(1e-8,-.000002)).toBe('-0.00000199')
  expect(units(Number.MIN_VALUE)).toBe(1n)
  expect(binarySum({a:.3,b:.2})).toMatchObject({exact:true,result:.5})
  for(const a of [0,-0,.1,-.1,1e-300,Number.MIN_VALUE,-1e12,1])for(const b of [Number.MIN_VALUE,-a,-.2,.2,2**-53]) {
    const {dl,dr,raw,chosen,half,result}=binarySum({a,b})
    expect(dl>=0n&&dr>0n).toBe(true)
    expect((chosen-raw)**2n).toBe((dl<dr?dl:dr)**2n)
    if(half)expect((units(result)/(dl+dr))%2n).toBe(0n)
  }
})
it('全加器八行都守恒，逐位得到低位部分和',()=>{
  const p=setup('ripple')
  expect(adder(p).map(r=>r.carry)).toEqual([1,1,1,1])
  for(const a of [0,1,15,65535,32])for(const b of [0,1,15,325])for(const cin of [0,1]){
    const word=adder({a,b,cin,width:16})
    for(const r of word){
      expect(r.value+2*r.carry).toBe(r.a+r.b+r.cin)
      expect(r.sum+r.carry*2**(r.i+1)).toBe(modulus(a,r.i+1)+modulus(b,r.i+1)+cin)
    }
  }
})
it('输入脉冲可以整个被错过，边沿附近输出不可保证，只在沿上更新',()=>{
  const p=setup('latchclock')
  expect(sampled(p,2)).toMatchObject({d:1,q:'0'})
  expect(sampled({...p,rise:1.05},1).q).toBe('X')
  expect(sampled(p,9).ones).toBe(0)
  expect(sampled({...p,rise:1},1)).toMatchObject({q:'X',ones:0})
  expect(sampled({...p,rise:.5,pulse:3},9).ones).toBe(2)
  expect(sampled({...p,rise:.1,pulse:10},9).ones).toBe(5)
  expect(sampled({...p,rise:.5},2)).toMatchObject({d:0,q:'1'})
  for(const rise of [.1,.9,1,1.5,3.99])for(let i=1;i<=9;i+=2)
    expect(sampled({...p,rise},i).q).toBe(sampled({...p,rise},i+1.999).q)
})
it('数字逻辑短课题与同名词',()=>topics({
  complement:['二进制','补码','整数溢出',"two's complement"],
  floating:['浮点数','0.1 + 0.2','floating point'],
  ripple:['逻辑门','全加器','半加器','ripple-carry adder'],
  latchclock:['触发器','D flip-flop','时钟沿'],
},['数据库触发器','SQL trigger','栈溢出','工作流程的触发器']))
