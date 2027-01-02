import { Component as ObsidianComponent } from 'obsidian';

import { localDay } from '../../core/model/course/types';
import { isDone } from '../../core/model/done';
import type { RecallView } from '../../core/model/recall';
import type { Locale } from '../../core/model/schema';
import type { StudyTopic } from '../../core/model/study';
import type { DesignKit } from '../design/contracts';
import { buzzOnTap } from '../shared/press';
import { AboutBar } from './aboutBar';
import { callVoid, make, onClick, runTask } from './dom';
import type { GrindPrefill } from './intake';
import { RecallTeaser, recallTeaserVisible, Resume } from './resumeAndRecall';
import { SampleCard } from './sampleCard';
import { JustRemoved, Shelf } from './shelf';
import type { StudyCopy } from './text';
import { studyText } from './text';
import { Today, watchToday } from './today';
import type { HomeActivitySnapshot, HomeComposerSlot, HomeComposerSlotResult, HomeDataProvider } from './types';

let savedScrollTop = 0;

export interface DshHomeViewOptions {
  readonly design: DesignKit;
  readonly provider: HomeDataProvider;
  readonly composer?: HomeComposerSlot | undefined;
  readonly locale?: Locale | undefined;
  readonly version?: string | undefined;
  readonly now?: (() => Date) | undefined;
  readonly openable?: ((sessionId: string) => boolean) | undefined;
}

export class DshHomeView extends ObsidianComponent {
  readonly el: HTMLElement;

  private readonly doc: Document;
  private readonly design: DesignKit;
  private readonly provider: HomeDataProvider;
  private readonly options: DshHomeViewOptions;
  private locale: Locale;
  private copy: StudyCopy;
  private readonly nowFn: () => Date;
  private readonly openable: (sessionId: string) => boolean;
  private readonly bodyEl: HTMLElement;
  private failedEl!: HTMLElement;
  private sampleAgainBtn!: HTMLButtonElement;
  private creditEl!: HTMLElement;

  private aboutBar!: AboutBar;
  private todaySection!: Today;
  private recallSection!: RecallTeaser;
  private shelfSection!: Shelf;
  private sampleCard!: SampleCard;
  private justRemoved!: JustRemoved;
  private localized = this.addChild(new ObsidianComponent());
  private resumeSection: Resume | null = null;

  private composerHost: HTMLElement | null = null;
  private composerHandle: HomeComposerSlotResult | null = null;
  private pendingIntake: GrindPrefill | undefined;
  private composerBusy = false;
  private draftHasText = false;
  private sampled = false;

  private topics: readonly StudyTopic[] = [];
  private orderLoaded = false;
  private failed = false;
  private activity: HomeActivitySnapshot | null = null;
  private recall: RecallView | null = null;
  private disposed = false;
  private loadAbort: AbortController | null = null;
  private pending: Promise<void> = Promise.resolve();
  private planningTimer: number | null = null;

  constructor(parentEl: HTMLElement, options: DshHomeViewOptions) {
    super();
    this.options = options;
    this.doc = parentEl.ownerDocument;
    this.design = options.design;
    this.provider = options.provider;
    this.locale = options.locale ?? 'zh';
    this.copy = studyText(this.locale);
    this.nowFn = options.now ?? (() => new Date());
    this.openable = options.openable ?? (() => true);

    this.el = make(this.doc, 'div', 'dt2-home');
    this.el.setAttribute('data-dt2-root', 'home');
    this.bodyEl = make(this.doc, 'div', 'dt2-home-body');
    this.bodyEl.setAttribute('data-first', 'true');
    const spacer = make(this.doc, 'div');
    spacer.setAttribute('data-window-drag', '');
    this.el.append(spacer, this.bodyEl);
    parentEl.appendChild(this.el);

    this.buildLocalizedSections();
    this.layout();
    this.register(() => {
      this.disposed = true;
      this.loadAbort?.abort();
      savedScrollTop = this.el.scrollTop;
      this.clearPlanningTimer();
      this.composerHandle?.dispose?.();
    });
  }

