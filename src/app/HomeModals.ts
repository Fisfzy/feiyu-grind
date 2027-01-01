import type { App } from 'obsidian';
import { Modal } from 'obsidian';

import type { AgentBackendKind, GrindLocale, GrindSettings, ReasoningEffort } from '../contracts/settings';
import { AGENT_BACKEND_KINDS } from '../contracts/settings';
import type { VoiceSuite } from '../core/voice/suite';
import type { DesignKit } from '../views/design/contracts';
import { createDiv, createEl, createSpan } from '../views/shared/dom';
import { VoiceSettingsComponent } from '../views/voice/VoiceSettingsComponent';

const BACKEND_LABELS: Record<AgentBackendKind, Record<GrindLocale, string>> = {
  dsh: { zh: 'DSH (DeepSeek Harness)', en: 'DSH (DeepSeek Harness)' },
  claude: { zh: 'Claude Code', en: 'Claude Code' },
  codex: { zh: 'Codex', en: 'Codex' },
  custom: { zh: '自定义 ACP 命令', en: 'Custom ACP command' },
};

const EFFORT_LABELS: Record<ReasoningEffort, Record<GrindLocale, string>> = {
  default: { zh: '默认', en: 'Default' },
  low: { zh: '低', en: 'Low' },
  medium: { zh: '中', en: 'Medium' },
  high: { zh: '高', en: 'High' },
};

