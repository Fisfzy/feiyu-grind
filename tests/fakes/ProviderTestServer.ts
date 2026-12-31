import { chmodSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import {
  agent,
  type AgentApp,
  type AgentConnection,
  methods,
  type NewSessionRequest,
  type PromptRequest,
  PROTOCOL_VERSION,
  RequestError,
  type SessionConfigOption,
  type Stream,
} from '@agentclientprotocol/sdk';

import { createStreamPair } from './FakeACPAgent';

export function createFakeExecutable(dir: string, name: string, versionText = 'fake-cli 1.0.0'): string {
  const filePath = join(dir, name);
  writeFileSync(filePath, `#!/bin/sh\nif [ "$1" = "--version" ]; then\n  echo "${versionText}"\n  exit 0\nfi\nexit 0\n`, { mode: 0o755 });
  chmodSync(filePath, 0o755);
  return filePath;
}

export interface CustomAcpServerOptions {
  readonly groupedDshModels?: boolean;
  readonly flatModels?: readonly string[];
  readonly reasoningValues?: readonly string[];
  readonly includeProviderDefaultEffort?: boolean;
  readonly supportsResume?: boolean;
  readonly supportsLoad?: boolean;
  readonly supportsClose?: boolean;
  readonly supportsList?: boolean;
  readonly mcpHttp?: boolean;
  readonly images?: boolean;
  readonly initMeta?: Record<string, unknown>;
  readonly supportsSystemPrompt?: boolean;
  readonly systemPromptWithOverride?: boolean;
  readonly supportsOptions?: boolean;
  readonly failNewMessage?: string | null;
  readonly failNewCode?: number;
  readonly failResume?: boolean;
}

interface StoredTestSession {
  readonly sessionId: string;
  configOptions: SessionConfigOption[];
  closed: boolean;
  cwd: string;
}

export class CustomAcpServer {
  readonly app: AgentApp;
  readonly sessions = new Map<string, StoredTestSession>();
  readonly sessionNewRequests: NewSessionRequest[] = [];
  readonly promptRequests: PromptRequest[] = [];
  readonly resumedIds: string[] = [];
  readonly loadedIds: string[] = [];
  readonly closedIds: string[] = [];
  readonly setConfigCalls: Array<{ readonly configId: string; readonly value: string | boolean }> = [];
  private counter = 0;
  private readonly connections = new Set<AgentConnection>();

  constructor(private readonly options: CustomAcpServerOptions = {}) {
    this.app = this.buildApp(options);
  }

  connectStream(stream: Stream): AgentConnection {
    const connection = this.app.connect(stream);
    this.connections.add(connection);
    void connection.closed.then(() => this.connections.delete(connection));
    return connection;
  }

  closeAll(): void {
    for (const connection of [...this.connections]) connection.close(new Error('test server closed'));
    this.connections.clear();
  }

  transportFactory() {
    return () => {
      const [clientStream, agentStream] = createStreamPair();
      const connection = this.connectStream(agentStream);
      let closed = false;
      return {
        stream: clientStream,
        close: async () => {
          if (closed) return;
          closed = true;
          connection.close(new Error('client transport closed'));
        },
        onClose: (listener: (error?: unknown) => void) => {
          let active = true;
          void connection.closed.then(() => {
            if (active) listener(new Error('server connection closed'));
          });
          return () => {
            active = false;
          };
        },
      };
    };
  }

  makeSessionOptions(): SessionConfigOption[] {
    if (this.options.groupedDshModels) {
      const models: SessionConfigOption = {
        id: 'model',
        name: 'Model',
        category: 'model',
        type: 'select',
        currentValue: '["deepseek-official","deepseek-v4-flash"]',
        options: [
          {
            group: 'deepseek-official',
            name: 'DeepSeek API',
            options: [{ value: '["deepseek-official","deepseek-v4-flash"]', name: 'deepseek-v4-flash' }],
          },
          {
            group: 'deepseek-account',
            name: 'DeepSeek Account',
            options: [
              { value: '["deepseek-account","deepseek-flash"]', name: 'DeepSeek-V4.1-Flash' },
              { value: '["deepseek-account","deepseek-v4-pro"]', name: 'DeepSeek-V4-Pro' },
            ],
          },
        ],
      };
      return [models, this.buildReasoningOption()];
    }
    const flat = this.options.flatModels ?? ['model-a', 'model-b'];
    const options: SessionConfigOption[] = [];
    if (flat.length > 0) {
      options.push({
        id: 'model',
        name: 'Model',
        category: 'model',
        type: 'select',
        currentValue: flat[0] ?? '',
        options: flat.map((value) => ({ value, name: value })),
      });
    }
    options.push(this.buildReasoningOption());
    return options;
  }

  nextSessionId(): string {
    this.counter += 1;
    return `srv-session-${String(this.counter)}`;
  }

  private buildReasoningOption(): SessionConfigOption {
    const values = this.options.reasoningValues ?? ['low', 'medium', 'high'];
    const choices = [
      ...(this.options.includeProviderDefaultEffort ? [{ value: '', name: 'Provider default' }] : []),
      ...values.map((value) => ({ value, name: value })),
    ];
    return {
      id: 'reasoning_effort',
      name: 'Reasoning effort',
      category: 'thought_level',
      type: 'select',
      currentValue: values[0] ?? '',
      options: choices,
    };
  }

  private buildApp(options: CustomAcpServerOptions): AgentApp {
    const selectValues = (option: SessionConfigOption | undefined): string[] => {
      if (!option || option.type !== 'select') return [];
      const out: string[] = [];
      for (const item of option.options) {
        if ('options' in item) out.push(...item.options.map((c) => c.value));
        else out.push(item.value);
      }
      return out;
    };
    const extraSessionCaps: Record<string, unknown> = {
      ...(options.supportsSystemPrompt ? { systemPrompt: options.systemPromptWithOverride ? { mode: { override: {} } } : {} } : {}),
      ...(options.supportsOptions !== false ? { options: {} } : {}),
    };

    return agent({ name: 'provider-test-server' })
      .onRequest(methods.agent.initialize, () => ({
        protocolVersion: PROTOCOL_VERSION,
        agentInfo: { name: 'provider-test-server', version: '1.0.0' },
        agentCapabilities: {
          loadSession: options.supportsLoad === true,
          mcpCapabilities: { http: options.mcpHttp ?? true, sse: false },
          promptCapabilities: { image: options.images ?? false, audio: false, embeddedContext: false },
          sessionCapabilities: {
            ...(options.supportsList !== false ? { list: {} } : {}),
            ...(options.supportsResume !== false ? { resume: {} } : {}),
            ...(options.supportsClose !== false ? { close: {} } : {}),
            ...extraSessionCaps,
          },
          ...(options.initMeta ? { _meta: options.initMeta } : {}),
        },
        authMethods: [],
      }))
      .onRequest(methods.agent.session.new, ({ params }) => {
        this.sessionNewRequests.push(structuredClone(params));
        if (options.failNewMessage) {
          throw new RequestError(options.failNewCode ?? -32603, options.failNewMessage);
        }
        const sessionId = this.nextSessionId();
        const configOptions = this.makeSessionOptions();
        this.sessions.set(sessionId, { sessionId, configOptions, closed: false, cwd: params.cwd });
        return { sessionId, configOptions };
      })
      .onRequest(methods.agent.session.resume, ({ params }) => {
        if (options.supportsResume === false || options.failResume) throw RequestError.methodNotFound('session/resume');
        const existing = this.sessions.get(params.sessionId);
        if (!existing || existing.closed) throw RequestError.resourceNotFound(params.sessionId);
        this.resumedIds.push(params.sessionId);
        return { configOptions: existing.configOptions };
      })
      .onRequest(methods.agent.session.load, ({ params }) => {
        if (!options.supportsLoad) throw RequestError.methodNotFound('session/load');
        const existing = this.sessions.get(params.sessionId);
        if (!existing || existing.closed) throw RequestError.resourceNotFound(params.sessionId);
        this.loadedIds.push(params.sessionId);
        return { configOptions: existing.configOptions };
      })
      .onRequest(methods.agent.session.close, ({ params }) => {
        const existing = this.sessions.get(params.sessionId);
        if (existing) existing.closed = true;
        this.closedIds.push(params.sessionId);
        return {};
      })
      .onRequest(methods.agent.session.setConfigOption, ({ params }) => {
        const entry = this.sessions.get(params.sessionId);
        if (!entry) throw RequestError.resourceNotFound(params.sessionId);
        this.setConfigCalls.push({ configId: params.configId, value: params.value });
        const index = entry.configOptions.findIndex((o) => o.id === params.configId);
        if (index === -1) throw RequestError.invalidParams(undefined, `unknown config option: ${params.configId}`);
        const target = entry.configOptions[index];
        const allowed = selectValues(target);
        if (target?.type === 'select' && typeof params.value === 'string' && !allowed.includes(params.value)) {
          const isReasoning = target.category === 'thought_level' || target.id === 'reasoning_effort';
          throw RequestError.invalidParams(undefined, `${isReasoning ? 'unknown reasoning effort' : 'unknown model option'}: ${params.value}`);
        }
        if (target && target.type === 'select' && typeof params.value === 'string') {
          entry.configOptions[index] = { ...target, currentValue: params.value };
        }
        return { configOptions: entry.configOptions };
      })
      .onRequest(methods.agent.session.prompt, ({ params }) => {
        this.promptRequests.push(structuredClone(params));
        return { stopReason: 'end_turn' as const };
      });
  }
}
