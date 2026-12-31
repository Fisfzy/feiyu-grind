import type {
  ClientCapabilities,
  ClientConnection,
  Implementation,
  SessionConfigOption,
  SessionNotification,
  SessionUpdate,
  Stream,
} from '@agentclientprotocol/sdk';
import { client, methods, PROTOCOL_VERSION } from '@agentclientprotocol/sdk';

import type {
  ACPInitializeResponse,
  ACPSessionManager as ACPSessionManagerContract,
  AgentAdapter,
  AgentCapabilities,
  AgentLaunchSpec,
  OpenSessionRequest,
  SessionBinding,
} from '@/contracts/agent';
import { ACP_PROTOCOL_VERSION } from '@/contracts/agent';
import { GrindError } from '@/contracts/errors';
import type { GrindEventBus } from '@/contracts/events';
import type { CourseId } from '@/contracts/ids';
import { asAcpSessionId } from '@/contracts/ids';
import { createLogger, type Logger, redactText } from '@/contracts/logger';
import { isAbsolutePathString, normalizeAbsolutePath } from '@/contracts/paths';
import type { GrindSettings } from '@/contracts/settings';

import type { NormalizedACPEvent } from './ACPEventNormalizer';
import { ACPProcess } from './ACPProcess';
import { ACPSession, type SessionPermissionHandler } from './ACPSession';
import { assertACPProtocolV1, readACPAgentCapabilities } from './capabilities';
import { mapACPError, withDeadline } from './utils';

export interface ACPTransportHandle {
  readonly stream: Stream;
  readonly pid?: number | undefined;
  close(): Promise<void>;
  onClose(listener: (error?: unknown) => void): () => void;
  getStderrSnapshot?(): string | undefined;
}

export interface ACPSessionManagerTimeouts {
  readonly initializeTimeoutMs: number;
  readonly requestTimeoutMs: number;
  readonly promptIdleTimeoutMs: number;
  readonly promptTimeoutMs: number;
  readonly cancelTimeoutMs: number;
}

export interface ACPSessionManagerOptions {
  readonly launch?: AgentLaunchSpec;
  readonly resolveLaunch?: (request: OpenSessionRequest) => Promise<AgentLaunchSpec> | AgentLaunchSpec;
  readonly adapter?: AgentAdapter;
  readonly settings?: GrindSettings;
  /** Overrides child-process spawning, e.g. to plug an in-process FakeACPAgent stream pair. */
  readonly transportFactory?: (context: { readonly courseId: CourseId; readonly launch: AgentLaunchSpec }) => Promise<ACPTransportHandle> | ACPTransportHandle;
  readonly clientCapabilities?: ClientCapabilities;
  readonly clientInfo?: Implementation;
  readonly permissionHandler?: SessionPermissionHandler;
  readonly events?: GrindEventBus;
  readonly logger?: Logger;
  /** Vault root path; session cwd equal to it is rejected as too broad. */
  readonly vaultRoot?: string;
  readonly onUpdate?: (event: NormalizedACPEvent, session: ACPSession) => void;
  readonly onReplayUpdate?: (event: NormalizedACPEvent, session: ACPSession) => void;
  readonly isKnownUpdate?: (update: SessionUpdate) => boolean;
  readonly onBindingChange?: (binding: SessionBinding, session: ACPSession) => void;
  readonly onCrash?: (info: { readonly courseId: CourseId; readonly binding: SessionBinding; readonly error: GrindError }) => void;
  readonly emitReplayedUpdates?: boolean;
  readonly secrets?: readonly string[];
  readonly timeouts?: Partial<ACPSessionManagerTimeouts>;
}

interface CourseRecord {
  readonly courseId: CourseId;
  session: ACPSession | null;
  opening: Promise<ACPSession> | null;
  lastRequest: OpenSessionRequest | null;
  binding: SessionBinding | null;
  openAbort: AbortController | null;
}

interface ActiveRuntime {
  readonly courseId: CourseId;
  readonly transport: ACPTransportHandle;
  readonly client: ClientConnection;
  session: ACPSession | null;
  earlyUpdates: SessionNotification[];
  replayUpdates: SessionNotification[];
  collectingReplay: boolean;
  closed: boolean;
  intentionalClose: boolean;
  crashNotified: boolean;
  closeFlight: Promise<void> | null;
  unsubs: Array<() => void>;
}

