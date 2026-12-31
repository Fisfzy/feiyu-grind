import type { SessionUpdate, StopReason } from '@agentclientprotocol/sdk';
import { z } from 'zod';

import type { SerializedGrindError } from './errors';
import { GRIND_ERROR_CODES } from './errors';
import type { CourseId, RunId } from './ids';
import type { GrindSettings } from './settings';
import { GrindSettingsSchema } from './settings';

export type RunKind = 'intake' | 'planning' | 'teaching' | 'quiz' | 'question' | 'command';

export type AgentSessionStatus = 'starting' | 'idle' | 'running' | 'reconnecting' | 'crashed' | 'closed';

export interface GrindEventMap {
  'course:created': { readonly courseId: CourseId; readonly revision: number };
  'course:updated': {
    readonly courseId: CourseId;
    readonly revision: number;
    readonly source: 'local' | 'external' | 'tool' | 'controller';
  };
  'course:deleted': { readonly courseId: CourseId };
  'route:updated': { readonly courseId: CourseId; readonly revision: number };
  'lesson:opened': { readonly courseId: CourseId; readonly lessonId: string };
  'lecture:updated': { readonly courseId: CourseId; readonly lessonId: string; readonly revision: number };
  'quiz:updated': {
    readonly courseId: CourseId;
    readonly lessonId: string;
    readonly quizNo: number;
    readonly revision: number;
  };
  'recall:updated': { readonly cardId?: string | undefined; readonly revision?: number | undefined };
  'session:update': {
    readonly courseId: CourseId;
    readonly runId: RunId;
    readonly update: SessionUpdate;
  };
  'agent:status-changed': { readonly courseId: CourseId; readonly status: AgentSessionStatus };
  'permission:requested': {
    readonly requestId: string;
    readonly courseId: CourseId | null;
    readonly toolName?: string | undefined;
  };
  'run:started': {
    readonly courseId: CourseId;
    readonly runId: RunId;
    readonly revision: number;
    readonly kind: RunKind;
  };
  'run:finished': {
    readonly courseId: CourseId;
    readonly runId: RunId;
    readonly stopReason: StopReason;
    readonly revision: number;
  };
  'run:error': {
    readonly courseId: CourseId;
    readonly runId: RunId;
    readonly error: SerializedGrindError;
    readonly revision: number;
  };
  'mcp:tool': {
    readonly courseId: CourseId;
    readonly runId: RunId;
    readonly toolName: string;
    readonly ok: boolean;
  };
  'settings:changed': { readonly settings: GrindSettings };
}

export type GrindEventName = keyof GrindEventMap;
export type GrindEventListener<K extends GrindEventName> = (payload: GrindEventMap[K]) => void;

export interface EventSubscription {
  unsubscribe(): void;
}

export type EventDisposer = () => void;

export interface GrindEventBus {
  on<K extends GrindEventName>(event: K, listener: GrindEventListener<K>): EventSubscription;
  once<K extends GrindEventName>(event: K, listener: GrindEventListener<K>): EventSubscription;
  subscribe<K extends GrindEventName>(event: K, listener: GrindEventListener<K>): EventDisposer;
  off<K extends GrindEventName>(event: K, listener: GrindEventListener<K>): void;
  emit<K extends GrindEventName>(event: K, payload: GrindEventMap[K]): void;
  clear(): void;
  listenerCount(event?: GrindEventName): number;
}

const courseIdSchema = z.string().min(1) as unknown as z.ZodType<CourseId>;
const runIdSchema = z.string().min(1) as unknown as z.ZodType<RunId>;
const revisionSchema = z.number().int().positive();

export const GrindEventPayloadSchemas: { readonly [K in GrindEventName]: z.ZodType<GrindEventMap[K]> } = {
  'course:created': z.object({ courseId: courseIdSchema, revision: revisionSchema }),
  'course:updated': z.object({
    courseId: courseIdSchema,
    revision: revisionSchema,
    source: z.enum(['local', 'external', 'tool', 'controller']),
  }),
  'course:deleted': z.object({ courseId: courseIdSchema }),
  'route:updated': z.object({ courseId: courseIdSchema, revision: revisionSchema }),
  'lesson:opened': z.object({ courseId: courseIdSchema, lessonId: z.string().min(1) }),
  'lecture:updated': z.object({ courseId: courseIdSchema, lessonId: z.string().min(1), revision: revisionSchema }),
  'quiz:updated': z.object({
    courseId: courseIdSchema,
    lessonId: z.string().min(1),
    quizNo: z.number().int().positive(),
    revision: revisionSchema,
  }),
  'recall:updated': z.object({ cardId: z.string().optional(), revision: revisionSchema.optional() }),
  'session:update': z.object({
    courseId: courseIdSchema,
    runId: runIdSchema,
    update: z.custom<SessionUpdate>((value) => typeof value === 'object' && value !== null && 'sessionUpdate' in value),
  }),
  'agent:status-changed': z.object({
    courseId: courseIdSchema,
    status: z.enum(['starting', 'idle', 'running', 'reconnecting', 'crashed', 'closed']),
  }),
  'permission:requested': z.object({
    requestId: z.string().min(1),
    courseId: courseIdSchema.nullable(),
    toolName: z.string().optional(),
  }),
  'run:started': z.object({
    courseId: courseIdSchema,
    runId: runIdSchema,
    revision: revisionSchema,
    kind: z.enum(['intake', 'planning', 'teaching', 'quiz', 'question', 'command']),
  }),
  'run:finished': z.object({
    courseId: courseIdSchema,
    runId: runIdSchema,
    stopReason: z.enum(['end_turn', 'max_tokens', 'max_turn_requests', 'refusal', 'cancelled']),
    revision: revisionSchema,
  }),
  'run:error': z.object({
    courseId: courseIdSchema,
    runId: runIdSchema,
    revision: revisionSchema,
    error: z.object({ code: z.enum(GRIND_ERROR_CODES), message: z.string().min(1) }),
  }),
  'mcp:tool': z.object({
    courseId: courseIdSchema,
    runId: runIdSchema,
    toolName: z.string().min(1),
    ok: z.boolean(),
  }),
  'settings:changed': z.object({ settings: GrindSettingsSchema }),
};
