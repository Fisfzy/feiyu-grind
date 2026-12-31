/* eslint-disable vitest/no-conditional-expect, vitest/valid-expect -- migrated reference pure tests keep their original loop/helper/message assertions */
import { describe, expect, it } from 'vitest'

import { checkSteps } from '../../../src/core/model/lecture/check.js'
import { checkNumbers } from '../../../src/core/model/lecture/check-numbers.js'
import { checkTex } from '../../../src/core/model/lecture/check-tex.js'
import { selectModels } from '../../../src/core/model/lecture/physics/choose.js'
import { checkModel, modelOf, settings } from '../../../src/core/model/lecture/physics/registry.js'
import { imageOf } from '../../../src/core/model/lecture/physics/waves.js'
import { TeachArgsSchema } from '../../../src/core/model/lecture/schema.js'
import type { Action, LectureView, PhysicsAction, TableAction } from '../../../src/core/model/lecture/types.js'
import { demosFor } from '../../../src/core/protocols/demos.js'
import { measurements, modelLine } from '../../../src/core/protocols/physics.js'
import { groups } from './repair-engineering-questions.js'

const lens = (distance: number, focal = 10, id = 'demo'): PhysicsAction =>
  ({ type: 'physics', id, model: 'lens', params: [{ key: 'distance', value: distance }, { key: 'focal', value: focal }] })
const spec = modelOf('lens')!
function checked(...actions: Action[]) {
  const { steps } = TeachArgsSchema.parse({ kind: 'lesson', title: '看清原点', steps: actions.map(action => ({ do: action, say: '沿光线方向核对。' })) })
  return { issues: checkSteps({ kind: 'lesson', steps, onBoard: new Map(), checkTex }), readings: measurements(steps) }
}
function table(...rows: string[][]): TableAction {
  return { type: 'table', id: 'virtual', label: 'x₁=0, x₂=d', rows: [
    ['d / cm', 'v₁ / cm', 'u₂ / cm', 'f₂ / cm', 'v₂ / cm', 'x / cm', 'm₁', 'M'], ...rows,
  ] }
}
function aperture(...rows: string[][]): TableAction {
  return { type: 'table', id: 'pupil', label: '圆孔', rows: [['D₀ mm', 'D mm', 'A mm²', 'A/A₀', 'v cm'], ...rows] }
}

