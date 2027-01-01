import type { GrindLocale } from '../../contracts/settings';

export type MessageParams = Readonly<Record<string, string | number>>;
export type TranslateFn = (key: string, params?: MessageParams) => string;
export type MessageCatalog = Readonly<Record<string, string>>;

export const SHELL_MESSAGES = {
  zh: {
    'view.title': '学习',
    'ribbon.open': '打开 Feiyu Grind',
    'command.openHome': '打开学习主页',
    'command.continueStudy': '接着上次学习',
    'command.openReview': '今日复习',
    'nav.home': '主页',
    'nav.back': '返回上级',
    'nav.course': '课程',
    'nav.courseFallback': '课程 {id}',
    'nav.review': '复习',
    'nav.whiteboard': '白板',
    'nav.continue': '接着上',
    'state.loading': '加载中…',
    'state.empty': '暂无内容',
    'state.emptyHint': '当前没有可显示的内容',
    'state.error': '操作失败',
    'state.cancelled': '已取消',
    'state.retry': '重试',
    'state.cancel': '取消',
    'state.backHome': '返回主页',
    'home.newGoal': '新学习目标',
    'home.goalPlaceholder': '想学会什么？输入目标或主题',
    'home.kind': '学习类型',
    'home.sourceLabel': '资料来源',
    'home.sourceNone': '仅按目标',
    'home.sourceCurrentNote': '当前笔记',
    'home.start': '开始学习',
    'home.starting': '正在创建课程…',
    'home.goalRequired': '请先输入学习目标',
    'home.sourceNoteMissing': '未找到当前笔记',
    'home.recent': '最近课程',
    'home.emptyCourses': '还没有课程，从上方输入目标开始第一门课',
    'home.noCourseLoader': '课程列表尚未接入',
    'home.todayReview': '今日回顾',
    'home.dueCount': '{count} 题待复习',
    'home.reviewOpen': '进入复习',
    'home.continueLast': '接着上次的课程',
    'home.agentStatus': 'Agent 状态：{status}',
    'home.createFailed': '创建课程失败',
    'kind.short': '短时间搞懂',
    'kind.long': '长期自学',
    'kind.review': '复习备考',
    'kind.paper': '读懂论文',
    'agent.starting': '启动中',
    'agent.idle': '空闲',
    'agent.running': '运行中',
    'agent.reconnecting': '重连中',
    'agent.crashed': '已崩溃',
    'agent.closed': '未连接',
    'agent.unknown': '未知',
    'course.unavailable': '课程详情尚未接入',
    'course.notFound': '课程不存在或已删除',
    'course.lessons': '课节列表',
    'course.emptyLessons': '还没有排好课节',
    'course.lessonMinutes': '{minutes} 分钟',
    'course.openLesson': '打开白板',
    'course.askLabel': '课程提问',
    'course.askPlaceholder': '输入问题…',
    'course.askSend': '发送',
    'course.asking': '发送中…',
    'course.askSent': '问题已提交',
    'course.askRequired': '请输入问题内容',
    'course.cancelRun': '停止当前任务',
    'course.cancelledRun': '已请求停止',
    'course.exportNotes': '导出笔记',
    'course.notesExported': '已导出到 {path}',
    'whiteboard.title': '白板',
    'whiteboard.unavailable': '白板内容尚未接入',
    'whiteboard.emptyLesson': '这节课还没有板书内容',
    'whiteboard.openLesson': '加载本课',
    'whiteboard.opening': '正在加载本课…',
    'whiteboard.opened': '本课已触发加载',
    'whiteboard.askLabel': '提问',
    'whiteboard.stop': '停止',
    'review.empty': '今日没有到期的复习卡片',
    'review.unavailable': '复习数据尚未接入',
    'review.restart': '重新加载复习',
    'review.progress': '第 {index} / {total} 张',
    'review.submit': '提交答案',
    'review.submitting': '提交中…',
    'review.next': '下一张',
    'review.correct': '回答正确',
    'review.incorrect': '回答有误，已安排再次复习',
    'review.recorded': '已记录本次回答',
    'review.chooseHint': '请选择一个选项',
    'review.finish': '本轮复习已完成',
  },
  en: {
    'view.title': 'Study',
    'ribbon.open': 'Open Feiyu Grind',
    'command.openHome': 'Open study home',
    'command.continueStudy': 'Continue last course',
    'command.openReview': "Today's review",
    'nav.home': 'Home',
    'nav.back': 'Back',
    'nav.course': 'Course',
    'nav.courseFallback': 'Course {id}',
    'nav.review': 'Review',
    'nav.whiteboard': 'Whiteboard',
    'nav.continue': 'Continue',
    'state.loading': 'Loading…',
    'state.empty': 'Nothing here yet',
    'state.emptyHint': 'There is nothing to show right now',
    'state.error': 'Something went wrong',
    'state.cancelled': 'Cancelled',
    'state.retry': 'Retry',
    'state.cancel': 'Cancel',
    'state.backHome': 'Back to home',
    'home.newGoal': 'New learning goal',
    'home.goalPlaceholder': 'What do you want to learn? Enter a goal or topic',
    'home.kind': 'Course type',
    'home.sourceLabel': 'Source',
    'home.sourceNone': 'Goal only',
    'home.sourceCurrentNote': 'Current note',
    'home.start': 'Start learning',
    'home.starting': 'Creating course…',
    'home.goalRequired': 'Enter a learning goal first',
    'home.sourceNoteMissing': 'No active note is available',
    'home.recent': 'Recent courses',
    'home.emptyCourses': 'No courses yet. Start your first course above',
    'home.noCourseLoader': 'Course list is not connected yet',
    'home.todayReview': "Today's review",
    'home.dueCount': '{count} cards due',
    'home.reviewOpen': 'Open review',
    'home.continueLast': 'Continue last course',
    'home.agentStatus': 'Agent: {status}',
    'home.createFailed': 'Could not create course',
    'kind.short': 'Quick grasp',
    'kind.long': 'Long-term study',
    'kind.review': 'Exam review',
    'kind.paper': 'Read a paper',
    'agent.starting': 'Starting',
    'agent.idle': 'Idle',
    'agent.running': 'Running',
    'agent.reconnecting': 'Reconnecting',
    'agent.crashed': 'Crashed',
    'agent.closed': 'Disconnected',
    'agent.unknown': 'Unknown',
    'course.unavailable': 'Course details are not connected yet',
    'course.notFound': 'Course not found or deleted',
    'course.lessons': 'Lessons',
    'course.emptyLessons': 'No lessons planned yet',
    'course.lessonMinutes': '{minutes} min',
    'course.openLesson': 'Open whiteboard',
    'course.askLabel': 'Ask the course',
    'course.askPlaceholder': 'Ask a question…',
    'course.askSend': 'Send',
    'course.asking': 'Sending…',
    'course.askSent': 'Question submitted',
    'course.askRequired': 'Enter a question first',
    'course.cancelRun': 'Stop current run',
    'course.cancelledRun': 'Stop requested',
    'course.exportNotes': 'Export notes',
    'course.notesExported': 'Exported to {path}',
    'whiteboard.title': 'Whiteboard',
    'whiteboard.unavailable': 'Whiteboard content is not connected yet',
    'whiteboard.emptyLesson': 'No board content for this lesson yet',
    'whiteboard.openLesson': 'Open lesson',
    'whiteboard.opening': 'Opening lesson…',
    'whiteboard.opened': 'Lesson open requested',
    'whiteboard.askLabel': 'Ask',
    'whiteboard.stop': 'Stop',
    'review.empty': 'No review cards due today',
    'review.unavailable': 'Review source is not connected yet',
    'review.restart': 'Reload review',
    'review.progress': 'Card {index} of {total}',
    'review.submit': 'Submit answer',
    'review.submitting': 'Submitting…',
    'review.next': 'Next card',
    'review.correct': 'Correct',
    'review.incorrect': 'Not quite — scheduled for review again',
    'review.recorded': 'Answer recorded',
    'review.chooseHint': 'Choose an option',
    'review.finish': 'Review session complete',
  },
} as const satisfies Record<GrindLocale, MessageCatalog>;

