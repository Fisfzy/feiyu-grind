import type { App, SettingDefinitionItem } from 'obsidian';
import { Notice, PluginSettingTab } from 'obsidian';

import { formatProviderHealthState, hasBackendSecret, probeProviderHealth, writeBackendSecret } from '../acp/providers';
import { GrindError } from '../contracts/errors';
import { normalizeVaultRoot } from '../contracts/paths';
import type { GrindLocale } from '../contracts/settings';
import { LibraryShelfModal } from '../views/library/LibraryShelfComponent';
import { GRIND_VIEW_ICON } from '../views/shell/routes';
import type { GrindPlugin } from './GrindPlugin';
import { HomeVoiceModal } from './HomeModals';
import { registerPermissionLocale } from './PermissionConfirmModal';

const SETTING_KEYS = new Set<string>([
  'backend',
  'cliPath',
  'customCommand',
  'customArgs',
  'model',
  'effort',
  'vaultRoot',
  'defaultCourseKind',
  'locale',
  'picturesEnabled',
  'externalStorageDir',
]);

interface SettingCopy {
  readonly backendName: string;
  readonly backendDesc: string;
  readonly backendCustom: string;
  readonly cliPathName: string;
  readonly cliPathDesc: string;
  readonly cliPathPlaceholder: string;
  readonly customCmdName: string;
  readonly customCmdDesc: string;
  readonly customCmdRequired: string;
  readonly customArgsName: string;
  readonly customArgsDesc: string;
  readonly modelName: string;
  readonly modelDesc: string;
  readonly modelPlaceholder: string;
  readonly effortName: string;
  readonly effortDesc: string;
  readonly effortDefault: string;
  readonly effortLow: string;
  readonly effortMedium: string;
  readonly effortHigh: string;
  readonly vaultRootName: string;
  readonly vaultRootDesc: string;
  readonly vaultRootInvalid: string;
  readonly courseKindName: string;
  readonly courseKindDesc: string;
  readonly courseKindShort: string;
  readonly courseKindLong: string;
  readonly picturesName: string;
  readonly picturesDesc: string;
  readonly storageDirName: string;
  readonly storageDirDesc: string;
  readonly storageDirPlaceholder: string;
  readonly storageDirInvalid: string;
  readonly localeName: string;
  readonly localeDesc: string;
  readonly unknownKey: (key: string) => string;
  readonly customArgsMustBeText: string;
}

