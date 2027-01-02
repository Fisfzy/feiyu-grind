import { describe, expect, it, vi } from 'vitest';

import type { LibraryBook } from '@/core/library/types';
import type { DeepSeekWeb, Hit, RawSend } from '@/core/web';
import { booksFor, bring, bytesAt, createDeepSeekWeb, DeepSeekError, gather, queriesOf, requestUrlLoad, WebCourseService } from '@/core/web';

const syllabus: Hit = { title: 'Syllabus', url: 'https://math.example.edu/syllabus', text: '', about: 'Topics' };
const paper: Hit = { title: 'Past paper', url: 'https://math.example.edu/final_2025.PDF?download=1', text: '', about: 'Questions' };
const page: Hit = { ...paper, url: 'https://math.example.edu/papers' };
const pdf = Buffer.from('%PDF-1.7 example');
const book: LibraryBook = {
  v: 1, id: 'b1234567890', kind: 'pdf', name: 'Final', pages: 12, tall: 1.41, blank: [], chapters: [],
  addedAt: '2026-01-01', contentHash: '', sourceKind: 'file', origins: [], links: [], tags: [], picks: [[1, 12]],
};
const input = { words: '  Algebra  exam ', locale: 'en' as const };
const confirmed = { confirmed: true };
const deepseek = (search: DeepSeekWeb['search']): DeepSeekWeb => ({
  ready: async () => true, search, read: vi.fn(),
});