export type ShellMessageKey = keyof typeof SHELL_MESSAGES.zh;

export interface I18n {
  readonly t: TranslateFn;
  getLocale(): GrindLocale;
  setLocale(locale: GrindLocale): void;
  subscribe(listener: (locale: GrindLocale) => void): () => void;
  addMessages(locale: GrindLocale, messages: MessageCatalog): void;
}

class DefaultI18n implements I18n {
  private locale: GrindLocale;
  private readonly extra: Record<GrindLocale, Record<string, string>> = { zh: {}, en: {} };
  private readonly listeners = new Set<(locale: GrindLocale) => void>();

  readonly t: TranslateFn = (key, params) => this.translate(key, params);

  constructor(initialLocale: GrindLocale) {
    this.locale = initialLocale;
  }

  getLocale(): GrindLocale {
    return this.locale;
  }

  setLocale(locale: GrindLocale): void {
    if (locale === this.locale) return;
    this.locale = locale;
    for (const listener of [...this.listeners]) listener(locale);
  }

  subscribe(listener: (locale: GrindLocale) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  addMessages(locale: GrindLocale, messages: MessageCatalog): void {
    Object.assign(this.extra[locale], messages);
  }

  private translate(key: string, params?: MessageParams): string {
    const builtin: MessageCatalog = SHELL_MESSAGES[this.locale];
    const template =
      this.extra[this.locale][key] ??
      builtin[key] ??
      this.extra.zh[key] ??
      (SHELL_MESSAGES.zh as MessageCatalog)[key] ??
      key;
    if (!params) return template;
    return template.replace(/\{([A-Za-z0-9_]+)\}/g, (match, name: string) => {
      const value = params[name];
      return value === undefined ? match : String(value);
    });
  }
}

export function createI18n(initialLocale: GrindLocale = 'zh'): I18n {
  return new DefaultI18n(initialLocale);
}

export const SYMBOL_PAD_COPY = {
  zh: {
    name: '数学符号',
    out: '跳出括号',
    turn: '换成 ',
    groups: { common: '常用', greek: '希腊字母', calculus: '微积分和信号', sets: '集合 逻辑 几何' },
  },
  en: {
    name: 'Math symbols',
    out: 'Leave the bracket',
    turn: 'Change to ',
    groups: { common: 'Common', greek: 'Greek', calculus: 'Calculus, signals', sets: 'Sets, logic, shapes' },
  },
} as const;
