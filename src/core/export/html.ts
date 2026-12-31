import { createHash } from 'node:crypto';

import { z } from 'zod';

import { GrindError } from '@/contracts/errors';
import type { DocumentPages } from '@/core/lecture/exportData';
import { notesOf as buildSavedNotes, sharedOf as buildSharedLesson } from '@/core/lecture/exportData';
import type { BookPage } from '@/core/model/book/types';
import type { Jot } from '@/core/model/lecture/jots';
import type { BoardLook, LectureView, Locale, Picture, SavedNotes, Segment, SharedLesson } from '@/core/model/lecture/types';

import { assertExportSafety, assertSafeDataImage, escapeHtml, inertJson, isSafeDataImage } from './security';

export const SHARE_PLAYER_SCRIPT_ID = 'dsh-grind-player';
export const LESSON_DATA_SCRIPT_ID = 'lesson-data';
export const MAX_SHARE_PARTS = 500;

const LocaleSchema = z.enum(['zh', 'en']);
const StepShapeSchema = z.object({
  say: z.string().max(4000),
  do: z.record(z.string(), z.unknown()).optional(),
});
const PartSchema = z.object({
  title: z.string().max(300),
  steps: z.array(StepShapeSchema).max(200),
  sheet: z.unknown().optional(),
  fixes: z.array(z.object({ step: z.number().int().nonnegative(), title: z.string().max(300), steps: z.array(StepShapeSchema).max(200) })).max(100).optional(),
});
const PicturePayloadSchema = z.object({
  title: z.string().max(500),
  by: z.string().max(300),
  license: z.string().max(300),
  page: z.string().max(2000),
  src: z.string().refine(isSafeDataImage, 'picture src must be a safe embedded raster data URL'),
});

export const SharedLessonPayloadSchema: z.ZodType<SharedLesson> = z.object({
  v: z.literal(1),
  topic: z.string().min(1).max(300),
  locale: LocaleSchema,
  parts: z.array(PartSchema).min(1).max(MAX_SHARE_PARTS),
  cover: z.string().refine(isSafeDataImage).optional(),
  art: z.record(z.string(), z.string().max(500_000)).optional(),
  pictures: z.record(z.string(), PicturePayloadSchema),
}) as unknown as z.ZodType<SharedLesson>;

export const BoardLookSchema: z.ZodType<BoardLook> = z.object({
  width: z.number().int().min(200).max(2000),
  font: z.string().max(80),
  size: z.enum(['small', 'medium', 'large']),
});

const SavedSegmentSchema = z.object({
  v: z.literal(1),
  id: z.string().max(128),
  sessionId: z.literal('notes'),
  seq: z.number().int(),
  kind: z.enum(['lesson', 'answer']),
  title: z.string().max(300),
  steps: z.array(StepShapeSchema).max(200),
  createdAt: z.string().max(80),
}).loose();

export const SavedNotesPayloadSchema: z.ZodType<SavedNotes> = z.object({
  v: z.literal(1),
  view: z.object({
    lecture: z.object({
      v: z.literal(1),
      sessionId: z.literal('notes'),
      topic: z.string().min(1).max(300),
      locale: LocaleSchema,
      createdAt: z.string().max(80),
      finishedAt: z.string().max(80).optional(),
    }).loose(),
    segments: z.array(SavedSegmentSchema).max(2000),
  }),
  jots: z.array(z.record(z.string(), z.unknown()).and(z.object({ kind: z.enum(['pen', 'mark', 'lit', 'text']), id: z.string().max(64) }))).max(3000),
  look: BoardLookSchema,
  points: z.array(z.string().max(1000)).max(100).optional(),
  pictures: z.record(z.string(), PicturePayloadSchema),
  sheets: z.record(z.string(), z.object({ page: z.record(z.string(), z.unknown()), src: z.string().refine(isSafeDataImage).nullable() })),
  art: z.record(z.string(), z.string().max(500_000)).optional(),
}) as unknown as z.ZodType<SavedNotes>;

const PRIVATE_PUBLIC_ACTIONS = new Set(['page', 'exam', 'clip']);