const DEFAULT_TIMEOUTS: ACPSessionManagerTimeouts = {
  initializeTimeoutMs: 15_000,
  requestTimeoutMs: 15_000,
  promptIdleTimeoutMs: 60_000,
  promptTimeoutMs: 0,
  cancelTimeoutMs: 2_500,
};

const DEFAULT_CLIENT_CAPABILITIES: ClientCapabilities = {
  fs: { readTextFile: false, writeTextFile: false },
  terminal: false,
  session: { configOptions: { boolean: {} } },
};

export class ACPSessionManager implements ACPSessionManagerContract {
  private readonly options: ACPSessionManagerOptions;
  private readonly logger: Logger;
  private readonly timeouts: ACPSessionManagerTimeouts;
  private readonly records = new Map<CourseId, CourseRecord>();
  private readonly runtimes = new Map<CourseId, ActiveRuntime>();

  constructor(options: ACPSessionManagerOptions) {
    this.options = options;
    this.logger = (options.logger ?? createLogger()).child('acp-manager');
    this.timeouts = { ...DEFAULT_TIMEOUTS, ...options.timeouts };
  }

  openSession(request: OpenSessionRequest, signal?: AbortSignal): Promise<ACPSession> {
    try {
      this.validateOpenRequest(request);
    } catch (error) {
      return Promise.reject(error instanceof Error ? error : new GrindError('validation', '打开参数无效'));
    }
    if (signal?.aborted) return Promise.reject(new GrindError('cancelled', '打开会话已取消'));

    const record = this.getOrCreateRecord(request.courseId);
    if (record.opening) return record.opening;

    const existing = record.session;
    if (existing && existing.state !== 'closed' && existing.state !== 'error') {
      if (!request.previousBinding || request.previousBinding.acpSessionId === existing.acpSessionId) {
        return Promise.resolve(existing);
      }
    }

    const previousBinding = request.previousBinding ?? (existing && existing.state !== 'idle' && existing.state !== 'prompting'
      ? record.binding ?? undefined
      : undefined);
    const openAbort = new AbortController();
    record.openAbort = openAbort;
    record.lastRequest = request;

    const opening = this.openFreshRuntime(record, request, previousBinding ?? undefined, openAbort.signal)
      .finally(() => {
        if (record.opening === opening) {
          record.opening = null;
          record.openAbort = null;
        }
      });
    record.opening = opening;

    if (!signal) return opening;
    const forwardAbort = (): void => openAbort.abort();
    signal.addEventListener('abort', forwardAbort, { once: true });
    void opening.then(
      () => signal.removeEventListener('abort', forwardAbort),
      () => signal.removeEventListener('abort', forwardAbort),
    );
    return withCallerAbort(opening, signal);
  }

  getSession(courseId: CourseId): ACPSession | undefined {
    return this.records.get(courseId)?.session ?? undefined;
  }

  getManagedSession(courseId: CourseId): ACPSession | undefined {
    return this.records.get(courseId)?.session ?? undefined;
  }

  getProcessPid(courseId: CourseId): number | undefined {
    return this.runtimes.get(courseId)?.transport.pid;
  }

  listBindings(): readonly SessionBinding[] {
    return [...this.records.values()]
      .map((record) => record.binding)
      .filter((binding): binding is SessionBinding => binding !== null);
  }

  getBinding(courseId: CourseId): SessionBinding | undefined {
    return this.records.get(courseId)?.binding ?? undefined;
  }

  async cancel(courseId: CourseId): Promise<void> {
    const record = this.records.get(courseId);
    record?.openAbort?.abort();
    const session = record?.session;
    if (session) await session.cancel();
  }

  async closeSession(courseId: CourseId): Promise<void> {
    const record = this.records.get(courseId);
    record?.openAbort?.abort();
    if (record?.opening) {
      await record.opening.then(() => undefined, () => undefined);
    }
    const session = record?.session;
    const runtime = this.runtimes.get(courseId);
    if (session) {
      await session.close();
    } else if (runtime) {
      await this.teardownRuntime(runtime, true);
    }
    if (this.records.get(courseId) === record) {
      this.records.delete(courseId);
    }
    if (runtime && this.runtimes.get(courseId) === runtime) {
      this.runtimes.delete(courseId);
    }
  }