const SETTING_COPY: Record<GrindLocale, SettingCopy> = {
  zh: {
    backendName: 'Agent 后端',
    backendDesc: '选择用于授课的 ACP Agent 后端',
    backendCustom: '自定义 ACP 命令',
    cliPathName: 'CLI 路径',
    cliPathDesc: 'Agent CLI 可执行文件路径，留空则按 PATH 自动查找',
    cliPathPlaceholder: '留空自动从 PATH 查找',
    customCmdName: '自定义启动命令',
    customCmdDesc: '后端选择“自定义 ACP 命令”时使用的可执行文件或脚本路径',
    customCmdRequired: '自定义后端必须填写启动命令',
    customArgsName: '自定义参数',
    customArgsDesc: '每行一个命令参数，不经过 shell 拼接',
    modelName: '模型',
    modelDesc: '指定模型名称，留空使用 Agent 默认模型',
    modelPlaceholder: 'Agent 默认模型',
    effortName: '推理档位',
    effortDesc: '传给支持该配置的 Agent 后端',
    effortDefault: '默认',
    effortLow: '低',
    effortMedium: '中',
    effortHigh: '高',
    vaultRootName: 'Vault 数据目录',
    vaultRootDesc: '课程、小测、回顾与书架在 Vault 内的根目录（Agent 工作目录位于其子目录）',
    vaultRootInvalid: '数据目录必须是 Vault 内的非空子目录',
    courseKindName: '默认学习类型',
    courseKindDesc: '新建课程时的默认学习方式',
    courseKindShort: '短时间搞懂',
    courseKindLong: '长期自学',
    picturesName: '真实图片',
    picturesDesc: '允许白板检索并展示带授权来源的真实照片',
    storageDirName: '外部桌面存储目录',
    storageDirDesc: '可选的 Vault 外绝对目录，用于 GPT-SoVITS 模型、语音缓存等大文件；留空使用系统应用支持目录',
    storageDirPlaceholder: '~/Library/Application Support/feiyu-grind',
    storageDirInvalid: '请填写绝对路径，或留空使用默认目录',
    localeName: '界面语言',
    localeDesc: '原生界面与提示词使用的语言',
    unknownKey: (key) => `未知设置项: ${key}`,
    customArgsMustBeText: '自定义参数必须是文本',
  },
  en: {
    backendName: 'Agent backend',
    backendDesc: 'Select the local ACP agent backend used for tutoring.',
    backendCustom: 'Custom ACP command',
    cliPathName: 'CLI path',
    cliPathDesc: 'Executable path for the agent CLI. Leave blank to auto-detect from PATH.',
    cliPathPlaceholder: 'Auto-detect in PATH',
    customCmdName: 'Custom launch command',
    customCmdDesc: 'Executable or script path used when the backend is set to Custom ACP command.',
    customCmdRequired: 'Enter a launch command for the custom backend.',
    customArgsName: 'Custom arguments',
    customArgsDesc: 'One command argument per line, passed directly without shell expansion.',
    modelName: 'Model',
    modelDesc: 'Optional model identifier. Leave blank to use the agent default.',
    modelPlaceholder: 'Agent default',
    effortName: 'Reasoning effort',
    effortDesc: 'Passed to agent backends that support reasoning effort levels.',
    effortDefault: 'Default',
    effortLow: 'Low',
    effortMedium: 'Medium',
    effortHigh: 'High',
    vaultRootName: 'Vault data folder',
    vaultRootDesc: 'Subfolder inside your vault for courses, quizzes, review decks, and books.',
    vaultRootInvalid: 'Enter a non-empty subfolder path inside your vault.',
    courseKindName: 'Default course mode',
    courseKindDesc: 'Default study mode selected when starting a new course.',
    courseKindShort: 'Quick grasp',
    courseKindLong: 'Long-term study',
    picturesName: 'Real-world pictures',
    picturesDesc: 'Allow lessons to fetch and display attributed Wikimedia Commons photographs.',
    storageDirName: 'External desktop storage folder',
    storageDirDesc: 'Optional absolute folder outside your vault for large TTS caches and local voice models.',
    storageDirPlaceholder: '~/Library/Application Support/feiyu-grind',
    storageDirInvalid: 'Enter an absolute directory path, or leave blank for the default.',
    localeName: 'Interface language',
    localeDesc: 'Language used by the native study interface and tutoring prompts.',
    unknownKey: (key) => `Unknown setting key: ${key}`,
    customArgsMustBeText: 'Custom arguments must be text.',
  },
};

export class GrindSettingTab extends PluginSettingTab {
  private readonly pluginHost: GrindPlugin;

  constructor(app: App, plugin: GrindPlugin) {
    super(app, plugin);
    this.pluginHost = plugin;
    this.icon = GRIND_VIEW_ICON;
    plugin.register(registerPermissionLocale(app, () => plugin.settings.locale));
  }

  private copy(): SettingCopy {
    return SETTING_COPY[this.pluginHost.settings.locale];
  }