function cloneJson<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function sanitizePublicAction(action: unknown): Record<string, unknown> | undefined {
  if (!action || typeof action !== 'object' || Array.isArray(action)) return undefined;
  const record = action as Record<string, unknown>;
  if (typeof record.type !== 'string' || PRIVATE_PUBLIC_ACTIONS.has(record.type)) return undefined;
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(record)) {
    if (key === 'book' || key === 'cuts' || key === 'q' || key === 'src') continue;
    if (value !== undefined && typeof value !== 'function') out[key] = cloneJson(value);
  }
  return out;
}

function sanitizePublicSteps(steps: readonly { say: string; do?: Segment['steps'][number]['do'] }[]): { say: string; do?: never }[] {
  const out: { say: string; do?: Record<string, unknown> }[] = [];
  for (const step of steps) {
    if (typeof step.say !== 'string') continue;
    const action = sanitizePublicAction(step.do);
    out.push(action ? { say: step.say, do: action } : { say: step.say });
  }
  return out as { say: string; do?: never }[];
}

export async function sharedOf(
  view: LectureView,
  pictures: { read(pick: string): Promise<Picture | undefined> },
): Promise<SharedLesson> {
  const base = await buildSharedLesson(view, pictures);
  const parts = base.parts.map((part) => ({
    title: part.title,
    steps: sanitizePublicSteps(part.steps),
    ...(part.sheet ? { sheet: cloneJson(part.sheet) } : {}),
    ...(part.fixes && part.fixes.length > 0
      ? {
          fixes: part.fixes.map((fix) => ({
            step: fix.step,
            title: fix.title,
            steps: sanitizePublicSteps(fix.steps),
          })),
        }
      : {}),
  }));
  const lesson: SharedLesson = {
    v: 1,
    topic: base.topic,
    locale: base.locale,
    parts: parts.filter(({ steps }) => steps.length > 0),
    pictures: base.pictures,
  };
  assertPublicShare(lesson);
  return lesson;
}

export async function notesOf(
  view: LectureView,
  options: {
    readonly jots: readonly Jot[];
    readonly look: BoardLook;
    readonly points?: readonly string[] | undefined;
    readonly pictures: { read(pick: string): Promise<Picture | undefined> };
    readonly pages?: DocumentPages | undefined;
  },
): Promise<SavedNotes> {
  const base = await buildSavedNotes(view, options);
  const segments: Segment[] = base.view.segments.map((segment) => ({ ...cloneJson(segment), sessionId: 'notes' }));
  const notes: SavedNotes = {
    v: 1,
    jots: cloneJson(base.jots),
    look: BoardLookSchema.parse(base.look),
    ...(base.points ? { points: [...base.points] } : {}),
    pictures: base.pictures,
    sheets: base.sheets,
    view: {
      lecture: {
        v: 1,
        sessionId: 'notes',
        topic: base.view.lecture.topic,
        locale: base.view.lecture.locale,
        createdAt: base.view.lecture.createdAt,
        ...(base.view.lecture.finishedAt ? { finishedAt: base.view.lecture.finishedAt } : {}),
      },
      segments,
    },
  };
  assertPersonalNotes(notes);
  return notes;
}

export interface SharePrivacyOptions {
  readonly forbiddenValues?: readonly string[];
}

