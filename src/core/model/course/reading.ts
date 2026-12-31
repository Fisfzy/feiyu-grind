/**
 * 读一篇论文：同一篇，不同的人要的不是一回事。开头问三句（为什么读、熟不熟、有多少时间），这里把答案变成给导师的几行话：这个人该怎么教。
 *
 * - 界面上的选项就是这里的字，答案照字认回来。他自己写的话认不出，原样留在答案里给导师看，这里不替他猜。
 * - 只说这个人用得上的，别的走法不写给导师，免得它混着用。通用的规矩在 `PAPER_PROTOCOL`。
 */
import type { Locale } from '../lecture/types.js'
import type { Course } from './types.js'
import { NEVER_LEARNED } from './types.js'

export type Purpose = 'curious' | 'grasp' | 'class' | 'exam' | 'present' | 'build' | 'judge'
export type Footing = 'never' | 'heard' | 'basics' | 'field'
export type Room = 'quarter' | 'hour' | 'tomorrow' | 'days'
export interface Reader { readonly purpose?: Purpose | undefined; readonly footing?: Footing | undefined; readonly room?: Room | undefined }

interface Choices<K extends string> { readonly question: string; readonly options: Readonly<Record<K, string>> }
/** 开头的三道题。 */
export const READING: Readonly<Record<Locale, { readonly purpose: Choices<Purpose>; readonly footing: Choices<Footing>; readonly room: Choices<Room> }>> = {
  zh: {
    purpose: {
      question: '读这篇是为了什么？',
      options: { curious: '就是好奇，想知道它讲了什么、厉害在哪', grasp: '想真正弄懂，每一步都要明白', class: '上课讨论或者写作业要用', exam: '考试要考这篇', present: '要讲给别人听，比如组会、课堂展示', build: '想照着做，或者用到自己的东西里', judge: '做研究，要看它靠不靠得住、能不能接着做' },
    },
    footing: {
      question: '这个方向你熟吗？',
      options: { never: NEVER_LEARNED.zh.paper, heard: '听说过几个词，没正经学过', basics: '学过基础课，论文里的东西有些没见过', field: '平时就看这个方向的论文' },
    },
    room: { question: '这次有多少时间？', options: { quarter: '十几分钟', hour: '一小时左右', tomorrow: '很快就要用，今晚到明天', days: '不急，分几天慢慢读' } },
  },
  en: {
    purpose: {
      question: 'Why are you reading it?',
      options: { curious: 'Just curious what it says and why it matters', grasp: 'I want to really understand it, step by step', class: 'For a class discussion or homework', exam: 'It is on my exam', present: 'I have to present it to other people', build: 'I want to build it or use it in my own work', judge: 'For research: can I trust it and build on it' },
    },
    footing: {
      question: 'How well do you know this field?',
      options: { never: NEVER_LEARNED.en.paper, heard: 'Heard a few words, never studied it', basics: 'Took the basic courses, but some of this is new', field: 'I read papers in this field' },
    },
    room: { question: 'How much time do you have?', options: { quarter: 'About fifteen minutes', hour: 'About an hour', tomorrow: 'I need it soon, tonight or tomorrow', days: 'No hurry, a few days is fine' } },
  },
}

const back = <K extends string>({ question, options }: Choices<K>, basics: Course['basics']): K | undefined => {
  const answer = basics?.find((told) => told.question === question)?.answer
  return (Object.keys(options) as K[]).find((key) => options[key] === answer)
}
export const readerOf = ({ basics, locale }: Pick<Course, 'basics' | 'locale'>): Reader => {
  const { purpose, footing, room } = READING[locale]
  return { purpose: back(purpose, basics), footing: back(footing, basics), room: back(room, basics) }
}

/** 说好了时间的，这几节加起来最多多少分钟。小测另算，所以不放宽。 */
export const ROOM_MINUTES: Readonly<Partial<Record<Room, number>>> = { quarter: 15, hour: 60 }

