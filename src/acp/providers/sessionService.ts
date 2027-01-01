import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, isAbsolute, resolve } from 'node:path';

import type { AnyMessage, ContentBlock, McpServer, PromptResponse, SessionConfigOption, Stream } from '@agentclientprotocol/sdk';

import {
  ACPProcess,
  ACPSessionManager,
  type ACPSessionManagerOptions,
  type ACPSessionManagerTimeouts,
  type ACPTransportHandle,
  type SessionPermissionHandler,
} from '@/acp/core';
import type {
  ACPSession,
  ACPSessionState,
  AgentCapabilities,
  AgentLaunchSpec,
  InstructionContext,
  InstructionPlan,
  ModelSelection,
  SessionBinding,
} from '@/contracts/agent';
import { GrindError } from '@/contracts/errors';
import type { GrindEventBus } from '@/contracts/events';
import type { CourseId } from '@/contracts/ids';
import { createLogger, type Logger } from '@/contracts/logger';
import { createVaultPaths, isAbsolutePathString, normalizeAbsolutePath } from '@/contracts/paths';
import type { GrindLocale, GrindSettings, ReasoningEffort } from '@/contracts/settings';

import { MemorySessionBindingStore, type SessionBindingStore } from './bindings';
import {
  AgentUnauthenticatedError,
  BackendUnavailableError,
  ModelUnavailableError,
  normalizeProviderError,
} from './errors';
import type { ProviderHealth, ProviderHealthState } from './healthProbe';
import { isSafeWorkspaceRelativePath } from './instructions';
import { collectProviderSecretValues, type SecretStorageLike } from './secrets';
import type { ProviderAdapter } from './types';

export interface CourseAgentSessionServiceOptions {
  readonly adapter: ProviderAdapter;
  readonly getSettings: () => GrindSettings;
  readonly vaultRootAbsolutePath?: string | undefined;
  readonly secretStorage?: SecretStorageLike | undefined;
  readonly bindingStore?: SessionBindingStore | undefined;
  readonly permissionHandler?: SessionPermissionHandler | undefined;
  readonly events?: GrindEventBus | undefined;
  readonly logger?: Logger | undefined;
  readonly onUpdate?: ACPSessionManagerOptions['onUpdate'];
  readonly onProviderHealthChange?: ((health: ProviderHealth, courseId: CourseId | null) => void) | undefined;
  readonly transportFactory?: ((context: { readonly courseId: CourseId; readonly launch: AgentLaunchSpec }) => Promise<ACPTransportHandle> | ACPTransportHandle) | undefined;
  readonly writeWorkspaceFile?: ((absolutePath: string, content: string) => Promise<void>) | undefined;
  readonly timeouts?: Partial<ACPSessionManagerTimeouts> | undefined;
  readonly emitReplayedUpdates?: boolean | undefined;
}

export interface OpenCourseSessionInput {
  readonly courseId: CourseId;
  readonly workspaceDir: string;
  readonly mcpServers: readonly McpServer[];
  readonly resolveMcpServers?: ((capabilities: AgentCapabilities) => readonly McpServer[]) | undefined;
  readonly model?: string | undefined;
  readonly effort?: ReasoningEffort | undefined;
  readonly locale?: GrindLocale | undefined;
  readonly protocolText?: string | undefined;
  readonly courseSummary?: string | undefined;
  readonly previousBinding?: SessionBinding | undefined;
  readonly signal?: AbortSignal | undefined;
}

export function assertCourseWorkspaceCwd(workspaceDir: string, vaultRootAbsolutePath?: string  ): string {
  if (!isAbsolutePathString(workspaceDir)) {
    throw new GrindError('validation', `课程 Agent 工作目录必须是绝对路径: ${workspaceDir}`);
  }
  const normalized = normalizeAbsolutePath(workspaceDir);
  if (normalized === '/') {
    throw new GrindError('validation', '课程 Agent 工作目录不能是文件系统根目录');
  }
  if (vaultRootAbsolutePath && normalized === normalizeAbsolutePath(vaultRootAbsolutePath)) {
    throw new GrindError('validation', '课程 Agent 工作目录不能是整个 Vault 根目录，必须使用课程专用目录');
  }
  return normalized;
}