export function assertPublicShare(value: unknown, options: SharePrivacyOptions = {}): asserts value is SharedLesson {
  assertExportSafety(value, {
    ...(options.forbiddenValues !== undefined ? { forbiddenValues: options.forbiddenValues } : {}),
    maxSerializedBytes: 64 * 1024 * 1024,
  });
  const parsed = SharedLessonPayloadSchema.safeParse(value);
  if (!parsed.success) {
    throw new GrindError('validation', '公开分享课程未通过 Schema 校验', {
      details: { issues: parsed.error.issues.map(({ path, code }) => ({ path: path.join('.'), code })) },
    });
  }
  const privateKeys = new Set(['sessionId', 'jots', 'background', 'reply', 'replyTo', 'answeredHands', 'guesses', 'apiKey', 'routeToken', 'routeCredential']);
  const walk = (node: unknown, inAction: boolean): void => {
    if (Array.isArray(node)) {
      for (const item of node) walk(item, false);
      return;
    }
    if (!node || typeof node !== 'object') return;
    const record = node as Record<string, unknown>;
    const isAction = inAction || (typeof record.type === 'string' && typeof record.say !== 'string');
    for (const [key, entry] of Object.entries(record)) {
      if (privateKeys.has(key)) throw new GrindError('validation', `公开分享包含禁止字段: ${key}`);
      if (key === 'question' && !isAction) throw new GrindError('validation', '公开分享不得包含学习者提问字段');
      if (key === 'book' || key === 'cuts' || key === 'q') throw new GrindError('validation', `公开分享不得包含资料/题卡字段: ${key}`);
      walk(entry, isAction || key === 'do');
    }
  };
  walk(value, false);
  for (const part of (value as SharedLesson).parts) {
    if (part.steps.length === 0) throw new GrindError('validation', '公开分享段落不能为空');
    for (const step of part.steps) {
      const type = (step.do as { type?: unknown } | undefined)?.type;
      if (typeof type === 'string' && PRIVATE_PUBLIC_ACTIONS.has(type)) {
        throw new GrindError('validation', `公开分享不得包含书页或题卡动作: ${type}`);
      }
    }
  }
}

export function assertPersonalNotes(value: unknown, options: SharePrivacyOptions = {}): asserts value is SavedNotes {
  assertExportSafety(value, {
    allowNotesSessionId: true,
    ...(options.forbiddenValues !== undefined ? { forbiddenValues: options.forbiddenValues } : {}),
    maxSerializedBytes: 64 * 1024 * 1024,
  });
  const parsed = SavedNotesPayloadSchema.safeParse(value);
  if (!parsed.success) {
    throw new GrindError('validation', '个人笔记未通过 Schema 校验', {
      details: { issues: parsed.error.issues.map(({ path, code }) => ({ path: path.join('.'), code })) },
    });
  }
  const serialized = JSON.stringify(value);
  if (serialized.includes('apiKey') || serialized.includes('routeToken') || serialized.includes('routeCredential')) {
    throw new GrindError('validation', '个人笔记包含凭证字段');
  }
}