  async closeAll(): Promise<void> {
    const courseIds = [...this.records.keys()];
    await Promise.allSettled(courseIds.map((courseId) => this.closeSession(courseId)));
    const leftovers = [...this.runtimes.values()];
    await Promise.allSettled(leftovers.map((runtime) => this.teardownRuntime(runtime, true)));
    this.runtimes.clear();
  }

  /** Reopens a crashed/closed course session using resume -> load -> fresh-summary recovery. */
  async reconnect(courseId: CourseId, overrides: Partial<OpenSessionRequest> = {}): Promise<ACPSession> {
    const record = this.records.get(courseId);
    const baseRequest = record?.lastRequest;
    if (!baseRequest) {
      throw new GrindError('not_found', `找不到课程 ${String(courseId)} 的历史会话请求，无法重连`);
    }
    const merged: OpenSessionRequest = {
      ...baseRequest,
      ...overrides,
      courseId,
      agentId: overrides.agentId ?? baseRequest.agentId,
      cwd: overrides.cwd ?? baseRequest.cwd,
      mcpServers: overrides.mcpServers ?? baseRequest.mcpServers,
    };

    const targetRecord = record ?? this.getOrCreateRecord(courseId);
    targetRecord.openAbort?.abort();
    if (targetRecord.opening) await targetRecord.opening.then(() => undefined, () => undefined);

    const openAbort = new AbortController();
    targetRecord.openAbort = openAbort;
    this.emitStatus(courseId, 'reconnecting');
    const previousBinding = overrides.previousBinding ?? targetRecord.binding ?? undefined;
    const opening = this.openFreshRuntime(targetRecord, merged, previousBinding, openAbort.signal)
      .catch((error: unknown) => {
        this.emitStatus(courseId, 'crashed');
        throw error;
      })
      .finally(() => {
        if (targetRecord.opening === opening) {
          targetRecord.opening = null;
          targetRecord.openAbort = null;
        }
      });
    targetRecord.opening = opening;
    return opening;
  }

