import type { SessionConfigOption } from '@agentclientprotocol/sdk';

import type { ACPSession, ModelSelection } from '@/contracts/agent';
import { GrindError } from '@/contracts/errors';
import { redactText } from '@/contracts/logger';

import { ModelUnavailableError, normalizeProviderError } from './errors';

export type ModelValueStyle = 'generic' | 'dsh';

export interface SelectChoiceInfo {
  readonly value: string;
  readonly name: string;
  readonly description?: string | undefined;
  readonly group?: string | undefined;
}

export interface SessionModelInfo extends SelectChoiceInfo {
  readonly modelId: string;
  readonly isCurrent: boolean;
}

export interface SessionEffortInfo extends SelectChoiceInfo {
  readonly isCurrent: boolean;
}

type SelectOption = Extract<SessionConfigOption, { type: 'select' }>;

function isSelectOption(option: SessionConfigOption): option is SelectOption {
  return option.type === 'select';
}

export function flattenSelectChoices(option: SelectOption): SelectChoiceInfo[] {
  const out: SelectChoiceInfo[] = [];
  for (const entry of option.options) {
    if ('options' in entry) {
      for (const child of entry.options) {
        out.push({
          value: child.value,
          name: child.name,
          ...(child.description != null ? { description: child.description } : {}),
          group: entry.group,
        });
      }
    } else {
      out.push({
        value: entry.value,
        name: entry.name,
        ...(entry.description != null ? { description: entry.description } : {}),
      });
    }
  }
  return out;
}

export function readSessionConfigOptions(session: ACPSession): readonly SessionConfigOption[] {
  const holder = session as ACPSession & { readonly configOptionList?: unknown };
  if (Array.isArray(holder.configOptionList)) return holder.configOptionList as readonly SessionConfigOption[];
  return [];
}

export function findModelSelectOption(
  options: readonly SessionConfigOption[],
  preferredConfigId?: string  ,
): SelectOption | undefined {
  if (preferredConfigId) {
    const byId = options.find((option): option is SelectOption => isSelectOption(option) && option.id === preferredConfigId);
    if (byId) return byId;
  }
  return options.find(
    (option): option is SelectOption => isSelectOption(option) && (option.category === 'model' || option.id === 'model'),
  );
}

export function findReasoningSelectOption(options: readonly SessionConfigOption[]): SelectOption | undefined {
  return options.find(
    (option): option is SelectOption =>
      isSelectOption(option) &&
      (option.category === 'thought_level' ||
        option.category === 'effort' ||
        option.id === 'reasoning_effort' ||
        option.id === 'thought_level' ||
        option.id === 'effort'),
  );
}

export function parseDshModelRoute(value: string): { readonly provider: string; readonly model: string } | null {
  const trimmed = value.trim();
  if (trimmed.startsWith('[')) {
    try {
      const parsed: unknown = JSON.parse(trimmed);
      if (Array.isArray(parsed) && parsed.length === 2 && typeof parsed[0] === 'string' && typeof parsed[1] === 'string') {
        return { provider: parsed[0], model: parsed[1] };
      }
    } catch {
      return null;
    }
    return null;
  }
  const slash = trimmed.indexOf('/');
  if (slash > 0 && slash < trimmed.length - 1) {
    return { provider: trimmed.slice(0, slash), model: trimmed.slice(slash + 1) };
  }
  return null;
}

