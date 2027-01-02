import type { App } from 'obsidian';
import { Component } from 'obsidian';

import type { GrindController } from '../../contracts/controller';
import { toGrindError } from '../../contracts/errors';
import type { GrindEventBus } from '../../contracts/events';
import type { CourseId } from '../../contracts/ids';
import { courseLessonKey } from '../../contracts/ids';
import type { LectureClassroom } from '../../core/lecture/classroom';
import { lessonSheetMarkdown, notesOf, sharedOf } from '../../core/lecture/exportData';
import type { PictureLibrary } from '../../core/lecture/pictures';
import { inviteOf, verdictText } from '../../core/model/lecture/guess';
import type { Jot, JotChange } from '../../core/model/lecture/jots';
import type { JotColor } from '../../core/model/lecture/jots-limits';
import { withJots } from '../../core/model/lecture/jots-limits';
import { JOT_COLORS } from '../../core/model/lecture/jots-limits';
import { scaleOf } from '../../core/model/lecture/physics/prediction';
import { modelOf, settings } from '../../core/model/lecture/physics/registry';
import { aloudOf } from '../../core/model/lecture/said';
import { englishOf, sheetOf } from '../../core/model/lecture/sheet';
import { drawingMs, speechMs } from '../../core/model/lecture/timing';
import type {
  Circled, LectureView, LessonSheet, Locale, Picture, Revise, SavedNotes, SharedLesson, ToldLine,
} from '../../core/model/lecture/types';
import { boardKey, stepKey } from '../../core/model/lecture/types';
import { chosenVoice, listVoices, type RemoteStatus } from '../../core/voice/playback';
import type { Voice } from '../../whiteboard';
import {
  createLocalVoice,
  defaultGuessFor, FIGURES, focusOf, foldBoard, guessIsValid, LecturePlayer, pictureOf,
  prefetchVoice, prewarmVoice, silentVoice,
} from '../../whiteboard';
import { deskOf } from '../../whiteboard/desk';
import { type PlaybackCursor, resumeCursor } from '../../whiteboard/playing';
import { wakeVoice, warmVoices } from '../../whiteboard/voice';
import type { DesignIconName } from '../design/contracts';
import { applyBackdrop, createGlassSwitch, setGlass } from '../design/glass';
import { createIcon } from '../design/icons';
import { createPlainSwitch, subscribePlain } from '../design/plain';
import { createTutorFace, createTutorReaction } from '../design/tutor';
import type { I18n } from '../shared/i18n';
import type { RouteRenderer, ShellRouteContext } from '../shell/types';
import { troubleMessageForKey } from '../voice/copy';
import { alongside, answerDrawing } from './chalk/answered';
import { highlightCircled } from './circle';
import type { AskFollowMove, AskState } from './followup';
import { registerBoardMessages } from './i18n';
import type { JotTool } from './jots';
import { anchorJot, canPan, dotsToPolyline, JOT_FONT_SIZE, JOT_LINE_HEIGHT, JotHistory, jotHits, jotId, JotSaver, moveJot, REF_JOT_WIDTH, sheetJot } from './jots';
import { renderNotesPanel, renderRetellPanel } from './panels';
import type { LessonExportRequest, WhiteboardIntegrationPorts, WhiteboardQuestion } from './ports';
import {
  type BoardSize, CMU, EFFORTS, familyOf, localFonts, playbackPrefs, savePlaybackPrefs,
  SIZE_PX, SIZES, SYSTEM, TRYING, type Trying, UI_RATES,
} from './prefs';
import type { LabLocalState } from './render';
import { renderDesk, renderGroup, renderInlineMath } from './render';
import { attachSymbolPad } from './symbols';
import { AskCover } from './views/ask-cover';
import { earlierOf } from './views/earlier';
import { attachFastForward } from './views/fast';
import { attachKeepClear } from './views/keep-clear';
import type { DocumentFocus } from './views/page';
import { renderPauses } from './views/pauses';
import { CircleStroke, renderRings } from './views/pen';
import { kindsIn, splitting } from './views/piles';
import { attachQuote, selectedQuote } from './views/quote';
import { Glossary } from './views/terms';

const WAIT_TIMEOUT_MS = 30_000;
const SVG_NS = 'http://www.w3.org/2000/svg';
const JOT_COLOR_VALUES: Record<JotColor, string> = {
  ink: 'var(--text-normal)',
  blue: '#3b82f6',
  red: '#dc4c4c',
  green: '#2f9e62',
  amber: '#d99a17',
};

export interface WhiteboardViewOptions {
  readonly parentEl: HTMLElement;
  readonly onBack?: () => void;
  readonly app?: App | undefined;
  readonly courseId: CourseId;
  readonly lessonId: string;
  readonly classroom: LectureClassroom;
  readonly i18n: I18n;
  readonly events?: GrindEventBus | undefined;
  readonly controller?: GrindController | undefined;
  readonly voice?: Voice | undefined;
  readonly pictures?: Pick<PictureLibrary, 'read'> | undefined;
  readonly integrations?: WhiteboardIntegrationPorts | undefined;
  readonly glass?: boolean | undefined;
  readonly autoPlay?: boolean | undefined;
  readonly offerGuesses?: boolean | undefined;
  readonly points?: readonly string[] | undefined;
  readonly locale?: Locale | undefined;
}

interface ActiveDrag {
  kind: 'circle' | 'stroke' | 'erase' | 'move';
  lastRefX: number;
  lastRefY: number;
  beforeJots: Jot[];
  dropIds: Set<string>;
  points: number[];
  strokeKind?: 'pen' | 'mark';
  moving?: Jot;
  movingId?: string;
  stroke?: CircleStroke;
}

export class WhiteboardClassroomView extends Component {
  readonly player: LecturePlayer;
  readonly sessionKey: string;
  el!: HTMLDivElement;
  view: LectureView | undefined;
  jots: Jot[] = [];

  private statusEl!: HTMLDivElement;
  private captionEl!: HTMLDivElement;
  private dockEl!: HTMLDivElement;
  private penBarEl!: HTMLDivElement;
  private askBarEl!: HTMLDivElement;
  private askCover!: AskCover;
  private initialPrefs = playbackPrefs();
  private closedBook = this.initialPrefs.closedBook;
  private font = this.initialPrefs.font;
  private boardSize: BoardSize = this.initialPrefs.size;
  private soundOn = this.initialPrefs.sound;
  private selfRead = this.initialPrefs.read;
  private trying: Trying = this.initialPrefs.trying;
  private voiceFailed = false;
  private splitWide = false;
  private previewStop: (() => void) | undefined;
  private voiceSelectEl: HTMLSelectElement | null = null;
  private syncListenSeg: (() => void) | undefined;
  private syncPaceSeg: (() => void) | undefined;
  private syncTryingSeg: (() => void) | undefined;
  private syncSizeSeg: (() => void) | undefined;
  private syncRates: (() => void) | undefined;
  private wbRootEl!: HTMLDivElement;
  private circleBarEl!: HTMLDivElement;
  private correctBarEl!: HTMLDivElement;
  private guessHostEl!: HTMLDivElement;
  private sheetWrapEl!: HTMLDivElement;
  private sheetEl!: HTMLDivElement;
  private groupsHostEl!: HTMLDivElement;
  private jotsSvg!: SVGSVGElement;
  private penCanvas!: HTMLCanvasElement;
  private notesHostEl!: HTMLDivElement;
  private retellHostEl!: HTMLDivElement;
  private exportOutputEl: HTMLDivElement | null = null;

  private playButton!: HTMLButtonElement;
  private titleEl!: HTMLDivElement;
  private stepsEl!: HTMLDivElement;
  private countEl!: HTMLDivElement;
  private sayEl!: HTMLDivElement;
  private popEl!: HTMLDivElement;
  private tuneButton!: HTMLButtonElement;
  private jotButton!: HTMLButtonElement;
  private handButton!: HTMLButtonElement;
  private retellButton!: HTMLButtonElement;
  private notesButton!: HTMLButtonElement;
  private askInput!: HTMLTextAreaElement;
  private glossary!: Glossary;
  private effort = this.initialPrefs.effort;
  private effortSelect!: HTMLSelectElement;
  private quick?: HTMLElement;
  private changingPace = false;
  private usualRate?: () => number | undefined;
  private jotTextInput: HTMLInputElement | null = null;

  private boardScope: Component | null = null;
  private panelScope: Component | null = null;
  private guessScope: Component | null = null;
  private readonly history = new JotHistory();
  private readonly saver = new JotSaver(change => this.options.classroom.applyJots(this.sessionKey, change));
  private jotTimer: number | undefined;
  private pan: { x: number; y: number; top: number; left: number; pointer: number } | null = null;
  private ticker: number | undefined;
  private statusTimer: number | undefined;

  private penTool: JotTool = 'none';
  private jotColor: JotColor = 'ink';
  private jotTextValue = '';
  private circleMode = false;
  private circlePaused = false;
  private updateQuote?: () => void;
  private circled: Circled | null = null;
  private correctTarget: string | null = null;
  private notesOpen = false;
  private retellOpen = false;
  private retellCovered = false;
  private retellScrollTop = 0;
  private draftLines: ToldLine[] = [];
  private draftText = '';
  private readonly documentFocus = new Map<string, DocumentFocus>();
  private readonly labStore = new Map<string, LabLocalState>();
  private readonly pointOverrides = new Map<string, { readonly x: number; readonly y: number }>();
  private readonly picturesCache = new Map<string, Picture>();
  private readonly picturesPending = new Set<string>();
  private guessFormOpen = false;
  private guessDraft: number[] | null = null;
  private agentRunning = false;
  private activeRunId: string | null = null;
  private lastRunError: string | null = null;
  private waitingSince: number | null = null;
  private requestingLesson = false;
  private sendingQuestion = false;
  private readonly answering = new Set<string>();
  private following: string | undefined;
  private requestVersion = 0;
  private lastRunning = false;
  private readonly runningListeners = new Set<(running: boolean) => void>();
  private pendingSpot: ((spot: Circled | null) => void) | null = null;
  private lastBoardSignature = '';
  private lastPanelSignature = '';
  private lastFocusKey: string | undefined;
  private lastTickAt = Date.now();
  private drag: ActiveDrag | null = null;
  private disposed = false;
  private readonly unsubscribers: (() => void)[] = [];
  private readonly penButtons: { tool: JotTool | 'circle'; el: HTMLButtonElement }[] = [];

  constructor(private readonly options: WhiteboardViewOptions) {
    super();
    this.sessionKey = courseLessonKey(options.courseId, options.lessonId);
    registerBoardMessages(options.i18n);
    const initialLocale: Locale = options.locale ?? (options.i18n.getLocale() === 'en' ? 'en' : 'zh');
    this.voice = options.voice ?? createLocalVoice(initialLocale);
    this.player = new LecturePlayer({
      onCursor: (cursor, rate) => {
        void this.options.classroom.reportCursor(this.sessionKey, cursor, this.usualRate?.() ?? rate).catch(() => undefined);
      },
      onAnchor: (segmentId, anchor) => {
        void this.options.classroom.setAnchor(this.sessionKey, segmentId, anchor).catch(() => undefined);
      },
      onGuess: (segmentId, target, guess) => {
        void this.options.classroom.submitGuess(this.sessionKey, segmentId, target, guess).catch(() => undefined);
      },
      verdict: (action, guess) => {
        try {
          return verdictText(action, guess, this.view?.lecture.locale ?? initialLocale);
        } catch {
          return '';
        }
      },
      onVoiceFail: () => this.setStatus(this.t('wb.offlineNotice')),
    }, this.voice);
  }

  private readonly voice: Voice;
  private readyPromise: Promise<void> = Promise.resolve();

  override onload(): void {
    this.readyPromise = this.start();
  }

  async whenReady(): Promise<void> {
    await this.readyPromise;
  }

  private async start(): Promise<void> {
    this.buildChrome();
    this.wireVoiceObserver();
    this.unsubscribers.push(subscribePlain(() => {
      if (this.disposed) return;
      delete this.sayEl.dataset.mood;
      this.updateTransport();
      this.renderBoard();
    }));
    this.unsubscribers.push(warmVoices(() => {
      void this.refreshVoiceOptions();
    }));
    const suite = this.options.integrations?.voiceSuite;
    if (suite) {
      this.unsubscribers.push(suite.subscribe(() => {
        if (this.disposed) return;
        this.voiceFailed = false;
        this.player.setVoice(this.soundOn ? this.voice : silentVoice);
        void this.refreshVoiceOptions();
      }));
    }
    if (this.soundOn && !this.selfRead) void prewarmVoice(this.voice);
    this.lastRunning = this.isRunning();
    if (this.lastRunning) this.renderBoard();
    this.player.setOffer(this.options.offerGuesses ?? true);
    this.register(this.player.subscribe(() => this.onPlayerState()));
    this.unsubscribers.push(this.options.classroom.service.subscribe(this.sessionKey, () => {
      if (!this.disposed) this.syncFromService();
    }));
    if (this.options.events) {
      const events = this.options.events;
      this.unsubscribers.push(
        events.subscribe('run:started', ({ courseId, runId }) => {
          if (courseId !== this.options.courseId) return;
          this.activeRunId = runId;
          this.updateRun(true);
        }),
        events.subscribe('run:finished', ({ courseId, runId }) => {
          if (courseId !== this.options.courseId || (this.activeRunId && this.activeRunId !== runId)) return;
          this.activeRunId = null;
          this.updateRun(false);
        }),
        events.subscribe('run:error', ({ courseId, runId, error }) => {
          if (courseId !== this.options.courseId || (this.activeRunId && this.activeRunId !== runId)) return;
          this.activeRunId = null;
          this.updateRun(false, error.message);
        }),
        events.subscribe('agent:status-changed', ({ courseId, status }) => {
          if (courseId !== this.options.courseId) return;
          if (status === 'running') this.updateRun(true);
          else if (status === 'idle' || status === 'closed' || status === 'crashed') this.updateRun(false);
        }),
      );
      const unsub = events.subscribe('lecture:updated', (payload) => {
        if (
          payload.courseId === this.options.courseId &&
          payload.lessonId === this.options.lessonId &&
          payload.revision > this.options.classroom.service.revision(this.sessionKey)
        ) {
          void this.refresh().catch((error: unknown) => this.updateRun(false, toGrindError(error).message));
        }
      });
      this.unsubscribers.push(unsub);
    }

    this.registerInterval(window.setInterval(() => this.updateWaiting(), 1000));
    try {
      let view = await this.options.classroom.load(this.sessionKey);
      if (this.disposed) return;
      if (!view) {
        this.waitingSince = Date.now();
        this.renderBoard();
        view = await this.options.classroom.openLesson(this.options.courseId, this.options.lessonId);
      }
      if (this.disposed) return;
      this.applyView(this.options.classroom.service.peek(this.sessionKey) ?? view, true);
    } catch (error) {
      if (this.disposed) return;
      this.updateRun(false, this.t('wb.loadError', { message: toGrindError(error).message }));
    }

    this.lastTickAt = Date.now();
    this.ticker = window.setInterval(() => {
      if (this.disposed) return;
      const now = Date.now();
      const dt = Math.min(250, Math.max(0, now - this.lastTickAt));
      this.lastTickAt = now;
      this.player.tick(dt);
      this.updateProgressiveUnits();
    }, 50);
    this.registerInterval(this.ticker);
  }

  override onunload(): void {
    if (this.disposed) {
      super.onunload();
      return;
    }
    if (this.saver.dirty) this.autosave();
    this.disposed = true;
    for (const unsub of this.unsubscribers.splice(0)) unsub();
    if (this.ticker !== undefined) {
      window.clearInterval(this.ticker);
      this.ticker = undefined;
    }
    if (this.jotTimer !== undefined) {
      window.clearTimeout(this.jotTimer);
      this.jotTimer = undefined;
    }
    if (this.statusTimer !== undefined) window.clearTimeout(this.statusTimer);
    this.runningListeners.clear();
    this.previewStop?.();
    this.previewStop = undefined;
    this.clearVoiceObserver();
    this.player.dispose();
    for (const child of [this.boardScope, this.panelScope, this.guessScope]) {
      if (child) this.removeChild(child);
    }
    this.boardScope = null;
    this.panelScope = null;
    this.guessScope = null;
    this.drag?.stroke?.cancel();
    this.drag = null;
    this.el?.remove();
    super.onunload();
  }

