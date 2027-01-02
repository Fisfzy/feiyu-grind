import { statfs } from 'node:fs/promises';
import { totalmem } from 'node:os';
import { dirname } from 'node:path';

import { Component, Platform } from 'obsidian';

import type { Locale } from '../../core/model/lecture/types';
import { isAllowedTtsUrl, OPENAI_FORMATS, TtsUrlSchema } from '../../core/model/tts';
import type { OpenAiAudioFormat, OpenAiTtsEndpointView } from '../../core/model/tts-types';
import type { VoiceField, VoiceKind, VoiceRow } from '../../core/model/voices/kind';
import { LANG, withoutBlanks } from '../../core/model/voices/kind';
import { kindOf, VOICE_KINDS } from '../../core/model/voices/kinds';
import { TtsCommunity, VOICE_FORM_URL } from '../../core/voice/community';
import { isSecretExtraField } from '../../core/voice/configStore';
import { SpeechError } from '../../core/voice/errors';
import { GPTSOVITS_MODEL_CATALOG, type GptSovitsModelStatus,inspectGptSovitsModels } from '../../core/voice/gptsovitsSetup';
import { chosenVoice, listVoices, type PlayClipFn, type Voice } from '../../core/voice/playback';
import { checkGptSovitsSetup, type GptSovitsSetupCheck } from '../../core/voice/preflight';
import type { VoiceSuite } from '../../core/voice/suite';
import { createDiv, createEl, createSpan } from '../shared/dom';
import { troubleMessageForKey, VOICE_SETTINGS_COPY } from './copy';

export interface VoiceSettingsOptions {
  readonly containerEl: HTMLElement;
  readonly suite: VoiceSuite;
  readonly showTitle?: boolean;
  readonly locale?: Locale | undefined;
  readonly playClip?: PlayClipFn | undefined;
  readonly createAudio?: ((url: string) => HTMLAudioElement) | undefined;
  readonly preflightRunner?: (() => GptSovitsSetupCheck) | undefined;
}

type Copy = (typeof VOICE_SETTINGS_COPY)[keyof typeof VOICE_SETTINGS_COPY];
type ServiceGroup = 'all' | 'cn' | 'abroad' | 'home' | 'any';

