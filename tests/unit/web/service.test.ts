import { setRequestUrlHandler } from '@test/obsidian/mock';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { SECRET_STORAGE_KEYS } from '@/contracts/settings';
import { pageName } from '@/core/model/book/types';
import type { Course } from '@/core/model/course/types';
import { coursesFor, siteOfCourse } from '@/core/web/courses';
import { createDeepSeekWeb, type DeepSeekWeb } from '@/core/web/deepseek';
import { GUIDE_LICENSE,guideRows } from '@/core/web/guide-list';
import type { RawHttpRequest, RawHttpResponse } from '@/core/web/request';
import { WebCourseService } from '@/core/web/service';
import { linkOf } from '@/core/web/site';
import { TextbookService } from '@/core/web/textbook-service';
import { catalog } from '@/core/web/textbooks/catalog';

import { makeShelf, makeTestApp } from '../library/helpers';

const SECRET = 'sk-only-for-this-test';
const long = (about: string): string => `${about}讲得很细，每一讲都有讲义。`.repeat(60);
const utf8 = (text: string): Uint8Array => new TextEncoder().encode(text);
const live = (): AbortSignal => new AbortController().signal;

let sent: { url: string; body: Record<string, unknown>; authorization?: string }[];
let answer: () => { status: number; data: unknown };
let signedIn: boolean;
let pages: Record<string, string>;
let keyReads: number;
let clock: number;

function fakeTransport() {
  return async (request: RawHttpRequest): Promise<RawHttpResponse> => {
    const out = answer();
    const authorization = Object.entries(request.headers ?? {}).find(([k]) => k.toLowerCase() === 'authorization')?.[1];
    sent.push({
      url: request.url,
      body: request.body ? (JSON.parse(request.body) as Record<string, unknown>) : {},
      ...(authorization ? { authorization } : {}),
    });
    if (out.status < 200 || out.status >= 300) {
      return { status: out.status, headers: {}, bytes: utf8(JSON.stringify({ error: { message: SECRET } })) };
    }
    return { status: out.status, headers: {}, bytes: utf8(JSON.stringify(out.data)) };
  };
}

function makeDeepSeek(): DeepSeekWeb {
  const storage = {
    getSecret(id: string): string | null {
      keyReads += 1;
      return id === SECRET_STORAGE_KEYS.deepseekApiKey && signedIn ? SECRET : null;
    },
  };
  return createDeepSeekWeb({ secretStorage: storage, send: fakeTransport() });
}

beforeEach(() => {
  sent = [];
  signedIn = true;
  keyReads = 0;
  clock = 1000;
  pages = { 'https://os.edu/': `<title>操作系统</title><p>${long('进程')}</p>` };
  answer = () => ({
    status: 200,
    data: {
      results: [
        { title: '操作系统', url: 'https://os.edu/', snippet: '一门课', summary: '', content: long('进程'), date: '2025-02-01T00:00:00' },
        { title: '要登录的课', url: 'https://closed.edu/', snippet: '简介', summary: '', content: long('缓存正文'), date: null },
        { title: '没有正文', url: 'https://thin.edu/', snippet: '', summary: '', content: '', date: null },
        { title: 'FTP 不收', url: 'ftp://x', snippet: '', summary: '', content: '', date: null },
      ],
    },
  });
});

afterEach(() => {
  setRequestUrlHandler(null);
  vi.unstubAllGlobals();
});

