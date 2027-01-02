import { describe, expect, it } from 'vitest';

import { advanceFollowup } from '@/core/lecture/followup';
import { PlanArgsSchema,unpaddedPlan } from '@/core/model/course/schema';
import { salvageFixes } from '@/core/model/lecture/ask';
import { instantAnswer } from '@/core/model/lecture/instant';
import { checkLiveGuess } from '@/core/model/lecture/live';
import type { AskAction, Segment } from '@/core/model/lecture/types';

const ask: AskAction = {
  type: 'ask',
  question: 'Which direction?',
  options: ['left', 'right', 'up'],
  answer: 'right',
  replies: ['Not this one.', 'Right. The arrow points right.', 'Not this one.', 'The answer is right.'],
  fixes: [{
    for: 'left',
    say: 'Not this one. Left reverses the direction.',
    follow: {
      question: 'Which way does a positive x-axis point?',
      options: ['right', 'left'],
      answer: 'right',
      replies: ['Right. Positive x points right.', 'Not this one. Positive x points right.', 'The answer is right.'],
    },
  }, {
    for: 'left',
    say: 'duplicate should be ignored',
    follow: {
      question: 'duplicate', options: ['right', 'left'], answer: 'right',
      replies: ['Right.', 'Not this one.', 'The answer is right.'],
    },
  }],
};

const segment = (reply: string): Segment => ({
  v: 1, id: 's1', sessionId: 's', seq: 1, kind: 'lesson', title: 'Direction', steps: [{ say: 'Choose.', do: ask }], reply, createdAt: '2027-01-02T00:00:00.000Z',
});

describe('targeted follow-up model behavior', () => {
  it('salvages one branch per wrong option and uses it for instant feedback', () => {
    const fixes = salvageFixes(ask, ask.fixes);
    expect(fixes).toHaveLength(1);
    const reply = instantAnswer(segment('left'), 'left', 2, 'en');
    expect(reply?.steps[0]?.say).toContain('Left reverses the direction');
  });

  it('persists open, answer and idempotent retry state', () => {
    const opened = advanceFollowup(segment('left'), { act: 'open' }, '2027-01-02T00:01:00.000Z');
    expect(opened.ok && opened.changed).toBe(true);
    const answered = advanceFollowup({ ...segment('left'), followup: opened.ok ? opened.followup : undefined }, { act: 'answer', reply: 'right' }, '2027-01-02T00:02:00.000Z');
    expect(answered.ok && answered.followup?.reply).toBe('right');
    const retry = advanceFollowup({ ...segment('left'), followup: answered.ok ? answered.followup : undefined }, { act: 'answer', reply: 'right' }, '2027-01-02T00:03:00.000Z');
    expect(retry.ok && retry.changed).toBe(false);
  });

  it('checks removed bulb IDs instead of the count of removed bulbs', () => {
    const base = { type: 'circuit', id: 'c', wiring: [], volts: 5, ohms: [10, 20] };
    expect(checkLiveGuess({ ...base, out: [2] } as never)).toBeNull();
    expect(checkLiveGuess({ ...base, out: [1, 2] } as never)).toContain('every bulb');
  });

  it('treats empty optional plan placeholders as omitted', () => {
    const raw = { note: 'route', lessons: [{ kind: 'lesson', title: 'One', en: '', ask: '', goal: 'Goal', points: ['Point'], minutes: 10, day: 1, unit: '', depth: '', blocks: [] }], after: '', instead_of: [] };
    const normalized = unpaddedPlan(raw) as Record<string, unknown>;
    expect((normalized.lessons as Record<string, unknown>[])[0]).not.toHaveProperty('unit');
    expect(PlanArgsSchema.safeParse(raw).success).toBe(true);
  });
});