describe('U07 · 保留单镜范围，说明普通表格负责的量', () => {
  for (const group of ['OPT-2', 'OPT-3'] as const) {
    const { title, questions, topic, unit, point } = groups[group]
    it.each([...questions])('$id · 不从平行光推有限物，不把总通光当像面照度', ({ ask, follow }) => {
      const lecture: LectureView['lecture'] = { v: 1, sessionId: 's', topic: ask, locale: 'zh', createdAt: '' }
      const plan = { id: 'l1', unit, title, kind: 'lesson' as const, points: [point], ask, goal: '', day: 1, minutes: 15 }
      const named: LectureView = { lecture: { ...lecture, raised: true, question: follow }, segments: [{
        v: 1, sessionId: 's', kind: 'lesson', id: 's1', seq: 1, title, createdAt: '', steps: [{ say: '检查。' }],
        card: { want: '看清物像', because: '沿传播方向', stuck: '读数', try: '换条件', words: [], see: [{ with: 'aberration', what: '求像' }] },
      }] }
      for (const hint of [demosFor({ lecture, segments: [] }, undefined, undefined), demosFor(named, plan, topic), demosFor(undefined, plan, topic)]) {
        expect(hint).not.toMatch(/^(?:- )?aberration \(/m)
        expect(hint.split('\n')).toContain(modelLine('lens'))
        expect(hint).not.toContain(ask)
        if (group === 'OPT-2') {
          expect(hint).toContain('x1=0')
          expect(hint).toMatch(/u2\s*=\s*d\s*[-−]\s*v1/i)
          expect(hint).toMatch(/virtual object/i)
          expect(hint).toMatch(/parallel.*screen/i)
          expect(hint).toMatch(/m1.*m2/i)
        } else {
          expect(hint).toMatch(/uniform.*transmission/i)
          expect(hint).toMatch(/area.*D.*\/4/i)
          expect(hint).toMatch(/flux.*irradiance/i)
        }
      }
    })
  }
  it('P38 的平行入射、等效焦距、色差仍留给原模型，两片已知有限物另走交接', () => {
    for (const q of ['两片透镜组对平行光的等效焦距', '球面像差', '色差', 'Two thin lenses, effective focal length for parallel rays'])
      expect(selectModels([q]), q).toContain('aberration')
    const text = 'Two thin lenses with a finite object 30 cm before the first. What is the final image?'
    expect(selectModels([text])).not.toContain('aberration')
    const hint = demosFor({ lecture: { v: 1, sessionId: 's', topic: text, locale: 'en', createdAt: '' }, segments: [] }, undefined, undefined)
    expect(hint).toMatch(/d\s*[-−]\s*v1/)
  })
  it.each([['OPT-1-A', 30, 15, -0.5], ['OPT-1-B', 10, '∞', '—'], ['OPT-1-C', 5, -10, 2]] as const)(
    '%s · 单镜正物距、焦面、虚像', (_, distance, v, m) => {
      const a = lens(distance)
      expect(checked(a).issues).toEqual([])
      for (const zh of [false, true]) expect(spec.sample(settings(spec, a), 0, zh).metrics.map(metric => metric.value)).toEqual([v, m])
    })
})

describe('03-R03 · 原点在第一片，向右为正，显式的有符号薄透镜表', () => {
  it.each([
    ['OPT-2-A', 35, 20, '20', '55', '0.5'],
    ['OPT-2-B', 25, 10, '∞', '∞', '—'],
    ['OPT-2-C', 10, -5, '10/3', '40/3', '−1/3'],
  ] as const)('%s · 先复现原第二片动作，再过真实备课检查', (_, d, u2, v2, final, M) => {
    const first = lens(30), second = lens(u2, 10, 'second')
    const attempt = checked(first, second)
    expect(attempt.issues.length > 0).toBe(u2 < 0)
    if (u2 < 0) {
      expect(checkModel(second).join(' ')).toMatch(/negative|virtual object/)
      expect(checkModel(second).join(' ')).toContain('table')
      expect(attempt.readings.at(-1)).not.toContain('Image distance v=')
    }
    const a = imageOf(settings(spec, first))!
    expect(d - a.v).toBe(u2)
    const sheet = table([String(d), String(a.v), String(u2), '10', v2, final, String(a.m), M])
    expect(checked(first, sheet, { type: 'light', target: 'virtual', row: 1 }).issues).toEqual([])
    // 独立光线检查。单位斜率从物点出发，到两片时分别追踪高度和斜率。
    const slope = 1 - 30 / 10, height = 30 + d * slope, out = slope - height / 10
    if (out === 0) expect([v2, final, M]).toEqual(['∞', '∞', '—'])
    else {
      expect(-height / out).toBeCloseTo(d === 35 ? 20 : 10 / 3, 12)
      expect(d - height / out).toBeCloseTo(d === 35 ? 55 : 40 / 3, 12)
      expect(1 / out).toBeCloseTo(d === 35 ? 0.5 : -1 / 3, 12)
    }
  })
  it('不放过改正号、片间距充当物距、错原点、错倍率、把平行光截成有限像', () => {
    for (const [index, wrong] of [[2, '5'], [2, '10'], [4, '-10'], [5, '10/3'], [7, '1/3']] as const) {
      const cells = ['10', '15', '-5', '10', '10/3', '40/3', '-0.5', '−1/3']
      cells[index] = wrong
      expect(checked(table(cells)).issues.length).toBeGreaterThan(0)
    }
    expect(checked(table(['25', '15', '10', '10', '60', '85', '-0.5', '3'])).issues.length).toBeGreaterThan(0)
    const before = table(['10', '15', '-5', '10', '3.333', '13.333', '-0.5', '−0.333'])
    expect(checkNumbers([before], [{ say: '看交接。', do: { type: 'fill', target: 'virtual', row: 1, col: 3, values: ['5'] } }])).toHaveLength(1)
  })
  it('换焦距、毫米和不同片距仍成立。第一片的像恰落在第二片面上时无除零', () => {
    const sheet = table(['15', '15', '0', '6', '0', '15', '-0.5', '−0.5'], ['18', '15', '3', '6', '-6', '12', '-0.5', '-1'])
    sheet.rows[0] = sheet.rows[0]!.map(h => h.replace('cm', 'mm'))
    expect(checked(sheet).issues).toEqual([])
    sheet.rows[2]![5] = '22'
    expect(checked(sheet).issues.length).toBeGreaterThan(0)
    // 旧表或未指明坐标约定的别的题，不代套符号。
    expect(checked({ ...sheet, label: '别的坐标' }).issues).toEqual([])
  })
})

describe('03-R15 · 近轴像距和均匀照满的通光面积分开核', () => {
  it.each([['OPT-3-A', 8, 10, 15, '16π', 1], ['OPT-3-B', 4, 10, 15, '4π', 0.25], ['OPT-3-C', 8, 15, 30, '16π', 1]] as const)(
    '%s · 原单镜与面积表均可重放', (_, D, f, v, A, ratio) => {
      const a = lens(30, f)
      const original: TableAction = { type: 'table', id: 'pupil', rows: [['直径 mm', '面积 mm²', '相对通光量', 'v cm'], [String(D), A, String(ratio), String(v)]] }
      expect(checked(a, original).issues).toEqual([])
      expect(imageOf(settings(spec, a))!.v).toBe(v)
      expect(ratio).toBe((D / 8) ** 2)
      expect(checked(a, aperture(['8', String(D), A, String(ratio), String(v)])).issues).toEqual([])
      expect(checkModel({ ...a, params: [...a.params!, { key: 'aperture', value: D }] }).join(' ')).toContain('no aperture')
    })
  it('直径减半与恢复，面积及比值不得线性减半。另验不同起始直径与小数近似', () => {
    const pupil = aperture(['8', '8', '16π', '1', '15'], ['8', '4', '4π', '.25', '15'], ['8', '8', '16π', '1', '15'], ['10', '6', '28.274', '0.36', '24'])
    expect(checked(pupil).issues).toEqual([])
    pupil.rows[2]![3] = '0.5'
    expect(checked(pupil).issues.length).toBeGreaterThan(0)
    pupil.rows[2]![3] = '0.25'
    pupil.rows[2]![2] = '8π'
    expect(checked({ ...pupil, label: 'Circular aperture' }).issues.length).toBeGreaterThan(0)
  })
})