const DEFAULT_PLAYER_LINES = [
  '(function () {',
  "  'use strict';",
  "  var dataNode = document.getElementById('lesson-data');",
  '  var data = JSON.parse(dataNode ? dataNode.textContent || "{}" : "{}");',
  "  var app = document.getElementById('app');",
  "  var locale = data.locale || (data.view && data.view.lecture && data.view.lecture.locale) || 'zh';",
  "  function el(tag, cls, text) { var node = document.createElement(tag); if (cls) node.className = cls; if (text !== undefined && text !== null) node.textContent = String(text); return node; }",
  "  function safeImg(src, alt) { if (typeof src !== 'string' || src.indexOf('data:image/') !== 0) return null; var img = el('img', 'wb-image'); img.src = src; img.alt = alt || ''; return img; }",
  "  function actionLines(action) {",
  '    if (!action || typeof action !== "object") return [];',
  '    var type = action.type;',
  "    if (type === 'write') return [String(action.text || '')];",
  "    if (type === 'term') return [String(action.word || '') + (action.en ? ' (' + action.en + ')' : '') + ' — ' + String(action.def || '')];",
  "    if (type === 'derive' && Array.isArray(action.lines)) return action.lines.map(function (l) { return (l.tex || '') + (l.why ? ' — ' + l.why : ''); });",
  "    if (type === 'table' && Array.isArray(action.rows)) return action.rows.map(function (r) { return Array.isArray(r) ? r.join(' | ') : ''; });",
  "    if (type === 'ask') return [String(action.question || '') + (Array.isArray(action.options) ? '  ' + action.options.join(' / ') : '')];",
  "    if (type === 'bars' && Array.isArray(action.items)) return action.items.map(function (i) { return String(i.label || '') + ': ' + String(i.value); });",
  "    if (type === 'picture') return [];",
  '    if (type === "page" || type === "exam" || type === "clip") return [];',
  "    if (type === 'physics' || type === 'circuit' || type === 'ray' || type === 'molecule') return [(action.label || type) + ''];",
  '    return [];',
  '  }',
  "  function renderAction(action, target) {",
  '    if (!action) return;',
  '    var lines = actionLines(action);',
  "    lines.forEach(function (line) { if (line) target.appendChild(el('p', 'wb-action', line)); });",
  "    if (action.type === 'picture' && data.pictures && data.pictures[action.pick]) { var pic = data.pictures[action.pick]; var img = safeImg(pic.src, action.label || pic.title); if (img) target.appendChild(img); var credit = el('small', 'wb-credit', (pic.by || '') + ' · ' + (pic.license || '')); target.appendChild(credit); }",
  "    if (action.type === 'physics') { var box = el('div', 'wb-lab'); var slider = el('input', 'wb-lab-slider'); slider.type = 'range'; slider.min = '0'; slider.max = '100'; slider.value = String(Number(action.at) || 0); var readout = el('pre', 'wb-lab-readout', ''); var update = function () { readout.textContent = String(action.model || 'lab') + ' · t=' + slider.value; }; slider.addEventListener('input', update); update(); box.appendChild(slider); box.appendChild(readout); target.appendChild(box); }",
  '  }',
  "  function renderSheet(sheet, target) { if (!sheet) return; var box = el('section', 'wb-sheet'); box.appendChild(el('h3', '', locale === 'zh' ? '课后要点' : 'Key notes')); (sheet.words || []).forEach(function (w) { box.appendChild(el('p', '', (w.word || '') + (w.en ? ' (' + w.en + ')' : '') + ': ' + (w.def || ''))); }); (sheet.learned || []).forEach(function (l) { box.appendChild(el('li', '', l)); }); target.appendChild(box); }",
  '  window.__dshGrindReady = false;',
  "  if (data.view && data.view.lecture) {",
  '    var lecture = data.view.lecture;',
  "    var header = el('header', 'wb-header'); header.appendChild(el('h1', '', lecture.topic)); header.appendChild(el('p', 'wb-private-note', locale === 'zh' ? '这是你自己的版本，包含你的笔记、回答和提问。' : 'Your private copy with your notes, answers and questions.')); app.appendChild(header);",
  "    var notesBoard = el('main', 'wb-notes-board');",
  '    (data.view.segments || []).forEach(function (seg) {',
  "      var card = el('section', 'wb-part'); card.setAttribute('data-segment-id', seg.id); card.appendChild(el('h2', '', seg.title));",
  '      (seg.steps || []).forEach(function (step) { var stepBox = el(\'div\', \'wb-step\'); if (step.say) stepBox.appendChild(el(\'p\', \'wb-say\', step.say)); renderAction(step.do, stepBox); card.appendChild(stepBox); });',
  "      if (seg.question) card.appendChild(el('p', 'wb-question', seg.question));",
  "      if (seg.reply) card.appendChild(el('p', 'wb-reply', seg.reply));",
  '      renderSheet(seg.sheet, card); notesBoard.appendChild(card);',
  '    });',
  '    if (Array.isArray(data.jots) && data.jots.length) { var jotBox = el(\'aside\', \'wb-jots\'); jotBox.appendChild(el(\'h2\', \'\', locale === \'zh\' ? \'我的笔记\' : \'My notes\')); data.jots.forEach(function (j) { var t = j.text || j.words || (j.kind === \'pen\' || j.kind === \'mark\' ? \'[ink]\' : \'\'); if (t) jotBox.appendChild(el(\'p\', \'wb-jot\', t)); }); notesBoard.appendChild(jotBox); }',
  "    if (data.sheets) Object.keys(data.sheets).forEach(function (key) { var s = data.sheets[key]; if (s && s.src) { var im = safeImg(s.src, key); if (im) notesBoard.appendChild(im); } });",
  '    app.appendChild(notesBoard);',
  "    var printBtn = el('button', 'wb-print-button', locale === 'zh' ? '打印 / 另存为 PDF' : 'Print / Save as PDF'); printBtn.type = 'button'; printBtn.setAttribute('data-action', 'print');",
  "    var privacy = el('p', 'wb-print-privacy', locale === 'zh' ? '打印内容含私人笔记与回答，请确认接收者。' : 'Printout includes private notes and answers. Confirm the recipient before printing.'); privacy.setAttribute('data-private-notice', 'true');",
  "    printBtn.addEventListener('click', function () { privacy.hidden = false; window.print(); });",
  '    app.appendChild(privacy); app.appendChild(printBtn);',
  "    document.body.setAttribute('data-notes-ready', 'final'); window.__dshGrindState = { mode: 'notes', segments: (data.view.segments || []).length };",
  '  } else {',
  '    var parts = data.parts || []; var pIndex = 0; var sIndex = -1; var timer = null;',
  "    var pubHeader = el('header', 'wb-header'); pubHeader.appendChild(el('h1', '', data.topic)); app.appendChild(pubHeader);",
  "    var status = el('div', 'wb-status'); status.setAttribute('role', 'status'); app.appendChild(status);",
  "    var board = el('main', 'wb-public-board'); app.appendChild(board);",
  "    var controls = el('nav', 'wb-controls');",
  "    var prevBtn = el('button', '', locale === 'zh' ? '上一段' : 'Previous'); prevBtn.type = 'button'; prevBtn.setAttribute('data-action', 'prev');",
  "    var nextBtn = el('button', '', locale === 'zh' ? '播放 / 下一步' : 'Play / Next'); nextBtn.type = 'button'; nextBtn.setAttribute('data-action', 'next');",
  "    var allBtn = el('button', '', locale === 'zh' ? '显示全部' : 'Show all'); allBtn.type = 'button'; allBtn.setAttribute('data-action', 'show-all');",
  '    function renderPublic() {',
  '      board.replaceChildren(); var count = 0;',
  '      for (var i = 0; i < parts.length; i++) {',
  '        if (i > pIndex) break; var part = parts[i]; var limit = i === pIndex ? Math.min(part.steps.length, sIndex + 1) : part.steps.length;',
  '        if (limit <= 0) continue; var card = el(\'section\', \'wb-part\'); card.appendChild(el(\'h2\', \'\', part.title));',
  '        for (var j = 0; j < limit; j++) { var st = part.steps[j]; var sb = el(\'div\', \'wb-step\'); if (st.say) sb.appendChild(el(\'p\', \'wb-say\', st.say)); renderAction(st.do, sb); card.appendChild(sb); count++; }',
  '        (part.fixes || []).forEach(function (fx) { if (fx.step <= limit - 1) (fx.steps || []).forEach(function (st) { card.appendChild(el(\'p\', \'wb-fix\', st.say)); }); });',
  '        board.appendChild(card);',
  '      }',
  '      if (!count) board.appendChild(el(\'p\', \'wb-hint\', locale === \'zh\' ? \'点击播放开始听课\' : \'Press play to start\'));',
  '      status.textContent = (pIndex + 1) + \' / \' + Math.max(parts.length, 1) + \' · \' + count; prevBtn.disabled = pIndex === 0 && sIndex <= 0; nextBtn.disabled = pIndex >= parts.length - 1 && sIndex >= (parts[pIndex] ? parts[pIndex].steps.length - 1 : 0);',
  '      window.__dshGrindState = { mode: \'shared\', part: pIndex, step: sIndex, visibleSteps: count };',
  '    }',
  '    function stepForward() { if (!parts.length) return; var current = parts[pIndex]; if (sIndex + 1 < current.steps.length) sIndex += 1; else if (pIndex + 1 < parts.length) { pIndex += 1; sIndex = 0; } renderPublic(); }',
  '    function stopTimer() { if (timer !== null) { window.clearInterval(timer); timer = null; } }',
  '    prevBtn.addEventListener(\'click\', function () { stopTimer(); if (sIndex > 0) sIndex -= 1; else if (pIndex > 0) { pIndex -= 1; sIndex = Math.max(0, parts[pIndex].steps.length - 1); } renderPublic(); });',
  '    nextBtn.addEventListener(\'click\', function () { if (timer !== null) { stopTimer(); return; } stepForward(); });',
  "    allBtn.addEventListener('click', function () { stopTimer(); pIndex = Math.max(0, parts.length - 1); sIndex = parts.length ? parts[pIndex].steps.length - 1 : 0; renderPublic(); });",
  '    window.addEventListener(\'beforeunload\', stopTimer);',
  '    controls.appendChild(prevBtn); controls.appendChild(nextBtn); controls.appendChild(allBtn); app.appendChild(controls);',
  "    if (data.cover) { var coverImg = safeImg(data.cover, data.topic); if (coverImg) pubHeader.appendChild(coverImg); }",
  '    renderPublic();',
  '  }',
  '  window.__dshGrindReady = true;',
  '})();',
];

