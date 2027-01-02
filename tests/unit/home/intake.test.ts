import { afterEach, describe, expect, it, vi } from 'vitest';

import { ComposerComponent } from '@/views/composer';
import { DshHomeView, parseGrind } from '@/views/home';

import { fixedNow, makeFakeDesign, makeFakeProvider } from './helpers';

afterEach(() => document.body.replaceChildren());

describe('/grind intake', () => {
  it('uses the first phrase as the title and the full original request as editable background', () => {
    expect(parseGrind('  /grind 植物学，零基础，每天半小时  ')).toEqual({
      ok: true, topic: '植物学', background: '植物学，零基础，每天半小时',
    });
    expect(parseGrind('Chemistry; AP exam\nthree weeks')).toEqual({
      ok: true, topic: 'Chemistry', background: 'Chemistry; AP exam\nthree weeks',
    });
    expect(parseGrind('a'.repeat(300))).toEqual({ ok: true, topic: 'a'.repeat(80), background: 'a'.repeat(300) });
    expect(parseGrind('a'.repeat(301))).toMatchObject({ ok: false, text: expect.stringContaining('300') });
    expect(parseGrind('/grind   ')).toMatchObject({ ok: false, text: expect.stringContaining('用法') });
    expect(parseGrind('   ')).toMatchObject({ ok: false });
  });

  it('delivers an early command once to the Home slot and preserves subsequent edits across refreshes', async () => {
    const design = makeFakeDesign().kit;
    const onStart = vi.fn(async () => undefined);
    const prefill = vi.fn();
    const view = new DshHomeView(document.body, {
      design, provider: makeFakeProvider().provider, now: () => fixedNow(),
      composer: (host, slot) => {
        const composer = slot.component.addChild(new ComposerComponent(host, {
          kit: design, kind: 'review',
          actions: { onStart, onDraftChange: slot.onDraftChange, getActiveNoteSource: () => ({ type: 'text', text: 'Another note' }) },
        }));
        return { prefillTopic: draft => { prefill(draft); composer.prefillTopic(draft); } };
      },
    });
    view.load();
    try {
      view.prefillTopic({ topic: '化学', background: '化学，三周' });
      await view.whenIdle();
      const topic = view.el.querySelector<HTMLTextAreaElement>('textarea[name="topic"]')!;
      const background = view.el.querySelector<HTMLTextAreaElement>('textarea[name="background"]')!;
      expect(topic.value).toBe('化学');
      expect(background.value).toBe('化学，三周');
      expect(view.el.querySelector('.dt2-material')).toBeNull();
      expect(view.el.querySelector<HTMLInputElement>('input[name="kind"]:checked')?.value).toBe('short');
      background.value = '准备三周';
      background.dispatchEvent(new Event('input', { bubbles: true }));
      await view.refresh();
      expect(prefill).toHaveBeenCalledTimes(1);
      expect(background.value).toBe('准备三周');
      expect(onStart).not.toHaveBeenCalled();
      view.el.querySelector<HTMLButtonElement>('[data-dt2-action="start-topic"]')!.click();
      await vi.waitFor(() => expect(view.el.querySelector('.dt2-composer-brief')).toBeNull());
      expect(onStart).toHaveBeenCalledExactlyOnceWith({ goal: '化学', background: '准备三周', kind: 'short', books: [] });
      view.prefillTopic({ topic: '物理', background: '电磁学' });
      expect(topic.value).toBe('物理');
      expect(background.value).toBe('电磁学');
      expect(onStart).toHaveBeenCalledTimes(1);
    } finally {
      view.unload();
    }
  });
});
