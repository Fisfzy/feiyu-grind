import { alreadySaid } from '@/core/model/course/already';
import { READING } from '@/core/model/course/reading';
import { REVIEW_WAY, saysSprint, SPRINT_HOURS } from '@/core/model/course/sprint';
import type { Course, CourseKind, CourseView, Told } from '@/core/model/course/types';
import { NEVER_LEARNED } from '@/core/model/course/types';
import type { LearnWay, TeachWay } from '@/core/model/lecture/types';
import { LEARN_WAYS, TEACH_WAYS } from '@/core/model/lecture/types';
import type { Locale } from '@/core/model/schema';

export interface BasicQuestion {
  readonly question: string;
  readonly options: readonly string[];
  readonly multi?: boolean | undefined;
  readonly hints?: readonly string[] | undefined;
}

export interface IntakeQuestionView {
  readonly question: string;
  readonly options: readonly string[];
  readonly multi?: boolean | undefined;
  readonly none?: string | undefined;
  readonly before?: boolean | undefined;
  readonly newcomer?: boolean | undefined;
  readonly tag?: string | undefined;
  readonly note?: string | undefined;
  readonly hints?: readonly string[] | undefined;
  readonly samples?: readonly string[] | undefined;
}

export interface IntakeBatchView {
  /** `'basics'` for standard questions, otherwise the course round id. */
  readonly id: string;
  readonly own: boolean;
  readonly ways?: boolean | undefined;
  readonly told?: readonly Told[];
  readonly questions: readonly IntakeQuestionView[];
}

export type Axis = 'way' | 'learn';

interface AxisCopy<K extends string> {
  readonly label: string;
  readonly question: string;
  readonly names: Record<K, string>;
  readonly hints: Record<K, string>;
}

interface WaysCopy {
  readonly way: AxisCopy<TeachWay>;
  readonly learn: AxisCopy<LearnWay>;
  readonly change: string;
  readonly leave: string;
  readonly own: string;
  readonly later: string;
}

const zhWays: WaysCopy = {
  way: {
    label: '讲法',
    question: '你想让导师怎么讲？',
    names: { direct: '直接上手', story: '简单上手', book: '按书上的来' },
    hints: {
      direct: '该引入的照样引入，直接用专业词讲，每个词都会说清楚。',
      story: '抽象的地方先用好懂的例子讲通，再教专业词，会比直接上手长一点。',
      book: '也先说清楚为什么需要它，再按书上的定义、条件和推导一步步讲。',
    },
  },
  learn: {
    label: '学法',
    question: '你想怎么学？',
    names: { listen: '听老师讲', try: '先自己试', tell: '自己讲一遍' },
    hints: {
      listen: '老师先讲明白，边讲边问你几句，关键的地方让你动手做一做。',
      try: '适合先想的地方，先让你试一下，再接着你的想法讲；试不出来的，老师先讲。',
      tell: '老师照常讲、照常问，讲完一个完整的意思，换你用自己的话说一遍，再帮你补上漏的。',
    },
  },
  change: '换一种',
  leave: '你看着办',
  own: '自己说',
  later: '随时能换。讲过的和已经备好的不变，再往后就换。',
};

const enWays: WaysCopy = {
  way: {
    label: 'Teaching',
    question: 'How should the tutor teach it?',
    names: { direct: 'Straight in', story: 'Easy start', book: 'By the book' },
    hints: {
      direct: 'Still leads up to things, but in proper terms from the start, and says what each one means.',
      story: 'Works through abstract parts on an easy example first, then teaches the proper terms.',
      book: 'Says why it is needed, then goes through the definitions, conditions and derivations step by step.',
    },
  },
  learn: {
    label: 'Learning',
    question: 'How do you want to learn it?',
    names: { listen: 'Listen', try: 'Try first', tell: 'Explain it back' },
    hints: {
      listen: 'The tutor explains first, asks you a few things along the way, and lets you do key parts yourself.',
      try: 'You have a go first where it makes sense, and the tutor carries on from your idea.',
      tell: 'After each complete idea you say it in your own words, and the tutor fills in what is missing.',
    },
  },
  change: 'Change',
  leave: 'You decide',
  own: 'In my words',
  later: 'Change it any time. Parts already taught or prepared stay; later ones follow.',
};

