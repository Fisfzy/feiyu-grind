import { GrindError } from '@/contracts/errors';
import type { GrindEventBus } from '@/contracts/events';
import type { CourseId } from '@/contracts/ids';
import type { RepositorySnapshot } from '@/contracts/repositories';
import type { GoalView } from '@/core/model/derive';
import { deriveGoalView, TUTOR_SILENT_THRESHOLD } from '@/core/model/derive';
import type {
  Answer,
  Blueprint,
  ConceptMap,
  Goal,
  IntakeField,
  Locale,
  Probe,
  SessionLink,
  Verdict,
} from '@/core/model/schema';
import {
  blueprintKey,
  ConceptMapSchema,
  GoalSchema,
  INTAKE_FIELDS,
  ProbeSchema,
  SAFE_KEY,
  SessionLinkSchema,
} from '@/core/model/schema';

import type { AskInput, CreateBlueprintInput, EditBlueprintInput, JudgeInput, MapOp, TutorBlueprintAttempt } from './tutorOps';
import {
  applyMapOperations,
  checkBlueprintRevision,
  prepareBlueprint,
  prepareDiagnosisEnd,
  prepareJudgment,
  validateAskAgainstView,
} from './tutorOps';

interface KeyedRepo<T> {
  load(key: string, signal?: AbortSignal): Promise<RepositorySnapshot<T> | null>;
  save(key: string, value: T, expectedRevision: number | null, signal?: AbortSignal): Promise<RepositorySnapshot<T>>;
  delete(key: string, expectedRevision: number | null, signal?: AbortSignal): Promise<void>;
  list(signal?: AbortSignal): Promise<readonly T[]>;
}

export interface TutorServiceRepos {
  readonly events?: GrindEventBus;
  readonly goals: KeyedRepo<Goal>;
  readonly sessionLinks: KeyedRepo<SessionLink>;
  readonly conceptMaps: {
    load(goalId: string, signal?: AbortSignal): Promise<RepositorySnapshot<ConceptMap> | null>;
    save(goalId: string, value: ConceptMap, expectedRevision: number | null, signal?: AbortSignal): Promise<RepositorySnapshot<ConceptMap>>;
    delete(goalId: string, expectedRevision: number | null, signal?: AbortSignal): Promise<void>;
  };
  readonly probes: {
    load(probeId: string, signal?: AbortSignal): Promise<RepositorySnapshot<Probe> | null>;
    save(probeId: string, value: Probe, expectedRevision: number | null, signal?: AbortSignal): Promise<RepositorySnapshot<Probe>>;
    delete(probeId: string, expectedRevision: number | null, signal?: AbortSignal): Promise<void>;
    listForGoal(goalId: string, signal?: AbortSignal): Promise<readonly Probe[]>;
  };
  readonly blueprints: {
    listForGoal(goalId: string, signal?: AbortSignal): Promise<readonly Blueprint[]>;
    load(goalId: string, rev: number, signal?: AbortSignal): Promise<RepositorySnapshot<Blueprint> | null>;
    save(goalId: string, rev: number, value: Blueprint, expectedRevision: number | null, signal?: AbortSignal): Promise<RepositorySnapshot<Blueprint>>;
    delete(goalId: string, rev: number, expectedRevision: number | null, signal?: AbortSignal): Promise<void>;
  };
}

export type { CreateBlueprintInput,EditBlueprintInput };

export class TutorService {
  private chain: Promise<unknown> = Promise.resolve();
  private readonly sessions = new Map<string, string>();
  private readonly linkedIds = new Set<string>();
  private readonly silentTurnCounts = new Map<string, number>();
  private readyPromise: Promise<void> | undefined;

  constructor(private readonly repos: TutorServiceRepos) {}

  ready(): Promise<void> {
    this.readyPromise ??= (async () => {
      const links = await this.repos.sessionLinks.list();
      for (const link of links) this.remember(link);
    })();
    return this.readyPromise;
  }

  private remember(link: SessionLink): void {
    this.sessions.set(link.goalId, link.sessionId);
    this.linkedIds.add(link.sessionId);
  }

  private updated(goalId: string, { revision }: { revision: number }): void {
    const courseId = this.sessions.get(goalId) as CourseId | undefined;
    if (courseId) this.repos.events?.emit('course:updated', { courseId, revision, source: 'local' });
  }

  isLinked(sessionId: string): boolean {
    return this.linkedIds.has(sessionId);
  }

  private withWrite<T>(task: () => Promise<T>): Promise<T> {
    const run = this.chain.then(task, task);
    this.chain = run.then(
      () => undefined,
      () => undefined,
    );
    return run;
  }

