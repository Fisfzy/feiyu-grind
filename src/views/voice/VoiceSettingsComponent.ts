import { Component, Platform } from 'obsidian';

import type { Locale } from '../../core/model/lecture/types';
import { isAllowedTtsUrl, OPENAI_FORMATS, TtsUrlSchema } from '../../core/model/tts';
import type { OpenAiAudioFormat, OpenAiTtsEndpointView } from '../../core/model/tts-types';
import type { VoiceField, VoiceKind, VoiceRow } from '../../core/model/voices/kind';
import { LANG, withoutBlanks } from '../../core/model/voices/kind';
import { kindOf, VOICE_KINDS } from '../../core/model/voices/kinds';
import { VOICE_FORM_URL } from '../../core/voice/community';
import { isSecretExtraField } from '../../core/voice/configStore';
import { SpeechError } from '../../core/voice/errors';
import { chosenVoice, listVoices, type PlayClipFn, type Voice } from '../../core/voice/playback';
import { checkGptSovitsSetup, type GptSovitsSetupCheck } from '../../core/voice/preflight';
import type { VoiceSuite } from '../../core/voice/suite';
import { createDiv, createEl, createSpan } from '../shared/dom';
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
type ServiceGroup = 'all' | 'cn' | 'abroad' | 'home' | 'any';

interface DraftVoiceRow {
  readonly id?: string | undefined;
  name: string;
  voice: string;
  model: string;
}

interface ServiceFormState {
  baseUrl: string;
  apiKey: string;
  model: string;
  format: OpenAiAudioFormat;
  name: string;
  extra: Record<string, string>;
  picked: Set<string>;
  rows: DraftVoiceRow[];
}

const SERVICE_GROUPS: readonly { id: ServiceGroup; zh: string; en: string }[] = [
  { id: 'all', zh: '全部分类', en: 'All categories' },
  { id: 'cn', zh: '国内服务', en: 'China services' },
  { id: 'abroad', zh: '国外服务', en: 'International services' },
  { id: 'home', zh: '本地 / 家里电脑', en: 'Local / home computer' },
  { id: 'any', zh: '自定义接口', en: 'Custom HTTP / OpenAI-compatible' },
];

