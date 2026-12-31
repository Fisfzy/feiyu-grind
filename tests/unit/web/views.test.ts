import { setRequestUrlHandler } from '@test/obsidian/mock';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { Title } from '@/core/model/book/textbook';
import type { Course } from '@/core/model/course/types';
import type { DeepSeekWeb } from '@/core/web/deepseek';
import { DeepSeekError } from '@/core/web/deepseek';
import { WebCourseService } from '@/core/web/service';
import { TextbookService } from '@/core/web/textbook-service';
import type { BookSearch } from '@/core/web/textbooks/search';
import { isLink, TextbookRecommendComponent, WebCoursesComponent } from '@/views/web';

const long = (about: string): string => `${about}讲得很细，每一讲都有讲义。`.repeat(60);

const settle = (ms = 0): Promise<void> => new Promise((resolve) => window.setTimeout(resolve, ms));

function click(root: ParentNode, action: string): HTMLButtonElement {
  const button = root.querySelector<HTMLButtonElement>(`[data-action="${action}"]`);
  expect(button, `missing button ${action}`).not.toBeNull();
  button!.click();
  return button!;
}

function typeInto(view: WebCoursesComponent, text: string): void {
  const input = view.el.querySelector<HTMLInputElement>('input[data-input="web"]');
  expect(input).not.toBeNull();
  input!.value = text;
  input!.dispatchEvent(new Event('input'));
}

afterEach(() => {
  setRequestUrlHandler(null);
  vi.unstubAllGlobals();
  document.body.replaceChildren();
});

