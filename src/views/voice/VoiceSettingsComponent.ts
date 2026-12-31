import { Component, Platform } from 'obsidian';

import type { Locale } from '../../core/model/lecture/types';
import { isAllowedTtsUrl, OPENAI_FORMATS, TtsUrlSchema } from '../../core/model/tts';
import type { OpenAiAudioFormat } from '../../core/model/tts-types';
import { VOICE_FORM_URL } from '../../core/voice/community';
import { chosenVoice, listVoices, type PlayClipFn, type Voice } from '../../core/voice/playback';
import { checkGptSovitsSetup, type GptSovitsSetupCheck } from '../../core/voice/preflight';
import type { VoiceSuite } from '../../core/voice/suite';
import { createDiv, createEl } from '../shared/dom';
import { troubleMessageForKey, VOICE_SETTINGS_COPY } from './copy';

export interface VoiceSettingsOptions {
  readonly containerEl: HTMLElement;
  readonly suite: VoiceSuite;
  readonly locale?: Locale | undefined;
  readonly playClip?: PlayClipFn | undefined;
  readonly createAudio?: ((url: string) => HTMLAudioElement) | undefined;
  readonly preflightRunner?: (() => GptSovitsSetupCheck) | undefined;
}

type Copy = (typeof VOICE_SETTINGS_COPY)[keyof typeof VOICE_SETTINGS_COPY];

export class VoiceSettingsComponent extends Component {
  private readonly copy: Copy;
  private readonly locale: Locale;
  private root: HTMLDivElement | undefined;
  private isLoaded = false;
  private notice = '';
  private error = '';
  private testing = false;
  private previewChoice: string | null = null;
  private previewVoice: Voice | undefined;
  private previewToken = 0;
  private testAbort: AbortController | undefined;
  private readonly fieldValues = new Map<string, string>();

  constructor(private readonly options: VoiceSettingsOptions) {
    super();
    this.locale = options.locale ?? 'zh';
    this.copy = VOICE_SETTINGS_COPY[this.locale];
  }

  override onload(): void {
    this.isLoaded = true;
    const doc = this.options.containerEl.ownerDocument;
    this.root = createDiv({ className: 'dsh-grind-voice-settings', attrs: { 'data-voice-settings': '1' } }, doc);
    this.options.containerEl.appendChild(this.root);
    this.registerDomEvent(this.root, 'click', (ev) => {
      void this.onClick(ev);
    });
    this.registerDomEvent(this.root, 'change', (ev) => {
      void this.onChange(ev);
    });
    this.registerDomEvent(this.root, 'input', (ev) => {
      const target = ev.target as HTMLInputElement | HTMLTextAreaElement | null;
      const key = target?.getAttribute('data-field');
      if (key && target) this.fieldValues.set(key, target.value);
    });
    this.register(() => {
      this.stopPreview();
      this.testAbort?.abort();
      this.root?.remove();
      this.root = undefined;
    });
    void this.initialLoad();
    this.render();
  }

  override onunload(): void {
    this.isLoaded = false;
    this.stopPreview();
    this.testAbort?.abort();
  }

  dispose(): void {
    if (this.isLoaded) this.unload();
    else this.onunload();
  }

  private async initialLoad(): Promise<void> {
    await this.options.suite.load();
    this.systemVoices = await listVoices(this.locale).catch(() => []);
    this.render();
  }

  stopPreview(): void {
    this.previewToken += 1;
    const stop = this.previewVoice;
    this.previewVoice = undefined;
    stop?.dispose?.();
    this.previewChoice = null;
  }

