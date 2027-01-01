import { describe, expect, it } from 'vitest'

import { branchCircuit,mountQuestionFigure, mountSchematicBoard, renderDrawing } from '@/circuit'
import { plainNames } from '@/circuit/paper'
import { litLeads } from '@/core/model/circuit/drawn.js'
import { checkDrawing, diagramFacts } from '@/core/model/circuit/lesson.js'
import type { Circuit } from '@/core/model/circuit/plan.js'
import { layout } from '@/core/model/circuit/plan.js'
import { circuitProblems, questionCircuit, workFigureProblems } from '@/core/model/circuit/quiz.js'
import { BoardCircuitSchema, CircuitSchema } from '@/core/model/circuit/schema.js'
import { solveDC } from '@/core/model/circuit/solve.js'
import { orderBeats } from '@/core/model/lecture/order'
import type { Segment } from '@/core/model/lecture/types'

const COMMON_EMITTER: Circuit = {
  parts: [
    { id: 'R1', kind: 'resistor', a: 'B1', b: 'B3', note: '47 kΩ' }, { id: 'R2', kind: 'resistor', a: 'B3', b: 'B5', note: '10 kΩ' },
    { id: 'RC', kind: 'resistor', a: 'D1', b: 'D2', note: '3.9 kΩ' }, { id: 'RE', kind: 'resistor', a: 'D4', b: 'D5', note: '1 kΩ' },
    { id: 'Q1', kind: 'npn', a: 'C3', b: 'D2', c: 'D4' }, { id: 'C1', kind: 'capacitor', a: 'A3', b: 'B3', note: '10 μF' },
    { id: 'C2', kind: 'capacitor', a: 'D2', b: 'E2', note: '10 μF' }, { id: 'CE', kind: 'capacitor', a: 'E4', b: 'E5', note: '470 μF' },
  ],
  wires: ['B1-D1', 'B3-C3', 'D4-E4', 'D5-E5'],
  ends: [{ at: 'D1', is: 'supply', name: 'VCC' }, { at: 'B5', is: 'ground' }, { at: 'D5', is: 'ground' }, { at: 'A3', is: 'in', name: 'vi' }, { at: 'E2', is: 'out', name: 'vo' }],
}
const AC_PATH: Circuit = {
  parts: [
    { id: 'R1', kind: 'resistor', a: 'B3', b: 'B5' }, { id: 'R2', kind: 'resistor', a: 'C3', b: 'C5' },
    { id: 'Q1', kind: 'npn', a: 'D3', b: 'E2', c: 'E4' }, { id: 'RC', kind: 'resistor', a: 'F2', b: 'F4' },
  ],
  wires: ['A3-D3', 'E2-G2', 'E4-F4'],
  ends: [{ at: 'A3', is: 'in', name: 'vi' }, { at: 'G2', is: 'out', name: 'vo' }, { at: 'B5', is: 'ground' }, { at: 'C5', is: 'ground' }, { at: 'F4', is: 'ground' }],
}

const check = (circuit: Circuit, trace?: string): string[] => checkDrawing({ type: 'schematic', id: 'ce', circuit, ...(trace ? { trace } : {}) })
const without = (id: string): Circuit => ({ ...COMMON_EMITTER, parts: COMMON_EMITTER.parts.filter((p) => p.id !== id) })

describe('只画接线的电路图', () => {
  it('给导师照抄的两张都能画，也都收得下', () => {
    for (const circuit of [COMMON_EMITTER, AC_PATH]) {
      expect(BoardCircuitSchema.safeParse(circuit).success).toBe(true)
      expect(check(circuit)).toEqual([])
    }
    expect(check(COMMON_EMITTER, 'C1-Q1-C2')).toEqual([])
  })
  it('不假装算得出读数，也不进小测的题库', () => {
    expect(solveDC(COMMON_EMITTER).ok).toBe(false)
    expect(diagramFacts(COMMON_EMITTER)).toMatch(/Q1 npn .*supply VCC=D1.*no values are computed/)
    expect(CircuitSchema.safeParse(COMMON_EMITTER).success).toBe(false)
  })
  it('线头悬空、三极管摆错、名字对不上，都说清哪里不对', () => {
    // 拿掉 C2，输出端就没接东西了
    expect(check(without('C2')).join()).toMatch(/nothing is connected at E2/)
    expect(check({ ...COMMON_EMITTER, ends: COMMON_EMITTER.ends!.filter(({ name }) => name !== 'vi') }).join()).toMatch(/Loose ends at A3/)
    const skew = COMMON_EMITTER.parts.map((p) => (p.id === 'Q1' ? { ...p, c: 'D5' } : p))
    expect(check({ ...COMMON_EMITTER, parts: skew }).join()).toMatch(/one empty row between them/)
    expect(check(COMMON_EMITTER, 'C9').join()).toMatch(/C9 is not in this drawing/)
  })
  it('穿过三极管身子的线退回去', () => {
    expect(check({ ...COMMON_EMITTER, wires: [...COMMON_EMITTER.wires!, 'C3-E3', 'E3-E4'] }).join()).toMatch(/inside|crosses|overlaps/)
  })
  it('图上名字的下标都放低，地和电源端画出来', () => {
    const svg = renderDrawing(document, { circuit: COMMON_EMITTER }, new AbortController().signal)
    expect(svg.querySelectorAll('[data-end="ground"]')).toHaveLength(2)
    expect(svg.querySelector('[data-end="supply"] tspan[dy]')?.textContent).toBe('CC')
    expect(svg.querySelector('[textLength]')).toBeNull()
  })
})

