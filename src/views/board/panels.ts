import type { Component } from 'obsidian';

import { lessonSheet } from '../../core/lecture/exportData';
import { piecesOf } from '../../core/model/lecture/retell';
import type { Circled, LectureView, Locale, ToldLine } from '../../core/model/lecture/types';
import type { TranslateFn } from '../shared/i18n';
import { renderInlineMath } from './render';

export interface NotesPanelOptions {
  readonly owner: Component;
  readonly t: TranslateFn;
  readonly view: LectureView;
  readonly points?: readonly string[] | undefined;
  readonly onExportMarkdown: () => Promise<void>;
  readonly onExportSavedNotes: () => Promise<void>;
  readonly onExportShared: () => Promise<void>;
  readonly onLocate: (at: string) => void;
}

export function renderNotesPanel(container: HTMLElement, options: NotesPanelOptions): void {
  container.replaceChildren();
  const doc = container.ownerDocument;
  const box = doc.createElement('div');
  box.className = 'dsh-grind-wb-panel';
  box.setAttribute('data-panel', 'notes');
  box.appendChild(doc.createElement('div')).className = 'dsh-grind-wb-card-title';
  box.firstElementChild!.textContent = options.t('wb.notes');

  const sheet = lessonSheet(options.view, options.points);
  if (!sheet) {
    const empty = box.appendChild(doc.createElement('div'));
    empty.className = 'dsh-grind-wb-note';
    empty.textContent = options.t('wb.panelEmpty');
  } else {
    if (sheet.words.length > 0) {
      const table = box.appendChild(doc.createElement('table'));
      table.className = 'dsh-grind-wb-table';
      const head = table.appendChild(doc.createElement('tr'));
      const th1 = doc.createElement('th');
      th1.textContent = options.t('wb.word');
      const th2 = doc.createElement('th');
      th2.textContent = options.t('wb.def');
      head.append(th1, th2);
      for (const word of sheet.words) {
        const tr = table.appendChild(doc.createElement('tr'));
        const nameCell = doc.createElement('td');
        nameCell.textContent = word.word + (word.en && !word.word.includes(word.en) ? ` (${word.en})` : '');
        const defCell = doc.createElement('td');
        renderInlineMath(defCell, word.def);
        if (word.tex) {
          const formula = doc.createElement('div');
          renderInlineMath(formula, `$${word.tex}$`);
          defCell.appendChild(formula);
        }
        tr.append(nameCell, defCell);
      }
    }
    listSection(box, options.t('wb.learned'), sheet.learned);
    listSection(box, options.t('wb.careful'), sheet.careful ?? []);
  }

  const exports = box.appendChild(doc.createElement('div'));
  exports.className = 'dsh-grind-wb-toolbar';
  addButton(exports, options.owner, options.t('wb.exportNotes'), () => void options.onExportMarkdown(), 'dsh-grind-wb-export-md');
  addButton(exports, options.owner, options.t('wb.savePersonalNotes'), () => void options.onExportSavedNotes(), 'dsh-grind-wb-export-saved');
  addButton(exports, options.owner, options.t('wb.exportShared'), () => void options.onExportShared(), 'dsh-grind-wb-export-shared');
  const exportOutput = box.appendChild(doc.createElement('div'));
  exportOutput.className = 'dsh-grind-wb-export-output';
  exportOutput.setAttribute('data-export-output', 'true');
  container.appendChild(box);
}

export interface RetellPanelOptions {
  readonly owner: Component;
  readonly t: TranslateFn;
  readonly locale: Locale;
  readonly view: LectureView;
  readonly draftLines: readonly ToldLine[];
  readonly draftText: string;
  readonly circled: Circled | null;
  readonly onDraftText: (text: string) => void;
  readonly onAddLine: (text: string, circled?: Circled) => void;
  readonly onRemoveLine: (index: number) => void;
  readonly onSubmit: () => Promise<void>;
  readonly onLocate: (at: string) => void;
  readonly onClearCircled: () => void;
}