  async getGoal(goalId: string): Promise<Goal | undefined> {
    return (await this.repos.goals.load(goalId))?.value;
  }

  async getSessionLink(sessionId: string): Promise<SessionLink | undefined> {
    const link = (await this.repos.sessionLinks.load(sessionId))?.value;
    if (link) this.remember(link);
    return link;
  }

  async linkedSessionIds(): Promise<string[]> {
    await this.ready();
    return [...this.linkedIds];
  }

  async getMap(goalId: string): Promise<ConceptMap | undefined> {
    return (await this.repos.conceptMaps.load(goalId))?.value;
  }

  async listProbes(goalId: string): Promise<Probe[]> {
    const probes = await this.repos.probes.listForGoal(goalId);
    return [...probes].sort((a, b) => a.seq - b.seq);
  }

  async listBlueprints(goalId: string): Promise<Blueprint[]> {
    const blueprints = await this.repos.blueprints.listForGoal(goalId);
    return [...blueprints].sort((a, b) => a.rev - b.rev);
  }

  async goalView(goalId: string): Promise<GoalView | undefined> {
    const goal = await this.getGoal(goalId);
    if (!goal) return undefined;
    const [map, probes, blueprints] = await Promise.all([this.getMap(goalId), this.listProbes(goalId), this.listBlueprints(goalId)]);
    return deriveGoalView({ goal, map, probes, blueprints });
  }

  async goalViewForSession(sessionId: string): Promise<GoalView | undefined> {
    const link = await this.getSessionLink(sessionId);
    if (!link) return undefined;
    const view = await this.goalView(link.goalId);
    if (!view) return undefined;
    if (view.phase === 'diagnosing' && this.getTutorSilentCount(sessionId) >= TUTOR_SILENT_THRESHOLD) {
      return { ...view, tutorSilent: true };
    }
    return view;
  }

  getTutorSilentCount(sessionId: string): number {
    return this.silentTurnCounts.get(sessionId) ?? 0;
  }

  finishSilentTurn(sessionId: string): void {
    void this.goalViewForSession(sessionId).then((view) => {
      if (view?.phase === 'diagnosing') {
        this.silentTurnCounts.set(sessionId, this.getTutorSilentCount(sessionId) + 1);
      }
    }).catch(() => undefined);
  }

  resetTutorSilent(sessionId: string): void {
    this.silentTurnCounts.delete(sessionId);
  }

  createGoalForSession(input: {
    readonly sessionId: string;
    readonly text: string;
    readonly locale: Locale;
    readonly intake?: Partial<Record<IntakeField, string>>;
  }): Promise<GoalView> {
    return this.withWrite(async () => {
      if (!SAFE_KEY.test(input.sessionId)) throw new GrindError('validation', 'sessionId must match safe key pattern');
      const existing = await this.getSessionLink(input.sessionId);
      if (existing) throw new GrindError('conflict', `session "${input.sessionId}" is already linked to goal "${existing.goalId}"`);
      const text = input.text.trim();
      if (text.length === 0 || text.length > 300) throw new GrindError('validation', 'goal text must be 1..300 characters');
      const now = new Date().toISOString();
      const goalId = makeId('g');
      const intake: Goal['intake'] = {};
      if (input.intake) {
        for (const field of INTAKE_FIELDS) {
          const raw = input.intake[field]?.trim();
          if (raw && raw.length <= 500) intake[field] = { text: raw, source: 'self-report', by: 'learner', at: now };
        }
      }
      const goal = GoalSchema.parse({ v: 1, id: goalId, text, locale: input.locale, createdAt: now, intake, diagnosisEndedByLearner: false });
      const emptyMap = ConceptMapSchema.parse({ v: 1, goalId, rev: 0, concepts: [], edges: [], updatedAt: now });
      const link = SessionLinkSchema.parse({ v: 1, sessionId: input.sessionId, goalId, linkedAt: now });
      await this.repos.goals.save(goalId, goal, null);
      await this.repos.conceptMaps.save(goalId, emptyMap, null);
      const saved = await this.repos.sessionLinks.save(input.sessionId, link, null);
      this.remember(link);
      this.updated(goalId, saved);
      return (await this.goalView(goalId))!;
    });
  }

  async ensureGoalForCourse(courseId: CourseId, text: string, locale: Locale, intake?: Partial<Record<IntakeField, string>>): Promise<GoalView> {
    const existing = await this.goalViewForSession(courseId);
    if (existing) return existing;
    try {
      return await this.createGoalForSession({ sessionId: courseId, text: text.slice(0, 300), locale, ...(intake ? { intake } : {}) });
    } catch (error) {
      if (GrindError.is(error) && error.code === 'conflict') {
        const view = await this.goalViewForSession(courseId);
        if (view) return view;
      }
      throw error;
    }
  }

