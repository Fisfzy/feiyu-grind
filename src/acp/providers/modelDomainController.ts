import type { ModelSelection } from '@/contracts/agent';
import type { ModelDomainController } from '@/contracts/controllerDomains';
import { GrindError } from '@/contracts/errors';
import type { CourseId } from '@/contracts/ids';
import type { ReasoningEffort } from '@/contracts/settings';

import type { CourseAgentSessionService } from './sessionService';

function assertNotAborted(signal: AbortSignal | undefined): void {
  if (signal?.aborted) throw new GrindError('cancelled', '操作已取消');
}

export class ProviderModelDomainController implements ModelDomainController {
  constructor(private readonly sessions: CourseAgentSessionService) {}

  async setModel(courseId: CourseId, selection: ModelSelection, signal?: AbortSignal): Promise<void> {
    assertNotAborted(signal);
    await this.sessions.setModel(courseId, selection);
  }

  async setReasoningEffort(courseId: CourseId, effort: ReasoningEffort, signal?: AbortSignal): Promise<void> {
    assertNotAborted(signal);
    await this.sessions.setReasoningEffort(courseId, effort);
  }
}

export function createModelDomainController(sessions: CourseAgentSessionService): ModelDomainController {
  return new ProviderModelDomainController(sessions);
}
