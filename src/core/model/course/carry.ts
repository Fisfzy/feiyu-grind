/**
 * 上过的课留下了什么，写给导师看。
 *
 * - 长期课一上几十节，前面的对话早被宿主压缩掉了。不写在这里，导师就不知道讲过哪些词、用的是哪个例子，只能重讲或者另起一套。
 * - 每节只带几个词的名字；要讲的这一节用得上的那几节，才把例子、定义和结论带上。摘要每讲一段都要读一遍，全带上太费。
 * - 用得上哪几节由程序挑：最近上的一节，再加说的是同一件事的几节。
 */
import { englishOf, sheetOf } from '../lecture/sheet.js'
import { cardOf, mentions } from '../lecture/talk.js'
import type { LectureView, LessonSheet } from '../lecture/types.js'
import type { LessonView } from './types.js'
import { pointParts } from './types.js'

/** 一节课留下的：课后笔记，和开头那个情境。 */
export interface Left { readonly sheet: LessonSheet; readonly scene?: string | undefined; readonly finishedAt?: string | undefined }
export interface Heard { readonly lesson: LessonView; readonly left: Left }

export function leftBy(lecture: LectureView | undefined, points: readonly string[]): Left | undefined {
  if (!lecture) return undefined
  const parts = lecture.segments.filter(({ kind, dropped }) => kind === 'lesson' && !dropped)
  const sheet = sheetOf(parts, points)
  return sheet && { sheet, scene: cardOf(parts)?.want, finishedAt: lecture.lecture.finishedAt }
}

const covered = ({ points, marks }: LessonView): string[] => points.filter((_, i) => !marks[i]?.unfound)
const HAN = /\p{Script=Han}/u
/** 只拆中文术语末尾的英文别名，P(A) 和 P(B) 仍是两个不同的名字。 */
function names(term: string): string[] {
  const name = term.trim().toLowerCase()
  const alias = HAN.test(name) && /^(.+?)\s*[（(]([a-z][^()（）]*)[)）]$/.exec(name)
  return alias ? [alias[1]!, alias[2]!] : [name]
}

/** 漏讲过的课，笔记里可能连没讲到的也写上了。只带能对上已讲要点的词，听完补讲再用整份笔记。 */
export function coveredOnly(lesson: LessonView, left: Left): Left {
  if (!lesson.marks.some(({ unfound }) => unfound)) return left
  const learned = covered(lesson)
  // 「向量空间」里有「向量」两个字，不能据此把漏讲的「向量（Vector）」列为已讲。
  const missing = new Set(lesson.points.flatMap((point, i) => lesson.marks[i]?.unfound ? names(pointParts(point).term ?? point) : []))
  const words = left.sheet.words.filter(({ word, en }) => {
    if (names(word).some((name) => missing.has(name)) || (en && missing.has(en.trim().toLowerCase()))) return false
    return learned.some((point) => mentions(point, word) || (en && mentions(point, en)))
  })
  return { ...left, sheet: { words, learned } }
}

const NAMES = 6
const STANDS_ON = 4
const cut = (text: string, most: number): string => (text.length > most ? `${text.slice(0, most)}…` : text)
/** 一节课教过的词，只写名字。 */
export const taughtNames = ({ sheet }: Left): string => sheet.words.slice(0, NAMES).map(({ word }) => word).join(', ')

/** 一段话里能拿来比的小块：中文每两个字一块，别的文字按词。 */
function bits(text: string): Set<string> {
  const runs = text.toLowerCase().match(/\p{Script=Han}+|[\p{Script=Hiragana}\p{Script=Katakana}ー]+|[a-z0-9\u00c0-\u024f]+/gu) ?? []
  return new Set(runs.flatMap((run) => (HAN.test(run) && run.length > 2 ? Array.from({ length: run.length - 1 }, (_, i) => run.slice(i, i + 2)) : [run])))
}
/** 只比名字和要点：目标和那句大白话里都是「怎么」「能说出」这样的字，比不出什么。 */
const about = (lesson: LessonView): string => [lesson.title, lesson.en, ...covered(lesson)].join(' ')

/** 要讲的这一节站在哪几节上。`heard` 照上课的先后排。 */
export function standsOn(lesson: LessonView, heard: readonly Heard[]): Heard[] {
  const texts = heard.map(({ lesson: one, left }) => bits(`${about(one)} ${left.sheet.words.map(({ word, en }) => `${word} ${en ?? ''}`).join(' ')}`))
  // 到处都有的字眼不算数，只在一两节里出现过的才说明问题
  const worth = (bit: string): number => { const n = texts.filter((text) => text.has(bit)).length; return n === 0 ? 0 : Math.log((heard.length + 1) / n) }
  const want = [...bits(about(lesson))].map((bit) => [bit, worth(bit)] as const)
  const last = heard.length - 1
  const near = texts.map((text, i) => ({ i, score: want.reduce((sum, [bit, value]) => sum + (text.has(bit) ? value : 0), 0) / Math.sqrt(text.size || 1) }))
    .filter(({ i, score }) => score > 0 && i < last).sort((a, b) => b.score - a.score || b.i - a.i).slice(0, STANDS_ON - 1)
  return heard.filter((_, i) => i === last || near.some((one) => one.i === i))
}

export function leftLine({ lesson, left: { sheet, scene } }: Heard): string {
  const words = sheet.words.slice(0, NAMES).map((one) => {
    const en = englishOf(one)
    return `${one.word}${en ? ` (${en})` : ''} = ${cut(one.def, 90)}${one.tex ? ` $${one.tex}$` : ''}`
  })
  const results = sheet.learned.slice(0, 4).map((line) => cut(line, 120)).join('; ')
  return `- ${lesson.id} ${JSON.stringify(lesson.title)}.${scene ? ` Its situation: ${cut(scene, 140)}.` : ''}${words.length ? ` Words: ${words.join('; ')}.` : ''}${results ? ` It established: ${results}` : ''}`
}
