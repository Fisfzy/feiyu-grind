import { diagramFacts } from '../circuit/lesson.js'
import { netlist } from '../circuit/plan.js'
import { OwnCircuitSchema } from '../circuit/schema.js'
import { solveDC } from '../circuit/solve.js'
import { elementsOf } from './elements.js'
import { stepAt } from './guide.js'
import { checkLive, factsOf, isLive } from './live.js'
import { atEndWithinRoundoff, checkModel, experimentFacts, modelOf, settings } from './physics/registry.js'
import { ActionSchema } from './schema.js'
import type { Action, LectureView, OwnFigure, TrialFrame } from './types.js'

/** 自己接的线、改的数。整张图都给，导师要指着讲就照抄，不用从文字里拼；接错了算不出来的，说清是哪里不对。 */
function wiredFacts(act: Action | undefined, circuit: unknown, zh: boolean): string {
  if (act?.type !== 'schematic') return ''
  const { data } = OwnCircuitSchema.safeParse(circuit)
  if (!data) return ''
  const { find: _, hide: __, ...own } = data
  const works = solveDC(own).ok
  const note = zh
    ? `这张图是我自己改出来的，讲稿里的图没变。${works ? `要指着图讲，请先用 rewire 换成我这张：${JSON.stringify({ target: act.id, circuit: own })}` : '这样接算不出读数，rewire 也换不成它，请用话说清问题出在哪、怎么接回来。'}`
    : `I changed this figure myself; the one in your script is unchanged. ${works ? `To point at it, first use rewire to put mine up: ${JSON.stringify({ target: act.id, circuit: own })}` : 'It has no reading when wired like this and rewire cannot show it, so say in words what is wrong and how to fix it.'}`
  return `\n[${zh ? '我自己改过的图' : 'The figure as I changed it'}]\n${act.id} (schematic): ${works ? '' : `${netlist(own)}. No reading: `}${diagramFacts(own)}\n${note}`
}

/** 自己拨过的电路和光线。条件要是导师画图时也能用的，读数照它重算。 */
function ownFacts(act: Action | undefined, own: OwnFigure, zh: boolean): string {
  if ('circuit' in own) return wiredFacts(act, own.circuit, zh)
  if (act?.type !== ('wiring' in own ? 'circuit' : 'ray')) return ''
  const { closed, ...given } = 'wiring' in own ? own : { ...own, closed: true }
  const { data } = ActionSchema.safeParse({ ...act, ...given })
  if (!isLive(data) || checkLive(data).length > 0) return ''
  // 开关只有学习者能断。只动了它就没有可调的；动图那一步说的数会照合着开关来核对，所以断开以后的数要另放一步说
  const same = isLive(act) && factsOf(act) === factsOf(data)
  const note = zh
    ? `这张图是我自己改出来的，讲稿里的图没变。${same ? '' : '要指着图讲，请先用 adjust 把图调成同样的条件。'}${closed ? '' : '开关是我断开的，adjust 动不了它，请在不动图的一步里用话说。'}`
    : `I changed this figure myself; the one in your script is unchanged.${same ? '' : ' To point at it, first use adjust to set the same conditions.'}${closed ? '' : ' I opened the switch, which adjust cannot do, so say that in a step that does not change the figure.'}`
  return `\n[${zh ? '我自己改过的图' : 'The figure as I changed it'}]\n${data.id} (${data.type}): ${factsOf(data, closed)}\n${note}`
}

/** 只认本课这一步，宿主用同一模型重算。插话结束不写入原讲稿。 */
export function trialFacts(view: LectureView, trial: TrialFrame): string {
  const found = stepAt(view, trial.at)?.do
  // 图接到后面几段来时，那一步写的是对它做什么，顺着编号找回实验
  const act = found && 'target' in found ? elementsOf(view.segments).get(found.target) : found
  if ('own' in trial) return ownFacts(act && 'id' in act ? elementsOf(view.segments).get(act.id) : act, trial.own, view.lecture.locale === 'zh')
  if (act?.type !== 'physics') return ''
  const spec = modelOf(act.model)
  if (!spec) return ''
  const readings: string[] = []
  const stamps: number[] = []
  let longest = 0
  for (const { values, time } of trial.setups) {
    if (values.length !== spec.controls.length) return ''
    const params = spec.controls.map((c, i) => ({ key: c.key, value: values[i]! }))
    const frame = { ...act, params, at: undefined, guess: undefined }
    // 只解释真实控件能产生的组合冲突。缺值、越界值、伪造的时刻仍不作课堂证据。
    if (!Number.isFinite(time) || time < 0 || spec.controls.some((c, i) => {
      const v = values[i]!
      return !Number.isFinite(v) || v < c.min || v > c.max || (c.count && !Number.isInteger(v))
    })) return ''
    const errors = checkModel(frame)
    if (errors.length) {
      const given = spec.controls.map((c, i) => c.key + '=' + values[i] + c.unit).join(', ')
      readings.push(`${act.model} (${given}), model not applicable: ${errors.join(' ')} Do not infer readings or change the question.`)
      continue
    }
    const end = Math.max(spec.duration(settings(spec, frame)), act.model === 'buoyancy' ? 5 : 0)
    longest = Math.max(longest, end)
    const t = spec.sharedEnd ? time : atEndWithinRoundoff(time, end)
    if (!spec.sharedEnd && t > end) return ''
    stamps.push(t)
    readings.push(experimentFacts(frame, t))
  }
  // 两组都能继续求解时才允许共用较长的展示窗口。
  if (spec.sharedEnd && stamps.some(t => atEndWithinRoundoff(t, longest) > longest || t !== stamps[0])) return ''
  const prefix = view.lecture.locale === 'zh' ? '此刻自己试的条件与读数' : 'Current trial, not the scripted endpoint'
  return '\n[' + prefix + ']\n' + readings.map((r, i) => readings.length === 1 ? r : (i ? 'B · ' : 'A · ') + r).join('\n')
}
