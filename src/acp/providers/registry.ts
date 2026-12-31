import type { AgentBackendKind, GrindSettings } from '@/contracts/settings';

import { ClaudeACPAdapter } from './ClaudeACPAdapter';
import { CodexACPAdapter } from './CodexACPAdapter';
import { DSHAdapter } from './DSHAdapter';
import { GenericACPAdapter } from './GenericACPAdapter';
import type { CourseAgentSessionServiceOptions } from './sessionService';
import { CourseAgentSessionService } from './sessionService';
import type { ProviderAdapter, ProviderAdapterOptions } from './types';

export class AgentProviderRegistry {
  private readonly adapters: Readonly<Record<AgentBackendKind, ProviderAdapter>>;

  constructor(options: ProviderAdapterOptions = {}) {
    this.adapters = {
      dsh: new DSHAdapter(options),
      claude: new ClaudeACPAdapter(options),
      codex: new CodexACPAdapter(options),
      custom: new GenericACPAdapter(options),
    };
  }

  get(kind: AgentBackendKind): ProviderAdapter {
    return this.adapters[kind];
  }

  forSettings(settings: GrindSettings): ProviderAdapter {
    return this.get(settings.backend);
  }

  list(): readonly ProviderAdapter[] {
    return [this.adapters.dsh, this.adapters.claude, this.adapters.codex, this.adapters.custom];
  }

  createSessionService(
    kind: AgentBackendKind,
    options: Omit<CourseAgentSessionServiceOptions, 'adapter'>,
  ): CourseAgentSessionService {
    return new CourseAgentSessionService({ ...options, adapter: this.get(kind) });
  }
}

export function createAgentProviderRegistry(options: ProviderAdapterOptions = {}): AgentProviderRegistry {
  return new AgentProviderRegistry(options);
}
