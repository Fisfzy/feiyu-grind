import { z } from 'zod'

import { BOOK_ID, MAX_BOOKS, MAX_SPANS } from './types.js'

const text = z.string().trim().min(1).max(500)
const pair = z.tuple([text, text]) // 中文、英文
const link = z.url().max(1500).regex(/^https?:\/\//)
export const Textbook = z.object({
  id: text, title: text, original: text, author: text, edition: text.nullable(), year: z.number().int().nullable(),
  language: z.enum(['zh', 'en']), subject: z.enum(['math', 'physics', 'chem', 'bio', 'earth', 'cs', 'stats']),
  level: z.enum(['middle', 'high', 'college', 'advanced', 'unspecified']),
  audience: pair, needs: pair, why: pair, caveat: pair,
  // 键对应中英文主题词表，值是这部分从哪儿读起
  chapters: z.record(z.string(), pair), pages: z.number().int().positive().nullable(),
  format: text, pdfChapter: z.union([z.number().int().positive(), z.string().regex(/^\d+–\d+$/)]).optional(), bytes: z.number().int().positive().nullable(), url: link, pdf: link.nullable(),
  access: z.enum(['download', 'online', 'buy', 'unknown']), license: text.nullable(), evidence: link, source: text, checked: z.iso.date(),
})
export type Title = z.infer<typeof Textbook>
const page = z.number().int().positive()
const span = z.tuple([page, page]).refine(([a, b]) => a <= b)
export const DraftBooks = z.array(z.object({
  id: z.string().regex(BOOK_ID), chosen: z.array(z.number().int().nonnegative().max(299)).max(300),
  byPage: z.boolean().optional(), range: span, more: z.array(span).max(MAX_SPANS).optional(), out: z.boolean().optional(),
})).max(MAX_BOOKS)
export type DraftBook = z.infer<typeof DraftBooks>[number]
export const Selection = z.object({
  draft: DraftBooks.optional(),
  step: z.enum(['ask', 'own', 'find', 'skip', 'use']),
  cards: z.array(Textbook).max(3).optional(), topic: text.optional(),
  read: z.array(z.string().regex(BOOK_ID)).max(MAX_BOOKS).optional(),
  search: z.enum(['pending', 'unavailable', 'failed', 'empty', 'done']).optional(),
  pace: z.enum(['quick', 'practice', 'depth', 'start', 'exam']).optional(),
})
export type SelectionState = z.infer<typeof Selection>