  private async requireMutableGoal(goalId: string, action: string): Promise<Goal> {
    const goal = await this.getGoal(goalId);
    if (!goal) throw new GrindError('not_found', `goal "${goalId}" not found`);
    if (goal.confirmedBlueprintRev !== undefined) throw new GrindError('conflict', `cannot ${action} after blueprint is confirmed`);
    return goal;
  }

  updateIntake(goalId: string, patch: Partial<Record<IntakeField, string>>, by: 'tutor' | 'learner'): Promise<{ view: GoalView; recorded: IntakeField[] }> {
    return this.withWrite(async () => {
      const goal = await this.requireMutableGoal(goalId, 'modify intake');
      const now = new Date().toISOString();
      const nextIntake: Goal['intake'] = { ...goal.intake };
      const recorded: IntakeField[] = [];
      for (const field of INTAKE_FIELDS) {
        const raw = patch[field]?.trim();
        if (!raw) continue;
        if (raw.length > 500) throw new GrindError('validation', `intake.${field} exceeds 500 characters`);
        nextIntake[field] = { text: raw, source: 'self-report', by, at: now };
        recorded.push(field);
      }
      if (recorded.length === 0) throw new GrindError('validation', 'provide at least one non-empty intake field');
      this.updated(goalId, await this.repos.goals.save(goalId, GoalSchema.parse({ ...goal, intake: nextIntake }), (await this.repos.goals.load(goalId))?.revision ?? null));
      return { view: (await this.goalView(goalId))!, recorded };
    });
  }

  applyMapOps(goalId: string, expectedRev: number, ops: readonly MapOp[]): Promise<{ map: ConceptMap; view: GoalView }> {
    return this.withWrite(async () => {
      await this.requireMutableGoal(goalId, 'modify the map');
      const now = new Date().toISOString();
      const snap = await this.repos.conceptMaps.load(goalId);
      const current = snap?.value ?? { v: 1 as const, goalId, rev: 0, concepts: [], edges: [], updatedAt: now };
      if (current.rev !== expectedRev) throw new GrindError('revision_conflict', `expectedRev ${expectedRev} does not match current map rev ${current.rev}`);
      if (ops.length === 0) throw new GrindError('validation', 'ops must contain at least one operation');
      const blueprints = ops.some((op) => op.op === 'archive') ? await this.listBlueprints(goalId) : [];
      const nextMap = applyMapOperations(current, ops, now, blueprints.at(-1));
      this.updated(goalId, await this.repos.conceptMaps.save(goalId, nextMap, snap?.revision ?? null));
      return { map: nextMap, view: (await this.goalView(goalId))! };
    });
  }

  createProbe(goalId: string, sessionId: string, input: AskInput): Promise<{ probe: Probe; view: GoalView }> {
    return this.withWrite(async () => {
      const view = await this.goalView(goalId);
      if (!view) throw new GrindError('not_found', `goal "${goalId}" not found`);
      validateAskAgainstView(view, input);
      const probe = ProbeSchema.parse({
        v: 1,
        id: makeId('p'),
        goalId,
        seq: view.probeCount + 1,
        sessionId,
        conceptIds: [...input.conceptIds],
        kind: input.kind,
        question: input.question.trim(),
        ...(input.options === undefined ? {} : { options: input.options.map((o) => o.trim()) }),
        intent: input.intent.trim(),
        askedAt: new Date().toISOString(),
      });
      this.updated(goalId, await this.repos.probes.save(probe.id, probe, null));
      return { probe, view: (await this.goalView(goalId))! };
    });
  }

  recordAnswer(goalId: string, probeId: string, answer: Answer): Promise<{ probe: Probe; view: GoalView }> {
    return this.withWrite(async () => {
      const snap = await this.repos.probes.load(probeId);
      const probe = snap?.value;
      if (!probe || probe.goalId !== goalId) throw new GrindError('not_found', `probe "${probeId}" not found for goal "${goalId}"`);
      if (probe.answer !== undefined) throw new GrindError('conflict', `probe "${probeId}" already has a recorded answer`);
      if ((await this.goalView(goalId))?.phase !== 'diagnosing') throw new GrindError('conflict', 'cannot answer outside diagnosis');
      const updated = ProbeSchema.parse({ ...probe, answer });
      this.updated(goalId, await this.repos.probes.save(probeId, updated, snap.revision));
      this.resetTutorSilent(probe.sessionId);
      return { probe: updated, view: (await this.goalView(goalId))! };
    });
  }

