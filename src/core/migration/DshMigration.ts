import { createHash } from 'node:crypto';
import { join } from 'node:path';

import type { Vault } from 'obsidian';
import { z } from 'zod';

import { GrindError } from '@/contracts/errors';
import type { CourseId } from '@/contracts/ids';
import { asCourseId, isCourseId } from '@/contracts/ids';
import type { VaultPaths } from '@/contracts/paths';
import { CourseAgentBindingSchema, createVaultPaths } from '@/contracts/paths';
import { isSafeDataImage } from '@/core/export/security';
import type { Book } from '@/core/model/book/types';
import { BOOK_ID } from '@/core/model/book/types';
import { CourseSchema, QuizSchema } from '@/core/model/course/schema';
import type { Course, Quiz } from '@/core/model/course/types';
import type { JotBook } from '@/core/model/lecture/jots';
import { JotBookSchema } from '@/core/model/lecture/jots';
import { LectureSchema, SegmentSchema } from '@/core/model/lecture/schema';
import type { Lecture, LectureView, Segment } from '@/core/model/lecture/types';
import type { OwnModel } from '@/core/model/own-model';
import { OwnModelSchema } from '@/core/model/own-model';
import type { RecallRecord } from '@/core/model/recall';
import { RecallSchema } from '@/core/model/recall';
import {
  BlueprintSchema,
  ConceptMapSchema,
  GoalSchema,
  ProbeSchema,
  SAFE_KEY,
  SessionLinkSchema,
} from '@/core/model/schema';
import { StudyRecordSchema } from '@/core/model/study';
import { TtsConfigSchema } from '@/core/model/tts';
import { assertNoSecrets } from '@/core/store';
import { isSecretExtraField } from '@/core/voice/configStore';
import { ActivityDayRecordSchema,LibraryBookSchema, LibraryBookTextSchema } from '@/platform/vault/schemas';
import { ensureVaultFolder, normalizeVaultFilePath } from '@/platform/vault/VaultPaths';
import { createVaultRepositories } from '@/platform/vault/VaultRepositories';

import { migrateDshRecordVersion, MissingDshRecordMigrationError, UnsupportedDshRecordVersionError } from './recordMigrations';
import type { RawDshRecord as RawDshRecordLike } from './source';
import {
  computeDshSourceHashes,
  isIgnoredStorageEntry,
  nodeDshFileSystem,
  readDshTables,
  resolveDshSource,
} from './source';
import type {
  DshMigratedSettings,
  DshMigrationCounts,
  DshMigrationFailure,
  DshMigrationOptions,
  DshMigrationReport,
  DshMigrationRepositories,
  DshQuarantineEntry,
} from './types';
import { DSH_PRIVACY_EXCLUSIONS } from './types';

export type DshMigrationRunResult = DshMigrationReport;

const PICTURE_META_SCHEMA = z.object({
  title: z.string(),
  by: z.string(),
  license: z.string(),
  page: z.string(),
  src: z.string().refine(isSafeDataImage),
});

type SchemaLike<T> = { safeParse(value: unknown): { success: true; data: T } | { success: false; error: { issues: readonly { path: readonly PropertyKey[]; code: string }[] } } };
type ParseGroupFn = <T>(domain: string, table: string, schema: SchemaLike<T>) => { item: RawDshRecordLike; value: T }[];

interface PendingQuarantine {
  readonly domain: string;
  readonly table: string;
  readonly key: string;
  readonly sourcePath: string;
  readonly rawText: string;
  readonly reason: string;
  readonly version?: number;
}

interface CourseUnit {
  readonly courseId: CourseId;
  readonly oldSessionId: string;
  readonly value: Course;
  readonly item: RawDshRecordLike;
}

interface LectureUnit {
  readonly courseId?: CourseId;
  readonly lessonId?: string;
  readonly standaloneKey?: string;
  readonly targetSessionId: string;
  readonly envelope: LectureView;
  readonly item: RawDshRecordLike;
  readonly oldSessionKey: string;
}

function normalizeLegacyBookKind(kind: unknown): unknown {
  if (typeof kind !== 'string') return kind;
  const aliases: Record<string, string> = { notes: 'text', note: 'text', markdown: 'text', md: 'text', txt: 'text', doc: 'word', docx: 'word', ppt: 'slides', pptx: 'slides' };
  return aliases[kind] ?? kind;
}

function normalizeLegacyBookMeta(value: unknown): unknown {
  if (!isRecord(value)) return value;
  return { ...value, kind: normalizeLegacyBookKind(value.kind) };
}

