import { Component } from 'obsidian';

import { isDone } from '../../core/model/done';
import { daysKept } from '../../core/model/kept';
import type { Arrange, StudyTopic } from '../../core/model/study';
import type { DesignIconName, DesignKit, DesignSubject } from '../design/contracts';
import { callVoid, make, onClick, runTask, setAttr } from './dom';
import type { StudyCopy } from './text';
import { nameOf, progressText, studyText, whenText } from './text';
import { renameButton } from './title';
import { buildRemoveAskDom, TopicMenu } from './topicMenu';
import type { HomeDataProvider, TopicActions } from './types';


const MODE_ICONS: Record<StudyTopic['mode'], DesignIconName> = { teach: 'board', review: 'quiz', course: 'route' };
const ROWS = 4;
const SEARCH_FROM = 7;
const UNDO_SHOWN_MS = 8_000;

export type ShelfKind = 'all' | 'open' | 'done' | 'away' | 'gone';
const KIND_ORDER: readonly ShelfKind[] = ['all', 'open', 'done', 'away', 'gone'];

export interface ShelfGroup {
  readonly key: DesignSubject | 'pinned';
  readonly topics: readonly StudyTopic[];
}

const SUBJECT_RULES: readonly (readonly [RegExp, DesignSubject])[] = [
  [/强化学习|马尔可夫|策略梯度|学习率|pytorch|tensorflow|机器学习|深度学习|监督学习|迁移学习|神经网络|人工智能|大(语言)?模型|智能体|提示词|扩散模型|注意力机制|计算机视觉|自然语言处理|transformer|chatgpt|deepseek|\b(ai|llms?|gpt|rag|nlp|agents?)\b|(machine|deep|reinforcement|supervised) learning|neural net|language model/i, 'ai'],
  [/心理|注意力|教育|情绪|人格|性格|焦虑|抑郁|认知偏差|潜意识|弗洛伊德|psycholog|emotion|cognitive bias|personality/i, 'psychology'],
  [/医学|医生|药|疾病|病理|病人|诊断|急救|护理|中医|解剖|癌|糖尿病|血压|手术|感冒|发烧|营养|medic|disease|diagnos|\bdrugs?\b|pharma|nursing|cancer|diabetes|anatomy|first aid/i, 'medicine'],
  [/法律|法学|宪法|民法|刑法|合同|诉讼|法考|司法|律师|知识产权|版权|\blaws?\b|legal|contract|constitution|copyright/i, 'law'],
  [/音乐|乐理|钢琴|吉他|和弦|作曲|唱歌|声乐|五线谱|节奏|\bmusic|piano|guitar|\bchords?\b|\bsinging\b|songwriting/i, 'music'],
  [/美术|绘画|画画|素描|水彩|油画|插画|设计|摄影|色彩|构图|艺术|雕塑|书法|电影|动画|\barts?\b|drawing|painting|sketch|design|photograph|\bfilm|animation/i, 'art'],
  [/哲学|伦理|逻辑(?!回归|电路|门)|形而上|存在主义|康德|尼采|柏拉图|苏格拉底|philosoph|ethics|metaphysic|existential|\bkant\b|nietzsche|\bplato\b/i, 'philosophy'],
  [/概率|统计|回归(?:分析|模型)|逻辑回归|线性回归|假设检验|正态分布|抽样|数据分析|数据科学|贝叶斯|probab|statistic|regression|hypothesis test|bayes|data (analysis|science)/i, 'stats'],
  [/天文|宇宙|黑洞|星系|恒星|行星|星座|银河|月亮|月球|月食|日食|太阳|火箭|航天|astronom|universe|cosmo|black hole|galax|planet|\bstars?\b|\bmoon|eclipse|\bsun\b|rocket/i, 'astronomy'],
  [/光合|生物|细胞|基因|遗传|植物|进化|生态|动物|人体|血液|血为什么|心脏|大脑|病毒|细菌|疫苗|免疫|恐龙|昆虫|酶|dna|biolog|\bcells?\b|genetic|plant\b|plants|evolution|photosyn|animal|blood|\bbrains?\b|virus|bacteri|vaccin|dinosaur|insect/i, 'biology'],
  [/cpu|gpu|内存|芯片|计算机组成|计算机原理|电脑|处理器|操作系统|硬件|memory|\bchips?\b|computer|hardware|operating system/i, 'hardware'],
  [/http|网络|缓存|tcp|dns|浏览器|服务器|协议|internet|network|cache|server|\bweb\b/i, 'network'],
  [/python|java|excel|linux|kubernetes|docker|区块链|比特币|react ?(?:入门|教程|组件|hooks|native|js)|\bvue\b|代码|编程|程序|算法|列表|数组|排序|数据结构|数据库|前端|后端|软件|计算机|code|coding|program|algorithm|sql|\barrays?\b|software|\bc\+\+|\brust (lang|程序|语言)/i, 'code'],
  [/数学|高数|密码学|函数|导数|微分|积分|微积分|极限|几何|代数|矩阵|方程|梯度|向量|数列|三角|math|calculus|derivative|integral|algebra|geometry|gradient|matri(x|ces)|equation|vector/i, 'math'],
  [/经济|供给|供需|博弈|需求|货币|通货膨胀|通胀|利率|汇率|gdp|econom|inflation|interest rate|supply and demand/i, 'economy'],
  [/商业|管理|营销|创业|会计|财务|金融|投资|股票|基金|理财|市场|品牌|运营|产品经理|价格|business|management|marketing|startup|accounting|financ|invest|stock|market|price/i, 'business'],
  [/历史|近代|史(?:$|纲|学|[ ：:（(])|帝国|共和|战争|王朝|朝代|罗马|革命|古代|文艺复兴|政治|社会学|考古|histor|empire|\bwars?\b|dynasty|revolution|ancient|renaissance|politic|sociolog/i, 'history'],
  [/地理|地质|地震|火山|气候|洋流|板块|地图|海洋|河流|季风|geograph|geolog|earthquake|volcano|climate|\bocean|plate tectonic|\bmaps?\b/i, 'geography'],
  [/(?<![强深优异])化学|分子|原子|电池|酸碱|酸|燃烧|生锈|晶体|元素周期|氧化|chemi|molecul|\batoms?\b|battery|\brust(s|ing)?\b|crystal|periodic table/i, 'chemistry'],
  [/信号|控制(?:理论|工程|系统)|信息论|机械|土木|建筑|桥梁|自动化|电路|电子工程|材料力学|工程|机器人|汽车|发动机|制造|cad\b|engineer|mechanical|circuit|robot|\bengines?\b|architectur|bridge/i, 'engineering'],
  [/物理|量子|引力|热学|传热|光学|波动|天空|光|力学|相对论|热力|电磁|地球|雪|下雨|雨滴|彩虹|闪电|打雷|天气|磁|声音|physic|quantum|gravity|\blight\b|\bsky\b|relativity|thermodynamic|\bsnow|\brain(bow|s)?\b|lightning|weather|magnet|\bsound/i, 'physics'],
  [/运动|健身|跑步|马拉松|篮球|足球|游泳|瑜伽|羽毛球|网球|滑雪|sport|fitness|workout|running|marathon|basketball|football|soccer|swimming|yoga|tennis/i, 'sport'],
  [/围棋|象棋|桥牌|做菜|做饭|烹饪|烘焙|做一碗|咖啡|茶|种花|园艺|收纳|旅行|旅游|育儿|开车|驾照|穿搭|睡眠|cook|recipe|baking|coffee|garden|travel|parenting|driving|sleep/i, 'life'],
  [/语|文学|名著|红楼梦|三国演义|水浒|西游记|莎士比亚|写作|诗|单词|阅读|小说|作文|雅思|托福|english|writing|language|grammar|poem|reading|ielts|toefl|vocabulary|novel/i, 'language'],
];

export const defaultSubjectOf = (title: string): DesignSubject =>
  SUBJECT_RULES.find(([rule]) => rule.test(title))?.[1] ?? 'other';

/** 置顶的单独一张卡放最前，其余按学科收，最近学过的学科在前。 */
export function groupsOf(
  topics: readonly StudyTopic[],
  subjectOf: (title: string) => DesignSubject = defaultSubjectOf,
): ShelfGroup[] {
  const groups = new Map<ShelfGroup['key'], StudyTopic[]>();
  const ordered = [...topics.filter(({ pinned }) => pinned), ...topics.filter(({ pinned }) => !pinned)];
  for (const topic of ordered) {
    const key: ShelfGroup['key'] = topic.pinned && !topic.deletedAt ? 'pinned' : subjectOf(nameOf(topic));
    groups.set(key, [...(groups.get(key) ?? []), topic]);
  }
  return [...groups].map(([key, list]) => ({ key, topics: list }));
}

function applyArrange(topic: StudyTopic, change: Arrange): StudyTopic {
  let base = topic;
  if (change.title !== undefined) {
    if (change.title === null) {
      const copy = { ...base, title: base.original ?? base.title };
      Reflect.deleteProperty(copy, 'original');
      base = copy;
    } else if (change.title.length > 0) {
      base = change.title !== base.title
        ? { ...base, title: change.title, original: base.original ?? base.title }
        : { ...base, title: change.title };
    }
  }
  if (change.pinned !== undefined) {
    const copy = { ...base, pinned: change.pinned };
    if (!change.pinned) Reflect.deleteProperty(copy, 'pinned');
    base = copy;
  }
  if (change.away !== undefined) {
    const copy = { ...base, away: change.away };
    if (!change.away) Reflect.deleteProperty(copy, 'away');
    base = copy;
  }
  return base;
}

function withoutDeletedAt(topic: StudyTopic): StudyTopic {
  const copy = { ...topic };
  Reflect.deleteProperty(copy, 'deletedAt');
  return copy;
}

export interface RemoveAskOptions {
  readonly doc: Document;
  readonly locale: 'zh' | 'en';
  readonly design: DesignKit;
  readonly topic: StudyTopic;
  readonly forever?: boolean;
  readonly onConfirm: (forever: boolean) => unknown;
  readonly onClose: () => void;
}

export function RemoveAsk(owner: Component, options: RemoveAskOptions): HTMLElement {
  const doc = options.doc;
  const dom = buildRemoveAskDom(doc, studyText(options.locale), options.topic, options.forever ?? false);
  const yesBtn = dom.querySelector<HTMLButtonElement>('[data-dt2-action="remove-yes"]');
  const noBtn = dom.querySelector<HTMLButtonElement>('[data-dt2-action="remove-no"]');
  onClick(owner, dom, (event) => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    if (target.closest('[data-dt2-action="remove-no"]')) options.onClose();
    if (target.closest('[data-dt2-action="remove-yes"]')) {
      if (yesBtn) yesBtn.disabled = true;
      runTask(
        () => options.onConfirm(options.forever ?? false),
        () => options.onClose(),
      );
    }
  });
  if (noBtn) noBtn.focus();
  return dom;
}

