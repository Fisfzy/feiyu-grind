/* eslint-disable vitest/no-conditional-expect -- migrated reference pure tests keep their original loop/helper/message assertions */
import { describe, expect, it } from 'vitest'

import { addLessons } from '../../../src/core/model/course/add.js'
import { checkPlan } from '../../../src/core/model/course/check-plan.js'
import { courseView, quizView } from '../../../src/core/model/course/guide.js'
import { AskArgsSchema, CourseSchema, GaugeArgsSchema, PlanArgsSchema, QuizArgsSchema } from '../../../src/core/model/course/schema.js'
import type { Course, PlanLesson, Quiz } from '../../../src/core/model/course/types.js'
import { SegmentSchema, TeachArgsSchema } from '../../../src/core/model/lecture/schema.js'
import { dueToday, GAPS, planRecall, RecallSchema, turnAfter } from '../../../src/core/model/recall.js'
import { isDated,LESSON_RULES } from '../../../src/core/model/rules.js'

const planLesson = (id: string, day = 1, kind: 'lesson' | 'test' = 'lesson'): PlanLesson => ({
  id,
  kind,
  title: kind === 'test' ? '模拟考' : '极限',
  ...(kind === 'lesson' ? { en: 'Limits' } : {}),
  goal: '会独立求极限',
  points: ['极限定义'],
  minutes: 20,
  day,
})

const baseCourse = (over: Partial<Course> = {}): Course => ({
  v: 1,
  sessionId: 'course-1',
  kind: 'long',
  topic: '微积分',
  locale: 'zh',
  createdAt: '2026-12-31T08:00:00.000Z',
  rounds: [],
  lastLesson: 0,
  ...over,
})

const makeQuiz = (over: Partial<Quiz> = {}): Quiz => ({
  v: 1,
  sessionId: 'course-1',
  lessonId: 'l1',
  no: 1,
  createdAt: '2026-12-31T09:00:00.000Z',
  questions: [
    { question: '1 + 1 = ?', options: ['1', '2'], right: 1, why: '加法' },
    { question: '2 + 2 = ?', options: ['4', '5'], right: 0, why: '加法' },
  ],
  answers: [],
  ...over,
})

const facts = (course: Course, quizzes: readonly Quiz[] = []) => ({
  course,
  quizzes,
  lectureOf: () => undefined,
})

describe('course and tool Zod schemas', () => {
  it('AskArgsSchema accepts 1..5 distinct-option questions and rejects overflow, duplicates, and unknown keys', () => {
    const q = { question: '学过极限吗？', options: ['学过', '没学过'] }
    expect(AskArgsSchema.safeParse({ questions: [q] }).success).toBe(true)
    expect(AskArgsSchema.safeParse({ questions: [] }).success).toBe(false)
    expect(AskArgsSchema.safeParse({ questions: Array.from({ length: 6 }, () => q) }).success).toBe(false)
    expect(AskArgsSchema.safeParse({ questions: [{ ...q, options: ['一样', '一样'] }] }).success).toBe(false)
    expect(AskArgsSchema.safeParse({ questions: [q], courseId: 'other-course' }).success).toBe(false)
  })

  it('PlanArgsSchema validates lesson bounds, day/minutes, and optional partial-edit fields', () => {
    const valid = { note: '先补极限', lessons: [{ kind: 'lesson', title: '极限', en: 'Limits', goal: '会求极限', points: ['定义'], minutes: 20, day: 1 }] }
    expect(PlanArgsSchema.safeParse({ ...valid, after: 'l2', instead_of: ['l3'] }).success).toBe(true)
    expect(PlanArgsSchema.safeParse({ ...valid, lessons: [] }).success).toBe(false)
    expect(PlanArgsSchema.safeParse({ ...valid, lessons: [{ ...valid.lessons[0], minutes: 120 }] }).success).toBe(false)
    expect(PlanArgsSchema.safeParse({ ...valid, lessons: [{ ...valid.lessons[0], day: 0 }] }).success).toBe(false)
    expect(PlanArgsSchema.safeParse({ ...valid, lessons: [{ ...valid.lessons[0], kind: 'unknown' }] }).success).toBe(false)
  })

  it('QuizArgsSchema enforces 1..12 questions and answer in options shape', () => {
    const q = { question: '极限存在吗？', options: ['存在', '不存在'], answer: '存在', why: '定义' }
    expect(QuizArgsSchema.safeParse({ lesson: 'l1', questions: [q] }).success).toBe(true)
    expect(QuizArgsSchema.safeParse({ lesson: 'l1', questions: Array.from({ length: 12 }, () => q) }).success).toBe(true)
    expect(QuizArgsSchema.safeParse({ lesson: 'l1', questions: Array.from({ length: 13 }, () => q) }).success).toBe(false)
    expect(QuizArgsSchema.safeParse({ lesson: 'l1', questions: [{ ...q, point: 0 }] }).success).toBe(false)
    expect(QuizArgsSchema.safeParse({ lesson: 'bad id', questions: [q] }).success).toBe(false)
  })

  it('GaugeArgsSchema enforces block option and dependency bounds', () => {
    const block = { name: '极限', question: '求第一步？', options: ['代入', '洛必达'], answer: '代入', why: '先看连续' }
    expect(GaugeArgsSchema.safeParse({ blocks: [block] }).success).toBe(true)
    expect(GaugeArgsSchema.safeParse({ blocks: [{ ...block, needs: [0] }] }).success).toBe(false)
    expect(GaugeArgsSchema.safeParse({ blocks: [{ ...block, options: ['只有一个'] }] }).success).toBe(false)
  })
})