it('小测和课后题也能带放大电路的图：报了一堆元件值却没图的退回，图上印了答案的也退回',()=>{
  const question='某分压偏置共射级 $R_1=82\\,\\mathrm{k}\\Omega$、$R_2=18\\,\\mathrm{k}\\Omega$，集电极电阻 $R_C=2.2\\,\\mathrm{k}\\Omega$，$r_\\pi$ 是多少？'
  const q={question,options:['1.67 kΩ','6 kΩ'],answer:'1.67 kΩ'}
  expect(circuitProblems(q)).toHaveLength(1)
  expect(circuitProblems({...q,circuit:COMMON_EMITTER})).toEqual([])
  expect(circuitProblems({...q,circuit:{...COMMON_EMITTER,hide:'R1'}})).toEqual([])
  expect(circuitProblems({...q,circuit:{...COMMON_EMITTER,parts:COMMON_EMITTER.parts.map(p=>p.id==='Q1'?{...p,note:'rπ=1.67 kΩ'}:p)}}).join()).toContain('prints the answer')
  expect(circuitProblems({...q,question:'共射级的输出为什么和输入反相？'})).toEqual([])
  expect(workFigureProblems(question)).toHaveLength(1)
  expect(workFigureProblems(question,COMMON_EMITTER)).toEqual([])
  expect(questionCircuit({...COMMON_EMITTER,hide:'R1'})).not.toHaveProperty('hide')
  const host = document.createElement('div')
  const figure = mountQuestionFigure(host, { circuit: COMMON_EMITTER, answered: false })
  expect(host.querySelector('[data-part="Q1"]')).not.toBeNull()
  figure.setAnswered(true)
  expect(host.querySelector('[data-dc-mode="question"]')).not.toBeNull()
  expect(host.querySelector('button, [role="alert"], [data-dc-summary]')).toBeNull()
  figure.destroy()
  expect(host.childNodes).toHaveLength(0)
})

it('点亮一圈时，中间的导线也亮，收得拢；没走到的不亮',()=>{
  const bridge:Circuit={
    parts:[{id:'D1',kind:'diode',a:'A3',b:'A1'},{id:'D2',kind:'diode',a:'D3',b:'D1'},{id:'D3',kind:'diode',a:'A5',b:'A3'},{id:'D4',kind:'diode',a:'D5',b:'D3'},
      {id:'VIN',kind:'ac',a:'A3',b:'D3'},{id:'RL',kind:'resistor',a:'F1',b:'F5',note:'负载'}],
    wires:['A1-F1','A5-F5'],
  }
  const g=layout(bridge)
  if(!g.ok)throw new Error(g.issue[1])
  const on=(names:string[])=>[...litLeads(bridge,g.leads,names)].map(i=>g.leads[i]!.a+g.leads[i]!.b).sort()
  expect(on(['VIN','D1','RL','D4'])).toEqual(['A1D1','D1F1','D5F5'])
  expect(on(['VIN','D2','RL','D3'])).toEqual(['A5D5','D1F1','D5F5'])
  expect(on(['D1'])).toEqual([])
  const host = document.createElement('div')
  for (const trace of ['VIN-D1-RL-D4', 'VIN-D2-RL-D3']) {
    const board = mountSchematicBoard(host, {schematic: {type: 'schematic', id: 'bridge', circuit: bridge, trace}})
    expect(board.el.getAttribute('data-dc-mode')).toBe('wiring')
    expect(board.el.querySelectorAll('[data-lead][stroke="var(--dc-warm)"]')).toHaveLength(3)
    expect(board.el.querySelectorAll('[data-part] g[stroke="var(--dc-warm)"]')).toHaveLength(4)
    expect(board.el.querySelector('[data-dc-summary], button, [role="alert"]')).toBeNull()
    expect(board.getState().solved).toBe(false)
    board.destroy()
    expect(host.childNodes).toHaveLength(0)
  }
})

it('第二张、第三张图里给每样都添的编号不写出来，和式子里的名字对得上',()=>{
  const named=(...ids:string[])=>[...plainNames({parts:ids.map((id,i)=>({id,kind:'resistor',a:'A'+(i+1),b:'B'+(i+1)}))})].map(([a,b])=>a+'>'+b).join()
  expect(named('U3','Rf3','Rg3')).toBe('U3>U,Rf3>Rf,Rg3>Rg')
  expect(named('Rb1','Rb2','Rc')).toBe('')
  expect(named('Rb2','Re2','R1')).toBe('')
  expect(named('R3','R4')).toBe('')
})