  async refresh(): Promise<void> {
    const version = ++this.requestVersion;
    const view = await this.options.classroom.load(this.sessionKey);
    if (view && !this.disposed && version === this.requestVersion) this.applyView(view);
  }

  private autosave(): void {
    void this.flushJots().catch(() => undefined);
  }

  async flushJots(): Promise<void> {
    if (this.jotTimer !== undefined) window.clearTimeout(this.jotTimer);
    this.jotTimer = undefined;
    const dirty = this.saver.dirty;
    try {
      await this.saver.flush();
      if (dirty && !this.disposed) {
        this.el.removeAttribute('data-jots-unsaved');
        this.setStatus(this.t('wb.saved'));
      }
    } catch (error) {
      if (!this.disposed) {
        this.el.dataset.jotsUnsaved = '';
        this.setStatus(this.t('wb.jotFailed'));
        if (this.saver.retryable) this.scheduleJotSave(5000);
      }
      throw error;
    }
  }

  setPenTool(tool: JotTool): void {
    if (this.circleMode) this.setCircleMode(false);
    this.penTool = tool;
    this.el.setAttribute('data-pen-mode', tool === 'pen' || tool === 'mark' || tool === 'eraser' || tool === 'text' ? 'true' : 'false');
    this.el.setAttribute('data-circle-mode', 'false');
    this.renderPenButtons();
    this.renderCircleBar();
  }

  setCircleMode(on: boolean): void {
    if (on && !this.penBarEl.hidden) this.setPenBarOpen(false);
    if (this.circleMode === on) return;
    this.circleMode = on;
    if (on && !this.pendingSpot && this.askBarEl.hidden && this.player.getView().active >= 0) {
      this.circlePaused = this.player.getView().phase !== 'interrupted';
      if (this.circlePaused) this.player.interrupt();
    }
    if (!on) {
      this.cancelDrag();
      if (this.circlePaused && this.askBarEl.hidden && this.player.getView().phase === 'interrupted') this.player.resume();
      this.circlePaused = false;
    }
    if (!on && this.pendingSpot) this.finishBoardSpot(null);
    if (on) this.penTool = 'none';
    this.el.setAttribute('data-circle-mode', on ? 'true' : 'false');
    this.sheetWrapEl.toggleAttribute('data-pen', on);
    this.glossary.sync();
    this.syncQuick();
    this.updateQuote?.();
    this.el.setAttribute('data-pen-mode', on || this.penTool !== 'none' ? 'true' : 'false');
    this.renderPenButtons();
    this.renderCircleBar();
  }

  private finishBoardSpot(spot: Circled | null): void {
    const pending = this.pendingSpot;
    this.pendingSpot = null;
    this.retellHostEl.hidden = !this.retellOpen;
    if (this.retellCovered) this.renderBoard();
    pending?.(spot);
  }

  setCircled(circled: Circled | null): void {
    if (this.pendingSpot) {
      this.finishBoardSpot(circled);
      this.setCircleMode(false);
      return;
    }
    this.circled = circled;
    if (this.sheetEl) {
      highlightCircled(this.sheetEl, circled);
      renderRings(this.sheetEl, this.view, circled);
    }
    if (this.circleBarEl) this.renderCircleBar();
    if (this.retellOpen && !this.options.integrations?.renderRetell) this.renderPanels(true);
  }

  locateAt(at: string): void {
    const base = at.replace(/(?:\/said|:v)$/, '');
    const exact = () => [...this.groupsHostEl.querySelectorAll<HTMLElement>('[data-at]')].find(el => el.dataset.at === at);
    if (this.retellCovered && (!this.sheetWrapEl.hasAttribute('data-desk') || !exact())) this.setRetellCovered(false);
    const { beats } = this.player.getView();
    const index = beats.findIndex(beat => beat.key === base);
    const groups = foldBoard(beats, this.player.getView().reading, this.view?.segments);
    const key = index < 0 ? undefined : focusOf(groups, beats, index);
    const items = [...this.groupsHostEl.querySelectorAll<HTMLElement>('[data-at], [data-group-key]')];
    const target = exact() ?? items.find(el => el.dataset.at === base)
      ?? (key && items.find(el => el.dataset.at === key || el.dataset.groupKey === key))
      ?? items.find(el => el.dataset.groupKey?.split(':')[0] === base.split(':')[0]);
    if (!target) return;
    for (const prev of this.groupsHostEl.querySelectorAll('[data-at][data-lit], [data-group-key][data-lit]')) prev.removeAttribute('data-lit');
    target.dataset.lit = '';
    target.tabIndex = -1;
    target.focus({ preventScroll: true });
    target.scrollIntoView?.({ behavior: 'smooth', block: 'center' });
  }

  undoJots(): boolean {
    const entry = this.history.undo(this.jots);
    if (!entry) return false;
    this.jots = entry.jots;
    this.queueJotChange(entry.change);
    this.renderJots();
    return true;
  }

  applyJotEdit(change: JotChange, recordUndo = true): void {
    const before = this.jots;
    if (recordUndo) this.history.record(before, change);
    this.jots = withJots(before, change);
    this.queueJotChange(change);
    this.renderJots();
  }

  private t(key: string, params?: Readonly<Record<string, string | number>>): string {
    return this.options.i18n.t(key, params);
  }

  private get locale(): Locale {
    return this.view?.lecture.locale ?? this.options.locale ?? (this.options.i18n.getLocale() === 'en' ? 'en' : 'zh');
  }

  private buildChrome(): void {
    const doc = this.options.parentEl.ownerDocument;
    this.el = doc.createElement('div');
    this.el.className = 'dsh-grind-wb dt2-wb-stage';
    this.el.tabIndex = 0;
    this.el.setAttribute('data-course-id', this.options.courseId);
    this.el.setAttribute('data-lesson-id', this.options.lessonId);
    this.el.setAttribute('data-pen-mode', 'false');
    this.el.setAttribute('data-circle-mode', 'false');
    this.options.parentEl.appendChild(this.el);
    this.buildHeader();

    const cols = this.row(this.el, 'dt2-cols');
    const boardCol = cols.appendChild(doc.createElement('section'));
    boardCol.className = 'dt2-board-col';
    boardCol.setAttribute('data-dt2-board-col', '');
    this.wbRootEl = this.row(boardCol, 'dt2-wb-root');
    this.wbRootEl.setAttribute('data-dt2-wb-root', '');

    const wrap = this.row(this.wbRootEl, 'dt2-wb-board-wrap');
    this.askCover = this.addChild(new AskCover(wrap, this.closedBook));
    this.sheetWrapEl = this.row(wrap, 'dsh-grind-wb-sheet-wrap dt2-wb-board');
    this.sheetWrapEl.setAttribute('data-dt2-wb-board', '');
    this.sheetEl = this.row(this.sheetWrapEl, 'dsh-grind-wb-sheet dt2-wb-sheet');
    this.sheetEl.setAttribute('data-role', 'board-sheet');
    this.applyTypography();

    this.jotsSvg = doc.createElementNS(SVG_NS, 'svg');
    this.jotsSvg.setAttribute('class', 'dsh-grind-wb-jot-svg');
    this.jotsSvg.setAttribute('aria-hidden', 'true');
    this.sheetEl.appendChild(this.jotsSvg);
    this.penCanvas = this.sheetEl.appendChild(doc.createElement('canvas'));
    this.penCanvas.className = 'dsh-grind-wb-jot-canvas';
    this.penCanvas.setAttribute('aria-hidden', 'true');
    this.groupsHostEl = this.row(this.sheetEl, 'dsh-grind-wb-groups');
    this.splitWide = (this.wbRootEl.clientWidth || wrap.clientWidth || 0) >= 820;
    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver(() => {
        if (this.disposed) return;
        const wide = (this.wbRootEl.clientWidth || wrap.clientWidth || 0) >= 820;
        if (wide !== this.splitWide) {
          this.splitWide = wide;
          this.renderBoard();
        }
        this.renderJots();
        renderRings(this.sheetEl, this.view, this.circled);
        if (this.drag?.kind === 'stroke') this.drawStrokePreview(this.drag.points, this.drag.strokeKind ?? 'pen');
      });
      observer.observe(this.sheetEl);
      observer.observe(this.wbRootEl);
      this.register(() => observer.disconnect());
    }

    this.notesHostEl = this.row(wrap, 'dsh-grind-wb-drawer');
    this.retellHostEl = this.row(wrap, 'dsh-grind-wb-drawer dsh-grind-wb-retell-pane');
    this.statusEl = this.row(wrap, 'dsh-grind-wb-status dt2-wb-notice');
    this.statusEl.setAttribute('role', 'status');
    this.statusEl.setAttribute('data-role', 'status');
    const floating = this.row(wrap, 'dt2-wb-float');
    this.guessHostEl = this.row(floating, 'dsh-grind-wb-guess-host');
    this.penBarEl = this.row(floating, 'dsh-grind-wb-penbar dt2-wb-jotbar');
    this.penBarEl.hidden = true;

    this.dockEl = this.row(this.wbRootEl, 'dsh-grind-wb-dock dt2-wb-dock');
    this.stepsEl = this.row(this.dockEl, 'dt2-wb-steps');
    this.stepsEl.setAttribute('aria-hidden', 'true');
    this.sayEl = this.row(this.dockEl, 'dt2-wb-say');
    this.captionEl = this.row(this.sayEl, 'dsh-grind-wb-caption dt2-wb-caption');
    this.captionEl.setAttribute('aria-live', 'polite');
    this.captionEl.setAttribute('data-role', 'caption');
    this.circleBarEl = this.row(this.dockEl, 'dsh-grind-wb-circlebar');
    this.registerDomEvent(this.circleBarEl, 'click', event => {
      const action = (event.target as Element).closest('button')?.dataset.circleAction;
      if (action === 'cancel') this.setCircleMode(false);
      if (action === 'clear') this.setCircled(null);
    });
    this.correctBarEl = this.row(this.dockEl, 'dsh-grind-wb-correct-bar');
    this.askBarEl = this.row(this.dockEl, 'dsh-grind-wb-askbar dt2-wb-raise');
    this.askBarEl.hidden = true;
    this.glossary = new Glossary(this, this.el, this.dockEl, this.player, key => this.t(key));
    this.usualRate = attachFastForward(this, this.el, this.player,
      () => this.circleMode || this.penTool !== 'none' || !!this.drag || this.retellOpen || !this.askBarEl.hidden || !!this.player.followupId,
      rate => this.t('wb.fast', { rate }));
    this.updateQuote = attachQuote(this, this.el, this.sheetEl, this.captionEl, this.t('wb.quoteThis'),
      () => this.askBarEl.hidden && !this.retellOpen && !this.circleMode && this.penTool === 'none' && !this.player.followupId
        ? this.readSelection() : null,
      spot => { this.setCircled(spot); this.setAskOpen(true); });
    this.buildTransport();
    this.buildPenBar();
    this.buildAskBar();
    this.renderCircleBar();
    this.renderCorrectBar();

