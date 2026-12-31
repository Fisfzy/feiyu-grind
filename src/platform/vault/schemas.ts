import { z } from 'zod';

import { CourseAgentBindingSchema } from '../../contracts/paths';
import type { Book, BookPage } from '../../core/model/book/types';
import { CourseSchema, DaySchema, QuizSchema } from '../../core/model/course/schema';
import { JotBookSchema } from '../../core/model/lecture/jots';
import { LectureSchema, SegmentSchema } from '../../core/model/lecture/schema';
import type { LectureView } from '../../core/model/lecture/types';
import type { RecallRecord } from '../../core/model/recall';
import { RecallSchema } from '../../core/model/recall';
import {
  BlueprintSchema,
  ConceptMapSchema,
  GoalSchema,
  ProbeSchema,
  SessionLinkSchema,
} from '../../core/model/schema';
import { StudyRecordSchema } from '../../core/model/study';

export {
  BlueprintSchema,
  ConceptMapSchema,
  CourseAgentBindingSchema,
  CourseSchema,
  GoalSchema,
  JotBookSchema,
  ProbeSchema,
  QuizSchema,
  SessionLinkSchema,
  StudyRecordSchema,
};

export type LectureEnvelope = LectureView;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export const LectureEnvelopeSchema: z.ZodType<LectureEnvelope> = z.preprocess(
  (raw) => {
    if (isRecord(raw) && 'header' in raw && !('lecture' in raw)) {
      return { ...raw, lecture: raw.header };
    }
    return raw;
  },
  z.object({ lecture: LectureSchema, segments: z.array(SegmentSchema) }),
);

export const RecallStateSchema = z.preprocess(
  (raw) => {
    if (Array.isArray(raw)) return raw as unknown;
    if (isRecord(raw) && Array.isArray(raw.cards)) return raw.cards as unknown;
    if (isRecord(raw) && Array.isArray(raw.records)) return raw.records as unknown;
    return raw;
  },
  z.array(RecallSchema),
) as z.ZodType<RecallState>;

export type RecallState = RecallRecord[];

const ChapterSchema = z.looseObject({
  title: z.string(),
  level: z.union([z.literal(1), z.literal(2)]),
  from: z.number().int(),
  to: z.number().int(),
});

export const LibraryBookSchema = z.looseObject({
  v: z.literal(1),
  id: z.string().min(1),
  name: z.string().min(1),
  kind: z.enum(['pdf', 'word', 'slides', 'photos', 'web', 'text']),
  pages: z.number().int().nonnegative(),
  chapters: z.array(ChapterSchema),
  blank: z.array(z.number().int()),
  tall: z.number().positive(),
  addedAt: z.string(),
}) as unknown as z.ZodType<Book>;

const PageLineSchema = z.looseObject({
  y: z.number(),
  h: z.number(),
  runs: z.array(z.tuple([z.number(), z.number(), z.string()])),
});

export const LibraryBookPageSchema = z.looseObject({
  w: z.number(),
  h: z.number(),
  lines: z.array(PageLineSchema),
});

export const LibraryBookTextSchema = z.array(LibraryBookPageSchema) as unknown as z.ZodType<BookPage[]>;

export type ActivityDayRecord = { readonly v: 1; readonly date: string; readonly steps: number; readonly answers: number };

export const ActivityDayRecordSchema: z.ZodType<ActivityDayRecord> = z.object({
  v: z.literal(1),
  date: DaySchema,
  steps: z.number().int().nonnegative(),
  answers: z.number().int().nonnegative(),
});