const PURPOSES: Readonly<Record<Purpose, string>> = {
  curious: 'They read out of curiosity. They want the story: what went badly before, what these people thought of, what speaks for it and where it stops. One idea that really lands is worth more than five that are mentioned. Leave out settings, training details, extra experiments and earlier work, and say in "note" that you did. When a machine has learned something, one line still says where its numbers come from: nobody wrote them in, it adjusted them on many examples; say so when that is not from the paper. They should end up able to tell a friend about it over dinner without getting it wrong.',
  grasp: 'They want to really see how it works, for themselves. Every step of the method, each with the reason it is there, and each worked once by hand on small numbers (in a paper without formulas, on one concrete case). Never skip a step because it is "easy to see". What the paper leaves unexplained is exactly where they will get stuck, so explain it. The experiments matter as the answer to "does it work, and which part does the work".',
  class: 'They need it for a class discussion or a piece of writing, so they have to say something about it themselves. Leave them with what it claims in one sentence, the reason or result that carries it, the strongest objection, and the sentence or figure to point at. Then a question or a position of their own: ask for it, show what speaks for it and against it, and do not hand them one to recite.',
  exam: 'An exam will ask about this paper. They must be able to write it down without the paper: the exact meaning of its terms, the steps of the method or of the argument in order, the main formulas, the few results people quote, with what was compared with what, and the limits the paper itself admits. Let them bring each of these back from memory at least once, and end with a "test" when there is time for one.',
  present: 'They have to present it to other people. Every lesson leaves them with one or two sentences they can say out loud, on the board as a "key" note. The first lesson already ends with the whole paper in one minute, so that they have something to stand on whatever happens. The last lesson is the rehearsal, on the same day when they need it soon: a plan for the time they have, minute by minute; the one or two figures worth showing and what to say at each, with what to point at first; and the questions listeners really ask (what is new here, is the comparison fair, why not the simpler way, where does it fail), each with an answer they could give and the page it comes from. They speak first: ask each one as an open "ask" and show an answer only afterwards. When the paper gives no answer, the honest reply is that it does not say.',
  build: 'They want to build it or put it to use. They need: what goes in and what comes out, with the shapes and units; every step in order, as short pseudocode; the settings, with the values the paper gives and where it gives them; what the paper leaves open, and what people usually do there (say that this part does not come from the paper); and the smallest version worth trying first, with what tells them it works: the shapes, rows that add up to 1, the trend the paper reports, never a score it does not give. When the paper gives too little to get its numbers again, say so in the first lesson. You have not run anything, so never say or suggest that you have.',
  judge: 'They do research and have to decide whether to trust it and build on it: what exactly is claimed; which table or figure carries that claim; whether the comparison is fair (same data, same budget, baselines tuned as carefully, how much results vary between runs); what is missing; what would show it to be wrong; what could be done next. Say which of these is the paper and which is your own judgement, and let them judge before you do.',
}
const FOOTINGS: Readonly<Record<Footing, string>> = {
  never: 'They have never met this field. Do not walk them through the sections of the paper, and do not repair everything they are missing first. Pick the few ideas without which this paper means nothing, and give each one right before it is needed, starting from something they can already see or do. The word from the paper comes after they have the idea. Words the whole field takes for granted ("model", "training", "sample") need their one plain sentence as well: that is where they drop out first.',
  heard: 'They have heard some of the words without having studied them, so knowing a word does not mean knowing the thing. Build each idea the paper stands on from a small example, at the place where it is needed, and only as much of it as the paper uses.',
  basics: 'They know the basics of the field, so do not teach those again. When the paper uses a basic idea, one line to recall it is enough. Slow down where something is new to them: what the paper stands on that a basic course does not teach, and what is new in the paper itself.',
  field: 'They read papers in this field. No background: one sentence on where this sits, then what is new, how strong the evidence is and what is open to question. Explaining a standard term to them wastes their time and makes them stop listening: no "term" cards for those, and "wonder" holds what a reviewer would ask. Two quiz questions after a lesson are enough, about weighing the evidence, not about what words mean.',
}
/** 又没学过、又只是好奇：不照论文的样子讲，整篇换一种好懂的讲法。 */
const STORY = 'So do not teach the paper; tell what it found out, as one easy story around one concrete example that stays the same from beginning to end: how people did it before and where that got stuck, the thought that got them out, what speaks for it, what it costs, and where it stops or was never tried. Say what came of it later only when you really know; for a new paper, nobody knows yet. No formulas; when a number helps, use ones small enough to work out in the head. Easy does not mean empty: they still learn why it works, and two or three real terms, each named after they have the idea. Choose the most important figure of the paper before you write the story, so that everything in it turns up in the story first. Near the end put it on the board with "clip" and go through every label: what it says in their language, and what it was in the story. (If you cannot see pictures, go through the words of its caption instead, and say so.) Do not tell them how well they are doing.'
const ROOMS: Readonly<Record<Room, string>> = {
  quarter: 'They have a quarter of an hour in all, so everything is on day 1 and the minutes add up to no more than 15; the quiz comes on top. Answer the one question that matters most to them, and say in "note" what is left out.',
  hour: 'They have about an hour in all, so everything is on day 1 and the minutes add up to no more than 60; the quiz comes on top. Lead with what they need most.',
  tomorrow: 'They need it by tomorrow. Everything they cannot do without goes on day 1, about an hour in all, in the order that helps them most if they have to stop early. Day 2 may be too late: it holds only what they could do without.',
  days: 'They are in no hurry. Spread it over several days, as much as fits in one sitting each day, and let the paper decide how many lessons it takes.',
}

/** 给导师的几行：这个人为什么读、站在哪、有多少时间，所以怎么教。 */
export function readerLines(course: Pick<Course, 'basics' | 'locale'>): string[] {
  const { purpose, footing, room } = readerOf(course)
  const lines = [
    ...(purpose ? [PURPOSES[purpose]] : []),
    ...(footing ? [FOOTINGS[footing]] : []),
    ...(purpose === 'curious' && footing === 'never' ? [STORY] : []),
    ...(room ? [ROOMS[room]] : []),
  ]
  return lines.length === 0 ? [] : ['About this learner, and so how to teach them this paper:', ...lines.map((line) => `- ${line}`)]
}
