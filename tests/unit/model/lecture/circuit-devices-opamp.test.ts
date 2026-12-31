import {expect,it} from 'vitest'

import {amplifier,nonInverting,opamp} from '../../../../src/core/model/lecture/labs/devices-opamp.js'

const p={vin:3,rf:20,rg:10,limit:6}

it('运放在拐点仍满足虚短，继续过驱时必须用受限的实际输出重新分压',()=>{
  expect(amplifier(p,2)).toMatchObject({vin:1,output:3,minus:1,current:.1,error:0})
  expect(amplifier(p,4)).toMatchObject({vin:2,output:6,edge:true,clipped:false,error:0})
  expect(amplifier(p,6)).toMatchObject({vin:3,linear:9,output:6,minus:2,error:1,current:.2,clipped:true})
  expect(amplifier({...p,rf:5},6)).toMatchObject({gain:1.5,output:4.5,minus:3,error:0})
  expect(amplifier({...p,vin:-3},6)).toMatchObject({linear:-9,output:-6,minus:-2,error:-1,current:-.2})
})

it('验证对称限幅两侧和真实分压电流，输入扫描时电路与曲线逐帧一致',()=>{
  for(const sign of [-1,1]){
    const q={...p,vin:sign*4,rf:33.5,rg:7.5}
    const k=opamp.moments(q,6).find(m=>m.key==='knee')!.t
    expect(amplifier(q,k-1e-8).edge).toBe(false)
    expect(amplifier(q,k)).toMatchObject({edge:true,output:sign*6,error:0})
    expect(amplifier(q,k+1e-8).clipped).toBe(true)
    for(let i=0;i<=60;i++){
      const a=amplifier(q,i/10)
      expect(a.current).toBeCloseTo(a.minus/a.rg,12)
      expect(a.current).toBeCloseTo((a.output-a.minus)/a.rf,12)
      expect(a.output).toBeCloseTo(nonInverting(q,sign*4*i/60).output,12)
    }
  }
  expect(amplifier({...p,vin:0},6)).toMatchObject({current:0,output:0,clipped:false,edge:false})
})
