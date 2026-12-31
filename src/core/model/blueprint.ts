import { nearestScheduled, topologicalOrder } from './graph.js'
import type { Blueprint, Concept, ConceptStatus, Edge, Goal, LearnerOp } from './schema.js'
import { BlueprintSchema, LearnerOpsSchema } from './schema.js'

type Modules = Blueprint['modules']
interface MapView {
  readonly concepts: readonly (Concept & { readonly status: ConceptStatus })[]
  readonly edges: readonly Edge[]
}

export interface Issue {
  code: string
  path: string
  message: string
  /** 提示涉及的知识点、它的前置和课时，界面据此用标签和课名写本地化提示。 */
  conceptId?: string
  prerequisiteId?: string
  lessonId?: string
}

export function schemaIssues(
  issues: readonly { code: string; path: readonly PropertyKey[]; message: string }[],
  prefix = '',
): Issue[] {
  return issues.map(({ code, path, message }) => ({
    code,
    path: path.reduce<string>((out, part) => typeof part === 'number'
      ? `${out}[${part}]` : `${out ? out + '.' : ''}${String(part)}`, prefix) || '<root>',
    message,
  }))
}

export class BlueprintValidationError extends Error {
  constructor(readonly issues: Issue[]) {
    super(issues.map(({ path, message }) => `${path}: ${message}`).join('; '))
  }
}

export function requiresLesson(status: ConceptStatus): boolean {
  return status === 'gap' || status === 'partial' || status === 'misconception'
}

function activeGraph(view: MapView) {
  const ordered = topologicalOrder(view.concepts, view.edges)
  const parents = new Map(ordered.map(c => [c.id, new Set<string>()]))
  for (const { from, to } of view.edges) {
    if (from !== to && parents.has(from)) parents.get(to)?.add(from)
  }
  return { ordered, parents }
}

type FirstLesson = { position: number; path: string; lessonId: string }

function checkPrerequisites(view: MapView, first: ReadonlyMap<string, FirstLesson>, issues: Issue[]) {
  const { ordered, parents } = activeGraph(view)
  const edges = view.edges.filter(({ from, to }) => parents.has(from) && parents.has(to))
  // 每条路径只检查最近的已排课前置。更早的先修关系已在该前置处检查，漏排的节点则要跨过去。
  for (const { id: to } of ordered) {
    const lesson = first.get(to)
    if (!lesson) continue
    for (const from of nearestScheduled(to, edges, id => first.has(id))) {
      if (first.get(from)!.position < lesson.position) continue
      issues.push({
        code: 'prerequisite-order', path: lesson.path, conceptId: to, prerequisiteId: from, lessonId: lesson.lessonId,
        message: `Teach prerequisite "${from}" in an earlier lesson than "${to}".`,
      })
    }
  }
}