const TABS = [
  { id: 'openai', zh: '配音服务', en: 'Voice services' },
  { id: 'gptsovits', zh: 'GPT-SoVITS', en: 'GPT-SoVITS' },
  { id: 'community', zh: '社区音色', en: 'Community voices' },
] as const;
type VoiceTab = (typeof TABS)[number]['id'];
let instanceCount = 0;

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
  private readonly prefix = `dsh-voice-${++instanceCount}`;
  private tab: VoiceTab = 'openai';
  private exportedJson = '';
  private readonly expanded = new Set<string>();
  private readonly copy: Copy;
  private readonly locale: Locale;
  private root: HTMLDivElement | undefined;
  private isLoaded = false;
  private notice = '';
  private error = '';
  private testing = false;
  private saving = false;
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
  private gptModels: readonly GptSovitsModelStatus[] = [];
  private gptStatus = '';
  private gptBusy = false;
  private managedTimer: number | undefined;
  private consentChecked = false;
  private browseAbort: AbortController | undefined;
  private collection: { repo: string; root: string; entries: Awaited<ReturnType<TtsCommunity['browse']>> } | undefined;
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
    this.root = createDiv({ className: 'dsh-grind-voice-settings dt2-set-body', attrs: { 'data-voice-settings': '1' } }, doc);
    this.options.containerEl.appendChild(this.root);
    this.registerDomEvent(this.root, 'click', (ev) => {
      void this.onClick(ev);
    });
    this.registerDomEvent(this.root, 'change', (ev) => {
      void this.onChange(ev);
    });
    this.registerDomEvent(this.root, 'input', () => this.syncDrafts());
    this.registerDomEvent(this.root, 'keydown', (event) => {
      if (!(event.target as HTMLElement).matches('[role="tab"]')) return;
      const index = TABS.findIndex(({ id }) => this.tab === id);
      const next = { ArrowRight: index + 1, ArrowLeft: index - 1, Home: 0, End: TABS.length - 1 };
      if (!Object.hasOwn(next, event.key)) return;
      event.preventDefault();
      this.switchTab(TABS[(next[event.key as keyof typeof next] + TABS.length) % TABS.length]!.id);
    });
    this.register(() => {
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
    this.browseAbort?.abort();
    this.stopManagedWatch();
    this.voicesToken += 1;
    this.serviceDraft.apiKey = '';
    for (const key of Object.keys(this.serviceDraft.extra)) {
      if (isSecretExtraField(key)) delete this.serviceDraft.extra[key];
    }
  }

  dispose(): void {
    if (this.isLoaded) this.unload();
    else this.onunload();
  }

  private async initialLoad(): Promise<void> {
    try {
      await this.options.suite.load();
      if (!this.isLoaded) return;
      this.systemVoices = await listVoices(this.locale).catch(() => []);
      this.gptModels = await inspectGptSovitsModels(this.options.suite.store.effectiveInstallDir()).catch(() => []);
    } catch (err) {
      this.error = this.describeError(err);
    }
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
    this.error = '';
    this.notice = '';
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
    if (clearFound) {
      this.voicesAbort?.abort();
      this.voicesToken += 1;
      this.fetchingVoices = false;
      this.foundVoices = null;
    }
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

  private syncDrafts(): void {
    if (!this.root) return;
    this.syncServiceFormFromDom();
    for (const el of this.root.querySelectorAll<HTMLInputElement | HTMLSelectElement>('[data-field]')) {
      const key = el.dataset.field;
      if (!key || !(key.startsWith('gs-') || key.startsWith('cm-') || key === 'deepseek-key')) continue;
      this.fieldValues.set(key, el.type === 'checkbox' ? (el.checked ? '1' : '0') : el.value);
    }
    this.consentChecked = this.fieldValues.get('cm-consent') === '1';
  }

  private switchTab(id: VoiceTab): void {
    this.syncDrafts();
    if (id !== 'community') this.browseAbort?.abort();
    if (id !== 'gptsovits') this.stopManagedWatch();
    this.tab = id;
    this.notice = '';
    this.error = '';
    this.render();
    this.root?.querySelector<HTMLButtonElement>('[aria-selected="true"]')?.focus();
  }

  private async onClick(ev: MouseEvent): Promise<void> {
    const target = ev.target as HTMLElement | null;
    const button = target?.closest<HTMLElement>('[data-action]');
    if (!button || !this.root) return;
    if (button.getAttribute('data-action') === 'open-voice-form') ev.preventDefault();
    const action = button.getAttribute('data-action');
    const id = button.getAttribute('data-id') ?? '';
    if (action === 'voice-tab') {
      const tab = TABS.find((item) => item.id === id);
      if (tab) this.switchTab(tab.id);
      return;
    }
    this.syncDrafts();
    this.notice = '';
    this.error = '';
    try {
      switch (action) {
        case 'preview-choice': {
          const choice = this.field('voice-choice') || this.options.suite.prefs.voice;
          await this.preview(choice);
          return;
        }
        case 'preview-service-voice':
          await this.preview(id);
          return;
        case 'use-service-voice':
          this.stopPreview();
          await this.options.suite.updatePrefs({ voice: id });
          this.notice = this.locale === 'zh' ? '已选用该声音' : 'Voice selected';
          this.error = '';
          break;
        case 'service-group': {
          const group = SERVICE_GROUPS.find((item) => item.id === id);
          if (!group || group.id === this.serviceGroup) return;
          this.serviceGroup = group.id;
          if (group.id !== 'all' && kindOf(this.serviceKindId)?.where !== group.id) {
            const first = VOICE_KINDS.find((one) => one.where === group.id);
            if (first) this.chooseServiceKind(first.id);
          }
          break;
        }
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
          if (this.saving) return;
          this.saving = true;
          button.setAttribute('disabled', '');
          try {
            await this.saveService();
          } finally {
            this.saving = false;
          }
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
          break;
        case 'save-deepseek-key': {
          const value = this.field('deepseek-key');
          this.options.suite.secrets.setDeepSeekKey(value);
          this.fieldValues.set('deepseek-key', '');
          this.options.suite.notifyChanged();
          this.notice = this.copy.saved;
          this.error = '';
          break;
        }
        case 'delete-openai':
          await this.options.suite.store.deleteOpenAiEndpoint(id);
          if (this.editingServiceId === id) this.chooseServiceKind(this.serviceKindId, this.serviceGroup);
          this.exportedJson = '';
          this.options.suite.notifyChanged();
          this.notice = this.locale === 'zh' ? '服务已删除' : 'Service deleted';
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
        case 'start-gptsovits':
        case 'stop-gptsovits':
        case 'probe-gptsovits':
          await this.controlGpt(action);
          break;
        case 'add-gpt-voice':
          await this.addGptVoice();
          break;
        case 'delete-gpt-voice': {
          const { store, prefs } = this.options.suite;
          const choice = `gptsovits:${id}`;
          if (this.previewChoice === choice) this.stopPreview();
          await store.deleteGptSovitsVoice(id);
          if (prefs.voice === choice) await this.options.suite.updatePrefs({ voice: 'system' });
          await TtsCommunity.tidy(store);
          this.exportedJson = '';
          this.options.suite.notifyChanged();
          this.notice = this.locale === 'zh' ? '音色已删除' : 'Voice deleted';
          break;
        }
        case 'browse-community':
          await this.browseCommunity(button.dataset.repo ?? this.field('cm-repo'), button.dataset.path ?? this.field('cm-root'));
          break;
        case 'import-pack':
          await this.importCommunity(button.dataset.repo, id);
          break;
        case 'import-community':
          await this.importCommunity();
          break;
        case 'cancel-community':
          this.options.suite.community.cancel();
          this.notice = this.locale === 'zh' ? '下载已取消' : 'Download cancelled';
          break;
        case 'open-voice-form':
          window.open(VOICE_FORM_URL, '_blank', 'noopener,noreferrer');
          break;
        case 'clear-cache':
          await this.options.suite.clearAudioCache();
          this.notice = this.copy.cacheCleared;
          break;
        case 'run-preflight':
          this.preflightResult = this.options.preflightRunner?.() ?? await this.hardwareCheck();
          break;
        default:
          return;
      }
    } catch (err) {
      if (action === 'preview-choice' || action === 'preview-service-voice') this.stopPreview();
      this.error = this.describeError(err);
    }
    this.render();
  }

  private describeError(err: unknown): string {
    const isZh = this.locale === 'zh';
    const raw = err instanceof SpeechError
      ? troubleMessageForKey(this.locale, err.code, err.detail)
      : err instanceof Error ? err.message : String(err);
    const secrets = [
      this.serviceDraft.apiKey,
      this.fieldValues.get('deepseek-key') ?? '',
      this.fieldValues.get('gs-key') ?? '',
      ...Object.entries(this.serviceDraft.extra).filter(([k]) => isSecretExtraField(k)).map(([, v]) => v),
    ].filter((one) => one.length >= 4);
    let safe = raw;
    for (const secret of secrets) safe = safe.split(secret).join('***');
    return (safe || (isZh ? '操作失败' : 'Operation failed')).slice(0, 300);
  }

  private async onChange(ev: Event): Promise<void> {
    const target = ev.target as HTMLInputElement | HTMLSelectElement | null;
    if (!target) return;
    if (target.tagName === 'SELECT') this.showChoice(target as HTMLSelectElement);
    const inputKind = target.getAttribute('data-input');
    this.syncDrafts();
    try {
      if (inputKind === 'service-kind') {
        this.chooseServiceKind(target.value);
      } else if (inputKind === 'voice-choice') {
        this.stopPreview();
        await this.options.suite.updatePrefs({ voice: target.value });
      } else if (inputKind === 'rate') {
        await this.options.suite.updatePrefs({ rate: Number(target.value) });
      } else if (inputKind === 'disk-cache') {
        await this.options.suite.updatePrefs({ diskCache: (target as HTMLInputElement).checked });
        this.notice = '';
      } else if (inputKind === 'cm-consent-toggle') {
        const disabled = !this.consentChecked || this.options.suite.community.job().state === 'running';
        this.root?.querySelectorAll<HTMLButtonElement>('[data-action="import-community"], [data-action="import-pack"]')
          .forEach((button) => { button.disabled = disabled; });
        return;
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
      } else {
        return;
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
        name: row.name.trim() || row.voice.trim().slice(0, 80),
        voice: row.voice.trim(),
        ...(row.model.trim() ? { model: row.model.trim() } : {}),
      })),
    ].slice(0, 64);
    const draft = this.serviceDraft;
    const baseUrl = draft.baseUrl.trim();
    const key = draft.apiKey.trim();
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
    if (key) this.options.suite.secrets.setOpenAiKey(key, saved.id);
    this.exportedJson = '';
    this.options.suite.notifyChanged();
    if (!this.isLoaded || draft !== this.serviceDraft) return;
    const view = this.options.suite.store.toOpenAiViews().find((one) => one.id === saved.id) ?? { ...saved, hasKey: Boolean(key) };
    this.loadEndpointIntoForm(view, false);
    this.notice = this.locale === 'zh'
      ? '配音服务已保存（API Key 只存 SecretStorage）。可试听或点「选用」。'
      : 'Service saved (API key in SecretStorage only). Preview or choose a voice.';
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
      if (!result.ok) {
        this.error = this.notice;
        this.notice = '';
      }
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
    this.exportedJson = JSON.stringify(without, null, 2);
  }

  private async hardwareCheck(): Promise<GptSovitsSetupCheck> {
    // Only inspect hardware. The host does not probe developer tools or run installers.
    // A new profile may not have created its voice directory yet.
    let dir = this.options.suite.paths.gptSovitsDir;
    let volume;
    for (;;) {
      try {
        volume = await statfs(dir);
        break;
      } catch (error) {
        const parent = dirname(dir);
        if ((error as NodeJS.ErrnoException).code !== 'ENOENT' || parent === dir) throw error;
        dir = parent;
      }
    }
    return checkGptSovitsSetup({
      platform: Platform.isMacOS ? 'darwin' : Platform.isWin ? 'win32' : 'linux',
      arch: process.arch,
      memoryGb: totalmem() / 2 ** 30,
      freeDiskGb: volume.bavail * volume.bsize / 2 ** 30,
      hasGit: false,
    });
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
    this.gptStatus = '';
    this.exportedJson = '';
    this.options.suite.notifyChanged();
    this.notice = this.locale === 'zh' ? 'GPT-SoVITS 设置已保存' : 'GPT-SoVITS settings saved';
    this.error = '';
  }

  private stopManagedWatch(): void {
    if (this.managedTimer !== undefined) window.clearInterval(this.managedTimer);
    this.managedTimer = undefined;
  }

  private async controlGpt(action: 'start-gptsovits' | 'stop-gptsovits' | 'probe-gptsovits'): Promise<void> {
    if (this.gptBusy) return;
    const { runtime, store } = this.options.suite;
    const zh = this.locale === 'zh';
    const cfg = store.configWithKeys().gptsovits;
    this.gptBusy = true;
    this.gptStatus = {
      'start-gptsovits': zh ? '正在启动…' : 'Starting…',
      'stop-gptsovits': zh ? '正在停止…' : 'Stopping…',
      'probe-gptsovits': zh ? '正在检查…' : 'Checking…',
    }[action];
    this.render();
    try {
      if (action === 'stop-gptsovits') {
        await runtime.stop();
        this.stopManagedWatch();
        this.gptStatus = zh ? '本机服务已停止' : 'Local server stopped';
      } else if (action === 'start-gptsovits') {
        await runtime.ensureRunning(cfg);
        this.gptStatus = this.copy.reachable;
      } else {
        const status = await runtime.status(cfg);
        this.gptStatus = status.reachable ? this.copy.reachable : this.copy.unreachable;
      }
    } catch (error) {
      this.gptStatus = zh ? '操作失败' : 'Operation failed';
      throw error;
    } finally {
      this.gptBusy = false;
    }
  }

  private async addGptVoice(): Promise<void> {
    await this.options.suite.store.upsertGptSovitsVoice({
      name: this.field('gs-vname') || (this.locale === 'zh' ? '新音色' : 'Voice'),
      refAudio: this.field('gs-ref'),
      promptText: this.field('gs-prompt'),
      promptLang: (['zh', 'en', 'ja', 'ko', 'yue', 'auto'].includes(this.field('gs-plang')) ? this.field('gs-plang') : 'zh') as 'zh',
      textLang: 'auto',
      gptWeights: this.field('gs-gpt') || undefined,
      sovitsWeights: this.field('gs-sovits') || undefined,
    });
    this.exportedJson = '';
    this.options.suite.notifyChanged();
    this.notice = this.locale === 'zh' ? '音色已添加' : 'Voice added';
    this.error = '';
  }

  private async browseCommunity(repo: string, root: string): Promise<void> {
    this.browseAbort?.abort();
    const controller = new AbortController();
    this.browseAbort = controller;
    this.fieldValues.set('cm-repo', repo);
    this.fieldValues.set('cm-root', root);
    this.collection = undefined;
    this.render();
    try {
      const entries = await this.options.suite.community.browse(repo, root, controller.signal);
      if (!controller.signal.aborted) this.collection = { repo, root, entries };
    } catch (error) {
      if (!controller.signal.aborted) throw error;
    } finally {
      if (this.browseAbort === controller) this.browseAbort = undefined;
    }
  }

  private async importCommunity(repo = this.field('cm-repo'), path = this.field('cm-path')): Promise<void> {
    if (!this.checkbox('cm-consent')) {
      this.error = this.locale === 'zh' ? '请先勾选同意授权说明' : 'Please confirm the license notice first';
      return;
    }
    this.fieldValues.set('cm-repo', repo);
    this.fieldValues.set('cm-path', path);
    this.error = '';
    try {
      const voice = await this.options.suite.community.import(this.options.suite.store, repo, path, {
        onProgress: (job) => {
          if (this.tab !== 'community') return;
          const bar = this.root?.querySelector<HTMLElement>('[data-role="cm-status"]');
          if (!bar) this.render();
          else bar.textContent = this.progressText(job.progress);
        },
      });
      this.exportedJson = '';
      this.options.suite.notifyChanged();
      this.notice = `${this.locale === 'zh' ? '音色已导入并通过安全校验' : 'Voice imported'}: ${voice.name}`;
    } catch (err) {
      if (this.options.suite.community.job().state === 'cancelled') {
        this.notice = this.locale === 'zh' ? '下载已取消' : 'Download cancelled';
      } else {
        this.error = this.describeError(err);
      }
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
        this.previewVoice = undefined;
        this.previewChoice = null;
        voice.dispose?.();
        this.render();
      },
      onFail: () => {
        if (token !== this.previewToken) return;
        this.previewVoice = undefined;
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
    const focused = doc.activeElement as HTMLElement | null;
    const restore = focused && root.contains(focused) ? focused.dataset : null;
    for (const details of root.querySelectorAll<HTMLDetailsElement>('details[data-section]')) {
      const section = details.dataset.section!;
      if (details.open) this.expanded.add(section);
      else this.expanded.delete(section);
    }
    root.replaceChildren();
    if (this.options.showTitle !== false) root.appendChild(createEl('h3', { text: this.copy.title }, doc));
    root.appendChild(this.renderTray(doc));
    if (this.error) root.appendChild(createDiv({
      className: 'dsh-grind-voice-error dt2-tts-err', text: this.error, attrs: { 'data-role': 'error', role: 'alert' },
    }, doc));
    if (this.notice) root.appendChild(createDiv({
      className: 'dsh-grind-voice-notice dt2-tts-notice', text: this.notice, attrs: { 'data-role': 'notice', role: 'status' },
    }, doc));

    const tabs = root.appendChild(createDiv({ className: 'dt2-tabs', attrs: { role: 'tablist', 'aria-label': this.copy.title } }, doc));
    for (const tab of TABS) {
      const selected = tab.id === this.tab;
      const button = tabs.appendChild(this.button('voice-tab', tab[this.locale], tab.id));
      button.className = 'dt2-tab';
      button.id = `${this.prefix}-tab-${tab.id}`;
      button.setAttribute('role', 'tab');
      button.setAttribute('aria-selected', String(selected));
      button.setAttribute('aria-controls', `${this.prefix}-panel`);
      button.setAttribute('data-dt2-tts-tab', tab.id);
      button.tabIndex = selected ? 0 : -1;
    }
    const panel = root.appendChild(createDiv({
      className: 'dsh-grind-voice-panel',
      attrs: { role: 'tabpanel', id: `${this.prefix}-panel`, 'aria-labelledby': `${this.prefix}-tab-${this.tab}` },
    }, doc));
    switch (this.tab) {
      case 'openai':
        panel.appendChild(this.renderServiceCenter(doc));
        break;
      case 'gptsovits':
        this.renderGpt(panel, doc);
        break;
      case 'community':
        this.renderCommunity(panel, doc);
        break;
    }
    this.renderPreferences(root, doc);
    if (restore?.action || restore?.field || restore?.input) {
      const control = [...root.querySelectorAll<HTMLElement>('[data-action], [data-field], [data-input]')].find(({ dataset }) =>
        dataset.action === restore.action && dataset.id === restore.id && dataset.field === restore.field && dataset.input === restore.input);
      control?.focus({ preventScroll: true });
    }
  }

  private renderTray(doc: Document): HTMLElement {
    const zh = this.locale === 'zh';
    const prefs = this.options.suite.prefs;
    const tray = createDiv({ className: 'dt2-tray' }, doc);
    const inner = tray.appendChild(createDiv({ className: 'dt2-tray-in' }, doc));
    const row = inner.appendChild(createDiv({ className: 'dt2-set-pick' }, doc));
    const select = createEl('select', { attrs: { 'data-input': 'voice-choice', 'data-field': 'voice-choice' } }, doc);
    const options = [
      { value: 'system', label: zh ? '系统自动选择（免费本机）' : 'Automatic system voice (free)' },
      ...this.systemVoices.map((v) => ({ value: `system:${v.name}`, label: `${zh ? '系统' : 'System'} · ${v.name}` })),
      { value: 'deepseek:stella', label: `DeepSeek Stella (${zh ? '按字数计费' : 'billed per character'})` },
      { value: 'deepseek:tide', label: `DeepSeek Tide (${zh ? '按字数计费' : 'billed per character'})` },
      ...(Platform.isWin ? [
        { value: 'sapi:Microsoft David Desktop', label: 'Windows SAPI · Microsoft David' },
        { value: 'sapi:Microsoft Zira Desktop', label: 'Windows SAPI · Microsoft Zira' },
      ] : []),
      ...this.options.suite.store.config.gptsovits.voices.map((v) => ({ value: `gptsovits:${v.id}`, label: `GPT-SoVITS · ${v.name}` })),
      ...this.options.suite.store.toOpenAiViews().flatMap((ep) => ep.voices.map((v) => ({
        value: `openai:${ep.id}:${v.id}`, label: `${ep.name} · ${v.name}`,
      }))),
    ];
    if (!options.some((item) => item.value === prefs.voice)) {
      options.push({ value: prefs.voice, label: zh ? '所选声音暂不可用' : 'Selected voice unavailable' });
    }
    for (const item of options) {
      select.appendChild(createEl('option', { text: item.label, attrs: { value: item.value } }, doc));
    }
    select.value = prefs.voice;
    row.appendChild(this.labeled(this.copy.voiceLabel, select, doc));
    const rate = createEl('select', { attrs: { 'data-input': 'rate' } }, doc);
    for (const value of new Set([0.75, 1, 1.25, 1.5, 2, prefs.rate])) {
      rate.appendChild(createEl('option', { text: `${value}×`, attrs: { value: String(value) } }, doc));
    }
    rate.value = String(prefs.rate);
    row.appendChild(this.labeled(this.copy.rateLabel, rate, doc));
    const playing = this.previewChoice !== null;
    const toggle = row.appendChild(playing
      ? this.button('stop-preview', this.copy.stopPreview)
      : this.button('preview-choice', this.copy.preview));
    toggle.classList.add('dt2-btn-accent');
    toggle.setAttribute('aria-pressed', String(playing));
    if (playing) {
      const name = options.find((item) => item.value === this.previewChoice)?.label ?? this.copy.voiceLabel;
      inner.appendChild(createDiv({
        className: 'dsh-grind-voice-status dt2-tts-status', text: zh ? `正在试听 · ${name}` : `Playing · ${name}`,
        attrs: { role: 'status', 'data-phase': 'running' },
      }, doc));
    }
    inner.appendChild(createDiv({ className: 'dsh-grind-voice-hint', text: this.copy.voiceHint }, doc));
    return tray;
  }

  private disclosure(parent: HTMLElement, section: string, title: string): HTMLElement {
    const doc = parent.ownerDocument;
    const details = parent.appendChild(createEl('details', {
      className: 'dt2-col', attrs: { 'data-section': section },
    }, doc));
    details.open = this.expanded.has(section);
    details.appendChild(createEl('summary', { text: title }, doc));
    return details.appendChild(createDiv({ className: 'dt2-col-inner' }, doc));
  }

  private check(label: string, checked: boolean, attrs: Record<string, string>): HTMLElement {
    const doc = this.options.containerEl.ownerDocument;
    const wrap = createEl('label', { className: 'dt2-tts-check' }, doc);
    wrap.appendChild(createEl('input', { attrs: { ...attrs, type: 'checkbox' } }, doc)).checked = checked;
    wrap.appendChild(createSpan({ text: label }, doc));
    return wrap;
  }

  private renderPreferences(root: HTMLElement, doc: Document): void {
    const { prefs, secrets } = this.options.suite;
    const copy = this.copy;
    const prefsBox = this.disclosure(root, 'preferences', `${copy.deepseekKeyLabel} · ${copy.cacheTitle}`);
    prefsBox.appendChild(createDiv({ className: 'dt2-set-note', text: copy.deepseekKeyHint }, doc));
    const keyRow = prefsBox.appendChild(createDiv({ className: 'dt2-tray-row' }, doc));
    const placeholder = secrets.hasDeepSeekKey() ? copy.keyConfigured : copy.keyPlaceholder;
    keyRow.appendChild(this.labeled(copy.deepseekKeyLabel, this.textInput('deepseek-key', placeholder, 'password'), doc));
    keyRow.appendChild(this.button('save-deepseek-key', copy.saveKey));
    prefsBox.appendChild(createDiv({ className: 'dt2-set-note', text: copy.cacheHint }, doc));
    const cacheRow = prefsBox.appendChild(createDiv({ className: 'dt2-tray-row' }, doc));
    cacheRow.appendChild(this.check(copy.diskCache, prefs.diskCache, { 'data-input': 'disk-cache' }));
    cacheRow.appendChild(this.button('clear-cache', copy.clearCache));
    prefsBox.appendChild(createDiv({
      className: 'dt2-set-note', text: prefs.diskCache ? copy.cacheDisk : copy.cacheDefault, attrs: { 'data-role': 'cache-mode' },
    }, doc));
    prefsBox.appendChild(this.button('export-config', copy.exportConfig));
    if (this.exportedJson) prefsBox.appendChild(createEl('pre', {
      className: 'dt2-tts-logs', text: this.exportedJson, attrs: { 'data-role': 'exported-json' },
    }, doc));
  }

  private renderGpt(panel: HTMLElement, doc: Document): void {
    const zh = this.locale === 'zh';
    const gs = this.options.suite.store.config.gptsovits;
    const copy = this.copy;
    const card = panel.appendChild(createDiv({ className: 'dt2-tts-form' }, doc));
    card.appendChild(createEl('h4', { text: copy.gptTitle }, doc));
    card.appendChild(createDiv({ className: 'dt2-set-note', text: copy.gptHint }, doc));
    const checked = this.fieldValues.has('gs-enabled') ? this.checkbox('gs-enabled') : gs.enabled;
    card.appendChild(this.check(copy.enabled, checked, { 'data-field': 'gs-enabled' }));
    const grid = card.appendChild(createDiv({ className: 'dt2-tts-grid' }, doc));
    const mode = createEl('select', { attrs: { 'data-field': 'gs-mode' } }, doc);
    mode.appendChild(createEl('option', { text: copy.modeLocal, attrs: { value: 'local' } }, doc));
    mode.appendChild(createEl('option', { text: copy.modeRemote, attrs: { value: 'remote' } }, doc));
    mode.value = this.fieldValues.get('gs-mode') ?? gs.mode;
    grid.appendChild(this.labeled(copy.mode, mode, doc));
    grid.appendChild(this.labeled(copy.baseUrl, this.textInput('gs-base', 'http://127.0.0.1:9880', 'text', gs.baseUrl), doc));
    const keyLabel = zh ? 'API Key（可选）' : 'API key (optional)';
    card.appendChild(this.labeled(keyLabel, this.textInput('gs-key', copy.keyPlaceholder, 'password'), doc));
    const advanced = this.disclosure(card, 'gpt-launch', zh ? '本机启动选项' : 'Local launch options');
    advanced.appendChild(this.labeled(copy.installDir, this.textInput('gs-install', '', 'text', gs.installDir), doc));
    advanced.appendChild(this.labeled(copy.command, this.textInput('gs-cmd', '', 'text', gs.command), doc));
    const actions = card.appendChild(createDiv({ className: 'dt2-tts-actions' }, doc));
    const save = actions.appendChild(this.button('save-gptsovits', copy.saveGpt));
    save.classList.add('dt2-btn-accent');
    save.disabled = this.gptBusy;
    actions.appendChild(this.button('probe-gptsovits', copy.probeGpt)).disabled = this.gptBusy;
    const { runtime } = this.options.suite;
    const managed = runtime.managed;
    const start = actions.appendChild(this.button('start-gptsovits', zh ? '启动本机服务' : 'Start local server'));
    start.disabled = this.gptBusy || managed || !gs.enabled || gs.mode !== 'local';
    start.title = zh ? '使用已保存的本机配置启动' : 'Start with the saved local configuration';
    actions.appendChild(this.button('stop-gptsovits', zh ? '停止本机服务' : 'Stop local server')).disabled = this.gptBusy || !managed;
    card.appendChild(createDiv({
      className: 'dt2-tts-status', attrs: { 'data-role': 'gpt-status', role: 'status' },
      text: [managed ? (zh ? '本机服务运行中' : 'Local server running') : '', this.gptStatus].filter(Boolean).join(' · ')
        || (zh ? '尚未检查服务状态' : 'Server status unchecked'),
    }, doc));
    // Observe process exits and idle shutdown without sending unsolicited network probes.
    if (managed && this.managedTimer === undefined) {
      this.managedTimer = window.setInterval(() => {
        if (runtime.managed || this.gptBusy) return;
        this.stopManagedWatch();
        this.gptStatus = zh ? '本机服务已停止' : 'Local server stopped';
        this.render();
      }, 1000);
    }
    actions.appendChild(this.button('run-preflight', copy.runPreflight)).title = copy.preflightTitle;
    if (this.preflightResult) this.renderPreflight(card, this.preflightResult);
    this.renderGptModels(card, doc);

    for (const item of gs.voices) {
      const row = panel.appendChild(createDiv({ className: 'dt2-tts-item', attrs: { 'data-gpt-voice': item.id } }, doc));
      row.appendChild(createSpan({ text: item.name }, doc));
      const choice = `gptsovits:${item.id}`;
      row.appendChild(this.previewChoice === choice
        ? this.button('stop-preview', copy.stopPreview)
        : this.button('preview-service-voice', copy.preview, choice));
      row.appendChild(this.button('delete-gpt-voice', zh ? '删除' : 'Delete', item.id));
    }

    const voice = panel.appendChild(createDiv({ className: 'dt2-tts-form' }, doc));
    voice.appendChild(createEl('h4', { text: copy.addGptVoice }, doc));
    const fields = voice.appendChild(createDiv({ className: 'dt2-tts-grid' }, doc));
    fields.appendChild(this.labeled(copy.voiceName, this.textInput('gs-vname', copy.voiceName), doc));
    fields.appendChild(this.labeled(copy.promptLang, this.textInput('gs-plang', 'zh', 'text', zh ? 'zh' : 'en'), doc));
    voice.appendChild(this.labeled(copy.refAudio, this.textInput('gs-ref', ''), doc));
    voice.appendChild(this.labeled(copy.refFile, createEl('input', {
      attrs: { type: 'file', accept: 'audio/*', 'data-input': 'ref-file' },
    }, doc), doc));
    voice.appendChild(this.labeled(copy.promptText, this.textInput('gs-prompt', copy.promptText), doc));
    const weights = this.disclosure(voice, 'weights', zh ? '模型权重（可选）' : 'Model weights (optional)');
    weights.appendChild(createDiv({ className: 'dt2-set-note', text: copy.weightsHint }, doc));
    weights.appendChild(this.labeled(zh ? 'GPT 权重路径' : 'GPT weights path', this.textInput('gs-gpt', 'gpt.ckpt'), doc));
    weights.appendChild(this.labeled(zh ? 'SoVITS 权重路径' : 'SoVITS weights path', this.textInput('gs-sovits', 'sovits.pth'), doc));
    voice.appendChild(this.button('add-gpt-voice', copy.addGptVoice));
  }

  private renderPreflight(card: HTMLElement, check: GptSovitsSetupCheck): void {
    const zh = this.locale === 'zh';
    const reasons = {
      'intel-mac': zh ? '暂不支持 Intel Mac，建议连接远程服务。' : 'Intel Macs require a remote service.',
      disk: zh ? '可用磁盘空间不足。' : 'Not enough free disk space.',
      memory: zh ? '内存低于建议值。' : 'Memory is below the recommended minimum.',
      'gpu-too-small': zh ? '显存不足。' : 'Not enough GPU memory.',
    };
    const summary = zh
      ? `${check.device.toUpperCase()} · 预计下载 ${check.downloadGb} GB，安装占用 ${check.diskGb} GB。`
      : `${check.device.toUpperCase()} · ${check.downloadGb} GB download, ${check.diskGb} GB installed.`;
    const notes = [summary];
    if (check.blocked) notes.push(reasons[check.blocked]);
    if (!this.options.preflightRunner) {
      notes.push(zh ? '仅检查系统架构、内存和磁盘，未检测独立显卡或开发工具。' : 'Checks architecture, memory and disk only. GPU and tools were not checked.');
    } else if (check.missing.length) {
      notes.push(`${zh ? '缺少工具' : 'Missing tools'} · ${check.missing.join(', ')}`);
    }
    card.appendChild(createDiv({
      className: check.blocked || (this.options.preflightRunner && check.missing.length) ? 'dt2-tts-warn' : 'dt2-tts-notice',
      text: notes.join(' '), attrs: { 'data-role': 'preflight', role: 'status' },
    }, card.ownerDocument));
  }

  private renderGptModels(card: HTMLElement, doc: Document): void {
    const zh = this.locale === 'zh';
    const box = card.appendChild(createDiv({ className: 'dt2-tts-models', attrs: { 'data-role': 'gpt-models' } }, doc));
    box.appendChild(createEl('h5', { text: zh ? '基础模型状态' : 'Base model status' }, doc));
    for (const entry of GPTSOVITS_MODEL_CATALOG) {
      const status = this.gptModels.find((one) => one.version === entry.version);
      const text = status?.installed
        ? `${entry.label} · ${zh ? '已就绪' : 'ready'}`
        : `${entry.label} · ${zh ? '未检测到，可在确认后安装' : 'not found, install after confirmation'}`;
      box.appendChild(createDiv({ className: status?.installed ? 'dt2-tts-notice' : 'dt2-tts-warn', text }, doc));
    }
    box.appendChild(createDiv({
      className: 'dt2-set-note',
      text: zh ? '插件只做环境和模型状态检查。下载或安装前需要你明确确认。' : 'The plugin only checks environment and model status. Downloads and installs require explicit confirmation.',
    }, doc));
  }

  private progressText(progress: number): string {
    return this.locale === 'zh' ? `正在下载并校验 · ${progress}%` : `Downloading and verifying · ${progress}%`;
  }

  private renderCommunity(panel: HTMLElement, doc: Document): void {
    const { community } = this.options.suite;
    const zh = this.locale === 'zh';
    const job = community.job();
    const browsing = Boolean(this.browseAbort && !this.browseAbort.signal.aborted);
    const copy = this.copy;
    const lists = community.listsView();
    const browse = (label: string, repo?: string, path?: string): HTMLButtonElement => {
      const button = this.button('browse-community', label);
      if (repo !== undefined) button.dataset.repo = repo;
      if (path !== undefined) button.dataset.path = path;
      button.disabled = browsing;
      return button;
    };
    const pack = (repo: string, path: string): HTMLButtonElement => {
      const button = this.button('import-pack', copy.importBtn, path);
      button.dataset.repo = repo;
      button.disabled = !this.consentChecked || job.state === 'running';
      return button;
    };
    const card = panel.appendChild(createDiv({ className: 'dt2-tts-form' }, doc));
    card.appendChild(createEl('h4', { text: copy.communityTitle }, doc));
    card.appendChild(createDiv({ className: 'dt2-set-note', text: copy.communityHint }, doc));
    card.appendChild(createDiv({
      className: 'dsh-grind-license dt2-tts-warn', text: community.licenseNotice()[this.locale], attrs: { 'data-role': 'license-notice' },
    }, doc));
    for (const col of lists.collections) {
      card.appendChild(createDiv({
        className: 'dt2-tts-item', text: `${col.label} · ${col.by} · ${col.license} · ${col.revision.slice(0, 8)}`,
        attrs: { 'data-collection': col.repo },
      }, doc)).appendChild(browse(zh ? '浏览' : 'Browse', col.repo, ''));
    }
    for (const item of lists.reviewed) {
      card.appendChild(createDiv({
        className: 'dt2-tts-item', text: `${item.name} · ${item.by} · ${item.license}`, attrs: { 'data-reviewed': item.path },
      }, doc)).appendChild(pack(item.repo, item.path));
    }
    const grid = card.appendChild(createDiv({ className: 'dt2-tts-grid' }, doc));
    grid.appendChild(this.labeled(copy.browseRepo, this.textInput('cm-repo', '', 'text', lists.collections[0]?.repo ?? ''), doc));
    grid.appendChild(this.labeled(zh ? '浏览目录' : 'Browse folder', this.textInput('cm-root', '/'), doc));
    grid.appendChild(browse(browsing ? (zh ? '浏览中…' : 'Browsing…') : (zh ? '浏览 / 刷新' : 'Browse / refresh')));
    grid.appendChild(this.labeled(copy.importPath, this.textInput('cm-path', '', 'text'), doc));
    card.appendChild(this.check(copy.consent, this.consentChecked, { 'data-field': 'cm-consent', 'data-input': 'cm-consent-toggle' }));
    if (this.collection) {
      const { repo, root, entries } = this.collection;
      const results = card.appendChild(createDiv({ attrs: { 'data-role': 'community-results' } }, doc));
      if (root) results.appendChild(browse(zh ? '返回上级' : 'Up one folder', repo, root.split('/').slice(0, -1).join('/')));
      if (!entries.length) results.appendChild(createDiv({ text: zh ? '此目录为空' : 'Empty folder' }, doc));
      for (const entry of entries) {
        const row = results.appendChild(createDiv({ className: 'dt2-tts-item', attrs: { 'data-path': entry.path } }, doc));
        if (/\.zip$/i.test(entry.path)) {
          row.appendChild(createSpan({ text: entry.name }, doc));
          row.appendChild(pack(repo, entry.path));
        } else {
          row.appendChild(browse(entry.name, repo, entry.path));
        }
      }
    }
    const actions = card.appendChild(createDiv({ className: 'dt2-tts-actions' }, doc));
    const submit = actions.appendChild(this.button('import-community', copy.importBtn));
    submit.classList.add('dt2-btn-accent');
    submit.disabled = !this.consentChecked || job.state === 'running';
    if (job.state === 'running') {
      actions.appendChild(this.button('cancel-community', copy.cancelImport));
      card.appendChild(createDiv({
        className: 'dt2-tts-status', text: this.progressText(job.progress), attrs: { 'data-role': 'cm-status', role: 'status' },
      }, doc));
    }
    actions.appendChild(createEl('a', {
      text: copy.formLink, attrs: { href: VOICE_FORM_URL, target: '_blank', rel: 'noopener noreferrer', 'data-action': 'open-voice-form' },
    }, doc));
  }

  private renderServiceCenter(doc: Document): HTMLElement {
    const zh = this.locale === 'zh';
    const kind = kindOf(this.serviceKindId) ?? VOICE_KINDS[0]!;
    const section = createDiv({ className: 'dsh-grind-service-center', attrs: { 'data-role': 'service-center' } }, doc);
    const views = this.options.suite.store.toOpenAiViews();
    if (views.length > 0) {
      const list = section.appendChild(createDiv({ className: 'dsh-grind-service-list', attrs: { 'data-role': 'configured-services' } }, doc));
      for (const endpoint of views) list.appendChild(this.renderEndpoint(doc, endpoint));
    }

    const form = section.appendChild(createDiv({ className: 'dt2-tts-form', attrs: { 'data-dt2-tts': 'service-form' } }, doc));
    const head = form.appendChild(createDiv({ className: 'dt2-tray-row' }, doc));
    if (this.editingServiceId) {
      head.appendChild(createEl('h4', {
        text: `${zh ? '正在编辑' : 'Editing'} · ${this.serviceDraft.name}`, attrs: { 'data-role': 'editing-service' },
      }, doc));
      head.appendChild(this.button('cancel-service-edit', zh ? '取消编辑' : 'Cancel edit'));
    } else {
      head.appendChild(createEl('h4', { text: zh ? '添加配音服务' : 'Add a voice service' }, doc));
    }
    const cats = form.appendChild(createDiv({
      className: 'dsh-grind-service-cats dt2-tts-chips', attrs: { 'data-role': 'service-categories' },
    }, doc));
    for (const group of SERVICE_GROUPS) {
      const button = cats.appendChild(this.button('service-group', group[this.locale], group.id));
      button.className = 'dt2-chip';
      button.setAttribute('data-category', group.id);
      button.setAttribute('aria-pressed', String(this.serviceGroup === group.id));
    }
    const kindSelect = createEl('select', { attrs: { 'data-input': 'service-kind', 'data-field': 'service-kind' } }, doc);
    for (const group of SERVICE_GROUPS) {
      if (group.id === 'all' || (this.serviceGroup !== 'all' && group.id !== this.serviceGroup)) continue;
      const options = kindSelect.appendChild(createEl('optgroup', { attrs: { label: group[this.locale] } }, doc));
      for (const item of VOICE_KINDS.filter((one) => one.where === group.id)) {
        options.appendChild(createEl('option', { text: item.name[this.locale], attrs: { value: item.id, 'data-where': item.where } }, doc));
      }
    }
    kindSelect.value = kind.id;
    form.appendChild(this.labeled(zh ? '用哪一家' : 'Service', kindSelect, doc));
    if (kind.note) form.appendChild(createDiv({
      className: 'dsh-grind-voice-hint', text: kind.note[this.locale], attrs: { 'data-role': 'kind-note' },
    }, doc));
    const links = createDiv({ className: 'dsh-grind-service-links dt2-tts-links' }, doc);
    for (const [href, text] of [
      [kind.keyUrl, zh ? '去领 Key ↗' : 'Get a key ↗'],
      [kind.docs, zh ? '官方文档 ↗' : 'Official docs ↗'],
      [kind.voicesUrl, zh ? '全部声音说明 ↗' : 'Voice guide ↗'],
    ] as const) {
      if (href) links.appendChild(createEl('a', { text, attrs: { href, target: '_blank', rel: 'noopener noreferrer' } }, doc));
    }
    if (links.childElementCount) form.appendChild(links);
    this.renderServiceFields(form, kind);
    this.renderServiceVoices(form, kind);

    const actions = form.appendChild(createDiv({ className: 'dt2-tts-actions' }, doc));
    const save = this.editingServiceId ? (zh ? '保存修改' : 'Save changes') : (zh ? '保存服务' : 'Save service');
    const submit = actions.appendChild(this.button('save-service', save));
    submit.classList.add('dt2-btn-accent');
    submit.disabled = this.saving;
    actions.appendChild(createSpan({
      className: 'dt2-set-note', text: zh ? '密钥仅存入 SecretStorage' : 'Keys stay in SecretStorage.',
    }, doc));
    return section;
  }

  private renderEndpoint(doc: Document, ep: OpenAiTtsEndpointView): HTMLElement {
    const zh = this.locale === 'zh';
    const card = createDiv({
      className: 'dsh-grind-service-card', attrs: { 'data-service-id': ep.id, 'data-endpoint-id': ep.id },
    }, doc);
    const head = card.appendChild(createDiv({ className: 'dt2-tray-row' }, doc));
    const meta = head.appendChild(createDiv({ className: 'dt2-tray-meta' }, doc));
    meta.appendChild(createEl('b', { text: ep.name }, doc));
    meta.appendChild(createEl('small', {
      text: [kindOf(ep.kind)?.name[this.locale], ep.model, ep.hasKey ? this.copy.hasKey : this.copy.noKey].filter(Boolean).join(' · '),
    }, doc));
    const actions = head.appendChild(createDiv({ className: 'dt2-tts-actions' }, doc));
    actions.appendChild(this.button('test-openai', this.testing ? this.copy.testing : this.copy.testEndpoint, ep.id)).disabled = this.testing;
    actions.appendChild(this.button('edit-service', zh ? '编辑' : 'Edit', ep.id));
    actions.appendChild(this.button('delete-openai', this.copy.delete, ep.id)).classList.add('dt2-tts-danger');
    const list = card.appendChild(createDiv({ className: 'dt2-tts-list' }, doc));
    for (const voice of ep.voices) {
      const choice = `openai:${ep.id}:${voice.id}`;
      const active = this.options.suite.prefs.voice === choice;
      const item = list.appendChild(createDiv({
        className: 'dsh-grind-service-voice dt2-tts-item', attrs: { 'data-voice-id': voice.id, 'data-active': String(active) },
      }, doc));
      item.appendChild(createSpan({ className: 'dt2-tts-item-info', text: voice.name, title: voice.voice }, doc));
      item.appendChild(this.button('preview-service-voice', this.copy.preview, choice));
      const use = active ? (zh ? '使用中' : 'Active') : (zh ? '选用' : 'Use');
      item.appendChild(this.button('use-service-voice', use, choice)).disabled = active;
    }
    return card;
  }

  private renderServiceFields(form: HTMLElement, kind: VoiceKind): void {
    const doc = form.ownerDocument;
    const zh = this.locale === 'zh';
    const draft = this.serviceDraft;
    const grid = form.appendChild(createDiv({ className: 'dt2-tts-grid' }, doc));
    const base = this.textInput('svc-base', 'https://…', 'text', draft.baseUrl);
    base.setAttribute('data-role', 'service-base');
    grid.appendChild(this.labeled(zh ? '服务地址' : 'Service URL', base, doc));
    if (kind.key !== 'none') {
      const placeholder = this.editingHasKey ? (zh ? '已保存（留空沿用）' : 'Saved (leave empty to keep)') : (kind.keyName ?? 'API Key');
      const label = (kind.keyName ?? 'API Key') + (kind.key === 'maybe' ? (zh ? '（可选）' : ' (optional)') : '');
      grid.appendChild(this.labeled(label, this.textInput('svc-key', placeholder, 'password', draft.apiKey), doc));
    }
    if (kind.id !== 'breeze-home') {
      const lang = createEl('select', { attrs: { 'data-field': 'svc-lang', 'data-role': 'service-lang' } }, doc);
      for (const option of LANG.pick ?? []) {
        const text = option.value === 'auto' ? (zh ? '自动识别' : 'Auto') : option.label;
        lang.appendChild(createEl('option', { text, attrs: { value: option.value } }, doc));
      }
      lang.value = draft.extra.lang ?? 'auto';
      grid.appendChild(this.labeled(LANG.name[this.locale], lang, doc));
      const model = this.textInput('svc-model', zh ? '可手填型号' : 'Model ID', 'text', draft.model);
      if (kind.models.length) {
        const dataList = createEl('datalist', { attrs: { id: `${this.prefix}-models` } }, doc);
        for (const value of kind.models) dataList.appendChild(createEl('option', { attrs: { value } }, doc));
        model.setAttribute('list', dataList.id);
        grid.appendChild(dataList);
      }
      grid.appendChild(this.labeled(zh ? '型号' : 'Model', model, doc));
    }
    const advanced = this.disclosure(form, 'service', zh ? '高级设置' : 'Advanced settings');
    const extras = advanced.appendChild(createDiv({ className: 'dt2-tts-grid' }, doc));
    const format = createEl('select', { attrs: { 'data-field': 'svc-format' } }, doc);
    for (const value of kind.formats.length ? kind.formats : OPENAI_FORMATS) {
      format.appendChild(createEl('option', { text: value.toUpperCase(), attrs: { value } }, doc));
    }
    format.value = draft.format;
    extras.appendChild(this.labeled(zh ? '声音格式' : 'Audio format', format, doc));
    extras.appendChild(this.labeled(zh ? '服务显示名称' : 'Display name', this.textInput('svc-name', '', 'text', draft.name), doc));
    for (const field of kind.fields ?? []) {
      if (field.id === 'lang') continue;
      const parent = field.maybe ? extras : grid;
      const label = field.name[this.locale] + (field.maybe ? (zh ? '（可选）' : ' (optional)') : '');
      parent.appendChild(this.labeled(label, this.extraControl(field, doc), doc));
    }
  }

  private renderServiceVoices(form: HTMLElement, kind: VoiceKind): void {
    const doc = form.ownerDocument;
    const zh = this.locale === 'zh';
    if (kind.voices.length) {
      form.appendChild(createDiv({ className: 'dt2-set-note', text: zh ? '现成声音（点亮选用）' : 'Ready voices' }, doc));
      const chips = form.appendChild(createDiv({
        className: 'dsh-grind-voice-chips dt2-tts-chips', attrs: { 'data-role': 'ready-voices' },
      }, doc));
      for (const voice of kind.voices) {
        const selected = this.serviceDraft.picked.has(voice.voice);
        const chip = chips.appendChild(this.button('toggle-ready-voice', voice.name, voice.voice));
        chip.className = 'dsh-grind-chip dt2-chip';
        chip.classList.toggle('is-selected', selected);
        chip.setAttribute('aria-pressed', String(selected));
        chip.title = voice.voice;
      }
    }
    if (this.serviceDraft.rows.length) {
      form.appendChild(createDiv({
        className: 'dt2-set-note', text: zh ? '自定义声音' : 'Custom voices', attrs: { 'data-role': 'custom-voices-label' },
      }, doc));
      const rows = form.appendChild(createDiv({ className: 'dsh-grind-voice-rows', attrs: { 'data-role': 'custom-voices' } }, doc));
      this.serviceDraft.rows.forEach((row, index) => {
        const wrap = rows.appendChild(createDiv({
          className: 'dsh-grind-voice-row dt2-tts-vrow', attrs: { 'data-cv-row': String(index) },
        }, doc));
        for (const [key, placeholder] of [
          ['name', zh ? '显示名称' : 'Label'],
          ['voice', kind.id === 'breeze-home' ? this.copy.breezeVoice : zh ? '声音编号' : 'Voice ID'],
          ['model', zh ? '单独型号（可选）' : 'Model override'],
        ] as const) {
          if (kind.id === 'breeze-home' && key === 'model') continue;
          wrap.appendChild(createEl('input', {
            attrs: { type: 'text', placeholder, 'aria-label': placeholder, 'data-cv': key },
          }, doc)).value = row[key];
        }
        wrap.appendChild(this.button('remove-custom-voice', zh ? '移除' : 'Remove', String(index)));
      });
    }
    const actions = form.appendChild(createDiv({ className: 'dt2-tts-actions' }, doc));
    actions.appendChild(this.button('add-custom-voice', zh ? '自己写一个声音' : 'Type in a voice'));
    if (kind.lists || kind.id === 'openai-like') {
      const label = this.fetchingVoices ? (zh ? '正在取…' : 'Fetching…') : (zh ? '取回全部声音' : 'Fetch all voices');
      actions.appendChild(this.button('fetch-service-voices', label)).disabled = this.fetchingVoices;
    }
    if (this.foundVoices?.length) {
      const box = form.appendChild(createDiv({ className: 'dsh-grind-found-voices dt2-tray-row', attrs: { 'data-role': 'found-voices' } }, doc));
      const select = createEl('select', { attrs: { 'data-field': 'svc-found-voice' } }, doc);
      for (const row of this.foundVoices) {
        const label = [row.name, row.voice !== row.name ? row.voice : '', row.about].filter(Boolean).join(' · ');
        select.appendChild(createEl('option', { text: label, attrs: { value: row.voice } }, doc));
      }
      const count = this.foundVoices.length;
      const label = box.appendChild(this.labeled(zh ? `共 ${count} 个声音` : `${count} voices`, select, doc));
      label.setAttribute('data-role', 'found-count');
      box.appendChild(this.button('add-found-voice', zh ? '加入这个声音' : 'Add selected voice'));
    }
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
      const ta = createEl('textarea', { className: 'dt2-tts-code', attrs: { ...attrs, rows: '4', placeholder: field.hint ?? '' } }, doc);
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

  /** Native menus can truncate labels. Keep the selection legible even in a narrow pane. */
  private showChoice(select: HTMLSelectElement): void {
    const text = select.options.item(select.selectedIndex)?.text ?? '';
    select.title = text;
    const parent = select.parentElement;
    if (!parent) return;
    parent.querySelector('[data-role="full-choice"]')?.remove();
    if (text.replace(/[^\x20-\x7e]/g, 'xx').length <= 24) return;
    const doc = select.ownerDocument;
    const detail = createEl('small', { className: 'dsh-grind-voice-hint', attrs: { 'data-role': 'full-choice', 'aria-hidden': 'true' } }, doc);
    // A service can use a long, unbroken UUID for the voice name.
    for (const part of text.match(/.{1,18}/gu) ?? []) {
      if (detail.hasChildNodes()) detail.appendChild(doc.createElement('wbr'));
      detail.append(part);
    }
    parent.appendChild(detail);
  }

  private labeled(label: string, control: HTMLElement, doc: Document): HTMLElement {
    const wrap = createEl('label', { className: 'dt2-tts-field dsh-grind-service-field' }, doc);
    wrap.appendChild(createSpan({ text: label }, doc));
    wrap.appendChild(control);
    if (control.tagName === 'SELECT') {
      const select = control as HTMLSelectElement;
      for (const option of select.options) option.title = option.text;
      this.showChoice(select);
    }
    return wrap;
  }

  private button(action: string, text: string, id?: string): HTMLButtonElement {
    const doc = this.options.containerEl.ownerDocument;
    return createEl('button', { className: 'dt2-btn', text, attrs: { type: 'button', 'data-action': action, ...(id !== undefined ? { 'data-id': id } : {}) } }, doc);
  }

  private textInput(field: string, placeholder: string, type = 'text', value?: string): HTMLInputElement {
    const doc = this.options.containerEl.ownerDocument;
    const useSavedMap = !field.startsWith('svc-');
    const initial = useSavedMap && this.fieldValues.has(field) ? (this.fieldValues.get(field) ?? '') : (value ?? '');
    const input = createEl('input', { attrs: { type, 'data-field': field, placeholder } }, doc);
    if (type === 'password') input.autocomplete = 'off';
    input.value = initial;
    return input;
  }

}