export const AXES: readonly Axis[] = ['way', 'learn'];

export function waysCopy(locale: Locale): WaysCopy {
  return locale === 'zh' ? zhWays : enWays;
}

export function wayOptions(axis: Axis): readonly string[] {
  return axis === 'way' ? TEACH_WAYS : LEARN_WAYS;
}

export function waysQuestion(axis: Axis, locale: Locale): IntakeQuestionView & { hints: string[] } {
  const copy = waysCopy(locale)[axis];
  const list: readonly string[] = wayOptions(axis);
  return {
    tag: copy.label,
    question: copy.question,
    options: list.map((id) => (copy.names as Record<string, string>)[id] ?? id),
    hints: list.map((id) => (copy.hints as Record<string, string>)[id] ?? ''),
    multi: false,
  };
}

export function wayFrom(axis: Axis, answer: string, locale: Locale): string {
  const names = waysCopy(locale)[axis].names as Record<string, string>;
  return wayOptions(axis).find((id) => names[id] === answer) ?? answer;
}

export function wayName(axis: Axis, value: string | undefined, locale: Locale): string {
  if (value === undefined) return waysCopy(locale).leave;
  const names = waysCopy(locale)[axis].names as Record<string, string>;
  return names[value] ?? value;
}

const readingBasics = (locale: Locale): BasicQuestion[] => {
  const { purpose, footing, room } = READING[locale];
  return [purpose, footing, room].map(({ question, options }) => ({ question, options: Object.values(options) }));
};

const ZH_BASICS: Record<CourseKind, readonly BasicQuestion[]> = {
  review: [
    REVIEW_WAY.zh,
    { question: '什么时候考？', options: ['今天', '明天', '这周内', '还有一两周', '还早，先复习起来'] },
    { question: '现在是什么感觉？', options: [NEVER_LEARNED.zh.review, '学过，大部分忘光了', '听过课，但一做题就错', '基本会，想查漏补缺', '挺稳的，想冲高分'] },
    { question: '想考到什么程度？', options: ['及格就行', '稳稳八十分', '尽量满分', '不考试，就是想捡起来'] },
  ],
  long: [
    { question: '你现在的基础是？', options: [NEVER_LEARNED.zh.long, '听说过一点', '学过一部分，不成体系', '用过，想从头补扎实'] },
    { question: '想学到什么地步？', options: ['能听懂别人在说什么', '能自己动手做点东西', '能用在学习或工作里', '想学深、学透'], multi: true },
    { question: '每周能花多少时间？', options: ['一两个小时', '三到五个小时', '每天一小时左右', '时间很多，越快越好'] },
  ],
  short: [
    { question: '你现在的基础是？', options: [NEVER_LEARNED.zh.short, '听说过，没细想过', '大概知道，但说不清楚', '懂一点，卡在某个地方'] },
    { question: '弄懂以后想干什么？', options: ['就是好奇', '马上要用到', '要讲给别人听', '看懂别的内容要靠它'], multi: true },
    { question: '现在能留多少时间？', options: ['十五分钟', '半小时', '一小时', '今天一整天都行'] },
  ],
  paper: readingBasics('zh'),
};

