import { Component } from 'obsidian';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { createShellControls } from '@/views/shared/controls';
import { buzzOnTap } from '@/views/shared/press';

afterEach(() => vi.unstubAllGlobals());

describe('shared controls', () => {
  it('confines touch feedback to enabled controls and respects reduced motion and cleanup', () => {
    const vibrate = vi.fn();
    vi.stubGlobal('navigator', { vibrate });
    const motion = vi.fn().mockReturnValue({ matches: false });
    vi.stubGlobal('matchMedia', motion);
    const root = document.createElement('div');
    const button = root.appendChild(document.createElement('button'));
    button.className = 'dt2-btn';
    const tap = () => button.dispatchEvent(Object.assign(new MouseEvent('click', { bubbles: true }), { pointerType: 'touch' }));
    const dispose = buzzOnTap(root);
    button.click();
    expect(vibrate).not.toHaveBeenCalled();
    tap();
    expect(vibrate).toHaveBeenCalledWith(8);
    button.disabled = true;
    tap();
    button.disabled = false;
    motion.mockReturnValue({ matches: true });
    tap();
    dispose();
    motion.mockReturnValue({ matches: false });
    tap();
    expect(vibrate).toHaveBeenCalledTimes(1);
  });

  it('keeps the full option name available on native selects', () => {
    const owner = new Component();
    owner.load();
    const label = 'An unusually long label with several details';
    const control = createShellControls().select(document.createElement('div'), owner, {
      options: [{ value: 'a', label }, { value: 'b', label: 'Other' }], value: 'a', ariaLabel: 'Mode',
    });
    expect(control.el.title).toBe(label);
    control.setValue('b');
    expect(control.el.title).toBe('Other');
    control.el.value = 'a';
    control.el.dispatchEvent(new Event('change'));
    expect(control.el.title).toBe(label);
    owner.unload();
  });
});