  private secretSetting(backend: 'dsh' | 'claude' | 'codex', name: string): SettingDefinitionItem {
    const zh = this.pluginHost.settings.locale === 'zh';
    const storage = this.app.secretStorage;
    return {
      name,
      desc: zh ? '仅保存在 Obsidian 密钥存储中。' : 'Stored only in Obsidian SecretStorage.',
      searchable: false,
      render: (setting) => {
        if (!storage) {
          setting.setDesc(zh ? '此版本不支持密钥存储' : 'SecretStorage is unavailable');
          return;
        }
        const doc = setting.controlEl.ownerDocument;
        const field = doc.createElement('input');
        field.type = 'password';
        field.autocomplete = 'new-password';
        field.setAttribute('aria-label', name);
        const refresh = () => {
          field.value = '';
          field.placeholder = hasBackendSecret(storage, backend)
            ? (zh ? '已保存，输入可替换' : 'Saved. Enter to replace')
            : (zh ? '未设置' : 'Not set');
        };
        const save = (value: string) => {
          try {
            writeBackendSecret(storage, backend, value);
            refresh();
          } catch {
            new Notice(zh ? '无法更新密钥' : 'Could not update the key');
          }
        };
        refresh();
        setting.controlEl.appendChild(field);
        setting.addButton((button) => button.setButtonText(zh ? '保存' : 'Save').onClick(() => {
          if (field.value.trim()) save(field.value);
        }));
        setting.addButton((button) => button.setButtonText(zh ? '清除' : 'Clear').onClick(() => save('')));
        return () => { field.value = ''; };
      },
    };
  }

  private async testConnection(): Promise<void> {
    const { runtime, settings } = this.pluginHost;
    const zh = settings.locale === 'zh';
    if (!runtime) return;
    try {
      const adapter = runtime.providerRegistry.get(settings.backend);
      // The probe runs adapter.detectCli before opening its temporary ACP session.
      const health = await probeProviderHealth({ adapter, settings, secretStorage: this.app.secretStorage, deep: true });
      new Notice([formatProviderHealthState(health.state, settings.locale), health.hint].filter(Boolean).join('\n'));
    } catch {
      new Notice(zh ? '连接失败，请检查 CLI 路径和登录状态。' : 'Connection failed. Check the CLI path and sign-in status.');
    }
  }

