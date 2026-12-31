import {
  agent,
  type AgentApp,
  type AgentConnection,
  type AgentContext,
  type AnyMessage,
  type ClientApp,
  type ClientConnection,
  type ContentBlock,
  methods,
  type PromptRequest,
  PROTOCOL_VERSION,
  type SessionConfigOption,
  type SessionNotification,
  type SessionUpdate,
  type StopReason,
  type Stream,
} from '@agentclientprotocol/sdk';
import { RequestError } from '@agentclientprotocol/sdk';

export interface FakeCapabilityOverrides {
  readonly supportsResume: boolean;
  readonly supportsClose: boolean;
  readonly supportsLoad: boolean;
  readonly supportsList: boolean;
  readonly images: boolean;
  readonly mcpHttp: boolean;
  readonly configOptions: boolean;
  readonly systemPromptAppend: boolean;
}

export interface FakeACPAgentOptions {
  readonly protocolVersion?: number;
  readonly sessionIdPrefix?: string;
  readonly models?: readonly string[];
  readonly capabilities?: Partial<FakeCapabilityOverrides>;
  readonly onPrompt?: (context: FakePromptContext) => Promise<FakePromptResult> | FakePromptResult;
}

export interface FakePromptContext {
  readonly sessionId: string;
  readonly request: PromptRequest;
  readonly signal: AbortSignal;
  readonly client: AgentContext;
  emitUpdate(update: SessionUpdate): Promise<void>;
  emitText(text: string): Promise<void>;
  emitThought(text: string): Promise<void>;
}

export type FakePromptResult = StopReason | { readonly stopReason: StopReason };

export interface RecordedFakeSession {
  readonly sessionId: string;
  readonly cwd: string;
  readonly additionalDirectories: readonly string[];
  readonly mcpServers: import("@agentclientprotocol/sdk").NewSessionRequest["mcpServers"];
  readonly createdIndex: number;
}


interface ActiveFakeSession {
  readonly info: RecordedFakeSession;
  configOptions: SessionConfigOption[];
  activeController: AbortController | null;
  closed: boolean;
  cancelCount: number;
  resumed: boolean;
}

export class FakeACPAgent {
  readonly options: Required<Omit<FakeACPAgentOptions, 'capabilities' | 'onPrompt'>> & { capabilities: FakeCapabilityOverrides };
  private readonly onPromptHandler: FakeACPAgentOptions['onPrompt'];
  private readonly app: AgentApp;
  private readonly sessions = new Map<string, ActiveFakeSession>();
  private readonly connections = new Set<AgentConnection | ClientConnection>();
  private sessionCounter = 0;

  readonly initializeRequests: unknown[] = [];
  readonly promptRequests: PromptRequest[] = [];
  readonly cancelledSessionIds: string[] = [];
  readonly closedSessionIds: string[] = [];
  readonly resumedSessionIds: string[] = [];
  readonly loadedSessionIds: string[] = [];
  crashCount = 0;

