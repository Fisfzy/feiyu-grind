import type { App } from 'obsidian';
import { Modal, Setting } from 'obsidian';

import type { AgentBackendKind, GrindLocale, GrindSettings, ReasoningEffort } from '../contracts/settings';
import { AGENT_BACKEND_KINDS } from '../contracts/settings';
import type { VoiceSuite } from '../core/voice/suite';
import type { DesignKit } from '../views/design/contracts';
import { createDiv, createEl, createSpan } from '../views/shared/dom';
import { VoiceSettingsComponent } from '../views/voice';

const BACKEND_LABELS: Record<AgentBackendKind, Record<GrindLocale, string>> = {
  dsh: { zh: 'DSH (DeepSeek Harness)', en: 'DSH (DeepSeek Harness)' },
  claude: { zh: 'Claude Code', en: 'Claude Code' },
  codex: { zh: 'Codex', en: 'Codex' },
  custom: { zh: '自定义 ACP 命令', en: 'Custom ACP command' },
};

const EFFORT_LABELS: Record<ReasoningEffort, Record<GrindLocale, string>> = {
  default: { zh: '默认', en: 'Default' },
  low: { zh: '低（回复更快）', en: 'Low (faster)' },
  medium: { zh: '中（均衡）', en: 'Medium (balanced)' },
  high: { zh: '高（思考更久）', en: 'High (deeper)' },
};

export interface HomeModelModalOptions {
  readonly app: App;
  readonly getSettings: () => GrindSettings;
  readonly updateSettings?: ((patch: Partial<GrindSettings>) => Promise<void>) | undefined;
  readonly onOpenPluginSettings?: (() => void) | undefined;
}

export class HomeModelModal extends Modal {
  private readonly options: HomeModelModalOptions;

  constructor(options: HomeModelModalOptions) {
    super(options.app);
    this.options = options;
  }

  override onOpen(): void {
    const { contentEl } = this;
    contentEl.empty();
    const settings = this.options.getSettings();
    const locale: GrindLocale = settings.locale;
    const isZh = locale === 'zh';
    this.setTitle(isZh ? '上课用哪个模型' : 'Model for your courses');

    let backend: AgentBackendKind = settings.backend;
    let model = settings.model;
    let effort: ReasoningEffort = settings.effort;

    new Setting(contentEl)
      .setName(isZh ? 'Agent 后端' : 'Agent backend')
      .setDesc(isZh ? '选择新课程与课堂交互使用的 ACP 后端' : 'Choose which ACP backend powers new courses')
      .addDropdown((dropdown) => {
        for (const kind of AGENT_BACKEND_KINDS) {
          dropdown.addOption(kind, BACKEND_LABELS[kind][locale]);
        }
        dropdown.setValue(backend);
        dropdown.onChange((value) => {
          if (AGENT_BACKEND_KINDS.includes(value as AgentBackendKind)) {
            backend = value as AgentBackendKind;
          }
        });
      });

    new Setting(contentEl)
      .setName(isZh ? '模型标识' : 'Model identifier')
      .setDesc(isZh ? '留空则跟随当前后端默认模型' : 'Leave empty to follow the backend default model')
      .addText((text) => {
        text
          .setPlaceholder(isZh ? '例如 deepseek-flash / claude-sonnet' : 'e.g. deepseek-flash / claude-sonnet')
          .setValue(model)
          .onChange((value) => {
            model = value.trim();
          });
      });

    new Setting(contentEl)
      .setName(isZh ? '推理等级' : 'Reasoning effort')
      .setDesc(isZh ? '等级高想得久，等级低回复更快' : 'Higher thinks longer; lower replies sooner')
      .addDropdown((dropdown) => {
        for (const level of ['default', 'low', 'medium', 'high'] as const) {
          dropdown.addOption(level, EFFORT_LABELS[level][locale]);
        }
        dropdown.setValue(effort);
        dropdown.onChange((value) => {
          if (value === 'default' || value === 'low' || value === 'medium' || value === 'high') {
            effort = value;
          }
        });
      });

    const footer = new Setting(contentEl);
    if (this.options.onOpenPluginSettings) {
      footer.addButton((btn) => {
        btn.setButtonText(isZh ? '打开完整设置' : 'Open full settings').onClick(() => {
          this.close();
          this.options.onOpenPluginSettings?.();
        });
      });
    }
    footer.addButton((btn) => {
      btn
        .setButtonText(isZh ? '保存' : 'Save')
        .setCta()
        .onClick(() => {
          if (!this.options.updateSettings) {
            this.close();
            return;
          }
          void this.options.updateSettings({ backend, model, effort }).finally(() => this.close());
        });
    });
  }

