import { setRequestUrlHandler } from '@test/obsidian/mock';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { asCourseId, asRunId } from '@/contracts/ids';
import { executeToolToMcp } from '@/contracts/tools';
import { glanceOf, type PictureHttpResponse, WikimediaPictureLibrary } from '@/core/lecture/pictures';
import { fitOf, isStock, mentions, nameOf, plain, sizeOf, unfit } from '@/core/lecture/pictures-fit';
import { PAID_PER_LESSON, PICK } from '@/core/model/lecture/types';
import { createPictureTool, hasLooked } from '@/core/tools/lecture/pictures';

afterEach(() => setRequestUrlHandler(null));

const reply = (data: Uint8Array = new Uint8Array(), status = 200, headers: Record<string, string> = {}): PictureHttpResponse => ({
  status,
  headers,
  arrayBuffer: new Uint8Array(data).buffer,
});
const json = (value: unknown) => reply(new TextEncoder().encode(JSON.stringify(value)));
const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(64, 7)]);
/** 只有文件头的 PNG，写着多宽多高。 */
const png = (width: number, height: number, mark = 0): Buffer => {
  const out = Buffer.alloc(40, mark);
  out.write('\x89PNG\r\n\x1a\n', 0, 'latin1');
  out.writeUInt32BE(width, 16);
  out.writeUInt32BE(height, 20);
  return out;
};
const thumb = (name: string): string =>
  `https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/${encodeURIComponent(name)}/960px-${encodeURIComponent(name)}`;
const file = (
  name: string,
  { license = 'CC BY-SA 4.0', about = 'A thing', artist = '<a href="//x">Ann</a>', url = thumb(name), width = 960, height = 640 } = {},
) => ({
  title: `File:${name}`,
  imageinfo: [
    {
      thumburl: url,
      thumbwidth: width,
      thumbheight: height,
      descriptionurl: `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(name)}`,
      extmetadata: { LicenseShortName: { value: license }, Artist: { value: artist }, ImageDescription: { value: about } },
    },
  ],
});
const pages = (...list: object[]) =>
  json({ query: { pages: Object.fromEntries(list.map((page, index) => [index, { index, ...page }])) } });
const inArticle = (...list: [string, string?][]) =>
  json({
    items: list.map(([title, caption]) => ({
      title: `File:${title}`,
      type: 'image',
      ...(caption ? { caption: { html: caption } } : {}),
    })),
  });
interface Net {
  articles?: () => PictureHttpResponse;
  listed?: (title: string) => PictureHttpResponse;
  details?: () => PictureHttpResponse;
  files?: () => PictureHttpResponse;
  bytes?: (url: string) => PictureHttpResponse | Promise<PictureHttpResponse>;
}
function pictures({
  articles = () => pages(),
  listed = () => inArticle(),
  details = () => pages(),
  files = () => pages(),
  bytes = () => reply(JPEG),
}: Net) {
  let time = 0;
  const waits: number[] = [];
  const send = vi.fn(async (input: { url: string; method: string; throw: boolean }) => {
    const url = new URL(input.url);
    if (url.pathname.includes('/media-list/')) return listed(decodeURIComponent(url.pathname.split('/').at(-1)!));
    if (url.hostname === 'en.wikipedia.org') return articles();
    if (url.hostname === 'commons.wikimedia.org') return url.searchParams.has('titles') ? details() : files();
    return bytes(input.url);
  });
  setRequestUrlHandler((input) => send(input as Parameters<typeof send>[0]));
  return {
    send,
    waits,
    pass: (ms: number) => {
      time += ms;
    },
    it: new WikimediaPictureLibrary({
      now: () => time,
      wait: async (ms) => {
        waits.push(ms);
        time += ms;
      },
    }),
  };
}
const VORTEX: Net = {
  articles: () => pages({ title: 'Kármán vortex street', pageimage: 'Vortex.jpg', description: 'Swirling vortices' }),
  listed: () =>
    inArticle(
      ['Vortex.jpg', 'Vortices behind an <b>island</b>, seen from space'],
      ['Theodore.jpg', 'Portrait of the engineer'],
      ['Stream lines.svg', 'Vortex shedding behind a cylinder, drawn step by step'],
      ['Icon.svg'],
    ),
  details: () => pages(file('Vortex.jpg'), file('Theodore.jpg'), file('Stream lines.svg'), file('Extra.jpg')),
};
const SEE = 'vortices leaving an island on alternate sides, which is what shakes a chimney';