function blankRow(): DraftVoiceRow {
  return { name: '', voice: '', model: '' };
}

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

  private serviceGroup: ServiceGroup = 'all';
  private serviceKindId = 'mimo';
  private serviceDraft: ServiceFormState;
  private serviceSavedIds = new Map<string, string>();
  private editingServiceId: string | null = null;
  private editingHasKey = false;
  private foundVoices: VoiceRow[] | null = null;
  private fetchingVoices = false;
  private voicesAbort: AbortController | undefined;
  private voicesToken = 0;

  private preflightResult: GptSovitsSetupCheck | undefined;
  private consentChecked = false;
  private systemVoices: { name: string; good: boolean }[] = [];

  constructor(private readonly options: VoiceSettingsOptions) {
    super();
    this.locale = options.locale ?? 'zh';
    this.copy = VOICE_SETTINGS_COPY[this.locale];
    const initialKind = kindOf(this.serviceKindId) ?? VOICE_KINDS[0]!;
    this.serviceKindId = initialKind.id;
    this.serviceDraft = this.draftForKind(initialKind);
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
      this.isLoaded = false;
      this.stopPreview();
      this.testAbort?.abort();
      this.voicesAbort?.abort();
      this.voicesToken += 1;
      this.serviceDraft.apiKey = '';
      this.fieldValues.clear();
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
    this.voicesAbort?.abort();
    this.voicesToken += 1;
    this.serviceDraft.apiKey = '';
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

  private draftForKind(kind: VoiceKind, saved?: OpenAiTtsEndpointView): ServiceFormState {
    const extra: Record<string, string> = {};
    for (const field of kind.fields ?? []) {
      if (field.start !== undefined) extra[field.id] = field.start;
    }
    for (const [key, value] of Object.entries(saved?.extra ?? {})) {
      if (!isSecretExtraField(key)) extra[key] = value;
    }
    if (extra.lang === undefined) extra.lang = 'auto';
    const known = new Set(kind.voices.map((one) => one.voice));
    if (!saved) {
      return {
        baseUrl: kind.base,
        apiKey: '',
        model: kind.id === 'openai-like' ? 'tts-1' : (kind.models[0] ?? ''),
        format: kind.formats[0] ?? 'wav',
        name: kind.name[this.locale === 'zh' ? 'zh' : 'en'],
        extra,
        picked: new Set(kind.voices.map((one) => one.voice)),
        rows: kind.voices.length > 0 ? [] : [blankRow()],
      };
    }
    const mine = saved.voices.filter((one) => known.has(one.voice));
    const rows = saved.voices
      .filter((one) => !known.has(one.voice))
      .map((one) => ({ id: one.id, name: one.name, voice: one.voice, model: one.model ?? '' }));
    return {
      baseUrl: saved.baseUrl,
      apiKey: '',
      model: saved.model,
      format: saved.responseFormat,
      name: saved.name,
      extra,
      picked: new Set(mine.map((one) => one.voice)),
      rows: rows.length > 0 || mine.length > 0 ? rows : [blankRow()],
    };
  }

  private chooseServiceKind(id: string, group?: ServiceGroup): void {
    const next = kindOf(id);
    if (!next) return;
    this.serviceKindId = next.id;
    if (group) this.serviceGroup = group;
    else if (this.serviceGroup !== 'all' && next.where !== this.serviceGroup) this.serviceGroup = next.where;
    this.serviceDraft = this.draftForKind(next);
    this.serviceSavedIds = new Map();
    this.editingServiceId = null;
    this.editingHasKey = false;
    this.foundVoices = null;
    this.voicesAbort?.abort();
    this.voicesToken += 1;
    this.fetchingVoices = false;
  }

  private loadEndpointIntoForm(endpoint: OpenAiTtsEndpointView, clearFound: boolean): void {
    const kind = kindOf(endpoint.kind) ?? kindOf('openai-like')!;
    this.serviceKindId = kind.id;
    if (this.serviceGroup !== 'all' && this.serviceGroup !== kind.where) this.serviceGroup = kind.where;
    this.serviceDraft = this.draftForKind(kind, endpoint);
    this.serviceSavedIds = new Map();
    const known = new Set(kind.voices.map((one) => one.voice));
    for (const one of endpoint.voices) {
      if (known.has(one.voice)) this.serviceSavedIds.set(one.voice, one.id);
    }
    this.editingServiceId = endpoint.id;
    this.editingHasKey = this.options.suite.store.mainKeyFor(endpoint.kind, endpoint.id) !== null;
    if (clearFound) this.foundVoices = null;
    this.error = '';
  }

  private syncServiceFormFromDom(): void {
    const root = this.root;
    if (!root) return;
    const inputValue = (selector: string): string | undefined => {
      const el = root.querySelector<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>(selector);
      return el?.value;
    };
    const base = inputValue('[data-field="svc-base"]');
    if (base !== undefined) this.serviceDraft.baseUrl = base;
    const name = inputValue('[data-field="svc-name"]');
    if (name !== undefined) this.serviceDraft.name = name;
    const key = inputValue('[data-field="svc-key"]');
    if (key !== undefined) this.serviceDraft.apiKey = key;
    const model = inputValue('[data-field="svc-model"]');
    if (model !== undefined) this.serviceDraft.model = model;
    const format = inputValue('[data-field="svc-format"]');
    if (format && (OPENAI_FORMATS as readonly string[]).includes(format)) this.serviceDraft.format = format as OpenAiAudioFormat;
    const lang = inputValue('[data-field="svc-lang"]');
    if (lang !== undefined) this.serviceDraft.extra.lang = lang;
    for (const el of root.querySelectorAll<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>('[data-svc-extra]')) {
      const fieldId = el.getAttribute('data-svc-extra');
      if (fieldId) this.serviceDraft.extra[fieldId] = el.value;
    }
    const rowEls = [...root.querySelectorAll<HTMLElement>('[data-cv-row]')];
    if (rowEls.length > 0 || root.querySelector('[data-role="custom-voices"]')) {
      this.serviceDraft.rows = rowEls.map((rowEl, index) => {
        const prev = this.serviceDraft.rows[index];
        const cell = (k: string): string => rowEl.querySelector<HTMLInputElement>(`[data-cv="${k}"]`)?.value ?? '';
        return { ...(prev?.id ? { id: prev.id } : {}), name: cell('name'), voice: cell('voice'), model: cell('model') };
      });
    }
  }

  private syncLegacyFromDom(): void {
    const root = this.root;
    if (!root) return;
    for (const el of root.querySelectorAll<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>('[data-field]')) {
      const key = el.getAttribute('data-field');
      if (!key || key.startsWith('svc-')) continue;
      if (el instanceof HTMLInputElement && el.type === 'checkbox') continue;
      if (key === 'voice-choice' || key === 'rate') continue;
      this.fieldValues.set(key, el.value);
    }
    const box = root.querySelector<HTMLInputElement>('[data-field="cm-consent"]');
    if (box) this.consentChecked = box.checked;
  }

  private async onClick(ev: MouseEvent): Promise<void> {
    const target = ev.target as HTMLElement | null;
    const button = target?.closest<HTMLElement>('[data-action]');
    if (!button || !this.root) return;
    if (button.getAttribute('data-action') === 'open-voice-form') ev.preventDefault();
    const action = button.getAttribute('data-action');
    const id = button.getAttribute('data-id') ?? '';
    this.syncLegacyFromDom();
    this.syncServiceFormFromDom();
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
        case 'preview-service-voice':
          await this.preview(id);
          break;
        case 'use-service-voice':
          await this.options.suite.updatePrefs({ voice: id });
          this.notice = this.locale === 'zh' ? '已选用该声音' : 'Voice selected';
          this.error = '';
          break;
        case 'service-group': {
          const group = (id || 'all') as ServiceGroup;
          this.serviceGroup = group;
          if (group !== 'all') {
            const first = VOICE_KINDS.find((one) => one.where === group);
            if (first) this.chooseServiceKind(first.id, group);
          }
          break;
        }
        case 'choose-service-kind':
          this.chooseServiceKind(id);
          break;
        case 'toggle-ready-voice': {
          const next = new Set(this.serviceDraft.picked);
          if (!next.delete(id)) next.add(id);
          this.serviceDraft.picked = next;
          break;
        }
        case 'add-custom-voice':
          this.serviceDraft.rows = [...this.serviceDraft.rows, blankRow()];
          break;
        case 'remove-custom-voice': {
          const at = Number(id);
          if (Number.isInteger(at) && at >= 0 && at < this.serviceDraft.rows.length) {
            this.serviceDraft.rows = this.serviceDraft.rows.filter((_, index) => index !== at);
          }
          break;
        }
        case 'add-found-voice':
          this.addFoundVoice();
          break;
        case 'fetch-service-voices':
          await this.fetchServiceVoices();
          break;
        case 'save-service':
          await this.saveService();
          break;
        case 'edit-service': {
          const ep = this.options.suite.store.toOpenAiViews().find((one) => one.id === id);
          if (ep) this.loadEndpointIntoForm(ep, true);
          break;
        }
        case 'cancel-service-edit': {
          const current = this.serviceKindId;
          this.chooseServiceKind(current, this.serviceGroup);
          this.error = '';
          this.notice = '';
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
          if (this.editingServiceId === id) this.chooseServiceKind(this.serviceKindId, this.serviceGroup);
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
      this.error = this.describeError(err);
    }
    this.render();
  }

  private describeError(err: unknown): string {
    const isZh = this.locale === 'zh';
    if (err instanceof SpeechError) return troubleMessageForKey(this.locale, err.code, err.detail);
    const raw = err instanceof Error ? err.message : String(err);
    const secrets = [
      this.serviceDraft.apiKey,
      ...Object.entries(this.serviceDraft.extra).filter(([k]) => isSecretExtraField(k)).map(([, v]) => v),
    ].filter((one) => one.length >= 4);
    let safe = raw;
    for (const secret of secrets) safe = safe.split(secret).join('***');
    return (safe || (isZh ? '操作失败' : 'Operation failed')).slice(0, 300);
  }

  private async onChange(ev: Event): Promise<void> {
    const target = ev.target as HTMLInputElement | HTMLSelectElement | null;
    if (!target) return;
    const inputKind = target.getAttribute('data-input');
    this.syncLegacyFromDom();
    this.syncServiceFormFromDom();
    try {
      if (inputKind === 'service-kind') {
        this.chooseServiceKind(target.value);
      } else if (inputKind === 'service-group') {
        const group = (target.value || 'all') as ServiceGroup;
        this.serviceGroup = group;
        if (group !== 'all') {
          const first = VOICE_KINDS.find((one) => one.where === group);
          if (first) this.chooseServiceKind(first.id, group);
        }
      } else if (inputKind === 'voice-choice') {
        await this.options.suite.updatePrefs({ voice: target.value });
      } else if (inputKind === 'rate') {
        await this.options.suite.updatePrefs({ rate: Number(target.value) });
      } else if (inputKind === 'disk-cache') {
        await this.options.suite.updatePrefs({ diskCache: (target as HTMLInputElement).checked });
        this.notice = '';
      } else if (inputKind === 'cm-consent-toggle') {
        this.consentChecked = (target as HTMLInputElement).checked;
        this.fieldValues.set('cm-consent', this.consentChecked ? '1' : '0');
      } else if (inputKind === 'ref-file') {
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
      this.error = this.describeError(err);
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

  private extraValuesForRequest(kind: VoiceKind): Record<string, string> {
    const extra: Record<string, string> = {};
    for (const [key, value] of Object.entries(this.serviceDraft.extra)) {
      const clean = value.trim();
      if (!clean) continue;
      if (key === 'lang' && clean === 'auto') continue;
      extra[key] = clean;
    }
    if (kind.id === 'openai-like') delete extra.lang;
    return extra;
  }

  private missingServiceInput(kind: VoiceKind, checkVoices: boolean, voicesCount = 0): string | null {
    const isZh = this.locale === 'zh';
    const base = this.serviceDraft.baseUrl.trim();
    if (!base || base.length > 400 || !TtsUrlSchema.safeParse(withoutBlanks(base)).success || !isAllowedTtsUrl(withoutBlanks(base))) {
      return isZh ? '地址不合法：请使用 HTTPS，或本机/局域网 HTTP。' : 'Invalid URL: HTTPS or local/LAN HTTP only.';
    }
    const needsKey = kind.key === 'need' && !this.serviceDraft.apiKey.trim() && !this.editingHasKey;
    if (needsKey) {
      const label = kind.keyName ?? 'API Key';
      return isZh ? `还没填 ${label}。` : `Add the ${label} first.`;
    }
    for (const field of kind.fields ?? []) {
      if (field.id === 'lang' || field.maybe) continue;
      const value = (this.serviceDraft.extra[field.id] ?? '').trim();
      if (value) continue;
      const savedExtra = this.editingServiceId && isSecretExtraField(field.id)
        ? this.options.suite.secrets.endpointExtraSecret(this.editingServiceId, field.id)
        : null;
      if (savedExtra) continue;
      return isZh ? `还没填「${field.name.zh}」。` : `Fill in “${field.name.en}” first.`;
    }
    if (checkVoices && voicesCount === 0) return isZh ? '至少要有一个声音。' : 'Add at least one voice.';
    return null;
  }

  private addFoundVoice(): void {
    const select = this.root?.querySelector<HTMLSelectElement>('[data-field="svc-found-voice"]');
    const voice = select?.value || this.foundVoices?.[0]?.voice || '';
    const one = this.foundVoices?.find((row) => row.voice === voice);
    if (!one) return;
    const kind = kindOf(this.serviceKindId);
    if (!kind) return;
    if (kind.voices.some((ready) => ready.voice === one.voice)) {
      const next = new Set(this.serviceDraft.picked);
      next.add(one.voice);
      this.serviceDraft.picked = next;
    } else if (!this.serviceDraft.rows.some((row) => row.voice === one.voice)) {
      this.serviceDraft.rows = [
        ...this.serviceDraft.rows.filter((row) => row.voice.trim()),
        { name: one.name, voice: one.voice, model: '' },
      ];
    }
    this.notice = '';
    this.error = '';
  }

  private async fetchServiceVoices(): Promise<void> {
    if (this.fetchingVoices) return;
    const kind = kindOf(this.serviceKindId);
    if (!kind) return;
    const missing = this.missingServiceInput(kind, false);
    if (missing) {
      this.error = missing;
      this.notice = '';
      this.render();
      return;
    }
    this.fetchingVoices = true;
    this.error = '';
    this.notice = '';
    this.voicesAbort?.abort();
    const controller = new AbortController();
    this.voicesAbort = controller;
    const token = ++this.voicesToken;
    this.render();
    try {
      const extra = { ...this.serviceDraft.extra };
      for (const key of Object.keys(extra)) if (!extra[key]?.trim()) delete extra[key];
      const apiKey = this.serviceDraft.apiKey.trim();
      const rows = await this.options.suite.speech.listServiceVoices({
        ...(this.editingServiceId ? { id: this.editingServiceId } : {}),
        kind: kind.id,
        baseUrl: this.serviceDraft.baseUrl.trim(),
        ...(apiKey ? { apiKey } : {}),
        extra,
        model: this.serviceDraft.model.trim(),
        responseFormat: this.serviceDraft.format,
      }, this.locale, controller.signal);
      if (!this.isLoaded || token !== this.voicesToken) return;
      this.foundVoices = rows;
      this.notice = this.locale === 'zh'
        ? `已取回 ${rows.length} 个声音，从列表里选一个加进来（或重复添加多个）。`
        : `Fetched ${rows.length} voices. Pick one from the list to add it.`;
      this.error = '';
    } catch (err) {
      if (!this.isLoaded || token !== this.voicesToken || controller.signal.aborted) return;
      this.error = this.describeError(err);
      this.notice = '';
    } finally {
      if (token === this.voicesToken) this.fetchingVoices = false;
    }
    if (this.isLoaded) this.render();
  }

  private async saveService(): Promise<void> {
    const kind = kindOf(this.serviceKindId);
    if (!kind) return;
    const ownRows = this.serviceDraft.rows.filter((row) => row.voice.trim());
    const voicesCount = kind.voices.filter((one) => this.serviceDraft.picked.has(one.voice)).length + ownRows.length;
    const missing = this.missingServiceInput(kind, true, voicesCount);
    if (missing) {
      this.error = missing;
      this.notice = '';
      this.render();
      return;
    }
    const voices = [
      ...kind.voices.filter((one) => this.serviceDraft.picked.has(one.voice)).map((one) => ({
        ...(this.serviceSavedIds.get(one.voice) ? { id: this.serviceSavedIds.get(one.voice)! } : {}),
        name: one.name,
        voice: one.voice,
        ...(one.model ? { model: one.model } : {}),
      })),
      ...ownRows.map((row) => ({
        ...(row.id ? { id: row.id } : {}),
        name: row.name.trim() || row.voice.trim(),
        voice: row.voice.trim(),
        ...(row.model.trim() ? { model: row.model.trim() } : {}),
      })),
    ].slice(0, 64);
    const baseUrl = this.serviceDraft.baseUrl.trim();
    const saved = await this.options.suite.store.upsertOpenAiEndpoint({
      ...(this.editingServiceId ? { id: this.editingServiceId } : {}),
      kind: kind.id,
      extra: this.extraValuesForRequest(kind),
      name: this.serviceDraft.name.trim() || kind.name[this.locale === 'zh' ? 'zh' : 'en'],
      baseUrl,
      model: this.serviceDraft.model.trim(),
      responseFormat: this.serviceDraft.format,
      voices,
    });
    const key = this.serviceDraft.apiKey.trim();
    if (key) this.options.suite.secrets.setOpenAiKey(key, saved.id);
    const view = this.options.suite.store.toOpenAiViews().find((one) => one.id === saved.id) ?? { ...saved, hasKey: Boolean(key) };
    this.loadEndpointIntoForm(view, false);
    this.fieldValues.delete('svc-key');
    this.notice = this.locale === 'zh'
      ? '配音服务已保存（API Key 只存 SecretStorage）。可试听或点「选用」。'
      : 'Service saved (API key in SecretStorage only). Preview or choose a voice.';
    this.error = '';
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
    const cfg = this.options.suite.store.config;
    const without = {
      v: cfg.v,
      gptsovits: { ...cfg.gptsovits, apiKey: undefined },
      openai: cfg.openai.map((ep) => ({
        ...ep,
        extra: Object.fromEntries(Object.entries(ep.extra ?? {}).filter(([key]) => !isSecretExtraField(key))),
        hasKey: this.options.suite.store.mainKeyFor(ep.kind, ep.id) !== null,
      })),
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
    if (!root || !this.isLoaded) return;
    const doc = root.ownerDocument;
    const prefs = this.options.suite.prefs;
    root.replaceChildren();
    root.appendChild(createEl('h3', { text: this.copy.title }, doc));
    root.appendChild(createDiv({ className: 'dsh-grind-voice-hint', text: this.copy.voiceHint }, doc));
    root.appendChild(createDiv({ className: 'dsh-grind-voice-error', text: this.error, attrs: { 'data-role': 'error', ...(this.error ? { role: 'alert' } : {}) } }, doc));
    root.appendChild(createDiv({ className: 'dsh-grind-voice-notice', text: this.notice, attrs: { 'data-role': 'notice' } }, doc));

    const voiceLabel = createEl('label', { text: `${this.copy.voiceLabel}: ` }, doc);
    const select = createEl('select', { attrs: { 'data-input': 'voice-choice', 'data-field': 'voice-choice' } }, doc);
    const options: { value: string; label: string }[] = [
      { value: 'system', label: this.locale === 'zh' ? '电脑自带语音自动选择（免费本机）' : 'System local voice auto (free)' },
      ...this.systemVoices.map((v) => ({ value: `system:${v.name}`, label: `系统 · ${v.name}` })),
      { value: 'deepseek:stella', label: `DeepSeek Stella (${this.locale === 'zh' ? '按字数计费' : 'billed per char'})` },
      { value: 'deepseek:tide', label: `DeepSeek Tide (${this.locale === 'zh' ? '按字数计费' : 'billed per char'})` },
      ...this.options.suite.store.config.gptsovits.voices.map((v) => ({ value: `gptsovits:${v.id}`, label: `GPT-SoVITS · ${v.name}` })),
      ...this.options.suite.store.toOpenAiViews().flatMap((ep) => ep.voices.map((v) => ({
        value: `openai:${ep.id}:${v.id}`,
        label: `${kindOf(ep.kind)?.name[this.locale === 'zh' ? 'zh' : 'en'] ?? 'OpenAI'} · ${ep.name} · ${v.name}`,
      }))),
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

    root.appendChild(this.renderServiceCenter(doc));

    // DeepSeek key
    root.appendChild(createEl('h4', { text: this.copy.deepseekKeyLabel }, doc));
    root.appendChild(createDiv({ text: `${this.copy.deepseekKeyHint} · ${this.options.suite.secrets.hasDeepSeekKey() ? this.copy.keyConfigured : this.copy.keyMissing}` }, doc));
    root.appendChild(this.textInput('deepseek-key', this.copy.keyPlaceholder, 'password'));
    root.appendChild(this.button('save-deepseek-key', this.copy.saveKey));

    // OpenAI endpoints (legacy-compatible quick form)
    root.appendChild(createEl('h4', { text: this.copy.openaiTitle }, doc));
    root.appendChild(createDiv({ text: this.copy.openaiHint }, doc));
    for (const ep of this.options.suite.store.toOpenAiViews()) {
      const row = createDiv({ className: 'dsh-grind-oa-endpoint', attrs: { 'data-endpoint-id': ep.id } }, doc);
      row.appendChild(createDiv({ text: `${ep.name} · ${kindOf(ep.kind)?.name[this.locale === 'zh' ? 'zh' : 'en'] ?? 'OpenAI'} · ${ep.baseUrl} · ${ep.model} · ${ep.hasKey ? this.copy.hasKey : this.copy.noKey}` }, doc));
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
    root.appendChild(this.textInput('gs-key', this.locale === 'zh' ? 'GPT-SoVITS API Key（可选，存 SecretStorage）' : 'GPT-SoVITS API key (optional, SecretStorage)', 'password'));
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
    if (!this.consentChecked) importBtn.setAttribute('disabled', '');
    root.appendChild(importBtn);
    root.appendChild(this.button('cancel-community', this.copy.cancelImport));
    root.appendChild(createDiv({ text: this.options.suite.community.job().state, attrs: { 'data-role': 'cm-status' } }, doc));
    root.appendChild(createEl('a', { text: this.copy.formLink, attrs: { href: VOICE_FORM_URL, target: '_blank', rel: 'noopener noreferrer', 'data-action': 'open-voice-form' } }, doc));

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

  private renderServiceCenter(doc: Document): HTMLElement {
    const zh = this.locale === 'zh';
    const kind = kindOf(this.serviceKindId) ?? VOICE_KINDS[0]!;
    const section = createDiv({ className: 'dsh-grind-service-center', attrs: { 'data-role': 'service-center' } }, doc);
    section.appendChild(createEl('h4', { text: zh ? '配音服务引擎' : 'Voice services' }, doc));
    section.appendChild(createDiv({
      text: zh
        ? '按分类挑选服务、填写 Key 与接口参数、拉取音色列表并指定朗读语种；API Key 只保存在 SecretStorage。'
        : 'Pick a service by category, enter its key and options, fetch voices and choose the spoken language. Keys stay in SecretStorage.',
      className: 'dsh-grind-voice-hint',
    }, doc));

    // Configured services with their voices
    const views = this.options.suite.store.toOpenAiViews();
    if (views.length > 0) {
      const list = createDiv({ className: 'dsh-grind-service-list', attrs: { 'data-role': 'configured-services' } }, doc);
      for (const ep of views) {
        const card = createDiv({ className: 'dsh-grind-service-card', attrs: { 'data-service-id': ep.id } }, doc);
        const title = kindOf(ep.kind)?.name[zh ? 'zh' : 'en'] ?? 'OpenAI';
        card.appendChild(createDiv({ text: `${ep.name} · ${title} · ${ep.model || '-'}` }, doc));
        card.appendChild(this.button('edit-service', zh ? '编辑' : 'Edit', ep.id));
        card.appendChild(this.button('delete-openai', zh ? '删除' : 'Delete', ep.id));
        for (const v of ep.voices) {
          const choice = `openai:${ep.id}:${v.id}`;
          const active = this.options.suite.prefs.voice === choice;
          const item = createDiv({ className: 'dsh-grind-service-voice', attrs: { 'data-voice-id': v.id } }, doc);
          item.appendChild(createSpan({ text: v.voice === v.name ? v.name : `${v.name} (${v.voice})` }, doc));
          item.appendChild(this.button('preview-service-voice', zh ? '试听' : 'Preview', choice));
          const useBtn = this.button('use-service-voice', active ? (zh ? '使用中' : 'Active') : (zh ? '选用' : 'Use'), choice);
          if (active) useBtn.setAttribute('disabled', '');
          item.appendChild(useBtn);
          card.appendChild(item);
        }
        list.appendChild(card);
      }
      section.appendChild(list);
    }

    // Category filter buttons
    const cats = createDiv({ className: 'dsh-grind-service-cats', attrs: { 'data-role': 'service-categories' } }, doc);
    for (const group of SERVICE_GROUPS) {
      const btn = this.button('service-group', group[zh ? 'zh' : 'en'], group.id);
      btn.setAttribute('data-category', group.id);
      btn.setAttribute('aria-pressed', String(this.serviceGroup === group.id));
      cats.appendChild(btn);
    }
    section.appendChild(cats);

    // Kind selector grouped by category (all kinds always selectable)
    const kindLabel = createEl('label', { text: `${zh ? '用哪一家' : 'Service'}: ` }, doc);
    const kindSelect = createEl('select', { attrs: { 'data-input': 'service-kind', 'data-field': 'service-kind' } }, doc);
    for (const group of SERVICE_GROUPS.filter((g) => g.id !== 'all')) {
      const optGroup = createEl('optgroup', { attrs: { label: group[zh ? 'zh' : 'en'] } }, doc);
      for (const item of VOICE_KINDS.filter((one) => one.where === group.id)) {
        const opt = createEl('option', { text: item.name[zh ? 'zh' : 'en'], attrs: { value: item.id, 'data-where': item.where } }, doc);
        opt.selected = item.id === kind.id;
        optGroup.appendChild(opt);
      }
      kindSelect.appendChild(optGroup);
    }
    kindSelect.value = kind.id;
    kindLabel.appendChild(kindSelect);
    section.appendChild(kindLabel);
    if (this.editingServiceId) {
      section.appendChild(createDiv({ text: `${zh ? '正在编辑' : 'Editing'}: ${this.serviceDraft.name}`, attrs: { 'data-role': 'editing-service' } }, doc));
      section.appendChild(this.button('cancel-service-edit', zh ? '取消编辑（新建）' : 'Cancel edit (new)'));
    }

    if (kind.note) section.appendChild(createDiv({ className: 'dsh-grind-voice-hint', text: kind.note[zh ? 'zh' : 'en'], attrs: { 'data-role': 'kind-note' } }, doc));
    const links = createDiv({ className: 'dsh-grind-service-links' }, doc);
    if (kind.keyUrl) links.appendChild(createEl('a', { text: zh ? '去领 Key' : 'Get a key', attrs: { href: kind.keyUrl, target: '_blank', rel: 'noopener noreferrer' } }, doc));
    if (kind.docs) links.appendChild(createEl('a', { text: zh ? '官方文档' : 'Docs', attrs: { href: kind.docs, target: '_blank', rel: 'noopener noreferrer' } }, doc));
    if (kind.voicesUrl) links.appendChild(createEl('a', { text: zh ? '全部声音说明' : 'Voice list docs', attrs: { href: kind.voicesUrl, target: '_blank', rel: 'noopener noreferrer' } }, doc));
    section.appendChild(links);

    const baseField = this.textInput('svc-base', zh ? '服务地址（https://… 或本机/局域网 http://）' : 'Base URL', 'text', this.serviceDraft.baseUrl);
    baseField.setAttribute('data-role', 'service-base');
    section.appendChild(this.labeled(zh ? '服务地址' : 'Server address', baseField, doc));

    if (kind.key !== 'none') {
      const keyPlaceholder = this.editingHasKey
        ? (zh ? '已保存（留空沿用）' : 'Saved (leave empty to keep)')
        : (kind.keyName ?? 'API Key');
      const keyField = this.textInput('svc-key', keyPlaceholder, 'password', this.serviceDraft.apiKey);
      keyField.setAttribute('autocomplete', 'off');
      section.appendChild(this.labeled(`${kind.keyName ?? 'API Key'}${kind.key === 'maybe' ? (zh ? '（可不填）' : ' (optional)') : ''}`, keyField, doc));
    }

    // Language picker for every service (speech language + voice list sorting)
    const langSel = createEl('select', { attrs: { 'data-field': 'svc-lang', 'data-role': 'service-lang' } }, doc);
    const currentLang = this.serviceDraft.extra.lang ?? 'auto';
    for (const opt of LANG.pick ?? []) {
      const o = createEl('option', { text: opt.label, attrs: { value: opt.value } }, doc);
      o.selected = opt.value === currentLang;
      langSel.appendChild(o);
    }
    langSel.value = currentLang;
    section.appendChild(this.labeled(zh ? '念哪种话' : 'Language', langSel, doc));

    for (const field of kind.fields ?? []) {
      if (field.id === 'lang') continue;
      section.appendChild(this.labeled(field.name[zh ? 'zh' : 'en'] + (field.maybe ? (zh ? '（可不填）' : ' (optional)') : ''), this.extraControl(field, doc), doc));
    }

    const modelInput = this.textInput('svc-model', zh ? '型号（可手填）' : 'Model', 'text', this.serviceDraft.model);
    modelInput.setAttribute('list', 'svc-model-options');
    const dataList = createEl('datalist', { attrs: { id: 'svc-model-options' } }, doc);
    for (const m of kind.models) dataList.appendChild(createEl('option', { attrs: { value: m } }, doc));
    section.appendChild(this.labeled(zh ? '型号' : 'Model', modelInput, doc));
    section.appendChild(dataList);

    const formatSel = createEl('select', { attrs: { 'data-field': 'svc-format' } }, doc);
    for (const f of kind.formats.length > 0 ? kind.formats : OPENAI_FORMATS) {
      const o = createEl('option', { text: f.toUpperCase(), attrs: { value: f } }, doc);
      o.selected = f === this.serviceDraft.format;
      formatSel.appendChild(o);
    }
    formatSel.value = this.serviceDraft.format;
    section.appendChild(this.labeled(zh ? '声音格式' : 'Audio format', formatSel, doc));

    section.appendChild(this.labeled(zh ? '服务显示名称' : 'Display name', this.textInput('svc-name', zh ? '名称' : 'Name', 'text', this.serviceDraft.name), doc));

    // Ready voices chips
    section.appendChild(createDiv({ text: zh ? '现成声音（点亮选用）' : 'Ready voices' }, doc));
    const chips = createDiv({ className: 'dsh-grind-voice-chips', attrs: { 'data-role': 'ready-voices' } }, doc);
    for (const one of kind.voices) {
      const on = this.serviceDraft.picked.has(one.voice);
      const chip = createEl('button', { text: one.name, attrs: { type: 'button', 'data-action': 'toggle-ready-voice', 'data-id': one.voice, 'aria-pressed': String(on), class: on ? 'dsh-grind-chip is-selected' : 'dsh-grind-chip' } }, doc);
      chip.setAttribute('aria-pressed', String(on));
      chips.appendChild(chip);
    }
    section.appendChild(chips);

    // Custom / fetched voice rows
    section.appendChild(createDiv({ text: zh ? '已加进该服务的声音（可改名称、编号、单独型号）' : 'Voices in this service', attrs: { 'data-role': 'custom-voices-label' } }, doc));
    const rowsWrap = createDiv({ className: 'dsh-grind-voice-rows', attrs: { 'data-role': 'custom-voices' } }, doc);
    this.serviceDraft.rows.forEach((row, index) => {
      const wrap = createDiv({ className: 'dsh-grind-voice-row', attrs: { 'data-cv-row': String(index) } }, doc);
      wrap.appendChild(createEl('input', { attrs: { type: 'text', placeholder: zh ? '显示名称' : 'Label', 'data-cv': 'name', value: row.name } }, doc)).value = row.name;
      wrap.appendChild(createEl('input', { attrs: { type: 'text', placeholder: zh ? '声音编号' : 'Voice ID', 'data-cv': 'voice', value: row.voice } }, doc)).value = row.voice;
      wrap.appendChild(createEl('input', { attrs: { type: 'text', placeholder: zh ? '单独型号（可不填）' : 'Model override', 'data-cv': 'model', value: row.model } }, doc)).value = row.model;
      wrap.appendChild(this.button('remove-custom-voice', zh ? '移除' : 'Remove', String(index)));
      rowsWrap.appendChild(wrap);
    });
    section.appendChild(rowsWrap);
    section.appendChild(this.button('add-custom-voice', zh ? '自己写一个声音' : 'Type in a voice'));

    const fetchBtn = this.button('fetch-service-voices', this.fetchingVoices ? (zh ? '正在取…' : 'Fetching…') : (zh ? '取回全部声音' : 'Fetch all voices'));
    if (this.fetchingVoices) fetchBtn.setAttribute('disabled', '');
    section.appendChild(fetchBtn);

    if (this.foundVoices) {
      const foundBox = createDiv({ className: 'dsh-grind-found-voices', attrs: { 'data-role': 'found-voices' } }, doc);
      foundBox.appendChild(createDiv({ text: zh ? `共 ${this.foundVoices.length} 个，选一个加进来` : `${this.foundVoices.length} voices — choose one to add`, attrs: { 'data-role': 'found-count' } }, doc));
      const foundSel = createEl('select', { attrs: { 'data-field': 'svc-found-voice' } }, doc);
      for (const row of this.foundVoices) {
        const label = `${row.name}${row.voice !== row.name ? ` · ${row.voice}` : ''}${row.about ? ` · ${row.about}` : ''}`;
        foundSel.appendChild(createEl('option', { text: label, attrs: { value: row.voice } }, doc));
      }
      foundBox.appendChild(foundSel);
      foundBox.appendChild(this.button('add-found-voice', zh ? '加入这个声音' : 'Add selected voice'));
      section.appendChild(foundBox);
    }

    section.appendChild(this.button('save-service', this.editingServiceId ? (zh ? '保存修改' : 'Save changes') : (zh ? '保存服务' : 'Save service')));
    return section;
  }

  private extraControl(field: VoiceField, doc: Document): HTMLElement {
    const value = this.serviceDraft.extra[field.id] ?? '';
    const attrs = { 'data-field': `svc-extra-${field.id}`, 'data-svc-extra': field.id };
    let control: HTMLElement;
    if (field.pick) {
      const sel = createEl('select', { attrs }, doc);
      for (const one of field.pick) {
        const o = createEl('option', { text: one.label, attrs: { value: one.value } }, doc);
        o.selected = one.value === value;
        sel.appendChild(o);
      }
      sel.value = value;
      control = sel;
    } else if (field.long) {
      const ta = createEl('textarea', { attrs: { ...attrs, rows: '4', placeholder: field.hint ?? '' } }, doc);
      ta.value = value;
      control = ta;
    } else {
      const secret = isSecretExtraField(field.id);
      const hasSavedSecret = secret && this.editingServiceId !== null && this.options.suite.secrets.endpointExtraSecret(this.editingServiceId, field.id) !== null;
      const input = this.textInput(`svc-extra-${field.id}`, hasSavedSecret ? (this.locale === 'zh' ? '已保存（留空沿用）' : 'Saved (leave empty to keep)') : (field.hint ?? ''), secret ? 'password' : 'text', value);
      for (const [k, v] of Object.entries(attrs)) input.setAttribute(k, v);
      control = input;
    }
    return control;
  }

  private labeled(label: string, control: HTMLElement, doc: Document): HTMLElement {
    const wrap = createDiv({ className: 'dsh-grind-service-field' }, doc);
    wrap.appendChild(createSpan({ text: `${label}: ` }, doc));
    wrap.appendChild(control);
    return wrap;
  }

  private button(action: string, text: string, id?: string): HTMLButtonElement {
    const doc = this.root?.ownerDocument ?? window.document;
    return createEl('button', { text, attrs: { type: 'button', 'data-action': action, ...(id !== undefined ? { 'data-id': id } : {}) } }, doc);
  }

  private textInput(field: string, placeholder: string, type = 'text', value?: string): HTMLInputElement {
    const doc = this.root?.ownerDocument ?? window.document;
    const useSavedMap = !field.startsWith('svc-');
    const initial = useSavedMap && this.fieldValues.has(field) ? (this.fieldValues.get(field) ?? '') : (value ?? '');
    const input = createEl('input', { attrs: { type, 'data-field': field, placeholder, value: initial } }, doc);
    input.value = initial;
    return input;
  }

}
