import { Component } from 'obsidian';

import type { Gap } from '../../core/model/lecture/retell';
import { countHeard, gapsOf, piecesOf } from '../../core/model/lecture/retell';
import { shownOf } from '../../core/model/lecture/said';
import type { Circled, LectureView, Locale } from '../../core/model/lecture/types';
import type { FeynmanRetellSession, RetellSessionState } from '../../core/voice/retellSession';
import { createDiv, createEl, createSpan } from '../shared/dom';
import { RETELL_COPY } from './copy';

type Copy = (typeof RETELL_COPY)[keyof typeof RETELL_COPY];

export interface SpokenRetellComponentOptions {
  readonly containerEl: HTMLElement;
  readonly session: FeynmanRetellSession;
  readonly locale?: Locale | undefined;
  readonly subscribeLecture?: ((listener: (view: LectureView) => void) => () => void) | undefined;
  readonly isAgentRunning?: (() => boolean) | undefined;
  readonly pickBoardSpot?: (() => Circled | null) | undefined;
}

export class SpokenRetellComponent extends Component {
  private readonly copy: Copy;
  private root: HTMLDivElement | undefined;
  private isLoaded = false;

  constructor(private readonly options: SpokenRetellComponentOptions) {
    super();
    this.copy = RETELL_COPY[options.locale ?? 'zh'];
  }

  override onload(): void {
    this.isLoaded = true;
    const doc = this.options.containerEl.ownerDocument;
    this.root = createDiv({ className: 'dsh-grind-spoken-retell', attrs: { 'data-retell-panel': '1' } }, doc);
    this.options.containerEl.appendChild(this.root);
    this.registerDomEvent(this.root, 'click', (ev) => {
      void this.onClick(ev);
    });
    this.registerDomEvent(this.root, 'input', (ev) => {
      const target = ev.target as HTMLTextAreaElement | null;
      if (target?.getAttribute('data-input') === 'draft') this.options.session.write(target.value);
    });
    const unsubscribe = this.options.session.subscribe(() => this.render());
    this.register(unsubscribe);
    if (this.options.subscribeLecture) {
      const off = this.options.subscribeLecture((view) => {
        this.options.session.updateView(view);
      });
      this.register(off);
    }
    this.register(() => {
      this.options.session.dispose();
      this.root?.remove();
      this.root = undefined;
    });
    this.render();
  }

  override onunload(): void {
    this.isLoaded = false;
    this.options.session.dispose();
  }

  dispose(): void {
    if (this.isLoaded) this.unload();
    else this.onunload();
  }

  private async onClick(ev: MouseEvent): Promise<void> {
    const target = ev.target as HTMLElement | null;
    const button = target?.closest<HTMLElement>('[data-action]');
    if (!button) return;
    const action = button.getAttribute('data-action');
    const session = this.options.session;
    const state = session.state;
    switch (action) {
      case 'start': session.start(); break;
      case 'decline': session.decline(); break;
      case 'show': session.show(); break;
      case 'close': session.close(); break;
      case 'again': session.again(); break;
      case 'reuse': session.reuse(); break;
      case 'mic-toggle':
        if (state.mic === 'on' || state.mic === 'stopping') await session.pauseMic();
        else await session.startMic();
        break;
      case 'use-local': await session.switchWay('local'); break;
      case 'use-cloud': await session.switchWay('cloud'); break;
      case 'type-toggle': session.type(!state.typing); break;
      case 'draft-add': session.add(); break;
      case 'unpoint': session.unpoint(); break;
      case 'point-board': {
        const spot = this.options.pickBoardSpot?.();
        if (spot) session.point(spot);
        else session.point(null);
        break;
      }
      case 'peek': session.peek(); break;
      case 'line-change': {
        const idx = Number(button.getAttribute('data-line'));
        if (Number.isInteger(idx) && idx >= 0) session.change(idx);
        break;
      }
      case 'line-drop': {
        const idx = Number(button.getAttribute('data-line'));
        if (Number.isInteger(idx) && idx >= 0) session.drop(idx);
        break;
      }
      case 'retry-transcribe': session.retryTranscription(); break;
      case 'finish': await session.finish(); break;
      case 'skip-pending': await session.skipPendingAndSubmit(); break;
      case 'retry-submit': session.retrySubmit(); break;
      case 'gap-hear': {
        const id = button.getAttribute('data-id');
        const gap = state.gaps.find((g) => g.id === id);
        if (gap) session.hear(gap);
        break;
      }
      default:
        return;
    }
    this.render();
  }