function normalizeCourseBookKinds(value: unknown): unknown {
  if (!isRecord(value) || !Array.isArray(value.books)) return value;
  return { ...value, books: value.books.map(normalizeLegacyBookMeta) };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function shaShort(input: string, length = 20): string {
  return createHash('sha256').update(input).digest('hex').slice(0, length);
}

function safeReasonFromIssues(issues: readonly { path: readonly PropertyKey[]; code: string }[]): string {
  const paths = issues
    .slice(0, 6)
    .map((issue) => issue.path.map((part) => (/api|token|secret|key|password/i.test(String(part)) ? '<field>' : String(part))).join('.'))
    .join(', ');
  return `schema-validation:${paths.slice(0, 180) || 'root'}`;
}

function safeErrorCode(error: unknown): string {
  if (GrindError.is(error)) return error.code;
  return error instanceof Error ? error.name : 'unknown-error';
}

async function saveIfNeeded<T>(options: {
  readonly exists: () => Promise<{ readonly revision: number } | null>;
  readonly save: (value: T, expectedRevision: number | null) => Promise<unknown>;
  readonly value: T;
  readonly overwrite: boolean;
}): Promise<'written' | 'skipped'> {
  const current = await options.exists();
  if (current && !options.overwrite) return 'skipped';
  try {
    await options.save(options.value, current?.revision ?? null);
    return 'written';
  } catch (error) {
    if (GrindError.is(error) && error.code === 'revision_conflict') {
      const fresh = await options.exists();
      if (fresh && !options.overwrite) return 'skipped';
      await options.save(options.value, fresh?.revision ?? null);
      return 'written';
    }
    throw error;
  }
}

function dataImageToBytes(dataUrl: string): { ext: string; bytes: Uint8Array } {
  const match = /^data:image\/(png|jpeg|webp|gif);base64,([A-Za-z0-9+/]+={0,2})$/.exec(dataUrl);
  if (!match || !match[1] || !match[2]) throw new GrindError('validation', '非法的内嵌图片 data URL');
  const ext = match[1] === 'jpeg' ? 'jpg' : match[1];
  const bytes = Uint8Array.from(Buffer.from(match[2], 'base64'));
  return { ext, bytes };
}

export class DshMigrationService {
  constructor(private readonly options: DshMigrationOptions) {}

  async run(): Promise<DshMigrationReport> {
    const fs = this.options.fs ?? nodeDshFileSystem;
    const vault = this.options.vault;
    const paths = this.options.paths ?? createVaultPaths(this.options.root);
    const now = this.options.now ?? (() => new Date());
    const maxRecordBytes = this.options.maxRecordBytes ?? 16 * 1024 * 1024;

    let ownedBundle: ReturnType<typeof createVaultRepositories> | undefined;
    if (!this.options.repositories) {
      ownedBundle = createVaultRepositories(vault, { paths, root: paths.root });
    }
    const repos: DshMigrationRepositories = this.options.repositories ?? ownedBundle!;
    const binaries = this.options.binaries ?? repos.binaries;

    try {
      const resolved = await resolveDshSource(fs, this.options.sourceDir);
      const hashesBefore = await computeDshSourceHashes(fs, resolved);
      const tables = await readDshTables(fs, resolved.storagesDir, maxRecordBytes);
      const counts = emptyCounts();
      const failures: DshMigrationFailure[] = [];
      const pendingQuarantine: PendingQuarantine[] = tables.failures.map((failure) => ({
        domain: failure.domain,
        table: failure.table,
        key: failure.key,
        sourcePath: failure.filePath,
        rawText: failure.rawText,
        reason: failure.reason,
        ...(failure.version !== undefined ? { version: failure.version } : {}),
      }));
      const customMigrations = this.options.migrations;
      const overwrite = this.options.overwriteExisting ?? false;
      let skippedExisting = 0;
      let strippedSecretFields = 0;

      const recordMigrationError = (item: RawDshRecordLike, error: unknown): void => {
        const reason = error instanceof UnsupportedDshRecordVersionError
          ? 'unsupported-record-version'
          : error instanceof MissingDshRecordMigrationError
            ? 'missing-version-migration'
            : 'record-migration-failed';
        pendingQuarantine.push({ domain: item.domain, table: item.table, key: item.key, sourcePath: item.filePath, rawText: item.rawText, reason, version: item.version });
      };

      const parseGroup: ParseGroupFn = <T,>(domain: string, table: string, schema: SchemaLike<T>): { item: RawDshRecordLike; value: T }[] => {
        const out: { item: RawDshRecordLike; value: T }[] = [];
        for (const item of tables.records) {
          if (item.domain !== domain || item.table !== table) continue;
          let migrated: unknown;
          try {
            migrated = migrateDshRecordVersion(domain, table, item.version, item.value, item.key, customMigrations?.[`${domain}.${table}`]);
          } catch (error) {
            recordMigrationError(item, error);
            continue;
          }
          const schemaInput = domain === 'dtcourse' && table === 'courses' ? normalizeCourseBookKinds(migrated) : migrated;
          const parsed = schema.safeParse(schemaInput);
          if (!parsed.success) {
            pendingQuarantine.push({
              domain, table, key: item.key, sourcePath: item.filePath, rawText: item.rawText, version: item.version,
              reason: safeReasonFromIssues(parsed.error.issues),
            });
            continue;
          }
          out.push({ item, value: parsed.data });
        }
        return out;
      };

      const courseUnits: CourseUnit[] = [];
      const courseIdByOldSession = new Map<string, CourseId>();
      const seenCourseIds = new Set<string>();
      for (const { item, value } of parseGroup('dtcourse', 'courses', CourseSchema)) {
        const oldSession = value.sessionId || item.key;
        const candidate = isCourseId(oldSession) ? asCourseId(oldSession) : asCourseId(`c${shaShort(`dsh-course:${oldSession}`, 24)}`);
        if (seenCourseIds.has(candidate)) {
          pendingQuarantine.push({ domain: item.domain, table: item.table, key: item.key, sourcePath: item.filePath, rawText: item.rawText, reason: 'duplicate-course-id', version: item.version });
          continue;
        }
        const migrated = CourseSchema.safeParse({ ...value, sessionId: candidate });
        if (!migrated.success) {
          pendingQuarantine.push({ domain: item.domain, table: item.table, key: item.key, sourcePath: item.filePath, rawText: item.rawText, reason: safeReasonFromIssues(migrated.error.issues), version: item.version });
          continue;
        }
        seenCourseIds.add(candidate);
        courseIdByOldSession.set(oldSession, candidate);
        courseIdByOldSession.set(item.key, candidate);
        courseUnits.push({ courseId: candidate, oldSessionId: oldSession, value: migrated.data, item });
      }

      const runUnit = async (scope: string, key: string, task: () => Promise<'written' | 'skipped' | void>): Promise<'written' | 'skipped' | 'failed'> => {
        try {
          const outcome = await task();
          return outcome ?? 'written';
        } catch (error) {
          failures.push({ scope, key: key.slice(0, 120), message: `迁移写入失败 (${safeErrorCode(error)})` });
          return 'failed';
        }
      };

      const saveCourse = async (unit: CourseUnit): Promise<void> => {
        const repo = repos.courses;
        if (!repo) return;
        const status = await runUnit('courses', unit.courseId, () => saveIfNeeded({
          exists: () => repo.load(unit.courseId),
          save: (value, rev) => repo.save(unit.courseId, value, rev),
          value: unit.value,
          overwrite,
        }));
        if (status === 'written') counts.courses += 1;
        else if (status === 'skipped') skippedExisting += 1;
      };
      for (const unit of courseUnits) await saveCourse(unit);

      const quizUnits = parseGroup('dtcourse', 'quizzes', QuizSchema);
      for (const { item, value } of quizUnits) {
        const courseId = courseIdByOldSession.get(value.sessionId);
        if (!courseId) {
          pendingQuarantine.push({ domain: item.domain, table: item.table, key: item.key, sourcePath: item.filePath, rawText: item.rawText, reason: 'missing-course-for-quiz', version: item.version });
          continue;
        }
        const next: Quiz = { ...value, sessionId: courseId };
        if (!repos.quizzes) continue;
        const repo = repos.quizzes;
        const status = await runUnit('quizzes', `${courseId}--${value.lessonId}--${String(value.no)}`, () => saveIfNeeded({
          exists: () => repo.load(courseId, value.lessonId, value.no),
          save: (v, rev) => repo.save(courseId, value.lessonId, value.no, v, rev),
          value: next,
          overwrite,
        }));
        if (status === 'written') counts.quizzes += 1;
        else if (status === 'skipped') skippedExisting += 1;
      }

      const headerPairs = parseGroup('wblecture', 'lectures', LectureSchema);
      const headers = new Map<string, { header: Lecture; item: RawDshRecordLike }>();
      const headerList: { header: Lecture; item: RawDshRecordLike }[] = [];
      for (const pair of headerPairs) {
        const entry = { header: pair.value, item: pair.item };
        headerList.push(entry);
        if (!headers.has(pair.value.sessionId)) headers.set(pair.value.sessionId, entry);
        if (!headers.has(pair.item.key)) headers.set(pair.item.key, entry);
      }

      const segmentPairs = parseGroup('wblecture', 'segments', SegmentSchema);
      const segmentsByHeader = new Map<RawDshRecordLike, Segment[]>();
      const orphanSegments: { item: RawDshRecordLike; segment: Segment }[] = [];
      for (const pair of segmentPairs) {
        const entry = headers.get(pair.value.sessionId);
        let owner = entry;
        if (!owner) {
          for (const [lectureKey, candidate] of headers) {
            if (pair.item.key.startsWith(`${lectureKey}--`)) {
              owner = candidate;
              break;
            }
          }
        }
        if (!owner) {
          orphanSegments.push({ item: pair.item, segment: pair.value });
          continue;
        }
        const list = segmentsByHeader.get(owner.item) ?? [];
        list.push(pair.value);
        segmentsByHeader.set(owner.item, list);
      }
      for (const orphan of orphanSegments) {
        pendingQuarantine.push({ domain: orphan.item.domain, table: orphan.item.table, key: orphan.item.key, sourcePath: orphan.item.filePath, rawText: orphan.item.rawText, reason: 'missing-or-corrupt-lecture-header', version: orphan.item.version });
      }

      const lectureUnits: LectureUnit[] = [];
      const standaloneSessionMap = new Map<string, string>();
      const lectureKeyMap = new Map<string, string>();
      const processedHeaderItems = new Set<RawDshRecordLike>();

      const buildLectureUnit = (entry: { header: Lecture; item: RawDshRecordLike }, sourceKey: string): void => {
        const { header, item } = entry;
        const rawKey = header.sessionId || sourceKey;
        const match = /^(.+)--(l\d+)$/.exec(rawKey) ?? /^(.+)--(l\d+)$/.exec(sourceKey);
        let courseId: CourseId | undefined;
        let lessonId: string | undefined;
        let targetSessionId: string;
        if (match && match[1] && match[2] && courseIdByOldSession.has(match[1])) {
          courseId = courseIdByOldSession.get(match[1]);
          lessonId = match[2];
          targetSessionId = `${courseId}--${lessonId}`;
        } else {
          targetSessionId = safeStandaloneKey(rawKey);
          standaloneSessionMap.set(rawKey, targetSessionId);
          if (item.key) standaloneSessionMap.set(item.key, targetSessionId);
        }
        const segments = (segmentsByHeader.get(item) ?? [])
          .slice()
          .sort((a, b) => a.seq - b.seq || a.id.localeCompare(b.id));
        const seenIds = new Set<string>();
        const cleanSegments: Segment[] = [];
        for (const segment of segments) {
          if (seenIds.has(segment.id)) {
            pendingQuarantine.push({ domain: 'wblecture', table: 'segments', key: segment.id, sourcePath: item.filePath, rawText: JSON.stringify(segment), reason: 'duplicate-segment-id', version: segment.v });
            continue;
          }
          seenIds.add(segment.id);
          cleanSegments.push({ ...segment, sessionId: targetSessionId });
        }
        const cleanHeader: Lecture = { ...header, sessionId: targetSessionId };
        if (!LectureSchema.safeParse(cleanHeader).success) {
          pendingQuarantine.push({ domain: item.domain, table: item.table, key: item.key, sourcePath: item.filePath, rawText: item.rawText, reason: 'migrated-header-schema-invalid', version: item.version });
          return;
        }
        lectureUnits.push({
          ...(courseId !== undefined ? { courseId } : {}),
          ...(lessonId !== undefined ? { lessonId } : {}),
          ...(courseId === undefined ? { standaloneKey: targetSessionId } : {}),
          targetSessionId,
          envelope: { lecture: cleanHeader, segments: cleanSegments },
          item,
          oldSessionKey: rawKey,
        });
        lectureKeyMap.set(rawKey, targetSessionId);
        lectureKeyMap.set(item.key, targetSessionId);
      };

      for (const entry of headerList) {
        if (processedHeaderItems.has(entry.item)) continue;
        processedHeaderItems.add(entry.item);
        buildLectureUnit(entry, entry.item.key);
      }

      for (const unit of lectureUnits) {
        if (unit.courseId && unit.lessonId) {
          if (!repos.lectures) continue;
          const repo = repos.lectures;
          const courseId = unit.courseId;
          const lessonId = unit.lessonId;
          const status = await runUnit('lectures', `${courseId}--${lessonId}`, () => saveIfNeeded({
            exists: () => repo.load(courseId, lessonId),
            save: (v, rev) => repo.save(courseId, lessonId, v, rev),
            value: unit.envelope,
            overwrite,
          }));
          if (status === 'written') {
            counts.lectures += 1;
            counts.segments += unit.envelope.segments.length;
          }
        } else if (unit.standaloneKey) {
          if (!repos.standaloneLectures) continue;
          const repo = repos.standaloneLectures;
          const key = unit.standaloneKey;
          const status = await runUnit('standaloneLectures', key, () => saveIfNeeded({
            exists: () => repo.load(key),
            save: (v, rev) => repo.save(key, v, rev),
            value: unit.envelope,
            overwrite,
          }));
          if (status === 'written') {
            counts.standaloneLectures += 1;
            counts.segments += unit.envelope.segments.length;
          }
        }
      }

      for (const { item, value } of parseGroup('wblecture', 'jots', JotBookSchema)) {
        const targetKey = lectureKeyMap.get(value.sessionId) ?? lectureKeyMap.get(item.key) ?? mapLooseKey(value.sessionId || item.key, courseIdByOldSession, standaloneSessionMap);
        if (!SAFE_KEY.test(targetKey)) {
          pendingQuarantine.push({ domain: item.domain, table: item.table, key: item.key, sourcePath: item.filePath, rawText: item.rawText, reason: 'unsafe-jot-key', version: item.version });
          continue;
        }
        const next: JotBook = { sessionId: targetKey, jots: value.jots };
        if (!repos.jots) continue;
        const repo = repos.jots;
        const status = await runUnit('jots', targetKey, () => saveIfNeeded({
          exists: () => repo.load(targetKey),
          save: (v, rev) => repo.save(targetKey, v, rev),
          value: next,
          overwrite,
        }));
        if (status === 'written') counts.jots += 1;
      }

      const handledStudySessions = new Set<string>();
      const studyPairs = parseGroup('dtstudy', 'sessions', StudyRecordSchema);
      for (const { item, value } of studyPairs) {
        const oldSession = value.sessionId || item.key;
        let targetSession: string | undefined;
        if (courseIdByOldSession.has(oldSession)) targetSession = courseIdByOldSession.get(oldSession);
        else if (standaloneSessionMap.has(oldSession)) targetSession = standaloneSessionMap.get(oldSession);
        else if (value.mode !== 'course') targetSession = safeStandaloneKey(oldSession);

        if (!targetSession) {
          pendingQuarantine.push({ domain: item.domain, table: item.table, key: item.key, sourcePath: item.filePath, rawText: item.rawText, reason: 'missing-course-for-study-record', version: item.version });
          continue;
        }
        const next = StudyRecordSchema.safeParse({ ...value, sessionId: targetSession });
        if (!next.success) {
          pendingQuarantine.push({ domain: item.domain, table: item.table, key: item.key, sourcePath: item.filePath, rawText: item.rawText, reason: safeReasonFromIssues(next.error.issues), version: item.version });
          continue;
        }
        handledStudySessions.add(targetSession);
        if (!repos.study) continue;
        const repo = repos.study;
        const status = await runUnit('study', targetSession, () => saveIfNeeded({
          exists: () => repo.load(targetSession),
          save: (v, rev) => repo.save(targetSession, v, rev),
          value: next.data,
          overwrite,
        }));
        if (status === 'written') counts.studyRecords += 1;
      }
      for (const unit of courseUnits) {
        if (handledStudySessions.has(unit.courseId)) continue;
        const targetSession = unit.courseId as string;
        if (!repos.study) continue;
        const repo = repos.study;
        const record = StudyRecordSchema.parse({ v: 1, sessionId: unit.courseId, mode: 'course', openedAt: unit.value.createdAt });
        const status = await runUnit('study-default', targetSession, () => saveIfNeeded({
          exists: () => repo.load(targetSession),
          save: (v, rev) => repo.save(targetSession, v, rev),
          value: record,
          overwrite: false,
        }));
        if (status === 'written') counts.studyRecords += 1;
      }

      for (const { value } of parseGroup('dtdays', 'days', ActivityDayRecordSchema)) {
        if (!repos.activity) continue;
        const repo = repos.activity;
        const outcome = await runUnit('activity', value.date, async () => {
          const existing = await repo.loadDay(value.date);
          const merged = existing
            ? { ...value, steps: Math.max(existing.value.steps, value.steps), answers: Math.max(existing.value.answers, value.answers) }
            : value;
          if (existing && !overwrite && existing.value.steps === merged.steps && existing.value.answers === merged.answers) return 'skipped';
          await repo.saveDay(value.date, merged, existing?.revision ?? null);
          return 'written';
        });
        if (outcome === 'written') counts.activityDays += 1;
      }

      const recallIncoming = new Map<string, RecallRecord>();
      for (const { value } of parseGroup('dtrecall', 'cards', RecallSchema)) {
        const sessionId = mapLooseKey(value.sessionId, courseIdByOldSession, standaloneSessionMap);
        const prefix = `${value.sessionId}--`;
        let id = value.id.startsWith(prefix) ? `${sessionId}--${value.id.slice(prefix.length)}` : value.id;
        if (!SAFE_KEY.test(id)) id = `r${shaShort(`${sessionId}:${value.id}`, 40)}`;
        recallIncoming.set(id, { ...value, id, sessionId });
      }
      if (recallIncoming.size > 0 && repos.recall) {
        const repo = repos.recall;
        const outcome = await runUnit('recall', 'cards.json', async () => {
          const existingSnap = await repo.load();
          const merged = new Map<string, RecallRecord>();
          for (const record of existingSnap?.value ?? []) merged.set(record.id, record);
          for (const [id, record] of recallIncoming) {
            if (!overwrite && merged.has(id)) continue;
            merged.set(id, record);
          }
          const next = [...merged.values()];
          if (!existingSnap || overwrite || next.length !== existingSnap.value.length || recallChanged(existingSnap.value, next)) {
            await repo.save(next, existingSnap?.revision ?? null);
          }
          return 'written' as const;
        });
        if (outcome === 'written') counts.recallCards += recallIncoming.size;
      }

      await this.importLegacyDtutor(parseGroup, repos, counts, runUnit, courseIdByOldSession, standaloneSessionMap, overwrite);
      await this.importBooksAndBinaries(fs, resolved.dataDir, repos, binaries, paths, counts, failures, pendingQuarantine, overwrite, maxRecordBytes);

      await this.importExplicitAgentBindings(repos, courseIdByOldSession, runUnit);

      const settingsResult = await this.readNonDomainSettings(fs, resolved.dataDir, pendingQuarantine, maxRecordBytes);
      const settings = settingsResult.settings;
      strippedSecretFields = settingsResult.strippedSecrets;

      const quarantineEntries = await this.writeQuarantine(vault, paths, now(), pendingQuarantine, failures);
      const manifestPath = await this.writeQuarantineManifest(vault, paths, now(), quarantineEntries, failures);

      const hashesAfter = await computeDshSourceHashes(fs, resolved);
      const sourceUnchanged = sameHashes(hashesBefore, hashesAfter);
      if (!sourceUnchanged) failures.push({ scope: 'source', key: resolved.sourceDir, message: 'DSH 源目录在迁移前后哈希不一致' });
      void manifestPath;

      return {
        ok: sourceUnchanged && failures.length === 0,
        sourceDir: resolved.sourceDir,
        storagesDir: resolved.storagesDir,
        dataDir: resolved.dataDir,
        sourceUnchanged,
        sourceHashesBefore: hashesBefore,
        sourceHashesAfter: hashesAfter,
        imported: counts,
        skippedExisting,
        quarantined: quarantineEntries,
        failures,
        courseIdMap: Object.fromEntries(courseIdByOldSession),
        agentBindingsPending: courseUnits.filter((u) => !(this.options.agentBindings && (this.options.agentBindings[u.oldSessionId] || this.options.agentBindings[u.courseId]))).map((u) => u.courseId),
        settings,
        skippedSecretFields: strippedSecretFields,
        excluded: DSH_PRIVACY_EXCLUSIONS,
      };
    } finally {
      if (ownedBundle) {
        await ownedBundle.flush().catch(() => undefined);
        ownedBundle.dispose();
      }
    }
  }

  private async importLegacyDtutor(
    parseGroup: ParseGroupFn,
    repos: DshMigrationRepositories,
    counts: DshMigrationCounts,
    runUnit: (scope: string, key: string, task: () => Promise<'written' | 'skipped' | void>) => Promise<'written' | 'skipped' | 'failed'>,
    courseMap: ReadonlyMap<string, CourseId>,
    standaloneMap: ReadonlyMap<string, string>,
    overwrite: boolean,
  ): Promise<void> {
    for (const { value } of parseGroup('dtutor', 'goals', GoalSchema)) {
      const repo = repos.goals;
      if (!repo) continue;
      const status = await runUnit('dtutor.goals', value.id, () => saveIfNeeded({ exists: () => repo.load(value.id), save: (v, rev) => repo.save(value.id, v, rev), value, overwrite }));
      if (status === 'written') counts.legacyGoals += 1;
    }
    for (const { value } of parseGroup('dtutor', 'session_links', SessionLinkSchema)) {
      const sessionId = mapLooseKey(value.sessionId, courseMap, standaloneMap);
      const next = SessionLinkSchema.safeParse({ ...value, sessionId });
      const repo = repos.sessionLinks;
      if (!repo || !next.success) continue;
      const status = await runUnit('dtutor.session_links', sessionId, () => saveIfNeeded({ exists: () => repo.load(sessionId), save: (v, rev) => repo.save(sessionId, v, rev), value: next.data, overwrite }));
      if (status === 'written') counts.sessionLinks += 1;
    }
    for (const { value } of parseGroup('dtutor', 'maps', ConceptMapSchema)) {
      const repo = repos.conceptMaps;
      if (!repo) continue;
      const status = await runUnit('dtutor.maps', value.goalId, () => saveIfNeeded({ exists: () => repo.load(value.goalId), save: (v, rev) => repo.save(value.goalId, v, rev), value, overwrite }));
      if (status === 'written') counts.conceptMaps += 1;
    }
    for (const { value } of parseGroup('dtutor', 'probes', ProbeSchema)) {
      const sessionId = mapLooseKey(value.sessionId, courseMap, standaloneMap);
      const next = ProbeSchema.safeParse({ ...value, sessionId });
      const repo = repos.probes;
      if (!repo || !next.success) continue;
      const status = await runUnit('dtutor.probes', value.id, () => saveIfNeeded({ exists: () => repo.load(value.id), save: (v, rev) => repo.save(value.id, v, rev), value: next.data, overwrite }));
      if (status === 'written') counts.probes += 1;
    }
    for (const { value } of parseGroup('dtutor', 'blueprints', BlueprintSchema)) {
      const repo = repos.blueprints;
      if (!repo) continue;
      const status = await runUnit('dtutor.blueprints', `${value.goalId}-r${String(value.rev)}`, () => saveIfNeeded({ exists: () => repo.load(value.goalId, value.rev), save: (v, rev) => repo.save(value.goalId, value.rev, v, rev), value, overwrite }));
      if (status === 'written') counts.blueprints += 1;
    }
  }

  private async importExplicitAgentBindings(
    repos: DshMigrationRepositories,
    courseMap: ReadonlyMap<string, CourseId>,
    runUnit: (scope: string, key: string, task: () => Promise<'written' | 'skipped' | void>) => Promise<'written' | 'skipped' | 'failed'>,
  ): Promise<void> {
    const bindings = this.options.agentBindings;
    const repo = repos.agentBindings;
    if (!bindings || !repo) return;
    for (const [oldSession, raw] of Object.entries(bindings)) {
      const courseId = courseMap.get(oldSession) ?? (isCourseId(oldSession) ? asCourseId(oldSession) : undefined);
      if (!courseId) continue;
      const candidate = { ...raw, updatedAt: (this.options.now ?? (() => new Date()))().toISOString() };
      const parsed = CourseAgentBindingSchema.safeParse(candidate);
      if (!parsed.success || parsed.data.acpSessionId === oldSession) {
        await runUnit('agent.json', courseId, async () => {
          throw new GrindError('validation', '拒绝写入与 DSH 会话号相同的 ACP 绑定');
        });
        continue;
      }
      const id = courseId;
      await runUnit('agent.json', id, () => saveIfNeeded({ exists: () => repo.load(id), save: (v, rev) => repo.save(id, v, rev), value: parsed.data, overwrite: false }));
    }
  }

  private async importBooksAndBinaries(
    fs: NonNullable<DshMigrationOptions['fs']>,
    dataDir: string | null,
    repos: DshMigrationRepositories,
    binaries: NonNullable<DshMigrationOptions['binaries']> | undefined,
    paths: VaultPaths,
    counts: DshMigrationCounts,
    failures: DshMigrationFailure[],
    quarantine: PendingQuarantine[],
    overwrite: boolean,
    maxRecordBytes: number,
  ): Promise<void> {
    if (!dataDir) return;
    const booksDir = join(dataDir, 'books');
    if (await safeIsDir(fs, booksDir)) {
      for (const bookId of (await fs.readdir(booksDir)).sort()) {
        if (!BOOK_ID.test(bookId) || isIgnoredStorageEntry(bookId)) continue;
        const dir = join(booksDir, bookId);
        if (!await safeIsDir(fs, dir)) continue;
        let book: Book | undefined;
        const bookJson = join(dir, 'book.json');
        if (await safeIsFile(fs, bookJson)) {
          const rawText = await fs.readText(bookJson).catch(() => '');
          try {
            const parsed = LibraryBookSchema.safeParse(normalizeLegacyBookMeta(safeJsonParse(rawText)));
            if (parsed.success && BOOK_ID.test(parsed.data.id)) book = parsed.data;
            else quarantine.push({ domain: 'diagnostic-tutor', table: 'books', key: bookId, sourcePath: bookJson, rawText, reason: 'book-schema-invalid' });
          } catch {
            quarantine.push({ domain: 'diagnostic-tutor', table: 'books', key: bookId, sourcePath: bookJson, rawText, reason: 'invalid-json' });
          }
        }
        if (book && repos.library) {
          const library = repos.library;
          const b = book;
          const outcome = await safeStep(failures, 'books', b.id, async () => {
            const status = await saveIfNeeded({
              exists: () => library.loadBook(b.id),
              save: (v, rev) => library.saveBook(b.id, v, rev),
              value: b,
              overwrite,
            });
            return status === 'written' ? 1 : 0;
          });
          counts.books += outcome;

          const textPath = join(dir, 'text.json');
          if (await safeIsFile(fs, textPath)) {
            const rawText = await fs.readText(textPath).catch(() => '');
            try {
              const parsedText = LibraryBookTextSchema.safeParse(JSON.parse(rawText) as unknown);
              if (parsedText.success) {
                const pages = await safeStep(failures, 'book-text', b.id, async () => {
                  const status = await saveIfNeeded({
                    exists: () => library.loadBookText(b.id),
                    save: (v, rev) => library.saveBookText(b.id, v, rev),
                    value: parsedText.data,
                    overwrite,
                  });
                  return status === 'written' ? parsedText.data.length : 0;
                });
                counts.bookPages += pages;
              } else {
                quarantine.push({ domain: 'diagnostic-tutor', table: 'books', key: `${bookId}:text.json`, sourcePath: textPath, rawText, reason: 'book-text-schema-invalid' });
              }
            } catch {
              quarantine.push({ domain: 'diagnostic-tutor', table: 'books', key: `${bookId}:text.json`, sourcePath: textPath, rawText, reason: 'invalid-json' });
            }
          }
        }

        if (binaries) {
          counts.binaries += await this.copyBookBinaries(fs, dir, book?.id ?? bookId, paths, binaries, overwrite, failures);
        }
      }
    }

    if (binaries) {
      const picturesDir = join(dataDir, 'pictures');
      if (await safeIsDir(fs, picturesDir)) {
        for (const name of (await fs.readdir(picturesDir)).sort()) {
          if (!name.endsWith('.json') || isIgnoredStorageEntry(name)) continue;
          const pick = name.slice(0, -5);
          if (!/^[A-Za-z0-9_-]{1,128}$/.test(pick)) continue;
          const filePath = join(picturesDir, name);
          if (!await safeIsFile(fs, filePath)) continue;
          const rawText = await fs.readText(filePath).catch(() => '');
          const parsed = PICTURE_META_SCHEMA.safeParse(safeJsonParse(rawText));
          if (!parsed.success) {
            quarantine.push({ domain: 'diagnostic-tutor', table: 'pictures', key: pick, sourcePath: filePath, rawText, reason: 'picture-schema-invalid' });
            continue;
          }
          await safeStep(failures, 'pictures', pick, async () => {
            const { ext, bytes } = dataImageToBytes(parsed.data.src);
            assertNoSecrets({ title: parsed.data.title, ext }, 'picture-meta');
            const imagePath = paths.pictureFile(pick, ext);
            const metaPath = paths.pictureMetaFile(pick);
            if (!overwrite && await binaries.exists(imagePath) && await binaries.exists(metaPath)) return 0;
            await binaries.write(imagePath, bytes);
            const metaBody = new TextEncoder().encode(JSON.stringify({ title: parsed.data.title, by: parsed.data.by, license: parsed.data.license, page: parsed.data.page, ext }));
            await binaries.write(metaPath, metaBody);
            counts.pictures += 1;
            return 0;
          });
        }
      }
    }
    void maxRecordBytes;
  }

  private async copyBookBinaries(
    fs: NonNullable<DshMigrationOptions['fs']>,
    dir: string,
    bookId: string,
    paths: VaultPaths,
    binaries: NonNullable<DshMigrationOptions['binaries']>,
    overwrite: boolean,
    failures: DshMigrationFailure[],
  ): Promise<number> {
    let copied = 0;
    const copyFile = async (source: string, target: string): Promise<void> => {
      await safeStep(failures, 'book-binaries', `${bookId}:${target.split('/').pop() ?? ''}`, async () => {
        if (!overwrite && await binaries.exists(target)) return 0;
        const bytes = await fs.readBinary(source);
        await binaries.write(target, bytes);
        copied += 1;
        return 0;
      });
    };
    const names = (await fs.readdir(dir)).sort();
    for (const name of names) {
      if (isIgnoredStorageEntry(name)) continue;
      const full = join(dir, name);
      if (name === 'file.pdf' && await safeIsFile(fs, full)) await copyFile(full, paths.bookPdfFile(bookId));
      else if (name === 'all.pdf' && await safeIsFile(fs, full)) {
        await copyFile(full, paths.bookCombinedPdfFile(bookId));
        // Photo books often have only the combined PDF. Prefer a dedicated original when present.
        if (!names.includes('file.pdf')) await copyFile(full, paths.bookPdfFile(bookId));
      } else {
        const pageMatch = /^p(\d+)\.png$/.exec(name);
        if (pageMatch && pageMatch[1] && await safeIsFile(fs, full)) {
          const pageNo = Number(pageMatch[1]);
          if (Number.isInteger(pageNo) && pageNo >= 1) await copyFile(full, paths.bookPageImageFile(bookId, pageNo));
          continue;
        }
        const photoMatch = /^(\d+)\.(png|jpg|jpeg|webp)$/i.exec(name);
        if (photoMatch && photoMatch[1] && photoMatch[2] && await safeIsFile(fs, full)) {
          const index = Number(photoMatch[1]);
          if (Number.isInteger(index) && index >= 0) await copyFile(full, paths.bookPhotoFile(bookId, index, photoMatch[2].toLowerCase()));
          continue;
        }
        if (name === 'marks.json' && await safeIsFile(fs, full)) {
          const raw = await fs.readBinary(full);
          const parsed = safeJsonParse(new TextDecoder().decode(raw));
          try {
            assertNoSecrets(parsed, 'marks.json');
            await copyFile(full, paths.bookMarksFile(bookId));
          } catch {
            failures.push({ scope: 'book-marks', key: bookId, message: 'marks.json 校验失败，未写入 Vault' });
          }
        }
      }
    }
    const pagesDir = join(dir, 'pages');
    if (await safeIsDir(fs, pagesDir)) {
      for (const name of (await fs.readdir(pagesDir)).sort()) {
        const match = /^p(\d+)\.png$/.exec(name);
        if (!match || !match[1]) continue;
        const full = join(pagesDir, name);
        if (!await safeIsFile(fs, full)) continue;
        const pageNo = Number(match[1]);
        if (Number.isInteger(pageNo) && pageNo >= 1) await copyFile(full, paths.bookPageImageFile(bookId, pageNo));
      }
    }
    return copied;
  }

  private async readNonDomainSettings(
    fs: NonNullable<DshMigrationOptions['fs']>,
    dataDir: string | null,
    quarantine: PendingQuarantine[],
    maxRecordBytes: number,
  ): Promise<{ settings: DshMigratedSettings; strippedSecrets: number }> {
    if (!dataDir) return { settings: {}, strippedSecrets: 0 };
    const out: { ownModel?: OwnModel | undefined; picturesEnabled?: boolean | undefined; tts?: unknown } = {};

    const readConfig = async (fileName: string): Promise<{ raw: string; value: unknown } | undefined> => {
      const filePath = join(dataDir, fileName);
      if (!await safeIsFile(fs, filePath)) return undefined;
      const stat = await fs.lstat(filePath).catch(() => null);
      if (stat && stat.size > maxRecordBytes) {
        quarantine.push({ domain: 'diagnostic-tutor', table: 'config', key: fileName, sourcePath: filePath, rawText: '', reason: 'config-too-large' });
        return undefined;
      }
      const raw = await fs.readText(filePath).catch(() => '');
      try {
        return { raw, value: JSON.parse(raw) as unknown };
      } catch {
        quarantine.push({ domain: 'diagnostic-tutor', table: 'config', key: fileName, sourcePath: filePath, rawText: raw, reason: 'invalid-json' });
        return undefined;
      }
    };

    const model = await readConfig('model.json');
    if (model) {
      const parsed = OwnModelSchema.safeParse(model.value);
      if (parsed.success) out.ownModel = parsed.data;
      else quarantine.push({ domain: 'diagnostic-tutor', table: 'config', key: 'model.json', sourcePath: join(dataDir, 'model.json'), rawText: model.raw, reason: 'own-model-schema-invalid' });
    }
    const settings = await readConfig('settings.json');
    if (settings) {
      const parsed = z.object({ pictures: z.boolean() }).safeParse(settings.value);
      if (parsed.success) out.picturesEnabled = parsed.data.pictures;
      else quarantine.push({ domain: 'diagnostic-tutor', table: 'config', key: 'settings.json', sourcePath: join(dataDir, 'settings.json'), rawText: settings.raw, reason: 'settings-schema-invalid' });
    }
    const tts = await readConfig('tts.json');
    if (tts) {
      const parsed = TtsConfigSchema.safeParse(tts.value);
      if (parsed.success) {
        const clean: Record<string, unknown> = {
          ...parsed.data,
          gptsovits: { ...parsed.data.gptsovits },
          openai: parsed.data.openai.map((endpoint) => ({
            ...endpoint,
            extra: Object.fromEntries(Object.entries(endpoint.extra ?? {}).filter(([key]) => !isSecretExtraField(key))),
          })),
        };
        const gpt = clean.gptsovits as Record<string, unknown>;
        delete gpt.apiKey;
        for (const endpoint of clean.openai as Record<string, unknown>[]) delete endpoint.apiKey;
        out.tts = clean;
      } else {
        quarantine.push({ domain: 'diagnostic-tutor', table: 'config', key: 'tts.json', sourcePath: join(dataDir, 'tts.json'), rawText: tts.raw, reason: 'tts-schema-invalid' });
      }
    }
    let stripped = 0;
    if (tts && isRecord(tts.value)) {
      const raw = tts.value;
      if (isRecord(raw.gptsovits) && typeof raw.gptsovits.apiKey === 'string' && raw.gptsovits.apiKey.length > 0) stripped += 1;
      if (isRecord(raw.gptsovits) && isRecord(raw.gptsovits.extra)) {
        stripped += Object.keys(raw.gptsovits.extra).filter((key) => isSecretExtraField(key)).length;
      }
      if (Array.isArray(raw.openai)) {
        stripped += raw.openai.filter((e) => isRecord(e) && typeof e.apiKey === 'string' && e.apiKey.length > 0).length;
        for (const endpoint of raw.openai) {
          if (isRecord(endpoint) && isRecord(endpoint.extra)) stripped += Object.keys(endpoint.extra).filter((key) => isSecretExtraField(key)).length;
        }
      }
    }
    return { settings: out, strippedSecrets: stripped };
  }

  private async writeQuarantine(
    vault: Vault,
    paths: VaultPaths,
    now: Date,
    pending: readonly PendingQuarantine[],
    failures: DshMigrationFailure[],
  ): Promise<DshQuarantineEntry[]> {
    const entries: DshQuarantineEntry[] = [];
    if (pending.length === 0) return entries;
    const baseDir = normalizeVaultFilePath(this.options.quarantineDir ?? `${paths.root}/migration-quarantine`);
    const batch = (this.options.batchId ?? `batch-${now.toISOString()}`).replace(/[^A-Za-z0-9_-]/g, '_').slice(0, 80) || 'batch';
    const batchDir = `${baseDir}/${batch}`;
    try {
      await ensureVaultFolder(vault, batchDir);
    } catch (error) {
      failures.push({ scope: 'quarantine', key: batchDir, message: `隔离目录创建失败 (${safeErrorCode(error)})` });
      return entries;
    }
    for (const item of pending) {
      const safeKey = item.key.replace(/[^A-Za-z0-9_-]/g, '_').slice(0, 40) || 'record';
      const hash = shaShort(`${item.sourcePath}:${item.key}`, 10);
      let backupPath = normalizeVaultFilePath(`${batchDir}/${item.domain}/${item.table}/${safeKey}-${hash}.txt`);
      let suffix = 0;
      while (vault.getAbstractFileByPath(backupPath)) {
        suffix += 1;
        backupPath = normalizeVaultFilePath(`${batchDir}/${item.domain}/${item.table}/${safeKey}-${hash}-${String(suffix)}.txt`);
      }
      try {
        const folder = backupPath.slice(0, backupPath.lastIndexOf('/'));
        await ensureVaultFolder(vault, folder);
        await vault.create(backupPath, item.rawText || '');
        const entry: DshQuarantineEntry = {
          domain: item.domain,
          table: item.table,
          key: item.key,
          sourcePath: item.sourcePath,
          backupPath,
          reason: item.reason,
          ...(item.version !== undefined ? { version: item.version } : {}),
        };
        entries.push(entry);
        try {
          this.options.onQuarantine?.(entry);
        } catch {
          // Caller notification must not break migration.
        }
      } catch (error) {
        failures.push({ scope: 'quarantine', key: item.key, message: `隔离备份写入失败 (${safeErrorCode(error)})` });
      }
    }
    return entries;
  }

  private async writeQuarantineManifest(
    vault: Vault,
    paths: VaultPaths,
    now: Date,
    entries: readonly DshQuarantineEntry[],
    failures: DshMigrationFailure[],
  ): Promise<string | undefined> {
    if (entries.length === 0) return undefined;
    const baseDir = normalizeVaultFilePath(this.options.quarantineDir ?? `${paths.root}/migration-quarantine`);
    const batch = (this.options.batchId ?? `batch-${now.toISOString()}`).replace(/[^A-Za-z0-9_-]/g, '_').slice(0, 80) || 'batch';
    const dir = `${baseDir}/${batch}`;
    let path = `${dir}/manifest.json`;
    let suffix = 0;
    while (vault.getAbstractFileByPath(path)) {
      suffix += 1;
      path = `${dir}/manifest-${String(suffix)}.json`;
    }
    try {
      await vault.create(path, `${JSON.stringify({ v: 1, quarantined: entries.map(({ domain, table, key, backupPath, reason }) => ({ domain, table, key, backupPath, reason })) }, null, 2)}\n`);
      return path;
    } catch {
      failures.push({ scope: 'quarantine-manifest', key: dir, message: '隔离清单写入失败' });
      return undefined;
    }
  }
}

export async function migrateDshHistory(options: DshMigrationOptions): Promise<DshMigrationReport> {
  return new DshMigrationService(options).run();
}

function emptyCounts(): DshMigrationCounts {
  return {
    courses: 0, lectures: 0, standaloneLectures: 0, segments: 0, quizzes: 0, jots: 0, studyRecords: 0,
    activityDays: 0, recallCards: 0, legacyGoals: 0, sessionLinks: 0, conceptMaps: 0, probes: 0, blueprints: 0,
    books: 0, bookPages: 0, binaries: 0, pictures: 0,
  };
}

function safeStandaloneKey(raw: string): string {
  if (SAFE_KEY.test(raw) && !/^(.+)--(l\d+)$/.test(raw)) return raw;
  return `s${shaShort(raw, 32)}`;
}

function mapLooseKey(value: string, courseMap: ReadonlyMap<string, CourseId>, standaloneMap: ReadonlyMap<string, string>): string {
  if (courseMap.has(value)) return courseMap.get(value)!;
  if (standaloneMap.has(value)) return standaloneMap.get(value)!;
  if (SAFE_KEY.test(value)) return value;
  return `s${shaShort(value, 32)}`;
}

function recallChanged(a: readonly RecallRecord[], b: readonly RecallRecord[]): boolean {
  if (a.length !== b.length) return true;
  const map = new Map(a.map((r) => [r.id, r]));
  return b.some((r) => {
    const old = map.get(r.id);
    return !old || old.due !== r.due || old.step !== r.step || old.right !== r.right || old.sessionId !== r.sessionId;
  });
}

function sameHashes(a: Readonly<Record<string, string>>, b: Readonly<Record<string, string>>): boolean {
  const ak = Object.keys(a);
  const bk = Object.keys(b);
  return ak.length === bk.length && ak.every((key) => a[key] === b[key]);
}

function safeJsonParse(raw: string): unknown {
  try {
    return JSON.parse(raw) as unknown;
  } catch {
    return undefined;
  }
}

async function safeIsDir(fs: NonNullable<DshMigrationOptions['fs']>, path: string): Promise<boolean> {
  try {
    const info = await fs.lstat(path);
    return !info.isSymbolicLink() && info.isDirectory();
  } catch {
    return false;
  }
}

async function safeIsFile(fs: NonNullable<DshMigrationOptions['fs']>, path: string): Promise<boolean> {
  try {
    const info = await fs.lstat(path);
    return !info.isSymbolicLink() && info.isFile();
  } catch {
    return false;
  }
}

async function safeStep(failures: DshMigrationFailure[], scope: string, key: string, task: () => Promise<number>): Promise<number> {
  try {
    return await task();
  } catch (error) {
    failures.push({ scope, key: key.slice(0, 120), message: `迁移步骤失败 (${safeErrorCode(error)})` });
    return 0;
  }
}
