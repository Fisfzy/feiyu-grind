import katex from 'katex';

import { GrindError } from '../../../contracts/errors';
import type { TeachingTool } from '../../../contracts/tools';
import { resolveEdits } from '../../lecture/board-references';
import { liveFacts } from '../../lecture/live-board';
import { drawingNudge } from '../../lecture/nudge';
import { openingAnswer } from '../../lecture/opening';
import { LocalDrafts } from '../../lecture/rejected';
import { type Cues, takeCues } from '../../lecture/semantic-position';
import { discardable, visibleElements } from '../../lecture/standing';
import { type TeachInput, TeachInputSchema } from '../../lecture/teach-form';
import { unpackDraft } from '../../lecture/unpack';
import { answerConflicts, salvageFixes } from '../../model/lecture/ask';
import { broughtAlong } from '../../model/lecture/bring';
import type { CheckInput } from '../../model/lecture/check';
import { actionsOf, checkSteps, elementsOf, issueLines, salvage } from '../../model/lecture/check';
import { codeLine } from '../../model/lecture/code-line';
import { unechoed } from '../../model/lecture/echo';
import { listeningMs, nextHint, playedParts, progressOf } from '../../model/lecture/guide';
import { handFrame, handFrameIssue } from '../../model/lecture/hand-frame';
import { handsOf, pending } from '../../model/lecture/pending';
import { modelOf } from '../../model/lecture/physics/registry';
import type { TeachArgs } from '../../model/lecture/schema';
import { MAX_STEPS, TeachArgsSchema } from '../../model/lecture/schema';
import { CALM_MS, unshown } from '../../model/lecture/seen';
import { spokenAdvice } from '../../model/lecture/spoken';
import { cardOf, checkTalk } from '../../model/lecture/talk';
import { pacing, stillTheirs } from '../../model/lecture/turns';
import type { LectureView, Step } from '../../model/lecture/types';
import { soundFix, wrongWork } from '../../model/lecture/worked';
import { TOOL_DESCRIPTION } from '../../protocols/lecture';
import { measurements } from '../../protocols/physics';
import { tidyTeach } from './mend';
import { mixAsk } from './mix';
import { hasLooked } from './pictures';
import { emitLectureUpdated, type LectureToolsOptions } from './types';

export const TEACH_TOOL_NAME = 'whiteboard_teach';
const STRICT_TRIES = 2;

export function checkTex(tex: string): string | null {
  if (codeLine(tex) !== undefined) return null;
  try {
    katex.renderToString(tex, { throwOnError: true, strict: 'ignore', trust: false, output: 'mathml' });
    return null;
  } catch (error) {
    return (error instanceof Error ? error.message : String(error)).replace(/^KaTeX parse error:\s*/, '').slice(0, 160);
  }
}

/** A closing pointer adds no new object or interaction. Preserve its own
 * spoken step instead of discarding the explanation or joining two long lines.
 * The ordinary mark/target checks still run before anything reaches the board. */
function closingPointer(args: TeachArgs) {
  const last = args.steps.at(-1)?.do;
  if (args.steps.length !== MAX_STEPS.answer + 1 || last?.type !== 'mark') return false;
  return args.steps
    .slice(0, -1)
    .some((step) => step.do?.type === 'write' && step.do.id === last.target && step.do.text.includes(last.snippet));
}