export interface GoneRowOptions {
  readonly doc: Document;
  readonly design: DesignKit;
  readonly provider: HomeDataProvider;
  readonly locale: 'zh' | 'en';
  readonly topic: StudyTopic;
  readonly onChanged?: () => void;
}

export function GoneRow(owner: Component, options: GoneRowOptions): HTMLLIElement {
  const { doc } = options;
  const copy = studyText(options.locale).removing;
  const li = make(doc, 'li', 'dt2-topic dt2-topic-gone');
  li.setAttribute('data-dt2-gone', options.topic.sessionId);
  const titleSpan = make(doc, 'span', 'dt2-topic-title');
  titleSpan.appendChild(options.design.createLine(doc, options.topic.title));
  const left = make(doc, 'small', undefined, copy.left(Math.max(1, daysKept(options.topic.deletedAt ?? ''))));
  const restore = make(doc, 'button', 'dt2-btn');
  restore.type = 'button';
  restore.dataset.dt2Action = 'restore';
  restore.append(options.design.createIcon(doc, 'refresh', 16), doc.createTextNode(copy.back));
  const askWrap = make(doc, 'div', 'dt2-row-ask');
  const eraseBtn = make(doc, 'button', 'dt2-btn dt2-btn-quiet dt2-btn-icon');
  eraseBtn.type = 'button';
  eraseBtn.setAttribute('aria-expanded', 'false');
  eraseBtn.setAttribute('aria-label', copy.foreverOf(options.topic.title));
  eraseBtn.title = copy.yesForever;
  eraseBtn.dataset.dt2Action = 'erase';
  eraseBtn.appendChild(options.design.createIcon(doc, 'trash', 16));
  askWrap.appendChild(eraseBtn);
  li.append(titleSpan, left, restore, askWrap);

  onClick(owner, li, (event) => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    if (target.closest('[data-dt2-action="restore"]')) {
      runTask(() => options.provider.restoreTopic(options.topic.sessionId), () => options.onChanged?.());
    } else if (target.closest('[data-dt2-action="erase"]')) {
      const existing = askWrap.querySelector('.dt2-menu');
      if (existing) {
        existing.remove();
        eraseBtn.setAttribute('aria-expanded', 'false');
      } else {
        eraseBtn.setAttribute('aria-expanded', 'true');
        const menu = make(doc, 'div', 'dt2-menu');
        menu.appendChild(RemoveAsk(owner, {
          doc,
          locale: options.locale,
          design: options.design,
          topic: options.topic,
          forever: true,
          onConfirm: () => options.provider.eraseTopic(options.topic.sessionId),
          onClose: () => {
            menu.remove();
            eraseBtn.setAttribute('aria-expanded', 'false');
          },
        }));
        askWrap.appendChild(menu);
      }
    }
  });
  return li;
}