  private async openFreshRuntime(
    record: CourseRecord,
    request: OpenSessionRequest,
    previousBinding: SessionBinding | undefined,
    openSignal: AbortSignal | undefined,
  ): Promise<ACPSession> {
    const oldSession = record.session;
    if (oldSession && oldSession.state !== 'closed' && oldSession.state !== 'error') {
      await oldSession.close();
    }
    record.session = null;
    const oldRuntime = this.runtimes.get(request.courseId);
    if (oldRuntime) await this.teardownRuntime(oldRuntime, true);

    const baseLaunch = await this.resolveLaunch(request);
    const launch: AgentLaunchSpec = { ...baseLaunch, args: [...baseLaunch.args], cwd: baseLaunch.cwd ?? request.cwd };
    const transport = await this.createTransport(request.courseId, launch);

    const clientApp = this.buildClientApp(request.courseId);
    const clientConnection = clientApp.connect(transport.stream);
    const runtime: ActiveRuntime = {
      courseId: request.courseId,
      transport,
      client: clientConnection,
      session: null,
      earlyUpdates: [],
      replayUpdates: [],
      collectingReplay: false,
      closed: false,
      intentionalClose: false,
      crashNotified: false,
      closeFlight: null,
      unsubs: [],
    };
    this.runtimes.set(request.courseId, runtime);
    this.watchRuntime(runtime);

    const onOpenAbort = (): void => {
      void this.teardownRuntime(runtime, true);
    };
    openSignal?.addEventListener('abort', onOpenAbort, { once: true });

    try {
      if (openSignal?.aborted) throw new GrindError('cancelled', '打开会话已取消');
      const clientCapabilities = mergeClientCapabilities(DEFAULT_CLIENT_CAPABILITIES, this.options.clientCapabilities);
      const init = await withDeadline(
        clientConnection.agent.request(methods.agent.initialize, {
          protocolVersion: PROTOCOL_VERSION,
          clientCapabilities,
          clientInfo: this.options.clientInfo ?? { name: 'obsidsh-grind', version: '0.1.0' },
        }),
        this.timeouts.initializeTimeoutMs,
        'ACP initialize 超时',
      );
      throwIfAborted(openSignal);
      assertACPProtocolV1(init);

      const capabilities = this.readCapabilities(init);
      assertCapabilitiesV1(capabilities);
      const negotiatedMcpServers = request.resolveMcpServers
        ? [...request.resolveMcpServers(capabilities)]
        : [...request.mcpServers];

      let nativeSessionId: string | null = null;
      let initialConfigOptions: SessionConfigOption[] | null | undefined;
      let initialPromptPrefix: string | undefined;
      const attemptedRecovery = previousBinding !== undefined;

      if (previousBinding && capabilities.resume) {
        try {
          const resumed = await withDeadline(
            clientConnection.agent.request(methods.agent.session.resume, {
              sessionId: previousBinding.acpSessionId,
              cwd: request.cwd,
              mcpServers: negotiatedMcpServers,
            }),
            this.timeouts.requestTimeoutMs,
            'session/resume 超时',
          );
          nativeSessionId = previousBinding.acpSessionId;
          initialConfigOptions = resumed.configOptions;
          throwIfAborted(openSignal);
        } catch (error) {
          if (clientConnection.signal.aborted || openSignal?.aborted) throw error;
          this.logger.warn('session/resume failed; trying fallback', { courseId: request.courseId, error: redactText(error instanceof Error ? error.message : String(error)) });
        }
      }

      if (nativeSessionId === null && previousBinding && capabilities.load) {
        runtime.collectingReplay = true;
        runtime.replayUpdates = [];
        try {
          const loaded = await withDeadline(
            clientConnection.agent.request(methods.agent.session.load, {
              sessionId: previousBinding.acpSessionId,
              cwd: request.cwd,
              mcpServers: negotiatedMcpServers,
            }),
            this.timeouts.requestTimeoutMs,
            'session/load 超时',
          );
          nativeSessionId = previousBinding.acpSessionId;
          initialConfigOptions = loaded.configOptions;
          throwIfAborted(openSignal);
        } catch (error) {
          if (clientConnection.signal.aborted || openSignal?.aborted) throw error;
          this.logger.warn('session/load failed; falling back to session/new', { courseId: request.courseId, error: redactText(error instanceof Error ? error.message : String(error)) });
        } finally {
          runtime.collectingReplay = false;
        }
      }

      if (nativeSessionId === null) {
        if (attemptedRecovery) {
          initialPromptPrefix = request.courseSummary && request.courseSummary.trim().length > 0
            ? `[Course State Summary]\n${request.courseSummary}`
            : undefined;
        }
        const created = await withDeadline(
          clientConnection.agent.request(methods.agent.session.new, {
            cwd: request.cwd,
            mcpServers: negotiatedMcpServers,
          }),
          this.timeouts.requestTimeoutMs,
          'session/new 超时',
        );
        nativeSessionId = created.sessionId;
        initialConfigOptions = created.configOptions;
      }

      const acpSessionId = asAcpSessionId(nativeSessionId);
      const session = new ACPSession({
        courseId: request.courseId,
        agentId: request.agentId,
        acpSessionId,
        agent: clientConnection.agent,
        connectionSignal: clientConnection.signal,
        capabilities,
        mcpServers: negotiatedMcpServers,
        logger: this.logger,
        ...(this.options.events ? { events: this.options.events } : {}),
        ...(this.options.permissionHandler ? { permissionHandler: this.options.permissionHandler } : {}),
        ...(this.options.onUpdate ? { onUpdate: this.options.onUpdate } : {}),
        ...(this.options.onReplayUpdate ? { onReplayUpdate: this.options.onReplayUpdate } : {}),
        ...(this.options.isKnownUpdate ? { isKnownUpdate: this.options.isKnownUpdate } : {}),
        ...(this.options.emitReplayedUpdates !== undefined ? { emitReplayedUpdates: this.options.emitReplayedUpdates } : {}),
        ...(initialConfigOptions !== undefined ? { initialConfigOptions } : {}),
        ...(initialPromptPrefix !== undefined ? { initialPromptPrefix } : {}),
        promptIdleTimeoutMs: this.timeouts.promptIdleTimeoutMs,
        promptTimeoutMs: this.timeouts.promptTimeoutMs,
        cancelTimeoutMs: this.timeouts.cancelTimeoutMs,
        requestTimeoutMs: this.timeouts.requestTimeoutMs,
        closeTransport: () => this.teardownRuntime(runtime, true),
        onClosed: (closedSession) => {
          const rec = this.records.get(request.courseId);
          if (rec?.session === closedSession) rec.session = null;
          if (this.runtimes.get(request.courseId) === runtime) this.runtimes.delete(request.courseId);
        },
        onCrashed: () => undefined,
      });
      runtime.session = session;

      for (const notification of runtime.earlyUpdates.splice(0)) session.receiveUpdate(notification);
      if (runtime.replayUpdates.length > 0) {
        const replayBatch = runtime.replayUpdates.splice(0);
        await session.runLoadReplay(async () => {
          for (const notification of replayBatch) session.receiveUpdate(notification);
        });
      }

      await this.applyInitialSelection(session, request);

      record.session = session;
      record.binding = this.buildBinding(request, acpSessionId, initialConfigOptions);
      session.markReady();
      this.notifyBinding(record.binding, session);
      return session;
    } catch (error) {
      await this.teardownRuntime(runtime, true);
      const normalized = openSignal?.aborted
        ? new GrindError('cancelled', '打开会话已取消', { cause: error })
        : mapACPError(error, clientConnection.signal.aborted ? 'agent_crashed' : 'agent_unavailable');
      this.logger.error('Failed to open ACP session', { courseId: request.courseId, code: normalized.code, error: normalized.message });
      throw normalized;
    } finally {
      openSignal?.removeEventListener('abort', onOpenAbort);
    }
  }