export function resolveModelConfigValue(
  option: SelectOption | undefined,
  modelId: string,
  style: ModelValueStyle = 'generic',
  preferAccount = style === 'dsh' && !process.env.DEEPSEEK_API_KEY?.trim(),
): string {
  const requested = modelId.trim();
  if (!requested) return '';
  if (!option) return requested;
  const choices = flattenSelectChoices(option);
  if (choices.length === 0) return requested;

  const exactValue = choices.find((choice) => choice.value === requested);
  if (exactValue) return exactValue.value;
  const lower = requested.toLowerCase();
  const route = parseDshModelRoute(requested);
  // DSH frequently repeats the same model name under several provider groups.
  // Match the route before letting the first display name win.
  if (style === 'dsh' && !route) {
    const matches = choices.filter((choice) =>
      parseDshModelRoute(choice.value)?.model.toLowerCase() === lower || choice.name.toLowerCase() === lower,
    );
    const best = preferOfficialRoute(matches, preferAccount);
    if (best) return best.value;
  }
  const exactName = choices.find((choice) => choice.name === requested);
  if (exactName) return exactName.value;

  const caseInsensitive = choices.find(
    (choice) => choice.value.toLowerCase() === lower || choice.name.toLowerCase() === lower,
  );
  if (caseInsensitive) return caseInsensitive.value;

  if (route) {
    const routeMatches = choices.filter((choice) => {
      const parsed = parseDshModelRoute(choice.value);
      if (!parsed) return false;
      if (route.provider && route.provider !== parsed.provider && choice.group !== route.provider) return false;
      return parsed.model === route.model || parsed.model.toLowerCase() === route.model.toLowerCase();
    });
    const best = preferOfficialRoute(routeMatches, preferAccount);
    if (best) return best.value;
  }

  return requested;
}

function routeProvider(choice: SelectChoiceInfo): string | undefined {
  return parseDshModelRoute(choice.value)?.provider ?? choice.group;
}

function preferOfficialRoute(matches: readonly SelectChoiceInfo[], preferAccount: boolean): SelectChoiceInfo | undefined {
  if (preferAccount) {
    const account = matches.find((choice) => routeProvider(choice) === 'deepseek-account');
    if (account) return account;
  }
  return matches.find((choice) => routeProvider(choice) === 'deepseek-official') ?? matches[0];
}

/** Prefer the current model on the account route, then any offered account route. */
export function defaultAccountModel(session: ACPSession): string {
  const models = listSessionModels(session, 'dsh');
  const current = models.find((model) => model.isCurrent);
  const accounts = models.filter((model) => routeProvider(model) === 'deepseek-account');
  if (current && accounts.includes(current)) return '';
  return (accounts.find((model) => model.modelId === current?.modelId) ?? accounts[0])?.value ?? '';
}

export function resolveEffortConfigValue(
  option: SelectOption,
  requestedEffort: string,
): { readonly action: 'set'; readonly value: string } | { readonly action: 'skip' } | { readonly action: 'unsupported'; readonly available: readonly SelectChoiceInfo[] } {
  const choices = flattenSelectChoices(option);
  const requested = requestedEffort.trim();

  if (!requested || requested.toLowerCase() === 'default') {
    for (const value of ['', 'default', 'auto']) {
      const hit = choices.find((choice) => choice.value === value);
      if (hit) return { action: 'set', value: hit.value };
    }
    const named = choices.find((choice) => /^(provider\s+)?default$/i.test(choice.name.trim()));
    if (named) return { action: 'set', value: named.value };
    return { action: 'skip' };
  }

  const lower = requested.toLowerCase();
  const exact =
    choices.find((choice) => choice.value === requested) ??
    choices.find((choice) => choice.value.toLowerCase() === lower || choice.name.toLowerCase() === lower);
  if (exact) return { action: 'set', value: exact.value };

  if (lower === 'medium') {
    const alias = choices.find((choice) => choice.value.toLowerCase() === 'med' || choice.name.toLowerCase() === 'medium');
    if (alias) return { action: 'set', value: alias.value };
  }
  return { action: 'unsupported', available: choices };
}