export interface JustRemovedOptions {
  readonly doc: Document;
  readonly design: DesignKit;
  readonly locale: 'zh' | 'en';
  readonly provider: Pick<HomeDataProvider, 'restoreTopic'>;
  readonly host: HTMLElement;
  readonly onRestored?: (sessionId: string) => void;
}

export class JustRemoved extends Component {
  readonly el: HTMLElement;

  private readonly copy: StudyCopy;
  private readonly design: DesignKit;
  private readonly provider: Pick<HomeDataProvider, 'restoreTopic'>;
  private readonly onRestored: ((sessionId: string) => void) | undefined;
  private readonly host: HTMLElement;
  private readonly doc: Document;
  private topic: StudyTopic | null = null;
  private timer: number | null = null;

  constructor(options: JustRemovedOptions) {
    super();
    this.doc = options.doc;
    this.provider = options.provider;
    this.host = options.host;
    this.onRestored = options.onRestored;
    this.copy = studyText(options.locale);
    this.design = options.design;
    this.el = make(this.doc, 'div', 'dt2-removed');
    this.el.setAttribute('role', 'status');
    this.register(() => this.hide());
    onClick(this, this.el, (event) => {
      const target = event.target;
      if (!(target instanceof Element) || !target.closest('[data-dt2-action="undo-remove"]')) return;
      const current = this.topic;
      if (!current) return;
      this.hide();
      callVoid(() => this.provider.restoreTopic(current.sessionId));
      this.onRestored?.(current.sessionId);
    });
  }