  override getSettingDefinitions(): SettingDefinitionItem[] {
    this.containerEl.classList.add('dsh-grind-root', 'dsh-grind-settings-root');
    const copy = this.copy();
    const zh = this.pluginHost.settings.locale === 'zh';
    // Keep controls at the top level so Obsidian can address each setting directly.
    const heading = (name: string): SettingDefinitionItem => ({
      name,
      searchable: false,
      render: (setting) => { setting.setHeading().setClass('dsh-grind-settings-heading'); },
    });
    return [
      heading(zh ? 'Agent 后端与模型' : 'Agent backend & model'),
      {
        name: copy.backendName,
        desc: copy.backendDesc,
        control: {
          type: 'dropdown',
          key: 'backend',
          options: {
            dsh: 'DeepSeek Harness (DSH)',
            claude: 'Claude Code',
            codex: 'Codex',
            custom: copy.backendCustom,
          },
        },
      },
      {
        name: copy.cliPathName,
        visible: () => this.pluginHost.settings.backend !== 'custom',
        desc: copy.cliPathDesc,
        control: {
          type: 'text',
          key: 'cliPath',
          placeholder: copy.cliPathPlaceholder,
        },
      },
      {
        name: copy.customCmdName,
        desc: copy.customCmdDesc,
        visible: () => this.pluginHost.settings.backend === 'custom',
        control: {
          type: 'text',
          key: 'customCommand',
          placeholder: '/absolute/path/to/agent-acp',
          validate: (value) =>
            value.trim().length === 0 ? this.copy().customCmdRequired : undefined,
        },
      },
      {
        name: copy.customArgsName,
        desc: copy.customArgsDesc,
        visible: () => this.pluginHost.settings.backend === 'custom',
        control: {
          type: 'textarea',
          key: 'customArgs',
          placeholder: '--acp\n--stdio',
        },
      },
      {
        name: copy.modelName,
        desc: copy.modelDesc,
        control: {
          type: 'text',
          key: 'model',
          placeholder: copy.modelPlaceholder,
        },
      },
      {
        name: copy.effortName,
        desc: copy.effortDesc,
        control: {
          type: 'dropdown',
          key: 'effort',
          options: {
            default: copy.effortDefault,
            low: copy.effortLow,
            medium: copy.effortMedium,
            high: copy.effortHigh,
          },
        },
      },
      this.secretSetting('dsh', 'DEEPSEEK_API_KEY'),
      this.secretSetting('claude', 'ANTHROPIC_API_KEY'),
      this.secretSetting('codex', 'OPENAI_API_KEY'),
      {
        name: zh ? '检测 CLI 与连接' : 'Test Connection',
        action: () => { void this.testConnection(); },
      },
      {
        name: zh ? '打开资料书架' : 'Open Library Shelf',
        action: () => {
          const shelf = this.pluginHost.runtime?.shelf;
          if (shelf) new LibraryShelfModal(this.app, { app: this.app, shelf }).open();
        },
      },
      heading(zh ? '课程与 Vault' : 'Course & vault'),
      {
        name: copy.vaultRootName,
        desc: copy.vaultRootDesc,
        control: {
          type: 'text',
          key: 'vaultRoot',
          placeholder: 'DSH-Grind',
          validate: (value) => {
            try {
              normalizeVaultRoot(value);
              return undefined;
            } catch {
              return this.copy().vaultRootInvalid;
            }
          },
        },
      },
      {
        name: copy.courseKindName,
        desc: copy.courseKindDesc,
        control: {
          type: 'dropdown',
          key: 'defaultCourseKind',
          options: {
            short: copy.courseKindShort,
            long: copy.courseKindLong,
          },
        },
      },
      {
        name: copy.picturesName,
        desc: copy.picturesDesc,
        control: {
          type: 'toggle',
          key: 'picturesEnabled',
        },
      },
      heading(zh ? '存储与界面' : 'Storage & interface'),
      {
        name: copy.storageDirName,
        desc: copy.storageDirDesc,
        control: {
          type: 'text',
          key: 'externalStorageDir',
          placeholder: copy.storageDirPlaceholder,
          validate: (value) =>
            value === '' || value.startsWith('/') || /^[A-Za-z]:[\\/]/.test(value)
              ? undefined
              : this.copy().storageDirInvalid,
        },
      },
      {
        name: copy.localeName,
        desc: copy.localeDesc,
        control: {
          type: 'dropdown',
          key: 'locale',
          options: {
            zh: '中文',
            en: 'English',
          },
        },
      },
      {
        name: zh ? '语音与配音' : 'Voice settings',
        desc: zh ? '选择讲课声音、语速和配音服务' : 'Choose a reading voice, speed and speech service.',
        action: () => {
          new HomeVoiceModal({
            app: this.app,
            locale: this.pluginHost.settings.locale,
            suite: this.pluginHost.runtime?.voiceSuite,
          }).open();
        },
      },
    ];
  }

  override getControlValue(key: string): unknown {
    const settings = this.pluginHost.settings as unknown as Record<string, unknown>;
    if (key === 'customArgs') return this.pluginHost.settings.customArgs.join('\n');
    if (!SETTING_KEYS.has(key)) return undefined;
    return settings[key];
  }

  override async setControlValue(key: string, value: unknown): Promise<void> {
    const copy = this.copy();
    if (!SETTING_KEYS.has(key)) throw new GrindError('validation', copy.unknownKey(key));
    if (key === 'customArgs') {
      if (typeof value !== 'string') throw new GrindError('validation', copy.customArgsMustBeText);
      const customArgs = value
        .split('\n')
        .map((line) => line.trim())
        .filter((line) => line.length > 0);
      await this.pluginHost.updateSettings({ customArgs });
      this.refreshDomState();
      return;
    }
    await this.pluginHost.updateSettings({ [key]: value });
    if (key === 'locale') this.update();
    else this.refreshDomState();
  }
}