  private render(): void {
    const root = this.root;
    if (!root) return;
    const doc = root.ownerDocument;
    const s = this.options.session.state;
    const c = this.copy;
    root.replaceChildren();
    root.appendChild(createEl('h4', { text: c.retell }, doc));
    root.appendChild(createDiv({ className: 'dsh-grind-retell-tag', text: c.feynman }, doc));

    if (!s.on) {
      if (s.declined && !s.open && !s.last) {
        root.appendChild(createDiv({ text: c.retellNoted }, doc));
        root.appendChild(this.btn('start', c.retellStart));
        return;
      }
      const summary = s.last
        ? (() => {
            const facts = countHeard(s.last);
            const pending = facts.unreviewed?.length ?? 0;
            const unrev = pending ? ` ${c.unreviewedNote(pending)}` : '';
            return c.retellDone(s.rounds, facts.right, facts.left) + unrev;
          })()
        : s.open ? c.retellListening : c.retellWhy;
      root.appendChild(createDiv({ text: summary, attrs: { 'data-role': 'retell-summary' } }, doc));
      root.appendChild(this.btn('start', c.retellStart, 'start'));
      if (s.open || s.last) root.appendChild(this.btn('show', s.open ? c.retellBack : c.retellSee, 'show'));
      if (s.last) root.appendChild(this.btn('again', c.retellAgain, 'again'));
      if (!s.open && !s.last) root.appendChild(this.btn('decline', c.retellNo, 'decline'));
      return;
    }

    if (s.stage === 'tell') {
      this.renderTell(root, doc, s);
      return;
    }
    if (s.stage === 'wait') {
      this.renderWait(root, doc, s);
      return;
    }
    this.renderHeard(root, doc, s);
  }