  get activeSessionId(): string | null {
    return this.topic?.sessionId ?? null;
  }

  showUnsaved(): void {
    this.hide();
    this.el.setAttribute('role', 'alert');
    this.el.classList.add('dt2-error');
    this.el.dataset.dt2Unsaved = '';
    this.el.textContent = this.copy.removing.unsaved;
    this.host.appendChild(this.el);
    this.timer = window.setTimeout(() => this.hide(), UNDO_SHOWN_MS);
  }

  show(topic: StudyTopic): void {
    this.el.setAttribute('role', 'status');
    this.el.classList.remove('dt2-error');
    delete this.el.dataset.dt2Unsaved;
    this.clearTimer();
    this.topic = topic;
    const doc = this.doc;
    const icon = this.design.createIcon(doc, 'trash', 16);
    const textSpan = make(doc, 'span');
    textSpan.appendChild(this.design.createLine(doc, this.copy.removing.done(topic.title)));
    const undo = make(doc, 'button', 'dt2-btn-link', this.copy.removing.undo);
    undo.type = 'button';
    undo.dataset.dt2Action = 'undo-remove';
    this.el.replaceChildren(icon, textSpan, undo);
    if (this.el.parentElement !== this.host) this.host.appendChild(this.el);
    this.timer = window.setTimeout(() => {
      this.timer = null;
      this.hide();
    }, UNDO_SHOWN_MS);
  }

