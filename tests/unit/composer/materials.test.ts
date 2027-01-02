import { describe, expect, it, vi } from 'vitest';

import type { Book } from '@/core/model/book/types';
import type { Gathered } from '@/core/web';
import { queriesOf } from '@/core/web/materials';
import { WebCourseService } from '@/core/web/service';
import type { MaterialsService } from '@/views/web';

import { action, deferred, mount, one, press, settle, type } from './helpers';

const paper = { id: '2-0', as: 'exam', title: 'Final', url: 'https://example.edu/final.pdf', about: '2025', file: true } as const;
const examPage = { ...paper, id: '2-1', title: 'Past papers', url: 'https://example.edu/exams', file: false };
const syllabus = { ...examPage, id: '1-0', as: 'syllabus', title: '大纲', url: 'https://example.edu/topics' } as const;
const results: Gathered = { hits: [syllabus, paper, examPage], missed: [], picked: false };
const book: Book = {
  id: 'b1111111111', v: 1, kind: 'pdf', name: 'Exam', pages: 1, tall: 1, chapters: [], blank: [1],
  scan: { all: [1], todo: [1] }, addedAt: '2026-01-01',
};

function setup() {
  const onStart = vi.fn(async () => undefined);
  const searchMaterialsPaid = vi.fn<MaterialsService['searchMaterialsPaid']>(async () => results);
  const addMaterial = vi.fn<MaterialsService['addMaterial']>(async () => ({ book, role: 'exam', url: paper.url }));
  const materialOffers = vi.fn<MaterialsService['materialOffers']>(async (words, locale) => ({
    direct: true, queries: words ? queriesOf(words, locale).map(item => item.query) : [], books: [],
  }));
  const composer = mount({ actions: {
    onStart, materials: { materialOffers, searchMaterialsPaid, addMaterial },
    onRecognizeScan: async () => ({ id: book.id, name: book.name, pages: 1, status: 'ready', kind: 'pdf', role: 'book' }),
  } });
  return { ...composer, onStart, materialOffers, searchMaterialsPaid, addMaterial };
}

