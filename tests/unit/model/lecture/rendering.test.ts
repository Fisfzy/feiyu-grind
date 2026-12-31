/* eslint-disable vitest/expect-expect, vitest/no-conditional-expect -- migrated reference pure tests keep their original loop/helper/message assertions */
import {expect,it} from 'vitest'

import {dot,pixel,specular,traceLight} from '../../../../src/core/model/lecture/labs/rendering.js'
import {bisectRevisions,graphSteps,reachable} from '../../../../src/core/model/lecture/labs/rendering-quality.js'
import {setup,topics} from './lab-examples.js'
it('图形学与软件质量用语',()=>topics({
  raster:['深度缓冲','光栅化','抗锯齿','MSAA','rasterization'],lightpath:['光线追踪','镜面高光','ray tracing'],
  testcut:['分支覆盖','测试覆盖率','Git bisect','branch coverage'],gitgraph:['Git 分支','Git rebase','Git reset'],
},['GIS 光栅化','光线追踪显卡推荐','reset password']))
it('深度按采样点测试。等深时先到者留下，异深时次序无关',()=>{
  const p=setup('raster')
  expect(pixel(p,9,2)).toMatchObject({blue:.75,red:.25})
  expect(pixel({...p,test:0},9,2).red).toBe(1)
  expect(pixel({...p,multi:0},9,2).blue).toBe(1)
  for(const z of [0,.5,.75,1])for(const multi of [0,1])for(let k=0;k<16;k++){
    const a=pixel({...p,z,multi},k,2),b=pixel({...p,z,multi,first:0},k,2)
    expect(a.blue+a.red+a.empty).toBe(1)
    if(z!==.75)expect(a.blue).toBe(b.blue)
    else expect(b.blue).toBe(0)
  }
})
it('沿视线找到第一个交点，法线平分光源与视线方向。指数不改峰位',()=>{
  const p=setup('lightpath')
  expect(traceLight(p,2.5).theta).toBe(0)
  expect(traceLight({...p,view:20},2.5).theta).toBe(-10)
  expect(specular(p,180).brightness).toBe(0)
  for(const view of [-75,0,75])for(const light of [-75,0,75])for(const shine of [1,256]){
    const a=traceLight({...p,view,light,shine},2.5)
    expect(a.brightness).toBeCloseTo(1,10)
    expect(dot(a.reflection,a.reflection)).toBeCloseTo(1)
    expect(dot(a.reflection,a.n)).toBeCloseTo(dot(a.light,a.n))
    expect(dot(a.origin,a.view)).toBeCloseTo(2.55)
  }
})
it('覆盖相同，等号处才暴露差异。在首尾与内部版本都能二分定位',()=>{
  const p=setup('testcut')
  expect(bisectRevisions(p).at(-1)!.bad).toBeNull()
  expect(bisectRevisions({...p,edge:1}).map(v=>v.tested)).toEqual([0,8,4,6,5,5])
  for(let bug=1;bug<=8;bug++){
    const rows=bisectRevisions({...p,bug,edge:1})
    expect(rows.at(-1)).toMatchObject({bad:bug,good:bug-1,identified:true})
    for(const r of rows)expect(new Set(r.results.map(v=>v.result)).size).toBe(2)
  }
})
it('文件相同仍可能提交不同，reset 模式仅影响相应指针和内容',()=>{
  const [m,r,s,i,h]=[0,1,2,3,4].map(action=>graphSteps({action}).at(-1)!)
  expect(m!.work).toBe(r!.work)
  expect(m!.nodes.at(-1)!.parents).toEqual(['C','D'])
  expect(r!.nodes.at(-1)!.parents).toEqual(['E'])
  expect(reachable(r!.nodes,r!.head,r!.main).has('C')).toBe(false)
  expect([s!,i!,h!].map(v=>[v.head,v.index,v.work])).toEqual([['B','20','20'],['B','10','20'],['B','10','10']])
  for(const v of [m!,r!,s!,i!,h!]){
    expect(v.main).toBe('D')
    v.nodes.forEach((a,j)=>expect(a.parents.every(k=>v.nodes.slice(0,j).some(x=>x.id===k))).toBe(true))
  }
})
