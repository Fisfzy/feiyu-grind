import { Component } from 'obsidian';

import type { Locale } from '../../core/model/schema';
import type { DesignKit } from '../design/contracts';
import { make, onClick } from './dom';
import type { StudyCopy } from './text';
import { studyText } from './text';

interface PreviewFrame {
  readonly say: string;
  readonly board: readonly string[];
}

const FRAMES: Record<Locale, readonly PreviewFrame[]> = {
  zh: [
    { say: '刚学完那一阵忘得最快，后面就慢下来了。', board: ['学过的东西，去哪了？', '- 今天记住 100 个单词 / 之后一次也不复习', '还记得几个 · 曲线陡降'] },
    { say: '看这里，不到一天，就忘掉了一大截。', board: ['学过的东西，去哪了？', '记忆曲线：第 1 天就掉到谷底附近', '掉得最快'] },
    { say: '要是隔几天就考自己一次，这条线会掉得慢很多。', board: ['学过的东西，去哪了？', '记忆曲线 + 隔几天考自己一次（下降变缓）'] },
    { say: '所以光听还不够，听完还得考一考。', board: ['听讲 → 考一考 → 补上', '三环学习回路'] },
    { say: '哪里不明白，就点「圈一下」，把它圈出来。也可以点「举手提问」打字问。', board: ['上课的时候', '圈一下 · 指出没听懂的地方', '举手提问 · 停下来问导师'] },
    { say: '自己想起来一遍，比再看一遍记得牢。', board: ['正式上课是这样走的', '答几道题，导师照着排课', '边画边讲，课后小测，隔几天再回顾'] },
  ],
  en: [
    { say: 'Most of the forgetting happens right after you learn. Then it slows down.', board: ['Where does it all go?', '- 100 words today, never reviewed', 'Words you still know · steep drop'] },
    { say: 'Look here. Less than a day later, a good part is already gone.', board: ['Where does it all go?', 'Memory curve drops most on day 1', 'Fastest drop'] },
    { say: 'If you quiz yourself every few days, it drops much more slowly.', board: ['Where does it all go?', 'Memory curve + quiz every few days (flatter)'] },
    { say: 'So listening is not enough. You also need a quick quiz.', board: ['Listen → Quiz → Fix', 'The three-step loop'] },
    { say: 'Circle anything unclear or press Raise hand to type a question.', board: ['During a lesson', 'Circle it to point to something', 'Raise hand to pause and ask'] },
    { say: 'Recalling it yourself sticks better than reading it again.', board: ['How a real lesson goes', 'Your answers shape the plan', 'Watch, take a short quiz and review it days later'] },
  ],
};

const LOOPS = 3;
const DEFAULT_STEP_MS = 2600;

export interface SampleCardOptions {
  readonly doc: Document;
  readonly design: DesignKit;
  readonly locale: Locale;
  readonly onOpenSample: () => void;
  readonly quiet?: boolean | undefined;
  readonly stepMs?: number | undefined;
}

export class SampleCard extends Component {
  readonly el: HTMLElement;

  private readonly design: DesignKit;
  private readonly frames: readonly PreviewFrame[];
  private readonly stepMs: number;
  private readonly boardHost: HTMLElement;
  private readonly sayHost: HTMLElement;
  private readonly copy: StudyCopy;
  private stepIndex = 0;
  private loop = 1;
  private timer: number | null = null;

  constructor(options: SampleCardOptions) {
    super();
    const { doc, design, locale } = options;
    this.design = design;
    this.frames = FRAMES[locale];
    this.stepMs = options.stepMs ?? DEFAULT_STEP_MS;
    this.copy = studyText(locale);

    this.el = make(doc, 'section', 'dt2-sample');
    const peek = make(doc, 'div', 'dt2-peek');
    peek.setAttribute('aria-hidden', 'true');
    const wbRoot = make(doc, 'div', 'dt2-wb-root');
    const board = make(doc, 'div', 'dt2-wb-board');
    this.boardHost = make(doc, 'div', 'dt2-wb-sheet');
    board.appendChild(this.boardHost);
    wbRoot.appendChild(board);
    this.sayHost = make(doc, 'p', 'dt2-peek-say');
    peek.append(wbRoot, this.sayHost);
    onClick(this, peek, () => options.onOpenSample());

    const body = make(doc, 'div', 'dt2-sample-body');
    const btn = make(doc, 'button', options.quiet ?? false ? 'dt2-btn dt2-btn-lg' : 'dt2-btn dt2-btn-accent dt2-btn-lg');
    btn.type = 'button';
    btn.dataset.dt2Action = 'sample';
    btn.append(design.createIcon(doc, 'play'), doc.createTextNode(this.copy.samplePlay));
    onClick(this, btn, () => options.onOpenSample());
    body.append(
      make(doc, 'h2', 'dt2-sample-title', this.copy.sampleTitle),
      make(doc, 'p', 'dt2-muted', this.copy.sampleHint),
      btn,
    );
    this.el.append(peek, body);

    this.register(() => this.clearTimer());
    this.renderFrame();

    const view = doc.defaultView;
    let still = false;
    if (view && typeof view.matchMedia === 'function') {
      try {
        still = view.matchMedia('(prefers-reduced-motion: reduce)').matches;
      } catch {
        still = false;
      }
    }
    if (still) {
      this.stepIndex = this.frames.length - 1;
      this.renderFrame();
    } else {
      this.scheduleNext();
    }
  }

  override onunload(): void {
    this.clearTimer();
    super.onunload();
  }

  setStep(index: number): void {
    this.stepIndex = Math.max(0, Math.min(this.frames.length - 1, index));
    this.renderFrame();
  }

  private scheduleNext(): void {
    this.clearTimer();
    this.timer = window.setTimeout(() => {
      this.timer = null;
      if (this.stepIndex < this.frames.length - 1) {
        this.stepIndex += 1;
      } else if (this.loop < LOOPS) {
        this.loop += 1;
        this.stepIndex = 0;
      } else {
        return;
      }
      this.renderFrame();
      this.scheduleNext();
    }, this.stepMs);
  }

  private clearTimer(): void {
    if (this.timer !== null) {
      window.clearTimeout(this.timer);
      this.timer = null;
    }
  }

  private renderFrame(): void {
    const doc = this.el.ownerDocument;
    const frame = this.frames[this.stepIndex]!;
    const wrap = make(doc, 'div');
    wrap.setAttribute('data-peek-step', String(this.stepIndex));
    for (const line of frame.board) {
      const item = make(doc, 'p');
      item.appendChild(this.design.createLine(doc, line));
      wrap.appendChild(item);
    }
    this.boardHost.replaceChildren(wrap);

    this.sayHost.replaceChildren();
    const face = this.design.createTutorFace(doc, { mood: 'talk', size: 24 });
    if (face) this.sayHost.appendChild(face);
    const cap = make(doc, 'span');
    cap.appendChild(this.design.createLine(doc, frame.say));
    this.sayHost.appendChild(cap);
  }
}