describe('review materials in the Home composer', () => {
  it('is review-only, displays exactly two queries and a price and requires a click for each paid search', async () => {
    const { el, store, materialOffers, searchMaterialsPaid, onStart } = setup();
    for (const kind of ['short', 'long', 'paper'] as const) {
      store.chooseKind(kind);
      expect(el.querySelector('[data-dt2-action="find-open"]')).toBeNull();
    }
    store.setTopic('高等数学');
    store.chooseKind('review');
    expect(materialOffers).not.toHaveBeenCalled();
    expect(action(el, 'find-open').textContent).toContain('找考纲和往年卷');
    action(el, 'find-open').click();
    await settle();
    const input = one<HTMLInputElement>(el, '[data-dt2-input="find"]');
    expect(input.value).toBe('高等数学');
    type('数学 期末', input);
    expect(el.querySelector('[data-dt2-cost]')).toBeNull();
    await settle();
    expect(press(input, { key: 'Enter' }).defaultPrevented).toBe(true);
    expect(onStart).not.toHaveBeenCalled();
    expect(searchMaterialsPaid).not.toHaveBeenCalled();
    expect(one(el, '[data-dt2-cost]').textContent).toContain('0.01 元');
    expect([...el.querySelectorAll('[data-dt2-cost] bdi')].map(node => node.textContent))
      .toEqual(['数学 期末 考试大纲 考核范围', '数学 期末 往年试卷 pdf']);
    action(el, 'find-search').click();
    await settle();
    expect(searchMaterialsPaid).toHaveBeenCalledExactlyOnceWith({ words: '数学 期末', locale: 'zh' }, { confirmed: true });
    expect(action(el, 'find-search').disabled).toBe(true);
    expect(el.querySelectorAll('[data-dt2-found]')).toHaveLength(2);
    store.chooseKind('long');
    expect(el.querySelector('[data-dt2-find-panel]')).toBeNull();
    store.chooseKind('review');
    expect(el.querySelectorAll('[data-dt2-found]')).toHaveLength(2);
    expect(searchMaterialsPaid).toHaveBeenCalledTimes(1);
  });

  it('links web-only papers, imports only the checked PDF and keeps its role and origin after OCR', async () => {
    const { el, store, addMaterial, onStart } = setup();
    store.chooseKind('review');
    action(el, 'find-open').click();
    type('浙江大学 数据结构', one(el, '[data-dt2-input="find"]'));
    await settle();
    action(el, 'find-search').click();
    await settle();
    expect(el.querySelectorAll('[data-dt2-found] input')).toHaveLength(2);
    const page = one<HTMLAnchorElement>(el, '[data-dt2-found="exam"] li:last-child a');
    expect(page.href).toBe(examPage.url);
    expect(page.rel).toContain('noopener');
    expect(page.closest('li')?.querySelector('input')).toBeNull();
    expect(action(el, 'find-add').disabled).toBe(true);
    expect(addMaterial).not.toHaveBeenCalled();
    one<HTMLInputElement>(el, '[data-dt2-find="2-0"]').click();
    expect(action(el, 'find-add').textContent).toContain('1 份');
    action(el, 'find-add').click();
    expect(store.getSnapshot().tray).toBe('wait');
    await settle();
    expect(addMaterial).toHaveBeenCalledExactlyOnceWith({ hit: '2-0', as: 'exam' }, { signal: expect.any(AbortSignal) });
    expect(store.getSnapshot().draft.topic).toBe('浙江大学 数据结构');
    expect(store.getSnapshot().books).toMatchObject([{ status: 'scan', role: 'exam' }]);
    action(el, 'read-scan').click();
    await settle();
    expect(store.getSnapshot().books).toMatchObject([{ status: 'ready', role: 'exam', materialUrl: paper.url }]);
    expect(one<HTMLAnchorElement>(el, '.dt2-paper-head a').href).toBe(paper.url);
    expect(onStart).not.toHaveBeenCalled();
    action(el, 'find-open').click();
    expect(one<HTMLInputElement>(el, '[data-dt2-find="2-0"]').disabled).toBe(true);
    expect(action(el, 'find-add').disabled).toBe(true);
  });

  it('takes a checked syllabus through the actual web service and library into the Start payload', async () => {
    const importTextFile = vi.fn(async () => ({
      book: { ...book, id: 'b1234567890', kind: 'text' as const, sourceKind: 'file' as const, contentHash: '',
        tags: [], links: [], origins: [], picks: [] },
      skipped: [], existed: false,
    }));
    const search = vi.fn(async () => [{ ...syllabus, text: 'Syllabus text. '.repeat(150) }]);
    const materials = new WebCourseService({
      deepseek: { ready: async () => true, search, read: vi.fn() },
      read: async () => { throw new Error('offline'); },
      shelf: { importTextFile },
    });
    const onStart = vi.fn(async () => undefined);
    const { el, store } = mount({ kind: 'review', actions: { materials, onStart } });
    store.setTopic('高等数学');
    action(el, 'find-open').click();
    await vi.waitFor(() => expect(el.querySelector('[data-dt2-cost]')).toBeTruthy());
    expect(search).not.toHaveBeenCalled();
    action(el, 'find-search').click();
    await vi.waitFor(() => expect(el.querySelector('[data-dt2-find]')).toBeTruthy());
    expect(search).toHaveBeenCalledTimes(2);
    expect(importTextFile).not.toHaveBeenCalled();
    one<HTMLInputElement>(el, '[data-dt2-find]').click();
    action(el, 'find-add').click();
    await vi.waitFor(() => expect(store.getSnapshot().ready && store.getSnapshot().books.length).toBe(1));
    expect(importTextFile).toHaveBeenCalledTimes(1);
    expect(onStart).not.toHaveBeenCalled();
    action(el, 'start-topic').click();
    expect(onStart).toHaveBeenCalledWith(expect.objectContaining({
      goal: '高等数学', kind: 'review',
      books: [expect.objectContaining({ id: 'b1234567890', kind: 'web', materialUrl: syllabus.url })],
    }));
    await settle();
    expect(store.getSnapshot().books).toEqual([]);
  });

  it('discards stale results when the visible query changes during a search', async () => {
    const { el, store, searchMaterialsPaid } = setup();
    const pending = deferred<Gathered>();
    searchMaterialsPaid.mockReturnValueOnce(pending.promise);
    store.chooseKind('review');
    store.setTopic('数学');
    action(el, 'find-open').click();
    await settle();
    action(el, 'find-search').click();
    type('物理', one(el, '[data-dt2-input="find"]'));
    pending.resolve(results);
    await settle();
    expect(el.querySelector('[data-dt2-found]')).toBeNull();
    expect(one(el, '[data-dt2-cost]').textContent).toContain('物理');
    expect(action(el, 'find-search').disabled).toBe(false);
  });
});