function action(parent: HTMLElement, text: string, run: () => void, primary = false): HTMLButtonElement {
  const button = parent.appendChild(createEl('button', {
    text, className: primary ? 'dt2-btn dt2-btn-accent' : 'dt2-btn', attrs: { type: 'button' },
  }, parent.ownerDocument));
  button.addEventListener('click', run);
  return button;
}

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
    const doc = contentEl.ownerDocument;
    const settings = this.options.getSettings();
    const { locale } = settings;
    const zh = locale === 'zh';
    this.modalEl.classList.add('dsh-grind-root', 'dsh-grind-modal', 'dsh-grind-model-modal', 'dt2-set-dialog');
    this.setTitle(zh ? '上课用哪个模型' : 'Model for your courses');
    contentEl.replaceChildren();

    const body = contentEl.appendChild(createDiv({ className: 'dt2-set-body dt2-model' }, doc));
    const tray = body.appendChild(createDiv({ className: 'dt2-tray' }, doc));
    const inner = tray.appendChild(createDiv({ className: 'dt2-tray-in' }, doc));
    const backendLabel = inner.appendChild(createEl('label', { className: 'dt2-tts-field' }, doc));
    backendLabel.appendChild(createSpan({ text: zh ? 'Agent 后端' : 'Agent backend' }, doc));
    const backend = backendLabel.appendChild(createEl('select', { attrs: { 'data-field': 'backend' } }, doc));
    for (const kind of AGENT_BACKEND_KINDS) {
      backend.appendChild(createEl('option', { text: BACKEND_LABELS[kind][locale], attrs: { value: kind } }, doc));
    }
    backend.value = settings.backend;
    const warning = inner.appendChild(createDiv({
      className: 'dt2-tts-warn', attrs: { role: 'status' },
      text: zh ? '请先在插件设置中填写自定义启动命令。' : 'Enter a custom launch command in plugin settings first.',
    }, doc));

    const group = body.appendChild(createDiv({ className: 'dt2-set-group' }, doc));
    const modelLabel = group.appendChild(createEl('label', { className: 'dt2-set-row' }, doc));
    const label = modelLabel.appendChild(createSpan({ className: 'dt2-set-row-label' }, doc));
    label.appendChild(createSpan({ text: zh ? '模型标识' : 'Model identifier' }, doc));
    label.appendChild(createEl('small', { text: zh ? '留空则使用后端默认模型' : 'Leave blank to use the backend default.' }, doc));
    const model = modelLabel.appendChild(createEl('input', {
      attrs: { type: 'text', 'data-field': 'model', placeholder: zh ? '例如 deepseek-flash' : 'e.g. deepseek-flash' },
    }, doc));
    model.value = settings.model;

    const effortRow = group.appendChild(createDiv({ className: 'dt2-set-row' }, doc));
    const effortLabel = effortRow.appendChild(createSpan({ className: 'dt2-set-row-label' }, doc));
    const title = zh ? '推理等级' : 'Reasoning effort';
    effortLabel.appendChild(createSpan({ text: title }, doc));
    effortLabel.appendChild(createEl('small', {
      text: zh ? '等级越高，模型思考的时间越长' : 'Higher levels give the model more time to think.',
    }, doc));
    const picker = effortRow.appendChild(createDiv({
      className: 'dt2-set-effort', attrs: { role: 'group', 'aria-label': title },
    }, doc));
    let effort = settings.effort;
    for (const level of ['default', 'low', 'medium', 'high'] as const) {
      const button = action(picker, EFFORT_LABELS[level][locale], () => {
        effort = level;
        for (const peer of picker.children) peer.setAttribute('aria-pressed', String(peer === button));
      });
      button.dataset.effort = level;
      button.setAttribute('aria-pressed', String(effort === level));
    }

    const error = body.appendChild(createDiv({ className: 'dt2-tts-err', attrs: { role: 'alert' } }, doc));
    const footer = body.appendChild(createDiv({ className: 'dsh-grind-modal-actions' }, doc));
    const openSettings = this.options.onOpenPluginSettings;
    if (openSettings) {
      action(footer, zh ? '打开完整设置' : 'Open full settings', () => {
        this.close();
        openSettings();
      });
    }
    let saving = false;
    const validate = (): void => {
      warning.hidden = backend.value !== 'custom' || !!settings.customCommand.trim();
      save.disabled = saving || !warning.hidden || !this.options.updateSettings;
    };
    const persist = async (): Promise<void> => {
      const kind = AGENT_BACKEND_KINDS.find((id) => id === backend.value);
      if (!kind || !this.options.updateSettings || save.disabled) return;
      saving = true;
      save.disabled = true;
      error.textContent = '';
      try {
        await this.options.updateSettings({ backend: kind, model: model.value.trim(), effort });
        this.close();
      } catch {
        saving = false;
        error.textContent = zh ? '保存失败，请检查设置后重试。' : 'Could not save. Check your settings and try again.';
        validate();
      }
    };
    const save = action(footer, zh ? '保存' : 'Save', () => { void persist(); }, true);
    backend.addEventListener('change', validate);
    validate();
  }

  override onClose(): void {
    this.contentEl.replaceChildren();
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
    contentEl.replaceChildren();
    const isZh = this.locale === 'zh';
    this.modalEl.classList.add('dsh-grind-root', 'dsh-grind-modal', 'dsh-grind-voice-modal', 'dt2-set-dialog');
    this.setTitle(isZh ? '讲课语音设置' : 'Voice settings');

    if (this.suite) {
      this.voiceComponent = new VoiceSettingsComponent({
        containerEl: contentEl,
        showTitle: false,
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
          className: 'dt2-tts-notice',
          text: isZh
            ? '当前 Vault 使用系统默认语音播放；如需配置云端 TTS 或 GPT-SoVITS，请打开插件设置。'
            : 'Using system default speech playback. Open plugin settings to configure cloud TTS or GPT-SoVITS.',
        },
        contentEl.ownerDocument,
      ),
    );
    if (this.onOpenPluginSettings) {
      const footer = contentEl.appendChild(createDiv({ className: 'dsh-grind-modal-actions' }, contentEl.ownerDocument));
      action(footer, isZh ? '打开插件设置' : 'Open plugin settings', () => {
        this.close();
        this.onOpenPluginSettings?.();
      }, true);
    }
  }

  override onClose(): void {
    if (this.voiceComponent) {
      this.voiceComponent.dispose();
      this.voiceComponent = null;
    }
    this.contentEl.replaceChildren();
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
    this.modalEl.classList.add('dsh-grind-root', 'dsh-grind-modal', 'dsh-grind-sample-modal');
    this.stepIndex = 0;
    this.renderStep();
  }

  override onClose(): void {
    this.contentEl.replaceChildren();
  }

  private renderStep(): void {
    const { contentEl } = this;
    contentEl.replaceChildren();
    const doc = contentEl.ownerDocument;
    const isZh = this.locale === 'zh';
    const steps = SAMPLE_STEPS[this.locale];
    const current = steps[this.stepIndex] ?? steps[0]!;
    this.setTitle(isZh ? '试听课：看看导师怎么上课' : 'Sample lesson: see how the tutor teaches');

    const card = contentEl.appendChild(createDiv({ className: 'dt2-sample-body' }, doc));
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

    const actions = contentEl.appendChild(createDiv({ className: 'dsh-grind-modal-actions' }, doc));
    action(actions, isZh ? '上一步' : 'Previous', () => {
      this.stepIndex -= 1;
      this.renderStep();
    }).disabled = this.stepIndex === 0;
    if (this.stepIndex < steps.length - 1) {
      action(actions, isZh ? '下一步' : 'Next', () => {
        this.stepIndex += 1;
        this.renderStep();
      }, true);
    } else {
      action(actions, isZh ? '回到主页开始学习' : 'Back home to start', () => this.close(), true);
    }
  }
}