  private async onClick(ev: MouseEvent): Promise<void> {
    const target = ev.target as HTMLElement | null;
    const button = target?.closest<HTMLElement>('[data-action]');
    if (!button || !this.root) return;
    if (button.getAttribute('data-action') === 'open-voice-form') ev.preventDefault();
    const action = button.getAttribute('data-action');
    const id = button.getAttribute('data-id') ?? '';
    try {
      switch (action) {
        case 'preview':
          await this.preview(this.options.suite.prefs.voice);
          break;
        case 'preview-choice': {
          const choice = this.field('voice-choice') || this.options.suite.prefs.voice;
          await this.preview(choice);
          break;
        }
        case 'stop-preview':
          this.stopPreview();
          this.render();
          break;
        case 'save-deepseek-key': {
          const value = this.field('deepseek-key');
          this.options.suite.secrets.setDeepSeekKey(value);
          this.fieldValues.set('deepseek-key', '');
          this.notice = this.copy.saved;
          this.error = '';
          break;
        }
        case 'add-openai': {
          await this.addOpenAi();
          break;
        }
        case 'delete-openai':
          await this.options.suite.store.deleteOpenAiEndpoint(id);
          this.notice = 'Deleted';
          break;
        case 'test-openai':
          await this.testOpenAi(id);
          break;
        case 'export-config':
          this.exportedConfig();
          break;
        case 'save-gptsovits':
          await this.saveGptSovits();
          break;
        case 'probe-gptsovits':
          await this.probeGptSovits();
          break;
        case 'add-gpt-voice':
          await this.addGptVoice();
          break;
        case 'import-community':
          await this.importCommunity();
          break;
        case 'cancel-community':
          this.options.suite.community.cancel();
          this.notice = 'Cancelled';
          break;
        case 'open-voice-form':
          window.open(VOICE_FORM_URL, '_blank', 'noopener,noreferrer');
          break;
        case 'clear-cache':
          await this.options.suite.clearAudioCache();
          this.notice = this.copy.cacheCleared;
          break;
        case 'run-preflight':
          this.preflightResult = this.options.preflightRunner?.() ?? checkGptSovitsSetup({
            platform: (Platform.isMacOS ? 'darwin' : Platform.isWin ? 'win32' : 'linux'),
            arch: process.arch,
            memoryGb: 16,
            freeDiskGb: 64,
            hasGit: true,
            pythonVersion: '3.11',
            hasCompiler: true,
          });
          this.notice = this.preflightResult.notes.join(' ');
          break;
        default:
          return;
      }
    } catch (err) {
      this.error = err instanceof Error ? err.message.slice(0, 240) : String(err).slice(0, 240);
    }
    this.render();
  }

  private preflightResult: GptSovitsSetupCheck | undefined;
  private consentChecked = false;
  private systemVoices: { name: string; good: boolean }[] = [];

  private async onChange(ev: Event): Promise<void> {
    const target = ev.target as HTMLInputElement | HTMLSelectElement | null;
    if (!target) return;
    const kind = target.getAttribute('data-input');
    try {
      if (kind === 'voice-choice') {
        await this.options.suite.updatePrefs({ voice: target.value });
      } else if (kind === 'rate') {
        await this.options.suite.updatePrefs({ rate: Number(target.value) });
      } else if (kind === 'disk-cache') {
        await this.options.suite.updatePrefs({ diskCache: (target as HTMLInputElement).checked });
        this.notice = '';
      } else if (kind === 'cm-consent-toggle') {
        this.consentChecked = (target as HTMLInputElement).checked;
      } else if (kind === 'ref-file') {
        const file = (target as HTMLInputElement).files?.[0];
        if (file) {
          const bytes = new Uint8Array(await file.arrayBuffer());
          const saved = await this.options.suite.store.saveRefAudio(bytes);
          const refInput = this.root?.querySelector<HTMLInputElement>('[data-field="gs-ref"]');
          if (refInput) refInput.value = saved.refAudio;
          this.fieldValues.set('gs-ref', saved.refAudio);
          this.notice = `${this.copy.refFile}: ${saved.mime}`;
        }
      }
    } catch (err) {
      this.error = err instanceof Error ? err.message : 'Invalid setting';
    }
    this.render();
  }

