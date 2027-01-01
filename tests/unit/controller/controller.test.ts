import { describe, expect, it, vi } from 'vitest';

import { DefaultGrindController } from '@/app/GrindController';
import { GrindEventBus } from '@/app/GrindEvents';
import { createCourseId } from '@/contracts/ids';
import { createLogger } from '@/contracts/logger';

describe('Controller answer contracts', () => {
  it('accepts full review intake, readonly picks and null, and finishes with the saved revision', async () => {
    const events = new GrindEventBus();
    const revisions: number[] = [];
    events.subscribe('run:finished', event => revisions.push(event.revision));
    const ports = {
      answerIntake: vi.fn(async () => ({ revision: 7 })),
      answerQuiz: vi.fn(async () => ({ revision: 11 })),
      answerRecall: vi.fn(async (cardId: string) => ({ cardId })),
    };
    const controller = new DefaultGrindController({ events, getPorts: () => ports, logger: createLogger(() => undefined, 'test') });
    const id = createCourseId();
    const picks = [0, 2] as const;
    await controller.answerIntake(id, 'basics', ['review', null, null, null, null, null]);
    await controller.answerQuiz(id, 'l1', 1, [0, picks, null]);
    await controller.answerRecall('card1', picks);
    await controller.answerRecall('card2', null);
    expect(revisions).toEqual([7, 11]);
    expect(ports.answerQuiz).toHaveBeenCalledWith(id, 'l1', 1, [0, picks, null], expect.anything());
    expect(ports.answerRecall).toHaveBeenCalledTimes(2);
    await expect(controller.answerIntake(id, 'basics', Array<null>(7).fill(null))).rejects.toMatchObject({ code: 'validation' });
    for (const answers of [[], [[-1]], [[1.2]], Array<null>(13).fill(null)]) {
      await expect(controller.answerQuiz(id, 'l1', 1, answers)).rejects.toMatchObject({ code: 'validation' });
    }
    await expect(controller.answerRecall('card1', [-2])).rejects.toMatchObject({ code: 'validation' });
    controller.dispose();
  });
});