describe('course phase derivation and route revision', () => {
  it('CourseSchema preserves positive integer plan.rev and rules version and rejects invalid revisions', () => {
    const course = baseCourse({ plan: { rev: 3, note: '初稿', lessons: [planLesson('l1')], by: 'tutor', rules: 1 } })
    const parsed = CourseSchema.parse(course)
    expect(parsed.plan?.rev).toBe(3)
    expect(parsed.plan?.rules).toBe(1)
    expect(CourseSchema.safeParse({ ...course, plan: { ...course.plan!, rev: 0 } }).success).toBe(false)
    expect(CourseSchema.safeParse({ ...course, plan: { ...course.plan!, rev: -2 } }).success).toBe(false)
    expect(CourseSchema.safeParse({ ...course, plan: { ...course.plan!, rev: 1.5 } }).success).toBe(false)
    expect(CourseSchema.safeParse({ ...course, v: 2 }).success).toBe(false)
  })

  it('courseView walks asking -> planning -> draft -> learning -> finished', () => {
    const r1 = { id: 'r1', askedAt: '2026-12-31', questions: [{ question: '目标？', options: ['考试'] }] }
    expect(courseView(facts(baseCourse({ rounds: [r1] }))).phase).toBe('asking')
    const answered = { ...r1, answers: ['考试'], answeredAt: '2026-12-31' }
    expect(courseView(facts(baseCourse({ rounds: [answered], basics: [{ question: '什么时候考？', answer: '明天' }] }))).phase).toBe('planning')
    const draft = baseCourse({ rounds: [answered], plan: { rev: 1, note: '', lessons: [planLesson('l1'), planLesson('l2', 2, 'test')], by: 'tutor' } })
    expect(courseView(facts(draft)).phase).toBe('draft')
    const confirmed = { ...draft, confirmedAt: '2026-12-31', startOn: '2026-12-31', open: 'l1' }
    const learning = courseView(facts(confirmed))
    expect(learning.phase).toBe('learning')
    expect(learning.next).toBe('l1')

    const testCourse = { ...confirmed, plan: { ...confirmed.plan!, lessons: [planLesson('l1', 1, 'test')] }, open: 'l1' }
    const doneQuiz = makeQuiz({ lessonId: 'l1', answers: [1, 0], answeredAt: '2026-12-31T10:00:00.000Z' })
    const finished = courseView(facts(testCourse, [doneQuiz]))
    expect(finished.phase).toBe('finished')
    expect(finished.next).toBeNull()
    expect(finished.lessons[0]?.done).toBe(true)
  })

  it('addLessons protects started lessons and checkPlan flags unobservable goals', () => {
    const plan = [planLesson('l1', 1), planLesson('l2', 2), planLesson('l3', 3)]
    const fresh: PlanLesson[] = [{ id: 'l4', kind: 'lesson', title: '导数', en: 'Derivatives', goal: '会求导', points: ['求导'], minutes: 20, day: 2 }]
    expect(addLessons(plan, new Set(['l1']), fresh, { insteadOf: ['l1'] })).toMatch(/has started/)
    expect(addLessons(plan, new Set(['l1']), fresh, { after: 'l9' })).toMatch(/no lesson l9/)
    const added = addLessons(plan, new Set(['l1']), fresh, { after: 'l1', insteadOf: [] })
    expect(Array.isArray(added)).toBe(true)
    if (Array.isArray(added)) {
      expect(added).toHaveLength(4)
      expect(added[0]?.id).toBe('l1')
      expect(added.some(l => l.title === '导数')).toBe(true)
      expect(added.slice(1).every(l => l.id !== 'l1')).toBe(true)
    }

    expect(checkPlan(fresh, false)).toEqual([])
    const bad = [{ kind: 'lesson' as const, title: '什么是导数？', goal: '理解导数', points: ['定义'], minutes: 20, day: 1 }]
    expect(checkPlan(bad, true).length).toBeGreaterThanOrEqual(3)
    expect(isDated({ rules: LESSON_RULES })).toBe(false)
  })
})