/** Resolves `<vaultBase>/<vaultRoot>/workspaces/<courseId>` and rejects Vault root or escape paths. */
export function resolveCourseAgentWorkspaceDir(
  vaultBaseAbsolutePath: string,
  vaultRoot: string,
  courseId: CourseId,
): string {
  if (!isAbsolutePathString(vaultBaseAbsolutePath)) {
    throw new GrindError('validation', 'Vault 根目录绝对路径必须是绝对路径');
  }
  const base = normalizeAbsolutePath(vaultBaseAbsolutePath);
  const workspaceRel = createVaultPaths(vaultRoot).workspaceDir(courseId);
  const resolved = normalizeAbsolutePath(resolve(base, workspaceRel));
  if (resolved === base || !resolved.startsWith(`${base}/`)) {
    throw new GrindError('validation', '课程 Agent 工作目录必须位于 Vault 内的专用子目录，不能是 Vault 根目录');
  }
  return resolved;
}

interface CoursePlanEntry {
  readonly context: InstructionContext;
  readonly workspaceDir: string;
  plan?: InstructionPlan;
}

export class CourseAgentSessionService {
  private readonly adapter: ProviderAdapter;
  private readonly options: CourseAgentSessionServiceOptions;
  private readonly manager: ACPSessionManager;
  private readonly bindingStore: SessionBindingStore;
  private readonly logger: Logger;
  private readonly lastInputs = new Map<CourseId, OpenCourseSessionInput>();
  private readonly activeBindings = new Map<CourseId, SessionBinding>();
  private readonly planEntries = new Map<CourseId, CoursePlanEntry>();
  private readonly healthByCourse = new Map<CourseId, ProviderHealth>();
  private disposed = false;

  constructor(options: CourseAgentSessionServiceOptions) {
    this.options = options;
    this.adapter = options.adapter;
    this.bindingStore = options.bindingStore ?? new MemorySessionBindingStore();
    this.logger = (options.logger ?? createLogger()).child('course-session-service');

    this.manager = new ACPSessionManager({
      adapter: options.adapter,
      resolveLaunch: () => this.resolveLaunchForService(),
      ...(options.vaultRootAbsolutePath !== undefined ? { vaultRoot: options.vaultRootAbsolutePath } : {}),
      ...(options.permissionHandler !== undefined ? { permissionHandler: options.permissionHandler } : {}),
      ...(options.events !== undefined ? { events: options.events } : {}),
      ...(options.logger !== undefined ? { logger: options.logger } : {}),
      ...(options.onUpdate !== undefined ? { onUpdate: options.onUpdate } : {}),
      ...(options.emitReplayedUpdates !== undefined ? { emitReplayedUpdates: options.emitReplayedUpdates } : {}),
      ...(options.timeouts !== undefined ? { timeouts: options.timeouts } : {}),
      transportFactory: ({ courseId, launch }) => this.createCourseTransport(courseId, launch),
    });
  }

  get sessionManager(): ACPSessionManager {
    return this.manager;
  }

  getSession(courseId: CourseId): ACPSession | undefined {
    return this.manager.getSession(courseId);
  }

  listBindings(): readonly SessionBinding[] {
    return [...this.activeBindings.values()];
  }

  async getPersistedBinding(courseId: CourseId): Promise<SessionBinding | null> {
    return this.bindingStore.get(courseId);
  }

  getCourseHealth(courseId: CourseId): ProviderHealth | undefined {
    return this.healthByCourse.get(courseId);
  }

