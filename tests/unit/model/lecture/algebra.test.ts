/* eslint-disable vitest/expect-expect -- migrated reference pure tests keep their original loop/helper/message assertions */
import {expect,it} from 'vitest'

import {classes,compose,move,ring,symmetry} from '../../../../src/core/model/lecture/labs/algebra.js'
import {cantor,limitTest,powerText} from '../../../../src/core/model/lecture/labs/algebra-limits.js'
import {setup,topics} from './lab-examples.js'
it('自然短标题选代数和分析，避开微信群、环境和风险测度',()=>{
  topics({dihedral:['对称群','二面体群','dihedral group','群'],cosets:['商群','陪集','subgroup','quotient group'],
    residues:['环','环论','有限域','finite field'],uniform:['一致收敛','逐点收敛','pointwise convergence'],
    measure:['测度','康托集','勒贝格积分','Cantor set','Lebesgue integral']},
    ['微信群','工作群','亲子群','环境','理想信念','群聊','风险测度'])
})
it('M32 顶点逐一核对置换，正方形半周可交换',()=>{
  const p=setup('dihedral')
  expect(symmetry(p,4).left[0]).toBe(3)
  expect(symmetry({...p,turn:2},4).equal).toBe(true)
  expect(symmetry({...p,turn:0},4).equal).toBe(true)
  for(let n=3;n<=6;n++)for(let a=0;a<2*n;a++)for(let b=0;b<2*n;b++)
    for(let j=0;j<n;j++)expect(move(n,compose(n,a,b),j)).toBe(move(n,a,move(n,b,j)))
})
it('M33 陪集划分不交且并为全集，换代表时正规子群的乘法不变',()=>{
  const p=setup('cosets'),a=classes(p)
  expect(a.z).toBe(1);expect(a.alt).toBe(5)
  expect(a.ix(a.z)).not.toBe(a.ix(a.alt))
  expect(a.wellDefined).toBe(false)
  for(const normal of [0,1]){
    const h=classes({...p,normal})
    expect(h.groups.flat().sort()).toEqual([0,1,2,3,4,5])
    expect(h.wellDefined).toBe(!!normal)
    expect(h.z).toBe(classes({...p,normal,swap:1}).alt)
  }
})
it('M34 非零因子、零乘数、单位和生成的理想',()=>{
  expect(ring({n:6,a:2})).toMatchObject({ideal:[0,2,4],zero:3,field:false,inverse:-1})
  expect(ring({n:7,a:2}).inverse).toBe(4)
  expect(ring({n:2,a:0}).ideal).toEqual([0])
  for(let n=2;n<=20;n++){
    const rows=Array.from({length:n-1},(_,i)=>ring({n,a:i+1}))
    expect(rows.every(a=>a.inverse>0)).toBe(rows[0]!.field)
    for(const a of rows)expect(a.ideal.length*(a.zero<0?1:n/a.zero)).toBe(n)
  }
})
it('M35 固定点极限不能替代上确界，临界值按严格不等式判断',()=>{
  const p=setup('uniform'),a=limitTest(p,6)
  expect(a.witness**20).toBeCloseTo(.55,12)
  expect(a.error).toBeCloseTo(.0115292,6)
  expect(a.bound).toBe(1)
  expect(limitTest({...p,x:1},6).error).toBe(0)
  expect(limitTest({...p,n:1,upper:.1},6).pass).toBe(false)
  expect(limitTest({...p,upper:.8},6).bound).toBe(a.error)
  expect(powerText(.8,1e6)).not.toBe('0')
})
it('M36 覆盖长与闭格上和分开算，缝端点不能漏或重复',()=>{
  expect(cantor(0).upper).toBe(1)
  expect(cantor(2)).toMatchObject({intervals:[0,2,6,8],touch:8,cells:9})
  for(let n=1;n<=8;n++){
    const a=cantor(n),cells=new Set(a.intervals.flatMap(i=>[i-1,i,i+1]).filter(j=>j>=0&&j<a.cells))
    expect(a.touch).toBe(cells.size)
    expect(a.length).toBeCloseTo((2/3)**n,12)
    expect(a.upper).toBeLessThanOrEqual(3*a.length)
  }
})
