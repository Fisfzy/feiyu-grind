import type {
  ClientContext,
  ContentBlock,
  McpServer,
  PromptResponse,
  RequestPermissionRequest,
  RequestPermissionResponse,
  SessionConfigOption,
  SessionNotification,
  SetSessionConfigOptionRequest,
} from '@agentclientprotocol/sdk';
import { methods } from '@agentclientprotocol/sdk';

import type {
  ACPSession as ACPSessionContract,
  ACPSessionState,
  AgentCapabilities,
  SessionBinding,
} from '@/contracts/agent';
import { GrindError } from '@/contracts/errors';
import type { AgentSessionStatus, GrindEventBus, GrindEventMap, GrindEventName, RunKind } from '@/contracts/events';
import type { AcpSessionId, CourseId, RunId } from '@/contracts/ids';
import { createRunId } from '@/contracts/ids';
import { createLogger, type Logger, redactText } from '@/contracts/logger';

import { ACPEventNormalizer, type NormalizedACPEvent } from './ACPEventNormalizer';
import { cancelledPermissionResponse, delay, mapACPError, withDeadline } from './utils';

type PermissionToolKind = NonNullable<RequestPermissionRequest['toolCall']['kind']>;

export interface TrackedToolPermissionMetadata {
  readonly toolCallId: string;
  readonly name?: string | undefined;
  readonly title?: string | undefined;
  readonly kind?: PermissionToolKind | undefined;
  readonly rawInput?: unknown;
  readonly locations?: RequestPermissionRequest['toolCall']['locations'];
}

export interface PermissionHandlerContext {
  readonly courseId: CourseId;
  readonly signal: AbortSignal;
  readonly mcpServers?: readonly McpServer[] | undefined;
  readonly trackedTool?: TrackedToolPermissionMetadata | undefined;
}

export type SessionPermissionHandler = (
  request: RequestPermissionRequest,
  context: PermissionHandlerContext,
) => Promise<RequestPermissionResponse>;

export interface PromptOptions {
  readonly signal?: AbortSignal;
  readonly revision?: number;
  readonly kind?: RunKind;
}

interface PromptEntry {
  readonly blocks: ContentBlock[];
  readonly runId: RunId;
  readonly revision: number;
  readonly kind: RunKind;
  readonly controller: AbortController;
  readonly promise: Promise<PromptResponse>;
  resolvePublic: (value: PromptResponse) => void;
  rejectPublic: (reason: unknown) => void;
  readonly finished: Promise<void>;
  finish: () => void;
  started: boolean;
  rpcSettled: boolean;
  cancelSent: boolean;
  publicSettled: boolean;
  finishedCalled: boolean;
  outcomeEmitted: boolean;
  idleTimer: number | null;
  overallTimer: number | null;
  forceCloseTimer: number | null;
  removeExternalSignal: () => void;
}

interface PendingPermission {
  readonly controller: AbortController;
  settle: (response: RequestPermissionResponse) => void;
}

export interface ACPSessionOptions {
  readonly courseId: CourseId;
  readonly agentId: string;
  readonly acpSessionId: AcpSessionId;
  readonly agent: ClientContext;
  readonly connectionSignal: AbortSignal;
  readonly capabilities: AgentCapabilities;
  readonly mcpServers?: readonly McpServer[] | undefined;
  readonly logger?: Logger;
  readonly events?: GrindEventBus;
  readonly permissionHandler?: SessionPermissionHandler;
  readonly onUpdate?: (event: NormalizedACPEvent, session: ACPSession) => void;
  readonly onReplayUpdate?: (event: NormalizedACPEvent, session: ACPSession) => void;
  readonly emitReplayedUpdates?: boolean;
  readonly isKnownUpdate?: (update: SessionNotification['update']) => boolean;
  readonly initialConfigOptions?: readonly SessionConfigOption[] | null;
  readonly initialPromptPrefix?: string;
  readonly promptIdleTimeoutMs: number;
  readonly promptTimeoutMs: number;
  readonly cancelTimeoutMs: number;
  readonly requestTimeoutMs: number;
  readonly closeTransport: () => Promise<void>;
  readonly onClosed?: (session: ACPSession) => void;
  readonly onCrashed?: (session: ACPSession, error: GrindError) => void;
}

export class ACPSession implements ACPSessionContract {
  readonly courseId: CourseId;
  readonly acpSessionId: AcpSessionId;
  readonly agentId: string;
  readonly capabilities: AgentCapabilities;

