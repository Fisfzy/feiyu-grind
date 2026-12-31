import type { Logger } from '../../contracts/logger';
import type { VaultPaths } from '../../contracts/paths';
import type { VaultHost } from './types';
import { resolveVault } from './types';
import { VaultCourseRepository } from './VaultCourseRepository';
import {
  VaultActivityRepository,
  VaultAgentBindingRepository,
  VaultBinaryAssetRepository,
  VaultBlueprintRepository,
  VaultConceptMapRepository,
  VaultJotRepository,
  VaultLegacyGoalRepository,
  VaultProbeRepository,
  VaultQuizRepository,
  VaultSessionLinkRepository,
  VaultStandaloneLectureRepository,
  VaultStudyRepository,
} from './VaultExtendedRepositories';
import { VaultLectureRepository } from './VaultLectureRepository';
import { VaultLibraryRepository } from './VaultLibraryRepository';
import { VaultRecallRepository } from './VaultRecallRepository';
import { VaultStorageContext } from './VaultStorageContext';

export interface CreateVaultRepositoriesOptions {
  readonly root?: string;
  readonly paths?: VaultPaths;
  readonly logger?: Logger;
}

export function createVaultRepositories(host: VaultHost, options: CreateVaultRepositoriesOptions = {}) {
  const vault = resolveVault(host);
  const context = VaultStorageContext.forRoot(vault, {
    ...(options.paths !== undefined ? { paths: options.paths } : {}),
    ...(options.root !== undefined ? { root: options.root } : {}),
    ...(options.logger !== undefined ? { logger: options.logger } : {}),
  });
  const shared = { context } as const;

  const courses = new VaultCourseRepository(vault, shared);
  const lectures = new VaultLectureRepository(vault, shared);
  const recall = new VaultRecallRepository(vault, shared);
  const library = new VaultLibraryRepository(vault, shared);
  const standaloneLectures = new VaultStandaloneLectureRepository(vault, shared);
  const jots = new VaultJotRepository(vault, shared);
  const study = new VaultStudyRepository(vault, shared);
  const activity = new VaultActivityRepository(vault, shared);
  const goals = new VaultLegacyGoalRepository(vault, shared);
  const sessionLinks = new VaultSessionLinkRepository(vault, shared);
  const conceptMaps = new VaultConceptMapRepository(vault, shared);
  const probes = new VaultProbeRepository(vault, shared);
  const blueprints = new VaultBlueprintRepository(vault, shared);
  const quizzes = new VaultQuizRepository(vault, shared);
  const agentBindings = new VaultAgentBindingRepository(vault, shared);
  const binaries = new VaultBinaryAssetRepository(vault, shared);

  const disposables = [
    courses,
    lectures,
    recall,
    library,
    standaloneLectures,
    jots,
    study,
    activity,
    goals,
    sessionLinks,
    conceptMaps,
    probes,
    blueprints,
    quizzes,
    agentBindings,
    binaries,
  ];
  let disposed = false;

  return {
    context,
    paths: context.paths,
    courses,
    lectures,
    recall,
    library,
    standaloneLectures,
    jots,
    study,
    activity,
    goals,
    sessionLinks,
    conceptMaps,
    probes,
    blueprints,
    quizzes,
    agentBindings,
    binaries,
    flush: () => context.flush(),
    dispose(): void {
      if (disposed) return;
      disposed = true;
      for (const item of disposables) item.dispose();
      context.release();
    },
  };
}

export type VaultRepositories = ReturnType<typeof createVaultRepositories>;