  private field(name: string): string {
    const el = this.root?.querySelector<HTMLInputElement | HTMLSelectElement>(`[data-field="${name}"]`);
    return (el?.value ?? this.fieldValues.get(name) ?? '').trim();
  }

  private checkbox(name: string): boolean {
    const el = this.root?.querySelector<HTMLInputElement>(`[data-field="${name}"]`);
    return Boolean(el?.checked ?? this.fieldValues.get(name) === '1');
  }

  private async addOpenAi(): Promise<void> {
    const baseUrl = this.field('oa-base');
    if (!TtsUrlSchema.safeParse(baseUrl).success) {
      this.error = this.locale === 'zh' ? '地址不合法：请使用 HTTPS，或本机/局域网 HTTP。' : 'Invalid URL: HTTPS or local/LAN HTTP only.';
      return;
    }
    const formatRaw = this.field('oa-format') || 'wav';
    const responseFormat = (OPENAI_FORMATS as readonly string[]).includes(formatRaw) ? (formatRaw as OpenAiAudioFormat) : 'wav';
    const endpoint = await this.options.suite.store.upsertOpenAiEndpoint({
      name: this.field('oa-name') || 'OpenAI TTS',
      baseUrl,
      model: this.field('oa-model') || 'tts-1',
      responseFormat,
      voices: [{ id: 'v1', name: this.field('oa-vname') || this.field('oa-voice') || 'alloy', voice: this.field('oa-voice') || 'alloy' }],
    });
    const key = this.field('oa-key');
    if (key) this.options.suite.secrets.setOpenAiKey(key, endpoint.id);
    this.fieldValues.clear();
    this.notice = this.locale === 'zh' ? 'OpenAI 端点已保存（密钥仅存 SecretStorage）' : 'Endpoint saved (key in SecretStorage only)';
    this.error = '';
  }

  private async testOpenAi(id: string): Promise<void> {
    if (this.testing) return;
    const endpoint = this.options.suite.store.config.openai.find((one) => one.id === id);
    if (!endpoint) return;
    this.testing = true;
    this.testAbort = new AbortController();
    this.render();
    try {
      const result = await this.options.suite.speech.testOpenAiEndpoint(endpoint, undefined, this.testAbort.signal);
      this.notice = result.ok
        ? `${this.copy.testOk} (${result.ms} ms, ${result.bytes ?? 0} B)`
        : `${this.copy.testFail}: ${troubleMessageForKey(this.locale, result.code ?? 'failed', result.detail)}`;
      this.error = result.ok ? '' : this.notice;
    } finally {
      this.testing = false;
    }
  }

  private exportedConfig(): void {
    const cfg = this.options.suite.store.configWithKeys();
    const without = {
      v: cfg.v,
      gptsovits: { ...cfg.gptsovits, apiKey: undefined },
      openai: cfg.openai.map(({ apiKey: _apiKey, ...rest }) => ({ ...rest, hasKey: this.options.suite.secrets.openAiKey(rest.id) !== null })),
    };
    const pre = this.root?.querySelector<HTMLElement>('[data-role="exported-json"]');
    if (pre) pre.textContent = JSON.stringify(without, null, 2);
    this.fieldValues.set('exported-json', JSON.stringify(without));
  }

  private async saveGptSovits(): Promise<void> {
    const baseUrl = this.field('gs-base') || 'http://127.0.0.1:9880';
    if (!isAllowedTtsUrl(baseUrl)) {
      this.error = this.locale === 'zh' ? 'GPT-SoVITS 地址必须是 HTTPS 或本机/局域网 HTTP' : 'URL must be HTTPS or loopback/LAN HTTP';
      return;
    }
    const key = this.field('gs-key');
    if (key) this.options.suite.secrets.setGptSovitsKey(key);
    await this.options.suite.store.updateGptSovits({
      enabled: this.checkbox('gs-enabled'),
      mode: this.field('gs-mode') === 'remote' ? 'remote' : 'local',
      baseUrl,
      installDir: this.field('gs-install'),
      command: this.field('gs-cmd'),
    });
    this.fieldValues.delete('gs-key');
    this.notice = this.locale === 'zh' ? 'GPT-SoVITS 设置已保存' : 'GPT-SoVITS settings saved';
    this.error = '';
  }