describe('review materials', () => {
  it('quotes both exact searches for the given exam and previews local textbook links without searching', async () => {
    const search = vi.fn();
    const service = new WebCourseService({ deepseek: deepseek(search) });
    const offer = await service.materialOffers(input.words, 'en');
    expect(offer.queries).toEqual(['Algebra exam syllabus topics', 'Algebra exam past paper pdf']);
    expect(queriesOf('浙江大学   数据结构 期中', 'zh').map(q => q.query))
      .toEqual(['浙江大学 数据结构 期中 考试大纲 考核范围', '浙江大学 数据结构 期中 往年试卷 pdf']);
    expect(booksFor('高等数学', 'zh').length).toBeGreaterThan(0);
    expect((await service.materialOffers('x', 'zh')).queries).toEqual([]);
    await expect(service.searchMaterialsPaid(input)).rejects.toMatchObject({ code: 'confirmation-required' });
    await expect(service.searchMaterialsPaid({ ...input, words: ' ' }, confirmed)).rejects.toMatchObject({ code: 'invalid-input' });
    expect(search).not.toHaveBeenCalled();
  });

  it('filters restricted hosts, deduplicates links and confines the model to indexed results', async () => {
    const search = vi.fn(async (query: string) => query.includes('syllabus')
      ? [syllabus, { ...syllabus, url: 'https://wenku.baidu.com/read' }, { ...syllabus, url: 'file:///example' }]
      : [page, paper, syllabus]);
    const ask = vi.fn(async () => JSON.stringify({ picks: [
      { n: 2, kind: 'exam', why: 'PDF', url: 'https://invented.example' }, { n: 2, kind: 'exam' },
      { n: 999, kind: 'syllabus' }, { n: 1, kind: 'syllabus' },
    ] }));
    const service = new WebCourseService({ deepseek: deepseek(search), ask });
    const result = await service.searchMaterialsPaid(input, confirmed);
    expect(result.picked).toBe(true);
    expect(result.hits.map(hit => [hit.as, hit.url])).toEqual([['syllabus', syllabus.url], ['exam', paper.url]]);
    expect(result.hits[1]).toMatchObject({ file: true, title: 'Past paper (final 2025)', about: 'PDF' });
    expect(ask).toHaveBeenCalledWith(expect.any(String), expect.not.stringContaining('wenku'), expect.any(AbortSignal));
    expect(await service.searchMaterialsPaid(input, confirmed)).toEqual(result);
    expect(search).toHaveBeenCalledTimes(2);
    expect(ask).toHaveBeenCalledTimes(1);
  });

  it('uses only the chosen chat model over the same transport and strips search fragments', async () => {
    const send = vi.fn<RawSend>(async request => {
      const result = request.url.endsWith('/search')
        ? { results: [{ title: paper.title, url: paper.url + '#23' }] }
        : { choices: [{ message: { content: '{"picks":[{"n":1,"kind":"exam"}]}' } }] };
      return { status: 200, headers: {}, bytes: new TextEncoder().encode(JSON.stringify(result)) };
    });
    const service = new WebCourseService({ deepseek: createDeepSeekWeb({
      getApiKey: () => 'demo-key-123', send, materialsModel: () => 'chosen-model',
    }) });
    const offer = await service.materialOffers(input.words, input.locale);
    expect(send).not.toHaveBeenCalled();
    const result = await service.searchMaterialsPaid(input, confirmed);
    expect(send.mock.calls.slice(0, 2).map(([request]) => JSON.parse(request.body!).query)).toEqual(offer.queries);
    const chat = send.mock.calls[2]![0];
    expect(chat.url).toBe('https://api.deepseek.com/chat/completions');
    expect(JSON.parse(chat.body!)).toMatchObject({ model: 'chosen-model', max_tokens: 4000 });
    expect(chat.body).not.toContain('demo-key-123');
    expect(result.hits).toMatchObject([{ as: 'exam', url: paper.url }]);
  });

  it('falls back on malformed model replies, retries just the missing category and expires the cache', async () => {
    let now = 0;
    const search = vi.fn(async (query: string) => query.includes('syllabus') ? [syllabus] : [page, paper]);
    search.mockRejectedValueOnce(new DeepSeekError('busy'));
    const service = new WebCourseService({ deepseek: deepseek(search), ask: async () => 'bad reply', now: () => now });
    const first = await service.searchMaterialsPaid(input, confirmed);
    expect(first.missed).toEqual(['syllabus']);
    expect(first.picked).toBe(false);
    expect(first.hits.map(hit => hit.url)).toEqual([paper.url, page.url]);
    expect((await service.searchMaterialsPaid(input, confirmed)).missed).toEqual([]);
    expect(search).toHaveBeenCalledTimes(3);
    now += 600_001;
    await service.searchMaterialsPaid(input, confirmed);
    expect(search).toHaveBeenCalledTimes(5);
    await expect(service.addMaterial({ hit: first.hits[0]!.id, as: 'exam' })).rejects.toMatchObject({ code: 'web-link' });
    await expect(gather('math', 'en', { search: async () => { throw new DeepSeekError('busy'); } }))
      .rejects.toMatchObject({ code: 'busy' });
  });

  it('imports a real PDF through the shelf, using the bounded public transport and an explicit exam role', async () => {
    const send = vi.fn<RawSend>(async () => ({ status: 200, headers: {}, bytes: pdf }));
    const download: typeof bytesAt = (url, opts) => bytesAt(url, {
      ...opts, resolve: async () => ['8.8.8.8'], read: requestUrlLoad(send, opts.most, opts.patience),
    });
    const importTextFile = vi.fn(async () => ({ book, skipped: [], existed: false }));
    const service = new WebCourseService({ deepseek: deepseek(async () => [paper]), download, shelf: { importTextFile } });
    const { hits } = await service.searchMaterialsPaid(input, confirmed);
    expect(send).not.toHaveBeenCalled();
    const result = await service.addMaterial({ hit: hits[0]!.id, as: 'exam' });
    expect(result).toMatchObject({ role: 'exam', book, url: paper.url });
    expect(send.mock.calls[0]![0]).toMatchObject({ url: paper.url, method: 'GET', timeoutMs: 45000 });
    expect(send.mock.calls[0]![0].headers).not.toHaveProperty('authorization');
    expect(importTextFile).toHaveBeenCalledWith({ name: 'Past paper (final 2025).pdf', bytes: pdf }, expect.anything());
  });

  it('rejects non-PDF past papers and login pages, and reads a syllabus without following adjacent links', async () => {
    const books = { add: vi.fn(), adopt: vi.fn(async () => book) };
    const signal = new AbortController().signal;
    const download = vi.fn(async () => Buffer.from('<p>Sign in</p>'));
    const read = vi.fn(async (url: string) => ({
      url, text: '<title>Course</title><p>' + 'Selected topics. '.repeat(150) + '</p><a href="/notes">Lecture notes</a>',
    }));
    await expect(bring(books, page, 'exam', signal, { read, download })).rejects.toMatchObject({ code: 'web-pdf' });
    await expect(bring(books, paper, 'exam', signal, { read, download })).rejects.toMatchObject({ code: 'web-pdf' });
    expect(books.add).not.toHaveBeenCalled();
    expect(download).toHaveBeenCalledTimes(1);
    const taken = await bring(books, syllabus, 'syllabus', signal, { read });
    expect(read).toHaveBeenCalledTimes(1);
    expect(books.adopt).toHaveBeenCalledWith(expect.objectContaining({ title: syllabus.title, url: syllabus.url }));
    expect(taken.role).toBeUndefined();
  });
});
