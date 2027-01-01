import { questionOf } from '@/core/model/book/exam';
import { copyCircuit } from '@/core/model/circuit/plan';
import { circuitProblems } from '@/core/model/circuit/quiz';
import { readoutProblems, saveFigure } from '@/core/model/circuit/readout';
import { isWalk } from '@/core/model/course/gauge';
import { namedOnce } from '@/core/model/course/once';
import type { QuizArgs } from '@/core/model/course/schema';
import type { CourseView, LessonView, Quiz } from '@/core/model/course/types';
import { wrongQuiz } from '@/core/model/lecture/worked';
import { keepsOrder, keyed,MISSES, missesQuestion } from '@/core/model/options';

import { figureProblems,readFigure } from './figure';

type Sent = QuizArgs['questions'];

export function readable(sent: Sent): Sent {
  return sent.map((one) => namedOnce({ ...one, ...keyed(one) }));
}

export function quizProblems({ course }: CourseView, lesson: LessonView, questions: Sent): string[] {
  const problems = questions.flatMap(({ options, answer }, i) =>
    new Set(options).size !== options.length
      ? [`question ${i + 1}: each option must be distinct`]
      : [answer].flat().every(one => options.includes(one))
        ? []
        : [`question ${i + 1}: "answer" must be copied exactly from one of its options`],
  );
  questions.forEach(({ point, of = lesson.id }, i) => {
    if (point !== undefined && of === lesson.id && lesson.points.length > 0 && point > lesson.points.length) {
      problems.push(`question ${i + 1}: this lesson has points 1 to ${lesson.points.length}`);
    }
  });
  questions.forEach(({ question, options }, i) => {
    if (missesQuestion(question, options)) problems.push(`question ${i + 1}: ${MISSES}`);
  });
  questions.forEach(({ like }, i) => {
    if (like !== undefined && !(course.exam && questionOf(course.exam, like))) {
      problems.push(`question ${i + 1}: no question "${like}" in the past papers`);
    }
  });
  if (questions.length < 2 && !isWalk(lesson)) problems.push('give at least 2 questions');
  questions.forEach((q, i) => {
    // The local circuit checker compares a single numeric reading to the key.
    const single = { ...q, answer: typeof q.answer === 'string' ? q.answer : '' };
    const issues = q.figure ? figureProblems(q, readFigure(q.figure))
      : q.lab ? (Array.isArray(q.answer) ? ['A lab reading needs one numeric answer'] : readoutProblems(single))
        : circuitProblems(single);
    problems.push(...issues.map(text => `question ${i + 1}: ${text}`));
  });
  if (!problems.length) problems.push(...wrongQuiz(questions));
  return problems;
}

export function asked(
  { course }: CourseView,
  lesson: LessonView,
  questions: Sent,
  shuffle: (options: readonly string[]) => string[] = shuffled,
  places?: readonly string[],
): Quiz['questions'] {
  const aim = (point: number | undefined, of = lesson.id): Pick<Quiz['questions'][number], 'point' | 'older'> => {
    if (point === undefined) return {};
    if (of === lesson.id) return lesson.points.length === 0 ? {} : { point };
    const from = course.plan?.lessons.find(({ id }) => id === of);
    return from && point <= from.points.length ? { older: { lesson: of, point } } : {};
  };
  return questions.map(({ question, circuit, lab, figure: raw, options: given, answer, why, point, of, place, like }) => {
    const { figure } = readFigure(raw);
    const kept = keepsOrder({ question, options: given, why });
    const options = kept ? [...given] : shuffle(given);
    return {
      question,
      ...(figure ? { figure } : {}),
      ...(lab ? { lab: saveFigure(lab) } : {}),
      ...(circuit ? { circuit: copyCircuit(circuit) } : {}),
      options,
      right: typeof answer === 'string' ? options.indexOf(answer) : answer.map(one => options.indexOf(one)).sort((a,b) => a-b),
      why,
      ...(kept ? { kept } : {}),
      ...aim(point, of),
      ...(places && place !== undefined ? { pause: places[place - 1]! } : {}),
      ...(like === undefined ? {} : { like }),
    };
  });
}

export function shuffled(options: readonly string[], random: () => number = Math.random): string[] {
  const out = [...options];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

export function placeProblems(count: number, questions: Sent): string[] {
  const given = questions.map(({ place }) => place);
  const problems = given.flatMap((place, i) =>
    place !== undefined && place <= count ? [] : [`question ${i + 1}: "place" must be the number of the place it is about, 1 to ${count}`],
  );
  for (let place = 1; place <= count; place += 1) {
    if (!given.includes(place)) problems.push(`no question about place ${place}`);
  }
  return problems;
}
