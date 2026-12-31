/** 宿主工具和题库使用同一个声明。学生端只读纯数据，不解析任意脚本或图片。 */
import { z } from 'zod'

import type { Circuit } from './plan.js'
import { idRE, pointRE, wireRE } from './plan.js'

const name = z.string().regex(idRE,'Use a letter and up to two digits, e.g. R1, A or S')
const at = z.string().regex(pointRE,'Terminal A1 through E6')
const Parts = z.array(z.strictObject({
    id:name, kind:z.enum(['source','resistor','lamp','switch','ammeter','voltmeter']),
    a:at, b:at, value:z.number().positive().max(1e9).optional(), closed:z.boolean().optional(),
  })).max(16)
export const CircuitSchema = z.strictObject({
  parts:Parts.min(2),
  wires:z.array(z.string().regex(wireRE,'Use A1-C1. Turn a corner with a second wire.')).max(32).optional(),
  nodes:z.array(z.strictObject({at,name})).max(10).optional(),
  find:z.strictObject({id:name,quantity:z.enum(['current','voltage','power'])}).optional(),
  hide:name.optional(),
}) satisfies z.ZodType<Circuit>
/** 学习者自己接到一半的：可能只剩一个电源。 */
export const OwnCircuitSchema = CircuitSchema.extend({parts:Parts.min(1)}) satisfies z.ZodType<Circuit>
