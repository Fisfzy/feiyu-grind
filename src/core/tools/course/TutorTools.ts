import { z } from 'zod';

import { GrindError } from '@/contracts/errors';
import type { GrindEventBus } from '@/contracts/events';
import type { CourseId } from '@/contracts/ids';
import type { CreateBlueprintInput, MapOp } from '@/core/course/tutorOps';
import { checkBlueprintRevision, ToolFailureGuard } from '@/core/course/tutorOps';
import type { TutorService } from '@/core/course/TutorService';
import { blueprintStats, BlueprintValidationError, schemaIssues } from '@/core/model/blueprint';
import type { GoalView } from '@/core/model/derive';
import { isConceptCovered, nextHint } from '@/core/model/derive';
import type { IntakeField, SessionLink } from '@/core/model/schema';
import {
  BlueprintSchema,
  CONCEPT_ID,
  INTAKE_FIELDS,
  JUDGE_VERDICTS,
  MAX_PROBE_CONCEPTS,
  MAX_QUESTION_LENGTH,
  PROBE_KINDS,
  SAFE_KEY,
} from '@/core/model/schema';
import { normalizeModelText } from '@/core/model/text';
import { REPLAN_PREREQUISITE_HINT } from '@/core/protocols/tutor';
import { defineTeachingTool } from '@/core/tools/base/TeachingTool';
import type { TeachingToolRegistry } from '@/core/tools/base/TeachingToolRegistry';

const StateArgsSchema = z.object({});
const IntakeArgsSchema = z.object({
  goal: z.string().min(1).max(500).optional(),
  background: z.string().min(1).max(500).optional(),
  purpose: z.string().min(1).max(500).optional(),
  targetLevel: z.string().min(1).max(500).optional(),
  timeBudget: z.string().min(1).max(500).optional(),
});

const MapOpSchema = z.discriminatedUnion('op', [
  z.object({ op: z.literal('add'), id: z.string().regex(CONCEPT_ID), label: z.string().min(1).max(80), summary: z.string().max(300).optional() }),
  z.object({ op: z.literal('rename'), id: z.string().regex(CONCEPT_ID), label: z.string().min(1).max(80), summary: z.string().max(300).optional() }),
  z.object({ op: z.literal('link'), from: z.string().regex(CONCEPT_ID), to: z.string().regex(CONCEPT_ID) }),
  z.object({ op: z.literal('unlink'), from: z.string().regex(CONCEPT_ID), to: z.string().regex(CONCEPT_ID) }),
  z.object({ op: z.literal('archive'), id: z.string().regex(CONCEPT_ID) }),
]);

const MapArgsSchema = z.object({
  expectedRev: z.number().int().nonnegative(),
  ops: z.array(MapOpSchema).min(1).max(30),
});

const TutorAskArgsSchema = z.object({
  conceptIds: z.array(z.string().regex(CONCEPT_ID)).min(1).max(MAX_PROBE_CONCEPTS, `List at most ${MAX_PROBE_CONCEPTS} concepts directly tested by this question.`),
  kind: z.enum(PROBE_KINDS),
  question: z.string().min(1).max(MAX_QUESTION_LENGTH),
  options: z.array(z.string().min(1).max(120)).min(2).max(5).optional(),
  intent: z.string().min(1).max(300),
});

const JudgeArgsSchema = z.object({
  probeId: z.string().regex(SAFE_KEY),
  verdict: z.enum(JUDGE_VERDICTS),
  reason: z.string().min(1).max(300),
  misconception: z.string().max(300).optional(),
});

const Revision = z.number().int().nonnegative();
const RevisionFields = z.object({ expectedRev: z.unknown().optional(), basedOnRev: z.unknown().optional() });
export const BlueprintArgsSchema = z.strictObject({
  expectedRev: Revision,
  basedOnRev: Revision.optional(),
  changeNote: BlueprintSchema.shape.changeNote,
  modules: BlueprintSchema.shape.modules,
});