  override onClose(): void {
    this.contentEl.empty();
  }
}

export class HomeVoiceModal extends Modal {
  private readonly suite: VoiceSuite | undefined;
  private readonly locale: GrindLocale;
  private readonly onOpenPluginSettings?: (() => void) | undefined;
  private voiceComponent: VoiceSettingsComponent | null = null;

  constructor(options: {
    readonly app: App;
    readonly suite?: VoiceSuite | undefined;
    readonly locale: GrindLocale;
    readonly onOpenPluginSettings?: (() => void) | undefined;
  }) {
    super(options.app);
    this.suite = options.suite;
    this.locale = options.locale;
    this.onOpenPluginSettings = options.onOpenPluginSettings;
  }

  override onOpen(): void {
    const { contentEl } = this;
    contentEl.empty();
    const isZh = this.locale === 'zh';
    this.setTitle(isZh ? '讲课语音设置' : 'Voice settings');

    if (this.suite) {
      const host = contentEl.appendChild(createDiv({ className: 'dsh-grind-root' }, contentEl.ownerDocument));
      this.voiceComponent = new VoiceSettingsComponent({
        containerEl: host,
        suite: this.suite,
        locale: this.locale,
      });
      this.voiceComponent.load();
      return;
    }

    contentEl.appendChild(
      createEl(
        'p',
        {
          text: isZh
            ? '当前 Vault 使用系统默认语音播放；如需配置云端 TTS 或 GPT-SoVITS，请打开插件设置。'
            : 'Using system default speech playback. Open plugin settings to configure cloud TTS or GPT-SoVITS.',
        },
        contentEl.ownerDocument,
      ),
    );
    if (this.onOpenPluginSettings) {
      new Setting(contentEl).addButton((btn) => {
        btn
          .setButtonText(isZh ? '打开插件设置' : 'Open plugin settings')
          .setCta()
          .onClick(() => {
            this.close();
            this.onOpenPluginSettings?.();
          });
      });
    }
  }

  override onClose(): void {
    if (this.voiceComponent) {
      this.voiceComponent.dispose();
      this.voiceComponent = null;
    }
    this.contentEl.empty();
  }
}

interface SampleStep {
  readonly title: string;
  readonly board: readonly string[];
  readonly say: string;
}

const SAMPLE_STEPS: Record<GrindLocale, readonly SampleStep[]> = {
  zh: [
    {
      title: '1 / 4 · 为什么学完很快就忘？',
      board: ['刚学完的前 24 小时，遗忘速度最快', '今天记住 100 个概念，如果不回顾，隔天就会掉一大截'],
      say: '刚学完那一阵忘得最快，后面曲线才会慢慢平下来。',
    },
    {
      title: '2 / 4 · 隔几天考自己一次',
      board: ['主动回忆（Retrieval Practice）', '在第 1 天、第 3 天、第 7 天小测一次，遗忘曲线会明显变缓'],
      say: '要是隔几天就考自己一次，这条线会掉得慢很多。',
    },
    {
      title: '3 / 4 · 听讲 → 小测 → 补洞',
      board: ['① 白板拆解概念与公式', '② 随堂盲答小测，分清“真会”和“眼熟”', '③ 没记住的自动进入「今天的回顾」'],
      say: '光听还不够，听完考一考，才知道哪些是真会、哪些只是眼熟。',
    },
    {
      title: '4 / 4 · 随时圈选提问、记笔记写回 Vault',
      board: ['所有课程、白板笔记、小测与复习记录均保存在你的 Obsidian Vault', '现在就可以在主页输入一个你想弄懂的主题开始！'],
      say: '准备好后，回到主页输入你想学的主题，或者直接拖进一份 PDF 或笔记开始吧。',
    },
  ],
  en: [
    {
      title: '1 / 4 · Why does new knowledge fade so fast?',
      board: ['Most forgetting happens within the first 24 hours', '100 concepts learned today drop steeply without retrieval'],
      say: 'Most of the forgetting happens right after you learn, then slows down.',
    },
    {
      title: '2 / 4 · Quiz yourself every few days',
      board: ['Retrieval practice flattens the forgetting curve', 'Quick checks on day 1, 3, and 7 make ideas stick'],
      say: 'If you quiz yourself every few days, the curve drops much more slowly.',
    },
    {
      title: '3 / 4 · Listen → Quiz → Fix gaps',
      board: ['1. Interactive whiteboard walkthroughs', '2. Blind checks that separate mastery from familiarity', '3. Missed questions return automatically in Today’s recall'],
      say: 'A quick quiz separates what you truly know from what merely looks familiar.',
    },
    {
      title: '4 / 4 · Everything stays in your Obsidian Vault',
      board: ['Courses, whiteboard notes, quizzes, and recall stay local in your Vault', 'Return home and type a topic or drop a PDF/note to begin!'],
      say: 'Head back home, type what you want to learn, or attach a note or PDF to start.',
    },
  ],
};

