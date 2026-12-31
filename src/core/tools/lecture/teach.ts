import katex from 'katex';
import { z } from 'zod';

import { GrindError } from '../../../contracts/errors';
import type { TeachingTool } from '../../../contracts/tools';
import { discardable } from '../../lecture/service';
import { answerConflicts } from '../../model/lecture/ask';
import type { CheckInput } from '../../model/lecture/check';
import { actionsOf, checkSteps, elementsOf, issueLines, salvage } from '../../model/lecture/check';
import { listeningMs, nextHint } from '../../model/lecture/guide';
import { pending } from '../../model/lecture/pending';
import { labHint, omittedModel } from '../../model/lecture/physics/choose';
import { modelOf } from '../../model/lecture/physics/registry';
import type { TeachArgs } from '../../model/lecture/schema';
import { MAX_STEPS, TeachArgsSchema } from '../../model/lecture/schema';
import { CALM_MS, unseen, unshown } from '../../model/lecture/seen';
import { spokenAdvice } from '../../model/lecture/spoken';
import { cardOf, checkTalk } from '../../model/lecture/talk';
import { pacing, stillTheirs } from '../../model/lecture/turns';
import type { LectureView, Step } from '../../model/lecture/types';
import { wrongWork } from '../../model/lecture/worked';
import { TOOL_DESCRIPTION } from '../../protocols/lecture';
import { tidyTeach } from './mend';
import { mixAsk } from './mix';
import { emitLectureUpdated, type LectureToolsOptions } from './types';

export const TEACH_TOOL_NAME = 'whiteboard_teach';
const STRICT_TRIES = 2;

const TeachInputSchema = z.preprocess(tidyTeach, TeachArgsSchema) as unknown as z.ZodType<TeachArgs>;

export function checkTex(tex: string): string | null {
  try {
    katex.renderToString(tex, { throwOnError: true, strict: 'ignore', trust: false, output: 'mathml' });
    return null;
  } catch (error) {
    return (error instanceof Error ? error.message : String(error)).replace(/^KaTeX parse error:\s*/, '').slice(0, 160);
  }
}

export function missedIn(before: LectureView, replyTo: readonly string[] | undefined, missed: readonly number[], pointCount: number): number[] {
  const written = replyTo ? before.segments.filter((segment) => !segment.dropped && replyTo.includes(segment.id) && typeof segment.reply === 'string') : undefined;
  if (written && written.length > 1) {
    throw new GrindError('validation', 'rejected: attach missed points to one written answer using replyTo');
  }
  return [...new Set(missed.filter((point) => point <= pointCount))];
}