    this.register(applyBackdrop(this.el));
    this.registerDomEvent(this.sheetWrapEl, 'pointerdown', (event) => this.onPointerDown(event));
    const view = doc.defaultView ?? window;
    this.registerDomEvent(view, 'pagehide', () => this.autosave());
    this.registerDomEvent(view, 'pointermove', (event) => this.onPointerMove(event));
    this.registerDomEvent(view, 'pointerup', (event) => this.onPointerUp(event));
    this.registerDomEvent(view, 'pointercancel', () => this.cancelDrag());
    this.registerDomEvent(view, 'blur', () => this.cancelDrag());
    this.registerDomEvent(this.el, 'keydown', (event) => this.onKeyDown(event));
    this.registerDomEvent(doc, 'keydown', (event) => {
      if (this.circleMode && event.target === doc.body && event.key === 'Escape') this.onKeyDown(event);
    });
    this.registerDomEvent(this.handButton, 'pointerdown', () => this.pickSelection());
  }

  private row(parent: HTMLElement, className: string): HTMLDivElement {
    const row = parent.appendChild(parent.ownerDocument.createElement('div'));
    row.className = className;
    return row;
  }

  private iconButton(parent: HTMLElement, icon: DesignIconName, label: string, onClick: () => void,
    cls: string, showLabel = false): HTMLButtonElement {
    const button = this.button(parent, '', onClick, cls);
    button.classList.add('dt2-btn-quiet');
    if (!showLabel) button.classList.add('dt2-btn-icon');
    button.title = label;
    button.setAttribute('aria-label', label);
    button.appendChild(createIcon(button.ownerDocument, icon));
    if (showLabel) {
      const text = button.appendChild(button.ownerDocument.createElement('span'));
      text.className = 'dt2-wb-hand-label';
      text.textContent = label;
    }
    return button;
  }

  private buildHeader(): void {
    const header = this.el.appendChild(this.el.ownerDocument.createElement('header'));
    header.className = 'dt2-bar';
    const left = this.row(header, 'dt2-bar-left');
    if (this.options.onBack) {
      this.iconButton(left, 'back', this.t('wb.back'), this.options.onBack, 'dsh-grind-wb-exit');
    }
    this.titleEl = this.row(left, 'dt2-bar-title');
    this.titleEl.textContent = this.t('wb.untitledBoard');
    const right = this.row(header, 'dt2-bar-right');
    this.iconButton(right, 'share', this.t('wb.exportShared'), () => {
      if (this.options.integrations?.openShare) {
        this.options.integrations.openShare({
          courseId: this.options.courseId,
          lessonId: this.options.lessonId,
          ...(this.view?.lecture.topic ? { courseTitle: this.view.lecture.topic } : {}),
        });
        return;
      }
      void this.exportSharedLesson();
    }, 'dsh-grind-wb-share', true);
    this.notesButton = this.iconButton(right, 'note', this.t('wb.showNotes'), () => {
      this.notesOpen = !this.notesOpen;
      if (this.notesOpen) this.retellOpen = false;
      this.renderPanels(true);
    }, 'dsh-grind-wb-toggle-notes', true);
  }

  private buildTransport(): void {
    const bar = this.row(this.dockEl, 'dt2-wb-bar');
    const left = this.row(bar, 'dt2-wb-where');
    this.countEl = this.row(left, 'dt2-wb-count');
    this.jotButton = this.iconButton(left, 'edit', this.t('wb.annotate'), () => {
      this.setPenBarOpen(!!this.penBarEl.hidden);
    }, 'dt2-wb-note-open', true);
    this.jotButton.dataset.dt2WbAct = 'jot';
    this.jotButton.setAttribute('aria-pressed', 'false');
    this.buildQuick();

    const main = this.row(bar, 'dt2-wb-main');
    this.iconButton(main, 'prev', this.t('wb.backStep'), () => this.player.back(), 'dsh-grind-wb-back');
    this.playButton = this.button(main, '', () => this.togglePlay(), 'dsh-grind-wb-play dt2-btn-accent dt2-wb-round');
    this.iconButton(main, 'next', this.t('wb.nextStep'), () => this.player.nextStep(), 'dsh-grind-wb-next');

    const right = this.row(bar, 'dt2-wb-side');
    const circle = this.iconButton(right, 'circle', this.t('wb.circle'), () => {
      this.setCircleMode(!this.circleMode);
    }, 'dsh-grind-wb-tool-circle');
    circle.dataset.dt2WbAct = 'circle';
    this.penButtons.push({ tool: 'circle', el: circle });
    this.handButton = this.iconButton(right, 'hand', this.t('wb.raiseHand'), () => {
      this.setAskOpen(!!this.askBarEl.hidden);
    }, 'dsh-grind-wb-raise-hand', true);
    this.handButton.dataset.dt2WbAct = 'interrupt';
    this.handButton.setAttribute('aria-expanded', 'false');
    this.retellButton = this.iconButton(right, 'mic', this.t('wb.retell'), () => {
      this.retellOpen = !this.retellOpen;
      if (this.retellOpen) this.notesOpen = false;
      this.renderPanels(true);
    }, 'dsh-grind-wb-toggle-retell');
    this.buildTune(this.row(right, 'dt2-wb-tune'));
    this.updateTransport();
  }

  private buildQuick(): void {
    const { integrations, courseId, lessonId } = this.options;
    const setPace = integrations?.onSetPace;
    if (!setPace || integrations?.reviewMode === false) return;
    const quick = this.el.ownerDocument.createElement('div');
    quick.className = 'dt2-wb-quick';
    quick.dataset.dt2WbQuick = '';
    this.quick = quick;
    for (const key of ['faster', 'slower', 'quiz'] as const) {
      const button = this.button(quick, this.t('wb.quick.' + key), () => {
        if (key === 'quiz') {
          this.player.interrupt();
          this.sendQuestion(this.t('wb.quizPrompt'));
          return;
        }
        this.changingPace = true;
        this.syncQuick();
        void setPace(courseId, lessonId, key)
          .catch((error: unknown) => this.setStatus(toGrindError(error).message))
          .finally(() => {
            this.changingPace = false;
            if (!this.disposed) this.syncQuick();
          });
      }, 'dt2-chip');
      button.dataset.dt2WbQuickAct = key;
    }
  }

  private syncQuick(): void {
    if (!this.quick) return;
    const { active, phase, awaiting } = this.player.getView();
    if (active < 0 || !['playing', 'paused', 'part-end'].includes(phase) || this.player.followupId ||
      this.circleMode || this.retellOpen || !this.askBarEl.hidden || !this.penBarEl.hidden) {
      this.quick.remove();
      return;
    }
    if (!this.quick.parentNode) this.jotButton.after(this.quick);
    const busy = awaiting || this.changingPace || this.sendingQuestion || this.isRunning();
    for (const button of this.quick.querySelectorAll('button')) button.disabled = busy;
  }

  private applyTypography(): void {
    if (!this.sheetEl) return;
    this.sheetEl.style.setProperty('--dsh-wb-font', familyOf(this.font));
    this.sheetEl.style.setProperty('--dsh-wb-size', `${SIZE_PX[this.boardSize].text}px`);
    this.sheetEl.dataset.dt2WbSize = this.boardSize;
  }

  private wireVoiceObserver(): void {
    const observable = this.voice as Voice & {
      setObserver?: (observer?: {
        onTrouble?: (message: string, problem: string) => void;
        onStatus?: (status: RemoteStatus) => void;
      }) => void;
    };
    observable.setObserver?.({
      onTrouble: (message) => {
        if (this.disposed) return;
        this.voiceFailed = true;
        this.setStatus(message);
      },
      onStatus: (status) => {
        if (this.disposed) return;
        if (status === 'starting') this.setStatus(this.t('wb.voiceStarting'));
      },
    });
  }

  private clearVoiceObserver(): void {
    const observable = this.voice as Voice & { setObserver?: (observer?: undefined) => void };
    observable.setObserver?.(undefined);
  }

  private async refreshVoiceOptions(): Promise<void> {
    const select = this.voiceSelectEl;
    if (!select || this.disposed) return;
    const doc = select.ownerDocument;
    const suite = this.options.integrations?.voiceSuite;
    const current = suite?.prefs.voice ?? 'system';
    const options: { value: string; label: string }[] = [
      { value: 'system', label: this.t('wb.voiceAuto') },
    ];
    try {
      const local = await listVoices(this.locale);
      for (const item of local) {
        options.push({ value: `system:${item.name}`, label: item.good ? `${item.name} ★` : item.name });
      }
    } catch {
      // System voices may be unavailable in headless environments.
    }
    if (suite) {
      for (const ep of suite.store.toOpenAiViews()) {
        for (const v of ep.voices) {
          options.push({ value: `openai:${ep.id}:${v.id}`, label: `${ep.name} · ${v.name}` });
        }
      }
      for (const v of suite.store.config.gptsovits.voices) {
        options.push({ value: `gptsovits:${v.id}`, label: `GPT-SoVITS · ${v.name}` });
      }
    }
    if (this.disposed || this.voiceSelectEl !== select) return;
    select.replaceChildren();
    for (const item of options) {
      const opt = select.appendChild(doc.createElement('option'));
      opt.value = item.value;
      opt.textContent = item.label;
    }
    select.value = options.some((item) => item.value === current) ? current : 'system';
  }

  private async previewSelectedVoice(): Promise<void> {
    this.previewStop?.();
    this.previewStop = undefined;
    const suite = this.options.integrations?.voiceSuite;
    const choice = this.voiceSelectEl?.value ?? suite?.prefs.voice ?? 'system';
    const sample = this.locale === 'zh' ? '你好，这是选中的朗读声音。' : 'Hello, this is the selected voice.';
    let detailMsg: string | undefined;
    const voice = await chosenVoice(
      this.locale,
      choice,
      (problem, detail) => {
        detailMsg = troubleMessageForKey(this.locale, problem, detail);
      },
      {
        ...(suite ? { speech: suite.speech } : {}),
        alone: true,
      },
    );
    if (this.disposed) {
      voice?.dispose?.();
      return;
    }
    if (!voice) {
      this.setStatus(detailMsg ?? this.t('wb.offlineNotice'));
      return;
    }
    const stop = voice.speak(sample, {
      rate: this.player.getView().rate,
      onStart: () => undefined,
      onProgress: () => undefined,
      onEnd: () => {
        if (this.previewStop === cleanup) this.previewStop = undefined;
        voice.dispose?.();
      },
      onFail: () => {
        if (this.previewStop === cleanup) this.previewStop = undefined;
        this.setStatus(detailMsg ?? this.t('wb.offlineNotice'));
        voice.dispose?.();
      },
    });
    const cleanup = () => {
      stop();
      voice.dispose?.();
    };
    this.previewStop = cleanup;
  }

  private buildTune(tune: HTMLElement): void {
    const doc = tune.ownerDocument;
    const toggle = this.iconButton(tune, this.soundOn ? 'tune' : 'mute', this.t('wb.tune'), () => {
      this.setTuneOpen(!!this.popEl.hidden);
    }, 'dsh-grind-wb-toggle-tune');
    this.tuneButton = toggle;
    toggle.setAttribute('aria-expanded', 'false');
    const pop = this.row(tune, 'dt2-wb-pop');
    this.popEl = pop;
    pop.hidden = true;
    this.registerDomEvent(doc, 'pointerdown', (event) => {
      if (!pop.hidden && !tune.contains(event.target as Node)) this.setTuneOpen(false);
    });
    this.registerDomEvent(tune, 'focusout', (event) => {
      if (event.relatedTarget && !tune.contains(event.relatedTarget as Node)) this.setTuneOpen(false);
    });

    // Listen mode: Sound / Mute / Read myself
    const listenRow = this.row(pop, 'dt2-wb-pop-row');
    listenRow.appendChild(doc.createTextNode(this.t('wb.listenLabel')));
    const listenSeg = this.row(listenRow, 'dt2-seg');
    listenSeg.setAttribute('role', 'group');
    listenSeg.setAttribute('aria-label', this.t('wb.listenLabel'));
    listenSeg.dataset.of = '3';
    const listenButtons: { id: 'sound' | 'mute' | 'read'; el: HTMLButtonElement }[] = [];
    const syncListen = (): void => {
      const mode = this.selfRead ? 'read' : this.soundOn ? 'sound' : 'mute';
      listenSeg.dataset.at = mode === 'sound' ? '0' : mode === 'mute' ? '1' : '2';
      for (const item of listenButtons) {
        item.el.setAttribute('aria-pressed', String(item.id === mode));
      }
      this.tuneButton.replaceChildren(createIcon(doc, this.soundOn || this.selfRead ? 'tune' : 'mute'));
    };
    for (const [id, labelKey, cls] of [
      ['sound', 'wb.listenSound', 'dsh-grind-wb-listen-sound'],
      ['mute', 'wb.listenMute', 'dsh-grind-wb-listen-mute'],
      ['read', 'wb.listenRead', 'dsh-grind-wb-reading'],
    ] as const) {
      const el = this.button(listenSeg, this.t(labelKey), () => {
        if (id === 'sound') {
          this.soundOn = true;
          this.selfRead = false;
          this.voiceFailed = false;
          this.player.setVoice(this.voice);
          this.player.setReading(false);
        } else if (id === 'mute') {
          this.soundOn = false;
          this.selfRead = false;
          this.player.setVoice(silentVoice);
          this.player.setReading(false);
        } else {
          this.selfRead = true;
          this.player.setReading(true);
        }
        savePlaybackPrefs({ sound: this.soundOn, read: this.selfRead });
        syncListen();
      }, `dt2-seg-item ${cls}`);
      listenButtons.push({ id, el });
    }
    this.syncListenSeg = syncListen;
    syncListen();

    // Voice selector + preview + manage
    const suite = this.options.integrations?.voiceSuite;
    const openVoiceSettings = this.options.integrations?.openVoiceSettings;
    const voiceRow = this.row(pop, 'dt2-wb-pop-row');
    voiceRow.appendChild(doc.createTextNode(this.t('wb.voiceLabel')));
    const voiceWrap = this.row(voiceRow, 'dt2-wb-voice');
    const voiceSelect = voiceWrap.appendChild(doc.createElement('select'));
    voiceSelect.setAttribute('aria-label', this.t('wb.voiceLabel'));
    voiceSelect.setAttribute('data-role', 'voice-select');
    this.voiceSelectEl = voiceSelect;
    this.registerDomEvent(voiceSelect, 'change', () => {
      if (!suite) return;
      void suite.updatePrefs({ voice: voiceSelect.value }).then(() => {
        if (this.disposed) return;
        this.voiceFailed = false;
        this.player.setVoice(this.soundOn ? this.voice : silentVoice);
      }).catch((error: unknown) => this.setStatus(toGrindError(error).message));
    });
    this.button(voiceWrap, this.t('wb.voicePreview'), () => {
      void this.previewSelectedVoice();
    }, 'dt2-btn-quiet');
    if (openVoiceSettings) {
      this.button(voiceWrap, this.t('wb.voiceManage'), () => {
        this.setTuneOpen(false);
        openVoiceSettings();
      }, 'dt2-btn-quiet');
    }
    void this.refreshVoiceOptions();

    // Pace 2-way segmented control
    const paceRow = this.row(pop, 'dt2-wb-pop-row');
    paceRow.appendChild(doc.createTextNode(this.t('wb.paceLabel')));
    const paceSeg = this.row(paceRow, 'dt2-seg');
    paceSeg.setAttribute('role', 'group');
    paceSeg.setAttribute('aria-label', this.t('wb.paceLabel'));
    paceSeg.dataset.of = '2';
    const paceFlowBtn = this.button(paceSeg, this.t('wb.paceFlow'), () => {
      savePlaybackPrefs({ pace: 'flow' });
      this.player.setPace('flow');
      syncPace();
    }, 'dt2-seg-item');
    const paceStepBtn = this.button(paceSeg, this.t('wb.paceStep'), () => {
      savePlaybackPrefs({ pace: 'step' });
      this.player.setPace('step');
      syncPace();
    }, 'dt2-seg-item dsh-grind-wb-pace');
    const syncPace = (): void => {
      const pace = this.player.getView().pace;
      paceSeg.dataset.at = pace === 'flow' ? '0' : '1';
      paceFlowBtn.setAttribute('aria-pressed', String(pace === 'flow'));
      paceStepBtn.setAttribute('aria-pressed', String(pace === 'step'));
    };
    this.syncPaceSeg = syncPace;
    syncPace();

    // Speed 5-button row
    const rateRow = this.row(pop, 'dt2-wb-pop-row');
    rateRow.appendChild(doc.createTextNode(this.t('wb.rate')));
    const rateWrap = this.row(rateRow, 'dt2-wb-rates');
    rateWrap.setAttribute('role', 'group');
    rateWrap.setAttribute('aria-label', this.t('wb.rate'));
    const rateButtons: HTMLButtonElement[] = [];
    const syncRates = (): void => {
      const currentRate = this.player.getView().rate;
      for (const btn of rateButtons) {
        btn.setAttribute('aria-pressed', String(Number(btn.dataset.rate) === currentRate));
      }
    };
    for (const rate of UI_RATES) {
      const btn = this.button(rateWrap, `${rate}×`, () => {
        savePlaybackPrefs({ rate });
        this.player.setRate(rate);
        void this.options.classroom.setRate(this.sessionKey, rate).catch(() => undefined);
        syncRates();
      }, 'dt2-btn-quiet');
      btn.dataset.rate = String(rate);
      rateButtons.push(btn);
    }
    this.syncRates = syncRates;
    syncRates();

    // Trying (guess prompts) 3-way segmented control
    const tryingRow = this.row(pop, 'dt2-wb-pop-row');
    tryingRow.appendChild(doc.createTextNode(this.t('wb.tryingLabel')));
    const tryingSeg = this.row(tryingRow, 'dt2-seg');
    tryingSeg.setAttribute('role', 'group');
    tryingSeg.setAttribute('aria-label', this.t('wb.tryingLabel'));
    tryingSeg.dataset.of = '3';
    const tryingBtns: { id: Trying; el: HTMLButtonElement }[] = [];
    const syncTrying = (): void => {
      tryingSeg.dataset.at = String(TRYING.indexOf(this.trying));
      for (const item of tryingBtns) {
        item.el.setAttribute('aria-pressed', String(item.id === this.trying));
      }
    };
    for (const [id, key] of [
      ['ask', 'wb.tryingAsk'],
      ['try', 'wb.tryingTry'],
      ['listen', 'wb.tryingListen'],
    ] as const) {
      const el = this.button(tryingSeg, this.t(key), () => {
        this.trying = id;
        savePlaybackPrefs({ trying: id });
        this.player.setOffer((this.options.offerGuesses ?? true) && id !== 'listen');
        syncTrying();
      }, 'dt2-seg-item');
      tryingBtns.push({ id, el });
    }
    this.syncTryingSeg = syncTrying;
    syncTrying();

    // Closed-book cover 2-way segmented control
    const cover = this.row(pop, 'dt2-wb-pop-row');
    cover.appendChild(doc.createTextNode(this.t('wb.coverAsk')));
    const choices = this.row(cover, 'dt2-seg');
    choices.setAttribute('role', 'group');
    choices.setAttribute('aria-label', this.t('wb.coverAsk'));
    choices.dataset.of = '2';
    const syncCover = (): void => {
      choices.dataset.at = this.closedBook ? '0' : '1';
      for (const choice of choices.querySelectorAll('button')) {
        choice.setAttribute('aria-pressed', String(this.closedBook === (choice.dataset.dt2CoverAsk === 'on')));
      }
    };
    for (const value of [true, false]) {
      const choice = this.button(choices, this.t(value ? 'wb.coverOn' : 'wb.coverOff'), () => {
        this.closedBook = value;
        savePlaybackPrefs({ closedBook: value });
        syncCover();
        this.askCover.setEnabled(value);
      }, 'dt2-seg-item');
      choice.dataset.dt2CoverAsk = value ? 'on' : 'off';
    }
    syncCover();
    cover.appendChild(doc.createElement('small')).textContent = this.t('wb.coverAskHint');

    // Text size 3-way segmented control
    const sizeRow = this.row(pop, 'dt2-wb-pop-row');
    sizeRow.appendChild(doc.createTextNode(this.t('wb.sizeLabel')));
    const sizeSeg = this.row(sizeRow, 'dt2-seg');
    sizeSeg.setAttribute('role', 'group');
    sizeSeg.setAttribute('aria-label', this.t('wb.sizeLabel'));
    sizeSeg.dataset.of = '3';
    const sizeBtns: { id: BoardSize; el: HTMLButtonElement }[] = [];
    const syncSize = (): void => {
      sizeSeg.dataset.at = String(SIZES.indexOf(this.boardSize));
      for (const item of sizeBtns) {
        item.el.setAttribute('aria-pressed', String(item.id === this.boardSize));
      }
    };
    for (const [id, key] of [
      ['small', 'wb.sizeSmall'],
      ['medium', 'wb.sizeMedium'],
      ['large', 'wb.sizeLarge'],
    ] as const) {
      const el = this.button(sizeSeg, this.t(key), () => {
        this.boardSize = id;
        savePlaybackPrefs({ size: id });
        this.applyTypography();
        syncSize();
      }, 'dt2-seg-item');
      sizeBtns.push({ id, el });
    }
    this.syncSizeSeg = syncSize;
    syncSize();

    // Font selector
    const fontRow = this.row(pop, 'dt2-wb-pop-row');
    fontRow.appendChild(doc.createTextNode(this.t('wb.fontLabel')));
    const fontSelect = fontRow.appendChild(doc.createElement('select'));
    fontSelect.className = 'dt2-wb-font';
    fontSelect.setAttribute('aria-label', this.t('wb.fontLabel'));
    const addFont = (value: string, label: string): void => {
      const opt = fontSelect.appendChild(doc.createElement('option'));
      opt.value = value;
      opt.textContent = label;
    };
    addFont(CMU, this.t('wb.fontCmu'));
    addFont(SYSTEM, this.t('wb.fontSystem'));
    for (const one of localFonts()) addFont(one.value, one.label);
    if (![...fontSelect.options].some((o) => o.value === this.font)) addFont(this.font, this.font);
    fontSelect.value = this.font;
    this.registerDomEvent(fontSelect, 'change', () => {
      this.font = fontSelect.value;
      savePlaybackPrefs({ font: this.font });
      this.applyTypography();
    });

    // Plain / whale girl & Glass / solid switches
    const plainSwitch = createPlainSwitch(doc, this.locale);
    const plainRow = this.row(pop, 'dt2-wb-pop-row');
    plainRow.appendChild(plainSwitch.el);
    this.register(() => plainSwitch.destroy());

    if (this.options.glass !== undefined) setGlass(this.options.glass);
    const glassSwitch = createGlassSwitch(doc, this.locale);
    const glassRow = this.row(pop, 'dt2-wb-pop-row');
    glassRow.appendChild(glassSwitch.el);
    this.register(() => glassSwitch.destroy());

    // Course pace (faster / slower)
    const setPace = this.options.integrations?.onSetPace;
    if (setPace) {
      const coursePaceRow = this.row(pop, 'dt2-wb-pop-row');
      coursePaceRow.appendChild(doc.createTextNode(this.t('wb.coursePace')));
      const paceBtns = this.row(coursePaceRow, 'dsh-grind-wb-actions');
      for (const pace of ['faster', 'slower'] as const) {
        this.button(paceBtns, this.t(`wb.${pace}`), () => {
          this.setTuneOpen(false);
          void setPace(this.options.courseId, this.options.lessonId, pace)
            .catch((error: unknown) => this.setStatus(toGrindError(error).message));
        }, `dsh-grind-wb-${pace}`);
      }
    }

    const reteachNote = pop.appendChild(doc.createElement('input'));
    reteachNote.type = 'text';
    reteachNote.placeholder = this.t('wb.reteachNote');
    reteachNote.setAttribute('aria-label', this.t('wb.reteachNote'));
    reteachNote.setAttribute('data-role', 'reteach-note-input');
    this.button(pop, this.t('wb.reteach'), () => {
      this.setTuneOpen(false);
      void this.options.classroom.reteach(this.sessionKey, reteachNote.value.trim() || undefined).then((view) => {
        this.view = view;
        this.player.load(view.segments, undefined, view.lecture.raised);
        this.player.play();
      }).catch((error: unknown) => this.setStatus(toGrindError(error).message));
    }, 'dsh-grind-wb-reteach');

    this.button(pop, this.t('wb.cancelRun'), () => void this.cancelRun(), 'dsh-grind-wb-cancel-run dt2-btn-danger');
  }

  private setTuneOpen(open: boolean): void {
    this.popEl.hidden = !open;
    this.tuneButton.setAttribute('aria-expanded', String(open));
  }

  private setPenBarOpen(open: boolean): void {
    this.penBarEl.hidden = !open;
    this.jotButton.setAttribute('aria-pressed', String(open));
    if (open) this.setAskOpen(false);
    this.setPenTool(open ? 'pen' : 'none');
    this.syncQuick();
  }

  private setAskOpen(open: boolean, submitted = false): void {
    if (open === !this.askBarEl.hidden) return;
    if (open && !this.circleMode) this.pickSelection();
    this.askBarEl.hidden = !open;
    this.updateQuote?.();
    this.syncQuick();
    this.handButton.setAttribute('aria-expanded', String(open));
    if (open) {
      if (!this.penBarEl.hidden) this.setPenBarOpen(false);
      this.player.interrupt();
      this.askInput.focus();
    } else if (!submitted) {
      this.setCircled(null);
      this.player.resume();
    }
  }

  private togglePlay(): void {
    const { phase } = this.player.getView();
    if (!this.askBarEl.hidden && phase === 'interrupted') this.setAskOpen(false);
    else if (phase === 'playing') this.player.pause();
    else {
      if (this.soundOn && !this.player.getView().reading) {
        void wakeVoice(this.locale, this.options.integrations?.voiceSuite?.prefs.voice ?? 'system');
        if (this.voiceFailed) {
          this.voiceFailed = false;
          this.player.setVoice(this.voice);
        }
      }
      this.player.play();
    }
  }

  private updateTransport(): void {
    const state = this.player.getView();
    const beat = state.beats[state.active];
    const segment = beat?.segment ?? this.view?.segments.find((part) => !part.dropped);
    const count = segment?.steps.length ?? 0;
    const step = beat ? beat.index + 1 : 0;
    const doc = this.el.ownerDocument;
    this.titleEl.textContent = this.view?.lecture.topic || segment?.title || this.t('wb.untitledBoard');
    this.dockEl.dataset.dt2WbPhase = state.phase;
    this.countEl.textContent = `${step} / ${count}`;
    if (this.stepsEl.childElementCount !== count) {
      this.stepsEl.replaceChildren(...Array.from({ length: count }, () => doc.createElement('i')));
    }
    Array.from(this.stepsEl.children).forEach((dash, index) => dash.toggleAttribute('data-on', index < step));
    const playing = state.phase === 'playing';
    const returning = state.phase === 'answered' || state.phase === 'interrupted';
    const action = playing ? 'pause' : returning ? 'resume' : 'play';
    const gated = this.player.followupId !== undefined;
    for (const button of this.dockEl.querySelectorAll<HTMLButtonElement>('.dt2-wb-main button, .dsh-grind-wb-tool-circle')) {
      button.disabled = gated;
    }
    this.handButton.disabled = gated;
    for (const btn of this.popEl.querySelectorAll<HTMLButtonElement>('.dsh-grind-wb-reading')) {
      btn.disabled = gated;
    }
    if (this.playButton.dataset.dt2WbAct !== action) {
      this.playButton.dataset.dt2WbAct = action;
      this.playButton.title = this.t('wb.' + action);
      this.playButton.setAttribute('aria-label', this.playButton.title);
      this.playButton.setAttribute('aria-pressed', String(playing));
      this.playButton.replaceChildren(createIcon(doc, playing ? 'pause' : 'play', 22));
    }
    const mood = state.speaking ? 'talk' : state.phase === 'guessing' ? 'think' : 'calm';
    if (this.sayEl.dataset.mood !== mood) {
      this.sayEl.dataset.mood = mood;
      const face = createTutorFace(doc, { size: 36, mood });
      this.sayEl.replaceChildren(...(face ? [face] : []), this.captionEl);
    }
    this.syncPaceSeg?.();
    this.syncListenSeg?.();
    this.syncTryingSeg?.();
    this.syncSizeSeg?.();
    this.syncRates?.();
    const waiting = state.phase === 'part-end' && !state.hasNext && this.isRunning();
    const reviewing = state.awaiting && typeof beat?.segment.reply === 'string';
    const caption = waiting ? this.t(reviewing ? 'wb.reviewing' : 'wb.preparingNext')
      : state.caption || (state.phase === 'ready' ? this.t('wb.play') : '');
    if (this.captionEl.dataset.caption !== caption) {
      this.captionEl.dataset.caption = caption;
      this.captionEl.replaceChildren();
      renderInlineMath(this.captionEl, caption);
      if (caption === state.caption) this.glossary.caption(this.captionEl);
    }
    this.glossary.sync();
    this.syncQuick();
    this.captionEl.setAttribute('data-phase', state.phase);
  }

  private buildPenBar(): void {
    const doc = this.penBarEl.ownerDocument;
    this.penBarEl.replaceChildren();
    const tools: { tool: JotTool; label: string; cls: string }[] = [
      { tool: 'none', label: this.t('wb.selectTool'), cls: 'select' },
      { tool: 'pen', label: this.t('wb.pen'), cls: 'pen' },
      { tool: 'mark', label: this.t('wb.highlighter'), cls: 'highlighter' },
      { tool: 'eraser', label: this.t('wb.eraser'), cls: 'eraser' },
      { tool: 'text', label: this.t('wb.textTool'), cls: 'text' },
    ];
    for (const item of tools) {
      const el = this.button(this.penBarEl, item.label, () => this.setPenTool(item.tool), `dsh-grind-wb-tool-${item.cls}`);
      this.penButtons.push({ tool: item.tool, el });
    }
    this.button(this.penBarEl, this.t('wb.undo'), () => this.undoJots(), 'dsh-grind-wb-undo');

    const colorSelect = doc.createElement('select');
    colorSelect.setAttribute('aria-label', this.t('wb.color'));
    for (const color of JOT_COLORS) {
      const option = doc.createElement('option');
      option.value = color;
      option.textContent = color;
      colorSelect.appendChild(option);
    }
    this.penBarEl.appendChild(colorSelect);
    this.registerDomEvent(colorSelect, 'change', () => {
      if ((JOT_COLORS as readonly string[]).includes(colorSelect.value)) this.jotColor = colorSelect.value as JotColor;
    });

    const textInput = doc.createElement('input');
    textInput.type = 'text';
    textInput.placeholder = this.t('wb.jotPlaceholder');
    textInput.setAttribute('aria-label', this.t('wb.jotPlaceholder'));
    textInput.setAttribute('data-role', 'jot-text-input');
    this.penBarEl.appendChild(textInput);
    this.jotTextInput = textInput;
    this.registerDomEvent(textInput, 'input', () => { this.jotTextValue = textInput.value; });
    this.button(this.penBarEl, this.t('wb.jotAdd'), () => this.placeTextJotAtCenter(), 'dsh-grind-wb-jot-add');

    this.renderPenButtons();
  }

  private renderPenButtons(): void {
    for (const { tool, el } of this.penButtons) {
      const pressed = tool === 'circle' ? this.circleMode : this.penTool === tool && !this.circleMode;
      el.setAttribute('aria-pressed', String(pressed));
    }
  }

  private buildAskBar(): void {
    const doc = this.askBarEl.ownerDocument;
    this.askBarEl.replaceChildren();
    const chips = this.row(this.askBarEl, 'dsh-grind-wb-actions dsh-grind-wb-quick-ask');
    for (const key of ['wb.example', 'wb.repeat', 'wb.whyStep']) {
      const text = this.t(key);
      this.button(chips, text, () => {
        this.askInput.value = text;
        this.askInput.focus();
      });
    }
    this.button(this.askBarEl, this.t('wb.textAsk'), () => {
      this.setCircleMode(false);
      const selected = this.readSelection()?.words;
      if (selected) this.askInput.value = this.askInput.value ? `${this.askInput.value} ${selected}` : selected;
      this.askInput.focus();
    }, 'dsh-grind-wb-text-ask');

    this.askInput = doc.createElement('textarea');
    this.askInput.placeholder = this.t('wb.askPlaceholder');
    this.askInput.setAttribute('aria-label', this.t('wb.textAsk'));
    this.askInput.setAttribute('data-role', 'question-input');
    this.askInput.className = 'dsh-grind-wb-flex-fill dt2-answer-text';
    this.askBarEl.appendChild(this.askInput);
    attachSymbolPad(this, this.askBarEl, this.askInput, this.locale);
    const label = this.askBarEl.appendChild(doc.createElement('label'));
    label.className = 'dt2-wb-effort';
    label.appendChild(doc.createElement('span')).textContent = this.t('wb.effort');
    this.effortSelect = label.appendChild(doc.createElement('select'));
    this.effortSelect.className = 'dt2-input';
    this.effortSelect.dataset.dt2WbEffort = '';
    for (const level of EFFORTS) {
      const option = this.effortSelect.appendChild(doc.createElement('option'));
      option.value = level;
      option.textContent = this.t('wb.effort.' + level);
    }
    this.effortSelect.value = this.effort;
    this.registerDomEvent(this.effortSelect, 'change', () => {
      this.effort = EFFORTS.find(level => level === this.effortSelect.value) ?? 'default';
      savePlaybackPrefs({ effort: this.effort });
    });
    this.registerDomEvent(this.askInput, 'keydown', (event) => {
      if (event.key === 'Enter' && !event.isComposing && !event.shiftKey && !event.defaultPrevented) { event.preventDefault(); this.sendQuestion(); }
    });
    this.button(this.askBarEl, this.t('wb.send'), () => this.sendQuestion(), 'dsh-grind-wb-send-question dt2-btn-accent');
  }

  private renderCircleBar(): void {
    if (!this.circleBarEl) return;
    this.circleBarEl.replaceChildren();
    this.circleBarEl.hidden = !this.circleMode && !this.circled;
    const button = (action: string, label: string, text = label): void => {
      const el = this.circleBarEl.appendChild(this.el.ownerDocument.createElement('button'));
      el.type = 'button';
      el.className = 'dt2-btn';
      el.dataset.circleAction = action;
      el.setAttribute('aria-label', label);
      el.textContent = text;
    };
    if (this.circleMode) {
      const hint = this.circleBarEl.ownerDocument.createElement('span');
      hint.textContent = this.t('wb.circleHint');
      this.circleBarEl.appendChild(hint);
      button('cancel', this.t('wb.circleCancel'));
    }
    if (this.circled) {
      const chip = this.circleBarEl.ownerDocument.createElement('span');
      chip.setAttribute('data-role', 'circled-chip');
      chip.className = 'dsh-grind-wb-note';
      chip.textContent = `${this.circled.words} (${this.circled.at})`;
      this.circleBarEl.appendChild(chip);
      button('clear', this.t('wb.clearCircled'), '×');
    }
  }

  private renderCorrectBar(): void {
    this.correctBarEl.replaceChildren();
    this.correctBarEl.hidden = !this.correctTarget;
    if (!this.correctTarget) return;
    const doc = this.correctBarEl.ownerDocument;
    const target = this.correctTarget;
    const title = this.view?.segments.find((segment) => segment.id === target)?.title ?? target;
    const label = doc.createElement('span');
    label.textContent = `${this.t('wb.correct')}: ${title}`;
    this.correctBarEl.appendChild(label);
    const input = doc.createElement('input');
    input.type = 'text';
    input.placeholder = this.t('wb.correctPlaceholder');
    input.className = 'dsh-grind-wb-flex-fill';
    input.setAttribute('data-role', 'correct-input');
    this.correctBarEl.appendChild(input);
    this.button(this.correctBarEl, this.t('wb.send'), () => {
      const text = input.value.trim();
      if (!text) { this.setStatus(this.t('wb.askRequired')); return; }
      this.player.interrupt();
      this.player.asked(true);
      void this.options.classroom.correct(this.sessionKey, target, text).then(() => {
        this.correctTarget = null;
        this.renderCorrectBar();
        this.setStatus(this.t('wb.asking'));
      }).catch((error: unknown) => {
        this.player.asked(false);
        this.player.resume();
        this.setStatus(toGrindError(error).message);
      });
    }, 'dsh-grind-wb-correct-submit');
    this.button(this.correctBarEl, this.t('wb.circleCancel'), () => {
      this.correctTarget = null;
      this.renderCorrectBar();
    });
  }

  private sendQuestion(quick?: string): void {
    if (this.sendingQuestion) return;
    const rawText = quick ?? this.askInput.value.trim();
    const picked = quick ? null : this.circled ?? this.readSelection();
    // Older services only accept the step itself for a spoken quote.
    const spot = picked && !boardKey.test(picked.at)
      ? { ...picked, at: picked.at.replace(/\/said$/, '') } : picked;
    if (!rawText) {
      this.setStatus(this.t('wb.askRequired'));
      return;
    }
    this.sendingQuestion = true;
    this.effortSelect.disabled = true;
    this.requestVersion++;
    // Reserve the current segment ids before sending. A fast reply can arrive
    // via the service subscription while the prompt promise is still pending.
    this.player.asked(true);
    this.setStatus(this.t('wb.answering'));
    const payload: WhiteboardQuestion = {
      text: rawText, ...(spot ? { circled: spot } : {}),
      ...(this.effort !== 'default' ? { effort: this.effort } : {}),
    };
    void this.submitQuestion(payload).then(() => {
      if (this.disposed || quick) return;
      this.askInput.value = '';
      this.setAskOpen(false, true);
      this.setCircled(null);
    }).catch((error: unknown) => {
      if (this.disposed) return;
      this.player.asked(false);
      if (quick) this.player.resume();
      this.setStatus(toGrindError(error).message);
    }).finally(() => {
      this.sendingQuestion = false;
      this.effortSelect.disabled = false;
      if (!this.disposed) this.syncQuick();
    });
  }

  private async submitQuestion(payload: WhiteboardQuestion): Promise<void> {
    const send = this.options.integrations?.onAsk;
    if (send) await send(this.sessionKey, payload);
    else await this.options.classroom.ask(this.sessionKey, payload);
  }

  private readSelection(): Circled | null {
    const { active, beats } = this.player.getView();
    return selectedQuote(this.sheetEl, this.captionEl, beats[active]?.key);
  }

  private pickSelection(): void {
    const selection = this.readSelection();
    if (selection) this.setCircled(selection);
  }

  private onPlayerState(): void {
    if (this.disposed) return;
    this.updateTransport();
    this.renderGuessPanel();
    const signature = this.boardSignature();
    if (signature !== this.lastBoardSignature) this.renderBoard();
    else this.updateProgressiveUnits();
  }

  private boardSignature(): string {
    const state = this.player.getView();
    const replySignature = (this.view?.segments ?? []).map((segment: LectureView['segments'][number] & AskState) =>
      JSON.stringify([segment.id, segment.reply, segment.dropped, segment.anchor, segment.fixBypassed, segment.followup])).join(',') + '|' + (this.player.followupId ?? '');
    return `${state.active}|${state.beats.length}|${state.phase === 'paused' ? 'playing' : state.phase}|${state.caption}|${replySignature}|${this.player.progressOfBeat(state.active) >= 1 ? 'done' : 'part'}|${state.rate}|${state.reading}`;
  }

  private syncFromService(): void {
    // Service notifications are authoritative. An older refresh must not erase a reply.
    this.requestVersion++;
    const service = this.options.classroom.service;
    const view = service.peek(this.sessionKey);
    if (!view) return;
    this.applyView(view);
  }

  private applyView(view: LectureView, initial = false): void {
    const firstLoad = !this.view;
    const hasSegments = view.segments.some(segment => !segment.dropped);
    const prepared = this.waitingSince !== null && hasSegments;
    if (view.lecture.topic && view.lecture.topic !== this.view?.lecture.topic) {
      this.options.integrations?.onTitleLoaded?.(view.lecture.topic);
    }
    this.view = view;
    if (this.glossary.load(view.segments)) delete this.captionEl.dataset.caption;
    if (hasSegments) {
      this.waitingSince = null;
      this.lastRunError = null;
    } else this.waitingSince ??= Date.now();
    if (!this.saver.dirty && !this.drag) {
      this.jots = [...this.options.classroom.service.jots(this.sessionKey)];
      if (firstLoad) this.history.clear();
    }
    if (firstLoad || initial) {
      const prefs = playbackPrefs(view.lecture.rate ?? this.options.integrations?.getDefaultRate?.() ?? 1);
      this.soundOn = prefs.sound;
      this.selfRead = prefs.read;
      this.trying = prefs.trying;
      this.font = prefs.font;
      this.boardSize = prefs.size;
      this.applyTypography();
      this.player.setPace(prefs.pace);
      this.player.setRate(prefs.rate);
      this.player.setVoice(this.soundOn ? this.voice : silentVoice);
      this.player.setReading(this.selfRead);
      this.player.setOffer((this.options.offerGuesses ?? true) && this.trying !== 'listen');
    }
    const { cursor, furthest } = view.lecture as typeof view.lecture & { furthest?: PlaybackCursor };
    this.player.load(view.segments, resumeCursor(view.segments, cursor, furthest), view.lecture.raised, true);
    if (hasSegments) {
      const state = this.player.getView();
      const lines = state.beats.map((beat) => aloudOf(beat.step.say)).filter(Boolean);
      prefetchVoice(this.voice, lines, {
        lessonOpen: !this.disposed,
        muted: !this.soundOn,
        selfReading: state.reading,
        resumeAt: Math.max(0, state.active),
      });
    }
    if ((prepared && this.options.autoPlay !== false) || (initial && this.options.autoPlay && hasSegments)) {
      this.player.play();
    }
    this.updateTransport();
    this.renderAll(initial);
  }

  private renderAll(forcePanels: boolean): void {
    if (!this.groupsHostEl || this.disposed) return;
    this.renderBoard();
    this.renderJots();
    this.renderCircleBar();
    this.renderCorrectBar();
    this.renderGuessPanel();
    this.renderPanels(forcePanels);
  }

  private renderBoard(): void {
    if (!this.groupsHostEl) return;
    const wrap = this.sheetWrapEl;
    const scrollTop = wrap.scrollTop, scrollLeft = wrap.scrollLeft;
    const drafts = new Map([...this.el.querySelectorAll<HTMLTextAreaElement>('.dt2-wb-ask textarea')]
      .map(input => [input.closest<HTMLElement>('[data-at]')?.dataset.at, input.value]));
    if (this.boardScope) {
      this.removeChild(this.boardScope);
      this.boardScope = null;
    }
    const scope = this.addChild(new Component());
    this.boardScope = scope;
    this.groupsHostEl.replaceChildren();
    this.lastBoardSignature = this.boardSignature();
    const state = this.player.getView();
    const width = this.groupsHostEl.clientWidth || wrap.clientWidth || 560;
    const groups = foldBoard(state.beats, state.reading, this.view?.segments, width <= 610);
    const bySegment = new Map((this.view?.segments ?? []).map((segment) => [segment.id, segment]));
    const ctx = {
      owner: scope, player: this.player, view: state, width,
      t: (key: string, params?: Readonly<Record<string, string | number>>) => this.t(key, params),
      locale: this.locale,
      activeBeat: state.active,
      progressOf: (beat: number) => beat < 0 ? 1 : this.player.progressOfBeat(beat),
      elapsedMsOf: (beat: number) => beat < 0 ? Infinity : this.player.elapsedOf(beat),
      durationMsOf: (beat: number) => beat < 0 ? 0 : (this.player.durationOf(beat) || drawingMs(state.beats[beat]?.step ?? {say: ''}, speechMs(aloudOf(state.beats[beat]?.step.say ?? ''), state.rate))),
      onAnswer: (segmentId: string, reply: string | null) => this.answerSegment(segmentId, reply),
      onFollowUp: (id: string, move: AskFollowMove) => void this.followUp(id, move),
      onWonder: (text: string, _segmentId: string, edit?: Revise) => {
        this.player.interrupt();
        this.player.asked(true);
        void this.options.classroom.ask(this.sessionKey, { text, ...(edit ? { edit } : {}) })
          .catch((error: unknown) => { this.player.asked(false); this.player.resume(); this.setStatus(toGrindError(error).message); });
      },
      onReplayPart: (segmentId: string) => { this.player.replayFrom(segmentId); this.player.play(); },
      onCorrect: (segmentId: string) => {
        this.correctTarget = segmentId;
        this.renderCorrectBar();
        this.correctBarEl.querySelector<HTMLInputElement>('input')?.focus();
      },
      onRedraw: (segmentId: string) => {
        this.player.interrupt();
        this.player.asked(true);
        void segmentId;
        const zh = this.locale === 'zh';
        void this.options.classroom.ask(this.sessionKey, {
          text: zh ? '刚才那张图没有画出来，请换一种更简单的画法，用新的编号重画。' : 'That picture did not render. Please draw it again in a simpler way with a new id.',
        }).catch((error: unknown) => {
          this.player.asked(false);
          this.player.resume();
          this.setStatus(toGrindError(error).message);
        });
      },
      pointOverrides: this.pointOverrides,
      onPointMove: (item: { action: { id: string } }, point: { name?: string | undefined }, x: number, y: number) => {
        this.pointOverrides.set(`${item.action.id}:${point.name ?? 'p'}`, { x, y });
      },
      getPicture: (pick: string) => this.picturesCache.get(pick),
      requestPicture: (pick: string) => this.loadPicture(pick),
      ...(this.options.integrations?.renderExperiment ? { renderExperiment: this.options.integrations.renderExperiment } : {}),
      ...(this.options.integrations?.renderDocument ? { renderDocument: this.options.integrations.renderDocument } : {}),
      documentFocus: this.documentFocus,
      getDocumentPage: this.options.integrations?.getDocumentPage,
      labStore: this.labStore,
      onFrame: (fn: () => void) => this.player.onFrame(fn),
    };
    const covered = this.askCover.sync(groups, state, ctx);
    const showingDesk = this.retellCovered && !this.pendingSpot;
    this.sheetWrapEl.classList.toggle('is-board-covered', showingDesk);
    const previous = this.view?.lecture.retells?.at(-1);
    const desk = showingDesk ? deskOf(groups, at =>
      !!previous?.lines.some(line => line.circled?.at === at) ||
      !!previous?.back?.marks.some(mark => mark.shown?.at === at) ||
      !!previous?.back?.missed.some(miss => miss.shown?.at === at)) : null;
    this.sheetWrapEl.toggleAttribute('data-desk', !!desk);
    this.sheetEl.toggleAttribute('inert', showingDesk && !desk);
    if (desk) {
      renderDesk(this.groupsHostEl, desk, ctx);
      renderRings(this.sheetEl, this.view, this.circled);
      this.glossary.sync();
      return;
    }
    const kindMap = kindsIn(state.beats, state.reading);
    const splitSet = splitting(kindMap);
    const activeBeatObj = state.beats[state.active];
    const activeAt = state.phase === 'playing' && activeBeatObj ? `${activeBeatObj.segment.id}:${activeBeatObj.index}` : undefined;
    const haltedAt = (state.phase === 'paused' || state.phase === 'interrupted') && activeBeatObj ? `${activeBeatObj.segment.id}:${activeBeatObj.index}` : undefined;
    if (!groups.length) this.renderWaiting(scope);
    let lessonNo = 0;
    groups.forEach((group, index) => {
      if (group.kind === 'lesson' && !group.correction) lessonNo += 1;
      const previous = width > 610 && !state.reading && group.items.some(item => FIGURES.has(item.kind))
        ? earlierOf(groups, index) : [];
      if (previous.length) {
        const box = this.row(this.groupsHostEl, 'dt2-wb-earlier');
        box.setAttribute('role', 'group');
        box.setAttribute('aria-label', this.t('wb.earlier'));
        box.appendChild(box.ownerDocument.createElement('span')).textContent = this.t('wb.earlier');
        for (const entry of previous) {
          const link = guessButton(box, scope, '', () => this.locateAt(entry.at));
          link.dataset.dt2WbEarlier = entry.at;
          renderInlineMath(link, entry.text);
        }
      }
      const answered = group.instant === undefined ? undefined : answerDrawing(groups, index, state.beats);
      const items = answered ? [answered, ...group.items] : alongside(group.items, state.active, state.beats[state.active]);
      renderGroup(this.groupsHostEl, { ...group, items: items.filter(item => item !== covered) }, bySegment.get(group.segmentId), {
        ...ctx,
        lessonNumber: lessonNo,
        ...(activeAt ? { activeAt } : {}),
        ...(haltedAt ? { haltedAt } : {}),
        splitTwo: this.splitWide && splitSet.has(group.segmentId),
        figureScale: SIZE_PX[this.boardSize].figure,
        ...(kindMap.get(group.segmentId) ? { kinds: kindMap.get(group.segmentId)! } : {}),
      });
    });
    for (const input of this.el.querySelectorAll<HTMLTextAreaElement>('.dt2-wb-ask textarea')) {
      const value = drafts.get(input.closest<HTMLElement>('[data-at]')?.dataset.at);
      if (value && !input.value) input.value = value;
    }
    this.syncAnswerButtons();
    this.renderLessonActions(scope);
    this.glossary.board(this.groupsHostEl);
    this.glossary.sync();
    wrap.scrollTop = scrollTop;
    wrap.scrollLeft = scrollLeft;
    if (this.circled) highlightCircled(this.sheetEl, this.circled);
    renderRings(this.sheetEl, this.view, this.circled);
    this.renderJots();
    const focusKey = this.player.followupId
      ? groups.flatMap(group => group.items).find(item => item.kind === 'ask' && item.segmentId === this.player.followupId)?.at
      : covered ? undefined : focusOf(groups, state.beats, state.active);
    if (!focusKey) this.lastFocusKey = undefined;
    if (focusKey) {
      const placed = new Map([...this.groupsHostEl.querySelectorAll<HTMLElement>('[data-at]')].map(el => [el.dataset.at, el]));
      const practice = this.groupsHostEl.querySelector<HTMLElement>('[data-dt2-wb-followup="open"]');
      const target = practice ?? placed.get(focusKey) ?? [...this.groupsHostEl.querySelectorAll<HTMLElement>('[data-group-key]')]
        .find(el => el.dataset.groupKey === focusKey);
      if (target) attachKeepClear(scope, wrap, target, placed.get(pictureOf(groups, state.beats, state.active, FIGURES)));
      const key = practice ? focusKey + '/followup' : focusKey;
      if (key !== this.lastFocusKey) target?.scrollIntoView?.({ block: 'nearest' });
      this.lastFocusKey = key;
    }
  }

  private updateProgressiveUnits(): void {
    const state = this.player.getView();
    if (state.phase !== 'playing') {
      for (const pen of this.groupsHostEl.querySelectorAll<SVGElement>('.dt2-wb-pen')) {
        pen.removeAttribute('data-on');
      }
      return;
    }
    const activeItem = this.groupsHostEl.querySelector<HTMLElement>(`.dsh-grind-wb-item:is([data-kind="write"],[data-kind="derive"])[data-beat="${state.active}"]`);
    if (!activeItem) return;
    const progress = this.player.progressOfBeat(state.active);
    if (activeItem.getAttribute('data-kind') === 'write') {
      const units = activeItem.querySelectorAll<HTMLElement>('[data-u]');
      const limit = Math.ceil(units.length * progress);
      let lastVisible: HTMLElement | undefined;
      units.forEach((unit, index) => {
        const show = index < limit;
        unit.classList.toggle('dsh-grind-wb-unit-hidden', !show);
        unit.classList.toggle('dt2-wb-on', show);
        if (show) lastVisible = unit;
      });
      this.glossary.reveal(activeItem);
      const pen = activeItem.querySelector<SVGElement>('.dt2-wb-pen');
      const note = activeItem.querySelector<HTMLElement>('.dt2-wb-note');
      if (pen && note && progress < 1 && lastVisible && typeof lastVisible.getBoundingClientRect === 'function') {
        const origin = note.getBoundingClientRect();
        const rect = lastVisible.getBoundingClientRect();
        if (rect.width > 0 || rect.height > 0) {
          pen.toggleAttribute('data-on', true);
          pen.style.transform = `translate(${Math.round(rect.right - origin.left)}px, ${Math.round(rect.bottom - origin.top - 24)}px)`;
        }
      } else if (pen) {
        pen.removeAttribute('data-on');
      }
    } else if (activeItem.getAttribute('data-kind') === 'derive') {
      const rows = activeItem.querySelectorAll<HTMLElement>('[data-u]');
      const limit = Math.ceil(rows.length * progress);
      rows.forEach((row, index) => {
        const show = index < limit;
        row.style.display = show ? '' : 'none';
        row.toggleAttribute('data-on', show);
      });
    }
  }

  private setRetellCovered(covered: boolean): void {
    if (this.disposed || covered === this.retellCovered) return;
    this.retellCovered = covered;
    if (covered) this.retellScrollTop = this.sheetWrapEl.scrollTop;
    this.el.toggleAttribute('data-retell-covered', covered);
    this.renderBoard();
    this.sheetWrapEl.scrollTop = covered ? 0 : this.retellScrollTop;
    const toggle = this.retellHostEl.querySelector<HTMLButtonElement>('[data-role="desk-toggle"]');
    if (toggle) {
      toggle.textContent = this.t(covered ? 'wb.peekBoard' : 'wb.coverBoardAgain');
      toggle.setAttribute('aria-expanded', String(!covered));
    }
  }

  private renderPanels(force: boolean): void {
    this.syncQuick();
    this.updateQuote?.();
    const entering = this.retellOpen && !this.retellHostEl.childElementCount;
    if (!this.retellOpen) this.setRetellCovered(false);
    // The spoken session subscribes directly and owns the live microphone and draft.
    if (this.retellOpen && this.options.integrations?.renderRetell && this.retellHostEl.childElementCount) return;
    const retellState = (this.view?.lecture.retells ?? []).map((round) => `${round.no}:${round.back ? `${round.back.say}:${round.back.marks.length}` : 'open'}:${round.lines.length}`).join(',');
    const signature = `${this.notesOpen}|${this.retellOpen}|${this.draftLines.length}|${retellState}|${this.view?.segments.length ?? 0}|${this.circled?.at ?? ''}|${this.circled?.spots.join(',') ?? ''}`;
    if (!force && signature === this.lastPanelSignature) return;
    this.lastPanelSignature = signature;
    if (this.panelScope) {
      this.removeChild(this.panelScope);
      this.panelScope = null;
    }
    this.notesHostEl.replaceChildren();
    this.retellHostEl.replaceChildren();
    this.exportOutputEl = null;
    this.notesButton.setAttribute('aria-pressed', String(this.notesOpen));
    this.retellButton.setAttribute('aria-pressed', String(this.retellOpen));
    this.notesHostEl.hidden = !this.notesOpen;
    this.retellHostEl.hidden = !this.retellOpen;
    if (!this.notesOpen && !this.retellOpen) return;
    const scope = this.addChild(new Component());
    this.panelScope = scope;
    if (this.notesOpen && this.view) {
      renderNotesPanel(this.notesHostEl, {
        owner: scope,
        t: (key, params) => this.t(key, params),
        view: this.view,
        points: this.options.points ?? this.options.classroom.pointsOf(this.sessionKey),
        onExportMarkdown: () => this.exportMarkdown(),
        onExportSavedNotes: () => this.exportSavedNotes().then(() => undefined),
        onExportShared: () => this.exportSharedLesson(),
        onLocate: (at) => this.locateAt(at),
      });
      this.exportOutputEl = this.notesHostEl.querySelector<HTMLDivElement>('[data-export-output]');
    }
    if (this.retellOpen && this.view) {
      if (this.player.getView().phase === 'playing') this.player.pause();
      if (this.options.integrations?.renderRetell) {
        this.retellHostEl.replaceChildren();
        let active = true;
        scope.register(() => {
          if (this.pendingSpot) {
            this.pendingSpot = null;
            this.setCircleMode(false);
          }
        });
        const cleanup = this.options.integrations.renderRetell(this.retellHostEl, {
          owner: scope,
          view: this.view,
          locale: this.locale,
          subscribeLecture: (listener) =>
            this.options.classroom.service.subscribe(this.sessionKey, () => {
              const latest = this.options.classroom.service.peek(this.sessionKey);
              if (latest) listener(latest);
            }),
          pickBoardSpot: () => this.circled,
          subscribeRunning: (listener) => {
            this.runningListeners.add(listener);
            listener(this.isRunning());
            return () => this.runningListeners.delete(listener);
          },
          requestBoardSpot: (listener) => {
            if (!active) return;
            this.pendingSpot = listener;
            if (this.retellCovered) this.renderBoard();
            this.setCircleMode(true);
            this.retellHostEl.hidden = true;
          },
          locateAt: (at) => { if (active) this.locateAt(at); },
          onCoveredChange: (covered) => { if (active) this.setRetellCovered(covered); },
          tell: (lines) => this.options.classroom.tell(this.sessionKey, lines),
        });
        if (typeof cleanup === 'function') scope.register(cleanup);
        scope.register(() => { active = false; });
      } else {
        const state = this.player.getView();
        if (entering && state.phase === 'done' && deskOf(foldBoard(state.beats, false, this.view.segments))) {
          this.setRetellCovered(true);
        }
        renderRetellPanel(this.retellHostEl, {
          owner: scope,
          t: (key, params) => this.t(key, params),
          locale: this.locale,
          view: this.view,
          draftLines: this.draftLines,
          draftText: this.draftText,
          circled: this.circled,
          onDraftText: (text) => { this.draftText = text; },
          onAddLine: (text, circled) => {
            if (this.draftLines.length >= 12) return;
            this.draftLines = [...this.draftLines, { text, ...(circled ? { circled } : {}) }];
            this.draftText = '';
            this.renderPanels(true);
          },
          onRemoveLine: (index) => {
            this.draftLines = this.draftLines.filter((_, i) => i !== index);
            this.renderPanels(true);
          },
          onSubmit: async () => {
            if (this.draftText.trim() && this.draftLines.length < 12) {
              const text = this.draftText.trim();
              this.draftLines = [...this.draftLines, { text, ...(this.circled ? { circled: this.circled } : {}) }];
              this.draftText = '';
            }
            if (this.draftLines.length === 0) { this.setStatus(this.t('wb.askRequired')); return; }
            const lines = this.draftLines;
            this.draftLines = [];
            await this.options.classroom.tell(this.sessionKey, lines);
            this.renderPanels(true);
            this.setStatus(this.t('wb.asking'));
          },
          onLocate: (at) => this.locateAt(at),
          onClearCircled: () => this.setCircled(null),
        });
        const toggle = guessButton(this.retellHostEl, scope,
          this.t(this.retellCovered ? 'wb.peekBoard' : 'wb.coverBoardAgain'), () => this.setRetellCovered(!this.retellCovered));
        toggle.dataset.role = 'desk-toggle';
        toggle.setAttribute('aria-expanded', String(!this.retellCovered));
        this.retellHostEl.prepend(toggle);
      }
    }
  }

  private showExportText(text: string, message: string): void {
    if (!this.notesOpen) {
      this.notesOpen = true;
      this.retellOpen = false;
      this.renderPanels(true);
    }
    if (!this.exportOutputEl) {
      this.exportOutputEl = this.notesHostEl.querySelector<HTMLDivElement>('[data-export-output]');
    }
    if (!this.exportOutputEl) {
      this.exportOutputEl = this.notesHostEl.appendChild(this.el.ownerDocument.createElement('div'));
      this.exportOutputEl.setAttribute('data-export-output', 'true');
    }
    this.exportOutputEl.replaceChildren();
    const doc = this.el.ownerDocument;
    const status = doc.createElement('div');
    status.className = 'dsh-grind-wb-note';
    status.textContent = message;
    const area = doc.createElement('textarea');
    area.readOnly = true;
    area.value = text;
    area.className = 'dsh-grind-wb-export-area';
    area.setAttribute('data-role', 'export-text');
    this.exportOutputEl.append(status, area);
    this.setStatus(message);
  }

  async exportMarkdown(): Promise<void> {
    if (!this.view) return;
    const points = this.options.points ?? this.options.classroom.pointsOf(this.sessionKey) ?? [];
    const markdown = lessonSheetMarkdown(this.view, points);
    const request: LessonExportRequest = {
      kind: 'markdown',
      filename: `${this.options.lessonId}-notes.md`,
      markdown,
    };
    try {
      if (this.options.integrations?.exportLesson) {
        const result = await this.options.integrations.exportLesson(request);
        this.showExportText(markdown, result.path ? this.t('wb.exported', { path: result.path }) : result.message ?? this.t('wb.notes'));
        return;
      }
      if (this.options.controller) {
        const result = await this.options.controller.exportLessonNotes(this.options.courseId, this.options.lessonId);
        this.showExportText(markdown, this.t('wb.exported', { path: result.path }));
        return;
      }
      this.showExportText(markdown, this.t('wb.notes'));
    } catch (error) {
      this.setStatus(toGrindError(error).message);
    }
  }

  async exportSharedLesson(): Promise<void> {
    if (!this.view) return;
    const readPicture = async (pick: string): Promise<Picture | undefined> => this.picturesCache.get(pick) ?? await this.options.pictures?.read(pick);
    try {
      const shared: SharedLesson = await sharedOf(this.view, { read: readPicture });
      const request: LessonExportRequest = {
        kind: 'shared-lesson',
        filename: `${this.options.lessonId}-lesson.json`,
        data: shared,
      };
      if (this.options.integrations?.exportLesson) {
        const result = await this.options.integrations.exportLesson(request);
        const message = result.path ? this.t('wb.exported', { path: result.path }) : result.message ?? this.t('wb.shareReady', { count: shared.parts.length });
        this.showExportText(JSON.stringify(shared, null, 2), message);
      } else {
        this.showExportText(JSON.stringify(shared, null, 2), this.t('wb.shareReady', { count: shared.parts.length }));
      }
    } catch (error) {
      this.setStatus(toGrindError(error).message);
    }
  }

  async exportSavedNotes(): Promise<SavedNotes | null> {
    if (!this.view) return null;
    try { await this.flushJots(); } catch { return null; }
    if (!this.jots.length) { this.setStatus(this.t('wb.noJots')); return null; }
    const readPicture = async (pick: string): Promise<Picture | undefined> => this.picturesCache.get(pick) ?? await this.options.pictures?.read(pick);
    const saved = await notesOf(this.view, {
      jots: this.jots,
      look: { width: this.sheetEl.clientWidth || 800, font: 'system-ui', size: 'medium' },
      points: this.options.points ?? this.options.classroom.pointsOf(this.sessionKey),
      pictures: { read: readPicture },
    });
    if (this.options.integrations?.exportLesson) {
      await this.options.integrations.exportLesson({ kind: 'saved-notes', filename: `${this.options.lessonId}-notes.json`, data: saved });
      this.showExportText(JSON.stringify(saved, null, 2), this.t('wb.notes'));
    } else {
      this.showExportText(JSON.stringify(saved, null, 2), this.t('wb.notes'));
    }
    return saved;
  }

  private answerSegment(segmentId: string, reply: string | null): void {
    const segment = this.view?.segments.find((item) => item.id === segmentId);
    if (!segment || segment.reply !== undefined || this.answering.has(segmentId)) return;
    this.answering.add(segmentId);
    this.syncAnswerButtons();
    this.requestVersion++;
    void this.options.classroom.answer(this.sessionKey, segmentId, reply).then(() => {
      if (!this.disposed) this.syncFromService();
    }).catch((error: unknown) => this.setStatus(toGrindError(error).message))
      .finally(() => {
        this.answering.delete(segmentId);
        if (!this.disposed) this.syncAnswerButtons();
      });
  }

  private syncAnswerButtons(): void {
    for (const card of this.el.querySelectorAll<HTMLElement>('.dt2-wb-ask')) {
      const id = card.querySelector<HTMLElement>('[data-ask-segment]')?.dataset.askSegment;
      if (!id) continue;
      if (card.dataset.dt2WbAsk === 'open') {
        for (const button of card.querySelectorAll<HTMLButtonElement>('.dsh-grind-wb-choice, .dsh-grind-wb-skip, .dsh-grind-wb-answer-submit')) {
          button.disabled = this.answering.has(id);
        }
      }
      for (const button of card.querySelectorAll<HTMLButtonElement>('.dt2-wb-followup button, [data-dt2-wb-act="try-followup"]')) {
        button.disabled = !!this.following || (this.player.followupId !== undefined && this.player.followupId !== id);
      }
    }
  }

  private async followUp(id: string, move: AskFollowMove): Promise<void> {
    const { classroom } = this.options;
    if (this.following || (this.player.followupId && this.player.followupId !== id)) return;
    this.following = id;
    this.requestVersion++;
    if (move.act === 'open') this.player.holdFollowup(id);
    this.syncAnswerButtons();
    try {
      await classroom.followup(this.sessionKey, id, move);
      if (!this.disposed) this.syncFromService();
    } catch (error) {
      this.setStatus(toGrindError(error).message);
    } finally {
      // An acknowledged open without a saved attempt must not strand the dock.
      if (move.act === 'open') this.player.releaseFollowup(id);
      this.following = undefined;
      if (!this.disposed) this.syncAnswerButtons();
    }
  }

  private loadPicture(pick: string): void {
    if (this.picturesCache.has(pick) || this.picturesPending.has(pick) || !this.options.pictures) return;
    this.picturesPending.add(pick);
    void this.options.pictures.read(pick).then((picture) => {
      this.picturesPending.delete(pick);
      if (picture && !this.disposed) {
        this.picturesCache.set(pick, picture);
        this.renderBoard();
      }
    }).catch(() => this.picturesPending.delete(pick));
  }

  private renderGuessPanel(): void {
    if (!this.guessHostEl) return;
    const state = this.player.getView();
    const beat = state.beats[state.active];
    const action = beat?.step.do;
    if (state.phase !== 'guessing' || !action || ['chalk', 'plot', 'bars', 'molecule', 'ray', 'schematic'].includes(action.type)) {
      if (this.guessScope) { this.removeChild(this.guessScope); this.guessScope = null; }
      if (this.guessHostEl.childElementCount > 0) this.guessHostEl.replaceChildren();
      this.guessHostEl.removeAttribute('data-signature');
      this.guessFormOpen = false;
      return;
    }
    const invite = inviteOf(action);
    if (!beat || !action || invite === undefined) return;
    const key = `${beat.key}|${this.guessFormOpen}`;
    if (this.guessHostEl.getAttribute('data-signature') === key) return;
    this.guessHostEl.setAttribute('data-signature', key);
    if (this.guessScope) this.removeChild(this.guessScope);
    this.guessHostEl.replaceChildren();
    const scope = this.addChild(new Component());
    this.guessScope = scope;

    const doc = this.guessHostEl.ownerDocument;
    const box = doc.createElement('div');
    box.className = 'dsh-grind-wb-panel';
    box.setAttribute('data-panel', 'guess');
    const label = doc.createElement('div');
    label.className = 'dsh-grind-wb-line';
    renderInlineMath(label, invite);
    box.appendChild(label);
    const row = doc.createElement('div');
    row.className = 'dsh-grind-wb-toolbar';
    box.appendChild(row);
    guessButton(row, scope, this.t('wb.guessListen'), () => this.player.decide(null), 'dsh-grind-wb-guess-listen');
    guessButton(row, scope, this.t('wb.guessTry'), () => {
      this.guessFormOpen = true;
      this.guessDraft = defaultGuessFor(action);
      this.renderGuessPanel();
    }, 'dsh-grind-wb-guess-try');

    if (this.guessFormOpen) {
      const form = box.appendChild(doc.createElement('div'));
      if (action.type === 'circuit') {
        const draft = [...(this.guessDraft ?? action.ohms.map(() => 2))];
        this.guessDraft = draft;
        draft.forEach((current, i) => {
          const select = doc.createElement('select');
          for (const [value, labelText] of [['0', '0'], ['1', '1'], ['2', '2']] as const) {
            const option = doc.createElement('option');
            option.value = value;
            option.textContent = labelText;
            select.appendChild(option);
          }
          select.value = String(current);
          form.appendChild(select);
          scope.registerDomEvent(select, 'change', () => { draft[i] = Number(select.value); this.guessDraft = [...draft]; });
        });
      } else {
        let initial = this.guessDraft?.[0] ?? 0;
        if (action.type === 'physics') {
          const spec = modelOf(action.model);
          const scale = spec ? scaleOf(action.model, settings(spec, action)) : undefined;
          if (scale && (initial < scale.min || initial > scale.max)) initial = (scale.min + scale.max) / 2;
          this.guessDraft = [initial];
        }
        this.numberInput(form, scope, 'value', initial, (value) => { this.guessDraft = [value]; });
      }
      guessButton(form, scope, this.t('wb.send'), () => {
        const candidate = this.guessDraft ?? defaultGuessFor(action);
        if (guessIsValid(action, candidate)) {
          this.guessFormOpen = false;
          this.player.decide(candidate);
          this.guessHostEl.removeAttribute('data-signature');
        } else {
          this.setStatus(this.t('wb.askRequired'));
        }
      }, 'dsh-grind-wb-guess-submit');
    }
    this.guessHostEl.appendChild(box);
  }

  private numberInput(parent: HTMLElement, owner: Component, labelText: string, value: number, onChange: (value: number) => void): void {
    const doc = parent.ownerDocument;
    const label = doc.createElement('label');
    label.className = 'dsh-grind-wb-inline-label';
    const span = doc.createElement('span');
    span.textContent = labelText;
    const input = doc.createElement('input');
    input.type = 'number';
    input.value = String(value);
    owner.registerDomEvent(input, 'input', () => onChange(Number(input.value)));
    label.append(span, input);
    parent.appendChild(label);
  }

  private onPointerDown(event: PointerEvent): void {
    if (this.disposed || event.defaultPrevented || this.pan || this.drag || event.button > 1) return;
    const target = event.target as Element | null;
    if (!target || target.closest('button, input, textarea, select, a')) return;
    if (target.closest('.dt2-wb-page-view') && !this.circleMode && this.penTool === 'none') return;
    if (event.button === 1 && (this.circleMode || this.penTool !== 'none')) return;
    const sheetPoint = this.toReferencePoint(event.clientX, event.clientY);
    if (this.circleMode) {
      this.drag = {
        kind: 'circle',
        lastRefX: sheetPoint.x, lastRefY: sheetPoint.y, beforeJots: [], dropIds: new Set(), points: [], stroke: new CircleStroke(this.sheetEl, event),
      };
      event.preventDefault();
      return;
    }
    if (this.penTool === 'pen' || this.penTool === 'mark') {
      this.drag = {
        kind: 'stroke',
        lastRefX: sheetPoint.x, lastRefY: sheetPoint.y, beforeJots: [...this.jots], dropIds: new Set(), points: [sheetPoint.x, sheetPoint.y], strokeKind: this.penTool,
      };
      this.drawStrokePreview(this.drag.points, this.penTool);
      event.preventDefault();
      return;
    }
    if (this.penTool === 'eraser') {
      this.drag = {
        kind: 'erase',
        lastRefX: sheetPoint.x, lastRefY: sheetPoint.y, beforeJots: [...this.jots], dropIds: new Set(), points: [],
      };
      this.eraseAtPoint(sheetPoint.x, sheetPoint.y);
      event.preventDefault();
      return;
    }
    if (this.penTool === 'text') {
      if (this.jotTextValue.trim()) this.placeTextJot(sheetPoint.x, sheetPoint.y, this.jotTextValue.trim());
      else this.jotTextInput?.focus();
      return;
    }
    const hit = event.button === 1 ? undefined : [...this.jots].reverse().find(jot => {
      const shown = sheetJot(this.sheetEl, jot);
      return shown && jotHits(shown, sheetPoint.x, sheetPoint.y, 12);
    });
    if (hit) {
      this.drag = {
        kind: 'move',
        lastRefX: sheetPoint.x, lastRefY: sheetPoint.y, beforeJots: [...this.jots], dropIds: new Set(), points: [], moving: hit, movingId: hit.id,
      };
    } else if (event.pointerType !== 'touch' && canPan(target, event.button === 1)) {
      const viewport = this.sheetWrapEl;
      this.pan = { x: event.clientX, y: event.clientY, top: viewport.scrollTop, left: viewport.scrollLeft, pointer: event.pointerId };
      event.preventDefault();
    }
  }

  private onPointerMove(event: PointerEvent): void {
    if (this.pan && event.pointerId === this.pan.pointer) {
      const dx = event.clientX - this.pan.x, dy = event.clientY - this.pan.y;
      if (Math.hypot(dx, dy) < 4 && !this.sheetWrapEl.hasAttribute('data-panning')) return;
      this.sheetWrapEl.dataset.panning = '';
      this.sheetWrapEl.scrollTop = this.pan.top - dy;
      this.sheetWrapEl.scrollLeft = this.pan.left - dx;
      return;
    }
    const drag = this.drag;
    if (!drag || this.disposed) return;
    if (drag.kind === 'circle') {
      if (event.pointerId === drag.stroke?.pointer) drag.stroke?.move(event);
      return;
    }
    const point = this.toReferencePoint(event.clientX, event.clientY);
    const dx = point.x - drag.lastRefX, dy = point.y - drag.lastRefY;
    drag.lastRefX = point.x;
    drag.lastRefY = point.y;
    if (drag.kind === 'stroke') {
      const prevX = drag.points[drag.points.length - 2] ?? point.x, prevY = drag.points[drag.points.length - 1] ?? point.y;
      if (Math.hypot(point.x - prevX, point.y - prevY) < 1.5) return;
      drag.points.push(point.x, point.y);
      this.drawStrokePreview(drag.points, drag.strokeKind ?? 'pen');
    } else if (drag.kind === 'erase') {
      this.eraseAtPoint(point.x, point.y);
    } else if (drag.kind === 'move' && drag.moving && drag.movingId) {
      const moved = moveJot(drag.moving, dx, dy);
      drag.moving = moved;
      this.jots = this.jots.map((jot) => jot.id === drag.movingId ? moved : jot);
      this.renderJots();
    }
  }

  private onPointerUp(event: PointerEvent): void {
    if (this.pan && event.pointerId === this.pan.pointer) {
      this.pan = null;
      this.sheetWrapEl.removeAttribute('data-panning');
      return;
    }
    const drag = this.drag;
    if (!drag || (drag.stroke && drag.stroke.pointer !== event.pointerId)) return;
    this.drag = null;
    if (drag.kind === 'circle') {
      const found = drag.stroke?.finish(event);
      if (!found) { this.setStatus(this.t('wb.circleMissed')); return; }
      const locating = !!this.pendingSpot;
      this.setCircled(found);
      if (!locating && !this.retellOpen) this.setAskOpen(true);
      this.setCircleMode(false);
      return;
    }
    this.clearPenCanvas();
    if (drag.kind === 'stroke' && drag.points.length >= 4) {
      const kind = drag.strokeKind ?? 'pen';
      const stroke: Jot = kind === 'pen'
        ? { kind: 'pen', id: jotId(), at: this.nearestAt(), color: this.jotColor, unit: REF_JOT_WIDTH, dots: drag.points.slice(0, 800) }
        : { kind: 'mark', id: jotId(), at: this.nearestAt(), color: this.jotColor, unit: REF_JOT_WIDTH, dots: drag.points.slice(0, 800) };
      this.applyJotEdit({ put: [anchorJot(this.sheetEl, stroke)], drop: [] });
      return;
    }
    if (drag.kind === 'erase') {
      if (drag.dropIds.size > 0) {
        const change: JotChange = { put: [], drop: [...drag.dropIds] };
        this.history.record(drag.beforeJots, change);
        this.queueJotChange(change);
      }
      return;
    }
    if (drag.kind === 'move' && drag.moving && drag.movingId) {
      this.jots = drag.beforeJots;
      this.applyJotEdit({ put: [drag.moving], drop: [] });
    }
  }

  private cancelDrag(): void {
    this.pan = null;
    this.sheetWrapEl.removeAttribute('data-panning');
    if (!this.drag) return;
    const before = this.drag.beforeJots;
    const kind = this.drag.kind;
    this.drag.stroke?.cancel();
    this.drag = null;
    if (kind === 'erase' || kind === 'move') { this.jots = before; this.renderJots(); }
    this.clearPenCanvas();
  }

  private clearPenCanvas(): void {
    try {
      this.penCanvas.getContext('2d')?.clearRect(0, 0, this.penCanvas.width, this.penCanvas.height);
    } catch { /* canvas 2d optional in test DOM */ }
  }

  private drawStrokePreview(points: readonly number[], kind: 'pen' | 'mark'): void {
    try {
      const view = this.penCanvas.ownerDocument.defaultView;
      const ratio = view?.devicePixelRatio || 1;
      const width = Math.round((this.sheetEl.clientWidth || REF_JOT_WIDTH) * ratio);
      const height = Math.round((this.sheetEl.clientHeight || this.sheetEl.scrollHeight || 600) * ratio);
      if (this.penCanvas.width !== width) this.penCanvas.width = width;
      if (this.penCanvas.height !== height) this.penCanvas.height = height;
      const ctx = this.penCanvas.getContext('2d');
      if (!ctx) return;
      ctx.clearRect(0, 0, width, height);
      ctx.beginPath();
      const scale = width / REF_JOT_WIDTH;
      for (let i = 0; i + 1 < points.length; i += 2) {
        if (i === 0) ctx.moveTo(points[i]! * scale, points[i + 1]! * scale);
        else ctx.lineTo(points[i]! * scale, points[i + 1]! * scale);
      }
      // Canvas accepts a computed color, whereas SVG can use a theme variable directly.
      ctx.strokeStyle = this.jotColor === 'ink'
        ? view?.getComputedStyle(this.penCanvas).color || '#20242b'
        : JOT_COLOR_VALUES[this.jotColor];
      ctx.globalAlpha = kind === 'mark' ? 0.35 : 1;
      ctx.lineWidth = (kind === 'mark' ? 14 : 2.4) * scale;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.stroke();
    } catch { /* persisted as SVG on release */ }
  }

  private toReferencePoint(clientX: number, clientY: number): { x: number; y: number } {
    const rect = this.sheetEl.getBoundingClientRect();
    const width = this.sheetEl.clientWidth || rect.width || REF_JOT_WIDTH;
    const factor = REF_JOT_WIDTH / width;
    return { x: (clientX - rect.left) * factor, y: (clientY - rect.top) * factor };
  }

  private eraseAtPoint(x: number, y: number): void {
    if (!this.drag) return;
    const hits = this.jots.filter(jot => {
      const shown = sheetJot(this.sheetEl, jot);
      return shown && jotHits(shown, x, y, 12);
    });
    if (hits.length > 0) {
      for (const jot of hits) this.drag.dropIds.add(jot.id);
      this.jots = this.jots.filter(jot => !hits.includes(jot));
      this.renderJots();
    }
  }

  private nearestAt(): string {
    const cursor = this.view?.lecture.cursor;
    if (cursor) return stepKey(cursor.segmentId, cursor.step);
    return this.firstStepKey();
  }

  private firstStepKey(): string {
    const first = this.view?.segments.find((segment) => !segment.dropped)?.id ?? 's1';
    return `${first}:0`;
  }

  private placeTextJotAtCenter(): void {
    const text = this.jotTextValue.trim();
    if (!text) { this.setStatus(this.t('wb.askRequired')); return; }
    const viewport = this.sheetWrapEl;
    const scale = REF_JOT_WIDTH / (this.sheetEl.clientWidth || REF_JOT_WIDTH);
    const y = viewport.scrollTop + (viewport.clientHeight || this.sheetEl.clientHeight) / 2;
    this.placeTextJot(REF_JOT_WIDTH / 2, y * scale, text);
  }

  private placeTextJot(x: number, y: number, text: string): void {
    const jot: Jot = {
      kind: 'text', id: jotId(), at: this.nearestAt(), color: this.jotColor, unit: REF_JOT_WIDTH,
      x, y, text: text.slice(0, 1000),
    };
    this.applyJotEdit({ put: [anchorJot(this.sheetEl, jot)], drop: [] });
  }

  private renderJots(): void {
    if (!this.jotsSvg) return;
    const doc = this.jotsSvg.ownerDocument;
    const width = this.sheetEl.clientWidth || REF_JOT_WIDTH;
    const height = this.sheetEl.clientHeight || this.sheetEl.scrollHeight || 600;
    this.jotsSvg.setAttribute('viewBox', `0 0 ${width} ${height}`);
    this.jotsSvg.replaceChildren();
    for (const el of this.groupsHostEl.querySelectorAll('.dsh-grind-wb-lit')) el.classList.remove('dsh-grind-wb-lit');
    for (const original of this.jots) {
      const jot = sheetJot(this.sheetEl, original);
      if (!jot) continue;
      if (jot.kind === 'pen' || jot.kind === 'mark') {
        const scale = width / jot.unit;
        const scaledDots = jot.dots.map((value) => value * scale);
        const poly = doc.createElementNS(SVG_NS, 'polyline');
        poly.setAttribute('points', dotsToPolyline(scaledDots));
        poly.setAttribute('fill', 'none');
        poly.setAttribute('stroke', JOT_COLOR_VALUES[jot.color]);
        poly.setAttribute('stroke-width', String((jot.kind === 'mark' ? 14 : 2.4) * scale));
        if (jot.kind === 'mark') poly.setAttribute('stroke-opacity', '0.35');
        poly.setAttribute('stroke-linecap', 'round');
        poly.setAttribute('stroke-linejoin', 'round');
        poly.setAttribute('data-jot-id', jot.id);
        poly.setAttribute('data-at', jot.at);
        this.jotsSvg.appendChild(poly);
      } else if (jot.kind === 'text') {
        const scale = width / jot.unit;
        const textEl = doc.createElementNS(SVG_NS, 'text');
        textEl.setAttribute('x', String(jot.x * scale));
        textEl.setAttribute('y', String(jot.y * scale));
        textEl.setAttribute('font-size', String(JOT_FONT_SIZE * scale));
        textEl.setAttribute('fill', JOT_COLOR_VALUES[jot.color]);
        textEl.setAttribute('data-jot-id', jot.id);
        textEl.setAttribute('data-at', jot.at);
        for (const [index, line] of jot.text.split('\n').entries()) {
          const span = textEl.appendChild(doc.createElementNS(SVG_NS, 'tspan'));
          span.setAttribute('x', String(jot.x * scale));
          span.setAttribute('y', String((jot.y + index * JOT_LINE_HEIGHT) * scale));
          span.textContent = line;
        }
        this.jotsSvg.appendChild(textEl);
      } else if (jot.kind === 'lit') {
        const item = [...this.groupsHostEl.querySelectorAll<HTMLElement>('[data-at]')].find((el) => el.getAttribute('data-at') === jot.at);
        for (const el of item?.querySelectorAll<HTMLElement>('[data-spot]') ?? []) {
          if (jot.spots.includes(el.getAttribute('data-spot') ?? '')) el.classList.add('dsh-grind-wb-lit');
        }
      }
    }
  }

  private queueJotChange(change: JotChange): void {
    this.saver.queue(change);
    this.scheduleJotSave();
  }

  private scheduleJotSave(delay = 450): void {
    if (this.jotTimer !== undefined) window.clearTimeout(this.jotTimer);
    this.jotTimer = window.setTimeout(() => this.autosave(), delay);
  }

  private async cancelRun(): Promise<void> {
    if (this.options.controller) await this.options.controller.cancel(this.options.courseId).catch(() => undefined);
    this.player.pause();
    this.setStatus(this.t('wb.cancelRun'));
  }

  private onKeyDown(event: KeyboardEvent): void {
    const target = event.target as HTMLElement | null;
    if (event.key === 'Escape' && !event.defaultPrevented) {
      if (this.circleMode) this.setCircleMode(false);
      else if (!this.askBarEl.hidden) this.setAskOpen(false);
      else if (!this.popEl.hidden) {
        this.setTuneOpen(false);
        this.tuneButton.focus();
      } else if (!this.penBarEl.hidden) this.setPenBarOpen(false);
      else if (this.notesOpen || this.retellOpen) {
        this.notesOpen = this.retellOpen = false;
        this.renderPanels(true);
      } else return;
      event.preventDefault();
      return;
    }
    const inInput = target?.tagName === 'INPUT' || target?.tagName === 'TEXTAREA' || target?.tagName === 'SELECT';
    if (inInput || event.defaultPrevented) return;
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'z') {
      event.preventDefault();
      this.undoJots();
      return;
    }
    if (target?.closest('button, [role=slider], [contenteditable], .dt2-wb-page-view')) return;
    if (event.code === 'Space' || event.key === ' ') {
      event.preventDefault();
      this.togglePlay();
    } else if (event.key === 'ArrowRight') this.player.nextStep();
  }

  private isRunning(): boolean {
    return this.agentRunning || !!this.options.integrations?.isRunning?.(this.sessionKey);
  }

  private updateRun(running: boolean, error?: string): void {
    if (this.disposed) return;
    this.agentRunning = running;
    this.syncQuick();
    if (running) {
      if (this.lastRunError && this.waitingSince !== null) this.waitingSince = Date.now();
      this.lastRunError = null;
    } else if (error) {
      this.lastRunError = error;
      this.setStatus(error);
    }
    this.updateWaiting(true);
  }

  private showWait(counter: HTMLElement, elapsed: number): void {
    const seconds = Math.max(0, Math.floor(elapsed / 1000));
    const min = Math.floor(seconds / 60);
    const time = this.locale === 'zh'
      ? min ? min + '分' + seconds % 60 + '秒' : seconds + ' 秒'
      : (min ? min + 'm ' : '') + seconds % 60 + 's';
    counter.textContent = this.t('wb.waited', { time }) + (seconds > 150 ? ' · ' + this.t('wb.waitLonger') : '');
  }

  private updateWaiting(force = false): void {
    if (this.disposed) return;
    const running = this.isRunning();
    const changed = running !== this.lastRunning;
    if (changed) {
      this.lastRunning = running;
      for (const listener of this.runningListeners) listener(running);
    }
    if (this.waitingSince === null && this.view) {
      if ((changed || force) && this.player.getView().phase === 'part-end') { this.updateTransport(); this.renderBoard(); }
      return;
    }
    const elapsed = Date.now() - (this.waitingSince ?? Date.now());
    const counter = this.groupsHostEl.querySelector<HTMLElement>('.dt2-wb-waited');
    if (force || changed || (counter && elapsed >= WAIT_TIMEOUT_MS && !running && !this.requestingLesson)) {
      this.renderBoard();
    } else if (counter) this.showWait(counter, elapsed);
  }

  private renderWaiting(owner: Component): void {
    const { classroom, integrations, onBack } = this.options;
    const card = this.row(this.groupsHostEl, 'dt2-wb-wait');
    card.dataset.role = 'board-empty';
    if (this.view?.segments.some(segment => !segment.dropped)) {
      card.appendChild(card.ownerDocument.createElement('strong')).textContent = this.view.lecture.topic;
      guessButton(card, owner, this.t('wb.play'), () => this.player.play(), 'dt2-btn-accent');
      return;
    }
    this.waitingSince ??= Date.now();
    const elapsed = Date.now() - this.waitingSince;
    const running = this.isRunning();
    const retry = !running && !this.requestingLesson && (this.lastRunError || elapsed >= WAIT_TIMEOUT_MS);
    const face = createTutorFace(card.ownerDocument, { size: 52, mood: retry ? 'calm' : 'think' });
    if (face) card.appendChild(face);
    const title = card.appendChild(card.ownerDocument.createElement('strong'));
    title.setAttribute('role', 'status');
    if (retry) {
      title.textContent = this.lastRunError || this.t('wb.noSegments');
      const actions = this.row(card, 'dsh-grind-wb-actions');
      guessButton(actions, owner, this.t('wb.retryLesson'), () => void this.requestLesson(), 'dsh-grind-wb-retry dt2-btn-accent');
      if (onBack) guessButton(actions, owner, this.t('wb.backCourse'), onBack);
      return;
    }
    title.textContent = this.t(running || this.requestingLesson ? 'wb.preparing' : 'wb.waiting');
    this.showWait(this.row(card, 'dt2-wb-waited'), elapsed);
    const goal = classroom.metaOf?.(this.sessionKey)?.goal;
    if (goal) this.row(card, 'dsh-grind-wb-goal').textContent = goal;
    const points = this.options.points ?? classroom.pointsOf?.(this.sessionKey);
    if (points?.length) {
      const list = card.appendChild(card.ownerDocument.createElement('ul'));
      for (const point of points) list.appendChild(card.ownerDocument.createElement('li')).textContent = point;
    }
    if (integrations?.onOpenSample) guessButton(card, owner, this.t('wb.sample'), integrations.onOpenSample);
  }

  private async requestLesson(): Promise<void> {
    if (this.requestingLesson || this.isRunning()) return;
    const { classroom, courseId, lessonId } = this.options;
    this.requestingLesson = true;
    this.lastRunError = null;
    this.setStatus('');
    if (this.waitingSince !== null) this.waitingSince = Date.now();
    this.renderBoard();
    try {
      if (this.view) await classroom.continueLesson(this.sessionKey);
      else {
        const view = await classroom.openLesson(courseId, lessonId);
        if (!this.disposed) this.applyView(classroom.service.peek(this.sessionKey) ?? view);
      }
    } catch (error) {
      this.updateRun(false, toGrindError(error).message);
    } finally {
      this.requestingLesson = false;
      if (!this.disposed) this.renderBoard();
    }
  }

  private renderLessonActions(owner: Component): void {
    if (this.player.followupId) return;
    const { phase, hasNext } = this.player.getView();
    if (phase === 'part-end' && !hasNext && !this.isRunning() && !this.requestingLesson) {
      guessButton(this.groupsHostEl, owner, this.t('wb.continue'), () => void this.requestLesson(), 'dsh-grind-wb-continue dt2-btn-accent');
    }
    if (phase !== 'done') return;
    const doc = this.groupsHostEl.ownerDocument;
    const { courseId, lessonId, integrations, onBack } = this.options;
    const end = this.row(this.groupsHostEl, 'dt2-wb-end');
    const burstColors = ['var(--dt2-accent)', 'var(--dt2-coral)', 'var(--dt2-amber)', 'var(--dt2-teal)', 'var(--dt2-plum)', 'var(--dt2-green)'];
    const burst = doc.createElementNS(SVG_NS, 'svg');
    burst.setAttribute('class', 'dt2-wb-burst');
    burst.setAttribute('viewBox', '-100 -100 200 200');
    burst.setAttribute('aria-hidden', 'true');
    for (let i = 0; i < 12; i++) {
      const angle = (i / 12) * Math.PI * 2;
      const r1 = 56;
      const r2 = i % 2 === 0 ? 94 : 80;
      const ray = doc.createElementNS(SVG_NS, 'path');
      ray.setAttribute('d', `M${(Math.cos(angle) * r1).toFixed(1)} ${(Math.sin(angle) * r1).toFixed(1)}L${(Math.cos(angle) * r2).toFixed(1)} ${(Math.sin(angle) * r2).toFixed(1)}`);
      ray.setAttribute('stroke', burstColors[i % burstColors.length]!);
      ray.setAttribute('pathLength', '1');
      burst.appendChild(ray);
    }
    end.appendChild(burst);
    const bye = createTutorReaction(doc, 'bye');
    if (bye) end.appendChild(bye);
    const heading = end.appendChild(doc.createElement('h3'));
    heading.textContent = this.t('wb.endTitle');
    const aliveCount = (this.view?.segments ?? []).filter((s) => !s.dropped).length;
    const facts = end.appendChild(doc.createElement('p'));
    facts.className = 'dt2-wb-end-facts';
    facts.textContent = this.t('wb.endFacts', { segments: aliveCount });

    const card = this.row(end, 'dt2-row dt2-wb-endcard dsh-grind-wb-actions');
    const add = (key: string, fn?: (course: CourseId, lesson: string) => void, primary = false): void => {
      if (fn) guessButton(card, owner, this.t(key), () => fn(courseId, lessonId), primary ? 'dt2-btn-accent' : undefined);
    };
    add('wb.quiz', integrations?.onOpenQuiz, true);
    add('wb.work', integrations?.onOpenWork);
    guessButton(card, owner, this.t('wb.retell'), () => {
      this.retellOpen = true;
      this.notesOpen = false;
      this.renderPanels(true);
    });
    add('wb.nextLesson', integrations?.onNextLesson);
    if (onBack) guessButton(card, owner, this.t('wb.backRoute'), onBack);
    if (this.view) renderPauses(end, owner, this.view, key => this.t(key), at => this.locateAt(at));

    const sheet: LessonSheet | undefined = this.view
      ? sheetOf(this.view.segments, this.options.points ?? this.options.classroom.pointsOf(this.sessionKey))
      : undefined;
    if (sheet) {
      const sheetCard = end.appendChild(doc.createElement('section'));
      sheetCard.className = 'dt2-wb-sheetcard';
      const sh = sheetCard.appendChild(doc.createElement('h4'));
      sh.appendChild(createIcon(doc, 'note', 16));
      sh.appendChild(doc.createElement('span')).textContent = this.t('wb.notes');
      const noteBody = sheetCard.appendChild(doc.createElement('div'));
      noteBody.className = 'dt2-wb-sheetnote';
      if (sheet.words.length > 0) {
        const dl = noteBody.appendChild(doc.createElement('dl'));
        for (const word of sheet.words) {
          const item = dl.appendChild(doc.createElement('div'));
          const dt = item.appendChild(doc.createElement('dt'));
          dt.appendChild(doc.createElement('b')).textContent = word.word;
          const en = englishOf(word);
          if (en) dt.appendChild(doc.createElement('i')).textContent = en;
          const dd = item.appendChild(doc.createElement('dd'));
          renderInlineMath(dd, word.def);
          if (word.tex) {
            const texSpan = dd.appendChild(doc.createElement('span'));
            texSpan.className = 'dt2-wb-sheet-tex';
            renderInlineMath(texSpan, `$${word.tex}$`);
          }
        }
      }
      for (const [kind, key, lines] of [
        ['learned', 'wb.learned', sheet.learned],
        ['careful', 'wb.careful', sheet.careful ?? []],
      ] as const) {
        if (!lines.length) continue;
        const sec = noteBody.appendChild(doc.createElement('section'));
        sec.dataset.kind = kind;
        const h5 = sec.appendChild(doc.createElement('h5'));
        h5.appendChild(createIcon(doc, kind === 'learned' ? 'check' : 'alert', 14));
        h5.appendChild(doc.createElement('span')).textContent = this.t(key);
        const ul = sec.appendChild(doc.createElement('ul'));
        for (const line of lines) {
          const li = ul.appendChild(doc.createElement('li'));
          renderInlineMath(li, line);
        }
      }
    }
  }

  private setStatus(text: string): void {
    if (!this.statusEl || this.disposed) return;
    this.statusEl.textContent = text;
    if (this.statusTimer !== undefined) window.clearTimeout(this.statusTimer);
    this.statusTimer = window.setTimeout(() => {
      this.statusEl.textContent = '';
      this.statusTimer = undefined;
    }, 5000);
  }

  private button(parent: HTMLElement, text: string, onClick: () => void, className?: string): HTMLButtonElement {
    return guessButton(parent, this, text, onClick, className);
  }
}