  setLocale(locale: Locale): void {
    if (this.disposed || locale === this.locale) return;
    this.locale = locale;
    this.copy = studyText(locale);
    this.removeChild(this.localized);
    this.localized = this.addChild(new ObsidianComponent());
    if (this.resumeSection) this.removeChild(this.resumeSection);
    this.resumeSection = null;
    this.buildLocalizedSections();
    this.todaySection.setActivity(this.activity);
    this.shelfSection.setTopics(this.currentAll());
    if (!this.options.composer && this.composerHost) {
      this.composerHost.replaceChildren(make(this.doc, 'h2', 'dt2-home-h', this.copy.newHeading));
    }
    this.composerHandle?.refresh?.();
    this.layout();
  }

  private buildLocalizedSections(): void {
    this.aboutBar = this.localized.addChild(new AboutBar({
      doc: this.doc,
      design: this.design,
      provider: this.provider,
      locale: this.locale,
      ...(this.options.version !== undefined ? { version: this.options.version } : {}),
      now: this.nowFn(),
    }));

    this.todaySection = this.localized.addChild(new Today({
      doc: this.doc,
      design: this.design,
      locale: this.locale,
      now: this.nowFn(),
      activity: null,
    }));

    this.failedEl = make(this.doc, 'div', 'dt2-home-failed');
    this.failedEl.setAttribute('role', 'alert');
    this.failedEl.appendChild(make(this.doc, 'span', undefined, this.copy.loadFailed));
    const retryBtn = make(this.doc, 'button', 'dt2-btn', this.copy.retry);
    retryBtn.type = 'button';
    onClick(this.localized, retryBtn, () => {
      void this.refresh();
    });
    this.failedEl.appendChild(retryBtn);

    const initialRecall: RecallView = { today: localDay(this.nowFn()), cards: [], coming: [] };
    this.recallSection = this.localized.addChild(new RecallTeaser({
      doc: this.doc,
      design: this.design,
      provider: this.provider,
      locale: this.locale,
      view: initialRecall,
      openable: this.openable,
    }));

    this.shelfSection = this.localized.addChild(new Shelf({
      doc: this.doc,
      design: this.design,
      provider: this.provider,
      locale: this.locale,
      topics: [],
      now: this.nowFn,
      onTopicsChange: (topics) => {
        if (this.disposed) return;
        this.topics = topics;
        this.layout();
        this.reloadRecallQuietly();
      },
      onUnsaved: () => this.justRemoved.showUnsaved(),
      onRemoved: (topic) => this.justRemoved.show(topic),
      onRestored: (sessionId) => {
        if (this.justRemoved.activeSessionId === sessionId) this.justRemoved.hide();
      },
      onDismissRemoved: () => this.justRemoved.hide(),
    }));

    this.sampleCard = this.localized.addChild(new SampleCard({
      doc: this.doc,
      design: this.design,
      locale: this.locale,
      quiet: true,
      onOpenSample: () => callVoid(() => this.provider.openSample?.(() => this.finishSample())),
    }));

    this.sampleAgainBtn = make(this.doc, 'button', 'dt2-btn dt2-btn-quiet dt2-home-sample');
    this.sampleAgainBtn.type = 'button';
    this.sampleAgainBtn.dataset.dt2Action = 'sample';
    this.sampleAgainBtn.append(this.design.createIcon(this.doc, 'play', 16), this.doc.createTextNode(this.copy.sampleAgain));
    onClick(this.localized, this.sampleAgainBtn, () => {
      callVoid(() => this.provider.openSample?.(() => this.finishSample()));
    });

    this.creditEl = make(this.doc, 'p', 'dt2-home-credit', this.copy.artCredit);

    this.justRemoved = this.localized.addChild(new JustRemoved({
      doc: this.doc,
      design: this.design,
      locale: this.locale,
      provider: this.shelfSection,
      host: this.el,
    }));
  }