describe('不点就不花钱（离线优先）', () => {
  it('打字看指南、看价钱提示、免费贴网址都不调用 DeepSeek 端点；断网也能用本地指南和书单', async () => {
    signedIn = false;
    const read = vi.fn(async (url: string) => {
      if (pages[url] === undefined) throw new Error('HTTP 404');
      return { url, text: pages[url]! };
    });
    const service = new WebCourseService({ deepseek: makeDeepSeek(), read, now: () => clock });
    const offers = await service.offers('操作系统', 'zh');
    expect(offers.courses.length).toBeGreaterThan(1);
    expect(offers).toMatchObject({ direct: false, query: '操作系统 课程 大纲 讲义' });

    const adoption = await service.add({ url: 'os.edu' });
    expect(adoption.book).toMatchObject({ kind: 'web', source: { by: 'direct', from: 1 } });
    expect(adoption.markdown).toContain('https://os.edu');
    expect(adoption.courseBook.picks).toEqual([[1, adoption.book.pages]]);

    await expect(service.add({ url: 'https://none.edu/' })).rejects.toMatchObject({ code: 'web-closed' });
    expect(sent).toHaveLength(0);
    expect(keyReads).toBe(1);
  });

  it('未明确确认时 searchPaid、paid:true 的 add 和 dispatch 都拒绝执行，且连 Key 都不读', async () => {
    const service = new WebCourseService({ deepseek: makeDeepSeek(), read: async (url) => ({ url, text: pages[url] ?? '' }) });
    await expect(service.searchPaid({ words: '操作系统', locale: 'zh' })).rejects.toMatchObject({ code: 'confirmation-required' });
    await expect(service.add({ url: 'https://none.edu/', paid: true })).rejects.toMatchObject({ code: 'confirmation-required' });
    const dispatchSearch = await service.dispatch('search', { words: '操作系统', locale: 'zh' });
    const dispatchAdd = await service.dispatch('add', { url: 'https://none.edu/', paid: true });
    expect(dispatchSearch).toMatchObject({ status: 400, body: { ok: false, error: { code: 'confirmation-required' } } });
    expect(dispatchAdd).toMatchObject({ status: 400, body: { ok: false, error: { code: 'confirmation-required' } } });
    expect(sent).toHaveLength(0);
    expect(keyReads).toBe(0);
  });

  it('内置书单 155 本（中 60、英 95）来自目录数据；CS 指南保留 MIT 许可文本', () => {
    expect(catalog.length).toBe(155);
    expect(catalog.filter((b) => b.language === 'zh')).toHaveLength(60);
    expect(catalog.filter((b) => b.language === 'en')).toHaveLength(95);
    expect(guideRows.length).toBeGreaterThan(100);
    expect(GUIDE_LICENSE).toContain('MIT License');
    expect(GUIDE_LICENSE).toContain('Yinmin Zhong');
  });
});