  private async probeGptSovits(): Promise<void> {
    const cfg = this.options.suite.store.configWithKeys().gptsovits;
    const status = await this.options.suite.runtime.status(cfg);
    this.notice = status.reachable ? `${this.copy.reachable} (${status.phase})` : `${this.copy.unreachable} (${status.phase})${status.lastError ? `: ${status.lastError}` : ''}`;
    this.render();
  }

  private async addGptVoice(): Promise<void> {
    await this.options.suite.store.upsertGptSovitsVoice({
      name: this.field('gs-vname') || 'Voice',
      refAudio: this.field('gs-ref'),
      promptText: this.field('gs-prompt'),
      promptLang: (['zh', 'en', 'ja', 'ko', 'yue', 'auto'].includes(this.field('gs-plang')) ? this.field('gs-plang') : 'zh') as 'zh',
      textLang: 'auto',
      gptWeights: this.field('gs-gpt') || undefined,
      sovitsWeights: this.field('gs-sovits') || undefined,
    });
    this.notice = this.copy.addGptVoice;
    this.error = '';
  }

  private async importCommunity(): Promise<void> {
    if (!this.checkbox('cm-consent')) {
      this.error = this.locale === 'zh' ? '请先勾选同意授权说明' : 'Please confirm the license notice first';
      return;
    }
    const repo = this.field('cm-repo');
    const path = this.field('cm-path');
    this.error = '';
    this.render();
    try {
      const voice = await this.options.suite.community.import(this.options.suite.store, repo, path, {
        onProgress: (job) => {
          const bar = this.root?.querySelector<HTMLElement>('[data-role="cm-status"]');
          if (bar) bar.textContent = `${job.step} ${job.progress}%`;
        },
      });
      this.notice = `${this.locale === 'zh' ? '音色已导入并通过安全校验' : 'Voice imported'}: ${voice.name}`;
    } catch (err) {
      this.error = err instanceof Error ? err.message : 'import failed';
    }
  }

  private async preview(choice: string): Promise<void> {
    this.stopPreview();
    const token = this.previewToken;
    this.previewChoice = choice;
    this.error = '';
    this.render();
    let specificTrouble: string | undefined;
    const voice = await chosenVoice(
      this.locale,
      choice,
      (problem, detail) => {
        specificTrouble = troubleMessageForKey(this.locale, problem, detail);
      },
      {
        speech: this.options.suite.speech,
        alone: true,
        ...(this.options.playClip ? { playClip: this.options.playClip } : {}),
        ...(this.options.createAudio ? { createAudio: this.options.createAudio } : {}),
      },
    );
    if (token !== this.previewToken) {
      voice?.dispose?.();
      return;
    }
    if (!voice) {
      this.previewChoice = null;
      this.error = specificTrouble ?? (this.locale === 'zh' ? '当前声源不可用（未配置密钥或服务不可达）。' : 'Selected voice is unavailable.');
      this.render();
      return;
    }
    this.previewVoice = voice;
    const sample = this.locale === 'zh' ? '你好，这是选中的朗读声音。' : 'Hello, this is the selected voice.';
    voice.speak(sample, {
      rate: this.options.suite.prefs.rate,
      onStart: () => undefined,
      onProgress: () => undefined,
      onEnd: () => {
        if (token !== this.previewToken) return;
        this.previewChoice = null;
        voice.dispose?.();
        this.render();
      },
      onFail: () => {
        if (token !== this.previewToken) return;
        this.previewChoice = null;
        this.error = specificTrouble ?? (this.locale === 'zh' ? '试听失败：所选声音没有念出来（未切换成其他声音）。' : 'Preview failed for the selected voice (no fallback substituted).');
        voice.dispose?.();
        this.render();
      },
    });
  }