  override onload(): void {
    super.onload();
    const stopBackdrop = this.design.applyBackdrop(this.el);
    this.register(stopBackdrop);
    this.register(buzzOnTap(this.el));
    this.register(watchToday(this.doc, () => {
      this.localized.removeChild(this.todaySection);
      this.todaySection = this.localized.addChild(new Today({
        doc: this.doc, design: this.design, locale: this.locale, now: this.nowFn(), activity: this.activity,
      }));
      if (this.resumeSection) this.removeChild(this.resumeSection);
      this.resumeSection = null;
      this.layout();
      void this.refresh();
    }, this.nowFn));
    this.el.scrollTop = savedScrollTop;
    void this.refresh();
  }

  override onunload(): void {
    this.el.remove();
    super.onunload();
  }

  /** Opening Home may still be waiting for its first list of courses. Consume the latest command once. */
  prefillTopic(intake: GrindPrefill): void {
    if (this.disposed) return;
    if (!this.composerHandle) {
      this.pendingIntake = intake;
      return;
    }
    this.composerHandle.prefillTopic?.(intake);
  }

  /** Called after closing the sample through “换我说一个主题”. */
  finishSample(): void {
    if (this.disposed) return;
    this.sampled = true;
    this.layout();
    const topic = this.composerHost?.querySelector<HTMLTextAreaElement>('textarea[name="topic"], textarea');
    topic?.scrollIntoView?.({ block: 'center' });
    topic?.focus({ preventScroll: true });
  }

  refresh(): Promise<void> {
    const run = this.doRefresh().catch(() => {
      if (this.disposed) return;
      this.failed = true;
      if (!this.failedEl.isConnected) this.bodyEl.prepend(this.failedEl);
    });
    this.pending = run;
    return run;
  }

  whenIdle(): Promise<void> {
    return this.pending;
  }

  private currentAll(): readonly StudyTopic[] {
    return this.topics.filter((topic) => this.openable(topic.sessionId));
  }

  private async doRefresh(): Promise<void> {
    if (this.disposed) return;
    this.loadAbort?.abort();
    const controller = new AbortController();
    this.loadAbort = controller;
    const { signal } = controller;
    const provider = this.provider;

    const [topicsResult, activityResult, recallResult] = await Promise.allSettled([
      Promise.resolve().then(() => provider.listTopics(signal)),
      Promise.resolve().then(() => provider.loadActivity(signal)),
      Promise.resolve().then(() => provider.loadRecall(signal)),
    ]);
    if (this.disposed || signal.aborted || this.loadAbort !== controller) return;

    if (topicsResult.status === 'fulfilled') {
      this.topics = [...topicsResult.value];
      this.orderLoaded = true;
      this.failed = false;
    } else {
      this.failed = true;
    }
    if (activityResult.status === 'fulfilled') this.activity = activityResult.value;
    if (recallResult.status === 'fulfilled') this.recall = recallResult.value;

    const top = this.el.scrollTop;
    const composerExisted = this.composerHost !== null;
    this.aboutBar.refresh();
    this.todaySection.setActivity(this.activity);
    this.shelfSection.setTopics(this.currentAll());
    this.layout();
    if (composerExisted) this.composerHandle?.refresh?.();
    this.el.scrollTop = top;
  }

  private reloadRecallQuietly(): void {
    const provider = this.provider;
    runTask(
      () => provider.loadRecall(this.loadAbort?.signal ?? new AbortController().signal),
      (view) => {
        if (this.disposed || !view) return;
        this.recall = view;
        this.layout();
      },
    );
  }

