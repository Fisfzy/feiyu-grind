import type { Vault } from 'obsidian';

import type { CourseId } from '@/contracts/ids';
import type { CourseAgentBinding, VaultPaths } from '@/contracts/paths';
import type {
  ActivityRepository,
  BinaryAssetRepository,
  BlueprintRepository,
  ConceptMapRepository,
  CourseRepository,
  JotRepository,
  LectureRepository,
  LegacyGoalRepository,
  LibraryRepository,
  ProbeRepository,
  RecallRepository,
  SessionLinkRepository,
  StandaloneLectureRepository,
  StudyRepository,
} from '@/contracts/repositories';
import type { Book, BookPage } from '@/core/model/book/types';
import type { Course, Quiz } from '@/core/model/course/types';
import type { JotBook } from '@/core/model/lecture/jots';
import type { LectureView } from '@/core/model/lecture/types';
import type { OwnModel } from '@/core/model/own-model';
import type { RecallRecord } from '@/core/model/recall';
import type {
  Blueprint,
  ConceptMap,
  Goal,
  Probe,
  SessionLink,
} from '@/core/model/schema';
import type { StudyRecord } from '@/core/model/study';
import type { ActivityDayRecord } from '@/platform/vault/schemas';
import type { CourseQuizRepository } from '@/platform/vault/VaultExtendedRepositories';

export const DSH_RECORD_VERSION = 1;
export const DSH_DOMAIN_TABLES = {
  dtutor: ['goals', 'session_links', 'maps', 'probes', 'blueprints'],
  wblecture: ['lectures', 'segments', 'jots'],
  dtcourse: ['courses', 'quizzes'],
  dtdays: ['days'],
  dtrecall: ['cards'],
  dtstudy: ['sessions'],
} as const;

export type DshDomainName = keyof typeof DSH_DOMAIN_TABLES;
export type DshDomainTableKey = `${DshDomainName}.${string}`;

export interface DshMigrationRepositories {
  readonly courses?: CourseRepository<Course>;
  readonly quizzes?: CourseQuizRepository<Quiz>;
  readonly lectures?: LectureRepository<LectureView>;
  readonly standaloneLectures?: StandaloneLectureRepository<LectureView>;
  readonly jots?: JotRepository<JotBook>;
  readonly study?: StudyRepository<StudyRecord>;
  readonly activity?: ActivityRepository<ActivityDayRecord>;
  readonly recall?: RecallRepository<RecallRecord[]>;
  readonly goals?: LegacyGoalRepository<Goal>;
  readonly sessionLinks?: SessionLinkRepository<SessionLink>;
  readonly conceptMaps?: ConceptMapRepository<ConceptMap>;
  readonly probes?: ProbeRepository<Probe>;
  readonly blueprints?: BlueprintRepository<Blueprint>;
  readonly library?: LibraryRepository<Book, BookPage[]>;
  readonly binaries?: BinaryAssetRepository;
  readonly agentBindings?: {
    load(courseId: CourseId, signal?: AbortSignal): Promise<{ readonly revision: number } | null>;
    save(courseId: CourseId, value: CourseAgentBinding, expectedRevision: number | null, signal?: AbortSignal): Promise<unknown>;
  };
}

export interface DshFileStat {
  readonly size: number;
  isDirectory(): boolean;
  isFile(): boolean;
  isSymbolicLink(): boolean;
}

export interface DshFileSystem {
  readdir(path: string): Promise<string[]>;
  readText(path: string): Promise<string>;
  readBinary(path: string): Promise<Uint8Array>;
  stat(path: string): Promise<DshFileStat>;
  lstat(path: string): Promise<DshFileStat>;
  realpath(path: string): Promise<string>;
}

export type DshRecordMigration = (record: unknown, context: { readonly key: string; readonly domain: string; readonly table: string }) => unknown;

export interface DshMigrationOptions {
  readonly sourceDir: string;
  readonly vault: Vault;
  readonly repositories?: DshMigrationRepositories;
  readonly binaries?: BinaryAssetRepository;
  readonly root?: string;
  readonly paths?: VaultPaths;
  readonly quarantineDir?: string;
  readonly batchId?: string;
  readonly overwriteExisting?: boolean;
  readonly now?: () => Date;
  readonly fs?: DshFileSystem;
  readonly maxRecordBytes?: number;
  readonly migrations?: Readonly<Record<string, Readonly<Record<number, DshRecordMigration>>>>;
  readonly agentBindings?: Readonly<Record<string, { readonly agentId: string; readonly acpSessionId: string; readonly model?: string; readonly effort?: string }>>;
  readonly onQuarantine?: (entry: DshQuarantineEntry) => void;
}

export interface DshQuarantineEntry {
  readonly domain: string;
  readonly table: string;
  readonly key: string;
  readonly sourcePath: string;
  readonly backupPath: string;
  readonly reason: string;
  readonly version?: number;
}

export interface DshMigrationCounts {
  courses: number;
  lectures: number;
  standaloneLectures: number;
  segments: number;
  quizzes: number;
  jots: number;
  studyRecords: number;
  activityDays: number;
  recallCards: number;
  legacyGoals: number;
  sessionLinks: number;
  conceptMaps: number;
  probes: number;
  blueprints: number;
  books: number;
  bookPages: number;
  binaries: number;
  pictures: number;
}

export interface DshMigrationFailure {
  readonly scope: string;
  readonly key: string;
  readonly message: string;
}

export interface DshMigratedSettings {
  readonly ownModel?: OwnModel | undefined;
  readonly picturesEnabled?: boolean | undefined;
  readonly tts?: unknown;
}

export interface DshMigrationReport {
  readonly ok: boolean;
  readonly sourceDir: string;
  readonly storagesDir: string;
  readonly dataDir: string | null;
  readonly sourceUnchanged: boolean;
  readonly sourceHashesBefore: Readonly<Record<string, string>>;
  readonly sourceHashesAfter: Readonly<Record<string, string>>;
  readonly imported: DshMigrationCounts;
  readonly skippedExisting: number;
  readonly quarantined: readonly DshQuarantineEntry[];
  readonly failures: readonly DshMigrationFailure[];
  readonly courseIdMap: Readonly<Record<string, string>>;
  readonly agentBindingsPending: readonly string[];
  readonly settings: DshMigratedSettings;
  readonly skippedSecretFields: number;
  readonly excluded: readonly string[];
}

export const DSH_PRIVACY_EXCLUSIONS = [
  'dsh-host-credentials',
  'dsh-host-session-jsonl',
  'route-tokens-and-cookies',
  'api-keys-in-tts-config',
] as const;