  private buildClientApp(courseId: CourseId) {
    const runtimes = this.runtimes;
    const logger = this.logger.child('rpc');
    return client({ name: 'obsidsh-grind-client' })
      .onNotification(methods.client.session.update, ({ params }) => {
        try {
          const runtime = runtimes.get(courseId);
          if (!runtime || runtime.closed) return;
          if (runtime.session) runtime.session.receiveUpdate(params);
          else if (runtime.collectingReplay) runtime.replayUpdates.push(params);
          else runtime.earlyUpdates.push(params);
        } catch (error) {
          logger.warn('session/update dispatch failed', { error: redactText(error instanceof Error ? error.message : String(error)) });
        }
      })
      .onRequest(methods.client.session.requestPermission, ({ params, signal }) => {
        const runtime = runtimes.get(courseId);
        const session = runtime && !runtime.closed ? runtime.session : null;
        if (!session || session.acpSessionId !== params.sessionId) {
          return Promise.resolve({ outcome: { outcome: 'cancelled' as const } });
        }
        return session.receivePermissionRequest(params, signal);
      });
  }

  private watchRuntime(runtime: ActiveRuntime): void {
    const onEnded = (reason?: unknown): void => {
      if (runtime.closed) return;
      runtime.closed = true;
      for (const unsub of runtime.unsubs.splice(0)) {
        try {
          unsub();
        } catch {
          // Listener cleanup is best effort.
        }
      }
      if (!runtime.client.signal.aborted) {
        try {
          runtime.client.close(reason ?? new Error('ACP runtime ended'));
        } catch {
          // Client connection is already closing.
        }
      }

      if (runtime.intentionalClose) {
        void runtime.transport.close().catch(() => undefined);
        return;
      }

      const stderrTail = runtime.transport.getStderrSnapshot?.() ?? '';
      const crashError = reason instanceof GrindError
        ? reason
        : new GrindError('agent_crashed', 'ACP Agent 异常退出，请重新连接', {
            cause: reason,
            ...(stderrTail ? { details: { stderr: stderrTail } } : {}),
          });
      this.logger.error('ACP runtime exited unexpectedly', { courseId: runtime.courseId, stderr: stderrTail });
      runtime.closeFlight ??= runtime.transport.close().catch(() => undefined).then(() => undefined);

      if (runtime.session) runtime.session.handleRuntimeClosed(crashError);
      else this.emitStatus(runtime.courseId, 'crashed');
      void this.notifyRuntimeCrash(runtime, crashError);
    };

    const onSignalAbort = (): void => onEnded(runtime.client.signal.reason);
    runtime.client.signal.addEventListener('abort', onSignalAbort, { once: true });
    runtime.unsubs.push(() => runtime.client.signal.removeEventListener('abort', onSignalAbort));
    runtime.unsubs.push(runtime.transport.onClose((error) => onEnded(error)));
  }

