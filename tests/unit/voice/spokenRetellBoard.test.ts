import { afterEach, describe, expect, it, vi } from 'vitest';

import { InMemoryLecturePersistence } from '@/core/lecture/persistence';
import { LectureService } from '@/core/lecture/service';
import type { Circled, Retell } from '@/core/model/lecture/types';
import { FeynmanRetellSession } from '@/core/voice/retellSession';
import { SpokenRetellComponent } from '@/views/voice/SpokenRetellComponent';

const spot = { at: 's1:0', spots: ['u0-1'], words: '合力' };
const round: Retell = { no: 1, lines: [{ text: '这是合力。' }], toldAt: '2026-01-01' };

async function mount(retells: Retell[]) {
  const service = new LectureService(new InMemoryLecturePersistence());
  await service.start({ sessionId: 'course--l1', topic: '力', locale: 'zh' });
  const view = service.requireView('course--l1');
  const session = new FeynmanRetellSession({
    initialView: { ...view, lecture: { ...view.lecture, retells } },
    tell: vi.fn(), speak: () => () => undefined, getEars: vi.fn(),
  });
  let notify!: (running: boolean) => void;
  let point!: (value: Circled | null) => void;
  const containerEl = document.createElement('div');
  const off = vi.fn(), locateAt = vi.fn(), onCoveredChange = vi.fn();
  const panel = new SpokenRetellComponent({
    session, containerEl, locale: 'zh',
    subscribeRunning: cb => { notify = cb; cb(true); return off; },
    requestBoardSpot: cb => { point = cb; },
    locateAt, onCoveredChange,
  });
  panel.load();
  const click = (action: string): void => containerEl.querySelector<HTMLButtonElement>(`[data-action="${action}"]`)!.click();
  return { panel, session, notify, off, click, point: () => point(spot), locateAt, onCoveredChange, containerEl };
}

afterEach(() => vi.useRealTimers());

describe('spoken retell board integration', () => {
  it('suppresses a lost tutor while the run is live and starts the timeout only after it stops', async () => {
    vi.useFakeTimers();
    const { session, panel, notify, off, containerEl } = await mount([round]);
    session.show();
    expect(session.state.stage).toBe('wait');
    await vi.advanceTimersByTimeAsync(5000);
    expect(session.state.lost).toBe(false);
    expect(containerEl.querySelector('[data-action="retry-submit"]')).toBeNull();
    notify(false);
    await vi.advanceTimersByTimeAsync(2600);
    expect(session.state.lost).toBe(true);
    expect(containerEl.querySelector('[data-action="retry-submit"]')).not.toBeNull();
    panel.unload();
    expect(off).toHaveBeenCalledOnce();
  });

  it('uncovers the board to receive a circled spot and clears the cover on unload', async () => {
    const { session, panel, click, point, onCoveredChange } = await mount([]);
    session.start();
    if (!session.state.covered) click('peek');
    expect(onCoveredChange).toHaveBeenLastCalledWith(true);
    click('point-board');
    expect(onCoveredChange).toHaveBeenLastCalledWith(false);
    point();
    expect(session.state.draft.spot).toEqual(spot);
    click('peek');
    expect(onCoveredChange).toHaveBeenLastCalledWith(true);
    panel.unload();
    expect(onCoveredChange).toHaveBeenLastCalledWith(false);
  });

  it('locates the board anchor while playing a feedback gap', async () => {
    const { session, panel, click, locateAt } = await mount([{
      ...round, back: {
        marks: [{ line: 1, heard: 'wrong', shown: spot, note: '再看一下合力。' }],
        missed: [], hard: [], say: '再想想。',
      },
    }]);
    session.show();
    click('gap-hear');
    expect(locateAt).toHaveBeenCalledExactlyOnceWith(spot.at);
    panel.unload();
  });
});
