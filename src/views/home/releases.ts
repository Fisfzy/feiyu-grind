import { Component } from 'obsidian';

import type { Locale } from '../../core/model/schema';
import type { DesignKit } from '../design/contracts';
import { make, onClick, setAttr } from './dom';
import type { StudyCopy } from './text';
import { studyText } from './text';

export interface Release {
  readonly name: string;
  readonly on: string;
  readonly line: 0 | 1 | 2 | 3;
  readonly zh: string;
  readonly en: string;
}

/** 照官方更新日志一条条抄的日期：https://api-docs.deepseek.com/zh-cn/updates （2026-12-24 核对）。最新的放最前面。 */
export const RELEASES: readonly Release[] = [
  { name: 'V4.1-Flash-1214', on: '2026-12-14', line: 0, zh: '英伟达显卡和昇腾一起训练，更会自己操作电脑', en: 'Trained on NVIDIA and Ascend chips together; better at using a computer by itself' },
  { name: 'V4.1-Flash-1017', on: '2026-10-17', line: 0, zh: '做事更快，话更短，花的钱也更少', en: 'Quicker, shorter and cheaper to run' },
  { name: 'V4.1-Flash', on: '2026-09-10', line: 0, zh: '全新结构里最小的一个，天生就会看图', en: 'The smallest of a new architecture, and it sees images natively' },
  { name: 'V4-Flash-Vision-Exp', on: '2026-08-21', line: 0, zh: '一个会看图的实验模型', en: 'An experimental model that can see' },
  { name: 'V4-Pro', on: '2026-08-13', line: 0, zh: '正式版来了，自己动手做事的能力大涨', en: 'The final release, far better at getting things done by itself' },
  { name: 'V4-Flash', on: '2026-07-31', line: 0, zh: '正式版开始公测，结构没变，重新练了一遍', en: 'The final release in public beta: same architecture, trained again' },
  { name: 'V4', on: '2026-04-24', line: 0, zh: 'V4-Pro 和 V4-Flash 一起登场', en: 'V4-Pro and V4-Flash arrive together' },
  { name: 'V3.2', on: '2025-12-01', line: 2, zh: '同一天还有只会深度思考的 V3.2-Speciale', en: 'Came with V3.2-Speciale, which only thinks deeply' },
  { name: 'V3.2-Exp', on: '2025-09-29', line: 2, zh: 'V3.2 的实验版，先拿出来给大家试', en: 'An experimental step towards V3.2' },
  { name: 'V3.1-Terminus', on: '2025-09-22', line: 2, zh: '改掉了中英文混着说的毛病', en: 'Fewer replies that mix Chinese and English' },
  { name: 'V3.1', on: '2025-08-21', line: 2, zh: '一个模型，可以先想再答，也可以直接答', en: 'One model that can think first or answer right away' },
  { name: 'R1-0528', on: '2025-05-28', line: 3, zh: '推理更强，瞎编的更少', en: 'Stronger reasoning, fewer made-up answers' },
  { name: 'V3-0324', on: '2025-03-24', line: 2, zh: '网页写得更好看，中文文章也更好', en: 'Better-looking web pages and better Chinese writing' },
  { name: 'R1', on: '2025-01-20', line: 3, zh: '会先想清楚、再回答的推理模型', en: 'A reasoning model that thinks before it answers' },
  { name: 'V3', on: '2024-12-26', line: 2, zh: '聊天模型换代，从 V2.5 到 V3', en: 'The chat model moves on from V2.5' },
  { name: 'V2.5-1210', on: '2024-12-10', line: 1, zh: '数学、代码和中文写作都有进步', en: 'Better at math, code and Chinese writing' },
  { name: 'V2.5', on: '2024-09-05', line: 1, zh: '聊天的和写代码的，两个模型合成了一个', en: 'The chat model and the code model become one' },
  { name: 'Coder-V2-0724', on: '2024-07-24', line: 1, zh: '写代码的那个又更新了一版', en: 'Another update for the code model' },
  { name: 'V2-0628', on: '2024-06-28', line: 1, zh: '推理更好，也更会扮演角色', en: 'Better reasoning, and better at playing a role' },
  { name: 'Coder-V2-0614', on: '2024-06-14', line: 1, zh: '写代码、看代码、补代码都更强', en: 'Better at writing, reading and completing code' },
  { name: 'V2-0517', on: '2024-05-17', line: 1, zh: '更听得懂要求，JSON 也写得更对', en: 'Follows instructions better and writes cleaner JSON' },
];

const DAY_MS = 86_400_000;
/** 日期之间差几天，按日历算，不看钟点。 */
export const serial = (date: string): number => Math.round(Date.parse(`${date}T00:00:00Z`) / DAY_MS);

export interface ReleasesOptions {
  readonly doc: Document;
  readonly design: DesignKit;
  readonly locale: Locale;
  readonly today: string;
}

export class Releases extends Component {
  readonly el: HTMLElement;

  private readonly locale: Locale;
  private readonly today: string;
  private readonly copy: StudyCopy;
  private readonly list: readonly Release[];
  private readonly card: HTMLElement;
  private readonly olderBtn: HTMLButtonElement;
  private readonly newerBtn: HTMLButtonElement;
  private readonly slider: HTMLElement;
  private readonly dots: HTMLElement[] = [];
  private at = 0;
  private from = 0;