function guessButton(parent: HTMLElement, owner: Component, text: string, onClick: () => void, className?: string): HTMLButtonElement {
  const doc = parent.ownerDocument;
  const el = doc.createElement('button');
  el.type = 'button';
  el.textContent = text;
  el.className = className ? `dt2-btn ${className}` : 'dt2-btn';
  parent.appendChild(el);
  owner.registerDomEvent(el, 'click', onClick);
  return el;
}

export interface WhiteboardRouteOptions {
  readonly classroom?: LectureClassroom;
  readonly classroomFor?: (ctx: ShellRouteContext) => LectureClassroom;
  readonly voice?: Voice | ((ctx: ShellRouteContext) => Voice | undefined);
  readonly pictures?: Pick<PictureLibrary, 'read'>;
  readonly integrations?: WhiteboardIntegrationPorts;
  readonly glass?: boolean;
  readonly autoPlay?: boolean;
}

/** Route factory for the frozen shell route registry (`routes: { whiteboard: createWhiteboardRouteRenderer(...) }`). */
export function createWhiteboardRouteRenderer(options: WhiteboardRouteOptions = {}): RouteRenderer {
  return async (ctx: ShellRouteContext) => {
    const route = ctx.route;
    if (route.kind !== 'whiteboard') return;
    const classroom = options.classroom ?? options.classroomFor?.(ctx);
    registerBoardMessages(ctx.i18n);
    if (!classroom) {
      const root = ctx.containerEl.appendChild(ctx.containerEl.ownerDocument.createElement('div'));
      root.className = 'dsh-grind-wb-missing-classroom';
      const message = root.appendChild(ctx.containerEl.ownerDocument.createElement('div'));
      message.textContent = ctx.i18n.t('whiteboard.unavailable');
      ctx.controls.button(root, ctx.component, {
        text: ctx.i18n.t('whiteboard.openLesson'),
        onClick: () => {
          void ctx.controller.openLesson(route.courseId, route.lessonId, ctx.signal)
            .then(() => ctx.refresh())
            .catch(() => undefined);
        },
      });
      return { dispose: () => root.remove() };
    }
    let reviewMode = options.integrations?.reviewMode;
    if (reviewMode === undefined && options.integrations?.onSetPace && ctx.data.listCourses) {
      const courses = await ctx.data.listCourses(ctx.signal).catch(() => []);
      if (ctx.signal.aborted) return;
      reviewMode = courses.find(course => course.courseId === route.courseId)?.kind === 'review';
    }
    const voice = typeof options.voice === 'function' ? options.voice(ctx) : options.voice;
    const view = new WhiteboardClassroomView({
      parentEl: ctx.containerEl,
      onBack: ctx.back,
      app: ctx.app,
      courseId: route.courseId,
      lessonId: route.lessonId,
      classroom,
      i18n: ctx.i18n,
      events: ctx.events,
      controller: ctx.controller,
      ...(voice ? { voice } : {}),
      ...(options.pictures ? { pictures: options.pictures } : {}),
      integrations: {
        ...options.integrations,
        ...(reviewMode !== undefined ? { reviewMode } : {}),
        onTitleLoaded: (title) => {
          ctx.updateChrome({ lessonTitle: title });
          options.integrations?.onTitleLoaded?.(title);
        },
      },
      ...(options.glass !== undefined ? { glass: options.glass } : {}),
      ...(options.autoPlay !== undefined ? { autoPlay: options.autoPlay } : {}),
    });
    ctx.component.addChild(view);
    return {
      dispose: () => {
        ctx.component.removeChild(view);
      },
      refresh: () => view.refresh(),
    };
  };
}