export function createTeachTool(options: LectureToolsOptions): TeachingTool<TeachArgs, Record<string, unknown>> {
  const failures = new Map<string, number>();
  const nagged = new Set<string>();
  return {
    name: TEACH_TOOL_NAME,
    description: TOOL_DESCRIPTION,
    inputSchema: TeachInputSchema,
    async execute(args, context) {
      if (options.isTeaching && !options.isTeaching(context)) {
        throw new GrindError('permission_denied', 'this conversation is not in teaching mode; do not call whiteboard_teach here');
      }
      if (context.signal.aborted) throw new GrindError('cancelled', 'Tool call cancelled');
      const sessionKey = options.sessionKeyFor?.(context, args.lesson, args.kind)
        ?? options.classroom.activeLessonKey(context.courseId, args.lesson);
      const failKey = `${context.courseId}:${sessionKey}`;
      const tries = failures.get(failKey) ?? 0;
      const { classroom } = options;
      const service = classroom.service;
      try {
        let { replyTo } = args;
        if (replyTo !== undefined && args.kind !== 'answer') {
          throw new GrindError('validation', 'rejected: replyTo is only for an answer to a pending request');
        }
        if (args.kind === 'answer' && args.steps.length > MAX_STEPS.answer) {
          throw new GrindError('validation', `rejected: an answer has at most ${MAX_STEPS.answer} steps; you sent ${args.steps.length}`);
        }
        const before = await service.getView(sessionKey, context.signal);
        const unbound = args.kind === 'answer' && replyTo === undefined;
        if (unbound) {
          replyTo = pending(before).ids;
          if (replyTo.length > 1) {
            throw new GrindError('validation', `rejected: specify replyTo with the pending IDs this answer addresses. Pending: ${JSON.stringify(replyTo)}`);
          }
        }
        if (args.kind === 'answer' && !before.lecture.cursor) {
          throw new GrindError('validation', 'rejected: the learner has not started the lesson, so there is nothing to interrupt. Send kind "lesson"; to correct a part you prepared, send the parts again and set "replan": true on the first one.');
        }
        const missing = await options.pictures?.keep(args.steps.flatMap(({ do: action }) => action?.type === 'picture' ? [action.pick] : []));
        const gone = args.replan ? new Set(discardable(before).map(({ id }) => id)) : undefined;
        const standing = gone ? before.segments.filter(({ id }) => !gone.has(id)) : before.segments;
        const onBoard = elementsOf(standing);
        const pageOf = options.pageOf ? await options.pageOf(sessionKey, args.steps, onBoard) : undefined;
        const questionOf = options.questionOf ? await options.questionOf(sessionKey, args.steps, onBoard) : undefined;
        const clipOf = options.clipOf ? await options.clipOf(sessionKey, args.steps, onBoard) : undefined;
        const input: CheckInput = {
          kind: args.kind,
          steps: args.steps,
          onBoard,
          drawn: actionsOf(standing),
          locale: before.lecture.locale,
          checkTex,
          checkPick: (pick: string) => missing ? missing.get(pick) ?? null : 'pictures are not available here; draw instead',
          ...(pageOf ? { pageOf } : {}),
          ...(questionOf ? { questionOf } : {}),
          ...(clipOf ? { clipOf } : {}),
        };
        const issues = checkSteps(input);
        const pedagogy = options.pedagogyChecks !== false;
        const ways = options.ways?.(sessionKey);
        const points = classroom.pointsOf(sessionKey);
        const meta = classroom.metaOf(sessionKey);
        const talk = pedagogy && !nagged.has(failKey)
          ? checkTalk({
              kind: args.kind,
              title: args.title,
              steps: args.steps,
              wonder: args.wonder,
              last: args.last,
              card: args.card,
              notes: args.notes,
              covers: args.covers,
              ...(ways?.way !== undefined ? { way: ways.way } : {}),
              ...(ways?.learn !== undefined ? { learn: ways.learn } : {}),
              ...(points ? { points } : {}),
              topic: before.lecture.topic,
              zh: before.lecture.locale === 'zh',
              before: standing,
            })
          : [];
        const opening = args.kind === 'lesson' && !standing.some((part) => part.kind === 'lesson' && !part.dropped);
        const lab = pedagogy && tries === 0
          ? omittedModel(args.title, args.steps, opening ? before.lecture.topic : '', [before.lecture.topic, ...(options.subject?.(sessionKey) ?? [])])
          : undefined;
        const bare = lab ? labHint(lab) : pedagogy && tries === 0 ? unseen({ kind: args.kind, steps: args.steps, last: args.last, onBoard }) : undefined;
        const calm = args.kind === 'lesson' && listeningMs(before) >= CALM_MS;
        const missingAtEnd = (steps: readonly Step[]): string => {
          if (args.kind !== 'lesson' || !args.last) return '';
          const parts = [...standing.filter((part) => !part.dropped), { ...args, steps: [...steps] }];
          const owes = unshown(args.card ?? cardOf(standing), parts, (name) => modelOf(name) !== undefined);
          return owes.length ? 'your card says the learner has to see this to get it: ' + owes.map((item) => JSON.stringify(item.what) + ' (' + item.with + ')').join(', ') : '';
        };
        const owes = missingAtEnd(args.steps);
        if (owes && calm && !nagged.has(failKey)) {
          talk.push({ step: 0, message: `${owes}. Show each missing observation at the line that explains it, or in one more part before the last one. Keep the same example and conditions. If the lesson turned out not to need it, send the same part again unchanged` });
        }
        if (bare && calm && !nagged.has(failKey)) {
          talk.push({ step: 0, message: `${bare}. If every line is clear without that, send the same part again unchanged` });
        }
        if (talk.length > 0) nagged.add(failKey);
        let steps: Step[] = args.steps;
        let dropped: number[] = [];
        let lost: number[] = [];
        if (issues.length + talk.length > 0) {
          const isLab = ({ step }: { step: number }): boolean => {
            const action = args.steps[step - 1]?.do;
            return action?.type === 'physics' || action?.type === 'tune';
          };
          const labOnly = issues.length > 0 && issues.every(isLab);
          if (tries < (labOnly ? 1 : STRICT_TRIES)) {
            const how = issues.some(isLab)
              ? " Keep the learner's numbers and units. If these conditions do not fit this model, use ordinary board actions for this part, without the experiment or its tune steps."
              : '';
            throw new GrindError('validation', `rejected, nothing was shown to the learner. Fix and send the whole part again:${how}\n${issueLines([...issues, ...talk].sort((a, b) => a.step - b.step))}`);
          }
          ({ steps, dropped, lost } = salvage(input));
        }
        if (options.named) steps = await options.named(sessionKey, steps);
        const facts = wrongWork(steps, args.notes);
        if (facts.length) {
          throw new GrindError('validation', 'rejected, nothing was shown to the learner. Fix these calculations before sending again:\n' + issueLines(facts));
        }
        const conflicts = answerConflicts(steps);
        if (conflicts.length) {
          throw new GrindError('validation', 'rejected, nothing was shown to the learner. ' + conflicts.join('\n'));
        }
        const crossed = new Set(steps.flatMap(({ do: action }) => action?.type === 'cross' ? [action.target] : []));
        const correction = args.correction === true || (crossed.size > 0 && standing.some((part) =>
          !part.dropped && (part.kind === 'lesson' || part.correction) &&
          part.steps.some(({ do: action }) => action && 'id' in action && crossed.has(action.id))));
        const latest = service.requireView(sessionKey);
        if (unbound && JSON.stringify(replyTo) !== JSON.stringify(pending(latest).ids)) {
          throw new GrindError('conflict', 'rejected: pending requests changed while preparing this answer. Nothing was shown. Check the current board and specify replyTo for the request you are answering.');
        }
        const pointCount = points?.length ?? 0;
        const missed = args.missed?.length && pointCount > 0 ? missedIn(before, replyTo, args.missed, pointCount) : args.missed;
        const planned = options.planned?.(sessionKey) ?? (meta?.minutes !== undefined && meta.goal !== undefined ? { minutes: meta.minutes, goal: meta.goal } : undefined);
        const { segment, view, discarded } = await service.addSegment(sessionKey, {
          forLecture: before.lecture.createdAt,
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
        }, context.signal);
        emitLectureUpdated(options.events, sessionKey, context.courseId, service.revision(sessionKey));
        failures.delete(failKey);
        nagged.delete(failKey);
        const advice = !calm ? [bare, steps === args.steps ? owes : missingAtEnd(steps)].filter(Boolean).join('. ') : '';
        const voice = spokenAdvice(steps);
        const turn = args.kind === 'lesson' && !args.last ? stillTheirs(args.card ?? cardOf(before.segments), before.segments, steps) : undefined;
        const pace = args.kind === 'lesson' && !args.last ? pacing(planned, before.segments, steps) : undefined;
        return {
          ok: true,
          part: segment.id,
          kind: segment.kind,
          title: segment.title,
          steps: steps.length,
          ...(segment.correction ? { correction: true } : {}),
          ...(dropped.length ? { droppedActions: dropped, note: 'These steps had drawings that could not be shown. Lines that pointed at them were replaced by a short notice, and the learner has a button to ask for the picture again. When they ask, draw it in a simpler way, with a new id.' } : {}),
          ...(discarded.length ? { discarded } : {}),
          ...(advice ? { look: `This part was accepted, but ${advice}.${args.last ? ' Keep the lesson as sent. If asked, use the original example and conditions.' : ' Do that in the next part.'}` } : {}),
          ...(voice ? { voice } : {}),
          ...(turn ? { turn } : {}),
          ...(pace ? { pace } : {}),
          next: options.nextHint?.(sessionKey) ?? nextHint(view),
        };
      } catch (error) {
        failures.set(failKey, tries + 1);
        throw error;
      }
    },
  };
}