  hide(): void {
    this.clearTimer();
    this.topic = null;
    this.el.remove();
  }

  private clearTimer(): void {
    if (this.timer !== null) {
      window.clearTimeout(this.timer);
      this.timer = null;
    }
  }
}

export interface ShelfOptions {
  readonly doc: Document;
  readonly design: DesignKit;
  readonly provider: HomeDataProvider;
  readonly locale: 'zh' | 'en';
  readonly topics?: readonly StudyTopic[];
  readonly now?: () => Date;
  readonly onTopicsChange?: (topics: readonly StudyTopic[]) => void;
  readonly onRemoved?: (topic: StudyTopic) => void;
  readonly onRestored?: (sessionId: string) => void;
  readonly onDismissRemoved?: () => void;
  readonly onUnsaved?: () => void;
}

export class Shelf extends Component {
  readonly el: HTMLElement;

  private readonly doc: Document;
  private readonly design: DesignKit;
  private readonly provider: HomeDataProvider;
  private readonly locale: 'zh' | 'en';
  private readonly copy: StudyCopy;
  private readonly nowFn: () => Date;
  private readonly callbacks: Pick<ShelfOptions, 'onTopicsChange' | 'onRemoved' | 'onRestored' | 'onDismissRemoved' | 'onUnsaved'>;

  private topics: readonly StudyTopic[];
  private chosen: ShelfKind | undefined;
  private query = '';
  private disposed = false;
  private readonly expanded = new Set<string>();
  private lastGroups: readonly ShelfGroup[] = [];
  private resultNodes: HTMLElement[] = [];
  private readonly topicByRow = new WeakMap<Element, StudyTopic>();
  private readonly chipButtons = new Map<ShelfKind, HTMLButtonElement>();
  private chipSignature = '';

  private readonly headerEl: HTMLElement;
  private readonly kindsEl: HTMLElement;
  private readonly searchLabel: HTMLElement;
  private readonly searchInput: HTMLInputElement;
  private readonly menu: TopicMenu;

  readonly actions: TopicActions = {
    arrange: (topic, change) => this.doArrange(topic, change),
    remove: (topic, forever) => this.removeTopic(topic, forever),
    dismissRemoved: () => this.callbacks.onDismissRemoved?.(),
  };

  constructor(options: ShelfOptions) {
    super();
    this.doc = options.doc;
    this.design = options.design;
    this.provider = options.provider;
    this.locale = options.locale;
    this.copy = studyText(options.locale);
    this.nowFn = options.now ?? (() => new Date());
    this.topics = options.topics ?? [];
    this.callbacks = {
      ...(options.onTopicsChange ? { onTopicsChange: options.onTopicsChange } : {}),
      ...(options.onRemoved ? { onRemoved: options.onRemoved } : {}),
      ...(options.onRestored ? { onRestored: options.onRestored } : {}),
      ...(options.onUnsaved ? { onUnsaved: options.onUnsaved } : {}),
      ...(options.onDismissRemoved ? { onDismissRemoved: options.onDismissRemoved } : {}),
    };

    this.el = make(this.doc, 'section', 'dt2-shelf');
    this.headerEl = make(this.doc, 'header', 'dt2-shelf-head');
    this.headerEl.appendChild(make(this.doc, 'h2', 'dt2-home-h', this.copy.pastHeading));
    this.kindsEl = make(this.doc, 'div', 'dt2-shelf-kinds');
    this.kindsEl.setAttribute('role', 'group');
    this.kindsEl.setAttribute('aria-label', this.copy.shelfFilter);

    this.searchLabel = make(this.doc, 'label', 'dt2-search');
    this.searchLabel.appendChild(this.design.createIcon(this.doc, 'search', 16));
    this.searchInput = make(this.doc, 'input', 'dt2-input');
    this.searchInput.type = 'search';
    this.searchInput.placeholder = this.copy.search;
    this.searchInput.setAttribute('aria-label', this.copy.search);
    this.searchLabel.appendChild(this.searchInput);

    this.el.appendChild(this.headerEl);
    this.menu = new TopicMenu(this, this.el, this.design, this.copy, this.actions, () => this.renderResults());

    this.registerDomEvent(this.el, 'click', (event) => this.handleClick(event));
    this.registerDomEvent(this.el, 'input', (event) => {
      if (event.target === this.searchInput) {
        this.query = this.searchInput.value;
        this.renderResults();
      }
    });
    this.renderHeader();
    this.renderResults();
  }

