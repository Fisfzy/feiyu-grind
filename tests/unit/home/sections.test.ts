import { Component } from 'obsidian';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { recallRound, RecallTeaser, recallTeaserVisible, Resume } from '../../../src/views/home/resumeAndRecall';
import { SampleCard } from '../../../src/views/home/sampleCard';
import { renderStudyBar, renderTrail } from '../../../src/views/home/studyBar';
import { fixedNow, makeCourse, makeFakeDesign, makeFakeProvider, makeTopic, recallView } from './helpers';

afterEach(() => {
  vi.useRealTimers();
  document.body.replaceChildren();
});

describe('Resume section', () => {
  it('renders cover, progress and resume action with quiet yielding logic', () => {
    const design = makeFakeDesign();
    const fake = makeFakeProvider();
    const topic = makeTopic('r1', { title: '导数精讲', course: makeCourse({ phase: 'learning', next: { no: 2, title: '链式法则', started: true } }) });
    const resume = new Resume({
      doc: document,
      design: design.kit,
      provider: fake.provider,
      locale: 'zh',
      topic,
      quiet: false,
      now: fixedNow(),
    });
    document.body.appendChild(resume.el);
    resume.load();

    expect(resume.el.getAttribute('data-dt2-latest')).toBe('r1');
    const openBtn = resume.el.querySelector<HTMLButtonElement>('.dt2-resume-open');
    expect(openBtn?.querySelector('.dt2-art')).not.toBeNull();
    expect(openBtn?.querySelector('.dt2-resume-name')?.textContent).toBe('导数精讲');
    expect(openBtn?.querySelector('.dt2-resume-at')?.textContent).toContain('正在上第 2 节');
    const goBtn = resume.el.querySelector<HTMLButtonElement>('[data-dt2-action="resume"]');
    expect(goBtn?.className).toBe('dt2-btn dt2-btn-accent');
    expect(goBtn?.textContent).toBe('接着上');

    openBtn?.click();
    expect(fake.spies.openTopic).toHaveBeenCalledWith('r1');
    goBtn?.click();
    expect(fake.spies.openTopic).toHaveBeenCalledWith('r1', 'next');

    resume.setQuiet(true);
    expect(resume.el.querySelector('[data-dt2-action="resume"]')?.className).toBe('dt2-btn');
    resume.update(topic, false);
    expect(resume.el.querySelector('[data-dt2-action="resume"]')?.className).toBe('dt2-btn dt2-btn-accent');
    resume.unload();
  });
});

describe('RecallTeaser fan card', () => {
  it('renders stacked fan with count and recall button only when actionable', () => {
    const design = makeFakeDesign();
    const fake = makeFakeProvider();
    expect(recallTeaserVisible(null, () => true)).toBe(false);
    expect(recallTeaserVisible(recallView(0), () => true)).toBe(false);
    expect(recallTeaserVisible(recallView(3), (id) => id !== 's1')).toBe(false);
    expect(recallRound(recallView(15), () => true).cards.length).toBe(10);

    const teaser = new RecallTeaser({
      doc: document,
      design: design.kit,
      provider: fake.provider,
      locale: 'zh',
      view: recallView(3),
    });
    document.body.appendChild(teaser.el);
    teaser.load();
    expect(teaser.el.getAttribute('data-dt2-recall')).toBe('3');
    expect(teaser.el.querySelector('.dt2-fan')?.hasAttribute('data-empty')).toBe(false);
    expect(teaser.el.querySelector('.dt2-fan b')?.textContent).toBe('3');
    expect(teaser.el.querySelector('p')?.textContent).toBe('以前小测里的 3 题，看看还记得吗');
    teaser.el.querySelector<HTMLButtonElement>('[data-dt2-action="recall"]')?.click();
    expect(fake.spies.openRecall).toHaveBeenCalledTimes(1);
    teaser.unload();
  });

  it('shows check fan and next recall hint when nothing due today but coming soon', () => {
    const design = makeFakeDesign();
    const fake = makeFakeProvider();
    const view = recallView(0, [{ sessionId: 's1', date: '2027-01-02', count: 4 }]);
    expect(recallTeaserVisible(view, () => true)).toBe(true);
    const teaser = new RecallTeaser({
      doc: document,
      design: design.kit,
      provider: fake.provider,
      locale: 'zh',
      view,
    });
    teaser.load();
    expect(teaser.el.querySelector('.dt2-fan')?.hasAttribute('data-empty')).toBe(true);
    expect(teaser.el.querySelector('.dt2-fan b svg[data-icon="check"]')).not.toBeNull();
    expect(teaser.el.textContent).toContain('今天没有要回顾的。2 天后有 4 题');
    expect(teaser.el.querySelector('[data-dt2-action="recall"]')).toBeNull();
    teaser.unload();
  });
});

