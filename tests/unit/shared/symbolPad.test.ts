import { Component } from 'obsidian';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { SymbolPadOptions } from '@/views/shared/symbolPad';
import { SymbolPad } from '@/views/shared/symbolPad';

let owner: Component;
let host: HTMLElement;
let input: HTMLTextAreaElement;

beforeEach(() => {
  owner = new Component();
  owner.load();
  host = document.body.appendChild(document.createElement('div'));
  input = host.appendChild(document.createElement('textarea'));
});

afterEach(() => {
  owner.unload();
  localStorage.removeItem('feiyu-grind:symbols');
});

const mount = (options: SymbolPadOptions = {}): SymbolPad => owner.addChild(new SymbolPad(host, input, options));
const toggle = (): HTMLButtonElement => host.querySelector<HTMLButtonElement>('[data-dt2-wb-act="symbols"]')!;
const pad = (): HTMLElement | null => host.querySelector('.dt2-sym');
const sign = (show: string): HTMLButtonElement => host.querySelector<HTMLButtonElement>('[data-dt2-symbol="' + show + '"]')!;
const tab = (group: string): HTMLButtonElement => host.querySelector<HTMLButtonElement>('[data-dt2-symbols="' + group + '"]')!;
const tip = (): HTMLButtonElement | null => host.querySelector('[data-dt2-symbol-tip]');
const seen = (): string => input.value.slice(0, input.selectionStart) + '|' + input.value.slice(input.selectionEnd);
function press(el: HTMLElement): void {
  if (el.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }))) el.focus();
  el.click();
}
function write(text: string, at = text.length, to = at): void {
  input.focus();
  input.value = text;
  input.setSelectionRange(at, to);
  input.dispatchEvent(new Event('input', { bubbles: true }));
}
function key(name: string, more: KeyboardEventInit = {}): boolean {
  return document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...more }));
}
function openCommon(): void {
  mount();
  press(toggle());
  press(tab('common'));
}