  async openCourseSession(input: OpenCourseSessionInput): Promise<ACPSession> {
    this.assertNotDisposed();
    const settings = this.options.getSettings();
    const locale = input.locale ?? settings.locale;
    assertCourseWorkspaceCwd(input.workspaceDir, this.options.vaultRootAbsolutePath);
    await mkdir(input.workspaceDir, { recursive: true });
    this.lastInputs.set(input.courseId, { ...input, mcpServers: [...input.mcpServers] });

    const requestedPrevious = input.previousBinding ?? (await this.bindingStore.get(input.courseId)) ?? undefined;
    const previousBinding = requestedPrevious && requestedPrevious.agentId === this.adapter.id
      ? requestedPrevious
      : undefined;

    const planEntry: CoursePlanEntry = {
      context: {
        courseId: input.courseId,
        workspaceDir: input.workspaceDir,
        locale,
        ...(input.courseSummary !== undefined ? { courseSummary: input.courseSummary } : {}),
        ...(input.protocolText !== undefined ? { protocolText: input.protocolText } : {}),
      },
      workspaceDir: input.workspaceDir,
    };
    this.planEntries.set(input.courseId, planEntry);

    let session: ACPSession | null = null;
    try {
      session = await this.manager.openSession(
        {
          courseId: input.courseId,
          agentId: this.adapter.id,
          cwd: input.workspaceDir,
          mcpServers: [...input.mcpServers],
          ...(input.resolveMcpServers ? { resolveMcpServers: input.resolveMcpServers } : {}),
          ...(previousBinding ? { previousBinding } : {}),
          ...(input.courseSummary !== undefined ? { courseSummary: input.courseSummary } : {}),
        },
        input.signal,
      );

      const selectedModel = input.model ?? (settings.model.trim() || previousBinding?.model || '');
      const selectedEffort = input.effort ?? (settings.effort !== 'default' ? settings.effort : previousBinding?.effort ?? 'default');
      if (!selectedModel.trim() && this.adapter.backend === 'dsh') {
        await this.adapter.selectModel(session, { modelId: '' });
      }
      if (selectedModel.trim().length > 0 || (selectedEffort && selectedEffort !== 'default')) {
        await this.adapter.selectModel(session, {
          modelId: selectedModel,
          ...(selectedEffort && selectedEffort !== 'default' ? { thoughtLevel: selectedEffort } : {}),
        });
      }

      const binding: SessionBinding = {
        courseId: input.courseId,
        agentId: this.adapter.id,
        acpSessionId: session.acpSessionId,
        ...(selectedModel.trim().length > 0 ? { model: selectedModel } : {}),
        ...(selectedEffort !== undefined ? { effort: selectedEffort } : {}),
      };
      this.activeBindings.set(input.courseId, binding);
      await this.persistBindingSafe(binding);

      const negotiated = (session as ACPSession & { readonly capabilities?: AgentCapabilities }).capabilities;
      this.emitHealth(
        {
          state: 'ready',
          backend: this.adapter.backend,
          checkedAt: new Date().toISOString(),
          message: locale === 'zh' ? '课程 Agent 会话已就绪。' : 'Course agent session is ready.',
          hint: '',
          ...(negotiated ? { capabilities: negotiated } : {}),
        },
        input.courseId,
      );

      const plan = planEntry.plan ?? (await this.applyPlanForEntry(planEntry));
      const prefix = plan.initialPromptPrefix;
      if (prefix && plan.initialPromptPrefix.trim().length > 0) {
        return new PrefixedPromptSession(session, prefix);
      }
      return session;
    } catch (error) {
      if (session) {
        await session.close().catch(() => undefined);
        await this.manager.closeSession(input.courseId).catch(() => undefined);
      }
      this.activeBindings.delete(input.courseId);
      const normalized = normalizeProviderError(error, this.adapter.displayName, locale);
      const state: ProviderHealthState = normalized instanceof ModelUnavailableError || normalized.details?.providerIssue === 'model-unavailable'
        ? 'model-unavailable'
        : normalized instanceof AgentUnauthenticatedError || normalized.details?.providerIssue === 'unauthenticated'
          ? 'unauthenticated'
          : 'unavailable';
      this.emitHealth(
        {
          state,
          backend: this.adapter.backend,
          checkedAt: new Date().toISOString(),
          message: normalized.message,
          hint: '',
        },
        input.courseId,
      );
      throw normalized;
    }
  }