  private ensureComposer(first: boolean): void {
    if (this.composerHost) return;
    const host = make(this.doc, 'section', 'dt2-home-new');
    this.composerHost = host;
    const child = this.addChild(new ObsidianComponent());
    if (this.options.composer) {
      this.composerHandle = this.options.composer(host, {
        first,
        onBusyChange: (busy) => {
          this.composerBusy = busy;
          this.layout();
        },
        onDraftChange: (hasText) => {
          this.draftHasText = hasText;
          this.layout();
        },
        component: child,
      });
    } else {
      host.appendChild(make(this.doc, 'h2', 'dt2-home-h', this.copy.newHeading));
    }
  }

  private layout(): void {
    const all = this.currentAll();
    const known = all.filter(({ deletedAt }) => !deletedAt);
    const out = known.filter(({ away }) => !away);
    const latest = out.find((topic) => !isDone(topic)) ?? out[0];
    const first = out.length === 0;
    const settled = this.orderLoaded || this.failed;
    if (settled) {
      this.ensureComposer(first);
      this.composerHandle?.setFirst?.(first);
    }

    this.bodyEl.setAttribute('data-first', String(first));
    const nodes: HTMLElement[] = [this.aboutBar.el];
    const openDialog = this.aboutBar.openDialogElement;
    if (openDialog) nodes.push(openDialog);
    if (first && this.composerHost) this.todaySection.insertComposer(this.composerHost);
    if (settled && known.length === 0 && !this.sampled) nodes.push(this.sampleCard.el);
    if (settled) nodes.push(this.todaySection.el);
    if (this.failed) nodes.push(this.failedEl);

    if (this.resumeSection && this.resumeSection.sessionId !== latest?.sessionId) {
      this.removeChild(this.resumeSection);
      this.resumeSection = null;
    }
    if (latest) {
      const quiet = this.composerBusy || this.draftHasText;
      if (!this.resumeSection) {
        this.resumeSection = this.addChild(new Resume({
          doc: this.doc,
          design: this.design,
          provider: this.provider,
          locale: this.locale,
          topic: latest,
          actions: this.shelfSection.actions,
          quiet,
          now: this.nowFn(),
        }));
      } else {
        this.resumeSection.update(latest, quiet);
      }
      nodes.push(this.resumeSection.el);
    }

    if (this.recall && recallTeaserVisible(this.recall, this.openable)) {
      this.recallSection.setView(this.recall, this.openable);
      nodes.push(this.recallSection.el);
    }

    if (!first && this.composerHost) nodes.push(this.composerHost);

    const shouldShelf = known.length > 1 || known.some(({ course, away }) => away || !course) || all.length > known.length;
    if (shouldShelf) nodes.push(this.shelfSection.el);
    if (latest || this.sampled) nodes.push(this.sampleAgainBtn);
    nodes.push(this.creditEl);
    this.syncBodyChildren(nodes);
    if (this.pendingIntake && this.composerHandle) {
      const intake = this.pendingIntake;
      this.pendingIntake = undefined;
      this.prefillTopic(intake);
    }

    const planning = out.some(({ course }) => course?.phase === 'planning');
    if (planning && this.planningTimer === null && !this.disposed) {
      this.planningTimer = window.setInterval(() => {
        void this.refresh();
      }, 4000);
      this.registerInterval(this.planningTimer);
    } else if (!planning) {
      this.clearPlanningTimer();
    }
  }

  private syncBodyChildren(nodes: readonly HTMLElement[]): void {
    const keep = new Set<Node>(nodes);
    for (const child of Array.from(this.bodyEl.childNodes)) {
      if (!keep.has(child)) child.remove();
    }
    let cursor: ChildNode | null = this.bodyEl.firstChild;
    for (const node of nodes) {
      if (node === cursor) {
        cursor = cursor.nextSibling;
        continue;
      }
      this.bodyEl.insertBefore(node, cursor);
    }
  }

  private clearPlanningTimer(): void {
    if (this.planningTimer !== null) {
      window.clearInterval(this.planningTimer);
      this.planningTimer = null;
    }
  }
}

export function createDshHomeView(parentEl: HTMLElement, options: DshHomeViewOptions): DshHomeView {
  return new DshHomeView(parentEl, options);
}