  private renderTell(root: HTMLDivElement, doc: Document, s: RetellSessionState): void {
    const c = this.copy;
    root.appendChild(createDiv({ text: s.typing ? c.tellHow : c.tellMore, attrs: { 'data-role': 'tell-how' } }, doc));
    if (s.covered) root.appendChild(createDiv({ text: c.covered, attrs: { 'data-role': 'covered-hint' } }, doc));
    root.appendChild(this.btn('peek', s.covered ? c.peek : c.cover, 'peek'));

    if (s.earKind) root.appendChild(createDiv({ text: c.talkNotes[s.earKind], attrs: { 'data-role': 'asr-privacy-note' } }, doc));
    root.appendChild(this.btn('use-local', this.localeLabel('local')));
    root.appendChild(this.btn('use-cloud', this.localeLabel('cloud')));

    if (s.talkLack) {
      const lack = s.talkLack as keyof typeof c.talkLack;
      root.appendChild(createDiv({ className: 'dsh-grind-retell-lack', text: c.talkLack[lack] ?? c.talkLack.unknown, attrs: { 'data-role': 'asr-lack' } }, doc));
    }
    if (s.talkTrouble) {
      root.appendChild(createDiv({ className: 'dsh-grind-retell-trouble', text: c.talkTrouble[s.talkTrouble] ?? c.talkTrouble.failed, attrs: { 'data-role': 'asr-trouble' } }, doc));
    }
    if (s.pending > 0 && s.talkTrouble) {
      root.appendChild(createDiv({ text: c.talkKept(s.pending), attrs: { 'data-role': 'asr-pending' } }, doc));
      root.appendChild(this.btn('retry-transcribe', c.talkRetry, 'retry-transcribe'));
    }
    if (s.notice === 'pending-unresolved') {
      root.appendChild(createDiv({ text: c.talkPendingNotice, attrs: { 'data-role': 'pending-notice' } }, doc));
      root.appendChild(this.btn('skip-pending', c.talkSkip, 'skip-pending'));
    } else if (s.notice === 'empty') {
      root.appendChild(createDiv({ text: c.emptyLines, attrs: { 'data-role': 'empty-notice' } }, doc));
    }

    const micLabel = s.mic === 'opening' ? c.talkOpening : s.mic === 'on' ? c.talkPause : s.mic === 'stopping' ? c.talkOpening : c.talkStart;
    const micBtn = this.btn('mic-toggle', micLabel, 'mic-toggle');
    micBtn.setAttribute('aria-pressed', String(s.mic === 'on'));
    root.appendChild(micBtn);
    root.appendChild(this.btn('type-toggle', s.typing ? c.talkSpeak : c.talkType, 'type-toggle'));
    root.appendChild(this.btn('point-board', s.draft.spot ? `指着 ${s.draft.spot.at}` : this.localePointLabel()));
    if (s.draft.spot) root.appendChild(this.btn('unpoint', c.tellUnpoint, 'unpoint'));
    if (s.missed) root.appendChild(createDiv({ text: c.tellMissed }, doc));

    const ol = createEl('ol', { attrs: { 'data-role': 'tell-lines' } }, doc);
    s.lines.forEach((line, i) => {
      const li = createEl('li', { attrs: { 'data-line-idx': String(i), ...(line.spoken ? { 'data-spoken': '1' } : {}) } }, doc);
      li.appendChild(createDiv({ text: `${i + 1}. ${line.text}${s.draft.at === i ? ' (editing)' : ''}` }, doc));
      li.appendChild(this.lineBtn('line-change', c.tellChange, i));
      li.appendChild(this.lineBtn('line-drop', c.tellDrop, i));
      ol.appendChild(li);
    });
    root.appendChild(ol);

    if (s.typing) {
      const area = createEl('textarea', { attrs: { 'data-input': 'draft', placeholder: c.tellPlaceholder(s.lines.length + 1) } }, doc);
      area.value = s.draft.text;
      root.appendChild(area);
      root.appendChild(this.btn('draft-add', s.draft.at !== undefined ? c.tellEdit : c.tellAdd, 'draft-add'));
    } else if (s.draft.text) {
      root.appendChild(createDiv({ text: s.draft.text, attrs: { 'data-role': 'speech-draft' } }, doc));
    }
    root.appendChild(createDiv({ text: c.tellFull }, doc));
    const finish = this.btn('finish', c.tellFinish, 'finish');
    if (s.busy) finish.setAttribute('disabled', '');
    root.appendChild(finish);
    root.appendChild(this.btn('close', c.tellQuit, 'close-tell'));
  }

  private renderWait(root: HTMLDivElement, doc: Document, s: RetellSessionState): void {
    const c = this.copy;
    root.appendChild(createDiv({ text: s.lost ? c.heardLost : c.heardWait, attrs: { 'data-role': 'wait-status' } }, doc));
    const ol = createEl('ol', {}, doc);
    for (const line of s.open?.lines ?? []) ol.appendChild(createEl('li', { text: line.text }, doc));
    root.appendChild(ol);
    if (s.lost) root.appendChild(this.btn('retry-submit', c.heardRetry, 'retry-submit'));
    root.appendChild(this.btn('close', c.heardHide, 'close-wait'));
  }