describe('照网上的课学 原生视图', () => {
  function setup(options: { topic?: string; startOpen?: boolean; ready?: boolean } = {}) {
    const deepseek: DeepSeekWeb = {
      ready: vi.fn(async () => options.ready ?? true),
      search: vi.fn(async () => [
        { title: '操作系统公开课', url: 'https://found.edu/', about: '讲义和实验都在', text: long('进程') },
        { title: '登录墙课程', url: 'https://closed.edu/', about: '需登录', text: long('缓存') },
      ]),
      read: vi.fn(async () => ({ title: '付费正文', text: `# 付费正文\n\n${long('词法分析')}` })),
    };
    const read = vi.fn(async (url: string) => {
      if (url.includes('none')) throw new Error('HTTP 403');
      if (url.includes('thin')) return { url, text: '<p>无</p>' };
      return { url, text: `<title>操作系统</title><p>${long('进程')}</p>` };
    });
    const service = new WebCourseService({ deepseek, read });
    const onAdopt = vi.fn();
    const host = document.body.appendChild(document.createElement('div'));
    const view = new WebCoursesComponent(host, {
      service,
      locale: 'zh',
      ...(options.topic !== undefined ? { topic: options.topic } : {}),
      ...(options.startOpen !== undefined ? { startOpen: options.startOpen } : {}),
      onAdopt,
    });
    host.appendChild(view.el);
    view.load();
    return { view, service, deepseek, read, onAdopt, cleanup: () => view.unload() };
  }

  it('没展开时什么都不查；展开后填上课题、显示指南与价钱和查询词，但不发付费搜索', async () => {
    const env = setup({ topic: '操作系统' });
    try {
      expect(env.view.el.querySelector('[data-action="web-search"]')).toBeNull();
      await env.view.whenIdle();
      expect(env.deepseek.search).not.toHaveBeenCalled();

      click(env.view.el, 'web-open');
      await settle(30);
      await env.view.whenIdle();
      const input = env.view.el.querySelector<HTMLInputElement>('input[data-input="web"]')!;
      expect(input.value).toBe('操作系统');
      expect(env.view.el.querySelector('.dsh-grind-web-item')?.textContent).toMatch(/UC Berkeley|MIT/);
      expect(env.view.el.querySelector('[data-cost]')?.textContent).toContain('约 0.005 元');
      expect(env.view.el.querySelector('[data-cost]')?.textContent).toContain('DeepSeek 余额');
      expect(env.view.el.querySelector('[data-cost]')?.textContent).toContain('操作系统 课程 大纲 讲义');
      expect(env.deepseek.search).not.toHaveBeenCalled();
    } finally {
      env.cleanup();
    }
  });

  it('点了才搜且只搜一次；改字后旧结果与旧价格提示立即失效，防抖后展示新查询词', async () => {
    const env = setup({ topic: '操作系统', startOpen: true });
    try {
      await settle(300);
      await env.view.whenIdle();
      const searchBtn = click(env.view.el, 'web-search');
      await env.view.whenIdle();
      expect(env.deepseek.search).toHaveBeenCalledTimes(1);
      expect(env.view.el.textContent).toContain('操作系统公开课');
      expect(searchBtn.disabled || env.view.el.querySelector<HTMLButtonElement>('[data-action="web-search"]')!.disabled).toBe(true);

      typeInto(env.view, '刚改的课题');
      expect(env.view.el.textContent).not.toContain('操作系统公开课');
      expect(env.view.el.querySelector('[data-action="web-search"]')).toBeNull();
      expect(env.deepseek.search).toHaveBeenCalledTimes(1);

      await settle(300);
      await env.view.whenIdle();
      expect(env.view.el.querySelector('[data-cost]')?.textContent).toContain('刚改的课题 课程 大纲 讲义');
      expect(env.deepseek.search).toHaveBeenCalledTimes(1);
    } finally {
      env.cleanup();
    }
  });

  it('付费搜索失败按错误码给出中文原因（role=alert），恢复后能再搜', async () => {
    const env = setup({ topic: '操作系统', startOpen: true });
    try {
      await settle(300);
      await env.view.whenIdle();
      for (const [code, said] of [
        ['no-balance', '余额不够'],
        ['no-key', 'DeepSeek API Key'],
        ['busy', '正忙'],
        ['refused', '换个说法'],
      ] as const) {
        vi.mocked(env.deepseek.search).mockRejectedValueOnce(new DeepSeekError(code));
        click(env.view.el, 'web-search');
        await env.view.whenIdle();
        expect(env.view.el.querySelector('[role="alert"]')?.textContent).toContain(said);
      }
      click(env.view.el, 'web-search');
      await env.view.whenIdle();
      expect(env.view.el.querySelector('[role="alert"]')).toBeNull();
      expect(env.view.el.textContent).toContain('操作系统公开课');
    } finally {
      env.cleanup();
    }
  });

  it('没配置 DeepSeek Key 时隐藏付费搜索按钮并引导配置 SecretStorage，贴网址免费直读不受影响', async () => {
    const env = setup({ topic: 'os.edu/class', ready: false, startOpen: true });
    try {
      await settle(50);
      await env.view.whenIdle();
      expect(env.view.el.querySelector('[data-action="web-search"]')).toBeNull();
      expect(env.view.el.textContent).toContain('SecretStorage');

      click(env.view.el, 'web-read');
      await env.view.whenIdle();
      expect(env.deepseek.search).not.toHaveBeenCalled();
      expect(env.deepseek.read).not.toHaveBeenCalled();
      expect(env.view.el.querySelector('.dsh-grind-web-adopted')?.textContent).toContain('读了 1 个网页');
      expect(env.view.el.querySelector('.dsh-grind-web-adopted')?.textContent).toContain('免费直连');
      const links = [...env.view.el.querySelectorAll('a')];
      expect(links.length).toBeGreaterThan(0);
      for (const link of links) {
        expect(link.getAttribute('target')).toBe('_blank');
        expect(link.getAttribute('rel')).toBe('noopener noreferrer');
      }
      expect(env.onAdopt).toHaveBeenCalledTimes(1);
      expect(env.onAdopt.mock.calls[0]![0].courseBook).toMatchObject({ kind: 'web', picks: [[1, expect.any(Number)]] });
    } finally {
      env.cleanup();
    }
  });

  it('免费直读失败才显示带价钱的 DeepSeek 重读按钮；点确认才付费，付费失败后不再重复诱导', async () => {
    const env = setup({ topic: 'https://thin.edu/', ready: true, startOpen: true });
    try {
      await settle(30);
      await env.view.whenIdle();
      expect(env.view.el.querySelector('[data-action="web-paid"]')).toBeNull();

      click(env.view.el, 'web-read');
      await env.view.whenIdle();
      expect(env.deepseek.read).not.toHaveBeenCalled();
      const paidBtn = env.view.el.querySelector<HTMLButtonElement>('[data-action="web-paid"]');
      expect(paidBtn).not.toBeNull();
      expect(paidBtn!.textContent).toMatch(/0\.005 元.*DeepSeek 余额/);
      expect(env.view.el.textContent).toContain('几乎没有字');

      vi.mocked(env.deepseek.read).mockRejectedValueOnce(new DeepSeekError('failed'));
      click(env.view.el, 'web-paid');
      await env.view.whenIdle();
      expect(env.deepseek.read).toHaveBeenCalledTimes(1);
      expect(env.view.el.querySelector('[data-action="web-paid"]')).toBeNull();
    } finally {
      env.cleanup();
    }
  });

  it('付费重读成功后展示来源标记与网页数量；未登录时免费失败也不提供付费入口', async () => {
    const okEnv = setup({ topic: 'https://none.edu/', ready: true, startOpen: true });
    try {
      await settle(30);
      click(okEnv.view.el, 'web-read');
      await okEnv.view.whenIdle();
      click(okEnv.view.el, 'web-paid');
      await okEnv.view.whenIdle();
      expect(okEnv.view.el.querySelector('.dsh-grind-web-adopted')?.textContent).toContain('正文是 DeepSeek 读来的');
      expect(okEnv.view.el.querySelector('[data-action="web-paid"]')).toBeNull();
    } finally {
      okEnv.cleanup();
    }

    const offEnv = setup({ topic: 'https://none.edu/', ready: false, startOpen: true });
    try {
      await settle(30);
      click(offEnv.view.el, 'web-read');
      await offEnv.view.whenIdle();
      expect(offEnv.view.el.querySelector('[data-action="web-paid"]')).toBeNull();
      expect(offEnv.view.el.textContent).toContain('PDF');
    } finally {
      offEnv.cleanup();
    }
  });

  it('分得清网址和课题', () => {
    for (const one of ['https://a.edu', 'csdiy.wiki/操作系统', 'pdos.csail.mit.edu/6.828/2021/schedule.html', 'www.bilibili.com']) {
      expect(isLink(one)).toBe(true);
    }
    for (const one of ['操作系统', 'C++', 'node.js', '6.824', 'MIT 6.S081', 'asp.net 入门', 'https://']) {
      expect(isLink(one)).toBe(false);
    }
  });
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
      const cards = view.el.querySelectorAll('.dsh-grind-biblio');
      expect(cards.length).toBeGreaterThan(0);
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
      expect(view.el.querySelector('.dsh-grind-biblio-search')?.textContent).toContain(query);
      expect(view.el.querySelector('.dsh-grind-biblio-search')?.textContent).toContain('额度');
      expect(search).not.toHaveBeenCalled();

      click(view.el, 'find-online');
      await view.whenIdle();
      expect(search).toHaveBeenCalledTimes(1);
      expect(search.mock.calls[0]![0]).toBe(query);
      expect(view.el.textContent).toContain('Topology Verified');
      expect(view.el.querySelector('[data-search]')?.getAttribute('data-search')).toBe('done');
      expect(view.el.querySelector('.dsh-grind-biblio-online-results')?.textContent).not.toContain('evil.example');

      click(view.el, 'find-online');
      await view.whenIdle();
      expect(search).toHaveBeenCalledTimes(1);

      const useButtons = [...view.el.querySelectorAll<HTMLButtonElement>('.dsh-grind-use-book button, button.dsh-grind-use-book')];
      useButtons[0]!.click();
      expect(onUseBook).toHaveBeenCalled();
    } finally {
      view.unload();
    }
  });
});