  judgeProbe(goalId: string, input: JudgeInput): Promise<{
    probe: Probe;
    storedVerdict: Verdict;
    selfRateDowngraded: boolean;
    choiceDowngraded: boolean;
    view: GoalView;
  }> {
    return this.withWrite(async () => {
      await this.requireMutableGoal(goalId, 'judge a probe');
      const snap = await this.repos.probes.load(input.probeId);
      const probe = snap?.value;
      if (!probe || probe.goalId !== goalId) throw new GrindError('not_found', `probe "${input.probeId}" not found for goal "${goalId}"`);
      const judgment = prepareJudgment(probe, input, new Date().toISOString());
      const updated = ProbeSchema.parse({ ...probe, judgment });
      this.updated(goalId, await this.repos.probes.save(probe.id, updated, snap.revision));
      return {
        probe: updated,
        storedVerdict: judgment.verdict,
        selfRateDowngraded: judgment.verdict === 'claimed',
        choiceDowngraded: judgment.choiceDowngraded === true,
        view: (await this.goalView(goalId))!,
      };
    });
  }

  endDiagnosisByLearner(goalId: string): Promise<GoalView> {
    return this.withWrite(async () => {
      const view = await this.goalView(goalId);
      if (!view) throw new GrindError('not_found', `goal "${goalId}" not found`);
      const next = prepareDiagnosisEnd(view);
      this.updated(goalId, await this.repos.goals.save(goalId, next, (await this.repos.goals.load(goalId))?.revision ?? null));
      return (await this.goalView(goalId))!;
    });
  }

  createBlueprint(goalId: string, input: CreateBlueprintInput | TutorBlueprintAttempt): Promise<GoalView> {
    return this.writeBlueprint(goalId, input);
  }

  editBlueprintByLearner(goalId: string, input: EditBlueprintInput): Promise<GoalView> {
    return this.writeBlueprint(goalId, input);
  }

  private writeBlueprint(goalId: string, input: CreateBlueprintInput | EditBlueprintInput | TutorBlueprintAttempt): Promise<GoalView> {
    return this.withWrite(async () => {
      const view = await this.goalView(goalId);
      if (!view) throw new GrindError('not_found', `goal "${goalId}" not found`);
      const record = prepareBlueprint(view, input, new Date().toISOString());
      this.updated(goalId, await this.repos.blueprints.save(record.goalId, record.rev, record, null));
      return (await this.goalView(goalId))!;
    });
  }

  confirmBlueprint(goalId: string, rev: number): Promise<GoalView> {
    return this.withWrite(async () => {
      const view = await this.goalView(goalId);
      if (!view) throw new GrindError('not_found', `goal "${goalId}" not found`);
      checkBlueprintRevision(view, rev, false);
      const next = GoalSchema.parse({ ...view.goal, confirmedBlueprintRev: rev });
      this.updated(goalId, await this.repos.goals.save(goalId, next, (await this.repos.goals.load(goalId))?.revision ?? null));
      return (await this.goalView(goalId))!;
    });
  }

  async eraseForSession(sessionId: string): Promise<void> {
    await this.withWrite(async () => {
      const linkSnap = await this.repos.sessionLinks.load(sessionId);
      const goalId = linkSnap?.value.goalId;
      if (goalId) {
        const probes = await this.listProbes(goalId);
        for (const probe of probes) {
          const snap = await this.repos.probes.load(probe.id);
          if (snap) await this.repos.probes.delete(probe.id, snap.revision);
        }
        const blueprints = await this.listBlueprints(goalId);
        for (const bp of blueprints) {
          const snap = await this.repos.blueprints.load(goalId, bp.rev);
          if (snap) await this.repos.blueprints.delete(goalId, bp.rev, snap.revision);
        }
        const mapSnap = await this.repos.conceptMaps.load(goalId);
        if (mapSnap) await this.repos.conceptMaps.delete(goalId, mapSnap.revision);
        const goalSnap = await this.repos.goals.load(goalId);
        if (goalSnap) await this.repos.goals.delete(goalId, goalSnap.revision);
      }
      if (linkSnap) await this.repos.sessionLinks.delete(sessionId, linkSnap.revision);
      if (goalId) this.sessions.delete(goalId);
      this.linkedIds.delete(sessionId);
      this.silentTurnCounts.delete(sessionId);
    });
  }
}

function makeId(prefix: string): string {
  return `${prefix}-${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`;
}

export { blueprintKey };