export const BLUEPRINT_DESCRIPTION = [
  'Draft after the diagnosis summary (expectedRev 0), or replan only on learner request (expectedRev and optional basedOnRev must match the latest revision).',
  'Write lesson and module titles, lesson goals and changeNote (at most 300 characters) in the language of the learner’s original goal and recent messages.',
  'Aim for 2–8 nonempty modules (minimum 1), up to 40 lessons total, 5–120 minutes each. Keep module and lesson IDs unique across the draft and reuse lesson IDs across revisions.',
  'Cover 1–3 active concepts per lesson. Cover every gap, partial and misconception. First teach each prerequisite in an earlier lesson than its dependent if both are covered.',
  'Missing claimed/unprobed concepts and lessons entirely on shown concepts produce warnings. Only the learner can confirm.',
].join(' ');

const EXPLAIN_PREREQUISITE_CHANGES =
  'If you changed prerequisites via `tutor_map` while replanning (archiving a concept also removes its links), explain which links you added or removed and why in your reply to the learner. ';

function compactView(view: GoalView): Record<string, unknown> {
  return {
    goalId: view.goal.id,
    goalText: view.goal.text,
    locale: view.goal.locale,
    phase: view.phase,
    missingIntake: view.missingIntake,
    mapRev: view.mapRev,
    concepts: view.concepts.map((c) => ({
      id: c.id,
      label: c.label,
      ...(c.archived ? { archived: true } : {}),
      status: c.status,
      probeCount: c.probeCount,
      ...(c.blockedBy !== undefined && c.blockedBy.length > 0 ? { blockedBy: c.blockedBy } : {}),
    })),
    edges: view.edges,
    probeCount: view.probeCount,
    maxProbes: view.maxProbes,
    pendingProbe: view.pendingProbe === null ? null : { id: view.pendingProbe.id, seq: view.pendingProbe.seq, question: view.pendingProbe.question },
    unjudgedProbe:
      view.unjudgedProbe === null
        ? null
        : {
            id: view.unjudgedProbe.id,
            seq: view.unjudgedProbe.seq,
            question: view.unjudgedProbe.question,
            answer: view.unjudgedProbe.answer,
          },
    diagnosisComplete: view.diagnosisComplete,
    ...(view.diagnosisCompleteReason === undefined ? {} : { diagnosisCompleteReason: view.diagnosisCompleteReason }),
    nextFocus: view.nextFocus,
    ...(view.blueprint ? { blueprint: view.blueprint.latest } : {}),
    next: nextHint(view),
  };
}

export interface TutorToolDeps {
  readonly store: TutorService;
  readonly events?: GrindEventBus;
  readonly isActive?: (courseId: string) => boolean;
  readonly guard?: ToolFailureGuard;
}

