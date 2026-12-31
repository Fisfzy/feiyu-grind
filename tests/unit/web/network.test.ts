import { setRequestUrlHandler } from '@test/obsidian/mock';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { SECRET_STORAGE_KEYS } from '@/contracts/settings';
import { createDeepSeekWeb, DeepSeekError } from '@/core/web/deepseek';
import { LIMIT, probe } from '@/core/web/public-web';
import { requestUrlSend } from '@/core/web/request';

const SECRET = 'sk-secret-key-never-leak-123456';
const utf8 = (text: string): ArrayBuffer => Uint8Array.from(new TextEncoder().encode(text)).buffer;

afterEach(() => {
  setRequestUrlHandler(null);
  vi.unstubAllGlobals();
});

describe('Obsidian requestUrl 网络层', () => {
  it('probe 默认走 requestUrl：统一 GET、不带凭据头、解码中文编码，绝不调用原生 fetch', async () => {
    const nativeFetch = vi.fn(() => {
      throw new Error('native fetch forbidden');
    });
    vi.stubGlobal('fetch', nativeFetch);
    const requests: Record<string, unknown>[] = [];
    const gbk = Buffer.concat([Buffer.from('<meta charset="gb2312"><p>'), Buffer.from([0xd6, 0xd0, 0xce, 0xc4])]);
    setRequestUrlHandler(async (req) => {
      requests.push(req as Record<string, unknown>);
      return { status: 200, headers: { 'content-type': 'text/html; charset=gbk', 'content-length': String(gbk.length) }, arrayBuffer: Uint8Array.from(gbk).buffer, text: '', json: null };
    });

    const got = await probe('https://course.example.edu/syllabus', { resolve: async () => ['93.184.216.34'] });
    expect(got.text).toContain('中文');
    expect(got.bytes).toBe(gbk.length);
    expect(requests).toHaveLength(1);
    expect(requests[0]).toMatchObject({ url: 'https://course.example.edu/syllabus', method: 'GET', throw: false });
    expect(JSON.stringify(requests[0]).toLowerCase()).not.toContain('cookie');
    expect(nativeFetch).not.toHaveBeenCalled();
  });

  it('requestUrl 默认下载超过 1 MiB 拒绝，断网错误原样拒绝且不泄露敏感头', async () => {
    setRequestUrlHandler(async () => ({
      status: 200,
      headers: { 'content-type': 'text/html' },
      arrayBuffer: new ArrayBuffer(LIMIT + 1),
      text: 'x',
      json: null,
    }));
    await expect(probe('https://course.example.edu/', { resolve: async () => ['93.184.216.34'] })).rejects.toThrow(/size|large/);

    setRequestUrlHandler(async () => {
      throw new Error('net::ERR_INTERNET_DISCONNECTED');
    });
    await expect(requestUrlSend({ url: 'https://course.example.edu/', method: 'GET', timeoutMs: 500, signal: new AbortController().signal })).rejects.toThrow('ERR_INTERNET_DISCONNECTED');
  });

  it('requestUrl 永不返回时按超时信号拒绝，不悬挂', async () => {
    setRequestUrlHandler(() => new Promise(() => undefined));
    const started = Date.now();
    await expect(requestUrlSend({ url: 'https://course.example.edu/', method: 'GET', timeoutMs: 25, signal: new AbortController().signal })).rejects.toThrow('cancelled');
    expect(Date.now() - started).toBeLessThan(2000);
  });
});

