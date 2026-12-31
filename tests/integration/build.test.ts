import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

const root = process.cwd();

describe('production build contract', () => {
  it('produces main.js, manifest.json, styles.css only and loads main.js as a CJS Obsidian plugin', () => {
    execFileSync(process.execPath, ['esbuild.config.mjs', 'production'], { cwd: root, stdio: 'pipe' });

    const mainJs = resolve(root, 'main.js');
    const manifestJson = resolve(root, 'manifest.json');
    const stylesCss = resolve(root, 'styles.css');
    for (const file of [mainJs, manifestJson, stylesCss]) {
      expect(existsSync(file)).toBe(true);
    }
    for (const forbidden of ['main.js.map', 'styles.js', 'styles.css.map']) {
      expect(existsSync(resolve(root, forbidden))).toBe(false);
    }
    expect(readFileSync(stylesCss, 'utf8')).toContain('dsh-grind-');

    const script = `
      const mainJsPathForAssert = ${JSON.stringify(mainJs)};
      const Module = require('node:module');
      const assert = require('node:assert/strict');
      class FakePlugin {}
      class FakeSettingTab {}
      class FakeComponent {}
      class FakeItemView {}
      class FakeModal {}
      const originalLoad = Module._load;
      Module._load = function (id, ...rest) {
        if (id === 'obsidian') return { Plugin: FakePlugin, PluginSettingTab: FakeSettingTab, Component: FakeComponent, ItemView: FakeItemView, Modal: FakeModal };
        if (id === 'electron') return {};
        return originalLoad.call(this, id, ...rest);
      };
      const exported = require('./main.js');
      const GrindClass = exported.default;
      assert.equal(typeof GrindClass, 'function');
      assert.equal(GrindClass, exported.GrindPlugin);
      assert.equal(Object.getPrototypeOf(GrindClass), FakePlugin);
      assert.equal(GrindClass.bundleFilePath, mainJsPathForAssert);
      assert.equal(typeof GrindClass.prototype.onload, 'function');
      assert.equal(typeof GrindClass.prototype.onunload, 'function');
      process.stdout.write('CJS_PLUGIN_OK');
    `;
    const output = execFileSync(process.execPath, ['-e', script], { cwd: root, encoding: 'utf8' });
    expect(output).toBe('CJS_PLUGIN_OK');
  }, 60_000);
});
