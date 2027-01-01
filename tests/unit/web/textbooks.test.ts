import { setRequestUrlHandler } from '@test/obsidian/mock';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { Title } from '@/core/model/book/textbook';
import type { Course } from '@/core/model/course/types';
import { TextbookService } from '@/core/web/textbook-service';
import type { BookSearch } from '@/core/web/textbooks/search';
import { TextbookRecommendComponent } from '@/views/web';

function click(root: ParentNode, action: string): HTMLButtonElement {
  const button = root.querySelector<HTMLButtonElement>(`[data-action="${action}"]`);
  expect(button, `missing button ${action}`).not.toBeNull();
  button!.click();
  return button!;
}

afterEach(() => {
  setRequestUrlHandler(null);
  vi.unstubAllGlobals();
  document.body.replaceChildren();
});

describe('教材推荐与联网找书 原生视图', () => {
  function course(topic: string): Course {
    return {
      v: 1,
      sessionId: 'demo',
      createdAt: '2026-12-31T00:00:00.000Z',
      topic,
      kind: 'long',
      locale: 'zh',
      rounds: [],
      lastLesson: 0,
    } as Course;
  }

  it('本地 155 本书单按基础与主题给出章节建议、先修和许可链接，渲染时零网络、不下载 PDF', async () => {
    const requestUrlSpy = vi.fn();
    setRequestUrlHandler(requestUrlSpy);
    const nativeFetch = vi.fn();
    vi.stubGlobal('fetch', nativeFetch);
    const host = document.body.appendChild(document.createElement('div'));
    const service = new TextbookService();
    const view = new TextbookRecommendComponent(host, { service, course: course('大一线性代数'), locale: 'zh' });
    host.appendChild(view.el);
    try {
      view.load();
      const cards = view.el.querySelectorAll('.dt2-biblios > .dt2-biblio');
      expect(view.el.classList.contains('dt2-book-desk')).toBe(true);
      expect(view.el.querySelector('.dt2-book-heading')?.textContent).toBe('推荐教材');
      expect(cards.length).toBeGreaterThan(0);
      expect(cards[0]?.querySelector('.dt2-biblio-meta > strong')?.textContent).toBe('首选');
      expect(cards[0]?.querySelector('.dt2-biblio-actions > a.dt2-btn.dt2-btn-accent')).toBeTruthy();
      expect(view.el.querySelector('.dt2-biblio-actions > a:not(.dt2-btn), a.mod-cta')).toBeNull();
      expect(cards.length).toBeLessThanOrEqual(3);
      expect(cards[0]!.textContent).toContain('线性代数');
      expect(cards[0]!.textContent).toContain('第 1–2 章');
      expect(view.el.textContent).toContain('插件不会自动下载教材文件');
      for (const a of view.el.querySelectorAll('a')) {
        expect(a.getAttribute('target')).toBe('_blank');
        expect(a.getAttribute('rel')).toBe('noopener noreferrer');
      }
      expect(requestUrlSpy).not.toHaveBeenCalled();
      expect(nativeFetch).not.toHaveBeenCalled();
    } finally {
      view.unload();
    }
  });

  it('联网找书先显示固定词表 query 与额度说明，确认点击才搜索；同一 query 缓存且只展示核验过的书', async () => {
    const verified: Title = {
      id: 'web-openstax-topology', title: 'Topology Verified', original: 'Topology Verified', author: 'Real Author',
      edition: '1', year: 2024, language: 'en', subject: 'math', level: 'unspecified',
      audience: ['没查到', 'Unknown'], needs: ['没查到', 'Unknown'], why: ['核对过', 'Checked'], caveat: ['未核实章节', 'Unverified'],
      chapters: {}, pages: null, format: 'PDF', bytes: 1000, url: 'https://openstax.org/details/books/topology',
      pdf: 'https://assets.openstax.org/oscms-prodcms/media/documents/topology.pdf', access: 'download',
      license: 'CC BY 4.0', evidence: 'https://openstax.org/details/books/topology', source: 'OpenStax', checked: '2026-12-31',
    };
    const search = vi.fn<BookSearch>(async () => ({
      sources: [{ url: 'https://openstax.org/details/books/topology' }, { url: 'https://evil.example/book' }],
    }));
    const verifyBook = vi.fn(async (url: URL) => (url.hostname === 'openstax.org' ? verified : undefined));
    const tb = new TextbookService({ search, verifyBook });
    const base = course('拓扑学，李某 my-private.pdf');
    const local = tb.recommendLocal(base);
    const full: Course = { ...base, textbooks: local };
    const onUseBook = vi.fn();

    const host = document.body.appendChild(document.createElement('div'));
    const view = new TextbookRecommendComponent(host, { service: tb, course: full, locale: 'zh', onUseBook });
    host.appendChild(view.el);
    try {
      view.load();
      const query = tb.previewOnline(full)!.query;
      expect(query).toBe('Mathematics topology undergraduate 中文 教材');
      expect(view.el.querySelector('.dt2-book-search')?.textContent).toContain(query);
      expect(view.el.querySelector('.dt2-book-search')?.textContent).toContain('额度');
      expect(search).not.toHaveBeenCalled();

      click(view.el, 'find-online');
      await view.whenIdle();
      expect(search).toHaveBeenCalledTimes(1);
      expect(search.mock.calls[0]![0]).toBe(query);
      expect(view.el.textContent).toContain('Topology Verified');
      expect(view.el.querySelector('[data-search]')?.getAttribute('data-search')).toBe('done');
      expect(view.el.querySelector('.dt2-biblios[data-online]')?.textContent).not.toContain('evil.example');

      click(view.el, 'find-online');
      await view.whenIdle();
      expect(search).toHaveBeenCalledTimes(1);

      const useButtons = [...view.el.querySelectorAll<HTMLButtonElement>('button.dt2-btn[data-action="use-book"]')];
      useButtons[0]!.click();
      expect(onUseBook).toHaveBeenCalled();
    } finally {
      view.unload();
    }
  });
});