/** 备课卡、现成的问题和课后笔记写歪了，头两次让导师改；再不行就不要它们，课照讲。 */
const ASIDE: ReadonlySet<unknown> = new Set(['card', 'wonder', 'notes']);
function readArgs(raw: unknown, tries: number, damaged: Set<number>, cues: Cues): TeachArgs {
  const args = takeCues(unpackDraft(tidyTeach(raw)), cues);
  let parsed = TeachArgsSchema.safeParse(args);
  // 改了两次图还是写不对，就只拿掉这张图，话照讲，学习者能点一下请导师重画。
  if (tries >= STRICT_TRIES && !parsed.success && args && typeof args === 'object' && 'steps' in args && Array.isArray(args.steps)) {
    const rawSteps: unknown[] = args.steps;
    for (const {
      path: [root, index, key],
    } of parsed.error.issues) {
      if (root !== 'steps' || typeof index !== 'number' || key !== 'do') continue;
      const step = rawSteps[index];
      if (!step || typeof step !== 'object' || !('do' in step)) continue;
      const a = step.do;
      if (
        a &&
        typeof a === 'object' &&
        'type' in a &&
        typeof a.type === 'string' &&
        /^(chalk|revise|physics|tune|ray|circuit|schematic|scene|molecule|plane|bars|timeline|diagram|plot|show)$/.test(a.type)
      ) {
        damaged.add(index);
        cues.delete(index);
      }
    }
    if (damaged.size) {
      args.steps = rawSteps.map((s, i) => (damaged.has(i) && s && typeof s === 'object' ? { ...s, do: undefined } : s));
      parsed = TeachArgsSchema.safeParse(args);
    }
  }
  if (tries >= STRICT_TRIES && !parsed.success && parsed.error.issues.every(({ path }) => ASIDE.has(path[0]))) {
    const spoilt = new Set(parsed.error.issues.map(({ path }) => path[0]));
    parsed = TeachArgsSchema.safeParse(Object.fromEntries(Object.entries(args as object).filter(([key]) => !spoilt.has(key))));
  }
  if (parsed.success) {
    // Follow-up branches are optional. Salvage each branch independently so one malformed branch
    // never rejects the main lesson part, and verify its calculations with the normal work checker.
    const steps = parsed.data.steps.map((step) => {
      const action = step.do;
      if (action?.type !== 'ask' || action.fixes === undefined) return step;
      const fixes = salvageFixes(action, action.fixes, soundFix);
      const { fixes: _raw, ...ask } = action;
      void _raw;
      return { ...step, do: { ...ask, ...(fixes ? { fixes } : {}) } };
    });
    return steps === parsed.data.steps ? parsed.data : { ...parsed.data, steps };
  }
  const problems = parsed.error.issues.slice(0, 8).map((issue) => {
    const [root, index, ...rest] = issue.path;
    const where =
      root === 'steps' && typeof index === 'number'
        ? `step ${index + 1}${rest.length ? ` ${rest.join('.')}` : ''}`
        : issue.path.join('.') || 'arguments';
    return `- ${where}: ${issue.message}`;
  });
  throw new GrindError(
    'validation',
    `rejected, nothing was shown to the learner. Fix and send the whole part again:\n${problems.join('\n')}`,
  );
}

export function missedIn(
  before: LectureView,
  replyTo: readonly string[] | undefined,
  missed: readonly number[],
  pointCount: number,
): number[] {
  const written = replyTo
    ? before.segments.filter((segment) => !segment.dropped && replyTo.includes(segment.id) && typeof segment.reply === 'string')
    : undefined;
  if (written && written.length > 1) {
    throw new GrindError('validation', 'rejected: attach missed points to one written answer using replyTo');
  }
  return [...new Set(missed.filter((point) => point <= pointCount))];
}

