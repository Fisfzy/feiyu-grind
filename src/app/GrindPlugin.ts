import { Plugin } from 'obsidian';

import type { GrindServicePorts, GrindSettings, PartialGrindDomainMap } from '../contracts';
import { GrindError } from '../contracts/errors';
import { createLogger, MemoryLogSink } from '../contracts/logger';
import { normalizeVaultRoot } from '../contracts/paths';
import { DEFAULT_GRIND_SETTINGS, GrindSettingsSchema, normalizeGrindSettings } from '../contracts/settings';
import type { GrindShellRegistration } from '../views/shell/registerShell';
import { registerGrindShell } from '../views/shell/registerShell';
import { DefaultGrindController } from './GrindController';
import { GrindEventBus } from './GrindEvents';
import { GrindSettingTab } from './GrindSettingTab';

export class GrindPlugin extends Plugin {
  readonly logSink = new MemoryLogSink();
  readonly logger = createLogger(this.logSink.push, 'grind');
  readonly events = new GrindEventBus(this.logger.child('events'));
  readonly controller: DefaultGrindController = new DefaultGrindController({
    events: this.events,
    logger: this.logger.child('controller'),
    getPorts: () => this.servicePorts,
  });

  private servicePorts: Partial<GrindServicePorts> = {};
  override settings: GrindSettings = cloneDefaults();
  shell?: GrindShellRegistration;

  override async onload(): Promise<void> {
    await this.loadSettings();
    this.shell = registerGrindShell(this, {
      controller: this.controller,
      events: this.events,
      locale: this.settings.locale,
    });
    this.addSettingTab(new GrindSettingTab(this.app, this));
    this.register(() => {
      this.controller.dispose();
      this.servicePorts = {};
      this.events.clear();
    });
  }

  override onunload(): void {
    this.controller.dispose();
    this.servicePorts = {};
    this.events.clear();
  }

  override async onExternalSettingsChange(): Promise<void> {
    await this.loadSettings();
    this.events.emit('settings:changed', { settings: this.settings });
  }

  async loadSettings(): Promise<void> {
    const raw: unknown = await this.loadData();
    this.settings = normalizeGrindSettings(raw);
  }

  async saveSettings(): Promise<void> {
    await this.saveData(this.settings);
  }

  async updateSettings(patch: Partial<GrindSettings>): Promise<void> {
    const candidate: Record<string, unknown> = { ...this.settings, ...patch };
    if (typeof candidate.vaultRoot === 'string') candidate.vaultRoot = normalizeVaultRoot(candidate.vaultRoot);
    const parsed = GrindSettingsSchema.safeParse(candidate);
    if (!parsed.success) {
      throw new GrindError('validation', '设置值不合法', { details: { issues: parsed.error.issues } });
    }
    this.settings = parsed.data;
    await this.saveSettings();
    this.events.emit('settings:changed', { settings: this.settings });
  }

  /** Composition root entry point for attaching T10–T23 service implementations. */
  setServicePorts(ports: Partial<GrindServicePorts>): void {
    this.servicePorts = { ...this.servicePorts, ...ports };
  }

  setDomainControllers(domains: PartialGrindDomainMap): void {
    this.controller.registerDomains(domains);
  }

  registerServiceCleanup(cleanup: () => void | Promise<void>): void {
    this.register(() => {
      void Promise.resolve(cleanup()).catch((error: unknown) => {
        this.logger.error('Service cleanup failed', {
          error: error instanceof Error ? error.message : String(error),
        });
      });
    });
  }
}

function cloneDefaults(): GrindSettings {
  return { ...DEFAULT_GRIND_SETTINGS, customArgs: [...DEFAULT_GRIND_SETTINGS.customArgs] };
}
