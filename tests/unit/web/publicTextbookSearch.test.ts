import { deflateSync, gzipSync } from 'node:zlib';

import { setRequestUrlHandler } from '@test/obsidian/mock';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { Course } from '@/core/model/course/types';
import { probe } from '@/core/web/public-web';
import { createPublicTextbookSearch, TextbookService } from '@/core/web/textbook-service';

function response(json: unknown, status = 200) {
  const text = JSON.stringify(json);
  return { status, headers: { 'content-type': 'application/json' }, json, text, arrayBuffer: new TextEncoder().encode(text).buffer };
}

afterEach(() => setRequestUrlHandler(null));

describe('Open Library textbook search', () => {
  it('uses only the fixed preview query and resolves catalog entries after confirmation', async () => {
    const service = new TextbookService();
    const base: Course = {
      v: 1, sessionId: 'demo', createdAt: new Date().toISOString(), topic: '拓扑学 my-private.pdf',
      kind: 'long', locale: 'zh', rounds: [], lastLesson: 0,
    };
    const course = { ...base, textbooks: service.recommendLocal(base) };
    const { signal } = new AbortController();
    const urls: URL[] = [];
    setRequestUrlHandler(async (req) => {
      const url = new URL((req as { url: string }).url);
      urls.push(url);
      if (url.pathname === '/search.json') return response({
        docs: [{ key: '/works/OL123W', title: 'Unverified result' }, { key: 'https://example.org/work' }, { key: '/works/../bad' }],
      });
      if (url.pathname === '/works/OL123W.json') return response({
        key: '/works/OL123W', title: 'Introduction to Topology', authors: [{ author: { key: '/authors/OL456A' } }],
      });
      if (url.pathname === '/authors/OL456A.json') return response({ key: '/authors/OL456A', name: 'Sample Author' });
      throw new Error('Unexpected request');
    });
    expect((await service.onlineResult(course, false, signal)).status).toBe('unconfirmed');
    expect(urls).toHaveLength(0);
    const result = await service.onlineResult(course, true, signal);
    expect(urls[0]?.searchParams.get('q')).toBe(service.previewOnline(course)?.query);
    expect(urls[0]?.searchParams.get('q')).not.toContain('private');
    expect(urls.every((url) => url.origin === 'https://openlibrary.org')).toBe(true);
    expect(result).toMatchObject({
      status: 'done', books: [{ title: 'Introduction to Topology', author: 'Sample Author', access: 'unknown', pdf: null }],
    });
    await service.onlineResult(course, true, signal);
    expect(urls).toHaveLength(3);
  });

  it('ignores invalid work identifiers and supports short IDs', async () => {
    setRequestUrlHandler(async () => response({ docs: [{ key: 'OL10W' }, null, { key: 'OL10W/path' }] }));
    const result = await createPublicTextbookSearch()('algebra', new AbortController().signal);
    expect(result?.sources).toEqual([{ url: 'https://openlibrary.org/works/OL10W' }]);
  });

  it('stops on cancellation, bad HTTP status, invalid data or timeout', async () => {
    const handler = vi.fn(async () => response({}, 503));
    setRequestUrlHandler(handler);
    const search = createPublicTextbookSearch(50);
    expect(await search('algebra', AbortSignal.abort())).toBeUndefined();
    expect(handler).not.toHaveBeenCalled();
    const { signal } = new AbortController();
    expect(await search('algebra', signal)).toBeUndefined();
    setRequestUrlHandler(async () => response({ docs: 'invalid' }));
    expect(await search('algebra', signal)).toBeUndefined();
    setRequestUrlHandler(() => new Promise(() => undefined));
    expect(await search('algebra', signal)).toBeUndefined();
  });
});

describe('Electron responses with retained content encoding', () => {
  it.each(['gzip', 'deflate'])('handles both compressed and already decoded %s', async (encoding) => {
    const body = Buffer.from('<h1>Textbook</h1>');
    const encoded = encoding === 'gzip' ? gzipSync(body) : deflateSync(body);
    for (const data of [body, encoded]) {
      const result = await probe('https://example.org/book', {
        resolve: async () => ['93.184.216.34'], read: async () => ({ status: 200, data, encoding }),
      });
      expect(result.text).toBe(body.toString());
    }
  });
});
