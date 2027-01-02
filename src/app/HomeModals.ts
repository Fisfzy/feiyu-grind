import type { App } from 'obsidian';
import { Modal } from 'obsidian';

import { asCourseId } from '../contracts/ids';
import type { AgentBackendKind, GrindLocale, GrindSettings, ReasoningEffort } from '../contracts/settings';
import { AGENT_BACKEND_KINDS } from '../contracts/settings';
import { InMemoryLecturePersistence, LectureClassroom, LectureService } from '../core/lecture';
import type { VoiceSuite } from '../core/voice/suite';
import { WhiteboardClassroomView } from '../views/board';
import type { DesignKit } from '../views/design/contracts';
import { type GrindPrefill, parseGrind } from '../views/home/intake';
import { createDiv, createEl, createSpan } from '../views/shared/dom';
import { createI18n } from '../views/shared/i18n';
import { VoiceSettingsComponent } from '../views/voice/VoiceSettingsComponent';
import { createLocalVoice } from '../whiteboard/voice';
import { createWhiteboardVoiceAdapter } from './runtimeIntegrations';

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
    let modelEdited = false;
    model.addEventListener('input', () => { modelEdited = true; });
    backend.addEventListener('change', () => {
      if (!modelEdited) model.value = backend.value === settings.backend ? settings.model : '';
      validate();
    });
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

export class SampleLessonModal extends Modal {
  private board?: WhiteboardClassroomView | undefined;
  private classroom?: LectureClassroom | undefined;
  private sampleVoice?: { dispose(): void } | undefined;
  private ready = Promise.resolve();

  constructor(private readonly options: {
    readonly app: App;
    readonly kit: DesignKit;
    readonly locale: GrindLocale;
    readonly suite?: VoiceSuite | undefined;
    readonly onFinishSample?: (() => void) | undefined;
  }) {
    super(options.app);
  }

  override onOpen(): void {
    this.modalEl.classList.add('dsh-grind-root', 'dsh-grind-modal', 'dsh-grind-sample-modal');
    this.ready = this.mountSample();
    void this.ready.catch(() => {
      if (this.classroom) this.contentEl.textContent = this.options.locale === 'zh' ? '示例课加载失败' : 'Could not load the sample lesson.';
    });
  }

  async whenReady(): Promise<void> {
    await this.ready;
  }

  private async mountSample(): Promise<void> {
    const { locale } = this.options;
    const t = (zh: string, en: string) => locale === 'zh' ? zh : en;
    const topic = t('为什么刚学完就忘？', 'Why do we forget so quickly?');
    this.setTitle(topic);
    const courseId = asCourseId('offline-sample');
    const lessonId = 'l1';
    const service = new LectureService(new InMemoryLecturePersistence());
    const classroom = new LectureClassroom(service, {
      locale,
      prompt: async ({ sessionKey }) => {
        const view = service.requireView(sessionKey);
        if (!view.lecture.raised) return { prompted: false };
        const at = view.lecture.asked?.at ?? '';
        const curve = at.startsWith('s1:') || (!at && view.lecture.cursor?.segmentId === 's1');
        const say = curve
          ? t('看曲线左端，同样过一天，开始时下降得更多。这只是示意图，每个人的速度会不同。',
            'Look at the left edge. The first day costs more recall than the next. This is an illustration. Your own rate will vary.')
          : t('先合上书，试着自己说一遍，然后打开书核对。想不起来的地方，就是下次要练的地方。',
            'Close the book and explain the idea from memory. Then check it. The gaps tell you what to practise next.');
        await service.addSegment(sessionKey, {
          kind: 'answer', title: t('再看这里', 'A closer look'), steps: [{ say }], last: false,
        });
        return { prompted: true };
      },
    });
    this.classroom = classroom;
    const sessionId = classroom.bindActiveLesson(courseId, lessonId);
    await service.start({ sessionId, topic, locale });
    await service.addSegment(sessionId, {
      kind: 'lesson', title: t('遗忘曲线', 'The forgetting curve'), last: false,
      steps: [
        {
          say: t('今天学会十个新词。接下来一周不复习，你觉得每天还记得多少？',
            'You learn ten new words today. Without practice, how many will you remember each day this week?'),
          do: {
            type: 'plot', id: 'memory', fn: '10/(1+0.7*x)', xMin: 0, xMax: 7,
            xLabel: t('天数', 'Days'), yLabel: t('记得的词', 'Words recalled'),
            guess: t('画出你猜的曲线。', 'Sketch your prediction.'),
          },
        },
        { say: t('这条示意曲线先陡后缓。想问哪一段，点下面「圈一下」，把它圈出来。',
          'This example drops quickly at first, then levels out. To ask about a part of it, press Circle it below and draw around it.') },
        { say: t('想打字问，就点「举手提问」，我会停下来回答你。',
          'Rather type? Press Raise hand, and I will stop and answer.') },
      ],
    });
    const recall = t('合上书回想', 'Recall from memory');
    const question = t('明天复习时，先做什么？', 'What will you try first tomorrow?');
    await service.addSegment(sessionId, {
      kind: 'lesson', title: t('正式上课是这样走的', 'How a real lesson goes'), last: true,
      steps: [
        {
          say: t('正式上课前答几道选择题，导师照着排课；课中边画边讲，课后小测再隔几天回顾。',
            'Before class you answer a few questions for the route; in class the tutor draws and explains; afterwards you take a quiz and review days later.'),
          do: {
            type: 'diagram', id: 'practice',
            nodes: [
              { id: 'recall', label: recall, row: 0, col: 0 },
              { id: 'check', label: t('核对', 'Check'), row: 0, col: 1 },
              { id: 'repeat', label: t('隔天再试', 'Try again later'), row: 0, col: 2 },
            ],
            edges: [{ from: 'recall', to: 'check' }, { from: 'check', to: 'repeat' }],
          },
        },
        { say: question, do: {
          type: 'ask', question, options: [recall, t('先重读一遍', 'Read the list again')], answer: recall,
          replies: [
            t('对，先回想就能发现哪里记不牢。', 'Yes. Recalling first shows you what needs work.'),
            t('重读让词看着眼熟。先合上书试一次，才知道还能想起哪些。', 'Rereading can feel familiar. Try without the list first to find out what you can retrieve.'),
            t('试听就到这里。换你说一个想弄懂的东西吧。', 'That is the end of the sample. Now name something you want to understand.'),
          ],
        } },
      ],
    });
    if (this.classroom !== classroom) return;
    const voice = this.options.suite
      ? createWhiteboardVoiceAdapter(this.options.suite, () => locale)
      : createLocalVoice(locale);
    this.sampleVoice = voice;
    const board = new WhiteboardClassroomView({
      app: this.app, parentEl: this.contentEl, courseId, lessonId, classroom,
      locale, i18n: createI18n(locale), voice,
      offerGuesses: true, autoPlay: true,
      onBack: () => {
        this.options.onFinishSample?.();
        this.close();
      },
      integrations: {
        getDefaultRate: () => this.options.suite?.prefs.rate ?? 1,
        ...(this.options.suite ? {
          voiceSuite: this.options.suite,
          openVoiceSettings: () => new HomeVoiceModal({
            app: this.app, suite: this.options.suite!, locale,
          }).open(),
        } : {}),
      },
    });
    this.board = board;
    board.load();
    await board.whenReady();
  }