it('从交流通路改回完整电路后突出新元件，指定路径时按路径高亮', () => {
  const host = document.createElement('div')
  const original = { type: 'schematic', id: 'ce', circuit: AC_PATH } as const
  const board = mountSchematicBoard(host, { schematic: original,
    moves: [{ type: 'rewire', target: 'ce', circuit: COMMON_EMITTER }] })
  expect(board.el.querySelector('[data-part="CE"] g')?.getAttribute('stroke')).toBe('var(--dc-warm)')
  expect(board.el.querySelector('[data-part="RC"] g')?.getAttribute('stroke')).toBe('var(--dc-ink)')
  expect(board.el.querySelectorAll('[data-lead][stroke="var(--dc-warm)"]')).toHaveLength(0)
  expect(original.circuit.parts).toHaveLength(4)
  board.destroy()
  const traced = mountSchematicBoard(host, { schematic: original,
    moves: [{ type: 'rewire', target: 'ce', circuit: COMMON_EMITTER, trace: 'vi-C1-Q1-C2-vo' }] })
  expect(traced.el.querySelector('[data-end="in"]')?.getAttribute('stroke')).toBe('var(--dc-warm)')
  expect(traced.el.querySelector('[data-end="out"]')?.getAttribute('stroke')).toBe('var(--dc-warm)')
  expect(traced.el.querySelector('[data-part="CE"] g')?.getAttribute('stroke')).toBe('var(--dc-ink)')
  expect(traced.el.querySelector('[data-lead="1"]')?.getAttribute('stroke')).toBe('var(--dc-warm)')
  traced.destroy()
  expect(host.childNodes).toHaveLength(0)
})

it.each(['npn','pnp','nmos','pmos','opamp'] as const)('draws all three terminals of %s', kind => {
  const circuit: Circuit = {
    parts: [{id:'U1', kind, ...(kind === 'opamp' ? {a:'G4',b:'G2',c:'H3'} : {a:'H3',b:'G2',c:'G4'})}],
    ends: [{at:'H3',is:'out',name:'vo'},{at:'G2',is:'in',name:'vi'},{at:'G4',is:'ground'}],
  }
  expect(check(circuit)).toEqual([])
  const svg = renderDrawing(document, { circuit }, new AbortController().signal)
  expect(svg.querySelectorAll('[data-part="U1"] path').length).toBeGreaterThanOrEqual(3)
  expect(svg.querySelector('[data-part="U1"]')?.getAttribute('data-name')).toContain('H3')
  expect(svg.querySelectorAll('[d*="NaN"], [d*="undefined"]')).toHaveLength(0)
})

it.each(['capacitor','inductor','diode','zener','led','ac','current','controlled'] as const)('draws %s between two terminals', kind => {
  const circuit: Circuit = {
    parts:[{id:'X',kind,a:'A1',b:'A3'}],
    ends:[{at:'A1',is:'supply',name:'VCC'},{at:'A3',is:'ground'}],
  }
  expect(check(circuit)).toEqual([])
  const svg = renderDrawing(document, {circuit}, new AbortController().signal)
  expect(svg.querySelectorAll('[data-part="X"] path').length).toBeGreaterThan(1)
})

it('conceals the pending question on the original and recalled board until answered', () => {
  const host = document.createElement('div')
  const action = { type:'schematic', id:'d', label:'Revealed answer', circuit:branchCircuit() } as const
  const first: Segment = { v:1, id:'one', sessionId:'test', seq:1, kind:'lesson', title:'DC', createdAt:'2026-12-20T00:00:00Z',
    steps:[{say:'Circuit',do:action}] }
  const second: Segment = { ...first, id:'two', seq:2,
    steps:[{say:'Again',do:{type:'show',target:'d'}},{say:'Predict',do:{type:'ask',question:'What is the total current?'}}] }
  const view = { beats:orderBeats([first,second],new Map(),new Set()), active:2 }
  const item = { kind:'schematic' as const, action, beat:0, at:'one:0', moves:[] }
  for (const copy of [item, {...item,beat:-1,at:'two:0'}]) {
    const board = mountSchematicBoard(host,{schematic:action,context:{item:copy,view}})
    expect(board.el.getAttribute('data-dc-mode')).toBe('question')
    expect(board.el.querySelector('button, [data-dc-summary], .dt2-dc-pulse')).toBeNull()
    expect(board.el.textContent).not.toContain('Revealed answer')
    expect(board.el.querySelector('svg')?.getAttribute('aria-label')).not.toMatch(/\d A\b/)
    board.destroy()
  }
  second.reply = 'done'
  const board = mountSchematicBoard(host,{schematic:action,context:{item,view}})
  expect(board.el.querySelector('[data-dc-summary]')).not.toBeNull()
  board.destroy()
  expect(host.childNodes).toHaveLength(0)
})
