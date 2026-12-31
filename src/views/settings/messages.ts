import type { GrindLocale } from '../../contracts/settings';

export interface SettingsText {
  readonly backendLabel: string;
  readonly backendDesc: string;
  readonly cliPathLabel: string;
  readonly cliPathDesc: string;
  readonly cliPathPlaceholder: string;
  readonly autoDetected: string;
  readonly autoNotDetected: string;
  readonly customCommandLabel: string;
  readonly customCommandDesc: string;
  readonly customCommandPlaceholder: string;
  readonly customArgsLabel: string;
  readonly customArgsDesc: string;
  readonly probeConnection: string;
  readonly probeDeep: string;
  readonly probing: string;
  readonly secretConfigured: string;
  readonly secretNotConfigured: string;
  readonly secretPlaceholderSet: string;
  readonly secretPlaceholderEmpty: string;
  readonly saveSecret: string;
  readonly clearSecret: string;
  readonly secretSavedHint: string;
  readonly secretClearedHint: string;
  readonly secretDesc: string;
  readonly modelLabel: string;
  readonly modelDesc: string;
  readonly modelPlaceholder: string;
  readonly modelDefault: string;
  readonly refreshModels: string;
  readonly effortLabel: string;
  readonly effortDesc: string;
  readonly effortDefault: string;
  readonly effortLow: string;
  readonly effortMedium: string;
  readonly effortHigh: string;
  readonly effortDiscovered: string;
  readonly capabilitiesTitle: string;
  readonly capSupported: string;
  readonly capUnsupported: string;
  readonly capUnknown: string;
  readonly workspaceRule: string;
  readonly unverifiedMessage: string;
  readonly unverifiedHint: string;
  readonly checkingMessage: string;
  readonly invalidModelMessage: string;
  readonly invalidModelHint: string;
  readonly operationFailed: string;
}