  /**
   * Reopens a crashed/closed course session. Resume order (session/resume -> session/load -> fresh
   * session with courseSummary) is delegated to ACPSessionManager using the persisted binding.
   */
  async reconnectCourse(
    courseId: CourseId,
    overrides: Partial<OpenCourseSessionInput> = {},
  ): Promise<ACPSession> {
    this.assertNotDisposed();
    const base = this.lastInputs.get(courseId);
    const workspaceDir = overrides.workspaceDir ?? base?.workspaceDir;
    const mcpServers = overrides.mcpServers ?? base?.mcpServers;
    if (!workspaceDir || !mcpServers) {
      throw new GrindError('not_found', `找不到课程 ${String(courseId)} 的历史会话参数，重连需要 workspaceDir 与 mcpServers`);
    }
    const previousBinding =
      overrides.previousBinding ??
      this.activeBindings.get(courseId) ??
      (await this.bindingStore.get(courseId)) ??
      undefined;

    await this.manager.closeSession(courseId).catch(() => undefined);
    this.activeBindings.delete(courseId);
    const nextInput: OpenCourseSessionInput = {
      courseId,
      workspaceDir,
      mcpServers: [...mcpServers],
      ...((overrides.resolveMcpServers ?? base?.resolveMcpServers) ? { resolveMcpServers: overrides.resolveMcpServers ?? base?.resolveMcpServers } : {}),
      ...(overrides.model !== undefined ? { model: overrides.model } : base?.model !== undefined ? { model: base.model } : {}),
      ...(overrides.effort !== undefined ? { effort: overrides.effort } : base?.effort !== undefined ? { effort: base.effort } : {}),
      ...(overrides.locale !== undefined ? { locale: overrides.locale } : base?.locale !== undefined ? { locale: base.locale } : {}),
      ...(overrides.protocolText !== undefined ? { protocolText: overrides.protocolText } : base?.protocolText !== undefined ? { protocolText: base.protocolText } : {}),
      ...(overrides.courseSummary !== undefined ? { courseSummary: overrides.courseSummary } : base?.courseSummary !== undefined ? { courseSummary: base.courseSummary } : {}),
      ...(previousBinding ? { previousBinding } : {}),
      ...(overrides.signal !== undefined ? { signal: overrides.signal } : {}),
    };
    return this.openCourseSession(nextInput);
  }

  /** Rebuild the active course's instruction file and keep reconnects on the same context. */
  async refreshWorkspaceInstructions(
    courseId: CourseId,
    context: Partial<Pick<InstructionContext, 'locale' | 'protocolText' | 'courseSummary'>>,
  ): Promise<void> {
    this.assertNotDisposed();
    const entry = this.planEntries.get(courseId);
    const input = this.lastInputs.get(courseId);
    if (!entry || !input) return;
    const next: CoursePlanEntry = {
      workspaceDir: entry.workspaceDir,
      context: { ...entry.context, ...context, courseId, workspaceDir: entry.workspaceDir },
    };
    await this.applyPlanForEntry(next);
    this.planEntries.set(courseId, next);
    this.lastInputs.set(courseId, { ...input, ...next.context });
  }

  async setModel(courseId: CourseId, selection: ModelSelection): Promise<void> {
    this.assertNotDisposed();
    const session = this.manager.getSession(courseId);
    if (!session) throw new GrindError('not_found', `课程 ${String(courseId)} 没有活动会话，无法切换模型`);
    try {
      await this.adapter.selectModel(session, selection);
    } catch (error) {
      throw normalizeProviderError(error, this.adapter.displayName, this.options.getSettings().locale);
    }
    const current = this.activeBindings.get(courseId) ?? (await this.bindingStore.get(courseId));
    const next: SessionBinding = {
      courseId,
      agentId: this.adapter.id,
      acpSessionId: session.acpSessionId,
      ...(selection.modelId.trim().length > 0 ? { model: selection.modelId.trim() } : current?.model !== undefined ? { model: current.model } : {}),
      ...(current?.effort !== undefined ? { effort: current.effort } : {}),
    };
    this.activeBindings.set(courseId, next);
    await this.persistBindingSafe(next);
  }

  async setReasoningEffort(courseId: CourseId, effort: ReasoningEffort): Promise<void> {
    this.assertNotDisposed();
    const session = this.manager.getSession(courseId);
    if (!session) throw new GrindError('not_found', `课程 ${String(courseId)} 没有活动会话，无法设置推理档位`);
    try {
      await this.adapter.selectModel(session, { modelId: '', thoughtLevel: effort });
    } catch (error) {
      throw normalizeProviderError(error, this.adapter.displayName, this.options.getSettings().locale);
    }
    const current = this.activeBindings.get(courseId) ?? (await this.bindingStore.get(courseId));
    const next: SessionBinding = {
      courseId,
      agentId: this.adapter.id,
      acpSessionId: session.acpSessionId,
      ...(current?.model !== undefined ? { model: current.model } : {}),
      effort,
    };
    this.activeBindings.set(courseId, next);
    await this.persistBindingSafe(next);
  }