describe('SampleCard mini preview', () => {
  it('renders peek board, tutor face caption and play button and loops limited times', () => {
    vi.useFakeTimers();
    const design = makeFakeDesign();
    const openSample = vi.fn();
    const card = new SampleCard({
      doc: document,
      design: design.kit,
      locale: 'zh',
      quiet: true,
      stepMs: 1_000,
      onOpenSample: openSample,
    });
    document.body.appendChild(card.el);
    card.load();

    expect(card.el.className).toBe('dt2-sample');
    expect(card.el.querySelector('.dt2-peek > .dt2-wb-root + .dt2-peek-say')).not.toBeNull();
    expect(card.el.querySelector('.dt2-wb-sheet')?.textContent).not.toContain('先看看导师怎么上课');
    expect(card.el.querySelector('.dt2-peek-say .dt2-face')).not.toBeNull();
    const caption = () => card.el.querySelector('.dt2-peek-say span')?.textContent;
    expect(caption()).toContain('刚学完那一阵');
    const btn = card.el.querySelector<HTMLButtonElement>('[data-dt2-action="sample"]');
    expect(btn?.className).toBe('dt2-btn dt2-btn-lg');
    expect(btn?.textContent).toBe('试听一下');
    expect(card.el.querySelector('.dt2-sample-title')?.textContent).toBe('先看看导师怎么上课');

    vi.advanceTimersByTime(1_000);
    expect(caption()).not.toContain('刚学完那一阵');
    expect(card.el.querySelector('[data-peek-step]')?.getAttribute('data-peek-step')).toBe('1');

    vi.advanceTimersByTime(20_000);
    expect(vi.getTimerCount()).toBe(0);

    btn?.click();
    card.el.querySelector('.dt2-peek')?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(openSample).toHaveBeenCalledTimes(2);

    card.unload();
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe('renderStudyBar and renderTrail', () => {
  it('keeps the segment marker in bounds when no tab is selected yet', () => {
    const owner = new Component();
    owner.load();
    const header = renderStudyBar(document.body, {
      owner, design: makeFakeDesign().kit, levels: [], title: 'Course',
      options: [{ key: 'board', icon: 'board', label: 'Board', on: false, go: vi.fn() }],
    });
    expect(header.querySelector('.dt2-seg')?.getAttribute('data-at')).toBe('0');
    expect(header.querySelector('.dt2-seg-item')?.getAttribute('aria-pressed')).toBe('false');
    owner.unload();
  });

  it('marks all three study tabs and exposes the full course name when space is tight', () => {
    const owner = new Component();
    owner.load();
    const title = 'Very long course title '.repeat(12).trim();
    const header = renderStudyBar(document.body, {
      owner, design: makeFakeDesign().kit, title, levels: [], narrow: true,
      options: ['board', 'quiz', 'work'].map((key) => ({ key, icon: 'board', label: key, on: key === 'work', go: vi.fn() })),
    });
    expect(header.querySelector('.dt2-bar-title')?.getAttribute('title')).toBe(title);
    const tabs = header.querySelector('.dt2-seg[data-of="3"][data-at="2"]');
    expect(tabs?.querySelectorAll('.dt2-seg-item')).toHaveLength(3);
    expect(tabs?.querySelector('[aria-pressed="true"] > span')?.textContent).toBe('work');
    owner.unload();
  });

  it('builds 1:1 bar with trail, cover, seg control and chat actions and cleans listeners on unload', () => {
    const design = makeFakeDesign();
    const owner = new Component();
    owner.load();
    const goHome = vi.fn();
    const goRoute = vi.fn();
    const goBoard = vi.fn();
    const goQuiz = vi.fn();
    const onToggleChat = vi.fn();
    const onShowSide = vi.fn();

    const header = renderStudyBar(document.body, {
      owner,
      design: design.kit,
      locale: 'zh',
      levels: [
        { at: 'home', label: '主页', go: goHome },
        { at: 'route', label: '极限与连续 $x$', go: goRoute },
      ],
      title: '导数与极限',
      cover: '导数与极限',
      options: [
        { key: 'board', icon: 'board', label: '听课', on: true, go: goBoard },
        { key: 'quiz', icon: 'quiz', label: '小测', on: false, go: goQuiz },
      ],
      groupLabel: '这一节',
      chatOpen: true,
      onToggleChat,
    });

    expect(header.tagName.toLowerCase()).toBe('header');
    expect(header.className).toBe('dt2-bar');
    expect(header.hasAttribute('data-window-drag')).toBe(true);
    const left = header.querySelector('.dt2-bar-left');
    expect(left?.getAttribute('data-depth')).toBe('2');
    const backBtn = left?.querySelector<HTMLButtonElement>('[data-dt2-action="route"]');
    expect(backBtn?.getAttribute('aria-label')).toBe('回到「极限与连续 $x$」');
    expect(left?.querySelector('.dt2-art')).not.toBeNull();
    expect(header.querySelector<HTMLButtonElement>('[data-dt2-crumb="home"]')?.title).toBe('主页');
    expect(header.querySelectorAll('.dt2-crumb-gap').length).toBe(2);
    expect(header.querySelector('.dt2-bar-title')?.textContent).toBe('导数与极限');

    const seg = header.querySelector('.dt2-seg');
    expect(seg?.getAttribute('data-at')).toBe('0');
    expect(seg?.getAttribute('role')).toBe('group');
    header.querySelector<HTMLButtonElement>('[data-dt2-mode="quiz"]')?.click();
    expect(goQuiz).toHaveBeenCalledTimes(1);
    header.querySelector<HTMLButtonElement>('[data-dt2-mode="board"]')?.click();
    expect(goBoard).toHaveBeenCalledTimes(1);
    backBtn?.click();
    expect(goRoute).toHaveBeenCalledTimes(1);
    header.querySelector<HTMLButtonElement>('[data-dt2-crumb="home"]')?.click();
    expect(goHome).toHaveBeenCalledTimes(1);

    const chatBtn = header.querySelector<HTMLButtonElement>('[data-dt2-action="toggle-chat"]');
    expect(chatBtn?.getAttribute('aria-expanded')).toBe('true');
    expect(chatBtn?.textContent).toContain('收起对话');
    chatBtn?.click();
    expect(onToggleChat).toHaveBeenCalledTimes(1);

    owner.unload();
    goQuiz.mockClear();
    onToggleChat.mockClear();
    header.querySelector<HTMLButtonElement>('[data-dt2-mode="quiz"]')?.click();
    chatBtn?.click();
    expect(goQuiz).not.toHaveBeenCalled();
    expect(onToggleChat).not.toHaveBeenCalled();

    const narrowHost = document.createElement('div');
    document.body.appendChild(narrowHost);
    const owner2 = new Component();
    owner2.load();
    const narrow = renderStudyBar(narrowHost, {
      owner: owner2,
      design: design.kit,
      levels: [],
      title: '无分段',
      narrow: true,
      side: 'board',
      onShowSide,
      options: [],
    });
    expect(narrow.querySelector('.dt2-seg')).toBeNull();
    expect(narrow.querySelector(':scope > span:empty')).not.toBeNull();
    expect(narrow.querySelectorAll('.dt2-crumb').length).toBe(0);
    narrow.querySelector<HTMLButtonElement>('[data-dt2-action="show-chat"]')?.click();
    expect(onShowSide).toHaveBeenCalledWith('chat');
    owner2.unload();

    const trailHost = document.createElement('div');
    document.body.appendChild(trailHost);
    const owner3 = new Component();
    owner3.load();
    renderTrail(trailHost, { owner: owner3, design: design.kit, levels: [], title: '根标题' });
    expect(trailHost.querySelector('.dt2-bar-left')?.getAttribute('data-depth')).toBe('0');
    expect(trailHost.querySelector('h1.dt2-bar-title')?.textContent).toBe('根标题');
    owner3.unload();
  });
});