const EN_BASICS: Record<CourseKind, readonly BasicQuestion[]> = {
  review: [
    REVIEW_WAY.en,
    { question: 'When is the exam?', options: ['Today', 'Tomorrow', 'This week', 'In a week or two', 'Not soon, just getting started'] },
    { question: 'How does it feel right now?', options: [NEVER_LEARNED.en.review, 'I learned it but forgot most of it', 'I followed the class but get exercises wrong', 'Mostly fine, looking for gaps', 'Solid, aiming high'] },
    { question: 'What result do you want?', options: ['A pass is fine', 'A safe 80%', 'As close to full marks as possible', 'No exam, I just want it back'] },
  ],
  long: [
    { question: 'Where are you starting from?', options: [NEVER_LEARNED.en.long, 'Heard a little about it', 'Learned some parts, no big picture', 'Used it, want solid foundations'] },
    { question: 'How far do you want to go?', options: ['Follow what others say about it', 'Make something myself', 'Use it for study or work', 'Go deep'], multi: true },
    { question: 'How much time do you have each week?', options: ['An hour or two', 'Three to five hours', 'About an hour a day', 'Plenty, the faster the better'] },
  ],
  short: [
    { question: 'Where are you starting from?', options: [NEVER_LEARNED.en.short, 'Heard of it, never looked into it', 'I have a rough idea but cannot explain it', 'I know a bit and am stuck somewhere'] },
    { question: 'What do you need it for?', options: ['Just curious', 'I need to use it right away', 'I have to explain it to someone', 'I need it to understand something else'], multi: true },
    { question: 'How much time do you have now?', options: ['Fifteen minutes', 'Half an hour', 'An hour', 'All day'] },
  ],
  paper: readingBasics('en'),
};

export function basicsOf(kind: CourseKind, locale: Locale): readonly BasicQuestion[] {
  return (locale === 'zh' ? ZH_BASICS : EN_BASICS)[kind];
}

export function sprintBasics(locale: Locale): readonly BasicQuestion[] {
  const base = basicsOf('review', locale);
  const [way, when, feel, goal] = [base[0]!, base[1]!, base[2]!, base[3]!];
  const short = (asked: BasicQuestion): BasicQuestion => ({ ...asked, options: asked.options.slice(0, -1) });
  return [way, short(when), SPRINT_HOURS[locale], feel, short(goal)];
}

type BasicCourse = Pick<Course, 'kind' | 'locale'> & Partial<Pick<Course, 'topic'>>;

function basicQuestions({ topic = '', kind, locale }: BasicCourse, sprint: boolean) {
  const review = alreadySaid(topic, REVIEW_WAY[locale].question, locale);
  const fast = kind === 'review' && (review === undefined ? sprint : saysSprint(review, locale));
  const plain = fast ? sprintBasics(locale) : basicsOf(kind, locale);
  const all: IntakeQuestionView[] = fast ? [...plain] : [...plain, ...AXES.map(axis => waysQuestion(axis, locale))];
  return { all, fast, plain };
}

export function basicBatchOf(course: BasicCourse, sprint: boolean): IntakeBatchView {
  const { all, fast } = basicQuestions(course, sprint);
  const told: Told[] = [];
  const questions = all.filter(({ question }) => {
    const answer = alreadySaid(course.topic ?? '', question, course.locale);
    if (answer === undefined) return true;
    told.push({ question, answer });
    return false;
  });
  return { id: 'basics', own: false, ...(fast ? {} : { ways: true }), told, questions };
}

export function intakeBatchOf(view: CourseView, sprintDraft = false): IntakeBatchView | null {
  const { course, asking } = view;
  if (!course.basics) return basicBatchOf(course, sprintDraft);
  if (!asking) return null;
  return { id: asking.id, own: true, questions: asking.questions };
}

export function splitBasicsAnswers(
  course: BasicCourse,
  answers: readonly (string | null)[],
  sprint = false,
): { basics: Told[]; way?: string; learn?: string } {
  const { all, fast, plain } = basicQuestions(course, sprint);
  let index = 0;
  const completed = all.map(({ question }) => ({
    question, answer: alreadySaid(course.topic ?? '', question, course.locale) ?? answers[index++] ?? null,
  }));
  const result: { basics: Told[]; way?: string; learn?: string } = { basics: completed.slice(0, plain.length) };
  if (!fast) {
    AXES.forEach((axis, index) => {
      const said = completed[plain.length + index]?.answer;
      if (said != null && said !== '') {
        if (axis === 'way') result.way = wayFrom(axis, said, course.locale);
        else result.learn = wayFrom(axis, said, course.locale);
      }
    });
  }
  return result;
}