describe('answer protection and spaced recall', () => {
  it('quizView withholds right answer and explanation until that question is answered', () => {
    const untouched = quizView(makeQuiz())
    expect(untouched.items).toHaveLength(2)
    for (const item of untouched.items) {
      expect(item).not.toHaveProperty('right')
      expect(item).not.toHaveProperty('why')
      expect(item).not.toHaveProperty('chosen')
    }

    const partial = quizView(makeQuiz({ answers: [1] }))
    expect(partial.items[0]).toMatchObject({ chosen: 1, right: 1, why: '加法' })
    expect(partial.items[1]).not.toHaveProperty('right')
    expect(partial.items[1]).not.toHaveProperty('why')
    expect(partial).toMatchObject({ answered: 1, done: false, correct: 1 })

    const viaView = courseView(facts(baseCourse({ plan: { rev: 1, note: '', lessons: [planLesson('l1')], by: 'tutor' } }), [makeQuiz({ answers: [1] })]))
    expect(viaView.lessons[0]?.quiz?.items[1]).not.toHaveProperty('right')
  })

  it('GAPS and turnAfter schedule 1/3/7/14/30-day steps, wrong answers tomorrow, and graduation after 5 rounds', () => {
    expect(GAPS).toEqual([1, 3, 7, 14, 30])
    expect(turnAfter(0, true, '2026-12-31')).toEqual({ step: 1, right: true, due: '2027-01-03' })
    expect(turnAfter(1, false, '2026-12-31')).toEqual({ step: 0, right: false, due: '2027-01-01' })
    expect(turnAfter(4, true, '2026-12-31')).toEqual({ step: 5, right: true, due: null })
  })

  it('planRecall and dueToday prioritize overdue wrong cards without exposing answer fields on cards', () => {
    const answered = makeQuiz({ answers: [0, 0], answeredAt: '2026-12-30T10:00:00.000Z' })
    const planned = planRecall([answered], () => undefined)
    expect(planned).toHaveLength(2)
    const due = dueToday(planned, '2026-12-31')
    expect(due.length).toBeGreaterThan(0)
    const rec = RecallSchema.parse({ v: 1, id: 'c--l1--1-0', sessionId: 'course-1', step: 1, due: '2027-01-03', right: true })
    expect(rec.due).toBe('2027-01-03')
    expect(RecallSchema.safeParse({ ...rec, due: '2027/01/03' }).success).toBe(false)
  })
})

describe('whiteboard schemas and rules versioning', () => {
  it('TeachArgsSchema validates lesson/answer parts, replyTo ids, and strict keys', () => {
    const part = { kind: 'lesson', title: '极限', steps: [{ say: '看这里', do: { type: 'write', id: 'w1', text: 'x' } }], last: true, covers: [1] }
    expect(TeachArgsSchema.safeParse(part).success).toBe(true)
    expect(TeachArgsSchema.safeParse({ ...part, steps: [] }).success).toBe(false)
    expect(TeachArgsSchema.safeParse({ ...part, replyTo: ['bad-id'] }).success).toBe(false)
    expect(TeachArgsSchema.safeParse({ kind: 'answer', title: '答', steps: [{ say: '好' }], replyTo: ['q1'] }).success).toBe(true)
    expect(TeachArgsSchema.safeParse({ ...part, courseId: 'other' }).success).toBe(false)
  })

  it('SegmentSchema round-trips a validated whiteboard segment', () => {
    const seg = {
      v: 1, id: 's1', sessionId: 'course-1', seq: 1, kind: 'lesson', title: '极限',
      steps: [{ say: '看这里' }], covers: [1], createdAt: '2026-12-31T09:00:00.000Z',
    }
    const parsed = SegmentSchema.parse(seg)
    expect(parsed).toMatchObject({ id: 's1', seq: 1, title: '极限' })
    expect(SegmentSchema.safeParse({ ...seg, v: 2 }).success).toBe(false)
    expect(SegmentSchema.safeParse({ ...seg, steps: [] }).success).toBe(false)
  })
})
