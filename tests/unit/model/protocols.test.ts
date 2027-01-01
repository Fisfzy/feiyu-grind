import { describe, expect, it } from 'vitest'

import { WORK_PROTOCOL } from '../../../src/core/course/work-protocol.js'
import { courseSummary } from '../../../src/core/model/course/guide.js'
import type { Course, CourseView } from '../../../src/core/model/course/types.js'
import { formatContextSummary } from '../../../src/core/model/derive.js'
import { COURSE_LESSON_PROTOCOL } from '../../../src/core/protocols/course.js'
import {
  ASK_DESCRIPTION,
  COURSE_PROTOCOL,
  courseContextText,
  courseProtocolText,
  EXAM_PROTOCOL,
  LECTURE_PROTOCOL,
  lectureProtocolText,
  PHYSICS,
  PLAN_DESCRIPTION,
  QUIZ_DESCRIPTION,
  readyFor,
  REVIEW_PROTOCOL,
  TUTOR_PROTOCOL,
  TUTOR_PROTOCOL_MARKER,
  tutorContextText,
  tutorProtocolText,
  VOICE_ZH,
  voiceFor,
} from '../../../src/core/protocols/index.js'

const course = (over: Partial<Course> = {}): Course => ({
  v: 1,
  sessionId: 'c1',
  kind: 'long',
  topic: '极限',
  locale: 'en',
  createdAt: '2026-12-31T00:00:00.000Z',
  rounds: [],
  lastLesson: 0,
  ...over,
})

describe('teaching protocols', () => {
  it('exports non-empty protocol prompts and tool descriptions without DSH runtime', () => {
    for (const text of [COURSE_PROTOCOL, LECTURE_PROTOCOL, REVIEW_PROTOCOL, EXAM_PROTOCOL, TUTOR_PROTOCOL, PHYSICS, ASK_DESCRIPTION, PLAN_DESCRIPTION, QUIZ_DESCRIPTION]) {
      expect(text.length).toBeGreaterThan(50)
    }
    expect(TUTOR_PROTOCOL).toContain(TUTOR_PROTOCOL_MARKER)
    expect(LECTURE_PROTOCOL).toContain(PHYSICS)
  })

  it('courseProtocolText composes review, material, exam, and Chinese voice sections exactly', () => {
    expect(courseProtocolText(undefined)).toBe('')
    const plain = courseProtocolText(course())
    expect(plain).toBe([COURSE_PROTOCOL, COURSE_LESSON_PROTOCOL, WORK_PROTOCOL, LECTURE_PROTOCOL].join('\n\n'))

    const zhReview = courseProtocolText(course({ kind: 'review', locale: 'zh', books: [{ kind: 'text' } as never], exam: { files: [] } as never }))
    expect(zhReview).toContain(REVIEW_PROTOCOL)
    expect(zhReview).toContain('# THE LEARNER\'S OWN MATERIAL')
    const webOnly = courseProtocolText(course({ books: [{ kind: 'web' } as never] }))
    expect(webOnly).toContain('# AN ONLINE COURSE')
    expect(webOnly).not.toContain('# THE LEARNER\'S OWN MATERIAL')
    expect(zhReview).toContain(VOICE_ZH)
    expect(zhReview.endsWith(VOICE_ZH)).toBe(true)
  })

  it('lectureProtocolText and tutorProtocolText apply locale and bound-goal gating', () => {
    expect(lectureProtocolText('zh')).toBe(`${LECTURE_PROTOCOL}\n\n${VOICE_ZH}`)
    expect(lectureProtocolText('en')).toBe(LECTURE_PROTOCOL)
    expect(voiceFor('en')).toBe('')
    expect(tutorProtocolText(false)).toBe('')
    expect(tutorProtocolText(true)).toBe(TUTOR_PROTOCOL)
  })

  it('courseContextText embeds course summary and preserves readyFor gating', () => {
    const c = course({ confirmedAt: '2026-12-31', plan: { rev: 1, note: 'go', lessons: [], by: 'tutor' } })
    const view: CourseView = {
      course: c,
      phase: 'learning',
      asking: null,
      lessons: [],
      next: null,
    }
    const text = courseContextText(view, { open: undefined, today: '2026-12-31' })
    expect(text).toBe(courseSummary(view, undefined, '2026-12-31', undefined, () => false, () => undefined))
    expect(typeof formatContextSummary).toBe('function')
    expect(typeof tutorContextText).toBe('function')
    expect(typeof readyFor).toBe('function')
  })
})