describe('找图：维基百科', () => {
  it('讲这件事的词条里配的图，连图注一起拿来；示意图也要；切题的排前面，没写图注的装饰不要', async () => {
    const { it: found, send } = pictures(VORTEX);
    const got = await found.search('Kármán vortex street photo', SEE);
    expect(got.map(({ title }) => title)).toEqual(['Vortex', 'Stream lines']);
    expect(got[0]).toMatchObject({ by: 'Ann', license: 'CC BY-SA 4.0', about: 'Vortices behind an island, seen from space — A thing' });
    expect(got[0]!.pick).toMatch(PICK);
    expect(new URL(String(send.mock.calls[0]![0].url)).searchParams.get('gsrsearch')).toBe('Kármán vortex street');
    for (const [{ url, method, throw: shouldThrow }] of send.mock.calls) {
      expect(String(url)).toMatch(/^https:\/\/(en\.wikipedia|commons\.wikimedia)\.org\//);
      expect(method).toBe('GET');
      expect(shouldThrow).toBe(false);
      expect(decodeURIComponent(url)).not.toContain('chimney');
    }
  });
  it('词条里的够挑就不去图库；同样的话再搜不重复问', async () => {
    const names = ['Cat A.jpg', 'Cat B.jpg', 'Cat C.jpg', 'Cat D.jpg'];
    const { it: found, send } = pictures({
      articles: () => pages({ title: 'Cat', pageimage: names[0] }),
      listed: () => inArticle(...names.map((name): [string, string] => [name, `The cat ${name}`])),
      details: () => pages(...names.map((name) => file(name))),
    });
    expect(await found.search('cats')).toHaveLength(4);
    expect(send).toHaveBeenCalledTimes(3);
    expect(await found.search('Cats')).toHaveLength(4);
    expect(send).toHaveBeenCalledTimes(3);
  });
  it('不够挑：看第二篇词条，再去图库里找，照片和画的都要；同名的唱片、电影不算', async () => {
    const asked: string[] = [];
    const { it: found, send } = pictures({
      articles: () =>
        pages({ title: 'Resonance (album)', pageimage: 'Cover.jpg' }, { title: 'Mechanical resonance' }, { title: 'Resonance' }),
      listed: (title) => {
        asked.push(title);
        return inArticle();
      },
      files: () => pages(file('Resonance rings.jpg')),
    });
    expect((await found.search('mechanical resonance')).map(({ title }) => title)).toEqual(['Resonance rings']);
    expect(asked).toEqual(['Mechanical_resonance', 'Resonance']);
    expect(new URL(String(send.mock.calls.at(-1)![0].url)).searchParams.get('gsrsearch')).toBe(
      'mechanical resonance filetype:bitmap|drawing',
    );
  });
  it.each([
    ['close-up photo of a honey bee', 'honey bee'],
    ['Real Madrid stadium', 'Real Madrid stadium'],
    ['labelled diagram of the heart', 'heart'],
    ['photograph', 'photograph'],
    ["Hubble's deep field", "Hubble's deep field"],
  ])('只搜东西的名字：%s → %s', (asked, name) => {
    expect(nameOf(asked)).toBe(name);
  });
  it('词尾不同也认得出是同一样东西；说到要看见的那一点，更切题', () => {
    expect(mentions('Mitochondrion of a cell', 'mitochondria')).toBe(true);
    expect(mentions('Red blood cell', 'red blood cells')).toBe(true);
    expect(mentions('Tactile corpuscle in skin', 'snowflake')).toBe(false);
    expect(fitOf('One slit closed, then both slits open', 'double slit', 'more fringes when both slits are open')).toBeGreaterThan(
      fitOf('A double slit made in a lab', 'double slit', 'more fringes when both slits are open'),
    );
  });
  it.each([
    ['不能转发的授权', { license: 'CC BY-NC 4.0' }],
    ['说不清的授权', { license: 'Fair use' }],
    ['没写授权', { license: '' }],
    ['别的网站的图', { url: 'https://example.com/a.jpg' }],
    ['不是加密连接', { url: 'http://upload.wikimedia.org/a.jpg' }],
    ['装成维基的网站', { url: 'https://upload.wikimedia.org.example.com/a.jpg' }],
    ['太小', { width: 120 }],
    ['不适合课堂', { about: 'A nude figure' }],
    ['网站的标志', { about: 'Logo of the society' }],
  ])('不要：%s', async (_name, bad) => {
    const { it: found } = pictures({ files: () => pages(file('Bad.jpg', bad), file('Good.jpg')) });
    expect((await found.search('thing')).map(({ title }) => title)).toEqual(['Good']);
  });
  it('自己数着次数：一分钟快满了就不再问，请导师过会儿再找；过了一分钟又能找', async () => {
    const { it: found, send, pass, waits } = pictures({ files: () => pages(file('A.jpg')) });
    for (const name of ['aa', 'bb', 'cc', 'dd']) await found.search(name);
    // 没有词条时一次问两回
    expect(send).toHaveBeenCalledTimes(8);
    expect(await found.search('ee').catch((error: { code: string }) => error.code)).toBe('busy');
    expect(send.mock.calls.length).toBeLessThanOrEqual(9);
    expect(waits).toEqual([]);
    pass(61_000);
    expect(await found.search('ff')).toHaveLength(1);
  });
  it('对方说太快了：照它说的等；等得太久就先不找', async () => {
    let calls = 0;
    const slow = pictures({
      articles: () => ((calls += 1) === 1 ? reply(undefined, 429, { 'Retry-After': '5' }) : pages()),
      files: () => pages(file('A.jpg')),
    });
    expect(await slow.it.search('thing')).toHaveLength(1);
    expect(slow.waits).toEqual([5000]);
    const long = pictures({ articles: () => reply(undefined, 429, { 'retry-after': '40' }) });
    await expect(long.it.search('thing')).rejects.toMatchObject({ code: 'busy' });
  });
  it('图库说「太忙」时状态写着成功，不能当成没找到；连不上就歇一会儿，歇完再试', async () => {
    const busy = pictures({ articles: () => pages(), files: () => json({ error: { code: 'cirrussearch-too-busy-error' } }) });
    await expect(busy.it.search('thing')).rejects.toMatchObject({ code: 'unreachable' });
    const down = pictures({
      articles: () => {
        throw new Error('offline');
      },
      files: () => {
        throw new Error('offline');
      },
    });
    await expect(down.it.search('thing')).rejects.toMatchObject({ code: 'unreachable' });
    const asked = down.send.mock.calls.length;
    await expect(down.it.search('thing')).rejects.toMatchObject({ code: 'unreachable' });
    expect(down.send).toHaveBeenCalledTimes(asked);
    down.pass(3 * 60_000);
    await expect(down.it.search('thing')).rejects.toMatchObject({ code: 'unreachable' });
    expect(down.send.mock.calls.length).toBeGreaterThan(asked);
  });
});

describe('Obsidian picture requests and MCP previews', () => {
  const context = () => ({ courseId: asCourseId('course1'), runId: asRunId('run1'), signal: new AbortController().signal });
  const query = { query: 'Kármán vortex street', see: SEE };
  it('requires a teaching purpose and keeps the default search free', async () => {
    const { it: library, send } = pictures(VORTEX);
    const tool = createPictureTool(library);
    expect((await executeToolToMcp(tool, { query: 'vortex' }, context())).isError).toBe(true);
    expect((await executeToolToMcp(tool, { ...query, web: true }, context())).structuredContent).toMatchObject({ ok: false });
    expect(send).not.toHaveBeenCalled();
    const out = await executeToolToMcp(tool, query, context());
    expect(out.structuredContent?.note).toContain('cannot see');
    expect(out.content.map((item) => item.type)).toEqual(['text']);
    expect(send.mock.calls.every(([input]) => !input.url.includes('upload.wikimedia.org'))).toBe(true);
  });

  it('labels visual previews, caps concurrent downloads, honors retry delays and reuses previews when a download fails', async () => {
    let active = 0,
      peak = 0,
      attempts = 0;
    const {
      it: library,
      waits,
      send,
    } = pictures({
      ...VORTEX,
      bytes: async (url) => {
        active++;
        peak = Math.max(peak, active);
        await new Promise((resolve) => setTimeout(resolve, 1));
        active--;
        if (url.includes('/960px-')) return reply(JPEG, 200, { 'Content-Length': '9999999' });
        if (attempts++ === 0) return reply(undefined, 503, { 'Retry-After': '1' });
        return reply(JPEG);
      },
    });
    const tool = createPictureTool(library, undefined, () => true);
    const out = await executeToolToMcp(tool, query, context());
    expect(out.content.map(({ type }) => type)).toEqual(['text', 'text', 'image', 'text', 'image']);
    const [first] = await library.search(query.query, query.see);
    const pick = first!.pick;
    expect(out.content[1]).toEqual({ type: 'text', text: `${pick}:` });
    expect(out.content[2]).toMatchObject({ mimeType: 'image/jpeg', data: JPEG.toString('base64') });
    expect(hasLooked(library, context(), pick)).toBe(true);
    expect(hasLooked(library, { ...context(), runId: asRunId('run2') }, pick)).toBe(false);
    expect(await library.keep([pick, pick])).toEqual(new Map());
    expect(await library.read(pick)).toMatchObject({ src: `data:image/jpeg;base64,${JPEG.toString('base64')}` });
    expect(waits).toEqual([1000]);
    expect(peak).toBe(2);
    expect(send.mock.calls.filter(([r]) => r.url.includes('/960px-'))).toHaveLength(1);
  });

  it('tries the smaller thumbnail when the original is oversized, and rejects malformed bytes', async () => {
    const { it: library, send } = pictures({
      files: () => pages(file('Wave.gif')),
      bytes: (url) =>
        url.includes('/960px-') ? reply(new Uint8Array(3 * 1024 * 1024 + 1)) : reply(new TextEncoder().encode('GIF89a......')),
    });
    const { pick, url } = (await library.search('wave'))[0]!;
    expect(await library.keep([pick])).toEqual(new Map());
    expect(send.mock.calls.at(-1)![0].url).toBe(glanceOf(url));
    expect((await library.read(pick))?.src).toContain('image/gif');
    const invalid = pictures({ files: () => pages(file('bad.png')), bytes: () => reply(new TextEncoder().encode('<svg/>')) });
    const bad = (await invalid.it.search('bad'))[0]!.pick;
    expect((await invalid.it.keep([bad])).get(bad)).toContain('could not be downloaded');
    expect(await invalid.it.read(bad)).toBeUndefined();
  });

  it('cancels an outstanding request, ignores late responses and does not poison the next lookup', async () => {
    const library = new WikimediaPictureLibrary();
    const aborted = new AbortController();
    let complete!: (value: PictureHttpResponse) => void;
    const send = vi.fn(
      () =>
        new Promise<PictureHttpResponse>((resolve) => {
          complete = resolve;
        }),
    );
    setRequestUrlHandler(send);
    const pending = library.search('wave', '', aborted.signal);
    await vi.waitFor(() => expect(send).toHaveBeenCalledTimes(1));
    aborted.abort();
    await expect(pending).rejects.toMatchObject({ code: 'cancelled' });
    complete(pages(file('late.png')));
    setRequestUrlHandler(async () => pages());
    expect(await library.search('wave')).toEqual([]);
    expect(send).toHaveBeenCalledTimes(1);
  });

  it('drops timed-out metadata and reports unavailable sources without hanging', async () => {
    const timeout = vi.spyOn(AbortSignal, 'timeout').mockImplementation(() => AbortSignal.abort());
    const library = new WikimediaPictureLibrary();
    setRequestUrlHandler(() => new Promise<never>(() => undefined));
    await expect(library.search('wave')).rejects.toMatchObject({ code: 'unreachable' });
    expect(timeout).toHaveBeenCalledWith(8000);
  });

  it('keeps the paid fallback opt-in, checks actual dimensions, and charges a cached search only once', async () => {
    const spent = new Map<string, number>();
    const images = vi.fn(async () => [
      { title: 'Wave', about: '', site: 'stock', page: 'https://freepik.com/image', urls: ['https://img.example.com/stock'] },
      {
        title: 'Wave',
        about: 'Water waves',
        site: 'school',
        page: 'https://example.edu/wave',
        urls: ['https://example.edu/small', 'https://example.edu/large'],
      },
    ]);
    const bytes = vi.fn(async (url: string) => (url.endsWith('small') ? png(32, 48) : png(640, 480)));
    const library = new WikimediaPictureLibrary({ web: { images, bytes, spent } });
    const results = await library.searchWeb('wave', 'l1');
    expect(results).toHaveLength(1);
    const { pick } = results[0]!;
    expect(pick).toMatch(/-640x480$/);
    expect(bytes).toHaveBeenCalledTimes(2);
    expect((await library.searchWeb('Wave', 'l1'))[0]?.pick).toEqual(pick);
    expect(images).toHaveBeenCalledTimes(1);
    expect(library.left('l1')).toBe(PAID_PER_LESSON - 1);
    expect(library.left('l2')).toBe(PAID_PER_LESSON);
    expect(await library.keep([pick])).toEqual(new Map());
    expect(await library.read(pick)).toMatchObject({ site: 'school', license: '' });
    spent.set('l1', PAID_PER_LESSON);
    await expect(library.searchWeb('rain', 'l1')).rejects.toMatchObject({ code: 'spent' });
  });

  it('recognizes bounded headers, stock sites and irrelevant site decorations', () => {
    expect(sizeOf(png(640, 480))).toEqual({ width: 640, height: 480 });
    expect(sizeOf(Buffer.from('GIF89a\x10\x00\x20\x00..', 'latin1'))).toEqual({ width: 16, height: 32 });
    expect(sizeOf(JPEG)).toBeUndefined();
    expect(sizeOf(Buffer.from('RIFF0000WEBP'))).toBeUndefined();
    expect(isStock('https://img.freepik.com/x')).toBe(true);
    expect(unfit('Company logo')).toBe(true);
    expect(unfit('Logarithm table')).toBe(false);
    expect(plain('<p>Many <b>cells</b> &amp; plasma</p>', 40)).toBe('Many cells & plasma');
  });
});