describe('DeepSeek 搜索与付费读取', () => {
  it('确认后只发可见搜索词（不带课题原话或 ori_question），同一句十分钟内只收一次且并发共用', async () => {
    const service = new WebCourseService({ deepseek: makeDeepSeek(), now: () => clock });
    const words = { words: '操作系统', locale: 'zh' };
    const [first, second] = await Promise.all([
      service.searchPaid(words, { confirmed: true }),
      service.searchPaid(words, { confirmed: true }),
    ]);
    expect(second.hits).toEqual(first.hits);
    expect(sent).toHaveLength(1);
    expect(sent[0]!.url).toBe('https://api.deepseek.com/v1/tools/search');
    expect(sent[0]!.body).toEqual({ type: 'text', query: '操作系统 课程 大纲 讲义', count: 10, need_content: true });
    expect(sent[0]!.authorization).toBe(`Bearer ${SECRET}`);
    expect(sent[0]!.body).not.toHaveProperty('ori_question');

    clock += 9 * 60_000;
    await service.searchPaid(words, { confirmed: true });
    expect(sent).toHaveLength(1);
    clock += 2 * 60_000;
    await service.searchPaid(words, { confirmed: true });
    expect(sent).toHaveLength(2);
  });

  it('有正文的排前面，过滤非 http(s)；选中结果优先免费直连，打不开时用已付费带回的正文不再扣费', async () => {
    const read = async (url: string) => {
      if (pages[url] === undefined) throw new Error('HTTP 404');
      return { url, text: pages[url]! };
    };
    const service = new WebCourseService({ deepseek: makeDeepSeek(), read, now: () => clock });
    const { hits } = await service.searchPaid({ words: '操作系统', locale: 'zh' }, { confirmed: true });
    expect(hits.map(({ url }) => url)).toEqual(['https://os.edu/', 'https://closed.edu/', 'https://thin.edu/']);
    expect(hits[0]).toMatchObject({ about: '一门课', date: '2025-02-01' });
    expect(hits[0]!.id).toMatch(/^\d+-\d+$/);

    const directAdd = await service.add({ hit: hits[0]!.id });
    expect(directAdd.book.source).toMatchObject({ by: 'direct' });

    const spareAdd = await service.add({ hit: hits[1]!.id });
    expect(spareAdd.book).toMatchObject({ name: '要登录的课', source: { by: 'deepseek', url: 'https://closed.edu/' } });

    await expect(service.add({ hit: hits[2]!.id })).rejects.toMatchObject({ code: 'web-closed' });
    await expect(service.add({ hit: '99-0' })).rejects.toMatchObject({ code: 'web-link' });
    expect(sent).toHaveLength(1);
  });

  it('只有确认过的付费读取才调用 /v1/tools/fetch；各种 HTTP 错误映射明确且绝不泄露 Key', async () => {
    let deepseekFetchCount = 0;
    const spyRead = vi.fn<DeepSeekWeb['read']>(async () => {
      deepseekFetchCount += 1;
      return { title: '编译原理', text: `# 编译原理\n\n${long('词法分析')}` };
    });
    const deepseek = makeDeepSeek();
    const wrapped: DeepSeekWeb = { ready: () => deepseek.ready(), search: (q, s) => deepseek.search(q, s), read: spyRead };
    const service = new WebCourseService({ deepseek: wrapped, read: async () => { throw new Error('HTTP 403'); } });

    const paid = await service.add({ url: 'https://none.edu/', paid: true }, { confirmed: true });
    expect(spyRead).toHaveBeenCalledWith('https://none.edu/', expect.anything());
    expect(deepseekFetchCount).toBe(1);
    expect(paid.book.source).toMatchObject({ by: 'deepseek' });
    expect(paid.book.pages).toBeGreaterThan(0);
  });

  it('真实 DeepSeek /fetch 路径只发 { url }；401/402/429/500/坏 JSON 经 dispatch 返回 ds-* 且不含密钥', async () => {
    answer = () => ({ status: 200, data: { title: '编译原理', content: `# 编译原理\n\n${long('词法分析')}` } });
    const service = new WebCourseService({ deepseek: makeDeepSeek(), now: () => clock });
    const added = await service.dispatch('add', { url: 'https://none.edu/', paid: true }, { confirmed: true });
    expect(added.status).toBe(200);
    expect(sent.map((one) => [one.url, one.body])).toEqual([['https://api.deepseek.com/v1/tools/fetch', { url: 'https://none.edu/' }]]);

    for (const [status, code] of [[401, 'ds-no-key'], [402, 'ds-no-balance'], [429, 'ds-busy'], [503, 'ds-busy'], [400, 'ds-refused'], [403, 'ds-refused'], [500, 'ds-failed']] as const) {
      answer = () => ({ status, data: {} });
      const res = await service.dispatch('search', { words: `查询${status}`, locale: 'zh' }, { confirmed: true });
      expect(res).toMatchObject({ status: 422, body: { ok: false, error: { code } } });
      expect(JSON.stringify(res)).not.toContain(SECRET);
    }
    answer = () => ({ status: 200, data: {} });
    const bad = await service.dispatch('search', { words: '坏结构', locale: 'zh' }, { confirmed: true });
    expect(bad.body.error).toEqual({ code: 'ds-failed' });
  });

  it('乱填参数一律 invalid-input 且不联网', async () => {
    const service = new WebCourseService({ deepseek: makeDeepSeek() });
    for (const body of [{ words: '操', locale: 'zh' }, { words: '操作系统' }, { words: '长'.repeat(200), locale: 'zh' }]) {
      const res = await service.dispatch('search', body, { confirmed: true });
      expect(res).toMatchObject({ status: 400, body: { error: { code: 'invalid-input' } } });
    }
    for (const body of [{}, { url: 'https://os.edu/', paid: false }, { url: 'https://os.edu/', hit: '1-0' }]) {
      const res = await service.dispatch('add', body, { confirmed: true });
      expect(res).toMatchObject({ status: 400, body: { error: { code: 'invalid-input' } } });
    }
    expect((await service.dispatch('nope', {})).status).toBe(404);
    expect(sent).toHaveLength(0);
  });

  it('断网时 deepseek.ready=false 而 search 失败返回明确状态，不静默伪造结果；搜索失败不缓存可重试', async () => {
    let calls = 0;
    const failing: DeepSeekWeb = {
      ready: async () => false,
      search: async () => {
        calls += 1;
        throw new Error(`offline ${SECRET}`);
      },
      read: async () => {
        throw new Error('offline');
      },
    };
    const service = new WebCourseService({ deepseek: failing });
    expect((await service.offers('操作系统', 'zh')).direct).toBe(false);
    for (let i = 0; i < 2; i++) {
      const res = await service.dispatch('search', { words: '操作系统', locale: 'zh' }, { confirmed: true });
      expect(res).toMatchObject({ status: 500, body: { error: { code: 'failed' } } });
      expect(JSON.stringify(res)).not.toContain(SECRET);
    }
    expect(calls).toBe(2);
  });
});

