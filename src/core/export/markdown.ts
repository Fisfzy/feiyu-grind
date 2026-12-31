import type { Vault } from 'obsidian';
import { TFile } from 'obsidian';

import { GrindError } from '@/contracts/errors';
import { normalizeVaultPath } from '@/contracts/paths';
import type { CourseDetail } from '@/core/course/CourseStore';
import { buildCourseCheatSheet, nonOverwritePath, sanitizeNoteFileName, sourceWikiLink } from '@/core/course/notes';
import { localDay } from '@/core/model/course/types';
import type { Jot } from '@/core/model/lecture/jots';
import { sheetMarkdown } from '@/core/model/lecture/sheet';
import type { Action, LectureView, Segment, Step } from '@/core/model/lecture/types';
import { assertNoSecrets } from '@/core/store';

import { cleanFileBaseName, escapeMarkdownHtml, singleLineText } from './security';

export interface LessonMarkdownOptions {
  readonly audience?: 'self' | 'public';
  readonly jots?: readonly Jot[];
  readonly points?: readonly string[] | undefined;
  readonly sourceLink?: string | null;
  readonly includeStepSpeech?: boolean;
}

export interface MarkdownWriteOptions {
  readonly directory: string;
  readonly topic: string;
  readonly content: string;
  readonly fileName?: string;
  readonly tries?: number;
}

export interface MarkdownWriteResult {
  readonly path: string;
}

function cleanProse(text: string): string {
  return escapeMarkdownHtml(text.replace(/[\p{Cc}\p{Cf}]+/gu, (ch) => (ch === '\n' || ch === '\t' ? ch : ' ')));
}

function tableLines(label: string | undefined, rows: readonly (readonly string[])[]): string[] {
  const [head, ...body] = rows;
  if (!head) return [];
  const cell = (text: string): string => cleanProse(text).replace(/\|/g, '\\|').replace(/\s*\n\s*/g, ' ');
  return [
    ...(label ? [`**${cleanProse(label)}**`, ''] : []),
    `| ${head.map(cell).join(' | ')} |`,
    `| ${head.map(() => '---').join(' | ')} |`,
    ...body.map((row) => `| ${row.map(cell).join(' | ')} |`),
  ];
}