export function checkBlueprint(modules: unknown, view: MapView, author: Blueprint['author'] = 'tutor') {
  const errors: Issue[] = []
  const warnings: Issue[] = []
  const teaching = author === 'tutor' ? errors : warnings
  const parsed = BlueprintSchema.shape.modules.safeParse(modules)
  if (!parsed.success) return { errors: schemaIssues(parsed.error.issues, 'modules'), warnings }

  const active = new Map(view.concepts.filter(c => !c.archived).map(c => [c.id, c.status]))
  const first = new Map<string, FirstLesson>()
  const ids = new Set<string>()
  function register(id: string, path: string) {
    if (ids.has(id)) errors.push({ code: 'duplicate-id', path, message: `Module and lesson IDs must be unique. Duplicate "${id}".` })
    ids.add(id)
  }

  let position = 0
  for (const [i, module] of parsed.data.entries()) {
    register(module.id, `modules[${i}].id`)
    for (const [j, lesson] of module.lessons.entries()) {
      const path = `modules[${i}].lessons[${j}]`
      register(lesson.id, path + '.id')
      position++
      if (position === 41) errors.push({ code: 'too-many-lessons', path, message: 'Use at most 40 lessons in total.' })
      const conceptsPath = path + '.conceptIds'
      const lessonId = lesson.id
      if (!lesson.conceptIds.length) {
        teaching.push({ code: 'empty-lesson', path: conceptsPath, lessonId, message: 'Cover at least one concept in this lesson.' })
      } else if (lesson.conceptIds.every(id => active.get(id) === 'shown')) {
        warnings.push({ code: 'shown-only', path: conceptsPath, lessonId, message: 'All concepts were demonstrated. Consider merging or skipping this lesson.' })
      }
      const seen = new Set<string>()
      for (const [k, id] of lesson.conceptIds.entries()) {
        const ref = `${conceptsPath}[${k}]`
        if (seen.has(id)) {
          errors.push({
            code: 'duplicate-concept', path: ref, conceptId: id, lessonId,
            message: `List concept "${id}" only once in this lesson.`,
          })
          continue
        }
        seen.add(id)
        if (!active.has(id)) errors.push({ code: 'unknown-concept', path: ref, message: `Concept "${id}" is missing or archived.` })
        else if (!first.has(id)) first.set(id, { position, path: ref, lessonId })
      }
    }
  }
  checkPrerequisites(view, first, teaching)
  for (const [id, status] of active) {
    if (first.has(id) || status === 'shown') continue
    const target = requiresLesson(status) ? teaching : warnings
    target.push({ code: 'uncovered', path: 'modules', conceptId: id, message: `No lesson covers "${id}" (${status}).` })
  }
  return { errors, warnings }
}

const COPY = {
  zh: { join: '、', goal: (title: string) => `能用自己的话解释「${title}」。`, note: '程序根据诊断结果生成的路线草稿。' },
  en: { join: ', ', goal: (title: string) => `Explain ${title} in your own words.`, note: 'Program-generated draft based on the diagnosis.' },
}
export function fallbackChangeNote(goal: Goal): string { return COPY[goal.locale].note }

const MAX_MODULES = 8

function groupLayers(layers: Concept[][]) {
  const groups: Concept[][] = []
  let start = 0
  while (start < layers.length) {
    let end = start + 1
    if (layers[start]!.length === 1) {
      while (layers[end]?.length === 1) end++
    }
    // 连续单课层够分成两组、每组至少两课时，按每组三课的目标均分。其余保留层界。
    const count = end - start
    const parts = count < 4 ? count : Math.min(MAX_MODULES - groups.length, Math.ceil(count / 3))
    for (let left = parts; left > 0; left--) {
      if (groups.length === MAX_MODULES - 1) return [...groups, layers.slice(start).flat()]
      const next = start + Math.ceil((end - start) / left)
      groups.push(layers.slice(start, next).flat())
      start = next
    }
  }
  return groups
}

function moduleTitle(group: Concept[], separator: string) {
  let title = ''
  for (const { label } of group) {
    const next = title ? title + separator + label : label
    if (next.length > 120) break
    title = next
  }
  return title
}

export function fallbackBlueprint(view: MapView & { readonly goal: Goal }): Modules {
  const copy = COPY[view.goal.locale]
  const { ordered, parents } = activeGraph(view)
  const depth = new Map<string, number>()
  const layers: Concept[][] = []
  for (const concept of ordered) {
    let level = 0
    for (const parent of parents.get(concept.id)!) level = Math.max(level, (depth.get(parent) ?? -1) + 1)
    depth.set(concept.id, level)
    if (concept.status === 'shown') continue
    const layer = layers[level] ??= []
    layer.push(concept)
  }

  const modules = groupLayers(layers.filter(Boolean)).map((group, i) => ({
    id: `m-${i + 1}`,
    title: moduleTitle(group, copy.join),
    lessons: group.map(({ id, label }) => ({
      id: `l-${id}`, title: label, minutes: 30, conceptIds: [id], goal: copy.goal(label),
    })),
  }))
  if (modules.length) return modules

  // 全部已掌握时只留一课复习；建图前就结束时只能使用学习者原话，不编造知识点。
  const review = ordered[0]
  const title = review?.label ?? view.goal.text.slice(0, 120)
  return [{ id: 'm-1', title, lessons: [{
    id: review ? `l-${review.id}` : 'l-goal', title, minutes: 30,
    conceptIds: review ? [review.id] : [], goal: copy.goal(title),
  }] }]
}

