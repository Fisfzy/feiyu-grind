import type {
  App as ObsidianApp,
  EventRef as ObsidianEventRef,
  PluginManifest,
  SettingDefinitionItem as ObsidianSettingDefinitionItem,
} from 'obsidian';

export interface MockEventRef {
  readonly events: Events;
  readonly name: string;
  readonly callback: (...args: never[]) => unknown;
}

export type EventRef = MockEventRef & ObsidianEventRef;

type Listener = { readonly callback: (...args: never[]) => unknown; readonly ctx: unknown };

export class Events {
  private readonly handlers = new Map<string, Set<Listener>>();

  on(name: string, callback: (...args: never[]) => unknown, ctx?: unknown): EventRef {
    let set = this.handlers.get(name);
    if (!set) {
      set = new Set();
      this.handlers.set(name, set);
    }
    const listener: Listener = { callback, ctx };
    set.add(listener);
    const ref: MockEventRef = {
      events: this,
      name,
      callback: (...args: never[]) => callback.call(ctx as never, ...args),
    };
    (ref as { __listener?: Listener }).__listener = listener;
    return ref as unknown as EventRef;
  }

  offref(ref: ObsidianEventRef): void {
    const candidate = ref as unknown as MockEventRef & { __listener?: Listener };
    if (!candidate || candidate.events !== this) return;
    const set = this.handlers.get(candidate.name);
    if (!set) return;
    if (candidate.__listener) set.delete(candidate.__listener);
    if (set.size === 0) this.handlers.delete(candidate.name);
  }

  off(name: string, callback: (...args: never[]) => unknown): void {
    const set = this.handlers.get(name);
    if (!set) return;
    for (const listener of set) {
      if (listener.callback === callback) set.delete(listener);
    }
    if (set.size === 0) this.handlers.delete(name);
  }

  trigger(name: string, ...args: never[]): void {
    const set = this.handlers.get(name);
    if (!set) return;
    for (const listener of [...set]) listener.callback.apply(listener.ctx as never, args);
  }

  listenerCount(name?: string): number {
    if (name !== undefined) return this.handlers.get(name)?.size ?? 0;
    let sum = 0;
    for (const set of this.handlers.values()) sum += set.size;
    return sum;
  }
}

export function getEventListenerCount(events: Events, name?: string): number {
  return events.listenerCount(name);
}

interface DomRegistration {
  readonly target: EventTarget;
  readonly type: string;
  readonly listener: EventListenerOrEventListenerObject;
  readonly options?: boolean | AddEventListenerOptions;
}

export class Component {
  private _loaded = false;
  private readonly children: Component[] = [];
  private readonly cleanups: (() => void)[] = [];
  private readonly intervals = new Set<number>();
  private readonly domRegs: DomRegistration[] = [];
  private readonly eventRefs: ObsidianEventRef[] = [];
  private loadPromise: Promise<void> = Promise.resolve();

  get loaded(): boolean {
    return this._loaded;
  }

  load(): void {
    if (this._loaded) return;
    this._loaded = true;
    let result: unknown;
    try {
      result = this.onload();
    } catch (error) {
      this._loaded = false;
      throw error;
    }
    const own = result instanceof Promise ? result : Promise.resolve();
    if (result instanceof Promise) {
      this.loadPromise = own.then(() => {
        for (const child of this.children.slice()) child.load();
      });
    } else {
      for (const child of this.children.slice()) child.load();
      this.loadPromise = own;
    }
  }

  onload(): void | Promise<void> {}

  async whenLoaded(): Promise<void> {
    await this.loadPromise;
  }

  unload(): void {
    if (!this._loaded) return;
    this._loaded = false;
    while (this.children.length) this.children.pop()!.unload();
    for (const ref of this.eventRefs.splice(0)) {
      const r = ref as unknown as MockEventRef;
      r.events.offref(ref);
    }
    for (const reg of this.domRegs.splice(0)) {
      reg.target.removeEventListener(reg.type, reg.listener, reg.options);
    }
    for (const id of this.intervals) window.clearInterval(id);
    this.intervals.clear();
    while (this.cleanups.length) {
      const cleanup = this.cleanups.pop()!;
      try {
        cleanup();
      } catch {
        // Continue unloading remaining registrations.
      }
    }
    this.onunload();
  }

