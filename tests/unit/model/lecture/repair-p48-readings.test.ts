import {expect,it} from 'vitest'

import {modelOf,studies} from '../../../../src/core/model/lecture/physics/registry.js'
import {setup} from './lab-examples.js'

// 同为四分之一进度的两组各有自己的物理刻度。公共回看栏应使用各自的 frame。
const cases=[
  ['P10','boxwell','level',1,'0.68739 fs','2.74956 fs','energy',1.50412,.37603],
  ['P12','packet','span',1,'5 fs','0.25 fs','spread',1.04104,1.0001],
  ['P36','maxwellgap','frequency',2000,'2.5e-4 s','1.25e-4 s','wire',0,0],
  ['P41','partitionz','temperature',0,'75 K','0 K','chance',5.2085,0],
  ['P42','occupation','temperature',0,'1 K','0 K','fermion',.73106,1],
  ['P46','blackhole','masssolar',.4,'2.08897e-4 s','8.3559e-5 s','time',.00083559,.000334236],
  ['P50','bloch','span',8,'1 μs','2 μs','length',.60653,.36788],
  ['P56','phonon','mass',80,'0.064009 ps','0.090523 ps','frequency',3.90567,2.76173],
] as const
for(const [id,name,key,to,labelA,labelB,focus,a,b] of cases){
  it(id+' 四分之一进度分别读取 A、B 的刻度和物理量',()=>{
    const spec=modelOf(name)!,frame=studies[name]!.frame!
    const q=setup(name),index=spec.focuses!.indexOf(focus)
    for(const [p,label,value] of [[q,labelA,a],[{...q,[key]:to},labelB,b]] as const){
      const t=spec.duration(p)/4
      for(const zh of [true,false]){
        expect(frame(p,t,zh)).toBe(label)
        const metric=spec.sample(p,t,zh).metrics[index]!
        expect(Number(metric.value)).toBeCloseTo(value,focus==='time'?8:4)
      }
    }
  })
}