  private async notifyRuntimeCrash(runtime: ActiveRuntime, error: GrindError): Promise<void> {
    if (runtime.intentionalClose || runtime.crashNotified) return;
    runtime.crashNotified = true;
    const record = this.records.get(runtime.courseId);
    const binding = record?.binding ?? (runtime.session ? runtime.session.binding : undefined);
    if (record && binding) record.binding = binding;
    if (binding) {
      try {
        this.options.onCrash?.({ courseId: runtime.courseId, binding, error });
      } catch (callbackError) {
        this.logger.warn('onCrash callback failed', { error: callbackError instanceof Error ? callbackError.message : String(callbackError) });
      }
    }
  }

  private async teardownRuntime(runtime: ActiveRuntime, intentional: boolean): Promise<void> {
    if (intentional) runtime.intentionalClose = true;
    runtime.closeFlight ??= (async () => {
      runtime.closed = true;
      for (const unsub of runtime.unsubs.splice(0)) {
        try {
          unsub();
        } catch {
          // Best effort.
        }
      }
      try {
        runtime.client.close(new Error('ACP runtime closed'));
      } catch {
        // Already closed.
      }
      await runtime.transport.close().catch((error: unknown) => {
        this.logger.warn('Transport shutdown failed', { error: error instanceof Error ? error.message : String(error) });
      });
      if (this.runtimes.get(runtime.courseId) === runtime) this.runtimes.delete(runtime.courseId);
    })();
    return runtime.closeFlight;
  }

  private async resolveLaunch(request: OpenSessionRequest): Promise<AgentLaunchSpec> {
    if (this.options.resolveLaunch) return this.options.resolveLaunch(request);
    if (this.options.adapter && this.options.settings) {
      return this.options.adapter.resolveLaunch(this.options.settings);
    }
    if (this.options.launch) return this.options.launch;
    throw new GrindError('validation', '未配置 ACP Agent 启动命令');
  }

  private async createTransport(courseId: CourseId, launch: AgentLaunchSpec): Promise<ACPTransportHandle> {
    if (this.options.transportFactory) return this.options.transportFactory({ courseId, launch });
    const proc = new ACPProcess({
      launch,
      logger: this.logger.child('process'),
      ...(this.options.secrets ? { secrets: this.options.secrets } : {}),
    });
    const stream = proc.start();
    const handle: ACPTransportHandle = {
      stream,
      pid: proc.pid,
      close: () => proc.shutdown(),
      onClose: (listener) => proc.onExit((exit) => listener(exit.error ?? new Error(`ACP process exited (${String(exit.code)})`))),
      getStderrSnapshot: () => proc.getStderrSnapshot(),
    };
    return handle;
  }

  private readCapabilities(init: ACPInitializeResponse): AgentCapabilities {
    return this.options.adapter ? this.options.adapter.readCapabilities(init) : readACPAgentCapabilities(init);
  }

  private async applyInitialSelection(session: ACPSession, request: OpenSessionRequest): Promise<void> {
    const options = session.configOptionList;
    if (request.model) {
      const option = options.find((entry) => entry.id === 'model' || entry.category === 'model');
      if (!option || (option.type === 'select' && option.currentValue !== request.model)) {
        try {
          await session.setConfigOption(option?.id ?? 'model', request.model);
        } catch (error) {
          this.logger.warn('Failed to apply initial model selection', { error: error instanceof Error ? error.message : String(error) });
        }
      }
    }
    if (request.effort && request.effort !== 'default') {
      const option = options.find((entry) => entry.category === 'thought_level' || entry.id === 'thought_level' || entry.category === 'effort');
      if (option) {
        try {
          await session.setConfigOption(option.id, request.effort);
        } catch (error) {
          this.logger.warn('Failed to apply initial reasoning effort', { error: error instanceof Error ? error.message : String(error) });
        }
      }
    }
  }