export async function selectSessionModelAndEffort(
  session: ACPSession,
  selection: ModelSelection,
  style: ModelValueStyle = 'generic',
  backendLabel = 'Agent',
  preferAccount?: boolean,
): Promise<void> {
  let options = readSessionConfigOptions(session);
  const modelId = selection.modelId.trim();

  if (modelId) {
    const modelOption = findModelSelectOption(options, selection.configId);
    const configId = modelOption?.id ?? selection.configId ?? 'model';
    const value = resolveModelConfigValue(modelOption, modelId, style, preferAccount);
    try {
      options = await session.setConfigOption(configId, value);
    } catch (error) {
      const issue = normalizeProviderError(error, backendLabel);
      const backendCode = error && typeof error === 'object' && 'code' in error ? (error as { code?: unknown }).code : undefined;
      if (
        issue.code === 'not_found' ||
        issue.details?.providerIssue === 'model-unavailable' ||
        backendCode === -32602 ||
        (GrindError.is(error) && error.code === 'validation')
      ) {
        throw new ModelUnavailableError(
          `模型 ${modelId} 在当前 ${backendLabel} 后端不可用或已失效。${error instanceof Error ? ` (${redactText(error.message)})` : ''}`,
          modelId,
          { cause: error },
        );
      }
      throw issue;
    }
  }

  if (selection.thoughtLevel !== undefined && selection.thoughtLevel.trim().length > 0) {
    const effortOption = findReasoningSelectOption(options);
    if (!effortOption) {
      if (selection.thoughtLevel.trim().toLowerCase() === 'default') return;
      throw new GrindError('unsupported_capability', `${backendLabel} 当前模型未提供推理档位配置`);
    }
    const resolved = resolveEffortConfigValue(effortOption, selection.thoughtLevel);
    if (resolved.action === 'skip') return;
    if (resolved.action === 'unsupported') {
      const available = resolved.available.map((choice) => choice.value || choice.name).join(', ');
      throw new GrindError(
        'unsupported_capability',
        `${backendLabel} 当前模型不支持推理档位 ${selection.thoughtLevel}（可选: ${available || '无'}）`,
        { details: { thoughtLevel: selection.thoughtLevel, available } },
      );
    }
    try {
      await session.setConfigOption(effortOption.id, resolved.value);
    } catch (error) {
      throw normalizeProviderError(error, backendLabel);
    }
  }
}

export function modelInfoIdForChoice(choice: SelectChoiceInfo, style: ModelValueStyle): string {
  if (style === 'dsh') {
    const route = parseDshModelRoute(choice.value);
    if (route) return route.model;
  }
  return choice.value || choice.name;
}

export function listSessionModels(
  sessionOrOptions: ACPSession | readonly SessionConfigOption[],
  style: ModelValueStyle = 'generic',
): SessionModelInfo[] {
  const options = Array.isArray(sessionOrOptions)
    ? (sessionOrOptions as readonly SessionConfigOption[])
    : readSessionConfigOptions(sessionOrOptions as ACPSession);
  const option = findModelSelectOption(options);
  if (!option) return [];
  const choices = flattenSelectChoices(option);
  return choices.map((choice) => ({
    ...choice,
    modelId: modelInfoIdForChoice(choice, style),
    isCurrent: choice.value === option.currentValue,
  }));
}

export function listSessionReasoningEfforts(
  sessionOrOptions: ACPSession | readonly SessionConfigOption[],
): SessionEffortInfo[] {
  const options = Array.isArray(sessionOrOptions)
    ? (sessionOrOptions as readonly SessionConfigOption[])
    : readSessionConfigOptions(sessionOrOptions as ACPSession);
  const option = findReasoningSelectOption(options);
  if (!option) return [];
  return flattenSelectChoices(option).map((choice) => ({
    ...choice,
    isCurrent: choice.value === option.currentValue,
  }));
}

/** Matches a saved settings model string against a live model catalog (handles DSH tuple values and names). */
export function isModelInCatalog(
  configuredModel: string,
  models: readonly SessionModelInfo[],
  style: ModelValueStyle = 'generic',
): boolean {
  const requested = configuredModel.trim();
  if (!requested) return true;
  return models.some((entry) => {
    if (entry.value === requested || entry.name === requested || entry.modelId === requested) return true;
    if (entry.value.toLowerCase() === requested.toLowerCase() || entry.name.toLowerCase() === requested.toLowerCase()) return true;
    if (entry.modelId.toLowerCase() === requested.toLowerCase()) return true;
    const route = style === 'dsh' ? parseDshModelRoute(requested) : null;
    if (route) {
      const entryRoute = parseDshModelRoute(entry.value);
      return (entryRoute?.model.toLowerCase() === route.model.toLowerCase()) || entry.modelId.toLowerCase() === route.model.toLowerCase();
    }
    return false;
  });
}
