import type { CourseId } from '../../contracts/ids';
import { splitCourseLessonKey } from '../../contracts/ids';
import type { ReasoningEffort } from '../../contracts/settings';

export interface AskEffortPersistence {
  load(): readonly PersistedAskEffort[];
  save(states: readonly PersistedAskEffort[]): void;
}

export interface PersistedAskEffort {
  readonly courseId: CourseId;
  readonly original: ReasoningEffort;
  readonly override: ReasoningEffort;
  readonly token: string;
}

export interface AskEffortControllerOptions {
  readonly getEffort: (courseId: CourseId) => ReasoningEffort;
  readonly setEffort: (courseId: CourseId, effort: ReasoningEffort) => Promise<void> | void;
  readonly persistence?: AskEffortPersistence;
  readonly storageKey?: string;
}

export interface AskEffortHandle extends PersistedAskEffort {
  readonly sessionKey: string;
}

function memoryPersistence(): AskEffortPersistence {
  let states: readonly PersistedAskEffort[] = [];
  return {
    load: () => states,
    save: (next) => { states = [...next]; },
  };
}

function browserPersistence(key: string): AskEffortPersistence {
  if (typeof localStorage === 'undefined') return memoryPersistence();
  return {
    load: () => {
      try {
        const parsed: unknown = JSON.parse(localStorage.getItem(key) ?? '[]');
        return Array.isArray(parsed) ? parsed as PersistedAskEffort[] : [];
      } catch {
        return [];
      }
    },
    save: (states) => {
      try { localStorage.setItem(key, JSON.stringify(states)); } catch { /* optional persistence */ }
    },
  };
}

function courseOf(sessionKey: string): CourseId {
  return splitCourseLessonKey(sessionKey).courseId as CourseId;
}

/** Temporarily changes the reasoning effort for one raise-hand or focused ask. */
export class AskEffortController {
  private readonly getEffort: AskEffortControllerOptions['getEffort'];
  private readonly setEffort: AskEffortControllerOptions['setEffort'];
  private readonly persistence: AskEffortPersistence;
  private readonly active = new Map<CourseId, AskEffortHandle>();

  constructor(options: AskEffortControllerOptions) {
    this.getEffort = options.getEffort;
    this.setEffort = options.setEffort;
    this.persistence = options.persistence ?? browserPersistence(options.storageKey ?? 'feiyu-grind:ask-effort');
    for (const state of this.persistence.load()) {
      if (state?.courseId && state.token) this.active.set(state.courseId, { ...state, sessionKey: state.courseId });
    }
  }

  private persist(): void {
    this.persistence.save([...this.active.values()].map(({ sessionKey: _sessionKey, ...state }) => state));
  }

  async begin(sessionKey: string, effort: ReasoningEffort): Promise<AskEffortHandle> {
    const courseId = courseOf(sessionKey);
    const existing = this.active.get(courseId);
    if (existing) await this.restore(existing);
    const original = this.getEffort(courseId);
    const handle: AskEffortHandle = {
      courseId, original, override: effort, token: `${Date.now()}-${Math.random().toString(36).slice(2)}`, sessionKey,
    };
    this.active.set(courseId, handle);
    this.persist();
    if (original !== effort) await this.setEffort(courseId, effort);
    return handle;
  }

  async end(handleOrSession: AskEffortHandle | string): Promise<void> {
    const courseId = typeof handleOrSession === 'string' ? courseOf(handleOrSession) : handleOrSession.courseId;
    const handle = this.active.get(courseId);
    if (!handle || (typeof handleOrSession !== 'string' && handle.token !== handleOrSession.token)) return;
    this.active.delete(courseId);
    this.persist();
    // A manual user change during the ask owns the new value and must survive.
    if (this.getEffort(courseId) === handle.override && handle.override !== handle.original) {
      await this.setEffort(courseId, handle.original);
    }
  }

  async restore(handle: AskEffortHandle): Promise<void> {
    await this.end(handle);
  }

  async withAsk<T>(sessionKey: string, effort: ReasoningEffort | undefined, ask: () => Promise<T>): Promise<T> {
    if (!effort) return ask();
    const handle = await this.begin(sessionKey, effort);
    try {
      return await ask();
    } finally {
      await this.end(handle);
    }
  }

  async run<T>(sessionKey: string, effort: ReasoningEffort | undefined, ask: () => Promise<T>): Promise<T> {
    return this.withAsk(sessionKey, effort, ask);
  }

  /** Restore an interrupted override after the host has recreated its sessions. */
  async recover(): Promise<void> {
    for (const handle of [...this.active.values()]) await this.end(handle);
  }

  noteManualChange(courseId: CourseId, effort: ReasoningEffort): void {
    const handle = this.active.get(courseId);
    if (!handle || effort === handle.override) return;
    this.active.delete(courseId);
    this.persist();
  }
}

