import katex from 'katex';
import type { Component } from 'obsidian';

import { codeLines } from '@/core/model/lecture/code-line';
import type { Desk } from '@/whiteboard/desk';
import type { LecturePlayer, PlayerView } from '@/whiteboard/player';

import { mountBulbBoard, mountSchematicBoard } from '../../circuit/board';
import { judged, rightOf } from '../../core/model/lecture/ask';
import type { Unit } from '../../core/model/lecture/ink';
import { bareTex, findSnippet, parseInk, plainMath, unitsOf } from '../../core/model/lecture/ink';
import { splitVerdict } from '../../core/model/lecture/instant';
import { uncoded } from '../../core/model/lecture/loose';
import { modelOf, settings, stopTime } from '../../core/model/lecture/physics/registry';
import { LOST_SAY } from '../../core/model/lecture/pointing';
import { shownOf } from '../../core/model/lecture/said';
import type {
  CircuitAction, Locale, NoteStyle, PhysicsAction, PointAction, Revise,
} from '../../core/model/lecture/types';
import type { Segment } from '../../core/model/lecture/types';
import {
  liveActionOf, physicsActionOf,
} from '../../whiteboard/boardModel';
import type { Group, Item } from '../../whiteboard/fold';
import type { DesignIconName } from '../design/contracts';
import { createIcon } from '../design/icons';
import { createLine } from '../design/words';
import type { TranslateFn } from '../shared/i18n';
import { type AskFollow, type AskFollowAttempt, type AskFollowMove, fixFor } from './followup';
import { mountGuarded } from './guard';
import { mountBoardCard, mountChalkBoard } from './mount';
import type { DocumentRenderPort, ExperimentRenderPort, WhiteboardIntegrationPorts } from './ports';
import { attachSymbolPad } from './symbols';
import { renderAside } from './views/aside';
import { type DocumentFocus, renderPageView } from './views/page';
import { FIGURES, isMain, pile, SHEETS } from './views/piles';
import { alone, twin } from './views/twins';

const SVG_NS = 'http://www.w3.org/2000/svg';
const MAIN_SHARE = 0.56;
const PALETTE = [
  'var(--dt2-accent)',
  'var(--dt2-coral)',
  'var(--dt2-teal)',
  'var(--dt2-amber)',
  'var(--dt2-plum)',
  'var(--dt2-moss)',
] as const;

const STICKERS: Record<NoteStyle, { readonly icon: DesignIconName; readonly label: string }> = {
  key: { icon: 'pin', label: 'wb.stickerKey' },
  example: { icon: 'spark', label: 'wb.stickerExample' },
  careful: { icon: 'alert', label: 'wb.stickerCareful' },
};

export interface LabLocalState {
  params: Record<string, number>;
  running: boolean;
  manualTime: number | null;
}

export interface RenderContext {
  readonly owner: Component;
  readonly player?: LecturePlayer;
  readonly view?: Pick<PlayerView, 'beats' | 'active'>;
  readonly width?: number;
  readonly lessonNumber?: number;
  readonly activeAt?: string;
  readonly haltedAt?: string;
  readonly splitTwo?: boolean;
  readonly figureScale?: number;
  readonly kinds?: ReadonlySet<string>;
  readonly earlier?: readonly { readonly at: string; readonly text: string }[];
  readonly onLocate?: (at: string) => void;
  readonly t: TranslateFn;
  readonly locale: Locale;
  readonly activeBeat: number;
  readonly progressOf: (beat: number) => number;
  readonly elapsedMsOf: (beat: number) => number;
  readonly durationMsOf: (beat: number) => number;
  readonly onAnswer: (segmentId: string, reply: string | null) => void;
  readonly onFollowUp?: (segmentId: string, move: AskFollowMove) => void;
  readonly onWonder: (text: string, segmentId: string, edit?: Revise) => void;
  readonly onReplayPart: (segmentId: string) => void;
  readonly onCorrect: (segmentId: string) => void;
  readonly onRedraw: (segmentId: string, targetId: string) => void;
  readonly onPointMove?: (item: Extract<Item, { kind: 'plot' }>, point: PointAction, x: number, y: number) => void;
  readonly pointOverrides?: ReadonlyMap<string, { readonly x: number; readonly y: number }>;
  readonly getPicture: (pick: string) => { readonly title: string; readonly by: string; readonly license: string; readonly page: string; readonly src: string } | undefined;
  readonly requestPicture: (pick: string) => void;
  readonly renderExperiment?: ExperimentRenderPort;
  readonly renderDocument?: DocumentRenderPort;
  readonly getDocumentPage?: WhiteboardIntegrationPorts['getDocumentPage'];
  readonly documentFocus?: Map<string, DocumentFocus>;
  readonly labStore: Map<string, LabLocalState>;
  readonly onFrame?: (fn: () => void) => () => void;
}

function appendItemsWithTwins(target: HTMLElement, items: readonly Item[], room: number, ctx: RenderContext): void {
  const doc = target.ownerDocument;
  for (let index = 0; index < items.length; index++) {
    const item = items[index]!, next = items[index + 1];
    if (next && twin(item, next, room)) {
      const pair = target.appendChild(doc.createElement('div'));
      pair.className = 'dt2-wb-twins';
      const half = { ...ctx, width: Math.floor((room - 12) / 2) };
      renderItem(pair, item, half);
      renderItem(pair, next, half);
      index++;
    } else {
      renderItem(target, item, ctx);
    }
  }
}