  override onunload(): void {
    this.disposed = true;
    super.onunload();
  }

  setTopics(topics: readonly StudyTopic[]): void {
    this.topics = topics;
    this.renderHeader();
    this.renderResults();
  }

  private listsOf(): Record<ShelfKind, readonly StudyTopic[]> {
    const here = this.topics.filter(({ deletedAt }) => !deletedAt);
    const out = here.filter(({ away }) => !away);
    return {
      all: out,
      open: out.filter((topic) => !isDone(topic)),
      done: out.filter(isDone),
      away: here.filter(({ away }) => away),
      gone: this.topics.filter(({ deletedAt }) => deletedAt),
    };
  }

  private visibleState(): { here: readonly StudyTopic[]; lists: Record<ShelfKind, readonly StudyTopic[]>; kinds: ShelfKind[]; shown: ShelfKind } {
    const here = this.topics.filter(({ deletedAt }) => !deletedAt);
    const out = here.filter(({ away }) => !away);
    const lists = this.listsOf();
    const kinds = KIND_ORDER.filter((kind) => kind === 'all' || (lists[kind].length > 0 && (kind === 'gone' || kind === 'away' || lists[kind].length < here.length)));
    const fallback: ShelfKind = out.length === 0 && lists.away.length > 0 ? 'away' : 'all';
    const shown: ShelfKind = this.chosen && kinds.includes(this.chosen) ? this.chosen : fallback;
    return { here, lists, kinds, shown };
  }

  private renderHeader(): void {
    const { here, lists, kinds, shown } = this.visibleState();
    const sig = kinds.join(',');
    if (sig !== this.chipSignature) {
      this.chipSignature = sig;
      this.chipButtons.clear();
      this.kindsEl.replaceChildren();
      for (const kind of kinds) {
        const btn = make(this.doc, 'button', 'dt2-kind-chip');
        btn.type = 'button';
        btn.dataset.dt2Kind = kind;
        btn.append(this.doc.createTextNode(this.copy.shelfKinds[kind]), make(this.doc, 'small', undefined, String(lists[kind].length)));
        this.kindsEl.appendChild(btn);
        this.chipButtons.set(kind, btn);
      }
    }
    for (const kind of kinds) {
      const btn = this.chipButtons.get(kind);
      const small = btn?.querySelector('small');
      if (small && small.textContent !== String(lists[kind].length)) small.textContent = String(lists[kind].length);
      btn?.setAttribute('aria-pressed', String(shown === kind));
    }

    const kindsVisible = kinds.length > 1;
    if (kindsVisible && this.kindsEl.parentElement !== this.headerEl) {
      this.headerEl.insertBefore(this.kindsEl, this.searchLabel.parentElement === this.headerEl ? this.searchLabel : null);
    } else if (!kindsVisible) {
      this.kindsEl.remove();
    }
    const searchVisible = here.length >= SEARCH_FROM || this.query !== '';
    if (searchVisible && this.searchLabel.parentElement !== this.headerEl) this.headerEl.appendChild(this.searchLabel);
    else if (!searchVisible) this.searchLabel.remove();

    setAttr(this.el, 'data-dt2-shelf', shown);
  }