  onunload(): void {}

  addChild<T extends Component>(component: T): T {
    this.children.push(component);
    if (this._loaded) component.load();
    return component;
  }

  removeChild<T extends Component>(component: T): T {
    const index = this.children.indexOf(component);
    if (index !== -1) {
      this.children.splice(index, 1);
      component.unload();
    }
    return component;
  }

  register(cb: () => void): void {
    this.cleanups.push(cb);
  }

  registerEvent(eventRef: ObsidianEventRef): void {
    this.eventRefs.push(eventRef);
  }

  registerDomEvent<K extends keyof HTMLElementEventMap>(
    el: HTMLElement,
    type: K,
    callback: (this: HTMLElement, ev: HTMLElementEventMap[K]) => unknown,
  ): void {
    const listener = (ev: Event): void => {
      void callback.call(el, ev as HTMLElementEventMap[K]);
    };
    el.addEventListener(type, listener);
    this.domRegs.push({ target: el, type, listener });
  }

  registerInterval(id: number): number {
    this.intervals.add(id);
    return id;
  }

  debugState(): { loaded: boolean; children: number; cleanups: number; intervals: number; domListeners: number; eventRefs: number } {
    return {
      loaded: this._loaded,
      children: this.children.length,
      cleanups: this.cleanups.length,
      intervals: this.intervals.size,
      domListeners: this.domRegs.length,
      eventRefs: this.eventRefs.length,
    };
  }
}

export function normalizePath(path: string): string {
  return (
    path
      .replace(/[/\\]+/g, '/')
      .replace(/^\/+|\/+$/g, '')
      .replace(/[\u00A0\u202F]/g, ' ')
      .normalize('NFC') || '/'
  );
}

export const Platform = {
  isDesktop: true,
  isMobile: false,
  isDesktopApp: true,
  isMobileApp: false,
  isIosApp: false,
  isAndroidApp: false,
  isMacOS: true,
  isWin: false,
  isLinux: false,
  isIos: false,
  isAndroid: false,
  isSafari: false,
  isPhone: false,
  isTablet: false,
};

export class Keymap {
  static isModEvent(event?: Event | KeyboardEvent | MouseEvent | null): boolean | 'tab' | 'split' | 'window' {
    void event;
    return false;
  }
}

export class Scope {}

export class Notice {
  static readonly open: Notice[] = [];
  messageEl: HTMLElement;

  constructor(message: string | DocumentFragment, timeout?: number) {
    void timeout;
    this.messageEl = document.createElement('div');
    this.messageEl.textContent = typeof message === 'string' ? message : message.textContent;
    Notice.open.push(this);
  }

  hide(): void {
    const index = Notice.open.indexOf(this);
    if (index !== -1) Notice.open.splice(index, 1);
  }

  setMessage(message: string | DocumentFragment): this {
    this.messageEl.textContent = typeof message === 'string' ? message : message.textContent;
    return this;
  }
}

export class TAbstractFile {
  vault: Vault;
  path: string;
  name: string;
  parent: TFolder | null = null;

  constructor(vault: Vault, path: string) {
    this.vault = vault;
    this.path = normalizePath(path);
    this.name = this.path.split('/').pop() ?? this.path;
  }
}

export class TFile extends TAbstractFile {
  stat = { ctime: 0, mtime: 0, size: 0 };
  basename = '';
  extension = '';

  constructor(vault: Vault, path: string) {
    super(vault, path);
    const dot = this.name.lastIndexOf('.');
    this.basename = dot === -1 ? this.name : this.name.slice(0, dot);
    this.extension = dot === -1 ? '' : this.name.slice(dot + 1);
  }
}

export class TFolder extends TAbstractFile {
  children: TAbstractFile[] = [];
  isRoot = false;
}

export class FileSystemAdapter {
  private readonly basePath: string;

  constructor(basePath = '/mock-vault') {
    this.basePath = basePath;
  }

  getBasePath(): string {
    return this.basePath;
  }

  getFullPath(relativePath: string): string {
    return `${this.basePath}/${normalizePath(relativePath)}`;
  }

  async exists(normalizedPath: string): Promise<boolean> {
    void normalizedPath;
    return false;
  }
}

