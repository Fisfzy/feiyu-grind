import { Component as MockComponent } from '@test/obsidian/mock';
import type { Component } from 'obsidian';
import { describe, expect, it, vi } from 'vitest';

import { createShellControls } from '@/views/shared/controls';

vi.mock('obsidian', async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown>>();

  class ButtonComponent {
    buttonEl: HTMLButtonElement;
    constructor(containerEl: HTMLElement) {
      this.buttonEl = document.createElement('button');
      this.buttonEl.type = 'button';
      containerEl.appendChild(this.buttonEl);
    }
    setButtonText(text: string) {
      this.buttonEl.textContent = text;
      return this;
    }
    setClass(cls: string) {
      this.buttonEl.className = cls;
      return this;
    }
    setCta() {
      this.buttonEl.classList.add('mod-cta');
      return this;
    }
    removeCta() {
      this.buttonEl.classList.remove('mod-cta');
      return this;
    }
    setDestructive() {
      this.buttonEl.classList.add('mod-warning');
      return this;
    }
    setDisabled(disabled: boolean) {
      this.buttonEl.disabled = disabled;
      return this;
    }
  }

  class TextComponent {
    inputEl: HTMLInputElement;
    constructor(containerEl: HTMLElement) {
      this.inputEl = document.createElement('input');
      this.inputEl.type = 'text';
      containerEl.appendChild(this.inputEl);
    }
    setPlaceholder(text: string) {
      this.inputEl.placeholder = text;
      return this;
    }
    setValue(value: string) {
      this.inputEl.value = value;
      return this;
    }
    getValue() {
      return this.inputEl.value;
    }
    setDisabled(disabled: boolean) {
      this.inputEl.disabled = disabled;
      return this;
    }
  }

  class TextAreaComponent {
    inputEl: HTMLTextAreaElement;
    constructor(containerEl: HTMLElement) {
      this.inputEl = document.createElement('textarea');
      containerEl.appendChild(this.inputEl);
    }
    setPlaceholder(text: string) {
      this.inputEl.placeholder = text;
      return this;
    }
    setValue(value: string) {
      this.inputEl.value = value;
      return this;
    }
    getValue() {
      return this.inputEl.value;
    }
    setDisabled(disabled: boolean) {
      this.inputEl.disabled = disabled;
      return this;
    }
  }

  class DropdownComponent {
    selectEl: HTMLSelectElement;
    constructor(containerEl: HTMLElement) {
      this.selectEl = document.createElement('select');
      containerEl.appendChild(this.selectEl);
    }
    addOption(value: string, label: string) {
      const option = document.createElement('option');
      option.value = value;
      option.textContent = label;
      this.selectEl.appendChild(option);
      return this;
    }
    setValue(value: string) {
      this.selectEl.value = value;
      return this;
    }
    getValue() {
      return this.selectEl.value;
    }
    setDisabled(disabled: boolean) {
      this.selectEl.disabled = disabled;
      return this;
    }
  }

  class Setting {
    settingEl: HTMLDivElement;
    nameEl: HTMLDivElement;
    descEl: HTMLDivElement;
    controlEl: HTMLDivElement;
    constructor(containerEl: HTMLElement) {
      this.settingEl = document.createElement('div');
      this.nameEl = document.createElement('div');
      this.descEl = document.createElement('div');
      this.controlEl = document.createElement('div');
      this.settingEl.append(this.nameEl, this.descEl, this.controlEl);
      containerEl.appendChild(this.settingEl);
    }
    setName(name: string) {
      this.nameEl.textContent = name;
      return this;
    }
    setDesc(desc: string) {
      this.descEl.textContent = desc;
      return this;
    }
    setClass(cls: string) {
      this.settingEl.className = cls;
      return this;
    }
  }

  return {
    ...actual,
    ButtonComponent,
    TextComponent,
    TextAreaComponent,
    DropdownComponent,
    Setting,
  };
});

describe('ShellControlFactory with Obsidian component classes available', () => {
  it('constructs ButtonComponent, TextComponent, TextAreaComponent, DropdownComponent and Setting', () => {
    const owner = new MockComponent() as unknown as Component;
    owner.load();
    const host = document.createElement('div');
    const controls = createShellControls();

    const button = controls.button(host, owner, { text: 'Native button', cta: true, onClick: vi.fn() });
    button.setCta(false);
    button.setDisabled(true);
    expect(button.el.disabled).toBe(true);
    expect(button.el.className).toContain('dsh-grind-button');

    const text = controls.text(host, owner, { value: 'initial' });
    expect(text.getValue()).toBe('initial');
    text.setValue('updated');
    expect(text.getValue()).toBe('updated');

    const area = controls.textarea(host, owner, { value: 'body' });
    expect(area.el.tagName).toBe('TEXTAREA');
    expect(area.getValue()).toBe('body');

    const select = controls.select(host, owner, { options: [{ value: 'a', label: 'A' }], value: 'a' });
    expect(select.getValue()).toBe('a');

    const row = controls.row(host, { name: 'Native setting', description: 'Info' });
    expect(row.nameEl.textContent).toBe('Native setting');
    expect(row.descEl.textContent).toBe('Info');
    expect(row.el.className).toContain('dsh-grind-setting');
    owner.unload();
  });
});