export class SampleLessonModal extends Modal {
  private readonly kit: DesignKit;
  private readonly locale: GrindLocale;
  private stepIndex = 0;

  constructor(options: { readonly app: App; readonly kit: DesignKit; readonly locale: GrindLocale }) {
    super(options.app);
    this.kit = options.kit;
    this.locale = options.locale;
  }

  override onOpen(): void {
    this.stepIndex = 0;
    this.renderStep();
  }

  override onClose(): void {
    this.contentEl.empty();
  }

  private renderStep(): void {
    const { contentEl } = this;
    contentEl.empty();
    const doc = contentEl.ownerDocument;
    const isZh = this.locale === 'zh';
    const steps = SAMPLE_STEPS[this.locale];
    const current = steps[this.stepIndex] ?? steps[0]!;
    this.setTitle(isZh ? '试听课：看看导师怎么上课' : 'Sample lesson: see how the tutor teaches');

    const root = contentEl.appendChild(createDiv({ className: 'dsh-grind-root' }, doc));
    const card = root.appendChild(createDiv({ className: 'dt2-sample-body' }, doc));
    card.appendChild(createEl('h3', { className: 'dt2-sample-title', text: current.title }, doc));

    const board = card.appendChild(createDiv({ className: 'dt2-peek' }, doc));
    const sheet = board.appendChild(createDiv({ className: 'dt2-wb-sheet' }, doc));
    for (const line of current.board) {
      const p = createEl('p', {}, doc);
      p.appendChild(this.kit.createLine(doc, line));
      sheet.appendChild(p);
    }

    const say = board.appendChild(createEl('p', { className: 'dt2-peek-say' }, doc));
    const face = this.kit.createTutorFace(doc, { mood: 'talk', size: 24 });
    if (face) say.appendChild(face);
    const caption = createSpan({}, doc);
    caption.appendChild(this.kit.createLine(doc, current.say));
    say.appendChild(caption);

    const actions = new Setting(contentEl);
    actions.addButton((btn) => {
      btn
        .setButtonText(isZh ? '上一步' : 'Previous')
        .setDisabled(this.stepIndex === 0)
        .onClick(() => {
          this.stepIndex = Math.max(0, this.stepIndex - 1);
          this.renderStep();
        });
    });
    if (this.stepIndex < steps.length - 1) {
      actions.addButton((btn) => {
        btn
          .setButtonText(isZh ? '下一步' : 'Next')
          .setCta()
          .onClick(() => {
            this.stepIndex = Math.min(steps.length - 1, this.stepIndex + 1);
            this.renderStep();
          });
      });
    } else {
      actions.addButton((btn) => {
        btn
          .setButtonText(isZh ? '回到主页开始学习' : 'Back home to start')
          .setCta()
          .onClick(() => this.close());
      });
    }
  }
}