function folderKey(path: string): string {
  const normalized = normalizePath(path);
  return normalized === '/' ? '' : normalized;
}

export class Vault extends Events {
  adapter: FileSystemAdapter = new FileSystemAdapter();
  configDir = '.obsidian';
  private readonly files = new Map<string, TFile>();
  private readonly contents = new Map<string, string>();
  private readonly folders = new Map<string, TFolder>();
  private readonly configs = new Map<string, unknown>();

  constructor() {
    super();
    const root = new TFolder(this, '/');
    root.isRoot = true;
    this.folders.set('', root);
  }

  getRoot(): TFolder {
    return this.folders.get('')!;
  }

  getFiles(): TFile[] {
    return [...this.files.values()].sort((a, b) => a.path.localeCompare(b.path));
  }

  getFolders(): TFolder[] {
    return [...this.folders.values()];
  }

  getAllLoadedFiles(): TAbstractFile[] {
    return [...this.getFiles(), ...this.getFolders()];
  }

  getAbstractFileByPath(path: string): TAbstractFile | null {
    const normalized = normalizePath(path);
    return this.files.get(normalized) ?? this.getFolderByPath(path);
  }

  getFileByPath(path: string): TFile | null {
    return this.files.get(normalizePath(path)) ?? null;
  }

  getFolderByPath(path: string): TFolder | null {
    return this.folders.get(folderKey(path)) ?? null;
  }

  async createFolder(path: string): Promise<TFolder> {
    const key = folderKey(path);
    if (!key) return this.getRoot();
    const existing = this.folders.get(key);
    if (existing) return existing;
    const normalized = normalizePath(key);
    const parts = normalized.split('/');
    const parentPath = parts.slice(0, -1).join('/');
    const folder = new TFolder(this, normalized);
    folder.parent = parentPath ? await this.createFolder(parentPath) : this.getRoot();
    folder.parent.children.push(folder);
    this.folders.set(key, folder);
    return folder;
  }

  async create(path: string, data: string): Promise<TFile> {
    const normalized = normalizePath(path);
    if (this.files.has(normalized)) throw new Error(`File already exists: ${normalized}`);
    const parts = normalized.split('/');
    const parentPath = parts.slice(0, -1).join('/');
    const folder = parentPath ? await this.createFolder(parentPath) : this.getRoot();
    const file = new TFile(this, normalized);
    file.parent = folder;
    file.stat = { ctime: Date.now(), mtime: Date.now(), size: data.length };
    folder.children.push(file);
    this.files.set(normalized, file);
    this.contents.set(normalized, data);
    this.trigger('create', file as never);
    return file;
  }

  async read(file: TFile): Promise<string> {
    if (!this.files.has(file.path)) throw new Error(`File not found: ${file.path}`);
    return this.contents.get(file.path) ?? '';
  }

  async cachedRead(file: TFile): Promise<string> {
    return this.read(file);
  }

  async modify(file: TFile, data: string): Promise<void> {
    if (!this.files.has(file.path)) throw new Error(`File not found: ${file.path}`);
    this.contents.set(file.path, data);
    file.stat.mtime = Date.now();
    file.stat.size = data.length;
    this.trigger('modify', file as never);
  }

  async process(file: TFile, fn: (data: string) => string): Promise<string> {
    const updated = fn(await this.read(file));
    await this.modify(file, updated);
    return updated;
  }

  async delete(file: TAbstractFile, force?: boolean): Promise<void> {
    void force;
    if (file instanceof TFile) {
      if (!this.files.delete(file.path)) return;
      this.contents.delete(file.path);
      const siblings = file.parent?.children;
      if (siblings) {
        const i = siblings.indexOf(file);
        if (i !== -1) siblings.splice(i, 1);
      }
      this.trigger('delete', file as never);
      return;
    }
    for (const child of [...(file as TFolder).children]) await this.delete(child, force);
    this.folders.delete(folderKey(file.path));
    this.trigger('delete', file as never);
  }

  async trash(file: TAbstractFile, system: boolean): Promise<void> {
    void system;
    await this.delete(file);
  }

