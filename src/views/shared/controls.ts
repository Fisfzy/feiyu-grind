import type {
  ButtonComponent,
  DropdownComponent,
  Setting,
  TextAreaComponent,
  TextComponent,
} from 'obsidian';
import type { Component } from 'obsidian';
import * as obsidianModule from 'obsidian';

import { createDiv, createEl, grindClass } from './dom';

interface ButtonOptions {
  readonly text: string;
  readonly cta?: boolean;
  readonly destructive?: boolean;
  readonly disabled?: boolean;
  readonly className?: string;
  readonly ariaLabel?: string;
  readonly onClick: () => void;
}

export interface ButtonControl {
  readonly el: HTMLButtonElement;
  setText(text: string): void;
  setDisabled(disabled: boolean): void;
  setCta(cta: boolean): void;
}

export interface TextControlOptions {
  readonly value?: string;
  readonly placeholder?: string;
  readonly ariaLabel?: string;
  readonly disabled?: boolean;
  readonly onChange?: (value: string) => void;
}

export interface TextControl {
  readonly el: HTMLInputElement;
  getValue(): string;
  setValue(value: string): void;
  setDisabled(disabled: boolean): void;
}

export interface TextAreaControl {
  readonly el: HTMLTextAreaElement;
  getValue(): string;
  setValue(value: string): void;
  setDisabled(disabled: boolean): void;
}

export interface SelectOption {
  readonly value: string;
  readonly label: string;
}

export interface SelectControlOptions {
  readonly options: readonly SelectOption[];
  readonly value?: string;
  readonly ariaLabel?: string;
  readonly onChange?: (value: string) => void;
}

export interface SelectControl {
  readonly el: HTMLSelectElement;
  getValue(): string;
  setValue(value: string): void;
  setDisabled(disabled: boolean): void;
}

export interface SettingRowOptions {
  readonly name: string;
  readonly description?: string;
  readonly className?: string;
}

export interface SettingRowControl {
  readonly el: HTMLElement;
  readonly nameEl: HTMLElement;
  readonly descEl: HTMLElement;
  readonly controlEl: HTMLElement;
  setDescription(description: string): void;
}

export interface ShellControlFactory {
  button(parent: HTMLElement, owner: Component, options: ButtonOptions): ButtonControl;
  text(parent: HTMLElement, owner: Component, options?: TextControlOptions): TextControl;
  textarea(parent: HTMLElement, owner: Component, options?: TextControlOptions): TextAreaControl;
  select(parent: HTMLElement, owner: Component, options: SelectControlOptions): SelectControl;
  row(parent: HTMLElement, options: SettingRowOptions): SettingRowControl;
}

type ButtonCtor = new (containerEl: HTMLElement) => ButtonComponent;
type TextCtor = new (containerEl: HTMLElement) => TextComponent;
type TextAreaCtor = new (containerEl: HTMLElement) => TextAreaComponent;
type DropdownCtor = new (containerEl: HTMLElement) => DropdownComponent;
type SettingCtor = new (containerEl: HTMLElement) => Setting;

const NativeControls = obsidianModule as unknown as {
  ButtonComponent?: ButtonCtor;
  TextComponent?: TextCtor;
  TextAreaComponent?: TextAreaCtor;
  DropdownComponent?: DropdownCtor;
  Setting?: SettingCtor;
};

function withAriaLabel(el: HTMLElement, label: string | undefined): void {
  if (label) el.setAttribute('aria-label', label);
}

