/* eslint-disable vitest/valid-expect -- migrated reference pure tests keep their original loop/helper/message assertions */
import { expect } from 'vitest'

import { matches } from '../../../../src/core/model/lecture/physics/choose.js'
import { modelOf, settings } from '../../../../src/core/model/lecture/physics/registry.js'
import type { Params } from '../../../../src/core/model/lecture/physics/types.js'

export function setup(model:string,changes:Params={}):Params{
  return {...settings(modelOf(model)!,{type:'physics',id:'demo',model}),...changes}
}
export function topics(cases:Record<string,string[]>, negatives:string[]=[]):void {
  for (const [name,terms] of Object.entries(cases)) for(const text of terms) {
    expect(matches(text)[0],text).toBe(name)
    const ask=/[a-z]/i.test(text)?'Explain '+text+' please':'讲讲'+text+'怎么回事'
    expect(matches(ask)[0],ask).toBe(name)
  }
  for (const text of negatives) expect(matches(text),text).toEqual([])
}