export function createTeachTool(options: LectureToolsOptions): TeachingTool<TeachInput, Record<string, unknown>> {
  const drafts = new LocalDrafts();
  const failures = new Map<string, number>();
  const nagged = new Set<string>();
  const nudge = drawingNudge();
  return {
    name: TEACH_TOOL_NAME,
    description: TOOL_DESCRIPTION,
    inputSchema: TeachInputSchema,
    async execute(sent, context) {
      if (options.isTeaching && !options.isTeaching(context)) {
        throw new GrindError('permission_denied', 'this conversation is not in teaching mode; do not call whiteboard_teach here');
      }
      if (context.signal.aborted) throw new GrindError('cancelled', 'Tool call cancelled');
      const { classroom } = options;
      const service = classroom.service;
      const boardOf = (lesson: string | undefined, kind: 'answer' | 'lesson') =>
        options.sessionKeyFor?.(context, lesson, kind) ?? classroom.activeLessonKey(context.courseId, lesson);
      const current = (packet: Record<string, unknown>) =>
        service.requireView(
          boardOf(typeof packet.lesson === 'string' ? packet.lesson : undefined, packet.kind === 'answer' ? 'answer' : 'lesson'),
        );
      const tutor = JSON.stringify([context.courseId, context.runId]);
      const draft = drafts.read(tutor, sent, current);
      const edited = draft.edits > 0;
      const packet = draft.args as TeachInput;
      const sessionKey = boardOf(packet.lesson, packet.kind);
      const failKey = `${context.courseId}:${sessionKey}`;
      const tries = edited ? 0 : (failures.get(failKey) ?? 0);
      try {
        const damaged = new Set<number>();
        const cues: Cues = new Map();
        const args = readArgs(packet, tries, damaged, cues);
        let { replyTo } = args;
        if (replyTo !== undefined && args.kind !== 'answer') {
          throw new GrindError('validation', 'rejected: replyTo is only for an answer to a pending request');
        }
        if (args.kind === 'answer' && args.steps.length > MAX_STEPS.answer && !closingPointer(args)) {
          throw new GrindError(
            'validation',
            `rejected: an answer has at most ${MAX_STEPS.answer} steps; you sent ${args.steps.length}`,
          );
        }
        const before = await service.getView(sessionKey, context.signal);
        const direct = sessionKey === context.courseId && openingAnswer(before, args);
        if (direct) args.kind = 'lesson';
        const unbound = args.kind === 'answer' && replyTo === undefined;
        if (unbound) {
          replyTo = pending(before).ids;
          if (replyTo.length > 1) {
            throw new GrindError(
              'validation',
              `rejected: specify replyTo with the pending IDs this answer addresses. Pending: ${JSON.stringify(replyTo)}`,
            );
          }
        }
        if (args.kind === 'answer' && !before.lecture.cursor) {
          throw new GrindError(
            'validation',
            'rejected: the learner has not started the lesson, so there is nothing to interrupt. If they asked for an explanation in chat, reply there and call no tool. Otherwise send kind "lesson"; to correct a part you prepared, send the parts again and set "replan": true on the first one.',
          );
        }
        const issue = handFrameIssue(before, replyTo);
        if (issue) throw new GrindError('conflict', issue);
        const missing = await options.pictures?.keep(
          args.steps.flatMap(({ do: action }) => (action?.type === 'picture' ? [action.pick] : [])),
          context.signal,
        );
        const gone = args.replan ? new Set(discardable(before).map(({ id }) => id)) : undefined;
        const standing = gone ? before.segments.filter(({ id }) => !gone.has(id)) : before.segments;
        const answering = args.kind === 'answer';
        const frame = answering ? handFrame(before, replyTo) : before;
        const prior = answering ? playedParts(frame, progressOf(frame).current) : standing;
        const reserved = new Set(elementsOf(standing).keys());
        const onBoard = answering ? visibleElements(prior) : elementsOf(standing);
        const resolved = resolveEdits(args.steps, onBoard, reserved, cues);
        const edit = answering ? handsOf(frame.lecture).find((hand) => replyTo?.includes(hand.id) && hand.edit)?.edit : undefined;
        const [lead, ...others] = resolved.steps;
        const shown =
          edit && lead && !lead.beside && !(lead.do?.type === 'revise' && lead.do.target === edit.target)
            ? [{ ...lead, beside: edit }, ...others]
            : resolved.steps;
        const pageOf = options.pageOf ? await options.pageOf(sessionKey, args.steps, onBoard) : undefined;
        const questionOf = options.questionOf ? await options.questionOf(sessionKey, args.steps, onBoard) : undefined;
        const clipOf = options.clipOf ? await options.clipOf(sessionKey, args.steps, onBoard) : undefined;
        const input: CheckInput = {
          kind: args.kind,
          steps: shown,
          onBoard,
          reserved,
          drawn: actionsOf(prior),
          seenPick: (pick) => hasLooked(options.pictures, context, pick),
          locale: before.lecture.locale,
          checkTex,
          checkPick: (pick: string) => (missing ? (missing.get(pick) ?? null) : 'pictures are not available here; draw instead'),
          ...(pageOf ? { pageOf } : {}),
          ...(questionOf ? { questionOf } : {}),
          ...(clipOf ? { clipOf } : {}),
        };
        const issues = checkSteps(input);
        const pedagogy = options.pedagogyChecks !== false;
        const ways = options.ways?.(sessionKey);
        const points = classroom.pointsOf(sessionKey);
        const meta = classroom.metaOf(sessionKey);
        const subject = options.subject?.(sessionKey) ?? [];
        const talk =
          pedagogy && (edited || !nagged.has(failKey))
            ? checkTalk({
                kind: args.kind,
                title: args.title,
                steps: shown,
                deferCard: direct,
                wonder: args.wonder,
                last: args.last,
                card: args.card,
                notes: args.notes,
                covers: args.covers,
                ...(ways?.way !== undefined ? { way: ways.way } : {}),
                ...(ways?.learn !== undefined ? { learn: ways.learn } : {}),
                ...(points ? { points } : {}),
                topic: before.lecture.topic,
                asked: subject[0],
                zh: before.lecture.locale === 'zh',
                before: standing,
              })
            : [];
        const opening = args.kind === 'lesson' && !standing.some((part) => part.kind === 'lesson' && !part.dropped);
        const { bare, undrawn } = pedagogy && tries < STRICT_TRIES && !nagged.has(failKey)
          ? nudge(
              `${sessionKey} ${before.lecture.createdAt}`,
              { kind: args.kind, title: args.title, steps: shown, last: args.last, onBoard },
              opening ? before.lecture.topic : '',
              [before.lecture.topic, ...subject],
            )
          : {};
        const calm = args.kind === 'lesson' && listeningMs(before) >= CALM_MS;
        const missingAtEnd = (steps: readonly Step[]): string => {
          if (args.kind !== 'lesson' || !args.last) return '';
          const parts = [...standing.filter((part) => !part.dropped), { ...args, steps: [...steps] }];
          const owes = unshown(args.card ?? cardOf(standing), parts, (name) => modelOf(name) !== undefined);
          return owes.length
            ? 'your card says the learner has to see this to get it: ' +
                owes.map((item) => JSON.stringify(item.what) + ' (' + item.with + ')').join(', ')
            : '';
        };
        const owes = missingAtEnd(shown);
        if (undrawn && !nagged.has(failKey)) {
          talk.push({ step: 0, message: `${undrawn}. If every line is clear without that, send the same part again unchanged` });
        }
        if (owes && calm && !nagged.has(failKey)) {
          talk.push({
            step: 0,
            message: `${owes}. Show each missing observation at the line that explains it, or in one more part before the last one. Keep the same example and conditions. If the lesson turned out not to need it, send the same part again unchanged`,
          });
        }
        if (bare && bare !== undrawn && calm && !nagged.has(failKey)) {
          talk.push({ step: 0, message: `${bare}. If every line is clear without that, send the same part again unchanged` });
        }
        if (talk.length > 0) nagged.add(failKey);
        let steps: Step[] = shown;
        let dropped: number[] = [];
        let lost: number[] = [];
        if (issues.length + talk.length > 0) {
          const isLab = ({ step }: { step: number }): boolean => {
            const action = shown[step - 1]?.do;
            return action?.type === 'physics' || action?.type === 'tune';
          };
          const labOnly = issues.length > 0 && issues.every(isLab);
          if (tries < (labOnly ? 1 : STRICT_TRIES)) {
            const how = issues.some(isLab)
              ? " Keep the learner's numbers and units. If these conditions do not fit this model, use ordinary board actions for this part, without the experiment or its tune steps."
              : '';
            throw new GrindError(
              'validation',
              `rejected, nothing was shown to the learner. Fix and send the whole part again:${how}\n${issueLines([...issues, ...talk].sort((a, b) => a.step - b.step))}`,
            );
          }
          ({ steps, dropped, lost } = salvage(input));
        }
        const redraw = [...damaged].flatMap((from) => {
          const line = shown[from]?.say ?? '';
          const index = steps === shown ? from : steps.findIndex(({ say }) => say === line);
          if (index < 0) return [];
          if (!lost.includes(index)) lost.push(index);
          if (!dropped.includes(from + 1)) dropped.push(from + 1);
          return [{ index, line }];
        });
        const complete = steps === shown;
        steps = unechoed(args.kind === 'lesson' ? broughtAlong(steps, standing, onBoard) : steps);
        if (options.named) steps = await options.named(sessionKey, steps);
        const facts = wrongWork(steps, args.notes);
        if (facts.length) {
          throw new GrindError(
            'validation',
            'rejected, nothing was shown to the learner. Fix these calculations before sending again:\n' + issueLines(facts),
          );
        }
        const conflicts = answerConflicts(steps);
        if (conflicts.length) {
          throw new GrindError('validation', 'rejected, nothing was shown to the learner. ' + conflicts.join('\n'));
        }
        const crossed = new Set(steps.flatMap(({ do: action }) => (action?.type === 'cross' ? [action.target] : [])));
        const correction =
          args.correction === true ||
          (crossed.size > 0 &&
            standing.some(
              (part) =>
                !part.dropped &&
                (part.kind === 'lesson' || part.correction) &&
                actionsOf([part]).some((action) => 'id' in action && crossed.has(action.id)),
            ));
        const latest = service.requireView(sessionKey);
        if (unbound && JSON.stringify(replyTo) !== JSON.stringify(pending(latest).ids)) {
          throw new GrindError(
            'conflict',
            'rejected: pending requests changed while preparing this answer. Nothing was shown. Check the current board and specify replyTo for the request you are answering.',
          );
        }
        const pointCount = points?.length ?? 0;
        const missed = args.missed?.length && pointCount > 0 ? missedIn(before, replyTo, args.missed, pointCount) : args.missed;
        const planned =
          options.planned?.(sessionKey) ??
          (meta?.minutes !== undefined && meta.goal !== undefined ? { minutes: meta.minutes, goal: meta.goal } : undefined);
        const { segment, view, discarded } = await service.addSegment(
          sessionKey,
          {
            forLecture: before.lecture.createdAt,
            emptyOnly: direct,
            redraw,
            correction,
            ...(replyTo !== undefined ? { replyTo } : {}),
            ...(args.more !== undefined ? { more: args.more } : {}),
            kind: args.kind,
            title: args.title,
            steps: mixAsk(steps, options.random),
            lost,
            covers: args.covers,
            missed,
            wonder: args.wonder,
            card: args.card,
            sheet: args.notes,
            last: args.last === true,
            replan: gone,
          },
          context.signal,
        );
        emitLectureUpdated(options.events, sessionKey, context.courseId, service.revision(sessionKey));
        failures.delete(failKey);
        nagged.delete(failKey);
        drafts.clear(tutor);
        const readings = measurements(segment.steps, onBoard);
        const drawings = liveFacts(segment.steps, onBoard);
        const advice = !calm ? [bare, complete ? owes : missingAtEnd(steps)].filter(Boolean).join('. ') : '';
        const voice = spokenAdvice(steps);
        const turn =
          args.kind === 'lesson' && !args.last ? stillTheirs(args.card ?? cardOf(before.segments), before.segments, steps) : undefined;
        const pace = args.kind === 'lesson' && !args.last ? pacing(planned, before.segments, steps) : undefined;
        return {
          ok: true,
          part: segment.id,
          kind: segment.kind,
          title: segment.title,
          steps: steps.length,
          ...(resolved.details.length && complete ? { references: resolved.details } : {}),
          ...(edited ? { repaired: 'Applied the changed steps to the same draft. Rechecked the entire part.' } : {}),
          ...(direct
            ? {
                opening:
                  'Saved the opening question as a lesson. Keep its drawing and ids. Include your card in the next lesson part if missing.',
              }
            : {}),
          ...(readings.length ? { readings } : {}),
          ...(drawings.length ? { drawings } : {}),
          ...(args.last && args.kind === 'answer' && !progressOf(view).complete
            ? {
                notEnded:
                  '"last" and "notes" were left out because this answer does not end the lesson. Send them with the lesson part that does.',
              }
            : {}),
          ...(segment.correction ? { correction: true } : {}),
          ...(dropped.length
            ? {
                droppedActions: dropped,
                note: 'These steps had drawings that could not be shown. Lines that pointed at them were replaced by a short notice, and the learner has a button to ask for the picture again. When they ask, draw it in a simpler way, with a new id.',
              }
            : {}),
          ...(discarded.length ? { discarded } : {}),
          ...(advice
            ? {
                look: `This part was accepted, but ${advice}.${args.last ? ' Keep the lesson as sent. If asked, use the original example and conditions.' : ' Do that in the next part.'}`,
              }
            : {}),
          ...(voice ? { voice } : {}),
          ...(turn ? { turn } : {}),
          ...(pace ? { pace } : {}),
          next: options.nextHint?.(sessionKey) ?? nextHint(view),
        };
      } catch (error) {
        failures.set(failKey, tries + 1);
        throw drafts.remember(tutor, packet, current, error, draft.edits);
      }
    },
  };
}