  private renderResults(): void {
    for (const node of this.resultNodes.splice(0)) node.remove();
    const { here, lists, shown } = this.visibleState();
    setAttr(this.el, 'data-dt2-shelf', shown);

    const words = this.query.trim().toLowerCase();
    const found = lists[shown].filter((topic) => nameOf(topic).toLowerCase().includes(words));
    const nodes: HTMLElement[] = [];
    if (shown === 'gone') nodes.push(make(this.doc, 'p', 'dt2-muted dt2-shelf-note', this.copy.removing.binNote));
    if (found.length === 0) {
      const msg = words ? this.copy.notFound(this.query.trim()) : here.length === 0 ? this.copy.removing.empty : this.copy.allAway;
      nodes.push(make(this.doc, 'p', 'dt2-muted', msg));
    } else {
      const groups = groupsOf(found, (title) => this.design.subjectOf(title));
      this.lastGroups = groups;
      const wrap = make(this.doc, 'div', 'dt2-binders');
      for (const group of groups) wrap.appendChild(this.buildBinder(group));
      nodes.push(wrap);
    }
    this.el.append(...nodes);
    this.resultNodes = nodes;
  }

  private buildBinder(group: ShelfGroup): HTMLElement {
    const article = make(this.doc, 'article', 'dt2-binder');
    article.setAttribute('data-dt2-subject', group.key);
    const head = make(this.doc, 'header');
    head.appendChild(make(this.doc, 'h3', undefined, group.key === 'pinned' ? this.copy.pinned : this.copy.subjects[group.key]));
    if (group.topics.length > 1) head.appendChild(make(this.doc, 'small', undefined, this.copy.topicCount(group.topics.length)));

    const all = this.expanded.has(group.key);
    const rows = all || group.topics.length <= ROWS + 1 ? group.topics : group.topics.slice(0, ROWS);
    const ul = make(this.doc, 'ul');
    for (const topic of rows) {
      ul.appendChild(topic.deletedAt ? this.buildGoneLi(topic) : this.buildRowLi(topic));
    }
    article.append(this.design.createCover(this.doc, nameOf(group.topics[0]!)), head, ul);
    if (rows.length < group.topics.length) {
      const more = make(this.doc, 'button', 'dt2-btn dt2-btn-quiet dt2-binder-all');
      more.type = 'button';
      more.append(this.design.createIcon(this.doc, 'down', 16), this.doc.createTextNode(this.copy.showMore(group.topics.length - rows.length)));
      article.appendChild(more);
    }
    return article;
  }

  private buildRowLi(topic: StudyTopic): HTMLLIElement {
    const li = make(this.doc, 'li', 'dt2-topic');
    this.topicByRow.set(li, topic);
    if (isDone(topic)) li.setAttribute('data-done', '');

    const input = this.menu.renameInput(topic);
    if (input) {
      li.appendChild(input);
      return li;
    }

    const { course } = topic;
    const openBtn = make(this.doc, 'button', 'dt2-topic-open');
    openBtn.type = 'button';
    openBtn.setAttribute('data-dt2-topic', topic.sessionId);
    openBtn.appendChild(this.design.createIcon(this.doc, isDone(topic) ? 'check' : MODE_ICONS[topic.mode], 16));
    const titleSpan = make(this.doc, 'span', 'dt2-topic-title');
    titleSpan.appendChild(this.design.createLine(this.doc, topic.title));
    openBtn.appendChild(titleSpan);
    if (course && course.phase === 'learning' && course.total <= 40) {
      const steps = make(this.doc, 'span', 'dt2-topic-steps');
      steps.setAttribute('aria-hidden', 'true');
      for (let i = 0; i < course.total; i += 1) {
        const bar = make(this.doc, 'i');
        if (i < course.done) bar.setAttribute('data-on', '');
        steps.appendChild(bar);
      }
      openBtn.appendChild(steps);
    }
    openBtn.append(
      make(this.doc, 'span', 'dt2-topic-at', progressText(this.copy, topic)),
      (() => {
        const time = make(this.doc, 'time', undefined, whenText(this.copy, this.locale, topic.lastAt, this.nowFn()));
        time.dateTime = topic.lastAt;
        return time;
      })(),
    );

    const actions = make(this.doc, 'div', 'dt2-topic-actions');
    actions.append(renameButton(this.doc, this.design, this.copy.rename), this.menu.buildMenuBox(topic));
    li.append(openBtn, actions);
    return li;
  }