export function renderGroup(container: HTMLElement, group: Group, segment: Segment | undefined, ctx: RenderContext): void {
  const doc = container.ownerDocument;
  const section = doc.createElement('section');
  const main = group.items.some(isMain);
  section.className = group.kind === 'answer' || group.correction
    ? 'dsh-grind-wb-group dt2-wb-group dt2-wb-group-answer'
    : 'dsh-grind-wb-group dt2-wb-group';
  section.setAttribute('data-kind', group.kind);
  section.setAttribute('data-group-key', group.key);
  section.setAttribute('data-correction', String(group.correction));
  if (group.correction) section.dataset.fix = '';
  if (main) section.dataset.scene = '';
  section.id = `dsh-grind-${group.key.replace(/[^A-Za-z0-9_-]/g, '-')}`;

  const head = section.appendChild(doc.createElement('div'));
  head.className = 'dt2-wb-group-head dsh-grind-wb-group-head';
  if (group.kind === 'answer' || group.correction) {
    const tag = head.appendChild(doc.createElement('span'));
    tag.className = 'dt2-wb-tag';
    tag.textContent = ctx.t(group.correction ? 'wb.fixTag' : 'wb.answerTag');
  } else {
    const no = head.appendChild(doc.createElement('span'));
    no.className = 'dt2-wb-group-no';
    no.textContent = String(ctx.lessonNumber ?? 1).padStart(2, '0');
  }
  const title = head.appendChild(doc.createElement('h3'));
  title.className = 'dt2-wb-title';
  const titleSpan = title.appendChild(doc.createElement('span'));
  titleSpan.textContent = group.title.replace(/^#{1,6}\s+/, '');
  titleSpan.dataset.titleAt = group.key;

  const headButtons = head.appendChild(doc.createElement('div'));
  headButtons.className = 'dt2-wb-group-head-tools';
  const replayBtn = button(headButtons, ctx.owner, ctx.t('wb.replayPart'), () => ctx.onReplayPart(group.segmentId), 'dsh-grind-wb-replay dt2-wb-hear dt2-btn-quiet');
  replayBtn.title = ctx.t('wb.replayPart');
  const correctBtn = button(headButtons, ctx.owner, ctx.t('wb.correct'), () => ctx.onCorrect(group.segmentId), 'dsh-grind-wb-correct dt2-wb-hear dt2-btn-quiet');
  correctBtn.title = ctx.t('wb.correct');

  if (group.instant) {
    const line = section.appendChild(doc.createElement('div'));
    line.className = 'dsh-grind-wb-item dt2-wb-item dt2-wb-bubble';
    line.dataset.at = group.key + '/said';
    line.dataset.kind = 'said';
    const reply = splitVerdict(group.instant).why;
    mountGuarded(line, () => renderSpoken(line, reply), () => lostCard(line, ctx));
  }

  if (segment?.lost?.length) {
    for (const lostIndex of segment.lost) {
      const notice = section.appendChild(doc.createElement('div'));
      notice.className = 'dt2-wb-lost';
      notice.setAttribute('data-lost-step', String(lostIndex));
      notice.appendChild(doc.createElement('span')).textContent = LOST_SAY[ctx.locale];
      button(notice, ctx.owner, ctx.t('wb.redraw'), () => ctx.onRedraw(group.segmentId, `lost-${lostIndex}`), 'dt2-chip');
    }
  }

  const room = ctx.width || container.clientWidth || 560;
  const body = section.appendChild(doc.createElement('div'));
  body.className = 'dsh-grind-wb-group-items';
  if (ctx.splitTwo && group.items.length > 0) {
    const drawn = group.items.some((item) => !SHEETS.has(item.kind) && FIGURES.has(item.kind));
    const drawRoom = Math.max(240, Math.floor((room - 44) * (main ? MAIN_SHARE : 0.5)));
    const textRoom = Math.max(240, Math.floor((room - 44) * (main ? 1 - MAIN_SHARE : 0.5)));
    const rows = pile(group.items, drawn, main, drawRoom);
    for (const row of rows) {
      if (row.notes.length > 0 && row.pictures.length > 0) {
        const two = body.appendChild(doc.createElement('div'));
        two.className = 'dt2-wb-two';
        if (main) {
          two.style.gridTemplateColumns = `minmax(0, ${1 - MAIN_SHARE}fr) minmax(0, ${MAIN_SHARE}fr)`;
        }
        const notesCol = two.appendChild(doc.createElement('div'));
        notesCol.className = 'dt2-wb-col dt2-wb-col-text';
        const drawCol = two.appendChild(doc.createElement('div'));
        drawCol.className = 'dt2-wb-col dt2-wb-col-draw';
        if (alone(row.pictures, drawRoom)) drawCol.dataset.one = '';
        appendItemsWithTwins(notesCol, row.notes, textRoom, { ...ctx, width: textRoom });
        appendItemsWithTwins(drawCol, row.pictures, drawRoom, { ...ctx, width: drawRoom });
      } else if (row.pictures.length > 0) {
        appendItemsWithTwins(body, row.pictures, room, { ...ctx, width: room });
      } else {
        appendItemsWithTwins(body, row.notes, room, { ...ctx, width: room });
      }
    }
  } else {
    appendItemsWithTwins(body, group.items, room, ctx);
  }

  if (segment?.wonder?.length) {
    const wonderBox = section.appendChild(doc.createElement('div'));
    wonderBox.className = 'dt2-wb-wonder dsh-grind-wb-wonder';
    wonderBox.setAttribute('data-role', 'wonder');
    for (const question of segment.wonder) {
      const btn = button(wonderBox, ctx.owner, question, () => ctx.onWonder(question, group.segmentId), 'dt2-chip dsh-grind-wb-wonder-btn');
      btn.title = ctx.t('wb.wonderLabel');
    }
  }
  container.appendChild(section);
}

export function renderItem(parent: HTMLElement, item: Item, ctx: RenderContext): HTMLElement {
  const doc = parent.ownerDocument;
  const el = parent.appendChild(doc.createElement('div'));
  el.className = 'dsh-grind-wb-item dt2-wb-item';
  el.setAttribute('data-at', item.at);
  el.setAttribute('data-kind', item.kind);
  el.setAttribute('data-beat', String(item.beat));
  if (isMain(item)) el.dataset.main = '';
  if (ctx.activeAt && item.at === ctx.activeAt) el.dataset.line = 'now';
  else if (ctx.haltedAt && item.at === ctx.haltedAt) el.dataset.line = 'halted';

  mountGuarded(el, () => {
    if ('id' in item.action) el.setAttribute('data-id', item.action.id);
    const isCrossed = item.crossed !== undefined && (item.crossed < 0 || ctx.progressOf(item.crossed) > 0);
    if (isCrossed) {
      el.classList.add('is-crossed');
      el.dataset.crossed = '';
    }
    const progress = item.beat < 0 ? 1 : ctx.progressOf(item.beat);

    switch (item.kind) {
      case 'write': renderWrite(el, item, progress, ctx); break;
      case 'derive': renderDerive(el, item, progress, ctx); break;
      case 'term': renderTerm(el, item, ctx); break;
      case 'brace': renderBrace(el, item, ctx); break;
      case 'versus': renderVersus(el, item, ctx); break;
      case 'diagram': case 'plot': case 'plane': case 'chalk': case 'scene':
      case 'molecule': case 'ray': case 'bars': case 'table': {
        const props = {
          locale: ctx.locale, player: ctx.player, progressOf: ctx.progressOf, activeBeat: ctx.activeBeat,
          pointOverrides: ctx.pointOverrides, onPointMove: ctx.onPointMove,
          onAsk: (text: string, edit?: Revise) => ctx.onWonder(text, segmentOfAt(item.at), edit),
          ...(ctx.width ? { width: ctx.width } : {}),
        };
        ctx.owner.register(item.kind === 'chalk' ? mountChalkBoard(el, { ...props, item }) : mountBoardCard(el, { ...props, item }));
        break;
      }
      case 'timeline': renderTimeline(el, item, ctx); break;
      case 'picture': renderPicture(el, item, ctx); break;
      case 'page': case 'exam': case 'clip': renderDocumentItem(el, item, ctx); break;
      case 'circuit': renderCircuit(el, item, ctx); break;
      case 'schematic': renderSchematic(el, item, ctx); break;
      case 'physics': renderPhysics(el, item, ctx); break;
      case 'said': renderSpoken(el, item.action.text); break;
      case 'ask': renderAsk(el, item, ctx); break;
    }
    if (isCrossed) {
      const badge = el.appendChild(doc.createElement('span'));
      badge.className = 'dt2-wb-crossed';
      badge.textContent = ctx.t('wb.crossedNote');
    }
    if (item.kind === 'term' || item.kind === 'brace' || item.kind === 'versus' || item.kind === 'picture'
      || item.kind === 'page' || item.kind === 'exam' || item.kind === 'clip') {
      renderCardMarks(el, item, ctx);
    }
  }, (_, retry) => {
    lostCard(el, ctx);
    button(el, ctx.owner, ctx.t('wb.retryCard'), retry);
    button(el, ctx.owner, ctx.t('wb.redraw'), () => ctx.onRedraw(segmentOfAt(item.at), 'id' in item.action ? item.action.id : 'unknown'));
  });
  return el;
}

function lostCard(host: HTMLElement, ctx: RenderContext): void {
  const notice = host.appendChild(host.ownerDocument.createElement('p'));
  notice.className = 'dsh-grind-wb-note';
  notice.setAttribute('role', 'status');
  notice.textContent = LOST_SAY[ctx.locale];
}

function writeUnit(parent: HTMLElement, unit: Unit, index: number, visible: boolean): HTMLElement {
  const span = parent.appendChild(parent.ownerDocument.createElement('span'));
  span.dataset.u = String(index);
  if (visible) span.classList.add('dt2-wb-on');
  else span.classList.add('dsh-grind-wb-unit-hidden');
  if (unit.kind === 'math') {
    span.classList.add('dt2-wb-math');
    span.dataset.math = unit.tex;
    renderMathInto(span, unit.tex, unit.display);
  } else {
    if (unit.ch === '\n') span.appendChild(parent.ownerDocument.createElement('br'));
    else span.textContent = unit.ch;
    if (unit.bold) span.classList.add('dt2-wb-bold', 'dsh-grind-wb-bold');
    if (unit.code && !parent.classList.contains('kind-code')) span.classList.add('dt2-wb-code', 'dsh-grind-wb-code');
  }
  return span;
}

export function renderDesk(host: HTMLElement, { pictures, facts }: Desk, ctx: RenderContext): void {
  const doc = host.ownerDocument;
  const desk = host.appendChild(doc.createElement('div'));
  desk.className = 'dt2-wb-desk';
  desk.dataset.dt2WbDesk = String(pictures.length);
  if (facts.length) {
    const data = desk.appendChild(doc.createElement('div'));
    data.className = 'dt2-wb-facts';
    data.setAttribute('role', 'group');
    data.setAttribute('aria-label', ctx.t('wb.deskFacts'));
    for (const fact of facts) {
      const row = data.appendChild(doc.createElement('div'));
      row.className = 'dt2-wb-item dt2-wb-fact';
      row.dataset.at = fact.at;
      row.dataset.beat = String(fact.beat);
      row.dataset.text = plainUnits(fact.units);
      const line = row.appendChild(doc.createElement('div'));
      line.className = 'dt2-wb-line-body';
      fact.units.forEach((unit, i) => writeUnit(line, unit, fact.from + i, true));
    }
  }
  if (!pictures.length) return;
  const cards = desk.appendChild(doc.createElement('div'));
  cards.className = 'dt2-wb-cards';
  const width = ctx.width ?? 560;
  const cols = pictures.length === 1 || width < 480 ? 1 : pictures.length === 3 && width >= 960 ? 3 : 2;
  cards.style.gridTemplateColumns = `repeat(${cols}, minmax(0, 640px))`;
  const room = Math.min(640, (width - 18 * (cols - 1)) / cols) - 28;
  for (const item of pictures) {
    const card = cards.appendChild(doc.createElement('div'));
    card.className = 'dt2-wb-card';
    card.dataset.kind = item.kind;
    renderItem(card, item, { ...ctx, width: room, progressOf: () => 1 });
  }
}

function renderSpoken(el: HTMLElement, text: string): void {
  const doc = el.ownerDocument;
  const line = el.appendChild(doc.createElement('div'));
  line.className = 'dt2-wb-spoken dt2-wb-line dsh-grind-wb-line';
  const body = line.appendChild(doc.createElement('div'));
  body.className = 'dt2-wb-line-body';
  const units = unitsOf(parseInk(uncoded(shownOf(text)).replace(/\s*\n\s*/g, ' ').replace(/\$\$/g, '$')));
  el.dataset.text = plainUnits(units);
  units.forEach((unit, index) => writeUnit(body, unit, index, true));
}

const segmentOfAt = (at: string): string => at.split(':')[0] ?? '';

function createPenCursor(doc: Document): SVGSVGElement {
  const pen = svg(doc, 'svg', {
    class: 'dt2-wb-pen',
    width: 26,
    height: 26,
    viewBox: '0 0 26 26',
    'aria-hidden': 'true',
  });
  const g = createSvg(pen, 'g', { transform: 'rotate(38 2 24)' });
  createSvg(g, 'path', { class: 'dt2-wb-pen-tip', d: 'M2 24 0 18h4z' });
  createSvg(g, 'path', { class: 'dt2-wb-pen-body', d: 'M0 18V5a2 2 0 0 1 4 0v13z' });
  createSvg(g, 'path', { class: 'dt2-wb-pen-cap', d: 'M0 5V2a2 2 0 0 1 4 0v3z' });
  return pen;
}

function renderWrite(el: HTMLElement, item: Extract<Item, { kind: 'write' }>, progress: number, ctx: RenderContext): void {
  const doc = el.ownerDocument;
  const note = el.appendChild(doc.createElement('div'));
  note.className = 'dt2-wb-note';
  if (item.action.style) {
    note.dataset.style = item.action.style;
    el.classList.add(`style-${item.action.style}`);
    const stickerDef = STICKERS[item.action.style];
    if (stickerDef) {
      const sticker = note.appendChild(doc.createElement('div'));
      sticker.className = 'dt2-wb-sticker';
      sticker.appendChild(createIcon(doc, stickerDef.icon, 14));
      sticker.appendChild(doc.createElement('span')).textContent = ctx.t(stickerDef.label);
    }
  }
  const blocks = parseInk(item.action.text);
  const allUnits = unitsOf(blocks);
  el.setAttribute('data-text', plainUnits(allUnits));
  el.setAttribute('data-label', plainUnits(allUnits).slice(0, 60));
  const limit = progress >= 1 ? allUnits.length : Math.ceil(allUnits.length * progress);
  const ranges: { from: number; to: number; className: string }[] = [];
  const notes: { text: string; from: number | undefined }[] = [];
  for (const { action, beat } of item.marks) {
    if (action.type !== 'mark' && action.type !== 'cross') continue;
    const landed = beat < ctx.activeBeat || ctx.progressOf(beat) >= 0.08 || ctx.elapsedMsOf(beat) === Infinity;
    if (!landed) continue;
    const found = action.snippet ? findSnippet(allUnits, action.snippet) : undefined;
    if (action.type === 'mark' && action.note) notes.push({ text: action.note, from: found?.from });
    if (found) {
      ranges.push({
        from: found.from,
        to: found.to,
        className: action.type === 'cross' ? 'is-crossed' : `dsh-grind-wb-mark-${action.style}`,
      });
    }
  }
  let unitIndex = 0;
  for (const block of blocks) {
    const line = note.appendChild(doc.createElement('div'));
    line.className = `dt2-wb-line dt2-wb-line-${block.kind} dsh-grind-wb-line kind-${block.kind}`;
    if (block.marker !== undefined) {
      const marker = line.appendChild(doc.createElement('span'));
      marker.className = 'dt2-wb-marker';
      marker.textContent = block.marker;
    }
    const body = line.appendChild(doc.createElement('div'));
    body.className = block.kind === 'code' ? 'dt2-wb-line-body kind-code' : 'dt2-wb-line-body';
    for (const unit of block.units) {
      const index = unitIndex++;
      const span = writeUnit(body, unit, index, index < limit);
      for (const range of ranges) {
        if (index >= range.from && index <= range.to) span.classList.add(...range.className.split(' '));
      }
    }
  }
  note.appendChild(createPenCursor(doc));
  for (const { text, from } of notes) {
    const target = from === undefined ? undefined : note.querySelector<HTMLElement>(`[data-u="${from}"]`);
    renderAside(ctx.owner, note, target ?? undefined, text);
  }
}

function renderDerive(el: HTMLElement, item: Extract<Item, { kind: 'derive' }>, progress: number, ctx: RenderContext): void {
  const doc = el.ownerDocument;
  const lines = item.action.lines;
  const program = codeLines(lines.map((line) => line.tex));
  const visible = progress >= 1 ? lines.length : Math.ceil(lines.length * progress);
  el.setAttribute('data-text', lines.map((line) => `${line.tex} ${line.why ?? ''}`).join('\n'));
  const list = el.appendChild(doc.createElement('ol'));
  list.className = 'dt2-wb-derive';
  lines.forEach((line, index) => {
    const row = list.appendChild(doc.createElement('li'));
    row.className = 'dsh-grind-wb-derive-line';
    row.setAttribute('data-u', String(index));
    const shown = index < visible;
    if (shown) row.dataset.on = '';
    row.style.display = shown ? '' : 'none';
    const math = row.appendChild(doc.createElement('span'));
    const code = program[index];
    if (code === undefined) {
      math.className = 'dt2-wb-math';
      math.dataset.math = bareTex(line.tex);
      renderMathInto(math, math.dataset.math, true);
    } else {
      math.className = 'dt2-math-code';
      math.textContent = code;
    }
    if (line.why) {
      const why = row.appendChild(doc.createElement('span'));
      why.className = 'dt2-wb-why dsh-grind-wb-why';
      renderInlineMath(why, line.why);
    }
  });
  for (const { action, beat } of item.marks) {
    if (beat >= ctx.activeBeat && ctx.progressOf(beat) < 0.08 && ctx.elapsedMsOf(beat) !== Infinity) continue;
    const snippet = action.snippet;
    for (const row of list.querySelectorAll<HTMLElement>('[data-u]')) {
      if (row.textContent?.includes(plainMath(snippet)) || plainMath(row.textContent ?? '').includes(plainMath(snippet))) {
        if (action.type === 'mark') {
          row.classList.add(`dsh-grind-wb-mark-${action.style}`);
          if (action.note) renderAside(ctx.owner, row, row.querySelector('span') ?? undefined, action.note);
        }
      }
    }
  }
}

type MarkedCard = Extract<Item, { kind: 'term' | 'brace' | 'versus' | 'picture' | 'page' | 'exam' | 'clip' }>;

function renderCardMarks(el: HTMLElement, item: MarkedCard, ctx: RenderContext): void {
  const planned = 'planned' in item ? item.planned : [];
  const marks = item.marks.map(({ action, beat }) => {
    const note = planned.find((mark) => mark.snippet === action.snippet && mark.style === action.style)?.note;
    return { action, beat, note: action.note ?? note };
  });
  if (!marks.length) return;
  const parts = Array.from(el.querySelectorAll<HTMLElement>(
    '[data-spot], .dsh-grind-wb-card-title, .dsh-grind-wb-caption-meta, figcaption, .dt2-wb-term > p, .dt2-wb-versus td, .dt2-wb-brace li',
  ));
  const show = (): void => {
    for (const mark of [...marks]) {
      const { action, beat, note } = mark;
      if (beat >= ctx.activeBeat && ctx.progressOf(beat) < 0.08 && ctx.elapsedMsOf(beat) !== Infinity) continue;
      const target = action.snippet && parts.find((part) => part.textContent?.includes(action.snippet));
      (target || el).classList.add(`dsh-grind-wb-mark-${action.style}`);
      if (note) renderAside(ctx.owner, el, target || undefined, note);
      marks.splice(marks.indexOf(mark), 1);
    }
  };
  show();
  if (marks.length && ctx.onFrame) ctx.owner.register(ctx.onFrame(show));
}

function renderTerm(el: HTMLElement, item: Extract<Item, { kind: 'term' }>, _ctx: RenderContext): void {
  const doc = el.ownerDocument;
  const { word, en, def, tex } = item.action;
  el.setAttribute('data-text', `${word} ${def}`);
  const fig = el.appendChild(doc.createElement('figure'));
  fig.className = 'dt2-wb-term';
  const head = fig.appendChild(doc.createElement('figcaption'));
  head.className = 'dsh-grind-wb-card-title';
  const wordB = head.appendChild(doc.createElement('b'));
  wordB.setAttribute('data-spot', 'u0-9999');
  wordB.textContent = word;
  if (en) {
    const enI = head.appendChild(doc.createElement('i'));
    enI.className = 'dsh-grind-wb-term-en';
    enI.textContent = en;
  }
  const body = fig.appendChild(doc.createElement('p'));
  body.setAttribute('data-spot', 'u0-9999');
  renderInlineMath(body, def);
  if (tex) {
    const mathBox = fig.appendChild(doc.createElement('div'));
    mathBox.className = 'dt2-math dt2-wb-sheet-tex';
    renderMathInto(mathBox, bareTex(tex), true);
  }
}

function renderBrace(el: HTMLElement, item: Extract<Item, { kind: 'brace' }>, _ctx: RenderContext): void {
  const doc = el.ownerDocument;
  const fig = el.appendChild(doc.createElement('figure'));
  fig.className = 'dt2-wb-brace';
  const title = fig.appendChild(doc.createElement('figcaption'));
  title.className = 'dsh-grind-wb-card-title';
  title.textContent = item.action.title;
  const svgEl = createSvg(fig, 'svg', {
    viewBox: '0 0 22 120',
    preserveAspectRatio: 'none',
    width: 22,
    height: 120,
    class: 'dsh-grind-wb-brace-svg',
    'aria-hidden': 'true',
  });
  createSvg(svgEl, 'path', {
    d: 'M20 4 C10 4 10 30 10 52 C10 58 2 60 2 60 C2 60 10 62 10 68 C10 90 10 116 20 116',
  });
  const list = fig.appendChild(doc.createElement('ol'));
  list.className = 'dsh-grind-wb-brace-list';
  item.action.items.forEach(({ label, note }, index) => {
    const li = list.appendChild(doc.createElement('li'));
    li.setAttribute('data-spot', `sv${index}`);
    li.style.setProperty('--n', PALETTE[index % PALETTE.length]!);
    const b = li.appendChild(doc.createElement('b'));
    b.textContent = label;
    if (note) {
      const span = li.appendChild(doc.createElement('span'));
      renderInlineMath(span, note);
    }
  });
}

function renderVersus(el: HTMLElement, item: Extract<Item, { kind: 'versus' }>, _ctx: RenderContext): void {
  const doc = el.ownerDocument;
  const fig = el.appendChild(doc.createElement('figure'));
  fig.className = 'dt2-wb-versus';
  const table = fig.appendChild(doc.createElement('table'));
  const thead = table.appendChild(doc.createElement('thead'));
  const headerRow = thead.appendChild(doc.createElement('tr'));
  for (const side of [item.action.left, item.action.right]) {
    const th = headerRow.appendChild(doc.createElement('th'));
    const span = th.appendChild(doc.createElement('span'));
    span.textContent = side.title;
  }
  const tbody = table.appendChild(doc.createElement('tbody'));
  const count = Math.max(item.action.left.points.length, item.action.right.points.length);
  for (let rowIndex = 0; rowIndex < count; rowIndex++) {
    const tr = tbody.appendChild(doc.createElement('tr'));
    for (const [sideIndex, side] of [item.action.left, item.action.right].entries()) {
      const td = tr.appendChild(doc.createElement('td'));
      const point = side.points[rowIndex];
      if (point !== undefined) {
        td.setAttribute('data-spot', `sv${sideIndex}-${rowIndex}`);
        td.setAttribute('data-label', point);
        renderInlineMath(td, point);
      }
    }
  }
}

function renderTimeline(el: HTMLElement, item: Extract<Item, { kind: 'timeline' }>, _ctx: RenderContext): void {
  const doc = el.ownerDocument;
  const list = el.appendChild(doc.createElement('ol'));
  list.className = 'dt2-wb-timeline dsh-grind-wb-timeline-list';
  item.action.events.forEach(({ when, what }, index) => {
    const li = list.appendChild(doc.createElement('li'));
    li.setAttribute('data-spot', `sv${index}`);
    li.setAttribute('data-label', `${when} ${what}`);
    li.style.setProperty('--n', PALETTE[index % PALETTE.length]!);
    const b = li.appendChild(doc.createElement('b'));
    b.textContent = when;
    const span = li.appendChild(doc.createElement('span'));
    renderInlineMath(span, what);
  });
}

function renderPicture(el: HTMLElement, item: Extract<Item, { kind: 'picture' }>, ctx: RenderContext): void {
  const doc = el.ownerDocument;
  const picture = ctx.getPicture(item.action.pick);
  if (!picture) {
    ctx.requestPicture(item.action.pick);
    const loading = el.appendChild(doc.createElement('div'));
    loading.className = 'dsh-grind-wb-note';
    loading.setAttribute('data-picture-pending', item.action.pick);
    loading.textContent = ctx.t('wb.pictureLoading');
    return;
  }
  const fig = el.appendChild(doc.createElement('figure'));
  fig.className = 'dt2-wb-photo';
  const print = fig.appendChild(doc.createElement('div'));
  print.className = 'dt2-wb-photo-print';
  const frame = print.appendChild(doc.createElement('div'));
  frame.className = 'dt2-wb-photo-frame';
  const img = frame.appendChild(doc.createElement('img'));
  img.className = 'dsh-grind-wb-pic';
  img.src = picture.src;
  img.alt = picture.title;
  el.setAttribute('data-label', item.action.label ?? picture.title);
  if (item.action.label) {
    const caption = print.appendChild(doc.createElement('figcaption'));
    caption.className = 'dsh-grind-wb-card-title';
    caption.textContent = item.action.label;
  }
  const meta = print.appendChild(doc.createElement('small'));
  meta.className = 'dsh-grind-wb-caption-meta';
  meta.appendChild(doc.createTextNode(`${picture.title} · ${picture.by} · ${picture.license} · `));
  if (/^https:\/\//.test(picture.page)) {
    const link = meta.appendChild(doc.createElement('a'));
    link.href = picture.page;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.textContent = ctx.t('wb.sourceMeta');
  }
  const dialog = fig.appendChild(doc.createElement('dialog'));
  dialog.className = 'dt2-wb-photo-large';
  const large = dialog.appendChild(doc.createElement('img'));
  large.src = picture.src;
  large.alt = picture.title;
  const closeDialog = (): void => {
    if (typeof dialog.close === 'function' && dialog.open) dialog.close();
    else dialog.removeAttribute('open');
  };
  const closeBtn = button(dialog, ctx.owner, ctx.t('wb.zoomClose'), closeDialog, 'dt2-btn');
  closeBtn.setAttribute('aria-label', ctx.t('wb.zoomClose'));
  ctx.owner.registerDomEvent(img, 'click', () => {
    if (typeof dialog.showModal === 'function') {
      try {
        dialog.showModal();
        return;
      } catch {
        // Fallback if already open or detached in test DOM.
      }
    }
    dialog.setAttribute('open', '');
  });
  ctx.owner.registerDomEvent(large, 'click', closeDialog);
  ctx.owner.registerDomEvent(dialog, 'click', (event) => {
    if (event.target === dialog) closeDialog();
  });
}

function renderDocumentItem(el: HTMLElement, item: Extract<Item, { kind: 'page' | 'exam' | 'clip' }>, ctx: RenderContext): void {
  const doc = el.ownerDocument;
  const label = 'label' in item.action && item.action.label ? item.action.label : item.action.type;
  el.setAttribute('data-label', label);
  const fig = el.appendChild(doc.createElement('figure'));
  fig.className = 'dt2-wb-page';
  const cap = fig.appendChild(doc.createElement('figcaption'));
  cap.appendChild(createIcon(doc, 'file', 14));
  const title = cap.appendChild(doc.createElement('span'));
  title.className = 'dsh-grind-wb-card-title';
  title.textContent = label;
  const detail = fig.appendChild(doc.createElement('div'));
  detail.className = 'dsh-grind-wb-caption-meta';
  const action = item.action;
  if (action.type === 'page') detail.textContent = `${ctx.t('wb.sourceMeta')}: ${action.book} · p.${action.page}${action.focus ? ` · ${action.focus}` : ''}`;
  else if (action.type === 'exam') detail.textContent = `${ctx.t('wb.sourceMeta')}: ${action.q}${action.book ? ` · ${action.book}` : ''}`;
  else detail.textContent = `${ctx.t('wb.sourceMeta')}: ${action.book ?? ''} ${action.page ? `p.${action.page}` : ''} ${action.from ?? action.part ?? ''}`;
  if (action.type !== 'page') fig.classList.add('dt2-wb-' + action.type);
  renderPageView(fig, cap, detail, item, ctx);
}

function renderCircuit(el: HTMLElement, item: Extract<Item, { kind: 'circuit' }>, ctx: RenderContext): void {
  const board = mountBulbBoard(el, {
    action: liveActionOf(item) as CircuitAction, zh: ctx.locale === 'zh', interactive: true,
  });
  ctx.owner.register(() => board.destroy());
}

function renderSchematic(el: HTMLElement, item: Extract<Item, { kind: 'schematic' }>, ctx: RenderContext): void {
  const view = ctx.view ?? ctx.player?.getView() ?? { beats: [], active: ctx.activeBeat };
  const board = mountSchematicBoard(el, {
    schematic: item.action, context: { item, view }, zh: ctx.locale === 'zh', editable: true,
    ...(ctx.player ? {
      guess: ctx.player.heldAt(item.beat),
      onDecide: (guess: number[] | null) => ctx.player?.decide(guess),
    } : {}),
  });
  ctx.owner.register(() => board.destroy());
}

function renderPhysics(el: HTMLElement, item: Extract<Item, { kind: 'physics' }>, ctx: RenderContext): void {
  const action: PhysicsAction = physicsActionOf(item);
  const spec = modelOf(action.model);
  if (!spec) return;
  const doc = el.ownerDocument;
  const customLabel = 'label' in action && typeof action.label === 'string' ? action.label : undefined;
  el.setAttribute('data-label', customLabel ?? (ctx.locale === 'zh' ? spec.title : spec.en));
  el.setAttribute('data-physics-model', action.model);
  const clockBeat = item.moves.at(-1)?.beat ?? item.beat;
  const held = (): boolean => ctx.player?.heldAt(item.beat) ?? false;
  if (ctx.renderExperiment) {
    const body = el.appendChild(doc.createElement('div'));
    const player = ctx.player;
    const cleanup = ctx.renderExperiment(body, {
      action,
      moves: item.moves,
      again: item.again ?? false,
      get held() { return held(); },
      get elapsedMs() { return ctx.elapsedMsOf(clockBeat); },
      get durationMs() { return ctx.durationMsOf(clockBeat); },
      ...(ctx.onFrame ? { onFrame: ctx.onFrame } : {}),
      ...(player ? {
        onPauseLesson: () => player.pause(),
        turn: {
          get waiting() { return held(); },
          get live() { return player.getView().phase === 'guessing' && player.getView().active === item.beat; },
          get guess() { return player.guessAt(item.beat); },
          get now() { return player.getView().active === clockBeat && player.getView().phase !== 'done'; },
          decide: (guess) => player.decide(guess),
        },
      } : {}),
      zh: ctx.locale === 'zh',
      owner: ctx.owner,
    });
    if (typeof cleanup === 'function') ctx.owner.register(cleanup);
    return;
  }
  const title = el.appendChild(doc.createElement('div'));
  title.className = 'dsh-grind-wb-card-title';
  title.textContent = ctx.locale === 'zh' ? spec.title : spec.en;
  const base = settings(spec, action);
  let state = ctx.labStore.get(action.id);
  if (!state) {
    state = { params: { ...base }, running: false, manualTime: null };
    ctx.labStore.set(action.id, state);
  }
  const local = state;
  const currentSpec = spec;
  const controls = el.appendChild(doc.createElement('div'));
  controls.className = 'dsh-grind-wb-lab-controls';
  for (const control of spec.controls) {
    const label = doc.createElement('label');
    label.className = 'dsh-grind-wb-lab-label';
    const name = `${ctx.locale === 'zh' ? control.label : control.en}: `;
    const valueSpan = doc.createElement('span');
    valueSpan.textContent = `${local.params[control.key] ?? control.initial}${control.unit ? ` ${control.unit}` : ''}`;
    const input = doc.createElement('input');
    input.type = 'range';
    input.min = String(control.slider?.min ?? control.min);
    input.max = String(control.slider?.max ?? control.max);
    input.step = String(control.step || 0.1);
    input.value = String(local.params[control.key] ?? control.initial);
    input.setAttribute('data-lab-param', control.key);
    label.append(doc.createTextNode(name), valueSpan, input);
    controls.appendChild(label);
    ctx.owner.registerDomEvent(input, 'input', () => {
      const next = Number(input.value);
      local.params[control.key] = next;
      valueSpan.textContent = `${next}${control.unit ? ` ${control.unit}` : ''}`;
      local.running = false;
      local.manualTime = null;
      updateReadout();
    });
  }
  const toolbar = el.appendChild(doc.createElement('div'));
  const runBtn = button(toolbar, ctx.owner, local.running ? ctx.t('wb.labPause') : ctx.t('wb.labPlay'), () => {
    local.running = !local.running;
    if (local.running) local.manualTime = null;
    runBtn.textContent = local.running ? ctx.t('wb.labPause') : ctx.t('wb.labPlay');
    updateReadout();
  });
  button(toolbar, ctx.owner, ctx.t('wb.labReset'), () => {
    local.params = { ...settings(spec, action) };
    local.manualTime = 0;
    local.running = false;
    runBtn.textContent = ctx.t('wb.labPlay');
    for (const input of controls.querySelectorAll<HTMLInputElement>('input[type="range"]')) {
      const key = input.getAttribute('data-lab-param')!;
      input.value = String(local.params[key] ?? 0);
    }
    updateReadout();
  });
  const progressBar = el.appendChild(doc.createElement('input'));
  progressBar.type = 'range';
  progressBar.min = '0';
  progressBar.max = '1000';
  progressBar.value = '0';
  progressBar.className = 'dsh-grind-wb-lab-progress';
  progressBar.setAttribute('data-lab-time', 'true');
  ctx.owner.registerDomEvent(progressBar, 'input', () => {
    local.running = false;
    local.manualTime = (Number(progressBar.value) / 1000) * currentSpec.duration(local.params);
    updateReadout();
  });
  const metrics = el.appendChild(doc.createElement('div'));
  metrics.className = 'dsh-grind-wb-lab-metrics';
  const formulaBox = el.appendChild(doc.createElement('div'));
  formulaBox.className = 'dsh-grind-wb-line';
  const noteBox = el.appendChild(doc.createElement('div'));
  noteBox.className = 'dsh-grind-wb-note';

  function updateReadout(): void {
    const duration = Math.max(0.001, currentSpec.duration(local.params));
    const end = stopTime(action, local.params, currentSpec);
    const playerT = ctx.durationMsOf(clockBeat) > 0 ? (ctx.elapsedMsOf(clockBeat) / ctx.durationMsOf(clockBeat)) * end : end;
    const live = local.running || clockBeat === ctx.activeBeat;
    const t = held() ? 0 : local.manualTime ?? Math.min(end, Math.max(0, live ? playerT : end));
    if (!local.manualTime) progressBar.value = String(Math.round((t / duration) * 1000));
    const sample = currentSpec.sample(local.params, t, ctx.locale === 'zh');
    metrics.replaceChildren();
    for (const metric of sample.metrics) {
      const chip = metrics.appendChild(doc.createElement('span'));
      chip.className = 'dsh-grind-wb-lab-metric';
      const value = typeof metric.value === 'number' ? metric.value.toFixed(metric.digits ?? 2) : metric.value;
      chip.textContent = `${ctx.locale === 'zh' ? metric.label : metric.en} = ${value}${metric.unit ? ` ${metric.unit}` : ''}`;
      chip.setAttribute('data-metric', metric.label);
    }
    formulaBox.textContent = '';
    if (sample.formula) renderInlineMath(formulaBox, sample.formula.includes('\\') ? `$${sample.formula}$` : sample.formula);
    noteBox.textContent = sample.note ?? sample.issue ?? '';
  }
  updateReadout();
  const unsubscribe = ctx.onFrame?.(() => {
    if (local.running || clockBeat === ctx.activeBeat) updateReadout();
  });
  if (unsubscribe) ctx.owner.register(unsubscribe);
}

function renderAsk(el: HTMLElement, item: Extract<Item, { kind: 'ask' }>, ctx: RenderContext): void {
  const doc = el.ownerDocument;
  el.classList.add('dsh-grind-wb-ask', 'dt2-wb-ask');
  el.setAttribute('data-dt2-wb-ask', item.reply === undefined ? 'open' : 'closed');
  const { action, reply, segmentId } = item;
  const fix = item.fixBypassed ? undefined : fixFor(action, reply);
  const attempt = fix && item.followup?.for === fix.for ? item.followup : undefined;
  const question = el.appendChild(doc.createElement('p'));
  question.className = 'dt2-wb-question dsh-grind-wb-card-title';
  question.setAttribute('data-ask-segment', segmentId);
  renderInlineMath(question, action.question);

  if (action.options?.length) {
    const choices = el.appendChild(doc.createElement('div'));
    choices.className = 'dt2-wb-options dsh-grind-wb-choices';
    if (action.options.length === 2 || action.options.length === 4) choices.dataset.pair = '';
    const right = rightOf(action);
    action.options.forEach((option, index) => {
      const btn = button(choices, ctx.owner, '', () => {
        if (reply === undefined) ctx.onAnswer(segmentId, option);
      }, 'dt2-choice dsh-grind-wb-choice');
      btn.setAttribute('data-choice-index', String(index));
      const key = btn.appendChild(doc.createElement('span'));
      key.className = 'dt2-choice-key';
      key.textContent = String.fromCharCode(65 + index);
      const body = btn.appendChild(doc.createElement('span'));
      body.className = 'dt2-wb-choice-body';
      renderInlineMath(body, shownOf(option));
      if (reply !== undefined) {
        btn.setAttribute('disabled', 'true');
        if (right === option) {
          btn.classList.add('is-correct');
          btn.dataset.mark = 'right';
        } else if (option === reply && right !== undefined) {
          btn.classList.add('is-wrong');
          btn.dataset.mark = 'wrong';
        }
      }
    });
    if (reply === undefined) button(el, ctx.owner, ctx.t('wb.skip'), () => ctx.onAnswer(segmentId, null), 'dsh-grind-wb-skip dt2-btn-quiet');
  } else if (reply === undefined) {
    const row = el.appendChild(doc.createElement('div'));
    row.className = 'dt2-answer-row dsh-grind-wb-answer-input-row';
    const input = doc.createElement('textarea');
    input.setAttribute('aria-label', ctx.t('wb.answerLabel'));
    input.placeholder = ctx.t('wb.answerLabel');
    input.className = 'dsh-grind-wb-flex-fill dt2-answer-text';
    row.appendChild(input);
    attachSymbolPad(ctx.owner, row, input, ctx.locale, action.question);
    const submit = (): void => {
      const text = input.value.trim();
      if (text) ctx.onAnswer(segmentId, text);
    };
    button(row, ctx.owner, ctx.t('wb.answerSubmit'), submit, 'dsh-grind-wb-answer-submit dt2-btn-accent');
    ctx.owner.registerDomEvent(input, 'keydown', (event) => {
      if (event.key === 'Enter' && !event.isComposing && !event.shiftKey && !event.defaultPrevented) { event.preventDefault(); submit(); }
    });
    button(el, ctx.owner, ctx.t('wb.skip'), () => ctx.onAnswer(segmentId, null), 'dsh-grind-wb-skip dt2-btn-quiet');
  }

  if (fix) {
    if (!ctx.view?.beats.some(({ segment }) => segment.instant && segment.anchor === item.at)) {
      const explanation = el.appendChild(doc.createElement('p'));
      explanation.className = 'dt2-wb-verdict dsh-grind-wb-note';
      explanation.dataset.role = 'answer-result';
      renderInlineMath(explanation, shownOf(fix.say));
    }
    const followUp = ctx.onFollowUp;
    if (!attempt && followUp) {
      const start = button(el, ctx.owner, ctx.t('wb.tryFollowup'), () => followUp(segmentId, { act: 'open' }), 'dt2-btn-accent');
      start.dataset.dt2WbAct = 'try-followup';
      start.disabled = ctx.player?.followupId !== undefined;
    } else if (attempt && (followUp || attempt.repliedAt !== undefined)) {
      renderFollowup(el, fix.follow, attempt, segmentId, ctx);
    }
  } else if (reply !== undefined) {
    const result = el.appendChild(doc.createElement('p'));
    result.className = 'dt2-wb-verdict dsh-grind-wb-note';
    result.setAttribute('data-role', 'answer-result');
    if (reply === null) result.textContent = ctx.t('wb.skip');
    else {
      const ok = judged(action, reply);
      if (ok !== undefined) result.dataset.right = String(ok);
      if (ok === undefined) {
        result.textContent = action.options ? ctx.t('wb.noRight') : ctx.t('wb.youChoose', { choice: reply });
      } else {
        const lead = result.appendChild(doc.createElement('b'));
        lead.textContent = ok ? ctx.t('wb.right') : ctx.t('wb.wrong');
        result.appendChild(doc.createTextNode(
          ` · ${ctx.t('wb.youChoose', { choice: reply })}${ok === false && rightOf(action) ? ` (${rightOf(action)})` : ''}`,
        ));
      }
    }
  }
}

function renderFollowup(el: HTMLElement, follow: AskFollow, attempt: AskFollowAttempt, id: string, ctx: RenderContext): void {
  const doc = el.ownerDocument;
  const card = el.appendChild(doc.createElement('div'));
  card.className = 'dt2-wb-followup';
  const { reply } = attempt;
  const done = attempt.repliedAt !== undefined;
  const correct = reply === follow.answer;
  card.dataset.dt2WbFollowup = !done ? 'open' : reply === null ? 'skipped' : correct ? 'right' : 'wrong';
  const question = card.appendChild(doc.createElement('p'));
  question.className = 'dt2-wb-followup-q';
  question.appendChild(doc.createElement('b')).textContent = ctx.t('wb.followup') + '　';
  renderInlineMath(question, shownOf(follow.question));
  if (!done) {
    follow.options.forEach((option, index) => {
      const choice = button(card, ctx.owner, '', () => ctx.onFollowUp?.(id, { act: 'answer', reply: option }), 'dt2-choice');
      choice.dataset.choiceIndex = String(index);
      const key = choice.appendChild(doc.createElement('span'));
      key.className = 'dt2-choice-key';
      key.textContent = String.fromCharCode(65 + index);
      const body = choice.appendChild(doc.createElement('span'));
      body.className = 'dt2-wb-choice-body';
      renderInlineMath(body, shownOf(option));
    });
    const skip = button(card, ctx.owner, ctx.t('wb.skipFollowup'), () => ctx.onFollowUp?.(id, { act: 'skip' }), 'dt2-btn-quiet');
    skip.dataset.dt2WbAct = 'skip-followup';
    return;
  }
  const verdict = card.appendChild(doc.createElement('p'));
  verdict.className = 'dt2-wb-verdict';
  verdict.setAttribute('role', 'status');
  if (reply !== null) verdict.dataset.right = String(correct);
  verdict.textContent = ctx.t(reply === null ? 'wb.followupSkipped' : correct ? 'wb.followupRight' : 'wb.followupWrong');
  const index = reply === null ? follow.options.length : reply === undefined ? -1 : follow.options.indexOf(reply);
  const why = follow.replies?.[index];
  if (why) {
    const explanation = card.appendChild(doc.createElement('p'));
    explanation.className = 'dsh-grind-wb-note';
    renderInlineMath(explanation, shownOf(why));
  }
}

function renderMathInto(parent: HTMLElement, tex: string, display: boolean): void {
  try {
    katex.render(tex, parent, { displayMode: display, output: 'mathml', throwOnError: false, trust: false, strict: 'ignore' });
  } catch {
    parent.textContent = tex;
  }
}

export function renderInlineMath(parent: HTMLElement, text: string): void {
  parent.appendChild(createLine(parent.ownerDocument, text));
}

function button(parent: HTMLElement, owner: Component, text: string, onClick: () => void, className?: string): HTMLButtonElement {
  const doc = parent.ownerDocument;
  const el = doc.createElement('button');
  el.type = 'button';
  el.textContent = text;
  el.className = className ? `dt2-btn ${className}` : 'dt2-btn';
  parent.appendChild(el);
  owner.registerDomEvent(el, 'click', onClick);
  return el;
}

function svg<K extends keyof SVGElementTagNameMap>(
  doc: Document,
  tag: K,
  attrs?: Record<string, string | number>,
): SVGElementTagNameMap[K] {
  const el = doc.createElementNS(SVG_NS, tag);
  for (const [key, value] of Object.entries(attrs ?? {})) el.setAttribute(key, String(value));
  return el;
}

function createSvg<K extends keyof SVGElementTagNameMap>(
  parent: Element,
  tag: K,
  attrs?: Record<string, string | number>,
): SVGElementTagNameMap[K] {
  const el = svg(parent.ownerDocument, tag, attrs);
  parent.appendChild(el);
  return el;
}

function plainUnits(units: readonly Unit[]): string {
  return units.map((unit) => (unit.kind === 'char' ? unit.ch : plainMath(unit.tex))).join('');
}
