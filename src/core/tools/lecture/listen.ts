import { z } from 'zod';

import { GrindError } from '../../../contracts/errors';
import type { TeachingTool } from '../../../contracts/tools';
import { nextHint } from '../../model/lecture/guide';
import type { ListenArgs } from '../../model/lecture/listen';
import { heardBack, ListenArgsSchema } from '../../model/lecture/listen';
import { countHeard, openRetell } from '../../model/lecture/retell';
import { tidyListen } from './mend';
import { emitLectureUpdated, type LectureToolsOptions } from './types';

export const LISTEN_TOOL_NAME = 'whiteboard_listen';
const STRICT_TRIES = 2;
const DESCRIPTION = 'The learner has just explained the lesson back in their own words. Mark every line they said, as someone who never learned it would hear it. Follow "When the learner teaches you" in the Whiteboard Lecture Protocol.';

const ListenInputSchema = z.preprocess(tidyListen, ListenArgsSchema) as unknown as z.ZodType<ListenArgs>;

export function createListenTool(options: LectureToolsOptions): TeachingTool<ListenArgs, Record<string, unknown>> {
  const failures = new Map<string, { toldAt: string; tries: number }>();
  return {
    name: LISTEN_TOOL_NAME,
    description: DESCRIPTION,
    inputSchema: ListenInputSchema,
    async execute(input, context) {
      if (options.isTeaching && !options.isTeaching(context)) {
        throw new GrindError('permission_denied', 'this conversation is not in teaching mode; do not call whiteboard_listen here');
      }
      const sessionKey = options.sessionKeyFor?.(context, undefined, 'listen')
        ?? options.classroom.activeLessonKey(context.courseId);
      const view = await options.classroom.service.getView(sessionKey, context.signal);
      const retell = openRetell(view.lecture);
      if (!retell) {
        throw new GrindError('conflict', 'the learner is not explaining anything right now; do not call whiteboard_listen');
      }
      const failed = failures.get(sessionKey);
      const tries = failed?.toldAt === retell.toldAt ? failed.tries : 0;
      try {
        const { back, problems } = heardBack(input, view, retell);
        const facts = countHeard({ ...retell, back });
        for (const line of facts.unreviewed ?? []) {
          if (back.marks.some((mark) => mark.line === line)) {
            problems.push(`line ${line}: part of this line has no mark. Check the whole claim, including the numbers. Omit quote to mark the whole line or mark each part separately.`);
          }
        }
        if (problems.length > 0 && (tries < STRICT_TRIES || back.marks.length === 0)) {
          throw new GrindError(
            'validation',
            `rejected, nothing was shown to the learner. Fix and send all marks again:\n${problems.slice(0, 8).map((problem) => `- ${problem}`).join('\n')}`,
          );
        }
        await options.classroom.service.heed(sessionKey, retell.no, back, context.signal);
        failures.delete(sessionKey);
        emitLectureUpdated(options.events, sessionKey, context.courseId, options.classroom.service.revision(sessionKey));
        return {
          ok: true,
          round: retell.no,
          ...facts,
          next: options.nextHint?.(sessionKey) ?? nextHint(options.classroom.service.requireView(sessionKey)),
        };
      } catch (error) {
        failures.set(sessionKey, { toldAt: retell.toldAt, tries: tries + 1 });
        throw error;
      }
    },
  };
}
