/* eslint-disable vitest/no-conditional-expect -- migrated reference pure tests keep their original loop/helper/message assertions */
import { expect,it } from 'vitest'

import { attachment,dial,models,reading,wording,wordParts } from '../../../../src/core/model/lecture/labs/language.js'
import { matches } from '../../../../src/core/model/lecture/physics/choose.js'
it('同一句话两种附着，工具和所携物不能混作一件事',()=>{
  expect(attachment({attach:0},0).join).toBe(0)
  expect(attachment({attach:0},2)).toMatchObject({target:'saw',join:1,reveal:0})
  expect(attachment({attach:1},4)).toMatchObject({target:'a guide',paraphrase:'The guide had binoculars.'})
  for(const t of [0,.5,2,3.8,4]){
    const a=attachment({attach:0},t),b=attachment({attach:1},t)
    expect(a.join).toBe(b.join)
    expect(a.reveal).toBe(b.reveal)
    expect(a.noun).not.toBe(b.noun)
  }
})
it('时态看铃响时的背景。边界不补造秒数，换结束点不一定改变读法',()=>{
  const f=(bell:number,put=9)=>reading({bell,put},6)
  expect(f(5)).toMatchObject({read:6,relation:'inside'})
  expect(f(3).relation).toBe('edge')
  expect(f(9).relation).toBe('edge')
  expect(f(2).relation).toBe('before')
  expect(f(10,6).relation).toBe('after')
  expect(dial(3)).toBe('08:03')
  for(let put=6;put<=11;put++){
    expect(wording({bell:5,put},6,false)).toBe('I was reading when the phone rang.')
    for(let bell=1;bell<=11;bell++){
      const p={put,bell}
      const t=models.pastContinuous!.moments(p,6).find(e=>e.key==='call')!.t
      expect(reading(p,t).now).toBe(bell)
      if(bell===3||bell===put) expect(wording(p,t,true)).toContain('先后还分不清')
      expect(wording(p,t,false)).toEqual(expect.any(String))
      expect(f(bell,put).read+3).toBe(put)
    }
  }
})
it('括号不同，词根和最终字母序列相同。中间词和最终含义不同',()=>{
  const a=wordParts({first:0},4),b=wordParts({first:1},4)
  expect(wordParts({first:1},0).form).toBe('lock')
  expect(wordParts({first:0},2).form).toBe('unlock')
  expect(wordParts({first:1},2).form).toBe('lockable')
  expect(a.bits.join('')).toBe(b.form)
  expect(a.form).toBe(b.form)
  expect(a.meaning).toBe('can be unlocked')
  expect(b.meaning).toBe('cannot be locked')
})
it('只在句法、构词和时态命中时提示',()=>{
  for(const name of ['锁的结构','构造函数','用望远镜看木星','attachment file'])expect(matches(name)).toEqual([])
})
