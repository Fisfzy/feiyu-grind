import type { App, Plugin, PluginManifest } from 'obsidian';

import { App as MockAppClass } from './mock';

export function createMockApp(): App {
  return new MockAppClass() as unknown as App;
}

export function createPluginManifest(overrides: Partial<PluginManifest> = {}): PluginManifest {
  return {
    id: 'feiyu-grind',
    name: 'Feiyu Grind',
    version: '0.1.0',
    minAppVersion: '1.13.0',
    description: 'Test plugin',
    author: 'Fisfzy',
    isDesktopOnly: true,
    ...overrides,
  };
}

export async function loadPlugin(plugin: Plugin): Promise<void> {
  plugin.load();
  await (plugin as unknown as { whenLoaded(): Promise<void> }).whenLoaded();
}

export function unloadPlugin(plugin: Plugin): void {
  plugin.unload();
}

export async function reloadPlugin(plugin: Plugin): Promise<void> {
  plugin.unload();
  plugin.load();
  await (plugin as unknown as { whenLoaded(): Promise<void> }).whenLoaded();
}