  private render(): void {
    const root = this.root;
    if (!root) return;
    const doc = root.ownerDocument;
    const prefs = this.options.suite.prefs;
    root.replaceChildren();
    root.appendChild(createEl('h3', { text: this.copy.title }, doc));
    root.appendChild(createDiv({ className: 'dsh-grind-voice-hint', text: this.copy.voiceHint }, doc));
    if (this.error) root.appendChild(createDiv({ className: 'dsh-grind-voice-error', text: this.error, attrs: { 'data-role': 'error' } }, doc));
    if (this.notice) root.appendChild(createDiv({ className: 'dsh-grind-voice-notice', text: this.notice, attrs: { 'data-role': 'notice' } }, doc));

    const voiceLabel = createEl('label', { text: `${this.copy.voiceLabel}: ` }, doc);
    const select = createEl('select', { attrs: { 'data-input': 'voice-choice', 'data-field': 'voice-choice' } }, doc);
    const options: { value: string; label: string }[] = [
      { value: 'system', label: this.locale === 'zh' ? '电脑自带语音自动选择（免费本机）' : 'System local voice auto (free)' },
      ...this.systemVoices.map((v) => ({ value: `system:${v.name}`, label: `系统 · ${v.name}` })),
      { value: 'deepseek:stella', label: `DeepSeek Stella (${this.locale === 'zh' ? '按字数计费' : 'billed per char'})` },
      { value: 'deepseek:tide', label: `DeepSeek Tide (${this.locale === 'zh' ? '按字数计费' : 'billed per char'})` },
      ...this.options.suite.store.config.gptsovits.voices.map((v) => ({ value: `gptsovits:${v.id}`, label: `GPT-SoVITS · ${v.name}` })),
      ...this.options.suite.store.config.openai.flatMap((ep) => ep.voices.map((v) => ({ value: `openai:${ep.id}:${v.id}`, label: `OpenAI · ${ep.name} · ${v.name}` }))),
    ];
    const known = new Set(options.map((o) => o.value));
    for (const item of options) {
      const opt = createEl('option', { text: item.label, attrs: { value: item.value } }, doc);
      if (prefs.voice === item.value || (prefs.voice === 'system' && item.value === 'system')) opt.setAttribute('selected', '');
      if (prefs.voice === item.value) opt.selected = true;
      select.appendChild(opt);
    }
    if (!known.has(prefs.voice)) {
      const opt = createEl('option', { text: prefs.voice, attrs: { value: prefs.voice } }, doc);
      opt.selected = true;
      select.appendChild(opt);
    }
    voiceLabel.appendChild(select);
    root.appendChild(voiceLabel);

    const rateLabel = createEl('label', { text: `${this.copy.rateLabel}: ` }, doc);
    const rateSel = createEl('select', { attrs: { 'data-input': 'rate' } }, doc);
    for (const r of [0.75, 1, 1.25, 1.5, 2]) {
      const opt = createEl('option', { text: `${r}x`, attrs: { value: String(r) } }, doc);
      opt.selected = prefs.rate === r;
      rateSel.appendChild(opt);
    }
    rateLabel.appendChild(rateSel);
    root.appendChild(rateLabel);
    root.appendChild(this.button('preview-choice', this.copy.preview, 'preview-choice'));
    root.appendChild(this.button('stop-preview', this.copy.stopPreview, 'stop-preview'));
    root.appendChild(createDiv({ className: 'dsh-grind-voice-status', text: this.previewChoice ? this.previewChoice : '' }, doc));

    // DeepSeek key
    root.appendChild(createEl('h4', { text: this.copy.deepseekKeyLabel }, doc));
    root.appendChild(createDiv({ text: `${this.copy.deepseekKeyHint} · ${this.options.suite.secrets.hasDeepSeekKey() ? this.copy.keyConfigured : this.copy.keyMissing}` }, doc));
    const keyInput = this.textInput('deepseek-key', this.copy.keyPlaceholder, 'password');
    root.appendChild(keyInput);
    root.appendChild(this.button('save-deepseek-key', this.copy.saveKey));

    // OpenAI endpoints
    root.appendChild(createEl('h4', { text: this.copy.openaiTitle }, doc));
    root.appendChild(createDiv({ text: this.copy.openaiHint }, doc));
    for (const ep of this.options.suite.store.toOpenAiViews()) {
      const row = createDiv({ className: 'dsh-grind-oa-endpoint', attrs: { 'data-endpoint-id': ep.id } }, doc);
      row.appendChild(createDiv({ text: `${ep.name} · ${ep.baseUrl} · ${ep.model} · ${ep.hasKey ? this.copy.hasKey : this.copy.noKey}` }, doc));
      row.appendChild(this.button('test-openai', this.testing ? this.copy.testing : this.copy.testEndpoint, ep.id));
      row.appendChild(this.button('delete-openai', this.copy.delete, ep.id));
      root.appendChild(row);
    }
    root.appendChild(this.textInput('oa-name', this.copy.endpointName));
    root.appendChild(this.textInput('oa-base', `${this.copy.baseUrl} (https://.../v1)`));
    root.appendChild(this.textInput('oa-model', this.copy.model));
    root.appendChild(this.textInput('oa-format', this.copy.format));
    root.appendChild(this.textInput('oa-vname', this.copy.voiceName));
    root.appendChild(this.textInput('oa-voice', this.copy.voiceId));
    root.appendChild(this.textInput('oa-key', this.copy.keyPlaceholder, 'password'));
    root.appendChild(this.button('add-openai', this.copy.addEndpoint));
    root.appendChild(this.button('export-config', this.copy.exportConfig));
    root.appendChild(createEl('pre', { attrs: { 'data-role': 'exported-json' } }, doc));

    // GPT-SoVITS
    const gs = this.options.suite.store.config.gptsovits;
    root.appendChild(createEl('h4', { text: this.copy.gptTitle }, doc));
    root.appendChild(createDiv({ text: this.copy.gptHint }, doc));
    const enabledWrap = createEl('label', { text: this.copy.enabled }, doc);
    const enabledBox = createEl('input', { attrs: { type: 'checkbox', 'data-field': 'gs-enabled' } }, doc);
    enabledBox.checked = gs.enabled;
    enabledWrap.appendChild(enabledBox);
    root.appendChild(enabledWrap);
    const modeSel = createEl('select', { attrs: { 'data-field': 'gs-mode' } }, doc);
    for (const m of ['local', 'remote']) {
      const opt = createEl('option', { text: m === 'local' ? this.copy.modeLocal : this.copy.modeRemote, attrs: { value: m } }, doc);
      opt.selected = gs.mode === m;
      modeSel.appendChild(opt);
    }
    root.appendChild(modeSel);
    root.appendChild(this.textInput('gs-base', this.copy.baseUrl, 'text', gs.baseUrl));
    root.appendChild(this.textInput('gs-install', this.copy.installDir, 'text', gs.installDir));
    root.appendChild(this.textInput('gs-cmd', this.copy.command, 'text', gs.command));
    root.appendChild(this.textInput('gs-key', `${this.locale === 'zh' ? 'GPT-SoVITS API Key（可选，存 SecretStorage）' : 'GPT-SoVITS API key (optional, SecretStorage)'}` , 'password'));
    root.appendChild(this.button('save-gptsovits', this.copy.saveGpt));
    root.appendChild(this.button('probe-gptsovits', this.copy.probeGpt));
    root.appendChild(this.textInput('gs-vname', this.copy.voiceName));
    root.appendChild(this.textInput('gs-ref', this.copy.refAudio));
    root.appendChild(createEl('input', { attrs: { type: 'file', accept: 'audio/*', 'data-input': 'ref-file' } }, doc));
    root.appendChild(this.textInput('gs-prompt', this.copy.promptText));
    root.appendChild(this.textInput('gs-plang', this.copy.promptLang, 'text', 'zh'));
    root.appendChild(this.textInput('gs-gpt', this.copy.weightsHint));
    root.appendChild(this.textInput('gs-sovits', 'sovits.pth path'));
    root.appendChild(this.button('add-gpt-voice', this.copy.addGptVoice));

    // Community voices
    root.appendChild(createEl('h4', { text: this.copy.communityTitle }, doc));
    root.appendChild(createDiv({ text: this.copy.communityHint }, doc));
    const notice = this.options.suite.community.licenseNotice()[this.locale];
    root.appendChild(createDiv({ className: 'dsh-grind-license', text: notice, attrs: { 'data-role': 'license-notice' } }, doc));
    for (const col of this.options.suite.community.listsView().collections) {
      root.appendChild(createDiv({ text: `${col.label} · ${col.by} · ${col.license} · ${col.revision.slice(0, 8)}`, attrs: { 'data-collection': col.repo } }, doc));
    }
    for (const item of this.options.suite.community.listsView().reviewed) {
      root.appendChild(createDiv({ text: `${item.name} · ${item.by} · ${item.license}`, attrs: { 'data-reviewed': item.path } }, doc));
    }
    root.appendChild(this.textInput('cm-repo', this.copy.browseRepo, 'text', this.options.suite.community.listsView().collections[0]?.repo ?? ''));
    root.appendChild(this.textInput('cm-path', this.copy.importPath));
    const consentLabel = createEl('label', { text: this.copy.consent }, doc);
    const cmConsentBox = createEl('input', { attrs: { type: 'checkbox', 'data-field': 'cm-consent', 'data-input': 'cm-consent-toggle' } }, doc);
    cmConsentBox.checked = this.consentChecked;
    consentLabel.appendChild(cmConsentBox);
    root.appendChild(consentLabel);
    const importBtn = this.button('import-community', this.copy.importBtn);
    if (!this.checkbox('cm-consent')) importBtn.setAttribute('disabled', '');
    root.appendChild(importBtn);
    root.appendChild(this.button('cancel-community', this.copy.cancelImport));
    root.appendChild(createDiv({ text: this.options.suite.community.job().state, attrs: { 'data-role': 'cm-status' } }, doc));
    const link = createEl('a', { text: this.copy.formLink, attrs: { href: VOICE_FORM_URL, target: '_blank', rel: 'noopener noreferrer', 'data-action': 'open-voice-form' } }, doc);
    root.appendChild(link);

    // Cache
    root.appendChild(createEl('h4', { text: this.copy.cacheTitle }, doc));
    root.appendChild(createDiv({ text: this.copy.cacheHint }, doc));
    const cacheLabel = createEl('label', { text: this.copy.diskCache }, doc);
    const cacheBox = createEl('input', { attrs: { type: 'checkbox', 'data-input': 'disk-cache' } }, doc);
    cacheBox.checked = prefs.diskCache;
    cacheLabel.appendChild(cacheBox);
    root.appendChild(cacheLabel);
    root.appendChild(createDiv({ text: prefs.diskCache ? this.copy.cacheDisk : this.copy.cacheDefault, attrs: { 'data-role': 'cache-mode' } }, doc));
    root.appendChild(this.button('clear-cache', this.copy.clearCache));
  }

  private button(action: string, text: string, id?: string): HTMLButtonElement {
    const doc = this.root?.ownerDocument ?? window.document;
    return createEl('button', { text, attrs: { type: 'button', 'data-action': action, ...(id ? { 'data-id': id } : {}) } }, doc);
  }

  private textInput(field: string, placeholder: string, type = 'text', value?: string): HTMLInputElement {
    const doc = this.root?.ownerDocument ?? window.document;
    const initial = value ?? this.fieldValues.get(field) ?? '';
    const input = createEl('input', { attrs: { type, 'data-field': field, placeholder, value: initial } }, doc);
    input.value = initial;
    return input;
  }

}