  private renderHeard(root: HTMLDivElement, doc: Document, s: RetellSessionState): void {
    const c = this.copy;
    const last = s.last;
    if (!last) return;
    if (s.hearing) {
      root.appendChild(createDiv({ text: `${c.heardHearing}: ${s.hearing.saying}`, attrs: { 'data-role': 'hearing-now' } }, doc));
    }
    const summary = createDiv({ attrs: { 'data-role': 'heard-say' }, text: shownOf(last.back.say) }, doc);
    root.appendChild(summary);

    const facts = countHeard(last);
    const pending = facts.unreviewed ?? [];
    const was = s.before ? gapsOf(s.before).length : 0;
    if (s.before && !pending.length && was > s.gaps.length) {
      root.appendChild(createDiv({ text: c.heardLess(was, s.gaps.length), attrs: { 'data-role': 'heard-improvement' } }, doc));
    }

    const ol = createEl('ol', { attrs: { 'data-role': 'heard-lines' } }, doc);
    last.lines.forEach((line, i) => {
      const mine = last.back.marks.flatMap((mark, index) => (mark.line === i + 1 ? [{ mark, index }] : []));
      const incomplete = pending.includes(i + 1);
      const hasWrong = mine.some(({ mark }) => mark.heard !== 'right');
      const li = createEl('li', { attrs: { 'data-heard': incomplete ? 'unreviewed' : hasWrong ? 'wrong' : 'right' } }, doc);
      li.setAttribute('title', mine.length === 0 ? c.heardUnmarked : '');
      for (const piece of piecesOf(line.text, mine.map(({ mark }) => mark))) {
        li.appendChild(createSpan( {
          text: piece.text,
          attrs: piece.mark ? { 'data-mark': piece.mark.heard } : {},
        }, doc));
      }
      if (mine.length === 0) li.appendChild(createEl('small', { text: ` ${c.heardUnmarked}` }, doc));
      const ids = mine.map(({ index }) => `r${last.no}-${index}`);
      for (const gap of s.gaps.filter((g) => ids.includes(g.id))) {
        li.appendChild(this.gapNode(gap));
      }
      ol.appendChild(li);
    });
    for (const gap of s.gaps.filter((g) => g.heard === 'missed')) {
      const li = createEl('li', { attrs: { 'data-heard': 'missed' } }, doc);
      li.appendChild(this.gapNode(gap));
      ol.appendChild(li);
    }
    root.appendChild(ol);

    if (last.back.hard.length > 0) {
      const box = createDiv({ className: 'dsh-grind-hard-words', attrs: { 'data-role': 'hard-words' } }, doc);
      for (const word of last.back.hard) box.appendChild(createDiv({ text: c.tellAvoid(word) }, doc));
      root.appendChild(box);
    }
    if (last.back.why) root.appendChild(createDiv({ text: `${c.heardWhy}: ${last.back.why}`, attrs: { 'data-role': 'heard-why' } }, doc));

    root.appendChild(this.btn('again', c.heardSimpler, 'heard-again'));
    if (last.lines.some(({ spoken }) => spoken)) root.appendChild(this.btn('reuse', c.tellReuse, 'reuse'));
    root.appendChild(this.btn('close', s.gaps.length === 0 ? c.heardClose : c.heardHide, 'heard-close'));
  }

  private gapNode(gap: Gap): HTMLDivElement {
    const doc = rootDocument(this.root);
    const c = this.copy;
    const box = createDiv({ className: 'dsh-grind-gap', attrs: { 'data-gap-id': gap.id, 'data-gap-kind': gap.heard } }, doc);
    box.appendChild(createEl('strong', { text: c.heardKinds[gap.heard] }, doc));
    if (gap.heard === 'missed') box.appendChild(createSpan( { text: ` ${gap.what}` }, doc));
    box.appendChild(createEl('p', { text: gap.note }, doc));
    if (gap.shown) box.appendChild(this.btn('gap-hear', this.options.session.state.hearing?.id === gap.id ? c.heardStop : c.heardLook, gap.id));
    return box;
  }

  private localeLabel(kind: 'local' | 'cloud'): string {
    return kind === 'local' ? (this.localeIsZh() ? '本机转文字（免费不上传）' : 'Local transcription (free)') : (this.localeIsZh() ? 'DeepSeek 云端转文字（按时长计费）' : 'DeepSeek cloud (paid)');
  }

  private localePointLabel(): string {
    return this.localeIsZh() ? '指着板上一处讲' : 'Point at the board';
  }

  private localeIsZh(): boolean {
    return this.options.locale !== 'en';
  }

  private btn(action: string, text: string, key?: string): HTMLButtonElement {
    const doc = rootDocument(this.root);
    return createEl('button', { text, attrs: { type: 'button', 'data-action': action, ...(key ? { 'data-id': key } : {}) } }, doc);
  }

  private lineBtn(action: string, text: string, index: number): HTMLButtonElement {
    const doc = rootDocument(this.root);
    return createEl('button', { text, attrs: { type: 'button', 'data-action': action, 'data-line': String(index) } }, doc);
  }
}

function rootDocument(el: HTMLElement | undefined): Document {
  return el?.ownerDocument ?? window.document;
}

export type { Circled };