  private buildGoneLi(topic: StudyTopic): HTMLLIElement {
    const li = make(this.doc, 'li', 'dt2-topic dt2-topic-gone');
    this.topicByRow.set(li, topic);
    li.setAttribute('data-dt2-gone', topic.sessionId);
    const titleSpan = make(this.doc, 'span', 'dt2-topic-title');
    titleSpan.appendChild(this.design.createLine(this.doc, topic.title));
    const small = make(this.doc, 'small', undefined, this.copy.removing.left(Math.max(1, daysKept(topic.deletedAt ?? ''))));
    const back = make(this.doc, 'button', 'dt2-btn');
    back.type = 'button';
    back.dataset.dt2Action = 'restore';
    back.append(this.design.createIcon(this.doc, 'refresh', 16), this.doc.createTextNode(this.copy.removing.back));

    li.append(titleSpan, small, back, this.menu.buildEraseBox(topic));
    return li;
  }

  private doArrange(topic: StudyTopic, change: Arrange): void {
    const previous = this.topics;
    this.topics = this.topics.map((t) => (t.sessionId === topic.sessionId ? applyArrange(t, change) : t));
    this.renderHeader();
    this.renderResults();
    this.callbacks.onTopicsChange?.(this.topics);
    runTask(
      () => this.provider.arrangeTopic(topic.sessionId, change),
      (ok) => {
        if (ok === false) this.rollback(previous);
      },
      () => this.rollback(previous),
    );
  }

  private rollback(previous: readonly StudyTopic[]): void {
    if (this.disposed) return;
    this.callbacks.onUnsaved?.();
    this.topics = previous;
    this.renderHeader();
    this.renderResults();
    this.callbacks.onTopicsChange?.(this.topics);
  }

  private async removeTopic(topic: StudyTopic, forever: boolean): Promise<boolean> {
    const { sessionId } = topic;
    const result = await (forever ? this.provider.eraseTopic(sessionId) : this.provider.removeTopic(sessionId));
    if (this.disposed || result === false) return false;
    if (forever) {
      this.topics = this.topics.filter((t) => t.sessionId !== sessionId);
    } else {
      const deletedAt = new Date().toISOString();
      this.topics = this.topics.map((t) => t.sessionId === sessionId ? { ...t, deletedAt: t.deletedAt ?? deletedAt } : t);
    }
    this.renderHeader();
    this.renderResults();
    this.callbacks.onTopicsChange?.(this.topics);
    const removed = this.topics.find((t) => t.sessionId === sessionId);
    if (!forever && removed) this.callbacks.onRemoved?.(removed);
    return true;
  }

  /** The bin and the undo bar use the same optimistic restore and rollback. */
  restoreTopic(sessionId: string): void {
    const previous = this.topics;
    this.topics = this.topics.map((t) => (t.sessionId === sessionId ? withoutDeletedAt(t) : t));
    this.renderHeader();
    this.renderResults();
    this.callbacks.onRestored?.(sessionId);
    this.callbacks.onTopicsChange?.(this.topics);
    runTask(
      () => this.provider.restoreTopic(sessionId),
      (result) => {
        if (result === false) this.rollback(previous);
      },
      () => this.rollback(previous),
    );
  }

  private handleClick(event: MouseEvent): void {
    const target = event.target;
    if (!(target instanceof Element)) return;
    const btn = target.closest('button');
    if (!btn || !this.el.contains(btn)) return;

    const chipKind = btn.dataset.dt2Kind;
    if (chipKind !== undefined && KIND_ORDER.some((kind) => kind === chipKind)) {
      this.chosen = chipKind as ShelfKind;
      this.renderHeader();
      this.renderResults();
      return;
    }

    if (btn.classList.contains('dt2-binder-all')) {
      const article = btn.closest('article.dt2-binder');
      const key = article?.getAttribute('data-dt2-subject');
      const group = this.lastGroups.find((g) => g.key === key);
      if (group) this.expanded.add(group.key);
      this.renderResults();
      return;
    }

    const topicOpen = btn.getAttribute('data-dt2-topic');
    if (topicOpen !== null) {
      callVoid(() => this.provider.openTopic(topicOpen));
      return;
    }

    const row = btn.closest('li.dt2-topic');
    const topic = row ? this.topicByRow.get(row) : undefined;
    if (!topic) return;
    if (btn.dataset.dt2Action === 'restore') this.restoreTopic(topic.sessionId);
    else this.menu.handleClick(btn, topic);
  }
}
