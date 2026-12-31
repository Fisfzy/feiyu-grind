import type { SessionBinding } from '@/contracts/agent';
import { GrindError } from '@/contracts/errors';
import type { CourseId } from '@/contracts/ids';
import { asAcpSessionId } from '@/contracts/ids';
import type { CourseAgentBinding } from '@/contracts/paths';
import { ReasoningEffortSchema } from '@/contracts/settings';

export interface SessionBindingStore {
  get(courseId: CourseId): Promise<SessionBinding | null> | SessionBinding | null;
  set(binding: SessionBinding): Promise<void> | void;
  delete?(courseId: CourseId): Promise<void> | void;
}

export class MemorySessionBindingStore implements SessionBindingStore {
  private readonly map = new Map<CourseId, SessionBinding>();

  constructor(initial?: Iterable<SessionBinding>) {
    if (initial) {
      for (const binding of initial) this.map.set(binding.courseId, { ...binding });
    }
  }

  get(courseId: CourseId): SessionBinding | null {
    const found = this.map.get(courseId);
    return found ? { ...found } : null;
  }

  set(binding: SessionBinding): void {
    this.map.set(binding.courseId, { ...binding });
  }

  delete(courseId: CourseId): void {
    this.map.delete(courseId);
  }
}

export function sessionBindingToRecord(binding: SessionBinding, updatedAt: string = new Date().toISOString()): CourseAgentBinding {
  return {
    agentId: binding.agentId,
    acpSessionId: binding.acpSessionId,
    ...(binding.model !== undefined ? { model: binding.model } : {}),
    ...(binding.effort !== undefined ? { effort: binding.effort } : {}),
    updatedAt,
  };
}

export function recordToSessionBinding(courseId: CourseId, record: CourseAgentBinding): SessionBinding {
  const effortParsed = record.effort !== undefined ? ReasoningEffortSchema.safeParse(record.effort) : null;
  return {
    courseId,
    agentId: record.agentId,
    acpSessionId: asAcpSessionId(record.acpSessionId),
    ...(record.model !== undefined ? { model: record.model } : {}),
    ...(effortParsed?.success ? { effort: effortParsed.data } : {}),
  };
}

/** Minimal structural subset of VaultAgentBindingRepository. */
export interface VaultBindingRepositoryLike {
  load(courseId: CourseId, signal?: AbortSignal): Promise<{ readonly value: CourseAgentBinding; readonly revision: number } | null>;
  save(courseId: CourseId, value: CourseAgentBinding, expectedRevision: number | null, signal?: AbortSignal): Promise<unknown>;
  delete?(courseId: CourseId, expectedRevision: number | null, signal?: AbortSignal): Promise<void>;
}

export function createVaultSessionBindingStore(repo: VaultBindingRepositoryLike): SessionBindingStore {
  return {
    async get(courseId) {
      const snapshot = await repo.load(courseId);
      return snapshot ? recordToSessionBinding(courseId, snapshot.value) : null;
    },
    async set(binding) {
      for (let attempt = 0; attempt < 2; attempt += 1) {
        const current = await repo.load(binding.courseId);
        try {
          await repo.save(binding.courseId, sessionBindingToRecord(binding), current?.revision ?? null);
          return;
        } catch (error) {
          const conflict = GrindError.is(error) && (error.code === 'revision_conflict' || error.code === 'conflict');
          if (!conflict || attempt === 1) throw error;
        }
      }
    },
    async delete(courseId) {
      if (!repo.delete) return;
      const current = await repo.load(courseId);
      if (current) await repo.delete(courseId, current.revision);
    },
  };
}