  constructor(options: FakeACPAgentOptions = {}) {
    this.options = {
      protocolVersion: options.protocolVersion ?? PROTOCOL_VERSION,
      sessionIdPrefix: options.sessionIdPrefix ?? 'acp-native',
      models: options.models ?? ['fake-model-a', 'fake-model-b'],
      capabilities: {
        supportsResume: true,
        supportsClose: true,
        supportsLoad: false,
        supportsList: true,
        images: true,
        mcpHttp: true,
        configOptions: true,
        systemPromptAppend: false,
        ...options.capabilities,
      },
    };
    this.onPromptHandler = options.onPrompt;

    this.app = agent({ name: 'fake-acp-agent' })
      .onRequest(methods.agent.initialize, ({ params }) => {
        this.initializeRequests.push(structuredClone(params));
        return {
          protocolVersion: this.options.protocolVersion,
          agentCapabilities: {
            loadSession: this.options.capabilities.supportsLoad,
            promptCapabilities: {
              image: this.options.capabilities.images,
              audio: false,
              embeddedContext: true,
            },
            mcpCapabilities: { http: this.options.capabilities.mcpHttp, sse: false },
            sessionCapabilities: {
              ...(this.options.capabilities.supportsList ? { list: {} } : {}),
              ...(this.options.capabilities.supportsResume ? { resume: {} } : {}),
              ...(this.options.capabilities.supportsClose ? { close: {} } : {}),
            },
          },
          authMethods: [],
        };
      })
      .onRequest(methods.agent.session.new, ({ params }) => {
        const sessionId = `${this.options.sessionIdPrefix}-${String(++this.sessionCounter)}`;
        const info: RecordedFakeSession = {
          sessionId,
          cwd: params.cwd,
          additionalDirectories: [...(params.additionalDirectories ?? [])],
          mcpServers: structuredClone(params.mcpServers),
          createdIndex: this.sessionCounter,
        };
        const entry: ActiveFakeSession = {
          info,
          configOptions: this.options.capabilities.configOptions ? buildModelOptions(this.options.models) : [],
          activeController: null,
          closed: false,
          cancelCount: 0,
          resumed: false,
        };
        this.sessions.set(sessionId, entry);
        return { sessionId, configOptions: entry.configOptions.length ? entry.configOptions : null };
      })
      .onRequest(methods.agent.session.load, ({ params }) => {
        if (!this.options.capabilities.supportsLoad) throw RequestError.methodNotFound(methods.agent.session.load);
        const entry = this.sessions.get(params.sessionId);
        if (!entry || entry.closed) throw RequestError.resourceNotFound(params.sessionId);
        this.loadedSessionIds.push(params.sessionId);
        return {};
      })
      .onRequest(methods.agent.session.list, () => {
        if (!this.options.capabilities.supportsList) throw RequestError.methodNotFound(methods.agent.session.list);
        return {
          sessions: [...this.sessions.values()]
            .filter((entry) => !entry.closed)
            .map((entry) => ({ sessionId: entry.info.sessionId, cwd: entry.info.cwd, updatedAt: new Date().toISOString() })),
        };
      })
      .onRequest(methods.agent.session.prompt, async ({ params, client }) => this.handlePrompt(params, client))
      .onNotification(methods.agent.session.cancel, ({ params }) => {
        const entry = this.sessions.get(params.sessionId);
        if (!entry) return;
        entry.cancelCount += 1;
        this.cancelledSessionIds.push(params.sessionId);
        entry.activeController?.abort();
      })
      .onRequest(methods.agent.session.resume, ({ params }) => {
        if (!this.options.capabilities.supportsResume) throw RequestError.methodNotFound(methods.agent.session.resume);
        const entry = this.sessions.get(params.sessionId);
        if (!entry || entry.closed) throw RequestError.resourceNotFound(params.sessionId);
        entry.resumed = true;
        this.resumedSessionIds.push(params.sessionId);
        return {};
      })
      .onRequest(methods.agent.session.close, ({ params }) => {
        if (!this.options.capabilities.supportsClose) throw RequestError.methodNotFound(methods.agent.session.close);
        const entry = this.sessions.get(params.sessionId);
        if (!entry) throw RequestError.resourceNotFound(params.sessionId);
        entry.closed = true;
        entry.activeController?.abort();
        this.closedSessionIds.push(params.sessionId);
        return {};
      })
      .onRequest(methods.agent.session.setConfigOption, ({ params }) => {
        const entry = this.sessions.get(params.sessionId);
        if (!entry) throw RequestError.resourceNotFound(params.sessionId);
        const index = entry.configOptions.findIndex((option) => option.id === params.configId);
        if (index === -1) throw RequestError.invalidParams(undefined, `Unknown configId: ${params.configId}`);
        const current = entry.configOptions[index];
        if (current && current.type === 'select' && typeof params.value === 'string') {
          entry.configOptions[index] = { ...current, currentValue: params.value };
        }
        return { configOptions: [...entry.configOptions] };
      });
  }

  getAgentApp(): AgentApp {
    return this.app;
  }

  connectStream(stream: Stream): AgentConnection {
    const connection = this.app.connect(stream);
    this.connections.add(connection);
    void connection.closed.then(() => this.connections.delete(connection));
    return connection;
  }

  connectClient(clientApp: ClientApp): ClientConnection {
    const connection = clientApp.connect(this.app);
    this.connections.add(connection);
    void connection.closed.then(() => this.connections.delete(connection));
    return connection;
  }

  getSession(sessionId: string): RecordedFakeSession | undefined {
    return this.sessions.get(sessionId)?.info;
  }

  listSessions(): readonly RecordedFakeSession[] {
    return [...this.sessions.values()].map((entry) => entry.info);
  }

  isSessionClosed(sessionId: string): boolean {
    return this.sessions.get(sessionId)?.closed ?? false;
  }

  getConfigOptions(sessionId: string): readonly SessionConfigOption[] {
    return this.sessions.get(sessionId)?.configOptions ?? [];
  }

  activePromptCount(): number {
    let count = 0;
    for (const session of this.sessions.values()) if (session.activeController !== null) count += 1;
    return count;
  }