export function createTutorTools(deps: TutorToolDeps) {
  const guard = deps.guard ?? new ToolFailureGuard();
  const active = deps.isActive ?? (() => true);
  const updated = (courseId: CourseId): void => {
    deps.events?.emit('course:updated', { courseId, revision: Date.now(), source: 'tool' });
  };

  const requireLink = async (courseId: string): Promise<SessionLink> => {
    const link = await deps.store.getSessionLink(courseId);
    if (!link || !active(courseId)) {
      throw new GrindError('permission_denied', 'No active learning goal is linked to this course. Follow [Course State] and use course_* tools until the learner links a goal.');
    }
    return link;
  };

  const tutorState = defineTeachingTool({
    name: 'tutor_state',
    description: 'Read the compact GoalView for this linked learning session (phase, concept statuses, edges, pending/unjudged probe, nextFocus, latest blueprint).',
    inputSchema: StateArgsSchema,
    async execute(input, context) {
      return guard.run('tutor_state', context.courseId, async () => {
        const link = await requireLink(context.courseId);
        StateArgsSchema.parse(input);
        const view = await deps.store.goalViewForSession(link.sessionId);
        if (!view) throw new GrindError('not_found', `goal "${link.goalId}" not found`);
        return compactView(view);
      });
    },
  });

  const tutorIntake = defineTeachingTool({
    name: 'tutor_intake',
    description:
      'Record the learner self-reported goal, background, purpose, targetLevel, or timeBudget. Stored as self-report only; never counts as mastery.',
    inputSchema: IntakeArgsSchema,
    async execute(input, context) {
      return guard.run('tutor_intake', context.courseId, async () => {
        const link = await requireLink(context.courseId);
        const patch: Partial<Record<IntakeField, string>> = {};
        for (const field of INTAKE_FIELDS) {
          const value = input[field];
          if (value !== undefined) patch[field] = value;
        }
        const { view, recorded } = await deps.store.updateIntake(link.goalId, patch, 'tutor');
        updated(context.courseId);
        return { ok: true, goalId: link.goalId, recorded, missing: view.missingIntake, phase: view.phase, next: nextHint(view) };
      });
    },
  });

  const tutorMap = defineTeachingTool({
    name: 'tutor_map',
    description:
      'Update the prerequisite concept map with expectedRev. Supports add, rename, link (from is prerequisite of to), unlink, and archive. Rejects cycles, dangling edges and archiving concepts referenced by the latest blueprint.',
    inputSchema: MapArgsSchema,
    async execute(input, context) {
      return guard.run('tutor_map', context.courseId, async () => {
        const link = await requireLink(context.courseId);
        const ops: MapOp[] = input.ops.map((item) => {
          if (item.op === 'add' || item.op === 'rename') {
            return { op: item.op, id: item.id, label: item.label, ...(item.summary !== undefined ? { summary: item.summary } : {}) };
          }
          if (item.op === 'link' || item.op === 'unlink') return { op: item.op, from: item.from, to: item.to };
          return { op: item.op, id: item.id };
        });
        const { map, view } = await deps.store.applyMapOps(link.goalId, input.expectedRev, ops);
        updated(context.courseId);
        const remind = view.phase === 'blueprint-draft' && ops.some(({ op }) => op === 'link' || op === 'unlink' || op === 'archive');
        const next = nextHint(view);
        return {
          ok: true,
          rev: map.rev,
          conceptCount: map.concepts.filter((c) => !c.archived).length,
          edgeCount: map.edges.length,
          phase: view.phase,
          next: remind ? `${next} ${REPLAN_PREREQUISITE_HINT}` : next,
        };
      });
    },
  });

  const tutorAsk = defineTeachingTool({
    name: 'tutor_ask',
    description: `Ask ONE diagnostic question. List 1–${MAX_PROBE_CONCEPTS} directly tested concepts; the judgment applies to each. Write the question and options in the language of the learner’s original goal and recent messages. Use actual newlines in the question and options and put code in fenced blocks (\`\`\`). Fails if another probe is still unanswered. After success, wait for the learner without repeating the question.`,
    inputSchema: TutorAskArgsSchema,
    async execute(input, context) {
      return guard.run('tutor_ask', context.courseId, async () => {
        const link = await requireLink(context.courseId);
        const { probe, view } = await deps.store.createProbe(link.goalId, link.sessionId, {
          conceptIds: input.conceptIds,
          kind: input.kind,
          question: normalizeModelText(input.question),
          ...(input.options === undefined ? {} : { options: input.options.map(normalizeModelText) }),
          intent: input.intent,
        });
        updated(context.courseId);
        return {
          ok: true,
          probeId: probe.id,
          seq: probe.seq,
          kind: probe.kind,
          conceptIds: probe.conceptIds,
          question: probe.question,
          ...(probe.options === undefined ? {} : { options: probe.options }),
          message: 'The question card is already shown to the learner. Do not repeat it; stop and wait for the learner to answer.',
          next: nextHint(view),
        };
      });
    },
  });

  const tutorJudge = defineTeachingTool({
    name: 'tutor_judge',
    description:
      'Judge a captured learner answer. Write reason and misconception in the language of the learner’s original goal and recent messages. Describe what the answer shows or omits in reason without giving the correct answer. Solid is stored as claimed for self-rate and partial for choice. A misconception verdict requires the learner’s specific mistaken belief.',
    inputSchema: JudgeArgsSchema,
    async execute(input, context) {
      return guard.run('tutor_judge', context.courseId, async () => {
        const link = await requireLink(context.courseId);
        const { misconception } = input;
        if (input.verdict === 'misconception' && !misconception?.trim()) {
          throw new GrindError('validation', 'invalid arguments: misconception: must be a non-empty string when verdict is "misconception"');
        }
        const { probe, storedVerdict, selfRateDowngraded, choiceDowngraded, view } = await deps.store.judgeProbe(link.goalId, {
          probeId: input.probeId,
          verdict: input.verdict,
          reason: normalizeModelText(input.reason),
          ...(input.verdict === 'misconception' && misconception ? { misconception: normalizeModelText(misconception.trim()) } : {}),
        });
        updated(context.courseId);
        const activeConcepts = view.concepts.filter((c) => !c.archived);
        const covered = activeConcepts.filter(isConceptCovered).length;
        return {
          ok: true,
          probeId: probe.id,
          storedVerdict,
          selfRateDowngraded,
          choiceDowngraded,
          updatedConcepts: view.concepts
            .filter((c) => probe.conceptIds.includes(c.id))
            .map((c) => ({
              id: c.id,
              status: c.status,
              probeCount: c.probeCount,
              ...(c.blockedBy !== undefined && c.blockedBy.length > 0 ? { blockedBy: c.blockedBy } : {}),
            })),
          coverage: { covered, total: activeConcepts.length },
          phase: view.phase,
          next: nextHint(view),
        };
      });
    },
  });

  const parseDraft = (view: GoalView, raw: unknown): CreateBlueprintInput => {
    const parsed = BlueprintArgsSchema.safeParse(raw);
    const revisions = parsed.data ?? RevisionFields.safeParse(raw).data;
    const expected = Revision.safeParse(revisions?.expectedRev).data;
    const based = Revision.safeParse(revisions?.basedOnRev).data;
    checkBlueprintRevision(view, expected ?? view.blueprint?.latestRev ?? 0, true);
    if (based !== undefined) checkBlueprintRevision(view, based, true);
    if (!parsed.success) throw new BlueprintValidationError(schemaIssues(parsed.error.issues));
    const { expectedRev, changeNote, modules } = parsed.data;
    return { author: 'tutor', basedOnRev: expectedRev, changeNote, modules };
  };

  const tutorBlueprint = defineTeachingTool({
    name: 'tutor_blueprint',
    description: BLUEPRINT_DESCRIPTION,
    inputSchema: BlueprintArgsSchema,
    async execute(input, context) {
      const link = await requireLink(context.courseId);
      try {
        const saved = await guard.run('tutor_blueprint', context.courseId, () =>
          deps.store.createBlueprint(link.goalId, {
            parse: (view) => parseDraft(view, input),
            shouldFallback: () => guard.getCount(context.courseId, 'tutor_blueprint') + 1 >= 3,
          }),
        );
        updated(context.courseId);
        const { latest, warnings, totalMinutes, versions } = saved.blueprint!;
        const { rev, author, modules } = latest;
        const next =
          author === 'fallback'
            ? `The program saved a skeleton draft (rev ${rev}). Tell the learner in one sentence that this program-generated draft can be edited on the board or replanned by the tutor. Do not call tutor_blueprint again unless the learner makes a new request. Stop and wait.`
            : `Explain the ordering in one or two sentences. ${rev > 1 ? EXPLAIN_PREREQUISITE_CHANGES : ''}Invite the learner to review, edit and confirm on the board, then stop and wait.`;
        return {
          ok: true,
          goalId: saved.goal.id,
          rev,
          author,
          moduleCount: modules.length,
          lessonCount: versions.at(-1)!.lessonCount,
          totalMinutes,
          warnings,
          warningCount: warnings.length,
          moduleStats: blueprintStats(modules),
          next,
        };
      } catch (error) {
        if (error instanceof BlueprintValidationError) {
          throw new GrindError('validation', error.message, { cause: error });
        }
        if (error instanceof GrindError) {
          const view = await deps.store.goalView(link.goalId);
          const hint = error.code === 'revision_conflict' ? ' Check expectedRev and basedOnRev.' : '';
          const next = view ? nextHint(view) : '';
          throw new GrindError(error.code, `${error.message}.${hint}${next ? ` Next: ${next}` : ''}`, { cause: error });
        }
        throw error;
      }
    },
  });

  return { tutorState, tutorIntake, tutorMap, tutorAsk, tutorJudge, tutorBlueprint };
}

export function registerTutorTools(registry: TeachingToolRegistry, deps: TutorToolDeps): () => void {
  const tools = createTutorTools(deps);
  const disposers = [
    registry.register(tools.tutorState),
    registry.register(tools.tutorIntake),
    registry.register(tools.tutorMap),
    registry.register(tools.tutorAsk),
    registry.register(tools.tutorJudge),
    registry.register(tools.tutorBlueprint),
  ];
  return () => {
    for (const dispose of disposers.splice(0)) dispose();
  };
}
