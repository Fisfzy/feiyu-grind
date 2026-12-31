import type { App, SettingDefinitionItem } from 'obsidian';
import { PluginSettingTab } from 'obsidian';

import { GrindError } from '../contracts/errors';
import { normalizeVaultRoot } from '../contracts/paths';
import type { GrindPlugin } from './GrindPlugin';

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

export class GrindSettingTab extends PluginSettingTab {
  private readonly pluginHost: GrindPlugin;

  constructor(app: App, plugin: GrindPlugin) {
    super(app, plugin);
    this.pluginHost = plugin;
    this.icon = 'graduation-cap';
  }

  override getSettingDefinitions(): SettingDefinitionItem[] {
    return [
      {
        name: 'Agent 后端',
        desc: '选择用于授课的 ACP Agent 后端',
        control: {
          type: 'dropdown',
          key: 'backend',
          options: {
            dsh: 'DeepSeek Harness (DSH)',
            claude: 'Claude Code',
            codex: 'Codex',
            custom: '自定义 ACP 命令',
          },
        },
      },
      {
        name: 'CLI 路径',
        desc: 'Agent CLI 可执行文件路径，留空则按 PATH 自动查找',
        control: {
          type: 'text',
          key: 'cliPath',
          placeholder: 'Auto-detect in PATH',
        },
      },
      {
        name: '自定义启动命令',
        desc: '后端选择“自定义 ACP 命令”时使用的可执行文件或脚本路径',
        visible: () => this.pluginHost.settings.backend === 'custom',
        control: {
          type: 'text',
          key: 'customCommand',
          placeholder: '/absolute/path/to/agent-acp',
          validate: (value) =>
            value.trim().length === 0 ? '自定义后端必须填写启动命令' : undefined,
        },
      },
      {
        name: '自定义参数',
        desc: '每行一个命令参数，不经过 shell 拼接',
        visible: () => this.pluginHost.settings.backend === 'custom',
        control: {
          type: 'textarea',
          key: 'customArgs',
          placeholder: '--acp\n--stdio',
        },
      },
      {
        name: '模型',
        desc: '指定模型名称，留空使用 Agent 默认模型',
        control: {
          type: 'text',
          key: 'model',
          placeholder: 'Agent default',
        },
      },
      {
        name: '推理档位',
        desc: '传给支持该配置的 Agent 后端',
        control: {
          type: 'dropdown',
          key: 'effort',
          options: {
            default: '默认',
            low: '低',
            medium: '中',
            high: '高',
          },
        },
      },
      {
        name: 'Vault 数据目录',
        desc: '课程、小测、回顾与书架在 Vault 内的根目录（Agent 工作目录位于其子目录）',
        control: {
          type: 'text',
          key: 'vaultRoot',
          placeholder: 'DSH-Grind',
          validate: (value) => {
            try {
              normalizeVaultRoot(value);
              return undefined;
            } catch {
              return '数据目录必须是 Vault 内的非空子目录';
            }
          },
        },
      },
      {
        name: '默认学习类型',
        desc: '新建课程时的默认学习方式',
        control: {
          type: 'dropdown',
          key: 'defaultCourseKind',
          options: {
            short: '短时间搞懂',
            long: '长期自学',
          },
        },
      },
      {
        name: '真实图片',
        desc: '允许白板检索并展示带授权来源的真实照片',
        control: {
          type: 'toggle',
          key: 'picturesEnabled',
        },
      },
      {
        name: '外部桌面存储目录',
        desc: '可选的 Vault 外绝对目录，用于 GPT-SoVITS 模型、语音缓存等大文件；留空使用系统应用支持目录',
        control: {
          type: 'text',
          key: 'externalStorageDir',
          placeholder: '/Library/Application Support/obsidsh-grind（默认自动选择）',
          validate: (value) =>
            value === '' || value.startsWith('/') || /^[A-Za-z]:[\\/]/.test(value)
              ? undefined
              : '请填写绝对路径，或留空使用默认目录',
        },
      },
      {
        name: '界面语言',
        desc: '原生界面与提示词使用的语言',
        control: {
          type: 'dropdown',
          key: 'locale',
          options: {
            zh: '中文',
            en: 'English',
          },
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
    if (!SETTING_KEYS.has(key)) throw new GrindError('validation', `未知设置项: ${key}`);
    if (key === 'customArgs') {
      if (typeof value !== 'string') throw new GrindError('validation', '自定义参数必须是文本');
      const customArgs = value
        .split('\n')
        .map((line) => line.trim())
        .filter((line) => line.length > 0);
      await this.pluginHost.updateSettings({ customArgs });
      this.refreshDomState();
      return;
    }
    await this.pluginHost.updateSettings({ [key]: value });
    this.refreshDomState();
  }

}