  simulateCrash(): void {
    this.crashCount += 1;
    for (const session of this.sessions.values()) session.activeController?.abort();
    for (const connection of [...this.connections]) connection.close(new Error('Fake ACP agent process exited'));
    this.connections.clear();
  }

  dispose(): void {
    this.simulateCrash();
    this.sessions.clear();
  }

  private async handlePrompt(params: PromptRequest, client: AgentContext): Promise<{ stopReason: StopReason }> {
    this.promptRequests.push(structuredClone(params));
    const entry = this.sessions.get(params.sessionId);
    if (!entry) throw RequestError.resourceNotFound(params.sessionId);
    if (entry.closed) throw RequestError.invalidRequest(`Session ${params.sessionId} is closed`);
    if (entry.activeController) throw RequestError.invalidRequest(`Session ${params.sessionId} already has an active prompt`);

    const controller = new AbortController();
    entry.activeController = controller;
    const context: FakePromptContext = {
      sessionId: params.sessionId,
      request: params,
      signal: controller.signal,
      client,
      emitUpdate: (update) =>
        client.notify('session/update', { sessionId: params.sessionId, update } as SessionNotification),
      emitText: (text) =>
        client.notify('session/update', {
          sessionId: params.sessionId,
          update: { sessionUpdate: 'agent_message_chunk', content: { type: 'text', text } },
        }),
      emitThought: (text) =>
        client.notify('session/update', {
          sessionId: params.sessionId,
          update: { sessionUpdate: 'agent_thought_chunk', content: { type: 'text', text } },
        }),
    };

    try {
      const rawResult = this.onPromptHandler
        ? await this.onPromptHandler(context)
        : await defaultPromptBehavior(context);
      if (controller.signal.aborted) return { stopReason: 'cancelled' };
      const stopReason = typeof rawResult === 'string' ? rawResult : rawResult.stopReason;
      return { stopReason: stopReason ?? 'end_turn' };
    } finally {
      if (entry.activeController === controller) entry.activeController = null;
    }
  }
}

async function defaultPromptBehavior(context: FakePromptContext): Promise<FakePromptResult> {
  await context.emitText(`fake reply to ${promptTextOf(context.request.prompt)}`);
  return 'end_turn';
}

export function promptTextOf(blocks: readonly ContentBlock[]): string {
  return blocks
    .filter((block) => block.type === 'text')
    .map((block) => (block.type === 'text' ? block.text : ''))
    .join('\n');
}

function buildModelOptions(models: readonly string[]): SessionConfigOption[] {
  const [first, ...rest] = models;
  if (!first) return [];
  const current = first;
  return [
    {
      id: 'model',
      name: 'Model',
      category: 'model',
      type: 'select',
      currentValue: current,
      options: [current, ...rest].map((value) => ({ value, name: value })),
    },
  ];
}

class AsyncMessageQueue {
  private readonly buffer: AnyMessage[] = [];
  private wakeup: (() => void) | null = null;
  private closed = false;
  onCancel?: () => void;

  readonly readable: ReadableStream<AnyMessage>;

  constructor() {
    this.readable = new ReadableStream<AnyMessage>({
      pull: async (controller) => {
        while (this.buffer.length === 0 && !this.closed) {
          await new Promise<void>((resolve) => {
            this.wakeup = resolve;
          });
        }
        const next = this.buffer.shift();
        if (next !== undefined) {
          controller.enqueue(next);
        } else {
          controller.close();
        }
      },
      cancel: () => {
        this.closed = true;
        this.wakeup?.();
        this.onCancel?.();
      },
    });
  }

  push(message: AnyMessage): void {
    if (this.closed) return;
    this.buffer.push(message);
    const wake = this.wakeup;
    this.wakeup = null;
    wake?.();
  }

  close(): void {
    this.closed = true;
    const wake = this.wakeup;
    this.wakeup = null;
    wake?.();
  }
}

export function createStreamPair(): readonly [Stream, Stream] {
  const aToB = new AsyncMessageQueue();
  const bToA = new AsyncMessageQueue();
  const makeStream = (incoming: AsyncMessageQueue, outgoing: AsyncMessageQueue): Stream => ({
    readable: incoming.readable,
    writable: new WritableStream<AnyMessage>({
      write: (message) => outgoing.push(message),
      close: () => outgoing.close(),
      abort: () => outgoing.close(),
    }),
  });
  aToB.onCancel = () => bToA.close();
  bToA.onCancel = () => aToB.close();
  return [makeStream(aToB, bToA), makeStream(bToA, aToB)] as const;
}