export function renderRetellPanel(container: HTMLElement, options: RetellPanelOptions): void {
  container.replaceChildren();
  const doc = container.ownerDocument;
  const box = doc.createElement('div');
  box.className = 'dsh-grind-wb-panel dt2-wb-retell dt2-wb-tell';
  box.setAttribute('data-panel', 'retell');
  const title = box.appendChild(doc.createElement('div'));
  title.className = 'dsh-grind-wb-card-title';
  title.textContent = options.t('wb.retell');

  const hint = box.appendChild(doc.createElement('div'));
  hint.className = 'dsh-grind-wb-note';
  hint.textContent = options.t('wb.retellHint');

  if (options.circled) {
    const pointing = box.appendChild(doc.createElement('div'));
    pointing.className = 'dsh-grind-wb-circlebar';
    const label = doc.createElement('span');
    label.textContent = options.t('wb.useCircled', { words: options.circled.words });
    pointing.appendChild(label);
    addButton(pointing, options.owner, options.t('wb.clearCircled'), options.onClearCircled);
  }

  const textarea = doc.createElement('textarea');
  textarea.value = options.draftText;
  textarea.placeholder = options.t('wb.retellPlaceholder');
  textarea.setAttribute('aria-label', options.t('wb.retellPlaceholder'));
  textarea.setAttribute('data-role', 'retell-input');
  box.appendChild(textarea);
  options.owner.registerDomEvent(textarea, 'input', () => options.onDraftText(textarea.value));

  const addRow = box.appendChild(doc.createElement('div'));
  addRow.className = 'dsh-grind-wb-toolbar dt2-wb-tell-bar';
  addButton(addRow, options.owner, options.t('wb.retellAdd'), () => {
    const text = textarea.value.trim();
    if (!text) return;
    options.onAddLine(text, options.circled ?? undefined);
  }, 'dsh-grind-wb-retell-add');
  const submitBtn = addButton(addRow, options.owner, options.t('wb.retellSubmit'), () => {
    void options.onSubmit().catch(() => undefined);
  }, 'dsh-grind-wb-retell-submit dt2-btn-accent');
  submitBtn.setAttribute('data-role', 'retell-submit');

  if (options.draftLines.length > 0) {
    const draftList = box.appendChild(doc.createElement('ol'));
    draftList.className = 'dsh-grind-wb-retell-draft';
    options.draftLines.forEach((line, index) => {
      const li = doc.createElement('li');
      li.textContent = line.text + (line.circled ? ` → ${line.circled.words}` : '');
      addButton(li, options.owner, '×', () => options.onRemoveLine(index), 'dsh-grind-wb-retell-remove');
      draftList.appendChild(li);
    });
  }

  const rounds = [...(options.view.lecture.retells ?? [])].reverse();
  for (const retell of rounds) {
    const roundEl = box.appendChild(doc.createElement('div'));
    roundEl.className = 'dsh-grind-wb-retell-round';
    roundEl.setAttribute('data-round', String(retell.no));
    const head = doc.createElement('div');
    head.className = 'dsh-grind-wb-card-title';
    head.textContent = options.t('wb.retellRound', { no: retell.no });
    roundEl.appendChild(head);
    retell.lines.forEach((line, index) => {
      const row = doc.createElement('div');
      row.className = 'dsh-grind-wb-retell-line';
      const marks = retell.back?.marks.filter((mark) => mark.line === index + 1) ?? [];
      for (const piece of piecesOf(line.text, marks)) {
        const span = doc.createElement('span');
        span.textContent = piece.text;
        if (piece.mark) {
          span.classList.add('dt2-wb-piece', `dsh-grind-wb-mark-${piece.mark.heard}`);
          span.setAttribute('data-heard', piece.mark.heard);
          if (piece.mark.note) span.title = piece.mark.note;
          const targetAt = piece.mark.shown?.at ?? line.circled?.at;
          if (targetAt) {
            span.classList.add('dsh-grind-wb-clickable');
            options.owner.registerDomEvent(span, 'click', () => options.onLocate(targetAt));
          }
        } else if (line.circled) {
          options.owner.registerDomEvent(span, 'click', () => options.onLocate(line.circled!.at));
        }
        row.appendChild(span);
      }
      roundEl.appendChild(row);
    });
    if (!retell.back) {
      const waiting = doc.createElement('div');
      waiting.className = 'dsh-grind-wb-note';
      waiting.textContent = options.t('wb.retellWaiting');
      roundEl.appendChild(waiting);
    } else {
      for (const mark of retell.back.marks.filter((item) => item.heard !== 'right' && item.note)) {
        const note = doc.createElement('div');
        note.className = 'dsh-grind-wb-note';
        note.setAttribute('data-heard-note', mark.heard);
        note.textContent = mark.note!;
        roundEl.appendChild(note);
      }
      if (retell.back.missed.length > 0) {
        listSection(roundEl, options.t('wb.missed'), retell.back.missed.map((item) => item.note ? `${item.what}：${item.note}` : item.what), true);
      }
      if (retell.back.hard.length > 0) {
        const hard = doc.createElement('div');
        hard.className = 'dsh-grind-wb-caption-meta';
        hard.setAttribute('data-role', 'retell-hard');
        hard.textContent = `${options.t('wb.hard')}: ${retell.back.hard.join(', ')}`;
        roundEl.appendChild(hard);
      }
      if (retell.back.why) {
        const why = doc.createElement('div');
        why.className = 'dsh-grind-wb-line';
        renderInlineMath(why, `${options.t('wb.why')}: ${retell.back.why}`);
        roundEl.appendChild(why);
      }
      const say = doc.createElement('div');
      say.className = 'dsh-grind-wb-line';
      say.setAttribute('data-role', 'retell-say');
      renderInlineMath(say, retell.back.say);
      roundEl.appendChild(say);
    }
  }
  container.appendChild(box);
}

function listSection(parent: HTMLElement, title: string, lines: readonly string[], missed = false): void {
  if (!lines.length) return;
  const doc = parent.ownerDocument;
  const head = doc.createElement('div');
  head.className = 'dsh-grind-wb-card-title';
  head.textContent = title;
  const ul = doc.createElement('ul');
  for (const text of lines) {
    const li = doc.createElement('li');
    if (missed) {
      li.className = 'dt2-wb-piece';
      li.dataset.heard = 'missed';
    }
    renderInlineMath(li, text);
    ul.appendChild(li);
  }
  parent.append(head, ul);
}

function addButton(parent: HTMLElement, owner: Component, text: string, onClick: () => void, className?: string): HTMLButtonElement {
  const doc = parent.ownerDocument;
  const el = doc.createElement('button');
  el.type = 'button';
  el.textContent = text;
  el.className = className ? `dt2-btn ${className}` : 'dt2-btn';
  parent.appendChild(el);
  owner.registerDomEvent(el, 'click', onClick);
  return el;
}