  async rename(file: TAbstractFile, newPath: string): Promise<void> {
    const normalized = normalizePath(newPath);
    if (file instanceof TFile) {
      const oldPath = file.path;
      const content = this.contents.get(oldPath) ?? '';
      this.contents.delete(oldPath);
      this.files.delete(oldPath);
      this.contents.set(normalized, content);
      file.path = normalized;
      file.name = normalized.split('/').pop()!;
      this.files.set(normalized, file);
      this.trigger('rename', file as never, oldPath as never);
    }
  }

  getConfig(key: string): unknown {
    return this.configs.get(key);
  }

  setConfig(key: string, value: unknown): void {
    this.configs.set(key, value);
  }

  simulateExternalWrite(path: string, data: string): Promise<void> {
    const existing = this.getFileByPath(path);
    return existing ? this.modify(existing, data) : this.create(path, data).then(() => undefined);
  }
}

export class MetadataCache extends Events {
  getFileCache(file: TFile): null {
    void file;
    return null;
  }

  getCache(path: string): null {
    void path;
    return null;
  }

  fileToLinktext(file: TFile): string {
    return file.path.replace(/\.md$/, '');
  }
}

export class WorkspaceLeaf extends Component {
  view: ItemView | null = null;
  private detached = false;

  get isDetached(): boolean {
    return this.detached;
  }

  async openFile(file: TFile): Promise<void> {
    void file;
  }

  async setViewState(state: { type: string; active?: boolean; state?: Record<string, unknown> }): Promise<void> {
    void state;
  }

  detach(): void {
    this.detached = true;
  }
}

export class Workspace extends Events {
  private readonly leaves: WorkspaceLeaf[] = [];
  private layoutReady = false;

  getLeaf(): WorkspaceLeaf {
    const leaf = new WorkspaceLeaf();
    this.leaves.push(leaf);
    return leaf;
  }

  getLeavesOfType(type: string): WorkspaceLeaf[] {
    return this.leaves.filter((leaf) => (leaf.view as unknown as { getViewType?: string })?.getViewType === type || type === '');
  }

  getActiveFile(): TFile | null {
    return null;
  }

  async openLinkText(linktext: string, sourcePath: string, newLeaf?: boolean): Promise<void> {
    void linktext;
    void sourcePath;
    void newLeaf;
  }

  onLayoutReady(callback: () => unknown): void {
    if (this.layoutReady) {
      void callback();
      return;
    }
    const ref = this.on('layout-ready', callback as never);
    void ref;
  }

  triggerLayoutReady(): void {
    this.layoutReady = true;
    this.trigger('layout-ready');
  }

  registerLeaf(leaf: WorkspaceLeaf): void {
    this.leaves.push(leaf);
  }
}

export class SecretStorage extends Events {
  private readonly secrets = new Map<string, string>();

  setSecret(id: string, secret: string): void {
    if (!/^[a-z0-9-]+$/.test(id)) throw new Error(`Invalid secret ID: ${id}`);
    this.secrets.set(id, secret);
  }

  getSecret(id: string): string | null {
    return this.secrets.get(id) ?? null;
  }

  listSecrets(): string[] {
    return [...this.secrets.keys()];
  }
}

export class ItemView extends Component {
  app: ObsidianApp;
  containerEl: HTMLElement;
  leaf: WorkspaceLeaf;

  constructor(leaf: WorkspaceLeaf) {
    super();
    this.leaf = leaf;
    this.app = {} as ObsidianApp;
    this.containerEl = document.createElement('div');
    this.getViewType();
  }

  getViewType(): string {
    return 'unknown';
  }

  getDisplayText(): string {
    return '';
  }

  async onOpen(): Promise<void> {}
  async onClose(): Promise<void> {}
}

export class App {
  vault: Vault;
  workspace: Workspace;
  metadataCache: MetadataCache;
  secretStorage: SecretStorage;
  keymap = new Keymap();
  fileManager = {
    processFrontMatter: async (_file: TFile, fn: (fm: Record<string, unknown>) => void) => {
      fn({});
    },
    trashFile: async (file: TAbstractFile) => {
      await this.vault.trash(file, false);
    },
    renameFile: async (file: TFile, newPath: string) => {
      await this.vault.rename(file, newPath);
    },
  };

  constructor() {
    this.vault = new Vault();
    this.workspace = new Workspace();
    this.metadataCache = new MetadataCache();
    this.secretStorage = new SecretStorage();
  }
}

