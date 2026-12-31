import type { SessionUpdate, StopReason } from '@agentclientprotocol/sdk';

import type { SerializedGrindError } from './errors';
import type { CourseId, RunId } from './ids';
import type { GrindSettings } from './settings';

export type RunKind = 'intake' | 'planning' | 'teaching' | 'quiz' | 'question' | 'command';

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

export interface GrindEventBus {
  on<K extends GrindEventName>(event: K, listener: GrindEventListener<K>): EventSubscription;
  once<K extends GrindEventName>(event: K, listener: GrindEventListener<K>): EventSubscription;
  off<K extends GrindEventName>(event: K, listener: GrindEventListener<K>): void;
  emit<K extends GrindEventName>(event: K, payload: GrindEventMap[K]): void;
  clear(): void;
  listenerCount(event?: GrindEventName): number;
}