  private readonly agent: ClientContext;
  private readonly connectionSignal: AbortSignal;
  private readonly logger: Logger;
  private readonly events: GrindEventBus | undefined;
  private readonly options: ACPSessionOptions;
  private readonly normalizer = new ACPEventNormalizer();
  private readonly trackedToolMeta = new Map<string, TrackedToolPermissionMetadata>();
  private readonly listeners = new Set<(event: NormalizedACPEvent) => void>();
  private readonly queue: PromptEntry[] = [];
  private readonly pendingPermissions = new Map<string, PendingPermission>();
  private configOptions: SessionConfigOption[];
  private readonly configOptionsSupported: boolean;
  private initialPromptPrefix: string | undefined;
  private active: PromptEntry | null = null;
  private pumping = false;
  private currentState: ACPSessionState = 'starting';
  private lastRunId: RunId = createRunId();
  private cancelFlight: Promise<void> | null = null;
  private closeFlight: Promise<void> | null = null;
  private closedNotified = false;
  private crashedError: GrindError | null = null;
  private closedIntentionally = false;
  private replaying = false;

  constructor(options: ACPSessionOptions) {
    this.options = options;
    this.courseId = options.courseId;
    this.acpSessionId = options.acpSessionId;
    this.agentId = options.agentId;
    this.capabilities = options.capabilities;
    this.agent = options.agent;
    this.connectionSignal = options.connectionSignal;
    this.logger = (options.logger ?? createLogger()).child('session');
    this.events = options.events;
    this.configOptions = [...(options.initialConfigOptions ?? [])];
    this.configOptionsSupported = (options.capabilities.configOptions && options.initialConfigOptions !== null) ||
      (Array.isArray(options.initialConfigOptions) && options.initialConfigOptions.length > 0);
    this.initialPromptPrefix = options.initialPromptPrefix;
  }

  get state(): ACPSessionState {
    return this.currentState;
  }

  get status(): AgentSessionStatus {
    return statusForState(this.currentState);
  }

  get binding(): SessionBinding {
    return { courseId: this.courseId, agentId: this.agentId, acpSessionId: this.acpSessionId };
  }

  get configOptionList(): readonly SessionConfigOption[] {
    return [...this.configOptions];
  }

