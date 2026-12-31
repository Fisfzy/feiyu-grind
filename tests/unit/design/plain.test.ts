import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { createPlainSwitch, isPlain, resetPlainForTests, setPlain, subscribePlain } from '@/views/design/plain';
import { createTutorFigure } from '@/views/design/tutor';

const KEY = 'obsidsh-grind:plain';

describe('simple mode', () => {
  beforeEach(() => {
    localStorage.clear();
    resetPlainForTests();
  });

  afterEach(() => {
    resetPlainForTests();
    vi.restoreAllMocks();
  });

  it('is off by default and stores nothing until chosen', () => {
    expect(isPlain()).toBe(false);
    expect(localStorage.getItem(KEY)).toBeNull();
  });

  it('stores the choice under the plugin key and tells every subscriber', () => {
    const calls: boolean[] = [];
    const stop = subscribePlain(() => calls.push(isPlain()));
    setPlain(true);
    expect(isPlain()).toBe(true);
    expect(localStorage.getItem(KEY)).toBe('1');
    expect(calls).toEqual([true]);
    setPlain(false);
    expect(localStorage.getItem(KEY)).toBe('0');
    expect(calls).toEqual([true, false]);
    stop();
    setPlain(true);
    expect(calls).toEqual([true, false]);
    expect(localStorage.getItem('dsh-diagnostic-tutor:plain')).toBeNull();
  });

  it('reads the stored choice back after a reset', () => {
    expect(isPlain()).toBe(false);
    localStorage.setItem(KEY, '1');
    // already read for this page: the storage alone does not change it
    expect(isPlain()).toBe(false);
    resetPlainForTests();
    expect(isPlain()).toBe(true);
    resetPlainForTests();
    expect(isPlain()).toBe(true);
    localStorage.setItem(KEY, '0');
    resetPlainForTests();
    expect(isPlain()).toBe(false);
  });

  it('still applies for this session when the storage refuses', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError');
    });
    expect(() => setPlain(true)).not.toThrow();
    expect(isPlain()).toBe(true);
  });

  it('treats an unreadable storage as off', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('SecurityError');
    });
    expect(isPlain()).toBe(false);
  });

  it('hides the tutor as soon as it is chosen', () => {
    expect(createTutorFigure(document)).not.toBeNull();
    setPlain(true);
    expect(createTutorFigure(document)).toBeNull();
  });
});

describe('simple-mode switch', () => {
  beforeEach(() => {
    localStorage.clear();
    resetPlainForTests();
  });

  afterEach(() => {
    resetPlainForTests();
  });

  it('is a two-option slider that follows the stored choice', () => {
    const control = createPlainSwitch(document, 'zh');
    const seg = control.el.querySelector('.dt2-seg');
    const [off, on] = [...control.el.querySelectorAll('button')];
    expect(control.el.textContent).toContain('界面');
    expect([off?.textContent, on?.textContent]).toEqual(['有鲸鱼娘', '简约']);
    expect([off?.getAttribute('data-dt2-plain'), on?.getAttribute('data-dt2-plain')]).toEqual(['off', 'on']);
    expect([off?.getAttribute('aria-pressed'), on?.getAttribute('aria-pressed')]).toEqual(['true', 'false']);
    expect(seg?.getAttribute('data-at')).toBe('0');

    on?.click();
    expect(isPlain()).toBe(true);
    expect(localStorage.getItem(KEY)).toBe('1');
    expect(seg?.getAttribute('data-at')).toBe('1');
    expect([off?.getAttribute('aria-pressed'), on?.getAttribute('aria-pressed')]).toEqual(['false', 'true']);

    off?.click();
    expect(isPlain()).toBe(false);
    expect(seg?.getAttribute('data-at')).toBe('0');
    control.destroy();
  });

  it('changes together with every other switch until it is destroyed', () => {
    const a = createPlainSwitch(document, 'en');
    const b = createPlainSwitch(document, 'en');
    const at = (control: { el: HTMLElement }): string | null => control.el.querySelector('.dt2-seg')?.getAttribute('data-at') ?? null;
    expect(a.el.textContent).toContain('Simple hides the whale girl.');
    setPlain(true);
    expect([at(a), at(b)]).toEqual(['1', '1']);
    a.destroy();
    setPlain(false);
    expect([at(a), at(b)]).toEqual(['1', '0']);
    b.destroy();
  });
});