export function actionMarkdown(action: Action, locale: 'zh' | 'en'): string[] {
  switch (action.type) {
    case 'write':
      return [cleanProse(action.text)];
    case 'term':
      return [`- **${cleanProse(action.word)}**${action.en ? ` (${cleanProse(action.en)})` : ''}：${cleanProse(action.def)}${action.tex ? ` \`$${action.tex}$\`` : ''}`];
    case 'derive':
      return action.lines.map(({ tex, why }) => `- $${tex}$${why ? ` — ${cleanProse(why)}` : ''}`);
    case 'table':
      return tableLines(action.label, action.rows);
    case 'brace':
      return tableLines(action.title, [[action.title, ''], ...action.items.map(({ label, note }) => [label, note ?? ''])]);
    case 'versus':
      return tableLines(undefined, [
        [action.left.title, action.right.title],
        ...Array.from({ length: Math.max(action.left.points.length, action.right.points.length) }, (_, i) => [
          action.left.points[i] ?? '',
          action.right.points[i] ?? '',
        ]),
      ]);
    case 'bars':
      return [`- ${cleanProse(action.label ?? (locale === 'zh' ? '数据图' : 'Chart'))}`, ...action.items.map(({ label, value }) => `  - ${cleanProse(label)}: ${String(value)}`)];
    case 'timeline':
      return [`- ${locale === 'zh' ? '时间线' : 'Timeline'}`, ...action.events.map(({ when, what }) => `  - ${cleanProse(when)}：${cleanProse(what)}`)];
    case 'diagram':
      return [
        `- ${locale === 'zh' ? '结构图' : 'Diagram'}：${action.nodes.map(({ label }) => cleanProse(label)).join('、')}`,
        ...action.edges.map(({ from, to, label }) => `  - ${cleanProse(from)} → ${cleanProse(to)}${label ? `（${cleanProse(label)}）` : ''}`),
      ];
    case 'picture':
      return [`- ${locale === 'zh' ? '配图' : 'Picture'}：${cleanProse(action.label ?? '')}`];
    case 'physics':
      return [`- ${locale === 'zh' ? '演示' : 'Demonstration'}：${cleanProse(action.model)}`];
    case 'circuit':
      return [`- ${locale === 'zh' ? '电路' : 'Circuit'}：${action.volts} V`];
    case 'ray':
      return [`- ${locale === 'zh' ? '光路' : 'Ray'}：${action.from} → ${action.to}，${String(action.angle)}°`];
    default:
      return [];
  }
}

function segmentMarkdown(segment: Segment, locale: 'zh' | 'en', audience: 'self' | 'public', includeSpeech: boolean, crossed: ReadonlySet<string>): string[] {
  const lines: string[] = [];
  const personal = audience === 'self';
  if (personal && segment.kind === 'answer' && segment.question) {
    lines.push(`> ${locale === 'zh' ? '我的提问' : 'My question'}：${cleanProse(segment.question)}`, '');
  }
  for (const step of segment.steps) {
    lines.push(...stepLines(step, locale, includeSpeech, crossed));
  }
  if (personal && segment.reply) {
    lines.push(`- ${locale === 'zh' ? '我的回答' : 'My answer'}：${cleanProse(segment.reply)}`);
  }
  return lines;
}

function stepLines(step: Step, locale: 'zh' | 'en', includeSpeech: boolean, crossed: ReadonlySet<string>): string[] {
  const out: string[] = [];
  if (includeSpeech && step.say.trim()) out.push(cleanProse(step.say), '');
  const action = step.do;
  if (action && !('id' in action && crossed.has(action.id)) && action.type !== 'page' && action.type !== 'exam' && action.type !== 'clip') {
    out.push(...actionMarkdown(action, locale), '');
  }
  return out;
}

export function buildLessonMarkdown(view: LectureView, options: LessonMarkdownOptions = {}): string {
  const audience = options.audience ?? 'self';
  const locale = view.lecture.locale;
  const title = cleanProse(singleLineText(view.lecture.topic));
  const parts = view.segments.filter(({ kind, dropped }) => kind === 'lesson' && !dropped);
  const crossed = new Set(
    view.segments
      .filter(({ dropped }) => !dropped)
      .flatMap(({ steps }) => steps.flatMap(({ do: action }) => (action?.type === 'cross' ? [action.target] : []))),
  );
  const includeSpeech = options.includeStepSpeech ?? true;
  const labels = locale === 'zh'
    ? { sheet: '课后要点', words: '术语', def: '定义', learned: '要点', careful: '易错点', myNotes: '我的白板笔记', corrections: '更正', source: '来源笔记' }
    : { sheet: 'Lesson notes', words: 'Term', def: 'Definition', learned: 'Key points', careful: 'Watch out', myNotes: 'My whiteboard notes', corrections: 'Corrections', source: 'Source note' };
  const out: string[] = [`# ${title}`, ''];

  for (const part of parts) {
    out.push(`## ${cleanProse(part.title)}`, '');
    out.push(...segmentMarkdown(part, locale, audience, includeSpeech, crossed));
    if (part.sheet) {
      out.push(`**${labels.sheet}**`, '', ...sheetMarkdown(part.sheet, { word: labels.words, def: labels.def, learned: labels.learned, careful: labels.careful }), '');
    }
    if (part.dropped === undefined) {
      const fixes = view.segments.filter(
        (candidate) => candidate.kind === 'answer' && candidate.correction && !candidate.dropped && (candidate.anchor ?? '').startsWith(`${part.id}:`),
      );
      for (const fix of fixes) {
        out.push(`### ${labels.corrections}：${cleanProse(fix.title)}`, '');
        for (const step of fix.steps) out.push(...stepLines(step, locale, includeSpeech, crossed));
      }
    }
  }

  if (audience === 'self') {
    const answers = view.segments.filter((segment) => segment.kind === 'answer' && !segment.dropped && !segment.correction);
    if (answers.length > 0) {
      out.push(`## ${locale === 'zh' ? '我的提问与答疑' : 'My questions and answers'}`, '');
      for (const answer of answers) {
        out.push(...segmentMarkdown(answer, locale, audience, includeSpeech, crossed));
      }
    }
  }

  if (audience === 'self' && options.jots && options.jots.length > 0) {
    out.push(`## ${labels.myNotes}`, '');
    for (const jot of options.jots) {
      if (jot.kind === 'text') out.push(`- ${cleanProse(jot.text)}`);
      else if (jot.kind === 'lit') out.push(`- ${cleanProse(jot.words)}`);
      else out.push(`- ${locale === 'zh' ? '手绘笔迹（见个人笔记网页）' : 'Hand-drawn stroke (see personal notes HTML)'}`);
    }
    out.push('');
  }

  const sourceLink = options.sourceLink;
  if (sourceLink) out.push('---', `${labels.source}：${sourceLink}`, '');
  return `${out.join('\n').replace(/\n{3,}/g, '\n\n').trim()}\n`;
}

export function buildCheatSheetMarkdown(detail: CourseDetail, today?: string): string {
  return buildCourseCheatSheet(detail, today ?? localDay()).markdown;
}

export function buildPersonalNotesMarkdown(
  view: LectureView,
  jots: readonly Jot[] = [],
  source?: { readonly kind: 'file' | 'chat'; readonly name: string; readonly path?: string | undefined },
): string {
  const link = sourceWikiLink(source);
  const base = buildLessonMarkdown(view, {
    audience: 'self',
    jots,
    sourceLink: link,
    points: undefined,
  });
  return `${base}\n> ${view.lecture.locale === 'zh' ? '这是你自己的版本，包含个人笔记、回答和提问，请勿直接发给别人。' : 'This is your private copy with your notes, answers and questions. Do not share it directly.'}\n`;
}

function resolveTargetDirectory(directory: string): string {
  if (!directory || directory.startsWith('/') || directory.startsWith('\\') || /^[A-Za-z]:/.test(directory)) {
    throw new GrindError('validation', `导出目录必须是 Vault 内相对目录: ${directory}`);
  }
  return normalizeVaultPath(directory);
}

function resolveNoteFileName(topic: string, explicit?: string): string {
  const raw = explicit ?? `${sanitizeNoteFileName(topic)}.md`;
  const base = raw.endsWith('.md') ? raw.slice(0, -3) : raw;
  if (base.includes('/') || base.includes('\\')) throw new GrindError('validation', '笔记文件名不能包含目录分隔符');
  return `${cleanFileBaseName(base, 'notes')}.md`;
}

export async function writeMarkdownNonOverwrite(vault: Vault, options: MarkdownWriteOptions): Promise<MarkdownWriteResult> {
  const directory = resolveTargetDirectory(options.directory);
  const fileName = resolveNoteFileName(options.topic, options.fileName);
  const base = fileName.slice(0, -3);
  assertNoSecrets({ text: options.content }, 'markdown-export');
  const tries = options.tries ?? 50;

  for (let no = 1; no <= tries; no += 1) {
    const candidate = `${directory}/${base}${no === 1 ? '' : ` ${String(no)}`}.md`;
    if (vault.getAbstractFileByPath(candidate)) continue;
    try {
      await vault.create(candidate, options.content);
      return { path: candidate };
    } catch (error) {
      if (vault.getAbstractFileByPath(candidate)) continue;
      throw new GrindError('storage', `写入导出 Markdown 失败: ${candidate}`, { cause: error });
    }
  }
  throw new GrindError('conflict', '同名导出笔记过多，无法在不覆盖的前提下写入');
}

export async function replaceMarkdownIfUnchanged(
  vault: Vault,
  path: string,
  expectedContent: string,
  nextContent: string,
): Promise<void> {
  if (path.startsWith('/') || /^[A-Za-z]:/.test(path)) throw new GrindError('validation', '目标路径必须是 Vault 相对路径');
  const normalized = normalizeVaultPath(path);
  const entry = vault.getAbstractFileByPath(normalized);
  if (!(entry instanceof TFile)) throw new GrindError('not_found', `导出文件不存在: ${normalized}`);
  try {
    await vault.process(entry, (latest) => {
      if (latest !== expectedContent) {
        throw new GrindError('revision_conflict', '导出文件已被外部修改，拒绝静默覆盖');
      }
      return nextContent;
    });
  } catch (error) {
    if (GrindError.is(error)) throw error;
    throw new GrindError('storage', `更新导出文件失败: ${normalized}`, { cause: error });
  }
}

export async function writeTextNonOverwrite(
  vault: Vault,
  directory: string,
  fileName: string,
  content: string,
  tries = 50,
): Promise<MarkdownWriteResult> {
  const cleanDir = resolveTargetDirectory(directory);
  const cleanName = cleanFileBaseName(fileName.replace(/\.[^.]+$/, ''), 'export');
  const extMatch = /\.([A-Za-z0-9]{1,8})$/.exec(fileName);
  const ext = extMatch?.[1]?.toLowerCase() ?? 'txt';
  for (let no = 1; no <= tries; no += 1) {
    const candidate = `${cleanDir}/${cleanName}${no === 1 ? '' : ` ${String(no)}`}.${ext}`;
    if (vault.getAbstractFileByPath(candidate)) continue;
    try {
      await vault.create(candidate, content);
      return { path: candidate };
    } catch (error) {
      if (vault.getAbstractFileByPath(candidate)) continue;
      throw new GrindError('storage', `写入导出文件失败: ${candidate}`, { cause: error });
    }
  }
  throw new GrindError('conflict', '同名导出文件过多，无法在不覆盖的前提下写入');
}

export { nonOverwritePath, sanitizeNoteFileName, sourceWikiLink };