describe('DeepSeek 付费搜索与抓取客户端', () => {
  function setup(initialKey: string | null = SECRET) {
    let currentKey = initialKey;
    const storage = {
      getSecret(id: string): string | null {
        return id === SECRET_STORAGE_KEYS.deepseekApiKey ? currentKey : null;
      },
    };
    return {
      storage,
      setKey: (next: string | null) => {
        currentKey = next;
      },
    };
  }

  it('没有 SecretStorage Key 时 ready=false 且 search/read 一个请求都不发', async () => {
    const send = vi.fn();
    const env = setup(null);
    const web = createDeepSeekWeb({ secretStorage: env.storage, send });
    expect(await web.ready()).toBe(false);
    await expect(web.search('操作系统', new AbortController().signal)).rejects.toMatchObject({ code: 'no-key' });
    await expect(web.read('https://os.edu/', new AbortController().signal)).rejects.toMatchObject({ code: 'no-key' });
    expect(send).not.toHaveBeenCalled();
  });

  it('search 与 read 都走 requestUrl 发往固定 api.deepseek.com，只带 query/url 字段并解析正文', async () => {
    const calls: { url: string; method?: string; headers?: Record<string, string>; body?: string; contentType?: string }[] = [];
    setRequestUrlHandler(async (raw) => {
      const req = raw as (typeof calls)[number];
      calls.push(req);
      const isSearch = req.url.endsWith('/v1/tools/search');
      const payload = isSearch
        ? {
            results: [
              { title: ' 操作系统公开课 ', url: 'https://os.edu/', snippet: ' 一门课 ', summary: '', content: '正文', date: '2025-02-01T00:00:00', extra: 'ignored' },
              { title: 'FTP', url: 'ftp://bad.example/', snippet: '', summary: '', content: '', date: null },
            ],
          }
        : { title: ' 抓取标题 ', content: '# 正文\n内容' };
      return { status: 200, headers: { 'content-type': 'application/json' }, arrayBuffer: utf8(JSON.stringify(payload)), text: JSON.stringify(payload), json: payload };
    });
    const web = createDeepSeekWeb({ secretStorage: setup().storage });
    expect(await web.ready()).toBe(true);
    const hits = await web.search('操作系统 课程 大纲 讲义', new AbortController().signal);
    const page = await web.read('https://os.edu/', new AbortController().signal);

    expect(hits).toEqual([{ title: '操作系统公开课', url: 'https://os.edu/', about: '一门课', text: '正文', date: '2025-02-01T00:00:00' }]);
    expect(page).toEqual({ title: '抓取标题', text: '# 正文\n内容' });
    expect(calls.map((c) => c.url)).toEqual(['https://api.deepseek.com/v1/tools/search', 'https://api.deepseek.com/v1/tools/fetch']);
    expect(JSON.parse(calls[0]!.body!)).toEqual({ type: 'text', query: '操作系统 课程 大纲 讲义', count: 10, need_content: true });
    expect(JSON.parse(calls[1]!.body!)).toEqual({ url: 'https://os.edu/' });
    expect(calls[0]!.headers?.authorization).toBe(`Bearer ${SECRET}`);
    expect(calls[0]!.contentType).toBe('application/json');
    expect(JSON.stringify(calls[0])).not.toContain('ori_question');
  });

  it('状态码映射为固定错误码，错误消息和堆栈不含 Key 或服务端回显的 Key；401 不自动重试', async () => {
    const nativeFetch = vi.fn();
    vi.stubGlobal('fetch', nativeFetch);
    const cases: [number, string][] = [
      [401, 'no-key'], [402, 'no-balance'], [429, 'busy'], [503, 'busy'],
      [400, 'refused'], [403, 'refused'], [404, 'refused'], [500, 'failed'],
    ];
    for (const [status, code] of cases) {
      let count = 0;
      setRequestUrlHandler(async () => {
        count += 1;
        const body = `{"error":{"message":"bad key ${SECRET}"}}`;
        return { status, headers: {}, arrayBuffer: utf8(body), text: body, json: null };
      });
      const web = createDeepSeekWeb({ secretStorage: setup().storage });
      const caught = await web.search('test query', new AbortController().signal).catch((e: unknown) => e);
      expect(caught).toBeInstanceOf(DeepSeekError);
      expect((caught as DeepSeekError).code).toBe(code);
      expect(String((caught as Error).message)).not.toContain(SECRET);
      expect(String((caught as Error).stack)).not.toContain(SECRET);
      expect(JSON.stringify(caught)).not.toContain(SECRET);
      expect(count).toBe(1);
    }
    expect(nativeFetch).not.toHaveBeenCalled();
  });

  it('密钥每次调用从 SecretStorage 现读（不缓存），坏 JSON 与超过 12 MiB 响应判为 failed', async () => {
    const seenAuth: string[] = [];
    let mode: 'ok' | 'bad' | 'huge' = 'bad';
    setRequestUrlHandler(async (raw) => {
      const req = raw as { headers: Record<string, string> };
      seenAuth.push(req.headers.authorization ?? '');
      const payload = mode === 'ok' ? JSON.stringify({ title: 't', content: 'c'.repeat(500) }) : mode === 'bad' ? '<html>bad</html>' : '';
      const bytes = mode === 'huge' ? new Uint8Array(12 * 1024 * 1024 + 1) : Uint8Array.from(new TextEncoder().encode(payload));
      return { status: 200, headers: {}, arrayBuffer: bytes.buffer, text: payload, json: null };
    });
    const env = setup('sk-first');
    const web = createDeepSeekWeb({ secretStorage: env.storage });
    await expect(web.read('https://os.edu/', new AbortController().signal)).rejects.toMatchObject({ code: 'failed' });
    env.setKey('sk-second');
    mode = 'ok';
    await expect(web.read('https://os.edu/', new AbortController().signal)).resolves.toMatchObject({ title: 't' });
    expect(seenAuth).toEqual(['Bearer sk-first', 'Bearer sk-second']);
    mode = 'huge';
    await expect(web.read('https://os.edu/', new AbortController().signal)).rejects.toMatchObject({ code: 'failed' });
  });
});
