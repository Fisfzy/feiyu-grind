import { describe, expect, it } from 'vitest'

import { WORK_PROTOCOL } from '@/core/course/work-protocol'
import { LIVE_BOARD } from '@/core/lecture/live-board'
import type { Course } from '@/core/model/course/types'
import {
  BOOK_PROTOCOL, COURSE_PROTOCOL, courseProtocolText, EXAM_PROTOCOL, LECTURE_PROTOCOL, lessonProtocolText,
  PAPER_PROTOCOL, PHYSICS, QUIZ_DESCRIPTION, REVIEW_PROTOCOL, TEXT_PROTOCOL, VOICE_ZH, WEB_PROTOCOL, workspaceProtocolText,
} from '@/core/protocols'

const book = { kind: 'pdf' } as NonNullable<Course['books']>[number]
const exam = { files: [], papers: [] }
const courses = [
  { name: 'short', course: { kind: 'short' }, protocols: [] },
  { name: 'long+book', course: { kind: 'long', books: [book] }, protocols: [BOOK_PROTOCOL, WORK_PROTOCOL] },
  { name: 'paper', course: { kind: 'paper' }, protocols: [PAPER_PROTOCOL] },
  { name: 'review+exam', course: { kind: 'review', exam }, protocols: [REVIEW_PROTOCOL, EXAM_PROTOCOL, WORK_PROTOCOL] },
] satisfies { name: string; course: Omit<NonNullable<Parameters<typeof workspaceProtocolText>[0]>, 'locale'>; protocols: string[] }[]

describe('workspace and first-lesson instructions', () => {
  for (const { name, course, protocols } of courses) {
    const input = { ...course, locale: 'zh' as const }
    const workspace = workspaceProtocolText(input)
    const bytes = Buffer.byteLength(workspace, 'utf8')
    it(`keeps ${name} within the workspace budget (${bytes} bytes)`, () => {
      expect(bytes).toBeLessThan(30_000)
      expect(workspace).toContain(COURSE_PROTOCOL)
      expect(workspace).toContain('whiteboard_teach')
      for (const protocol of protocols) {
        expect(workspace).toContain(protocol)
        expect(courseProtocolText(input)).toContain(protocol)
      }
      const lesson = lessonProtocolText(input)
      for (const section of [LECTURE_PROTOCOL, LIVE_BOARD, PHYSICS, VOICE_ZH]) {
        expect(workspace).not.toContain(section)
        expect(lesson).toContain(section)
        expect(lesson.indexOf(section)).toBe(lesson.lastIndexOf(section))
      }
    })
  }

  it('keeps homework available after a mode change and recognizes articles outside paper mode', () => {
    const short = { kind: 'short' as const, locale: 'en' as const }
    expect(workspaceProtocolText(short)).not.toContain(WORK_PROTOCOL)
    expect(workspaceProtocolText({ ...short, works: [{} as never] })).toContain(WORK_PROTOCOL)
    expect(workspaceProtocolText({ ...short, books: [{ article: true } as never] })).toContain(PAPER_PROTOCOL)
  })

  it('keeps complete mixed-material sections across both deliveries, including existing work', () => {
    const course = {
      kind: 'review' as const, locale: 'en' as const, exam, works: [{} as never],
      books: [book, { kind: 'text' } as never, { kind: 'web' } as never, { article: true } as never],
    }
    const workspace = workspaceProtocolText(course)
    const lesson = lessonProtocolText(course)
    expect(Buffer.byteLength(workspace)).toBeLessThan(30_000)
    for (const section of [REVIEW_PROTOCOL, EXAM_PROTOCOL, PAPER_PROTOCOL, WORK_PROTOCOL, BOOK_PROTOCOL, TEXT_PROTOCOL, WEB_PROTOCOL]) {
      expect(workspace.includes(section) || lesson.includes(section)).toBe(true)
      expect(courseProtocolText(course)).toContain(section)
    }
  })

  it('describes exact multi-select answers, drawn circuits and quiz and homework figures', () => {
    for (const term of ['answer', 'list', 'c, note, ends', 'work_circuit', 'figure', 'work_figure']) {
      expect(QUIZ_DESCRIPTION).toContain(term)
    }
  })
})
