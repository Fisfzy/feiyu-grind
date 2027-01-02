import { afterEach, describe, expect, it } from 'vitest';

import { AboutBar } from '../../../src/views/home/aboutBar';
import { fixedNow, makeFakeDesign, makeFakeProvider } from './helpers';

function mountAbout(overrides: { locale?: 'zh' | 'en'; now?: Date } = {}) {
  const design = makeFakeDesign();
  const fake = makeFakeProvider();
  const bar = new AboutBar({
    doc: document,
    design: design.kit,
    provider: fake.provider,
    locale: overrides.locale ?? 'zh',
    version: '0.1.0',
    now: overrides.now ?? fixedNow(),
  });
  document.body.appendChild(bar.el);
  bar.load();
  return { bar, design, fake };
}

afterEach(() => {
  document.body.replaceChildren();
});

describe('home AboutBar and About dialog', () => {
  it('renders model, voice and about buttons and invokes provider callbacks', () => {
    const { bar, fake } = mountAbout();
    const modelBtn = bar.el.querySelector<HTMLButtonElement>('[data-dt2-action="model"]');
    const voiceBtn = bar.el.querySelector<HTMLButtonElement>('[data-dt2-action="voice"]');
    const aboutBtn = bar.el.querySelector<HTMLButtonElement>('[data-dt2-action="about"]');
    expect(modelBtn?.textContent).toContain('模型：DeepSeek-V4');
    expect(modelBtn?.querySelector('svg[data-icon="spark"]')).not.toBeNull();
    expect(voiceBtn?.textContent).toContain('语音：电脑自带');
    expect(voiceBtn?.querySelector('svg[data-icon="sound"]')).not.toBeNull();
    expect(aboutBtn?.textContent).toContain('关于和交流');

    modelBtn?.click();
    voiceBtn?.click();
    expect(fake.spies.openModelPicker).toHaveBeenCalledTimes(1);
    expect(fake.spies.openVoiceSettings).toHaveBeenCalledTimes(1);

    bar.refresh();
    expect(bar.el.querySelector('[data-dt2-action="model"]')?.textContent).toContain('DeepSeek-V4');
    bar.unload();
  });

  it('calls native showModal on a connected, closed dialog and falls back if it fails', () => {
    const { bar } = mountAbout();
    bar.openDialog();
    const dialog = bar.openDialogElement!;
    bar.closeDialog();
    const attempts: boolean[] = [];
    dialog.showModal = () => {
      attempts.push(dialog.isConnected && !dialog.open);
      dialog.open = true;
    };
    bar.openDialog();
    bar.openDialog();
    expect(attempts).toEqual([true]);
    expect(dialog.open).toBe(true);
    expect(document.activeElement).toBe(dialog.querySelector('[data-dt2-action="close-about"]'));
    bar.closeDialog();
    dialog.showModal = () => { throw new Error('unsupported'); };
    bar.openDialog();
    expect(dialog.open).toBe(true);
    bar.unload();
  });

  it.each(['zh', 'en'] as const)('explains model availability through ACP in %s', (locale) => {
    const { bar } = mountAbout({ locale });
    bar.openDialog();
    const note = bar.openDialogElement?.querySelector('.dt2-about-models')?.textContent;
    expect(note).toContain('Obsidian');
    expect(note).toContain('ACP');
    expect(note).toContain('DeepSeek');
    expect(note).toContain(locale === 'zh' ? '其他模型' : 'other models');
    bar.unload();
  });

  it('opens dialog with QR code, links, version, switches, credit and settings callback', () => {
    const { bar, design, fake } = mountAbout();
    bar.el.querySelector<HTMLButtonElement>('[data-dt2-action="about"]')?.click();

    const dialog = bar.openDialogElement;
    expect(dialog).not.toBeNull();
    expect(dialog?.isConnected).toBe(true);
    expect(dialog?.hasAttribute('open')).toBe(true);
    expect(dialog?.querySelector('#dt2-about-title')?.textContent).toContain('Feiyu Grind');
    expect(dialog?.querySelector('.dt2-about-credit')?.textContent).toContain('DSH-Grind');
    expect(dialog?.querySelector('#dt2-about-title small')?.textContent).toBe('0.1.0');

    const qr = dialog?.querySelector<HTMLImageElement>('.dt2-about-group img');
    expect(qr?.getAttribute('src')).toContain('group-code.webp');
    expect(qr?.width).toBe(220);
    expect(dialog?.querySelector('.dt2-about-group')?.textContent).toContain('2027 年 1 月 9 日');
    expect(qr?.alt).toContain('4 群');
    expect(dialog?.querySelector('.dt2-about-group')?.textContent).toContain('群已满');

    const links = Array.from(dialog?.querySelectorAll<HTMLAnchorElement>('a.dt2-btn') ?? []);
    expect(links.some((a) => a.href.includes('github.com/SenmuuuuW/dsh-Grind'))).toBe(true);
    for (const link of links) {
      expect(link.target).toBe('_blank');
      expect(link.rel).toContain('noopener');
    }
    expect(dialog?.querySelector('.dt2-about-credit')?.textContent).toContain('CC BY-NC-SA 4.0');

    const plainOn = dialog?.querySelector<HTMLButtonElement>('[data-dt2-plain="on"]');
    const plainOff = dialog?.querySelector<HTMLButtonElement>('[data-dt2-plain="off"]');
    plainOn?.click();
    expect(design.kit.isPlain()).toBe(true);
    expect(plainOn?.getAttribute('aria-pressed')).toBe('true');
    expect(plainOff?.getAttribute('aria-pressed')).toBe('false');
    expect(plainOn?.parentElement?.getAttribute('data-at')).toBe('1');

    design.kit.setPlain(false);
    expect(plainOff?.getAttribute('aria-pressed')).toBe('true');

    dialog?.querySelector<HTMLButtonElement>('[data-dt2-glass="on"]')?.click();
    expect(design.kit.isGlass()).toBe(true);
    expect(dialog?.querySelector('[data-dt2-glass="on"]')?.getAttribute('aria-pressed')).toBe('true');
    dialog?.querySelector<HTMLButtonElement>('[data-dt2-glass="off"]')?.click();
    expect(design.kit.isGlass()).toBe(false);

    dialog?.querySelector<HTMLButtonElement>('[data-dt2-action="open-settings"]')?.click();
    expect(fake.spies.openSettings).toHaveBeenCalledTimes(1);
    expect(bar.openDialogElement).toBeNull();
    expect(document.querySelector('dialog.dt2-about')).toBeNull();

    bar.el.querySelector<HTMLButtonElement>('[data-dt2-action="about"]')?.click();
    bar.openDialogElement?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(bar.openDialogElement).toBeNull();
    expect(document.querySelector('dialog.dt2-about')).toBeNull();

    bar.el.querySelector<HTMLButtonElement>('[data-dt2-action="about"]')?.click();
    bar.openDialogElement?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(bar.openDialogElement).toBeNull();
    bar.unload();
    expect(document.querySelector('dialog.dt2-about')).toBeNull();
  });

  it('shows expired QR fallback pointing to GitHub after GROUP_CODE_ENDS', () => {
    const { bar } = mountAbout({ now: new Date(2027, 0, 9) });
    bar.el.querySelector<HTMLButtonElement>('[data-dt2-action="about"]')?.click();
    const dialog = bar.openDialogElement;
    expect(dialog?.querySelector('.dt2-about-group img')).toBeNull();
    expect(dialog?.querySelector('.dt2-about-group')?.textContent).toContain('过期');
    expect(dialog?.querySelector<HTMLAnchorElement>('.dt2-about-group a')?.href).toContain('wechat-group.png');
    bar.unload();
  });
});