export const DEFAULT_OFFLINE_PLAYER_CODE = DEFAULT_PLAYER_LINES.join('\n');

export interface OfflineHtmlOptions {
  readonly playerCode?: string;
  readonly title?: string;
  readonly privacyNotice?: string;
  readonly forbiddenValues?: readonly string[];
}

export function pageOf(lesson: SharedLesson | SavedNotes, player: string): string {
  return renderOfflineHtml(lesson, { playerCode: player });
}

export function renderOfflineHtml(lesson: SharedLesson | SavedNotes, options: OfflineHtmlOptions = {}): string {
  const personal = 'view' in lesson;
  if (personal) assertPersonalNotes(lesson, { ...(options.forbiddenValues ? { forbiddenValues: options.forbiddenValues } : {}) });
  else assertPublicShare(lesson, { ...(options.forbiddenValues ? { forbiddenValues: options.forbiddenValues } : {}) });

  const rawCode = options.playerCode ?? DEFAULT_OFFLINE_PLAYER_CODE;
  if (!rawCode.trim()) throw new GrindError('validation', '离线播放器代码不能为空');
  const code = rawCode.replace(/<\/(script)/gi, '<\\/$1').replace(/<!--/g, '<\\!--');
  const hash = createHash('sha256').update(code).digest('base64');
  const csp = [
    "default-src 'none'",
    `script-src 'sha256-${hash}'`,
    "style-src 'unsafe-inline'",
    'img-src data:',
    'font-src data:',
    'media-src data:',
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'none'",
  ].join('; ');
  const locale = personal ? lesson.view.lecture.locale : lesson.locale;
  const topic = personal ? lesson.view.lecture.topic : lesson.topic;
  const title = options.title ?? topic;
  const notice = options.privacyNotice ?? (personal
    ? locale === 'zh'
      ? '这是你自己的版本：含个人笔记、回答和提问。打印前请确认内容接收者。'
      : 'Your private copy with personal notes, answers and questions. Check recipients before printing.'
    : locale === 'zh'
      ? '这是发给别人的课程版本。导师提到你的话可能保留，发出去前请先听一遍。'
      : 'Shared course copy. Tutor narration may mention the learner; listen before forwarding.');
  const noticeHtml = escapeHtml(notice);
  const styles = [
    'html,body{margin:0;padding:0;background:#f6f7fb;color:#1f2430;font-family:-apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif;line-height:1.65}',
    '#app{max-width:980px;margin:0 auto;padding:24px}',
    '.wb-part{background:#fff;border:1px solid #dfe3ec;border-radius:12px;padding:16px 20px;margin:16px 0;break-inside:avoid}',
    '.wb-action{margin:6px 0}.wb-credit{display:block;color:#596276}.wb-image{max-width:100%;height:auto;display:block;margin:8px auto}',
    '.wb-controls{position:sticky;bottom:12px;display:flex;gap:8px;padding:10px;background:#fff;border:1px solid #dfe3ec;border-radius:10px}',
    'button{font:inherit;padding:8px 14px;cursor:pointer}.wb-private-note,.wb-print-privacy{color:#7a3b00}.wb-sheet{border-top:1px dashed #cbd2e0;margin-top:10px;padding-top:8px}',
    '@media print{@page{margin:14mm}.wb-controls,.wb-print-button{display:none!important}body,#app{background:#fff;color:#000}#app{max-width:none;padding:0}.wb-part{border:1px solid #bbb;box-shadow:none;page-break-inside:avoid}.wb-private-note,.wb-print-privacy{display:block!important}}',
  ].join('');
  const banner = personal
    ? `<div class="wb-print-banner" style="padding:10px 12px;border:1px solid #e5b26a;border-radius:8px;background:#fff8ed"><p class="wb-private-note">${noticeHtml}</p></div>`
    : `<div class="wb-share-banner" style="padding:10px 12px;border:1px solid #d7ddea;border-radius:8px"><p>${noticeHtml}</p></div>`;

  return `<!DOCTYPE html>
<html lang="${locale === 'zh' ? 'zh-CN' : 'en'}">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="${escapeHtml(csp)}">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(title)}</title>
<style>${styles}</style>
</head>
<body>
${banner}
<div id="app"></div>
<script type="application/json" id="${LESSON_DATA_SCRIPT_ID}">${inertJson(lesson)}</script>
<script id="${SHARE_PLAYER_SCRIPT_ID}">${code}</script>
</body>
</html>
`;
}

