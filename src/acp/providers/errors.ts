import { RequestError } from '@agentclientprotocol/sdk';

import { GrindError } from '@/contracts/errors';
import { redactText } from '@/contracts/logger';

export type ProviderIssueKind = 'unavailable' | 'unauthenticated' | 'model-unavailable';

const MODEL_MESSAGE_PATTERN =
  /unknown model|model\s+(?:option\s+)?(?:is\s+)?(?:not\s+found|not\s+available|unavailable|does\s+not\s+exist|invalid|unsupported)|invalid\s+model|unsupported\s+model|model_not_found|model_not_supported|unknown\s+model\s+option|所选模型|模型不存在|模型不可用|模型已失效/i;
const AUTH_MESSAGE_PATTERN =
  /\b401\b|unauthorized|unauthenticated|authentication\s+(?:failed|required|error)|invalid\s+(?:api\s+key|token)|invalid_api_key|not\s+logged\s+in|login\s+required|please\s+log\s*in|please\s+run\s+\S*login|no\s+api\s+key|missing\s+(?:an?\s+)?api\s*key|token\s+(?:expired|revoked)|authentication_required|未登录|登录已过期|请先登录|密钥无效/i;
const UNAVAILABLE_MESSAGE_PATTERN =
  /ENOENT|ENOTDIR|EACCES|command\s+not\s+found|not\s+found\s+in\s+PATH|无法启动|找不到.*(?:CLI|命令|适配器)|未检测到.*(?:CLI|适配器)|后端不可用/i;

function extractErrorText(error: unknown, depth = 0): string {
  if (depth > 3 || error === null || error === undefined) return '';
  if (typeof error === 'string') return error;
  if (error instanceof Error) {
    const withData = error as Error & { data?: unknown; stderr?: unknown };
    const parts = [error.message, extractErrorText(withData.data, depth + 1)];
    if (typeof withData.stderr === 'string') parts.push(withData.stderr);
    if (error.cause !== undefined) parts.push(extractErrorText(error.cause, depth + 1));
    return parts.filter(Boolean).join('\n');
  }
  if (typeof error === 'object') {
    const record = error as Record<string, unknown>;
    const parts: string[] = [];
    for (const key of ['message', 'data', 'stderr', 'error']) {
      const value = record[key];
      if (typeof value === 'string') parts.push(value);
      else if (value && typeof value === 'object') parts.push(extractErrorText(value, depth + 1));
    }
    return parts.join('\n');
  }
  return '';
}

export function classifyProviderIssue(error: unknown): ProviderIssueKind | null {
  if (error instanceof RequestError && error.code === -32000) return 'unauthenticated';
  if (GrindError.is(error)) {
    const tagged = error.details?.providerIssue;
    if (tagged === 'unavailable' || tagged === 'unauthenticated' || tagged === 'model-unavailable') return tagged;
  }

  const text = extractErrorText(error);
  if (MODEL_MESSAGE_PATTERN.test(text)) return 'model-unavailable';
  if (AUTH_MESSAGE_PATTERN.test(text)) return 'unauthenticated';

  if (GrindError.is(error)) {
    if (error.code === 'agent_unavailable' || error.code === 'service_unavailable') return 'unavailable';
    if (error.code === 'unauthorized') return 'unauthenticated';
    if (error.code === 'not_found') {
      const optionId = error.details?.configId;
      if (typeof optionId === 'string' && /model/i.test(optionId)) return 'model-unavailable';
    }
  }

  if (error instanceof RequestError && error.code === -32602 && MODEL_MESSAGE_PATTERN.test(text)) {
    return 'model-unavailable';
  }
  if (UNAVAILABLE_MESSAGE_PATTERN.test(text)) return 'unavailable';
  return null;
}

export interface ProviderErrorOptions {
  readonly cause?: unknown;
  readonly details?: Readonly<Record<string, unknown>>;
}

export class BackendUnavailableError extends GrindError {
  constructor(message: string, options: ProviderErrorOptions = {}) {
    super('agent_unavailable', redactText(message), {
      ...(options.cause !== undefined ? { cause: options.cause } : {}),
      details: { ...options.details, providerIssue: 'unavailable' },
    });
    this.name = 'BackendUnavailableError';
  }
}

export class AgentUnauthenticatedError extends GrindError {
  constructor(message: string, options: ProviderErrorOptions = {}) {
    super('unauthorized', redactText(message), {
      ...(options.cause !== undefined ? { cause: options.cause } : {}),
      details: { ...options.details, providerIssue: 'unauthenticated' },
    });
    this.name = 'AgentUnauthenticatedError';
  }
}

export class ModelUnavailableError extends GrindError {
  readonly modelId: string | undefined;

  constructor(message: string, modelId?: string, options: ProviderErrorOptions = {}) {
    super('not_found', redactText(message), {
      ...(options.cause !== undefined ? { cause: options.cause } : {}),
      details: {
        ...options.details,
        providerIssue: 'model-unavailable',
        ...(modelId !== undefined ? { modelId } : {}),
      },
    });
    this.name = 'ModelUnavailableError';
    this.modelId = modelId;
  }
}

export function normalizeProviderError(
  error: unknown,
  backendName: string,
  locale: 'zh' | 'en' = 'zh',
): GrindError {
  if (GrindError.is(error) && typeof error.details?.providerIssue === 'string') return error;
  const issue = classifyProviderIssue(error);
  const rawMessage = redactText(error instanceof Error ? error.message : typeof error === 'string' ? error : '');
  if (issue === 'unavailable') {
    return new BackendUnavailableError(
      rawMessage || (locale === 'zh' ? `${backendName} 后端不可用，请检查 CLI 路径。` : `${backendName} backend is unavailable. Check the CLI path.`),
      { cause: error },
    );
  }
  if (issue === 'unauthenticated') {
    return new AgentUnauthenticatedError(
      locale === 'zh'
        ? `${backendName} 未登录或密钥无效，请完成登录或在设置中配置 API Key。`
        : `${backendName} is not signed in or the API key is invalid. Sign in or set an API key in settings.`,
      { cause: error },
    );
  }
  if (issue === 'model-unavailable') {
    return new ModelUnavailableError(
      locale === 'zh'
        ? `${backendName} 所选模型不可用或已失效，请重新选择模型。${rawMessage ? ` (${rawMessage})` : ''}`
        : `${backendName} model is unavailable or no longer supported. Choose another model.${rawMessage ? ` (${rawMessage})` : ''}`,
      undefined,
      { cause: error },
    );
  }
  return error instanceof GrindError ? error : new GrindError('protocol', rawMessage || 'ACP request failed', { cause: error });
}
