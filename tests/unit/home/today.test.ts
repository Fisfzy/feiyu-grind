import { afterEach, describe, expect, it } from 'vitest';

import type { ActivityDay } from '../../../src/core/model/study';
import { RELEASES, serial } from '../../../src/views/home/releases';
import { progressText, quoteOf, resumeText, studyText, whenText } from '../../../src/views/home/text';
import { levelOf, shortDate, Today } from '../../../src/views/home/today';
import { fixedNow, makeCourse, makeFakeDesign, makeTopic } from './helpers';

function mountToday(design = makeFakeDesign(), activity: { firstAt: string | null; days: readonly ActivityDay[] } | null = null) {
  const kit = design.kit;
  const now = fixedNow();
  const view = new Today({ doc: document, design: kit, locale: 'zh', now, activity });
  document.body.appendChild(view.el);
  view.load();
  return { view, kit: design };
}

afterEach(() => {
  document.body.replaceChildren();
});

describe('home Today and Releases', () => {
  it('includes the year only across a year boundary and abbreviates English months', () => {
    const then = new Date(2026, 11, 1);
    expect(shortDate(then, 'en', new Date(2027, 0, 1))).toBe('Dec 1, 2026');
    expect(shortDate(then, 'zh', new Date(2027, 0, 1))).toBe('2026年12月1日');
    expect(shortDate(then, 'en', new Date(2026, 11, 9))).toBe('Dec 1');
  });
  it('computes five activity levels with double weight for answers', () => {
    expect(levelOf(undefined)).toBe(0);
    expect(levelOf({ date: '2026-12-31', steps: 0, answers: 0 })).toBe(0);
    expect(levelOf({ date: '2026-12-31', steps: 9, answers: 0 })).toBe(1);
    expect(levelOf({ date: '2026-12-31', steps: 0, answers: 5 })).toBe(2);
    expect(levelOf({ date: '2026-12-31', steps: 10, answers: 0 })).toBe(2);
    expect(levelOf({ date: '2026-12-31', steps: 21, answers: 2 })).toBe(3);
    expect(levelOf({ date: '2026-12-31', steps: 60, answers: 0 })).toBe(4);
  });

  it('renders date, quote switching, cheer figure and live plain-mode visibility', () => {
    const { view, kit } = mountToday();
    const now = fixedNow();
    expect(view.el.getAttribute('data-dt2-today')).toBe('2026-12-31');
    const h1 = view.el.querySelector('h1.dt2-today-date');
    expect(h1?.textContent).toContain(now.toLocaleDateString('zh-CN', { month: 'long', day: 'numeric' }));
    expect(h1?.querySelector('small')?.textContent).toBe(now.toLocaleDateString('zh-CN', { weekday: 'long' }));

    const expected = quoteOf('zh', serial('2026-12-31'));
    const blockquote = view.el.querySelector('blockquote');
    expect(blockquote?.textContent).toBe(expected.text);
    expect(view.el.querySelector('figcaption')?.textContent).toContain(expected.from);
    expect(view.el.querySelector('.dt2-today-top > img.dt2-tutor')).not.toBeNull();

    view.el.querySelector<HTMLButtonElement>('[data-dt2-action="another-quote"]')?.click();
    const nextQuote = quoteOf('zh', serial('2026-12-31') + 1);
    expect(view.el.querySelector('blockquote')).not.toBe(blockquote);
    expect(view.el.querySelector('blockquote')?.textContent).toBe(nextQuote.text);
    expect(view.el.querySelector('figcaption')?.textContent).toContain(nextQuote.from);

    kit.kit.setPlain(true);
    expect(view.el.querySelector('.dt2-tutor')).toBeNull();
    kit.kit.setPlain(false);
    expect(view.el.querySelector('.dt2-today-top > .dt2-tutor')).not.toBeNull();
    view.unload();
  });

  it('builds 40-week heatmap with levels, today ring, future cells, hover text and facts', () => {
    const todayStr = '2026-12-31';
    const days: ActivityDay[] = [
      { date: todayStr, steps: 6, answers: 2 },
      { date: '2026-12-30', steps: 10, answers: 0 },
      { date: '2026-12-25', steps: 20, answers: 5 },
      { date: '2026-10-01', steps: 12, answers: 0 },
    ];
    const firstAt = new Date(2026, 11, 1, 8, 0).toISOString();
    const { view } = mountToday(makeFakeDesign(), null);
    expect(view.el.querySelector('.dt2-today-log')?.hasAttribute('data-waiting')).toBe(true);

    view.setActivity({ firstAt, days });
    expect(view.el.querySelector('.dt2-today-log')?.hasAttribute('data-waiting')).toBe(false);
    const cells = view.el.querySelectorAll('.dt2-heat-grid i');
    expect(cells.length).toBe(280);
    expect(view.el.querySelectorAll('.dt2-heat-week').length).toBe(40);

    const todayCell = view.el.querySelector(`i[data-day="${todayStr}"]`);
    expect(todayCell?.hasAttribute('data-today')).toBe(true);
    expect(todayCell?.getAttribute('data-level')).toBe('2');
    expect(view.el.querySelectorAll('i[data-future]').length).toBeGreaterThan(0);
    for (const future of Array.from(view.el.querySelectorAll('i[data-future]'))) {
      expect(future.hasAttribute('data-day')).toBe(false);
    }
    const activeCount = days.filter((d) => levelOf(d) > 0).length;
    expect(view.el.querySelector('.dt2-heat-clip')?.getAttribute('aria-label')).toBe(`一共学了 ${activeCount} 天`);

    todayCell?.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
    expect(view.el.querySelector('.dt2-heat-foot > span')?.textContent).toContain('听了 6 步，答了 2 题');
    view.el.querySelector('.dt2-heat')?.dispatchEvent(new MouseEvent('mouseleave'));
    expect(view.el.querySelector('.dt2-heat-foot > span')?.textContent).toBe(`一共学了 ${activeCount} 天`);

    const keyLevels = Array.from(view.el.querySelectorAll('.dt2-heat-key i')).map((el) => el.getAttribute('data-level'));
    expect(keyLevels).toEqual(['0', '1', '2', '3', '4']);

    const facts = view.el.querySelectorAll('.dt2-today-fact');
    expect(facts.length).toBe(2);
    expect(facts[0]?.textContent).toContain('你第一次来学习');
    expect(facts[0]?.textContent).toContain('30');
    expect(facts[0]?.textContent).toContain('12月1日');
    expect(facts[1]?.textContent).toContain('最近七天学了');
    expect(facts[1]?.querySelector('.dt2-today-big')?.textContent).toContain('3');
    view.unload();
  });

  it('pages through DeepSeek model timeline with buttons, dots and keyboard navigation', () => {
    const { view } = mountToday();
    const releases = view.el.querySelector('.dt2-releases');
    expect(releases?.getAttribute('aria-label')).toBe('DeepSeek 模型');
    expect(RELEASES.length).toBe(21);
    const name = () => releases?.querySelector('.dt2-release-name h2')?.textContent ?? '';
    const card = releases?.querySelector('.dt2-release');
    const older = releases?.querySelector<HTMLButtonElement>('[data-dt2-action="older-model"]');
    const newer = releases?.querySelector<HTMLButtonElement>('[data-dt2-action="newer-model"]');
    const slider = releases?.querySelector<HTMLElement>('.dt2-release-line');

    expect(name()).toBe('V4.1-Flash-1214');
    expect(card?.hasAttribute('data-way')).toBe(false);
    expect(newer?.disabled).toBe(true);
    expect(slider?.getAttribute('aria-valuenow')).toBe('21');

    older?.click();
    expect(name()).toBe('V4.1-Flash-1017');
    expect(card?.getAttribute('data-way')).toBe('older');
    expect(slider?.getAttribute('aria-valuenow')).toBe('20');
    expect(releases?.querySelectorAll('.dt2-release-line i')[1]?.hasAttribute('data-now')).toBe(true);

    slider?.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }));
    expect(name()).toBe('V4.1-Flash-1214');
    expect(card?.getAttribute('data-way')).toBe('newer');

    slider?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true, cancelable: true }));
    expect(name()).toBe('V2-0517');
    expect(older?.disabled).toBe(true);
    expect(newer?.disabled).toBe(false);

    slider?.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true, cancelable: true }));
    expect(name()).toBe('V2-0517');
    slider?.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }));
    expect(name()).toBe('Coder-V2-0614');

    slider?.dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true, cancelable: true }));
    expect(name()).toBe('V4.1-Flash-1214');

    const dots = releases?.querySelectorAll('.dt2-release-line i');
    (dots?.[5] as HTMLElement | undefined)?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(name()).toBe(RELEASES[5]?.name);
    expect(dots?.[5]?.hasAttribute('data-now')).toBe(true);
    expect((releases?.querySelectorAll('.dt2-release-year').length ?? 0) > 0).toBe(true);
    view.unload();
  });
});

describe('home study text helpers', () => {
  it('formats progress, resume labels, relative time and locale quotes', () => {
    const copy = studyText('zh');
    const learning = makeTopic('a', { course: makeCourse({ done: 2, total: 6, next: { no: 3, title: '导数', started: true } }) });
    expect(progressText(copy, learning)).toContain('正在上第 3 节');
    expect(resumeText(copy, learning)).toBe('接着上');

    const finished = makeTopic('b', { course: makeCourse({ phase: 'finished' }) });
    expect(progressText(copy, finished)).toBe('全部上完了');
    expect(resumeText(copy, finished)).toBe('回看');

    expect(whenText(copy, 'zh', new Date(2026, 11, 31, 9, 5).toISOString(), fixedNow())).toBe('今天 09:05');
    expect(whenText(copy, 'zh', new Date(2026, 11, 30, 8, 5).toISOString(), fixedNow())).toBe('昨天 08:05');
    expect(quoteOf('en', 0).text).toContain('shoulders of giants');
    expect(quoteOf('zh', -1).from).toBe('希尔伯特，1930 年的演讲');
  });
});