export interface PrintHtmlOptions {
  readonly locale?: Locale;
  readonly title: string;
  readonly markdown?: string;
  readonly view?: LectureView;
  readonly forbiddenValues?: readonly string[];
}

export function renderPrintHtml(options: PrintHtmlOptions): string {
  const locale = options.locale ?? 'zh';
  const lines = (options.markdown ?? '').split(/\r?\n/);
  const bodyHtml: string[] = [];
  for (const raw of lines) {
    const line = raw.trimEnd();
    if (!line.trim()) continue;
    if (line.startsWith('### ')) bodyHtml.push(`<h3>${escapeHtml(line.slice(4))}</h3>`);
    else if (line.startsWith('## ')) bodyHtml.push(`<h2>${escapeHtml(line.slice(3))}</h2>`);
    else if (line.startsWith('# ')) bodyHtml.push(`<h1>${escapeHtml(line.slice(2))}</h1>`);
    else if (line.startsWith('- ')) bodyHtml.push(`<p class="li">• ${escapeHtml(line.slice(2))}</p>`);
    else bodyHtml.push(`<p>${escapeHtml(line)}</p>`);
  }
  if (bodyHtml.length === 0 && options.view) {
    for (const segment of options.view.segments.filter(({ dropped }) => !dropped)) {
      bodyHtml.push(`<h2>${escapeHtml(segment.title)}</h2>`);
      for (const step of segment.steps) bodyHtml.push(`<p>${escapeHtml(step.say)}</p>`);
    }
  }
  const notice = locale === 'zh'
    ? '打印版包含你的学习记录，请确认接收者后再打印或另存为 PDF。'
    : 'This printable copy contains your study records. Confirm recipients before printing or saving to PDF.';
  const script = "document.getElementById('print-now').addEventListener('click',function(){window.print();});";
  const hash = createHash('sha256').update(script).digest('base64');
  const csp = `default-src 'none'; script-src 'sha256-${hash}'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'`;
  return `<!DOCTYPE html>
<html lang="${locale === 'zh' ? 'zh-CN' : 'en'}">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="${escapeHtml(csp)}">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(options.title)}</title>
<style>body{font-family:-apple-system,BlinkMacSystemFont,"PingFang SC",sans-serif;max-width:900px;margin:24px auto;padding:0 20px;color:#111;line-height:1.6}.print-note{border:1px solid #c98a2b;padding:10px;border-radius:6px}@media print{@page{margin:14mm}.print-actions{display:none}.print-note{border:none;padding:0;color:#333}}</style>
</head>
<body>
<div class="print-actions"><button id="print-now" type="button">${locale === 'zh' ? '打印 / 另存为 PDF' : 'Print / Save as PDF'}</button></div>
<p class="print-note">${escapeHtml(notice)}</p>
<main>${bodyHtml.join('\n')}</main>
<script>${script}</script>
</body>
</html>
`;
}

export function assertEmbeddedPicture(picture: Picture): void {
  assertSafeDataImage(picture.src, 'picture.src');
}

export type { BookPage };
