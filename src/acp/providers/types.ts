import type { AgentAdapter, AgentCapabilities } from '@/contracts/agent';
import type { GrindError } from '@/contracts/errors';
import type { AgentBackendKind, GrindSettings } from '@/contracts/settings';

import type { CliResolutionSource, CliVersionRunner } from './cliDetection';
import type { ModelValueStyle } from './modelConfig';
import type { SecretStorageLike } from './secrets';

export interface CliDetectionResult {
  readonly backend: AgentBackendKind;
  readonly adapterId: string;
  readonly available: boolean;
  readonly command: string | null;
  readonly configuredPath: string;
  readonly source: CliResolutionSource | 'custom-command';
  readonly binaryName: string;
  readonly searchedDirs: readonly string[];
  readonly issue: GrindError | null;
}

export interface ProviderAdapter extends AgentAdapter {
  readonly backend: AgentBackendKind;
  readonly instructionFileName: string;
  readonly modelValueStyle: ModelValueStyle;
  readonly defaultCapabilities: AgentCapabilities;
  detectCli(settings: GrindSettings): CliDetectionResult;
}

export interface ProviderAdapterOptions {
  readonly secretStorage?: SecretStorageLike | undefined;
  readonly extraSearchDirs?: readonly string[] | undefined;
  readonly envPath?: string | undefined;
  readonly homeDir?: string | undefined;
  readonly cliVersionRunner?: CliVersionRunner | undefined;
}
