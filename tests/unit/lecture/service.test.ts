import { describe, expect, it } from 'vitest';

import { LectureClassroom } from '@/core/lecture/classroom';
import { InMemoryLecturePersistence } from '@/core/lecture/persistence';
import { discardable, LectureService } from '@/core/lecture/service';
import { progressOf, stepAt } from '@/core/model/lecture/guide';
import type { Step } from '@/core/model/lecture/types';

const lessonSteps = (n = 3): Step[] => Array.from({ length: n }, (_, i) => ({ say: `第 ${i + 1} 句。`, do: { type: 'write', id: `note${i}`, text: `内容 **${i + 1}**` } }));

function partInput(seqTitle: string, steps = lessonSteps(), last = false) {
  return { kind: 'lesson' as const, title: seqTitle, steps, last };
}

describe('LectureService', () => {
  it('keeps an unfinished final step through rewind, replanning and a persisted resume', async () => {
    const store = new InMemoryLecturePersistence();
    const service = new LectureService(store);
    const key = 'resume';
    await service.start({ sessionId: key, topic: '课', locale: 'zh' });
    await service.addSegment(key, partInput('第一段', [{ say: '开始。' }]));
    await service.addSegment(key, partInput('最后一段', lessonSteps(2), true));
    const playing = { segmentId: 's2', step: 1, playing: true };
    const partial = await service.setCursor(key, playing);
    expect(partial.lecture.finishedAt).toBeUndefined();
    expect(partial.lecture.heardTo).toBe(1);
    expect(stepAt(partial, 's2:1/said')).toEqual({ say: '第 2 句。' });
    const back = await service.setCursor(key, { segmentId: 's1', step: 0 });
    expect(back.lecture.furthest).toEqual(playing);
    expect(discardable(back)).toEqual([]);

    const reopened = new LectureService(store);
    const resumed = await reopened.resume(key);
    expect(resumed.lecture.cursor).toEqual(playing);
    expect(resumed.lecture.furthest).toBeUndefined();
    expect(resumed.lecture.finishedAt).toBeUndefined();
    const complete = await reopened.setCursor(key, { segmentId: 's2', step: 1 });
    expect(complete.lecture.heardTo).toBe(2);
    expect(complete.lecture.finishedAt).toBeDefined();
  });

  it.each([
    { more: false, later: false, closes: true },
    { more: true, later: false, closes: false },
    { more: false, later: true, closes: false },
  ])('persists a closing answer on the question only when final (more=$more, later=$later)', async ({ more, later, closes }) => {
    const persistence = new InMemoryLecturePersistence();
    const service = new LectureService(persistence);
    const key = 'course--l1';
    await service.start({ sessionId: key, topic: '力', locale: 'zh' });
    await service.addSegment(key, partInput('问', [{ say: '你来说', do: { type: 'ask', question: '为什么？' } }]));
    if (later) await service.addSegment(key, partInput('下一段'));
    await service.setCursor(key, { segmentId: 's1', step: 0 });
    await service.setReply(key, 's1', '因为匀速');
    const sheet = { words: [{ word: '合力', def: '力的向量和' }], learned: ['合力为零'] };
    await service.addSegment(key, {
      kind: 'answer', title: '回答', steps: [{ say: '是的。' }], last: true, more, sheet, missed: [1],
    });
    const view = await new LectureService(persistence).getView(key);
    expect(progressOf(view).complete).toBe(closes);
    expect(Boolean(view.lecture.finishedAt)).toBe(closes);
    expect(view.segments.filter((s) => s.last).map((s) => s.id)).toEqual(closes ? ['s1'] : []);
    expect(view.segments[0]?.sheet).toEqual(closes ? sheet : undefined);
    expect(view.segments[0]?.missed).toEqual([1]);
    expect(view.segments.at(-1)?.sheet).toBeUndefined();
  });

  it('starts, persists and reloads a lecture with validation and conflict protection', async () => {
    const persistence = new InMemoryLecturePersistence();
    const service = new LectureService(persistence);
    await expect(service.getView('missing')).rejects.toMatchObject({ code: 'not_found' });
    const view = await service.start({ sessionId: 'course-1--l1', topic: '导数', locale: 'zh' });
    expect(view.lecture.topic).toBe('导数');
    await expect(service.start({ sessionId: 'course-1--l1', topic: '导数', locale: 'zh' })).rejects.toMatchObject({ code: 'conflict' });

    const fresh = new LectureService(persistence);
    const loaded = await fresh.getView('course-1--l1');
    expect(loaded.lecture.sessionId).toBe('course-1--l1');
    expect(fresh.revision('course-1--l1')).toBe(1);

    const seeded = await fresh.addSegment('course-1--l1', partInput('第一部分'));
    expect(seeded.segment.id).toBe('s1');
    expect(seeded.segment.seq).toBe(1);
    expect(fresh.revision('course-1--l1')).toBeGreaterThan(1);
    const external = new LectureService(persistence);
    await external.load('course-1--l1');
    expect(external.requireView('course-1--l1').segments).toHaveLength(1);
  });

  it('handles raised hands queue, replyTo resolution and instant option replies', async () => {
    const persistence = new InMemoryLecturePersistence();
    const service = new LectureService(persistence);
    await service.start({ sessionId: 's1', topic: '曲线', locale: 'zh' });
    await service.addSegment('s1', partInput('引入', [{ say: '选一下', do: { type: 'ask', question: '2+2=?', options: ['4', '5'], answer: '4', replies: ['对，2+2=4。', '不对，2+2=4。', '答案是4。'] } }]));
    await service.setCursor('s1', { segmentId: 's1', step: 0 }, 1.25);
    expect(service.requireView('s1').lecture.rate).toBe(1.25);
    await service.addSegment('s1', partInput('第二题', [{ say: '再选一下', do: { type: 'ask', question: '3+2=?', options: ['5', '6'], answer: '5', replies: ['对，3+2=5。', '不对，3+2=5。', '答案是5。'] } }]));
    expect(service.requireView('s1').segments.map((seg) => seg.id)).toEqual(['s1', 's2']);

    await service.setAsked('s1', { at: 's1:0', spots: ['u0-1'], words: '2+2' }, '为什么不是5？');
    await service.setAsked('s1', undefined, '第二个问题');
    expect(service.requireView('s1').lecture.hands?.map((hand) => hand.id)).toEqual(['q1', 'q2']);
    expect(service.requireView('s1').lecture.raised).toBe(true);

    const firstAnswer = await service.addSegment('s1', {
      kind: 'answer', title: '回答第一个', steps: [{ say: '因为等于四。' }], last: false, replyTo: ['q1'],
    });
    expect(firstAnswer.segment.replyTo).toEqual(['q1']);
    expect(firstAnswer.segment.circled?.words).toBe('2+2');
    expect(service.requireView('s1').lecture.hands?.map((hand) => hand.id)).toEqual(['q2']);

    const pendingBefore = service.requireView('s1');
    expect(pendingBefore.lecture.raised).toBe(true);
    await expect(service.addSegment('s1', {
      kind: 'answer', title: '乱答', steps: [{ say: 'x' }], last: false, replyTo: ['q99'],
    })).rejects.toMatchObject({ code: 'conflict' });

    const second = await service.setReply('s1', 's1', '4');
    expect(second.owed).toBe(false);
    const full = service.fullEnvelope('s1');
    const instant = full.segments.find((segment) => segment.instant);
    expect(instant).toBeDefined();
    expect(instant?.anchor).toBe('s1:0');
    expect(instant?.steps.map((step) => step.say).join('')).toContain('对');

    const wrong = await service.setReply('s1', 's2', '5');
    expect(wrong.view.lecture.raised).toBe(true);
    expect(service.requireView('s1').segments.find((seg) => seg.id === 's2')?.reply).toBe('5');
    await expect(service.setReply('s1', 's2', '4')).rejects.toMatchObject({ code: 'conflict' });
  });

  it('supports open written answers, owed responses and replyTo validation', async () => {
    const service = new LectureService(new InMemoryLecturePersistence());
    await service.start({ sessionId: 's1', topic: '复述', locale: 'zh' });
    await service.addSegment('s1', partInput('开放题', [{ say: '说说看', do: { type: 'ask', question: '为什么？' } }]));
    await service.setCursor('s1', { segmentId: 's1', step: 0 }, 1);
    const result = await service.setReply('s1', 's1', '因为压力差');
    expect(result.owed).toBe(true);
    expect(service.requireView('s1').segments.find((s) => s.id === 's1')?.reply).toBe('因为压力差');

    const answer = await service.addSegment('s1', {
      kind: 'answer', title: '点评', steps: [{ say: '说得对，补一点。' }], last: false,
    });
    expect(answer.segment.replyTo).toContain('s1');
    expect(service.requireView('s1').lecture.raised).toBeFalsy();
  });

  it('tracks cursor, heardTo, finishedAt, anchors, guesses and replan safety', async () => {
    const service = new LectureService(new InMemoryLecturePersistence());
    await service.start({ sessionId: 's1', topic: '进度', locale: 'zh' });
    await service.addSegment('s1', partInput('一', lessonSteps(2)));
    await service.addSegment('s1', partInput('二', lessonSteps(2)));
    await service.setCursor('s1', { segmentId: 's1', step: 1 }, 1.5);
    expect(service.requireView('s1').lecture.heardTo).toBe(1);
    await expect(service.setCursor('s1', { segmentId: 's1', step: 9 }, 1)).rejects.toMatchObject({ code: 'not_found' });

    const answers = await service.addSegment('s1', {
      kind: 'answer', title: '插话', steps: [{ say: '答一下' }], last: false, anchor: 's1:0',
    });
    expect(answers.segment.anchor).toBe('s1:0');
    await expect(service.setAnchor('s1', 's1', 's1:0')).rejects.toMatchObject({ code: 'validation' });

    await expect(service.setGuess('s1', 's1', 'missing', null)).rejects.toMatchObject({ code: 'validation' });

    await service.setCursor('s1', { segmentId: 's1', step: 0 }, 1);
    const lastAdded = await service.addSegment('s1', partInput('未听', lessonSteps(2)));
    const replanIds = new Set(discardable(service.requireView('s1')).map((seg) => seg.id));
    expect(replanIds.has(lastAdded.segment.id)).toBe(true);
    const replanResult = await service.addSegment('s1', {
      ...partInput('替代', lessonSteps(2)), replan: replanIds,
    });
    expect(replanResult.discarded).toEqual([...replanIds]);
    expect(replanResult.view.segments.find((s) => s.id === lastAdded.segment.id)?.dropped).toBe(true);

    await service.setCursor('s1', { segmentId: replanResult.segment.id, step: 1 }, 1);
    const afterAll = await service.getView('s1');
    expect(afterAll.lecture.heardTo).toBeGreaterThanOrEqual(3);
  });

  it('reteaches from start while keeping earlier telling history', async () => {
    const service = new LectureService(new InMemoryLecturePersistence());
    await service.start({ sessionId: 's1', topic: '重讲', locale: 'zh' });
    await service.addSegment('s1', partInput('旧第一段', lessonSteps(2), true));
    await service.setCursor('s1', { segmentId: 's1', step: 0 }, 1);
    await service.tell('s1', [{ text: '我来讲一遍' }]);
    await service.again('s1', '慢一点');
    const current = service.requireView('s1');
    expect(current.lecture.from).toBe(2);
    expect(current.lecture.want).toBe('慢一点');
    expect(current.segments).toHaveLength(0);
    expect(current.lecture.past).toHaveLength(1);
    expect(service.tellings('s1')).toHaveLength(2);

    await service.addSegment('s1', partInput('新第一段', lessonSteps(2), true));
    expect(service.requireView('s1').segments[0]?.seq).toBe(2);
  });

  it('records Feynman retell rounds and replaces an unheard retell on re-tell', async () => {
    const service = new LectureService(new InMemoryLecturePersistence());
    await service.start({ sessionId: 's1', topic: '费曼', locale: 'zh' });
    await service.addSegment('s1', partInput('课', lessonSteps(1), true));
    await service.setCursor('s1', { segmentId: 's1', step: 0 }, 1);
    const r1 = await service.tell('s1', [{ text: '第一版' }]);
    const r2 = await service.tell('s1', [{ text: '改一版', circled: { at: 'nope:99', spots: ['u0-1'], words: '不存在' } }]);
    expect(r2.lecture.retells).toHaveLength(1);
    expect(r2.lecture.retells?.[0]?.no).toBe(1);
    expect(r2.lecture.retells?.[0]?.lines[0]?.circled).toBeUndefined();
    expect(r1.lecture.retells).toHaveLength(1);

    await service.heed('s1', 1, { marks: [{ line: 1, heard: 'right' }], missed: [], hard: [], say: '听懂了。' });
    await service.tell('s1', [{ text: '第二轮' }]);
    const current = service.requireView('s1');
    expect(current.lecture.retells?.map((r) => r.no)).toEqual([1, 2]);
    await expect(service.heed('s1', 1, { marks: [], missed: [], hard: [], say: 'x' })).rejects.toMatchObject({ code: 'conflict' });
  });

  it('retries revision conflicts by re-applying transitions on the latest persisted envelope', async () => {
    let interfered = false;
    const persistence = new InMemoryLecturePersistence({
      beforeSaveLecture: async (_key, expectedRevision) => {
        if (!interfered && expectedRevision === 1) {
          interfered = true;
          await persistence.writeExternalLecture('s1', (value) => ({
            ...value,
            lecture: { ...value.lecture, background: '外部写入的背景' },
          }));
        }
      },
    });
    const service = new LectureService(persistence);
    await service.start({ sessionId: 's1', topic: '冲突', locale: 'zh' });
    await service.addSegment('s1', partInput('并发段'));
    const latest = await service.getView('s1');
    expect(latest.lecture.background).toBe('外部写入的背景');
    expect(latest.segments).toHaveLength(1);
    expect(service.revision('s1')).toBeGreaterThan(2);
  });

  it('persists jots with put/drop semantics and retries external jot conflicts', async () => {
    let once = false;
    const persistence = new InMemoryLecturePersistence({
      beforeSaveJots: async (_key, expected) => {
        if (!once && expected === null) {
          once = true;
          await persistence.saveJots('s1', {
            sessionId: 's1',
            jots: [{ kind: 'text', id: 'other', at: 's1:0', color: 'red', unit: 800, x: 10, y: 20, text: '外部' }],
          }, null);
        }
      },
    });
    const service = new LectureService(persistence);
    await service.start({ sessionId: 's1', topic: '笔记', locale: 'zh' });
    await service.jot('s1', { put: [{ kind: 'pen', id: 'mine', at: 's1:0', color: 'blue', unit: 800, dots: [1, 2, 30, 40] }], drop: [] });
    expect(service.jots('s1').map((j) => j.id).sort()).toEqual(['mine', 'other']);
    await service.jot('s1', { put: [], drop: ['other'] });
    expect(service.jots('s1').map((j) => j.id)).toEqual(['mine']);

    const events: string[] = [];
    const unsub = service.subscribe('s1', (change) => events.push(`${change.revision}:${change.jots.length}`));
    await service.jot('s1', { put: [], drop: ['mine'] });
    expect(events).toHaveLength(1);
    unsub();
    await service.jot('s1', { put: [{ kind: 'text', id: 'after', at: 's1:0', color: 'red', unit: 800, x: 1, y: 2, text: '后' }], drop: [] });
    expect(events).toHaveLength(1);
  });
});

