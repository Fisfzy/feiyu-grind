/** 只用来离线验收。宿主不导入这些题，不给学生的讲稿补步骤。 */
import type { PhysicsAction, Segment, Step } from '../../../../../../../src/core/model/lecture/types.js'

export const topics = { buoyancy: '浮力', projectile: '抛体', spring: '弹簧' } as const
export type Sample = keyof typeof topics
const values = (params: Record<string, number>) => Object.entries(params).map(([key, value]) => ({ key, value }))
const show = (text: string, say: string): Step => ({ say, do: { type: 'write', id: 'given', text } })
const change = (target: string, at: string | number, focus: string, say: string): Step =>
  ({ say, do: { type: 'tune', target, at, focus } })
const example = (act: PhysicsAction, say: string): Step => ({ say, do: act })

export function sample(name: Sample, slow = false, fast = false): Segment {
  const density = slow ? 995 : 600
  const title = name === 'spring' ? '弹簧回到原长，木块会停吗？' : name === 'projectile' ? '球会落在多远的地方？' : '松手后，物块最后停在哪儿？'
  const steps: Step[] = name === 'buoyancy' ? [
    show(`**已知条件**\n物块高 10 cm，体积 1 L\n物块密度 ${density} kg/m³\n水的密度 1000 kg/m³\ng = 10 N/kg`, '把物块整个按进水里。盯住物块正中的蓝点，松开手。'),
    example({ type: 'physics', id: 'tank', model: 'buoyancy', params: values({ density, fluid: 1000, volume: 1, gravity: 10 }),
      guess: '物块停稳后，中心会在哪儿？' },
      slow ? '它和水的密度很接近。松手时，向上的浮力只比重力大一点。' : '物块只要排开 0.6 L 水，就能让浮力和它的重力相等。'),
    change('tank', 0, 'lift', '回到刚松手的一刻。物块排开 1 L 水，水重 10 N，浮力就是 10 N。'),
    change('tank', slow ? 5 : 'early', 'displaced', slow ? '5 秒过去，它还没露出水面。此时排水量仍是 1 L。' : '看蓝色斜线。物块开始露出水面，排开的水变少了。'),
    change('tank', 'end', 'balance', slow ? '物块只露出薄薄一层，浮力就减小到和重力一样大。' : '物块停稳了。两支箭头一样长，方向相反，这两个力抵消了。'),
  ] : name === 'projectile' ? [
    show('**平抛**\n出发点高 20 m\n水平初速 20 m/s\ng = 10 m/s²\n忽略空气阻力', '站在 20 m 高的地方，把球水平抛出去。地面上，出发点正下方是 0 m。'),
    example({ type: 'physics', id: 'ball', model: 'projectile', params: values({ speed: 20, angle: 0, height: 20, gravity: 10, mass: 0.2 }),
      guess: '小球第一次碰到地面，会落在哪儿？' }, '球在空中待多久，由它落下的高度决定。这段时间里，它也在向前走。'),
    change('ball', 1, 'y', '看抛出 1 秒后，球下降了 5 m，离地还有 15 m。'),
    change('ball', 1, 'vx', '看水平速度。它仍然是每秒 20 m。'),
    change('ball', 'landing', 'x', '落下 20 m 用了 2 s。每秒向前 20 m，两秒就走了 40 m。'),
  ] : [
    show('**水平弹簧**\n从右边 0.6 m 处松手\n初速度为 0，水平面无摩擦\nm = 0.2 kg，k = 20 N/m', '把木块拉到平衡位置右边 0.6 m，松开手。'),
    example({ type: 'physics', id: 'block', model: 'spring', params: values({ stiffness: 20, mass: 0.2, amplitude: 0.6 }),
      guess: '松手后，木块第一次在哪儿掉头？' }, '弹簧回到原长时，木块已经有了速度。它会继续往左压弹簧。'),
    change('block', 'release', 'force', '重看一遍。松手时，弹簧拉着木块往左走。'),
    change('block', 'equilibrium', 'v', '到中点，弹簧刚好恢复原长，拉力消失。看蓝箭头，木块还在以 6 m/s 向左走。'),
    change('block', 'compressed', 'v', '到了左边 0.6 m 处，速度才变成 0。接下来它会向右走。'),
  ]
  if (name === 'spring' && fast) steps[1] = example({ type: 'physics', id: 'block', model: 'spring',
    params: values({ stiffness: 20, mass: 0.2, amplitude: 0.6 }), at: 'equilibrium', focus: 'v',
    guess: '木块从右边松开，第一次到哪里时跑得最快？' }, '弹簧回到原长，弹性势能全部转成动能。这一刻木块的速率最大。')
  return { v: 1, id: name, sessionId: 'offline', seq: 1, kind: 'lesson', title, createdAt: '2026-12-27T00:00:00Z', steps }
}