  async cancel(courseId: CourseId): Promise<void> {
    await this.manager.cancel(courseId);
  }

  async closeCourseSession(courseId: CourseId, options: { readonly forgetBinding?: boolean } = {}): Promise<void> {
    await this.manager.closeSession(courseId);
    this.activeBindings.delete(courseId);
    this.planEntries.delete(courseId);
    if (options.forgetBinding !== false) {
      await this.bindingStore.delete?.(courseId);
    }
  }

  async closeAll(options: { readonly forgetBindings?: boolean } = {}): Promise<void> {
    const courseIds = [...new Set([...this.lastInputs.keys(), ...this.activeBindings.keys()])];
    await this.manager.closeAll();
    this.activeBindings.clear();
    this.planEntries.clear();
    if (options.forgetBindings) {
      for (const courseId of courseIds) await this.bindingStore.delete?.(courseId);
    }
  }

  async dispose(): Promise<void> {
    if (this.disposed) return;
    await this.closeAll();
    this.disposed = true;
  }

  private async resolveLaunchForService(): Promise<AgentLaunchSpec> {
    try {
      return await this.adapter.resolveLaunch(this.options.getSettings());
    } catch (error) {
      throw normalizeProviderError(error, this.adapter.displayName, this.options.getSettings().locale);
    }
  }

  private async createCourseTransport(courseId: CourseId, launch: AgentLaunchSpec): Promise<ACPTransportHandle> {
    const base = this.options.transportFactory
      ? await this.options.transportFactory({ courseId, launch })
      : this.spawnDefaultTransport(launch);
    const wrappedStream = wrapStreamWithSessionSetup(base.stream, async () => this.prepareTransportSetup(courseId));
    return {
      stream: wrappedStream,
      ...(base.pid !== undefined ? { pid: base.pid } : {}),
      close: () => base.close(),
      onClose: (listener) => base.onClose(listener),
      ...(base.getStderrSnapshot ? { getStderrSnapshot: () => base.getStderrSnapshot?.() } : {}),
    };
  }

  private spawnDefaultTransport(launch: AgentLaunchSpec): ACPTransportHandle {
    const proc = new ACPProcess({
      launch,
      logger: this.logger.child('process'),
      secrets: collectProviderSecretValues(this.options.secretStorage),
    });
    const stream = proc.start();
    return {
      stream,
      ...(proc.pid !== undefined ? { pid: proc.pid } : {}),
      close: () => proc.shutdown(),
      onClose: (listener) => proc.onExit((exit) => listener(exit.error ?? new Error(`ACP process exited (${String(exit.code)})`))),
      getStderrSnapshot: () => proc.getStderrSnapshot(),
    };
  }

  private async prepareTransportSetup(courseId: CourseId): Promise<SessionSetupDirectives> {
    const entry = this.planEntries.get(courseId);
    if (!entry) return {};
    const plan = await this.applyPlanForEntry(entry);
    return plan.systemPromptAppend ? { systemPromptAppend: plan.systemPromptAppend } : {};
  }

  private async applyPlanForEntry(entry: CoursePlanEntry): Promise<InstructionPlan> {
    if (entry.plan) return entry.plan;
    const plan = await this.adapter.prepareInstructions(entry.context);
    if (plan.workspaceInstructions) {
      const rel = plan.workspaceInstructions.relativePath;
      if (!isSafeWorkspaceRelativePath(rel)) {
        throw new GrindError('validation', `非法的工作区指令文件相对路径: ${rel}`);
      }
      const baseDir = normalizeAbsolutePath(entry.workspaceDir);
      const target = normalizeAbsolutePath(resolve(entry.workspaceDir, rel));
      if (!isAbsolute(target) || !target.startsWith(`${baseDir}/`)) {
        throw new GrindError('validation', `工作区指令文件必须位于课程工作目录内: ${target}`);
      }
      await this.writeWorkspaceFile(target, plan.workspaceInstructions.content);
    }
    entry.plan = plan;
    return plan;
  }