describe('数学符号面板', () => {
  it('只在主动挂载的输入框旁显示，开关状态在多个输入框间同步，重挂后保留', () => {
    write('alpha');
    expect(host.querySelector('button')).toBeNull();
    expect(key('Tab')).toBe(true);
    const first = mount();
    expect(toggle().textContent).toBe('√x');
    expect(pad()).toBeNull();
    press(toggle());
    expect(document.activeElement).toBe(input);
    expect(toggle().getAttribute('aria-controls')).toBe(pad()?.id);
    expect(localStorage.getItem('feiyu-grind:symbols')).toBe('1');
    owner.removeChild(first);
    mount();
    expect(pad()).not.toBeNull();
    const other = host.appendChild(document.createElement('div'));
    owner.addChild(new SymbolPad(other, other.appendChild(document.createElement('textarea'))));
    expect(other.querySelector('.dt2-sym')?.id).not.toBe(pad()?.id);
    expect(host.querySelectorAll('.dt2-sym')).toHaveLength(2);
    press(toggle());
    expect(pad()).toBeNull();
    expect(localStorage.getItem('feiyu-grind:symbols')).toBe('0');
  });

  it.each([['zh', '数学符号', '根号', '希腊字母'], ['en', 'Math symbols', 'square root', 'Greek']] as const)(
    '根据主题排序并提供 %s 标签和可读的上下标',
    (locale, name, sqrt, greek) => {
      mount({ locale, topic: '信号与系统' });
      press(toggle());
      expect(host.querySelector('[role="tab"]')).toBe(tab('calculus'));
      expect(tab('calculus').getAttribute('aria-selected')).toBe('true');
      expect(sign('∫_{a}^{b}').querySelector('sub')?.textContent).toBe('a');
      expect(sign('∫_{a}^{b}').querySelector('sup')?.textContent).toBe('b');
      expect(toggle().title).toBe(name);
      expect(tab('greek').textContent).toBe(greek);
      for (const group of ['greek', 'calculus', 'sets', 'common']) {
        press(tab(group));
        expect(tab(group).tabIndex).toBe(0);
        expect(host.querySelectorAll('.dt2-sym-key').length).toBeGreaterThan(10);
        for (const el of host.querySelectorAll('.dt2-sym-key')) expect(el.getAttribute('aria-label')).toBeTruthy();
      }
      expect(sign('√▮').getAttribute('aria-label')).toBe(sqrt);
      press(tab('calculus'));
    },
  );

  it('插入只触发一次 input，焦点和光标留在需要写字的位置', () => {
    openCommon();
    write('a  b', 2);
    const changed = vi.fn();
    host.addEventListener('input', changed);
    press(sign('×'));
    expect(seen()).toBe('a ×| b');
    press(sign('√▮'));
    expect(seen()).toBe('a ×√(|) b');
    expect(document.activeElement).toBe(input);
    expect(changed).toHaveBeenCalledTimes(2);
    write('y=x+1', 2, 5);
    press(sign('√▮'));
    expect(seen()).toBe('y=√(x+1)|');
    write('a+b', 0, 3);
    press(sign('▮/▮'));
    expect(seen()).toBe('(a+b)/(|)');
  });

  it('长度不足时不截断，禁用与只读状态下不插入', async () => {
    input.maxLength = 6;
    openCommon();
    write('12345');
    press(sign('√▮'));
    expect(seen()).toBe('12345|');
    press(sign('×'));
    expect(seen()).toBe('12345×|');
    const times = sign('×');
    input.disabled = true;
    await Promise.resolve();
    expect(times.disabled).toBe(true);
    expect(toggle().disabled).toBe(true);
    expect(pad()).toBeNull();
    input.disabled = false;
    input.readOnly = true;
    await Promise.resolve();
    expect(toggle().disabled).toBe(true);
    expect(toggle().getAttribute('aria-expanded')).toBe('false');
    write('alpha');
    press(times);
    expect(tip()).toBeNull();
    expect(key('Tab')).toBe(true);
    expect(input.value).toBe('alpha');
  });

  it('keeps the homework toggle before its tip and restores only editable pads', async () => {
    host.className = 'dt2-work-tools';
    write('alpha');
    mount();
    expect(toggle().nextElementSibling).toBe(tip());
    press(toggle());
    expect(toggle().nextElementSibling).toBe(tip());
    expect(tip()!.nextElementSibling).toBe(pad());
    input.readOnly = true;
    await Promise.resolve();
    expect(toggle().disabled).toBe(true);
    expect(pad()).toBeNull();
    expect(tip()).toBeNull();
    input.readOnly = false;
    await Promise.resolve();
    expect(toggle().disabled).toBe(false);
    expect(pad()).not.toBeNull();
    expect(toggle().nextElementSibling).toBe(tip());
  });

  it('关闭时也能用 Tab 或提示按钮替换名字，选区和修饰键不触发替换', () => {
    mount();
    write('角 alpha');
    expect(tip()?.textContent).toBe('αTab');
    expect(toggle().previousElementSibling).toBe(tip());
    for (const modifier of ['shiftKey', 'ctrlKey', 'altKey', 'metaKey']) expect(key('Tab', { [modifier]: true })).toBe(true);
    expect(key('Tab')).toBe(false);
    expect(seen()).toBe('角 α|');
    expect(tip()).toBeNull();
    expect(key('Tab')).toBe(true);
    write('sqrt');
    press(tip()!);
    expect(seen()).toBe('√(|)');
    expect(key('Tab')).toBe(true);
    write('alpha', 1, 5);
    expect(tip()).toBeNull();
    expect(key('Tab')).toBe(true);
    write('alphabet', 5);
    expect(tip()).toBeNull();
  });

  it('Tab 和按钮都能跳出括号，单独移动光标不触发 input', () => {
    openCommon();
    write('(x)/()', 2);
    const changed = vi.fn();
    input.addEventListener('input', changed);
    expect(key('Tab')).toBe(false);
    expect(seen()).toBe('(x)/(|)');
    press(host.querySelector('[data-dt2-symbol-out]')!);
    expect(seen()).toBe('(x)/()|');
    expect(changed).not.toHaveBeenCalled();
  });

  it('方向键切换分组和按键，Esc 回到打字框，不把按键传给课件', () => {
    openCommon();
    const outside = vi.fn();
    host.addEventListener('keydown', outside);
    tab('common').focus();
    expect(key('ArrowRight')).toBe(false);
    expect(document.activeElement).toBe(tab('greek'));
    expect(tab('greek').getAttribute('aria-selected')).toBe('true');
    press(sign('α'));
    expect(seen()).toBe('α|');
    press(tab('common'));
    sign('×').focus();
    expect(key('ArrowRight')).toBe(false);
    expect(document.activeElement).toBe(sign('÷'));
    expect([...host.querySelectorAll<HTMLElement>('.dt2-sym-key')].filter(({ tabIndex }) => tabIndex === 0)).toEqual([sign('÷')]);
    key('Escape');
    expect(document.activeElement).toBe(input);
    expect(outside).not.toHaveBeenCalled();
    expect(pad()).not.toBeNull();
  });

  it('输入法拼字时不抢 Tab，点符号先让拼音落成字', () => {
    openCommon();
    input.dispatchEvent(new CompositionEvent('compositionstart'));
    write('alpha');
    expect(tip()).toBeNull();
    expect(key('Tab', { isComposing: true })).toBe(true);
    expect(key('Tab')).toBe(true);
    input.dispatchEvent(new CompositionEvent('compositionend'));
    expect(tip()).not.toBeNull();
    expect(key('Tab', { keyCode: 229 })).toBe(true);
    expect(input.value).toBe('alpha');
    input.dispatchEvent(new CompositionEvent('compositionstart'));
    write('jiao');
    input.addEventListener('blur', () => {
      input.value = '角';
      input.dispatchEvent(new CompositionEvent('compositionend'));
    }, { once: true });
    press(sign('±'));
    expect(seen()).toBe('角±|');
    expect(document.activeElement).toBe(input);
  });

  it('切换分类不积累监听，卸载后旧按钮和键盘都不再操作打字框', () => {
    const add = vi.spyOn(input, 'addEventListener');
    const remove = vi.spyOn(input, 'removeEventListener');
    openCommon();
    const count = add.mock.calls.length;
    for (let i = 0; i < 5; i++) {
      press(tab('greek'));
      press(tab('common'));
    }
    expect(add.mock.calls).toHaveLength(count);
    const oldKey = sign('×');
    const oldToggle = toggle();
    owner.unload();
    for (const [type, callback] of add.mock.calls) {
      expect(remove.mock.calls.some(([name, fn]) => type === name && callback === fn)).toBe(true);
    }
    write('alpha');
    oldKey.click();
    oldToggle.click();
    expect(key('Tab')).toBe(true);
    expect(input.value).toBe('alpha');
    expect(host.children).toHaveLength(1);
    expect(host.firstChild).toBe(input);
  });
});