  onUpdate(listener: (event: NormalizedACPEvent) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  markReady(): void {
    if (this.currentState === 'starting') this.setState('idle');
  }

  prompt(input: string | readonly ContentBlock[], options: PromptOptions = {}): Promise<PromptResponse> {
    if (this.closedIntentionally || this.currentState === 'closed') {
      return Promise.reject(new GrindError('agent_unavailable', 'ACP 会话已关闭'));
    }
    if (this.crashedError || this.currentState === 'error') {
      return Promise.reject(this.crashedError ?? new GrindError('agent_crashed', 'ACP Agent 已崩溃，请重新连接'));
    }
    if (options.signal?.aborted) {
      return Promise.reject(new GrindError('cancelled', '操作已取消'));
    }

    const blocks: ContentBlock[] = typeof input === 'string' ? [{ type: 'text', text: input }] : [...input];
    if (blocks.length === 0) {
      return Promise.reject(new GrindError('validation', 'prompt 内容不能为空'));
    }

    const deferred = createDeferred<PromptResponse>();
    const finishedDeferred = createDeferred<void>();
    const controller = new AbortController();
    let removeExternalSignal = (): void => undefined;
    const entryRef: { current?: PromptEntry } = {};
    if (options.signal) {
      const signal = options.signal;
      const abortListener = (): void => {
        controller.abort();
        if (entryRef.current) this.cancelCallerEntry(entryRef.current);
      };
      signal.addEventListener('abort', abortListener, { once: true });
      removeExternalSignal = () => signal.removeEventListener('abort', abortListener);
    }

    const entry = this.buildEntry(blocks, options, deferred, finishedDeferred, controller, removeExternalSignal);
    entryRef.current = entry;
    this.queue.push(entry);
    this.pump();
    return entry.promise;
  }

  private buildEntry(
    blocks: ContentBlock[],
    options: PromptOptions,
    deferred: ReturnType<typeof createDeferred<PromptResponse>>,
    finishedDeferred: ReturnType<typeof createDeferred<void>>,
    controller: AbortController,
    removeExternalSignal: () => void,
  ): PromptEntry {
    const entry: PromptEntry = {
      blocks,
      runId: createRunId(),
      revision: options.revision !== undefined && Number.isInteger(options.revision) && options.revision >= 1 ? options.revision : 1,
      kind: options.kind ?? 'question',
      controller,
      promise: deferred.promise,
      resolvePublic: deferred.resolve,
      rejectPublic: deferred.reject,
      finished: finishedDeferred.promise,
      finish: finishedDeferred.resolve,
      started: false,
      rpcSettled: false,
      cancelSent: false,
      publicSettled: false,
      finishedCalled: false,
      outcomeEmitted: false,
      idleTimer: null,
      overallTimer: null,
      forceCloseTimer: null,
      removeExternalSignal,
    };
    entry.promise.catch(() => undefined);
    entry.finished.catch(() => undefined);
    return entry;
  }

  cancel(): Promise<void> {
    if (this.currentState === 'closed') return Promise.resolve();
    this.cancelFlight ??= this.runCancel().finally(() => {
      this.cancelFlight = null;
    });
    return this.cancelFlight;
  }

  private async runCancel(): Promise<void> {
    this.cancelQueuedEntries(new GrindError('cancelled', '操作已取消'));
    this.cancelPendingPermissions();

    const entry = this.active;
    if (!entry || entry.rpcSettled) {
      if (this.currentState === 'prompting') this.setState('idle');
      return;
    }

    this.sendCancelForEntry(entry);
    await Promise.race([entry.finished, delay(this.options.cancelTimeoutMs)]);
    if (!entry.rpcSettled && this.active === entry) {
      this.logger.warn('ACP agent ignored session/cancel; closing process runtime', { courseId: this.courseId });
      await this.forceTerminateRuntime();
    }
    if (this.currentState === 'prompting') this.setState('idle');
  }

  close(): Promise<void> {
    this.closeFlight ??= this.runClose().finally(() => undefined);
    return this.closeFlight;
  }

  private async runClose(): Promise<void> {
    if (this.currentState === 'closed' && this.closedNotified) return;
    this.closedIntentionally = true;
    this.cancelQueuedEntries(new GrindError('cancelled', '会话已关闭'));
    this.cancelPendingPermissions();
    this.trackedToolMeta.clear();

    const active = this.active;
    if (active && !active.rpcSettled) this.sendCancelForEntry(active);

    if (this.capabilities.close && !this.crashedError && !this.connectionSignal.aborted) {
      try {
        await withDeadline(
          this.agent.request(methods.agent.session.close, { sessionId: this.acpSessionId }),
          Math.min(this.options.requestTimeoutMs, 2_000),
          'ACP session/close timed out',
        );
      } catch (error) {
        this.logger.debug('session/close failed during cleanup', { error: redactText(error instanceof Error ? error.message : String(error)) });
      }
    }

    try {
      await withDeadline(this.options.closeTransport(), 6_000, 'ACP transport close timed out');
    } catch (error) {
      this.logger.warn('ACP transport close failed', { error: redactText(error instanceof Error ? error.message : String(error)) });
    }

    if (active) this.rejectEntry(active, new GrindError('cancelled', '会话已关闭'));
    this.settleEntryFinished(active);
    this.active = null;
    this.setState('closed');
    this.notifyClosedOnce();
  }

  setConfigOption(configId: string, value: string | boolean): Promise<readonly SessionConfigOption[]> {
    this.assertUsable();
    if (!this.configOptionsSupported) {
      return Promise.reject(new GrindError('unsupported_capability', '当前后端未提供 session configOptions'));
    }
    const params: SetSessionConfigOptionRequest =
      typeof value === 'boolean'
        ? { sessionId: this.acpSessionId, configId, value, type: 'boolean' }
        : { sessionId: this.acpSessionId, configId, value };

    return withDeadline(
      this.agent.request(methods.agent.session.setConfigOption, params),
      this.options.requestTimeoutMs,
      `session/set_config_option timed out: ${configId}`,
    ).then((response) => {
      this.configOptions = [...response.configOptions];
      return [...this.configOptions];
    }, (error: unknown) => {
      throw mapACPError(error, 'protocol');
    });
  }

  /** Called by the runtime client for session/update notifications. Never throws. */
  receiveUpdate(notification: SessionNotification): void {
    if (this.closedIntentionally || this.currentState === 'closed') return;
    try {
      const update = notification.update;
      if (update.sessionUpdate === 'tool_call' || update.sessionUpdate === 'tool_call_update') {
        const previous = this.trackedToolMeta.get(update.toolCallId);
        this.trackedToolMeta.set(update.toolCallId, {
          toolCallId: update.toolCallId,
          name: update.name || previous?.name,
          title: update.title || previous?.title,
          kind: update.kind ?? previous?.kind,
          rawInput: update.rawInput ?? previous?.rawInput,
          locations: update.locations ?? previous?.locations,
        });
        if (this.trackedToolMeta.size > 2048) {
          const oldest = this.trackedToolMeta.keys().next().value;
          if (oldest !== undefined) this.trackedToolMeta.delete(oldest);
        }
      }
      const replay = this.replaying;
      const normalized = this.normalizer.normalize(notification.update, { replay });
      if (normalized.kind === 'config_options') {
        this.configOptions = [...normalized.configOptions];
      }
      const active = this.active;
      if (active && !active.rpcSettled) this.armIdleTimer(active);

      if (replay) {
        this.emitReplay(normalized);
        const allowLive = this.options.emitReplayedUpdates === true &&
          !normalized.duplicate &&
          !(this.options.isKnownUpdate && this.options.isKnownUpdate(notification.update));
        if (allowLive) this.emitLive(normalized);
        return;
      }
      this.emitLive(normalized);
    } catch (error) {
      this.logger.warn('Failed to normalize ACP session/update', {
        error: redactText(error instanceof Error ? error.message : String(error)),
      });
    }
  }

  /** Handles session/load history replay window. */
  async runLoadReplay<T>(operation: () => Promise<T>): Promise<T> {
    this.replaying = true;
    try {
      return await operation();
    } finally {
      this.replaying = false;
    }
  }

  receivePermissionRequest(request: RequestPermissionRequest, signal?: AbortSignal): Promise<RequestPermissionResponse> {
    if (this.closedIntentionally || this.currentState === 'closed' || this.crashedError) {
      return Promise.resolve(cancelledPermissionResponse());
    }

    const tracked = this.trackedToolMeta.get(request.toolCall.toolCallId);
    const tool = request.toolCall;
    const title = tool.title || tracked?.title;
    const name = tool.name ?? tracked?.name;
    const kind = tool.kind ?? tracked?.kind;
    const locations = tool.locations ?? tracked?.locations;
    this.emitBus('permission:requested', {
      requestId: crypto.randomUUID(),
      courseId: this.courseId,
      ...(title || name ? { toolName: title || name } : {}),
    });

    const permissionHandler = this.options.permissionHandler;
    if (!permissionHandler) return Promise.resolve(cancelledPermissionResponse());

    const effectiveRequest: RequestPermissionRequest = {
      ...request,
      toolCall: {
        ...tool,
        ...(name !== undefined ? { name } : {}),
        ...(title !== undefined ? { title } : {}),
        ...(kind !== undefined ? { kind } : {}),
        ...(locations !== undefined ? { locations } : {}),
        ...(tool.rawInput == null && tracked?.rawInput !== undefined ? { rawInput: tracked.rawInput } : {}),
      },
    };

    const controller = new AbortController();
    let settleOuter!: (response: RequestPermissionResponse) => void;
    const outer = new Promise<RequestPermissionResponse>((resolve) => {
      settleOuter = resolve;
    });
    let finished = false;
    const entry: PendingPermission = {
      controller,
      settle: (response) => {
        if (finished) return;
        finished = true;
        cleanup();
        settleOuter(response);
      },
    };
    const finishCancelled = (): void => entry.settle(cancelledPermissionResponse());
    const cleanup = (): void => {
      this.pendingPermissions.delete(key);
      controller.abort();
      signal?.removeEventListener('abort', finishCancelled);
    };
    const key = crypto.randomUUID();
    this.pendingPermissions.set(key, entry);
    signal?.addEventListener('abort', finishCancelled, { once: true });
    if (signal?.aborted || controller.signal.aborted) {
      finishCancelled();
      return outer;
    }

    const handlerPromise = Promise.resolve().then(() =>
      permissionHandler(effectiveRequest, {
        courseId: this.courseId,
        signal: controller.signal,
        ...(this.options.mcpServers !== undefined ? { mcpServers: this.options.mcpServers } : {}),
        ...(tracked ? { trackedTool: tracked } : {}),
      }),
    );
    handlerPromise.then(
      (response) => {
        entry.settle(this.validatePermissionResponse(request, response));
      },
      (error: unknown) => {
        this.logger.warn('Permission handler failed; cancelling request', {
          error: redactText(error instanceof Error ? error.message : String(error)),
        });
        entry.settle(cancelledPermissionResponse());
      },
    );

    return outer;
  }

  /** Marks runtime dead after process/connection loss while keeping the session binding. */
  handleRuntimeClosed(reason?: unknown): void {
    if (this.closedIntentionally || this.currentState === 'closed' || this.crashedError) return;
    const crashError = reason instanceof GrindError
      ? reason
      : new GrindError('agent_crashed', 'ACP Agent 连接已断开，请重新连接', { cause: reason });

    this.crashedError = crashError;
    this.cancelPendingPermissions();
    for (const queued of this.queue.splice(0)) {
      this.rejectEntry(queued, crashError);
      this.emitRunErrorOnce(queued, crashError);
    }
    if (this.active) {
      const active = this.active;
      this.rejectEntry(active, crashError);
      this.emitRunErrorOnce(active, crashError);
      this.settleEntryFinished(active);
      this.active = null;
    }
    this.setState('error');
    try {
      this.options.onCrashed?.(this, crashError);
    } catch (error) {
      this.logger.warn('Crash callback failed', { error: error instanceof Error ? error.message : String(error) });
    }
  }

  private async executeEntry(entry: PromptEntry): Promise<void> {
    this.lastRunId = entry.runId;
    this.setState('prompting');
    this.emitBus('run:started', {
      courseId: this.courseId,
      runId: entry.runId,
      revision: entry.revision,
      kind: entry.kind,
    });

    const promptBlocks = this.initialPromptPrefix
      ? [{ type: 'text' as const, text: this.initialPromptPrefix }, ...entry.blocks]
      : [...entry.blocks];
    this.initialPromptPrefix = undefined;

    const rpc = this.agent.request(
      methods.agent.session.prompt,
      { sessionId: this.acpSessionId, prompt: promptBlocks },
      { cancellationSignal: entry.controller.signal },
    );
    rpc.catch(() => undefined);

    this.armIdleTimer(entry);
    if (this.options.promptTimeoutMs > 0) {
      entry.overallTimer = window.setTimeout(() => this.handlePromptTimeout(entry), this.options.promptTimeoutMs);
    }

    try {
      const response = await rpc;
      entry.rpcSettled = true;
      this.clearEntryTimers(entry);
      entry.removeExternalSignal();
      if (!entry.publicSettled) {
        entry.publicSettled = true;
        entry.resolvePublic(response);
      }
      if (!entry.outcomeEmitted) {
        entry.outcomeEmitted = true;
        this.emitBus('run:finished', {
          courseId: this.courseId,
          runId: entry.runId,
          revision: entry.revision,
          stopReason: response.stopReason,
        });
      }
      if (!this.closedIntentionally && !this.crashedError) this.setState('idle');
    } catch (error) {
      entry.rpcSettled = true;
      this.clearEntryTimers(entry);
      entry.removeExternalSignal();
      const cancelled = entry.cancelSent || this.closedIntentionally;
      const normalized = mapACPError(error, this.crashedError ? 'agent_crashed' : 'protocol');
      if (cancelled && !entry.publicSettled) {
        entry.publicSettled = true;
        entry.resolvePublic({ stopReason: 'cancelled' });
      } else if (!cancelled && !entry.publicSettled) {
        entry.publicSettled = true;
        entry.rejectPublic(normalized);
      }
      if (!cancelled) this.emitRunErrorOnce(entry, normalized);
      if (!this.closedIntentionally && !this.crashedError) this.setState('idle');
    } finally {
      this.settleEntryFinished(entry);
    }
  }

  private pump(): void {
    if (this.pumping) return;
    this.pumping = true;
    void this.drainQueue().finally(() => {
      this.pumping = false;
      if (this.queue.length > 0 && !this.closedIntentionally && !this.crashedError) this.pump();
    });
  }

  private async drainQueue(): Promise<void> {
    for (;;) {
      if (this.closedIntentionally || this.crashedError) {
        const error = this.crashedError ?? new GrindError('cancelled', '会话已关闭');
        for (const queued of this.queue.splice(0)) this.rejectEntry(queued, error);
        return;
      }
      const entry = this.queue.shift();
      if (!entry) return;
      if (entry.publicSettled || entry.controller.signal.aborted) {
        this.rejectEntry(entry, new GrindError('cancelled', '操作已取消'));
        continue;
      }
      this.active = entry;
      entry.started = true;
      try {
        await this.executeEntry(entry);
      } catch (error) {
        const normalized = mapACPError(error, 'internal');
        this.rejectEntry(entry, normalized);
      } finally {
        if (this.active === entry) this.active = null;
        this.settleEntryFinished(entry);
      }
    }
  }

  private handlePromptTimeout(entry: PromptEntry): void {
    if (entry.rpcSettled || entry.cancelSent) return;
    this.logger.warn('ACP prompt timed out; sending session/cancel', { courseId: this.courseId, runId: entry.runId });
    this.sendCancelForEntry(entry);
    if (!entry.publicSettled) {
      entry.publicSettled = true;
      const error = new GrindError('timeout', 'ACP prompt 超时无响应，已发送取消');
      entry.rejectPublic(error);
      if (!entry.outcomeEmitted) {
        entry.outcomeEmitted = true;
        this.emitBus('run:error', {
          courseId: this.courseId,
          runId: entry.runId,
          revision: entry.revision,
          error: { code: error.code, message: error.message },
        });
      }
    }
    this.armForceCloseTimer(entry);
  }

  private cancelCallerEntry(entry: PromptEntry): void {
    if (entry.rpcSettled || entry.publicSettled) return;
    if (!entry.started) {
      this.rejectEntry(entry, new GrindError('cancelled', '操作已取消'));
      return;
    }
    this.sendCancelForEntry(entry);
    entry.rejectPublic(new GrindError('cancelled', '操作已取消'));
    entry.publicSettled = true;
    if (!entry.outcomeEmitted) {
      entry.outcomeEmitted = true;
      this.emitBus('run:finished', {
        courseId: this.courseId,
        runId: entry.runId,
        revision: entry.revision,
        stopReason: 'cancelled',
      });
    }
    this.armForceCloseTimer(entry);
  }

  private emitRunErrorOnce(entry: PromptEntry, error: GrindError): void {
    if (entry.outcomeEmitted) return;
    entry.outcomeEmitted = true;
    this.emitBus('run:error', {
      courseId: this.courseId,
      runId: entry.runId,
      revision: entry.revision,
      error: { code: error.code, message: error.message },
    });
  }

  private sendCancelForEntry(entry: PromptEntry): void {
    if (!entry.cancelSent) {
      entry.cancelSent = true;
      void this.agent.notify(methods.agent.session.cancel, { sessionId: this.acpSessionId }).catch((error: unknown) => {
        this.logger.debug('session/cancel send failed', { error: error instanceof Error ? error.message : String(error) });
      });
    }
    entry.controller.abort();
    this.cancelPendingPermissions();
  }

  private armIdleTimer(entry: PromptEntry): void {
    if (this.options.promptIdleTimeoutMs <= 0 || entry.rpcSettled || entry.cancelSent) return;
    if (entry.idleTimer !== null) window.clearTimeout(entry.idleTimer);
    entry.idleTimer = window.setTimeout(() => this.handlePromptTimeout(entry), this.options.promptIdleTimeoutMs);
  }

  private armForceCloseTimer(entry: PromptEntry): void {
    if (entry.forceCloseTimer !== null || entry.rpcSettled) return;
    entry.forceCloseTimer = window.setTimeout(() => {
      if (!entry.rpcSettled && this.active === entry) void this.forceTerminateRuntime();
    }, this.options.cancelTimeoutMs);
  }

  private async forceTerminateRuntime(): Promise<void> {
    this.closedIntentionally = true;
    this.cancelQueuedEntries(new GrindError('cancelled', '会话运行时已终止'));
    try {
      await withDeadline(this.options.closeTransport(), 6_000, 'Force close timed out');
    } catch (error) {
      this.logger.warn('Force transport close failed', { error: error instanceof Error ? error.message : String(error) });
    }
    if (this.active) {
      this.rejectEntry(this.active, new GrindError('agent_crashed', 'ACP prompt 未能在取消后终止，运行时已关闭'));
      this.settleEntryFinished(this.active);
      this.active = null;
    }
    this.setState('closed');
    this.notifyClosedOnce();
  }

  private clearEntryTimers(entry: PromptEntry): void {
    if (entry.idleTimer !== null) window.clearTimeout(entry.idleTimer);
    if (entry.overallTimer !== null) window.clearTimeout(entry.overallTimer);
    if (entry.forceCloseTimer !== null) window.clearTimeout(entry.forceCloseTimer);
    entry.idleTimer = null;
    entry.overallTimer = null;
    entry.forceCloseTimer = null;
  }

  private settleEntryFinished(entry: PromptEntry | null): void {
    if (!entry || entry.finishedCalled) return;
    entry.finishedCalled = true;
    this.clearEntryTimers(entry);
    entry.removeExternalSignal();
    entry.finish();
  }

  private rejectEntry(entry: PromptEntry, error: GrindError): void {
    this.clearEntryTimers(entry);
    entry.removeExternalSignal();
    if (!entry.publicSettled) {
      entry.publicSettled = true;
      entry.rejectPublic(error);
    }
    this.settleEntryFinished(entry);
  }

  private cancelQueuedEntries(error: GrindError): void {
    for (const queued of this.queue.splice(0)) this.rejectEntry(queued, error);
  }

  private cancelPendingPermissions(): void {
    for (const pending of [...this.pendingPermissions.values()]) pending.settle(cancelledPermissionResponse());
    this.pendingPermissions.clear();
  }

  private validatePermissionResponse(
    request: RequestPermissionRequest,
    response: RequestPermissionResponse,
  ): RequestPermissionResponse {
    if (!response || typeof response !== 'object' || !response.outcome) return cancelledPermissionResponse();
    if (response.outcome.outcome === 'cancelled') return response;
    if (response.outcome.outcome === 'selected') {
      const optionId = response.outcome.optionId;
      const valid = request.options.some((option) => option.optionId === optionId);
      if (valid) return response;
    }
    return cancelledPermissionResponse();
  }

  private assertUsable(): void {
    if (this.closedIntentionally || this.currentState === 'closed') {
      throw new GrindError('agent_unavailable', 'ACP 会话已关闭');
    }
    if (this.crashedError || this.currentState === 'error') {
      throw this.crashedError ?? new GrindError('agent_crashed', 'ACP Agent 已崩溃');
    }
  }

  private emitLive(event: NormalizedACPEvent): void {
    for (const listener of [...this.listeners]) {
      try {
        listener(event);
      } catch (error) {
        this.logger.warn('Session update listener failed', { error: error instanceof Error ? error.message : String(error) });
      }
    }
    try {
      this.options.onUpdate?.(event, this);
    } catch (error) {
      this.logger.warn('Session onUpdate callback failed', { error: error instanceof Error ? error.message : String(error) });
    }
    this.emitBus('session:update', { courseId: this.courseId, runId: this.lastRunId, update: event.update });
  }

  private emitReplay(event: NormalizedACPEvent): void {
    try {
      this.options.onReplayUpdate?.(event, this);
    } catch (error) {
      this.logger.warn('Replay callback failed', { error: error instanceof Error ? error.message : String(error) });
    }
  }

  private setState(next: ACPSessionState): void {
    if (this.currentState === next) return;
    this.currentState = next;
    this.emitBus('agent:status-changed', { courseId: this.courseId, status: statusForState(next) });
  }

  private emitBus<K extends GrindEventName>(event: K, payload: GrindEventMap[K]): void {
    if (!this.events) return;
    try {
      this.events.emit(event, payload);
    } catch (error) {
      this.logger.warn('Event bus emit failed', { error: error instanceof Error ? error.message : String(error) });
    }
  }

  private notifyClosedOnce(): void {
    if (this.closedNotified) return;
    this.closedNotified = true;
    try {
      this.options.onClosed?.(this);
    } catch (error) {
      this.logger.warn('onClosed callback failed', { error: error instanceof Error ? error.message : String(error) });
    }
  }
}

function statusForState(state: ACPSessionState): AgentSessionStatus {
  switch (state) {
    case 'starting':
      return 'starting';
    case 'idle':
      return 'idle';
    case 'prompting':
      return 'running';
    case 'closed':
      return 'closed';
    case 'error':
      return 'crashed';
  }
}

function createDeferred<T>(): {
  promise: Promise<T>;
  resolve: (value: T) => void;
  reject: (reason: unknown) => void;
} {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}