export class SettingTab {
  app: ObsidianApp;
  containerEl: HTMLElement;
  icon = '';
  settingItems: ObsidianSettingDefinitionItem[] = [];
  private currentCleanup: (() => void) | undefined;

  constructor(app: ObsidianApp) {
    this.app = app;
    this.containerEl = document.createElement('div');
    this.containerEl.className = 'dsh-grind-settings-tab';
  }

  getSettingDefinitions(): ObsidianSettingDefinitionItem[] {
    return [];
  }

  private readonly fallbackControls = new Map<string, unknown>();

  getControlValue(key: string): unknown {
    return this.fallbackControls.get(key);
  }

  setControlValue(key: string, value: unknown): void | Promise<void> {
    this.fallbackControls.set(key, value);
  }

  update(): void {
    this.settingItems = this.getSettingDefinitions();
    this.renderDefinitions();
  }

  refreshDomState(): void {
    const walk = (items: ObsidianSettingDefinitionItem[]): void => {
      for (const item of items) {
        if ('items' in item && item.items) walk(item.items as ObsidianSettingDefinitionItem[]);
        if ('name' in item && item.name) {
          const key = 'control' in item && item.control ? (item.control as { key?: string }).key : undefined;
          if (key) {
            const row = this.containerEl.querySelector(`[data-setting-key="${key}"]`);
            if (row instanceof HTMLElement) row.hidden = typeof item.visible === 'function' ? !item.visible() : item.visible === false;
          }
        }
      }
    };
    walk(this.settingItems);
  }

  display(): void {
    this.update();
  }

  hide(): void {
    this.currentCleanup?.();
    this.currentCleanup = undefined;
    this.containerEl.replaceChildren();
  }

  private renderDefinitions(): void {
    this.currentCleanup?.();
    this.containerEl.replaceChildren();
    for (const item of this.settingItems) {
      const row = this.renderItem(item as unknown as Record<string, unknown>);
      if (row) this.containerEl.appendChild(row);
    }
    this.refreshDomState();
  }

  private renderItem(item: Record<string, unknown>): HTMLElement | null {
    if (item.type === 'group' || item.type === 'list') {
      const group = document.createElement('div');
      group.className = 'setting-group';
      for (const child of (item.items as Record<string, unknown>[]) ?? []) {
        const row = this.renderItem(child);
        if (row) group.appendChild(row);
      }
      return group;
    }
    if (item.control) {
      const control = item.control as Record<string, unknown>;
      const key = String(control.key);
      const row = document.createElement('div');
      row.className = 'setting-item';
      row.dataset.settingKey = key;
      const label = document.createElement('div');
      label.className = 'setting-item-name';
      label.textContent = String(item.name ?? key);
      row.appendChild(label);

      let input: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;
      if (control.type === 'dropdown') {
        const select = document.createElement('select');
        for (const [value, text] of Object.entries(control.options as Record<string, string>)) {
          const option = document.createElement('option');
          option.value = value;
          option.textContent = text;
          select.appendChild(option);
        }
        input = select;
      } else if (control.type === 'textarea') {
        input = document.createElement('textarea');
      } else {
        const el = document.createElement('input');
        el.type = control.type === 'toggle' ? 'checkbox' : 'text';
        input = el;
      }
      const current = this.getControlValue(key);
      if (input instanceof HTMLInputElement && input.type === 'checkbox') {
        input.checked = Boolean(current);
      } else {
        input.value = current === undefined || current === null ? '' : String(current);
      }
      input.dataset.settingControl = key;
      input.addEventListener('change', () => {
        const next = input instanceof HTMLInputElement && input.type === 'checkbox' ? input.checked : input.value;
        void this.setControlValue(key, next);
      });
      row.appendChild(input);
      return row;
    }
    if (item.action) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = String(item.name ?? '');
      button.dataset.settingAction = String(item.name ?? '');
      button.addEventListener('click', () => {
        (item.action as (index: number) => void)(0);
      });
      const row = document.createElement('div');
      row.className = 'setting-item';
      row.appendChild(button);
      return row;
    }
    return null;
  }
}

export class PluginSettingTab extends SettingTab {
  plugin: Plugin;

  constructor(app: ObsidianApp, plugin: Plugin) {
    super(app);
    this.plugin = plugin;
  }
}