  private async writeWorkspaceFile(absolutePath: string, content: string): Promise<void> {
    if (this.options.writeWorkspaceFile) {
      await this.options.writeWorkspaceFile(absolutePath, content);
      return;
    }
    await mkdir(dirname(absolutePath), { recursive: true });
    await writeFile(absolutePath, content, 'utf8');
  }

  private async persistBindingSafe(binding: SessionBinding): Promise<void> {
    try {
      await this.bindingStore.set(binding);
    } catch (error) {
      this.logger.warn('Failed to persist session binding', {
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }

  private emitHealth(health: ProviderHealth, courseId: CourseId): void {
    this.healthByCourse.set(courseId, health);
    try {
      this.options.onProviderHealthChange?.(health, courseId);
    } catch {
      // Health listener failures never break session lifecycle.
    }
  }

  private assertNotDisposed(): void {
    if (this.disposed) throw new BackendUnavailableError('课程 Agent 会话服务已关闭');
  }
}

class PrefixedPromptSession implements ACPSession {
  readonly courseId: CourseId;
  readonly acpSessionId: ACPSession['acpSessionId'];
  readonly agentId: string;
  private prefix: string | null;

  constructor(private readonly inner: ACPSession, prefix: string) {
    this.courseId = inner.courseId;
    this.acpSessionId = inner.acpSessionId;
    this.agentId = inner.agentId;
    this.prefix = prefix;
  }

  get state(): ACPSessionState {
    return this.inner.state;
  }

  prompt(input: string | readonly ContentBlock[], options?: { signal?: AbortSignal }): Promise<PromptResponse> {
    const prefix = this.prefix;
    if (prefix !== null) {
      this.prefix = null;
      if (typeof input === 'string') {
        return this.inner.prompt(`${prefix}\n\n${input}`, options);
      }
      return this.inner.prompt([{ type: 'text', text: prefix }, ...input], options);
    }
    return this.inner.prompt(input, options);
  }

  cancel(): Promise<void> {
    return this.inner.cancel();
  }

  close(): Promise<void> {
    return this.inner.close();
  }

  setConfigOption(configId: string, value: string | boolean): Promise<readonly SessionConfigOption[]> {
    return this.inner.setConfigOption(configId, value);
  }
}

export interface SessionSetupDirectives {
  readonly systemPromptAppend?: string | undefined;
}

/** Intercepts the first session/new|load|resume after initialize to apply instruction plan before the agent sees it. */
export function wrapStreamWithSessionSetup(
  stream: Stream,
  onSetup: () => Promise<SessionSetupDirectives>,
): Stream {
  let handled = false;
  const writable = new WritableStream<AnyMessage>({
    write: async (chunk) => {
      const outgoing = await maybeApplySessionSetup(chunk, () => {
        if (handled) return null;
        handled = true;
        return onSetup();
      });
      const writer = stream.writable.getWriter();
      try {
        await writer.write(outgoing);
      } finally {
        writer.releaseLock();
      }
    },
    close: async () => {
      const writer = stream.writable.getWriter();
      try {
        await writer.close();
      } finally {
        writer.releaseLock();
      }
    },
    abort: (reason) => stream.writable.abort(reason),
  });
  return { readable: stream.readable, writable };
}

async function maybeApplySessionSetup(
  chunk: AnyMessage,
  startSetup: () => Promise<SessionSetupDirectives> | null,
): Promise<AnyMessage> {
  const record = chunk as unknown as Record<string, unknown>;
  if (
    (record.method !== 'session/new' && record.method !== 'session/load' && record.method !== 'session/resume') ||
    !record.params ||
    typeof record.params !== 'object'
  ) {
    return chunk;
  }
  const pending = startSetup();
  if (!pending) return chunk;
  const directives = await pending;
  if (record.method !== 'session/new' || !directives.systemPromptAppend || !directives.systemPromptAppend.trim()) return chunk;
  const params = record.params as Record<string, unknown>;
  return {
    ...chunk,
    params: {
      ...params,
      systemPrompt: {
        mode: 'append',
        content: [{ type: 'text', text: directives.systemPromptAppend }],
      },
    },
  };
}