  constructor(options: ReleasesOptions) {
    super();
    const { doc, design, locale, today } = options;
    this.locale = locale;
    this.today = today;
    this.copy = studyText(locale);
    const known = RELEASES.filter(({ on }) => on <= today);
    this.list = known.length > 0 ? known : RELEASES.slice(-1);

    this.el = make(doc, 'section', 'dt2-releases', undefined);
    this.el.setAttribute('aria-label', this.copy.models);
    this.card = make(doc, 'div', 'dt2-release');
    this.card.setAttribute('aria-live', 'polite');
    this.el.appendChild(this.card);

    const bar = make(doc, 'div', 'dt2-release-bar');
    this.olderBtn = make(doc, 'button', 'dt2-btn dt2-btn-quiet dt2-btn-icon');
    this.olderBtn.type = 'button';
    this.olderBtn.dataset.dt2Action = 'older-model';
    this.olderBtn.setAttribute('aria-label', this.copy.olderModel);
    this.olderBtn.title = this.copy.olderModel;
    this.olderBtn.appendChild(design.createIcon(doc, 'back'));

    this.slider = make(doc, 'div', 'dt2-release-line');
    this.slider.setAttribute('role', 'slider');
    this.slider.tabIndex = 0;
    this.slider.setAttribute('aria-label', this.copy.models);
    this.slider.setAttribute('aria-valuemin', '1');
    this.slider.setAttribute('aria-valuemax', String(this.list.length));

    this.newerBtn = make(doc, 'button', 'dt2-btn dt2-btn-quiet dt2-btn-icon');
    this.newerBtn.type = 'button';
    this.newerBtn.dataset.dt2Action = 'newer-model';
    this.newerBtn.setAttribute('aria-label', this.copy.newerModel);
    this.newerBtn.title = this.copy.newerModel;
    this.newerBtn.appendChild(design.createIcon(doc, 'forward'));

    const start = serial(this.list[this.list.length - 1]!.on) - 24;
    const end = Math.max(serial(today), serial(this.list[0]!.on));
    const place = (day: string): string => `${((serial(day) - start) / (end - start)) * 100}%`;
    const years = [...new Set(this.list.map(({ on }) => on.slice(0, 4)))].filter((year) => serial(`${year}-01-01`) > start);
    for (const year of years) {
      const label = make(doc, 'span', 'dt2-release-year', year);
      label.style.setProperty('left', place(`${year}-01-01`));
      this.slider.appendChild(label);
    }
    this.list.forEach(({ name, on, line }, i) => {
      const dot = make(doc, 'i', `dt2-line-${line}`);
      dot.title = name;
      dot.style.setProperty('left', place(on));
      onClick(this, dot, () => this.go(i));
      this.slider.appendChild(dot);
      this.dots.push(dot);
    });

    bar.append(this.olderBtn, this.slider, this.newerBtn);
    this.el.appendChild(bar);

    onClick(this, this.olderBtn, () => this.go(this.at + 1));
    onClick(this, this.newerBtn, () => this.go(this.at - 1));
    this.registerDomEvent(this.slider, 'keydown', (event) => {
      let to: number;
      if (event.key === 'ArrowLeft') to = this.at + 1;
      else if (event.key === 'ArrowRight') to = this.at - 1;
      else if (event.key === 'Home') to = this.list.length - 1;
      else if (event.key === 'End') to = 0;
      else return;
      event.preventDefault();
      this.go(to);
    });

    this.renderState();
  }

  get currentIndex(): number {
    return this.at;
  }

  go(to: number): void {
    if (to < 0 || to >= this.list.length || to === this.at) return;
    this.from = this.at;
    this.at = to;
    this.renderState();
  }

  private renderState(): void {
    const doc = this.el.ownerDocument;
    const now = this.list[Math.min(this.at, this.list.length - 1)]!;
    const before = this.list[this.at + 1];
    this.el.className = `dt2-releases dt2-line-${now.line}`;
    const way = this.at > this.from ? 'older' : this.at < this.from ? 'newer' : undefined;
    setAttr(this.card, 'data-way', way);

    const nameCol = make(doc, 'div', 'dt2-release-name');
    nameCol.append(
      make(doc, 'p', undefined, this.copy.models),
      make(doc, 'h2', undefined, now.name),
      make(doc, 'p', undefined, now[this.locale]),
    );
    const ageCol = make(doc, 'div', 'dt2-release-age');
    const big = make(doc, 'p', 'dt2-today-big');
    big.append(doc.createTextNode(String(Math.max(0, serial(this.today) - serial(now.on)))));
    big.appendChild(make(doc, 'small', undefined, this.copy.daysAgoUnit));
    const date = new Date(`${now.on}T00:00`).toLocaleDateString(this.locale === 'zh' ? 'zh-CN' : 'en', { year: 'numeric', month: 'long', day: 'numeric' });
    ageCol.append(
      big,
      make(doc, 'p', undefined, this.copy.releasedOn(date)),
      make(doc, 'p', undefined, before ? this.copy.releaseGap(serial(now.on) - serial(before.on)) : this.copy.releaseFirst),
    );
    this.card.replaceChildren(nameCol, ageCol);

    this.olderBtn.disabled = this.at >= this.list.length - 1;
    this.newerBtn.disabled = this.at === 0;
    this.slider.setAttribute('aria-valuenow', String(this.list.length - this.at));
    this.slider.setAttribute('aria-valuetext', `${now.name}, ${date}`);
    this.dots.forEach((dot, i) => setAttr(dot, 'data-now', i === this.at ? '' : undefined));
  }
}