/** index 是移除源项后在目标列表中的位置，从 0 开始。 */
export function applyLearnerOps(modules: Modules, ops: readonly LearnerOp[]): Modules {
  const parsed = LearnerOpsSchema.safeParse(ops)
  if (!parsed.success) throw new BlueprintValidationError(schemaIssues(parsed.error.issues, 'ops'))
  const result = structuredClone(modules)
  for (const [i, op] of parsed.data.entries()) {
    function invalid(field: string, message: string): never {
      throw new BlueprintValidationError([{ code: 'invalid-operation', path: `ops[${i}].${field}`, message }])
    }
    function insert<T>(items: T[], index: number, item: T) {
      if (index > items.length) invalid('index', 'Move index is out of range.')
      items.splice(index, 0, item)
    }
    if ('moduleId' in op) {
      const module = result.find(m => m.id === op.moduleId) ?? invalid('moduleId', `Unknown module "${op.moduleId}".`)
      if (op.op === 'rename-module') module.title = op.title
      else {
        result.splice(result.indexOf(module), 1)
        if (op.op === 'move-module') insert(result, op.index, module)
      }
    } else {
      const source = result.find(m => m.lessons.some(l => l.id === op.lessonId))
        ?? invalid('lessonId', `Unknown lesson "${op.lessonId}".`)
      const lesson = source.lessons.find(l => l.id === op.lessonId)!
      if (op.op === 'rename-lesson') lesson.title = op.title
      else if (op.op === 'set-minutes') lesson.minutes = op.minutes
      else {
        source.lessons.splice(source.lessons.indexOf(lesson), 1)
        if (op.op === 'move-lesson') {
          const target = result.find(m => m.id === op.toModuleId) ?? invalid('toModuleId', `Unknown module "${op.toModuleId}".`)
          insert(target.lessons, op.index, lesson)
        }
        if (!source.lessons.length) result.splice(result.indexOf(source), 1)
      }
    }
  }
  const checked = BlueprintSchema.shape.modules.safeParse(result)
  if (!checked.success) throw new BlueprintValidationError(schemaIssues(checked.error.issues, 'modules'))
  return result
}

export function blueprintStats(modules: Modules) {
  const lessons = modules.flatMap(m => m.lessons)
  return { lessonCount: lessons.length, totalMinutes: lessons.reduce((sum, l) => sum + l.minutes, 0) }
}

type Version = Pick<Blueprint, 'rev' | 'parentRev' | 'author' | 'changeNote' | 'createdAt'> & ReturnType<typeof blueprintStats>

export interface BlueprintView {
  latest: Blueprint
  latestRev: number
  confirmedRev: number | null
  warnings: Issue[]
  totalMinutes: number
  versions: Version[]
}

export function blueprintView(blueprints: readonly Blueprint[], goal: Goal, view: MapView): BlueprintView | null {
  const ordered = [...blueprints].sort((a, b) => a.rev - b.rev)
  const latest = ordered.at(-1)
  if (!latest) return null
  const versions = ordered.map(({ rev, parentRev, author, changeNote, createdAt, modules }) => ({
    rev, ...(parentRev === undefined ? {} : { parentRev }), author, changeNote, createdAt, ...blueprintStats(modules),
  }))
  return {
    latest, latestRev: latest.rev, confirmedRev: goal.confirmedBlueprintRev ?? null,
    // 导师交稿时已经按严格规则校验过。若之后补判或变更前置，复核时给学习者提示。
    warnings: checkBlueprint(latest.modules, view, 'learner').warnings,
    totalMinutes: versions.at(-1)!.totalMinutes, versions,
  }
}