describe('LectureClassroom orchestration', () => {
  it('wakes agent with teach/listen tools, resolves active lesson keys and supports domain controller', async () => {
    const prompts: { text: string; expectedTool?: string | undefined }[] = [];
    const persistence = new InMemoryLecturePersistence();
    const service = new LectureService(persistence);
    const classroom = new LectureClassroom(service, {
      prompt: async (request) => {
        prompts.push({ text: request.text, expectedTool: request.expectedTool });
        return { prompted: true };
      },
      lessonMeta: (_courseId, lessonId) => ({ title: lessonId === 'l1' ? '第一课' : '第二课', goal: '掌握目标', points: ['A', 'B'] }),
    });
    const courseId = 'courseA' as never;
    const view = await classroom.openLesson(courseId, 'l1');
    expect(view.lecture.topic).toBe('第一课');
    expect(prompts[0]?.expectedTool).toBe('whiteboard_teach');
    expect(classroom.activeLessonKey(courseId)).toBe('courseA--l1');
    expect(classroom.activeLessonKey(courseId, 'l2')).toBe('courseA--l2');
    expect(classroom.pointsOf('courseA--l1')).toEqual(['A', 'B']);

    await service.addSegment('courseA--l1', { kind: 'lesson', title: '正文', steps: lessonSteps(1), last: false });
    await service.setCursor('courseA--l1', { segmentId: 's1', step: 0 }, 1);
    await classroom.ask('courseA--l1', { text: '这里为什么？', circled: { at: 's1:0', spots: ['u0-1'], words: '内容' } });
    expect(prompts.at(-1)?.text).toContain('内容');
    expect(service.requireView('courseA--l1').lecture.asked?.words).toBe('内容');

    const tellView = await classroom.tell('courseA--l1', [{ text: '这是我自己讲的' }]);
    expect(tellView.lecture.retells).toHaveLength(1);
    expect(prompts.at(-1)?.expectedTool).toBe('whiteboard_listen');

    const domain = classroom.domainController();
    const depth = await domain.setLectureDepth(courseId, 'lost');
    expect(depth.revision).toBeGreaterThan(0);
    const loc = await domain.setLocale(courseId, 'en');
    expect(loc.revision).toBeGreaterThan(0);
    expect(service.requireView('courseA--l1').lecture.locale).toBe('en');

    await service.heed('courseA--l1', 1, { marks: [{ line: 1, heard: 'right' }], missed: [], hard: [], say: '明白' });
    await service.setCursor('courseA--l1', { segmentId: 's1', step: 0 }, 1);
    const retaught = await domain.reteachLesson(courseId, 'l1', '从例子讲起');
    expect(retaught.courseId).toBe(courseId);
    expect(prompts.at(-1)?.text).toContain('从例子讲起');
    const newPart = await service.addSegment('courseA--l1', partInput('重讲第一段'));
    const corrected = await domain.correctSegment(courseId, 'l1', newPart.segment.id, '数字好像不对');
    expect(corrected.revision).toBeGreaterThan(0);
  });
});