export class Modal {
  app: ObsidianApp;
  containerEl: HTMLElement;
  contentEl: HTMLElement;

  constructor(app: ObsidianApp) {
    this.app = app;
    this.containerEl = document.createElement('div');
    this.contentEl = document.createElement('div');
    this.containerEl.appendChild(this.contentEl);
  }

  open(): void {
    document.body.appendChild(this.containerEl);
    this.onOpen();
  }

  close(): void {
    this.onClose();
    this.containerEl.remove();
  }

  onOpen(): void {}
  onClose(): void {}
}

interface CommandInfo {
  id: string;
  name: string;
  callback?: () => unknown;
}

export class Plugin extends Component {
  app: ObsidianApp;
  manifest: PluginManifest;
  settingTabs: PluginSettingTab[] = [];
  commands: CommandInfo[] = [];
  ribbonIcons: HTMLElement[] = [];
  statusBarItems: HTMLElement[] = [];
  registeredViews = new Map<string, unknown>();

  constructor(app: ObsidianApp, manifest: PluginManifest) {
    super();
    this.app = app;
    this.manifest = manifest;
  }

  async loadData(): Promise<unknown> {
    const store = getPluginDataStore(this.app);
    const raw = store.get(this.manifest.id);
    return raw === undefined ? null : structuredClone(raw);
  }

  async saveData(data: unknown): Promise<void> {
    getPluginDataStore(this.app).set(this.manifest.id, structuredClone(data));
  }

  addSettingTab(tab: PluginSettingTab): void {
    this.settingTabs.push(tab);
    tab.update();
    this.register(() => {
      tab.hide();
      const index = this.settingTabs.indexOf(tab);
      if (index !== -1) this.settingTabs.splice(index, 1);
    });
  }

  addCommand(command: CommandInfo): CommandInfo {
    this.commands.push(command);
    this.register(() => {
      const index = this.commands.indexOf(command);
      if (index !== -1) this.commands.splice(index, 1);
    });
    return command;
  }

  addRibbonIcon(icon: string, title: string, callback: () => unknown): HTMLElement {
    void icon;
    const el = document.createElement('div');
    el.setAttribute('aria-label', title);
    el.title = title;
    el.addEventListener('click', () => {
      void callback();
    });
    this.ribbonIcons.push(el);
    this.register(() => {
      el.remove();
      const index = this.ribbonIcons.indexOf(el);
      if (index !== -1) this.ribbonIcons.splice(index, 1);
    });
    return el;
  }

  addStatusBarItem(): HTMLElement {
    const el = document.createElement('div');
    el.className = 'status-bar-item';
    this.statusBarItems.push(el);
    this.register(() => {
      el.remove();
      const index = this.statusBarItems.indexOf(el);
      if (index !== -1) this.statusBarItems.splice(index, 1);
    });
    return el;
  }

  registerView(type: string, factory: unknown): void {
    this.registeredViews.set(type, factory);
    this.register(() => this.registeredViews.delete(type));
  }

  onExternalSettingsChange?(): unknown;
}

const pluginDataStores = new WeakMap<ObsidianApp, Map<string, unknown>>();

function getPluginDataStore(app: ObsidianApp): Map<string, unknown> {
  let store = pluginDataStores.get(app);
  if (!store) {
    store = new Map();
    pluginDataStores.set(app, store);
  }
  return store;
}

export function seedPluginData(app: ObsidianApp, pluginId: string, data: unknown): void {
  getPluginDataStore(app).set(pluginId, structuredClone(data));
}

export const registeredIcons = new Map<string, string>();

export function addIcon(iconId: string, svgContent: string): void {
  registeredIcons.set(iconId, svgContent);
}

export function removeIcon(iconId: string): void {
  registeredIcons.delete(iconId);
}

export function setIcon(parent: HTMLElement, iconId: string): void {
  parent.setAttribute('data-icon', iconId);
}

export function setRequestUrlHandler(handler: ((request: unknown) => Promise<unknown>) | null): void {
  requestUrlHandler = handler;
}

let requestUrlHandler: ((request: unknown) => Promise<unknown>) | null = null;

export async function requestUrl(request: unknown): Promise<unknown> {
  if (!requestUrlHandler) throw new Error('requestUrl called without a test handler');
  return requestUrlHandler(request);
}