describe('链接范围、SSRF 与网页资料入库', () => {
  it('同站同目录大纲/讲义优先，跨站、往年目录、登录页、PDF 与非网页链接一律不去', async () => {
    const html = `<title>CS1</title><nav>
      <a href="schedule.html">日程</a><a href="labs/1.html">Lab 1</a><a href="notes.html">讲义</a>
      <a href="../2024/schedule.html">去年日程</a><a href="https://other.edu/schedule">别的学校</a>
      <a href="login.html">Log in</a><a href="slides.pdf">PDF</a><a href="about.html">关于</a>
    </nav><p>${long('课程主页')}</p>`;
    const fetched: string[] = [];
    const read = vi.fn(async (url: string) => {
      fetched.push(url);
      if (url === 'https://a.edu/class/cs1/2025/' || url === 'https://a.edu/class/cs1/2025/index.html') return { url, text: html };
      if (url === 'https://a.edu/class/cs1/2025/schedule.html') return { url, text: `<p>${long('教学大纲')}</p>` };
      return { url, text: `<h2>讲义目录</h2><p>${url} ${long('实验讲义')}</p>` };
    });
    const service = new WebCourseService({ deepseek: makeDeepSeek(), read });
    const adoption = await service.add({ url: 'https://a.edu/class/cs1/2025/' });
    expect(fetched[0]).toBe('https://a.edu/class/cs1/2025/');
    for (const url of fetched) {
      expect(url.startsWith('https://a.edu/class/cs1/2025/')).toBe(true);
      expect(url).not.toMatch(/login|\.pdf|\/2024\//);
    }
    expect(adoption.book.chapters.length).toBeGreaterThanOrEqual(3);
    expect(pageName(adoption.book, 1, 3, 'zh')).toBe('第 1–3 段');
    expect(pageName(adoption.book, 3, 3, 'en')).toBe('part 3');
    expect(linkOf('http://127.0.0.1/course')?.href).toBe('http://127.0.0.1/course');
  });

  it('默认 probe 走 requestUrl 前拦截内网 IP 字面量与私网 DNS（SSRF），requestUrl 一次都不被调用', async () => {
    const requests: unknown[] = [];
    setRequestUrlHandler(async (req) => {
      requests.push(req);
      return { status: 200, headers: {}, arrayBuffer: new ArrayBuffer(0), text: '', json: null };
    });
    const service = new WebCourseService({ deepseek: makeDeepSeek() });
    await expect(service.add({ url: 'http://127.0.0.1/course/' })).rejects.toMatchObject({ code: 'web-closed' });
    await expect(service.add({ url: 'http://169.254.169.254/latest/' })).rejects.toMatchObject({ code: 'web-closed' });
    expect(requests).toHaveLength(0);
    expect(sent).toHaveLength(0);
  });

  it('接入 LibraryShelf 时把网页整理成 Vault Markdown，保留来源链接与读取方式，重复内容复用同一本书', async () => {
    const env = makeTestApp();
    const shelf = makeShelf(env);
    const read = async (url: string) => ({ url, text: pages['https://os.edu/']! });
    const service = new WebCourseService({ deepseek: makeDeepSeek(), read, shelf });
    try {
      const first = await service.add({ url: 'https://os.edu/' });
      expect(first.libraryBookId).toBeDefined();
      expect(first.courseBook.id).toBe(first.libraryBookId);
      const books = await shelf.listBooks();
      expect(books).toHaveLength(1);
      expect(books[0]!.chapters.length).toBeGreaterThan(0);
      const pagesSaved = await shelf.getPages(first.libraryBookId!);
      const raw = pagesSaved.flatMap((p) => p.lines).map((line) => line.runs.map((run) => run[2]).join('')).join('\n');
      expect(raw).toContain('https://os.edu/');
      expect(raw).toContain('公开网页直连');

      const again = await service.add({ url: 'https://os.edu/' });
      expect(again.libraryBookId).toBe(first.libraryBookId);
      expect(await shelf.listBooks()).toHaveLength(1);
    } finally {
      shelf.dispose();
    }
  });

  it('指南匹配与 TextbookService 联网确认门：未确认不调用搜索，同一 query 结果缓存', async () => {
    expect(coursesFor('CS144', 'zh')[0]?.title).toContain('CS144');
    expect(coursesFor('javascript', 'zh').join()).not.toContain('Java');
    expect(siteOfCourse('操作系统/MIT6.S081', 'zh')?.url).toContain('pdos.csail.mit.edu');
    expect(siteOfCourse('没有这门', 'zh')).toBeUndefined();

    const search = vi.fn(async () => ({ sources: [{ url: 'file:///private' }] }));
    const tb = new TextbookService({ search });
    const course: Course = {
      v: 1, sessionId: 'demo', createdAt: '2026-12-31T00:00:00.000Z', topic: '拓扑学，李某 my-private.pdf',
      kind: 'long', locale: 'zh', rounds: [], lastLesson: 0,
    } as Course;
    const selection = tb.recommendLocal(course);
    const ready: Course = { ...course, textbooks: selection };
    const preview = tb.previewOnline(ready);
    expect(preview?.query).toBe('Mathematics topology undergraduate 中文 教材');
    const before = await tb.onlineResult(ready, false, live());
    expect(before.status).toBe('unconfirmed');
    expect(search).not.toHaveBeenCalled();

    const [a, b] = await Promise.all([
      tb.onlineResult(ready, true, live()),
      tb.onlineResult(ready, true, live()),
    ]);
    expect(a.query).toBe(preview?.query);
    expect(b.status).toBe('empty');
    await tb.onlineResult(ready, true, live());
    expect(search).toHaveBeenCalledTimes(1);
  });
});