  private buildBinding(
    request: OpenSessionRequest,
    acpSessionId: SessionBinding['acpSessionId'],
    configOptions: readonly SessionConfigOption[] | null | undefined,
  ): SessionBinding {
    const modelOption = configOptions?.find((option) => option.type === 'select' && (option.category === 'model' || option.id === 'model'));
    const currentModel = modelOption && modelOption.type === 'select' ? modelOption.currentValue : undefined;
    return {
      courseId: request.courseId,
      agentId: request.agentId,
      acpSessionId,
      ...(request.model !== undefined ? { model: request.model } : currentModel ? { model: currentModel } : {}),
      ...(request.effort !== undefined ? { effort: request.effort } : {}),
    };
  }

  private notifyBinding(binding: SessionBinding, session: ACPSession): void {
    try {
      this.options.onBindingChange?.(binding, session);
    } catch (error) {
      this.logger.warn('onBindingChange callback failed', { error: error instanceof Error ? error.message : String(error) });
    }
  }

  private getOrCreateRecord(courseId: CourseId): CourseRecord {
    const existing = this.records.get(courseId);
    if (existing) return existing;
    const record: CourseRecord = { courseId, session: null, opening: null, lastRequest: null, binding: null, openAbort: null };
    this.records.set(courseId, record);
    return record;
  }

  private validateOpenRequest(request: OpenSessionRequest): void {
    if (!request || !request.courseId || !request.agentId) {
      throw new GrindError('validation', 'openSession 需要有效的 courseId 与 agentId');
    }
    if (!isAbsolutePathString(request.cwd)) {
      throw new GrindError('validation', `ACP 会话 cwd 必须是绝对路径: ${request.cwd}`);
    }
    if (this.options.vaultRoot && normalizeAbsolutePath(request.cwd) === normalizeAbsolutePath(this.options.vaultRoot)) {
      throw new GrindError('validation', 'ACP 会话 cwd 不能是整个 Vault 根目录，必须使用课程专用工作目录');
    }
    if (!Array.isArray(request.mcpServers)) {
      throw new GrindError('validation', 'openSession 需要 mcpServers 数组');
    }
  }

  private emitStatus(courseId: CourseId, status: 'reconnecting' | 'crashed'): void {
    if (!this.options.events) return;
    try {
      this.options.events.emit('agent:status-changed', { courseId, status });
    } catch (error) {
      this.logger.warn('status event emit failed', { error: error instanceof Error ? error.message : String(error) });
    }
  }
}

export function assertCapabilitiesV1(capabilities: AgentCapabilities): void {
  if (capabilities.protocolVersion !== ACP_PROTOCOL_VERSION) {
    throw new GrindError('protocol', '适配器返回了非 ACP v1 能力声明');
  }
}

function mergeClientCapabilities(base: ClientCapabilities, override: ClientCapabilities | undefined): ClientCapabilities {
  if (!override) return base;
  const merged: ClientCapabilities = { ...base, ...override, fs: { ...base.fs, ...override.fs } };
  if (override.session !== undefined) merged.session = override.session;
  return merged;
}

function throwIfAborted(signal: AbortSignal | undefined): void {
  if (signal?.aborted) throw new GrindError('cancelled', '打开会话已取消');
}

function withCallerAbort<T>(work: Promise<T>, signal: AbortSignal): Promise<T> {
  work.catch(() => undefined);
  return new Promise<T>((resolve, reject) => {
    const onAbort = (): void => {
      cleanup();
      reject(new GrindError('cancelled', '操作已取消'));
    };
    const cleanup = (): void => signal.removeEventListener('abort', onAbort);
    signal.addEventListener('abort', onAbort, { once: true });
    work.then(
      (value) => {
        cleanup();
        resolve(value);
      },
      (error: unknown) => {
        cleanup();
        reject(error instanceof Error ? error : new GrindError('internal', '操作失败'));
      },
    );
  });
}