export const AGENT_SETTINGS_TEXT: Record<GrindLocale, SettingsText> = {
  zh: {
    backendLabel: 'Agent 后端',
    backendDesc: '选择授课使用的 ACP Agent 后端（不会自动安装 CLI）',
    cliPathLabel: 'CLI 路径',
    cliPathDesc: '留空自动搜索 PATH 与常见用户 bin 目录；路径含引号或 ~ 会自动清理',
    cliPathPlaceholder: '自动检测路径',
    autoDetected: '已检测到：{path}',
    autoNotDetected: '未自动检测到可执行文件，可填写绝对路径',
    customCommandLabel: '自定义启动命令',
    customCommandDesc: '自定义 ACP 适配器可执行文件绝对路径或 PATH 中的命令名',
    customCommandPlaceholder: '/absolute/path/to/agent-acp',
    customArgsLabel: '自定义参数',
    customArgsDesc: '每行一个参数，不经过 shell 拼接',
    probeConnection: '检测连接',
    probeDeep: '检测并验证模型',
    probing: '正在检测后端连接…',
    secretConfigured: '已在 SecretStorage 保存密钥（不会写入设置文件）',
    secretNotConfigured: '未在 SecretStorage 配置密钥；如后端已有本机登录态可直接使用',
    secretPlaceholderSet: '已配置，输入新密钥以覆盖',
    secretPlaceholderEmpty: '粘贴 API Key 后点击保存',
    saveSecret: '保存密钥',
    clearSecret: '清除密钥',
    secretSavedHint: '密钥已保存到 Obsidian SecretStorage。',
    secretClearedHint: '密钥已清除。',
    secretDesc: '密钥仅存于 Obsidian SecretStorage；后端 CLI 本身已登录时密钥可留空',
    modelLabel: '模型',
    modelDesc: '留空使用后端默认模型；切换模型后可重新检测以查看该模型支持的推理档位',
    modelPlaceholder: 'Agent 默认模型',
    modelDefault: '默认模型（由 Agent 决定）',
    refreshModels: '刷新模型列表',
    effortLabel: '推理档位',
    effortDesc: '传给支持该配置的后端；可选档位以当前模型实际上报为准',
    effortDefault: '默认（跟随后端）',
    effortLow: '低 (low)',
    effortMedium: '中 (medium)',
    effortHigh: '高 (high)',
    effortDiscovered: '当前模型上报档位：{levels}',
    capabilitiesTitle: '后端能力矩阵（ACP initialize 协商结果）',
    capSupported: '支持',
    capUnsupported: '不支持',
    capUnknown: '未检测',
    workspaceRule: 'Agent 工作目录为 {root}/workspaces/<courseId>，课程专用目录不会指向整个 Vault 根目录。',
    unverifiedMessage: 'CLI 已找到，尚未验证 ACP 连接',
    unverifiedHint: '点击“检测连接”验证 ACP v1 握手，或点击“检测并验证模型”创建临时会话验证模型与登录状态。',
    checkingMessage: '正在连接后端，请稍候…',
    invalidModelMessage: '配置的模型当前不可用或已失效：{model}',
    invalidModelHint: '请从模型下拉列表中选择当前可用模型，或留空使用后端默认模型。',
    operationFailed: '操作失败：{message}',
  },
  en: {
    backendLabel: 'Agent backend',
    backendDesc: 'ACP agent backend used for teaching (never auto-installs CLIs)',
    cliPathLabel: 'CLI path',
    cliPathDesc: 'Leave blank to search PATH and common user bin folders; ~ and surrounding quotes are handled',
    cliPathPlaceholder: 'Auto-detected path',
    autoDetected: 'Detected: {path}',
    autoNotDetected: 'No executable auto-detected; enter an absolute path',
    customCommandLabel: 'Custom launch command',
    customCommandDesc: 'Absolute path or PATH command name of the custom ACP adapter',
    customCommandPlaceholder: '/absolute/path/to/agent-acp',
    customArgsLabel: 'Custom arguments',
    customArgsDesc: 'One argument per line, passed without a shell',
    probeConnection: 'Test connection',
    probeDeep: 'Test and verify model',
    probing: 'Checking backend connection…',
    secretConfigured: 'Key saved in SecretStorage (never written to settings data)',
    secretNotConfigured: 'No key in SecretStorage; local CLI sign-in can be used if already authenticated',
    secretPlaceholderSet: 'Configured; paste a new key to replace',
    secretPlaceholderEmpty: 'Paste an API key and click Save',
    saveSecret: 'Save key',
    clearSecret: 'Clear key',
    secretSavedHint: 'Key saved into Obsidian SecretStorage.',
    secretClearedHint: 'Key cleared.',
    secretDesc: 'Stored only in Obsidian SecretStorage; optional when the backend CLI is already signed in',
    modelLabel: 'Model',
    modelDesc: 'Blank uses the backend default model. Re-run the check after switching models to refresh effort levels.',
    modelPlaceholder: 'Agent default model',
    modelDefault: 'Default model (agent decides)',
    refreshModels: 'Refresh model list',
    effortLabel: 'Reasoning effort',
    effortDesc: 'Passed to backends that advertise it; actual supported levels depend on the selected model',
    effortDefault: 'Default (backend default)',
    effortLow: 'Low',
    effortMedium: 'Medium',
    effortHigh: 'High',
    effortDiscovered: 'Reported levels for current model: {levels}',
    capabilitiesTitle: 'Capability matrix (negotiated at ACP initialize)',
    capSupported: 'Supported',
    capUnsupported: 'Not supported',
    capUnknown: 'Not probed',
    workspaceRule: 'Agent cwd is {root}/workspaces/<courseId>, a dedicated course directory — never the Vault root.',
    unverifiedMessage: 'CLI found; ACP connection not tested yet',
    unverifiedHint: 'Click Test connection to verify ACP v1 initialize, or Test and verify model to check sign-in and model selection.',
    checkingMessage: 'Connecting to backend…',
    invalidModelMessage: 'Configured model is unavailable or retired: {model}',
    invalidModelHint: 'Choose an available model from the dropdown or leave blank to use the backend default.',
    operationFailed: 'Operation failed: {message}',
  },
} as const;

export const CAPABILITY_LABELS = {
  mcpStdio: { zh: 'MCP stdio', en: 'MCP stdio' },
  mcpHttp: { zh: 'MCP HTTP', en: 'MCP HTTP' },
  resume: { zh: '会话恢复 (session/resume)', en: 'Session resume' },
  load: { zh: '历史回放 (session/load)', en: 'History load (session/load)' },
  list: { zh: '会话列表 (session/list)', en: 'Session list' },
  close: { zh: '会话关闭 (session/close)', en: 'Session close' },
  images: { zh: '图片输入（协议层）', en: 'Image prompts (protocol)' },
  systemPromptAppend: { zh: '追加系统提示词 (systemPrompt.append)', en: 'Append system prompt' },
  workspaceInstructions: { zh: '工作区指令文件', en: 'Workspace instruction file' },
  configOptions: { zh: '会话配置项 (configOptions)', en: 'Session config options' },
} as const;

export function formatTemplate(template: string, params: Readonly<Record<string, string>>): string {
  return template.replace(/\{([A-Za-z0-9_]+)\}/g, (match, key: string) => params[key] ?? match);
}
