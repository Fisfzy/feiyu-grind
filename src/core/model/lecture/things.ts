/**
 * 关系图的方框按名字自动配一张小图。名字要整个对上才配，对不上就只写字，不猜。
 * 画的是什么由这里定，图本身在 `client/ui/things.tsx`。
 */
import type { DiagramAction } from './types.js'

export const THINGS = ['sun', 'moon', 'earth', 'ground', 'person', 'people', 'astronaut', 'cpu', 'ram', 'lamp', 'torch', 'bulb',
  'laptop', 'phone', 'server', 'file', 'coins', 'shop', 'factory', 'bank', 'drop', 'ice', 'cloud', 'tree'] as const
export type Thing = (typeof THINGS)[number]

const NAMES: Readonly<Record<Thing, string>> = {
  sun: '太阳|sun|the sun', moon: '月亮|月球|moon|the moon', earth: '地球|earth|the earth',
  ground: '地面上的人|地上的人|观察者|observer', person: '人|一个人|用户|学生|person|user|student', people: '人们|大家|一群人|人群|居民|消费者|people|consumers',
  astronaut: '宇航员|航天员|astronaut', cpu: 'cpu|处理器|中央处理器|processor', ram: '内存|主存|内存条|ram|main memory',
  lamp: '台灯|desk lamp|lamp', torch: '手电筒|手电|flashlight|torch', bulb: '灯泡|电灯|light bulb|bulb',
  laptop: '电脑|笔记本电脑|计算机|computer|laptop', phone: '手机|智能手机|phone|smartphone', server: '服务器|server', file: '文件|文档|file|document',
  coins: '钱|硬币|货币|现金|money|coins|cash', shop: '商店|店铺|商家|shop|store', factory: '工厂|factory', bank: '银行|bank',
  drop: '水|水滴|water|water drop', ice: '冰|冰块|ice', cloud: '云|云朵|cloud', tree: '树|大树|树木|tree',
}
const BY_NAME = new Map(THINGS.flatMap((thing) => NAMES[thing].split('|').map((name) => [name, thing] as const)))
const WE = new Set(['我们', 'we', 'us'])
/** 「台灯＝太阳」画的是等号前面那样真东西。 */
const nameOf = (label: string): string => label.split(/[＝=]/)[0]!.trim().toLowerCase()
/** 照着月亮的那个光。 */
const LIGHTS: ReadonlySet<Thing | undefined> = new Set<Thing>(['sun'])

/** 每个方框配什么图，按编号。整张图一起看：同一个名字放在不同的图里，意思会不一样。 */
export function thingsOf({ nodes, edges }: Pick<DiagramAction, 'nodes' | 'edges'>, values: readonly { readonly value: string }[] = []): ReadonlyMap<string, Thing> {
  const found = new Map(nodes.map(({ id, label }) => [id, BY_NAME.get(nameOf(label))] as const))
  const kinds = new Set(found.values())
  const sky = kinds.has('sun') || kinds.has('moon') || kinds.has('earth')
  const words = [...nodes.flatMap(({ label, value }) => [label, value]), ...edges.map(({ label }) => label), ...values.map(({ value }) => value)].join(' ')
  // 月亮画的是从太空看：朝太阳的一半亮。讲月食、影子时不是这样，旁边没有太阳时也不知道该亮哪边
  const lit = kinds.has('sun') && !/影|食|shadow|eclipse|umbra/i.test(words)
  // 写代码的课里，「树」是一种数据结构，不是真的树
  const structure = /节点|结点|子树|二叉|遍历|指针|\b(node|binary|root|heap)/i.test(words)
  const out = new Map<string, Thing>()
  for (const { id, label } of nodes) {
    const thing = found.get(id) ?? (WE.has(nameOf(label)) ? (sky ? 'ground' : 'people') : undefined)
    if (thing && (thing !== 'moon' || lit) && (thing !== 'tree' || !structure)) out.set(id, thing)
  }
  return out
}

interface Placed { readonly id: string; readonly x: number; readonly y: number; readonly w: number; readonly h: number }
/** 光从哪个方向来，按度数：0 是右边，90 是下边。 */
export function lightAngle(boxes: readonly Placed[], things: ReadonlyMap<string, Thing>, id: string): number | undefined {
  const [here, light] = [boxes.find((box) => box.id === id), boxes.find((box) => LIGHTS.has(things.get(box.id)))]
  if (!here || !light) return undefined
  return (Math.atan2(light.y + light.h / 2 - here.y - here.h / 2, light.x + light.w / 2 - here.x - here.w / 2) * 180) / Math.PI
}