  override onClose(): void {
    this.board?.unload();
    this.board = undefined;
    this.sampleVoice?.dispose();
    this.sampleVoice = undefined;
    this.classroom?.dispose();
    this.classroom = undefined;
    this.contentEl.replaceChildren();
  }
}

export class QuickGrindModal extends Modal {
  constructor(private readonly options: {
    readonly app: App;
    readonly locale: GrindLocale;
    readonly onSubmit: (intake: GrindPrefill) => void;
  }) {
    super(options.app);
  }

  override onOpen(): void {
    const { contentEl } = this;
    const doc = contentEl.ownerDocument;
    const zh = this.options.locale === 'zh';
    this.modalEl.classList.add('dsh-grind-root', 'dsh-grind-modal');
    this.setTitle(zh ? '快速填写想学主题 (/grind)' : 'Quick start topic (/grind)');
    const note = contentEl.appendChild(createEl('p', {
      className: 'dsh-grind-modal-note',
      text: zh
        ? '输入「/grind 科目，基础和目标」，只预填主页输入框，不会自动开课。'
        : 'Enter "/grind topic, background, goal". This only prefills Home without starting.',
    }, doc));
    note.id = 'dsh-grind-quick-note';
    const input = contentEl.appendChild(createEl('input', {
      className: 'dt2-input',
      attrs: {
        type: 'text',
        placeholder: zh ? '/grind 植物学，零基础，每天半小时' : '/grind Botany, beginner, 30 min a day',
        'aria-describedby': note.id,
      },
    }, doc));
    const error = contentEl.appendChild(createEl('p', {
      className: 'dsh-grind-modal-note',
      attrs: { role: 'alert' },
    }, doc));
    error.hidden = true;
    const submit = () => {
      const parsed = parseGrind(input.value);
      if (!parsed.ok) {
        error.hidden = false;
        error.textContent = parsed.text;
        input.focus();
        return;
      }
      this.options.onSubmit({ topic: parsed.topic, background: parsed.background });
      this.close();
    };
    input.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' && !event.isComposing) {
        event.preventDefault();
        submit();
      }
    });
    const footer = contentEl.appendChild(createDiv({ className: 'dsh-grind-modal-actions' }, doc));
    action(footer, zh ? '取消' : 'Cancel', () => this.close());
    action(footer, zh ? '填入主页' : 'Prefill Home', submit, true);
    input.focus();
  }

  override onClose(): void {
    this.contentEl.replaceChildren();
  }
}
