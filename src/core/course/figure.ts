/** 收导师给题目画的图：写法和 `whiteboard_teach` 里的 `do` 一样，上题之前先查画不画得出来、有没有把答案写在图上。 */
import type { Figure, Pictured } from '../model/course/figure.js'
import { FIGURE_TYPES, hasPicture, wordsOn } from '../model/course/figure.js'
import type { QuizArgs } from '../model/course/schema.js'
import { FigureSchema } from '../model/course/schema.js'
import { materialLine, materialsIn } from '../model/lecture/chalk/kit-shelf.js'
import { checkSteps } from '../model/lecture/check.js'
import { checkTex } from '../model/lecture/check-tex.js'
import { mendAction } from '../tools/lecture/mend.js'
import { shapesIn } from './shapes.js'

type Sent = QuizArgs['questions'][number]
export interface Drawn { readonly figure?: Figure; readonly problems: readonly string[] }

/** 读一张图。编号由程序给，「先猜」「举例」这两栏题目里用不上。 */
export function readFigure(raw: Readonly<Record<string, unknown>> | undefined): Drawn {
  if (raw === undefined) return { problems: [] }
  const { guess: _, example: __, ...drawn } = raw
  if (!(FIGURE_TYPES as readonly unknown[]).includes(drawn['type'])) return { problems: [`figure.type must be one of ${FIGURE_TYPES.join(', ')}, written like "do" on the whiteboard`] }
  const parsed = FigureSchema.safeParse(mendAction({ ...drawn, id: 'q' }))
  if (!parsed.success) return { problems: parsed.error.issues.slice(0, 5).map(({ path, message }) => `figure${path.length ? `.${path.join('.')}` : ''}: ${message}`) }
  const figure = parsed.data
  const problems = figure.type === 'chalk' ? [] : checkSteps({ kind: 'lesson', steps: [{ say: 'Look at this figure.', do: figure }], onBoard: new Map(), checkTex }).slice(0, 5).map(({ message: text }) => `figure: ${text}`)
  return problems.length ? { problems } : { figure, problems: [] }
}

const bare = (text: string): string => text.normalize('NFKC').replace(/\\(?:mathrm|text|,|;|!|quad)|[\s$\\{}]/g, '').toLowerCase()
/** 图上写着对的那一项，又没写别的选项：等于把答案印出来了。几项都在图上的是「看图认」，不算。 */
export function printsAnswer(figure: Figure, { question, options, answer }: Pick<Sent, 'question' | 'options' | 'answer'>): string | undefined {
  const answers = [answer].flat()
  const words = wordsOn(figure).map(bare)
  const on = (option: string): boolean => { const own = bare(option); return own.length > 0 && words.some((word) => word === own || (word.endsWith(`=${own}`))) }
  if (options.some(option => !answers.includes(option) && on(option))) return undefined
  return answers.find(one => on(one) && !bare(question).includes(bare(one)))
}

export function figureProblems(q: Sent, { figure, problems }: Drawn): readonly string[] {
  if (q.figure === undefined) return []
  if (q.circuit ?? q.lab) return ['Choose one picture for this question: circuit, lab or figure']
  const told = figure && printsAnswer(figure, q)
  return told === undefined ? problems : [...problems, `figure prints the answer "${told}". Leave it out, or write "?" there`]
}

/** 说的是有形状的东西、报了具体的一处，却一张图都没有。只提一次，导师觉得不用，原样再送就行。 */
export function undrawn(args: QuizArgs): string[] {
  const concrete = (text: string): boolean => /\d|\$|(?<![A-Za-z])[A-Z](?![a-z])/.test(text)
  const lacks = (name: string, text: string, own: Pictured | { figure?: unknown }): string[] => {
    if (hasPicture(own as Pictured) || !concrete(text)) return []
    const shape = shapesIn(text)
    if (!shape) return []
    const [ready] = materialsIn([text], 1)
    return [`${name} speaks of ${shape.what}, and the learner has only words. Draw this very case ${ready ? `with kit, stopping at the step before the answer:\n${materialLine(ready)}\n` : `(${shape.with})`}`]
  }
  return [
    ...args.questions.flatMap((q, i) => lacks(`question ${i + 1}`, q.question, q)),
    ...(args.work === undefined ? [] : lacks('work', args.work, { circuit: args.work_circuit, figure: args.work_figure })),
  ]
}