export function createShellControls(): ShellControlFactory {
  return {
    button(parent, owner, options) {
      const extraClasses = (options.className ? [grindClass('button'), options.className] : [grindClass('button')])
        .flatMap((part) => part.split(/\s+/).filter(Boolean));
      const extraClass = extraClasses.join(' ');
      if (NativeControls.ButtonComponent) {
        const component = new NativeControls.ButtonComponent(parent);
        component.setButtonText(options.text);
        component.buttonEl.classList.add(...extraClasses);
        if (options.cta) component.setCta();
        if (options.destructive) component.setDestructive();
        if (options.disabled) component.setDisabled(true);
        const buttonEl = component.buttonEl;
        withAriaLabel(buttonEl, options.ariaLabel);
        owner.registerDomEvent(buttonEl, 'click', options.onClick);
        return {
          el: buttonEl,
          setText: (text) => { component.setButtonText(text); },
          setDisabled: (disabled) => { component.setDisabled(disabled); },
          setCta: (cta) => { if (cta) component.setCta(); else component.removeCta(); },
        };
      }
      const buttonEl = createEl('button', { className: extraClass, text: options.text }, parent.ownerDocument);
      buttonEl.type = 'button';
      buttonEl.disabled = options.disabled ?? false;
      if (options.cta) buttonEl.classList.add('mod-cta');
      withAriaLabel(buttonEl, options.ariaLabel);
      parent.appendChild(buttonEl);
      owner.registerDomEvent(buttonEl, 'click', options.onClick);
      return {
        el: buttonEl,
        setText: (text) => {
          buttonEl.textContent = text;
        },
        setDisabled: (disabled) => {
          buttonEl.disabled = disabled;
        },
        setCta: (cta) => buttonEl.classList.toggle('mod-cta', cta),
      };
    },

    text(parent, owner, options = {}) {
      if (NativeControls.TextComponent) {
        const component = new NativeControls.TextComponent(parent);
        const inputEl = component.inputEl;
        inputEl.classList.add(grindClass('control'), grindClass('input'));
        if (options.placeholder) component.setPlaceholder(options.placeholder);
        if (options.value !== undefined) component.setValue(options.value);
        if (options.disabled) component.setDisabled(true);
        withAriaLabel(inputEl, options.ariaLabel);
        owner.registerDomEvent(inputEl, 'input', () => options.onChange?.(inputEl.value));
        return {
          el: inputEl,
          getValue: () => inputEl.value,
          setValue: (value) => { component.setValue(value); },
          setDisabled: (disabled) => { component.setDisabled(disabled); },
        };
      }
      const inputEl = createEl('input', { className: `${grindClass('control')} ${grindClass('input')}` }, parent.ownerDocument);
      inputEl.type = 'text';
      inputEl.value = options.value ?? '';
      if (options.placeholder) inputEl.placeholder = options.placeholder;
      inputEl.disabled = options.disabled ?? false;
      withAriaLabel(inputEl, options.ariaLabel);
      parent.appendChild(inputEl);
      owner.registerDomEvent(inputEl, 'input', () => options.onChange?.(inputEl.value));
      return {
        el: inputEl,
        getValue: () => inputEl.value,
        setValue: (value) => {
          inputEl.value = value;
        },
        setDisabled: (disabled) => {
          inputEl.disabled = disabled;
        },
      };
    },

    textarea(parent, owner, options = {}) {
      if (NativeControls.TextAreaComponent) {
        const component = new NativeControls.TextAreaComponent(parent);
        const inputEl = component.inputEl;
        inputEl.classList.add(grindClass('textarea'));
        if (options.placeholder) component.setPlaceholder(options.placeholder);
        if (options.value !== undefined) component.setValue(options.value);
        if (options.disabled) component.setDisabled(true);
        withAriaLabel(inputEl, options.ariaLabel);
        owner.registerDomEvent(inputEl, 'input', () => options.onChange?.(inputEl.value));
        return {
          el: inputEl,
          getValue: () => inputEl.value,
          setValue: (value) => { component.setValue(value); },
          setDisabled: (disabled) => { component.setDisabled(disabled); },
        };
      }
      const inputEl = createEl('textarea', { className: grindClass('textarea') }, parent.ownerDocument);
      inputEl.value = options.value ?? '';
      if (options.placeholder) inputEl.placeholder = options.placeholder;
      inputEl.disabled = options.disabled ?? false;
      withAriaLabel(inputEl, options.ariaLabel);
      parent.appendChild(inputEl);
      owner.registerDomEvent(inputEl, 'input', () => options.onChange?.(inputEl.value));
      return {
        el: inputEl,
        getValue: () => inputEl.value,
        setValue: (value) => {
          inputEl.value = value;
        },
        setDisabled: (disabled) => {
          inputEl.disabled = disabled;
        },
      };
    },

    select(parent, owner, options) {
      const describe = (el: HTMLSelectElement): void => {
        el.title = el.selectedOptions[0]?.textContent ?? '';
      };
      const onChange = options.onChange;
      if (NativeControls.DropdownComponent) {
        const component = new NativeControls.DropdownComponent(parent);
        for (const item of options.options) component.addOption(item.value, item.label);
        if (options.value !== undefined) component.setValue(options.value);
        const selectEl = component.selectEl;
        selectEl.classList.add(grindClass('select'));
        withAriaLabel(selectEl, options.ariaLabel);
        describe(selectEl);
        owner.registerDomEvent(selectEl, 'change', () => {
          describe(selectEl);
          onChange?.(selectEl.value);
        });
        return {
          el: selectEl,
          getValue: () => component.getValue(),
          setValue: (value) => {
            component.setValue(value);
            describe(selectEl);
          },
          setDisabled: (disabled) => { component.setDisabled(disabled); },
        };
      }
      const selectEl = createEl('select', { className: grindClass('select') }, parent.ownerDocument);
      for (const item of options.options) {
        selectEl.appendChild(createEl('option', { text: item.label, attrs: { value: item.value } }, parent.ownerDocument));
      }
      if (options.value !== undefined) selectEl.value = options.value;
      withAriaLabel(selectEl, options.ariaLabel);
      parent.appendChild(selectEl);
      describe(selectEl);
      owner.registerDomEvent(selectEl, 'change', () => {
        describe(selectEl);
        onChange?.(selectEl.value);
      });
      return {
        el: selectEl,
        getValue: () => selectEl.value,
        setValue: (value) => {
          selectEl.value = value;
          describe(selectEl);
        },
        setDisabled: (disabled) => {
          selectEl.disabled = disabled;
        },
      };
    },

    row(parent, options) {
      if (NativeControls.Setting) {
        const setting = new NativeControls.Setting(parent);
        setting.setName(options.name);
        if (options.description !== undefined) setting.setDesc(options.description);
        setting.settingEl.classList.add(...(options.className ? [grindClass('setting'), options.className] : [grindClass('setting')]).flatMap((part) => part.split(/\s+/).filter(Boolean)));
        return {
          el: setting.settingEl,
          nameEl: setting.nameEl,
          descEl: setting.descEl,
          controlEl: setting.controlEl,
          setDescription: (description) => {
            setting.setDesc(description);
          },
        };
      }
      const rowEl = createDiv({ className: `setting-item ${grindClass('setting')}` }, parent.ownerDocument);
      const infoEl = createDiv({ className: `setting-item-info ${grindClass('setting-info')}` }, parent.ownerDocument);
      const nameEl = createDiv({ className: `setting-item-name ${grindClass('setting-name')}`, text: options.name }, parent.ownerDocument);
      const descEl = createDiv({ className: `setting-item-description ${grindClass('setting-desc')}` }, parent.ownerDocument);
      descEl.textContent = options.description ?? '';
      infoEl.append(nameEl, descEl);
      const controlEl = createDiv({ className: `setting-item-control ${grindClass('setting-control')}` }, parent.ownerDocument);
      rowEl.append(infoEl, controlEl);
      parent.appendChild(rowEl);
      return {
        el: rowEl,
        nameEl,
        descEl,
        controlEl,
        setDescription: (description) => {
          descEl.textContent = description;
        },
      };
    },
  };
}
