import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';

import { describe, expect, it } from 'vitest';

import { GrindError } from '@/contracts/errors';
import { notesOf, pageOf, renderOfflineHtml, sharedOf } from '@/core/export/html';
import { assertPublicShare } from '@/core/export/html';
import { isSafeDataImage, shareHtmlFileName } from '@/core/export/security';
import type { BookPage } from '@/core/model/book/types';
import type { Jot } from '@/core/model/lecture/jots';
import type { BoardLook, LectureView, Picture, Segment, SharedLesson } from '@/core/model/lecture/types';

const require = createRequire(import.meta.url);

type ScriptWindow = Window & typeof globalThis & {
  __dshGrindReady?: boolean;
  __dshGrindState?: { mode: string; segments?: number; visibleSteps?: number };
};

interface JSDOMInstance {
  readonly window: ScriptWindow;
}

const { JSDOM } = require('jsdom') as {
  JSDOM: new (html: string, options: {
    runScripts: 'dangerously';
    url: string;
    beforeParse?: (win: ScriptWindow) => void;
  }) => JSDOMInstance;
};

const AT = '2026-12-25T00:00:00.000Z';
const PICK = 'p0123456789-960x640';
const BOOK = 'b0123456789';
const ROUTE_TOKEN = 'ROUTE-CREDENTIAL-7f9a-secret';

const photo: Picture = {
  title: 'Moon',
  by: 'Ann',
  license: 'CC0',
  page: 'https://commons.wikimedia.org/wiki/File:Moon.jpg',
  src: 'data:image/png;base64,iVBORw0KGgo=',
};

const segment = (seq: number, part: Partial<Segment>): Segment => ({
  v: 1,
  id: `seg-${String(seq)}`,
  sessionId: 'sess-secret',
  seq,
  kind: 'lesson',
  title: `第 ${String(seq)} 段`,
  steps: [{ say: '讲一句。' }],
  createdAt: AT,
  ...part,
});

const look: BoardLook = { width: 960, font: 'system', size: 'medium' };

function makeView(topic = '月亮与潮汐'): LectureView {
  return {
    lecture: {
      v: 1,
      sessionId: 'sess-secret',
      topic,
      locale: 'zh',
      createdAt: AT,
      background: 'PRIVATE-BACKGROUND-我是初中生',
      cursor: { segmentId: 'seg-1', step: 0 },
    },
    segments: [
      segment(1, {
        steps: [
          { say: '看这张图，月亮本身不发光。', do: { type: 'picture', id: 'f1', pick: PICK } },
          { say: '翻书对照。', do: { type: 'page', id: 'pg1', book: BOOK, page: 12 } },
          { say: '往年题练习。', do: { type: 'exam', id: 'ex1', q: 'a12', book: BOOK } },
          { say: '想一想。', do: { type: 'ask', question: '月亮会自己发光吗？', options: ['会', '不会'], answer: '不会' } },
        ],
        reply: 'LEARNER-ANSWER-我猜会发光',
        repliedAt: AT,
      }),
      segment(2, {
        kind: 'answer',
        title: '回答你的问题',
        anchor: 'seg-1:0',
        question: 'LEARNER-QUESTION-为什么有潮汐？',
        steps: [{ say: '潮汐来自月球引力。', do: { type: 'write', id: 'w2', text: '引力使海水涨落' } }],
      }),
      segment(3, { title: 'DROPPED-PRIVATE', dropped: true, steps: [{ say: '作废的内容' }] }),
      segment(4, {
        kind: 'answer',
        correction: true,
        anchor: 'seg-1:0',
        title: '更正一处',
        question: '更正里不应外泄的提问',
        steps: [{ say: '更正后：潮汐还与太阳有关。' }],
      }),
      segment(5, {
        title: '收尾',
        steps: [{ say: '讲完。</script><img src=x onerror="alert(1)">' }],
        sheet: { words: [{ word: '潮汐', def: '海水周期性涨落' }], learned: ['知道月球引力作用'] },
      }),
    ],
  };
}

const reader = { read: async (pick: string): Promise<Picture | undefined> => (pick === PICK ? photo : undefined) };

function runOfflineHtml(html: string): { window: ScriptWindow; network: () => number; prints: () => number } {
  let requests = 0;
  let printCount = 0;
  const instance = new JSDOM(html, {
    runScripts: 'dangerously',
    url: 'https://offline.invalid/share.html',
    beforeParse: (win) => {
      win.fetch = (() => {
        requests += 1;
        throw new Error('network disabled');
      }) as unknown as typeof fetch;
      win.XMLHttpRequest = class {
        open(): void { requests += 1; throw new Error('network disabled'); }
        send(): void { requests += 1; }
      } as unknown as typeof XMLHttpRequest;
      win.WebSocket = class {
        constructor() { requests += 1; throw new Error('network disabled'); }
      } as unknown as typeof WebSocket;
      win.print = () => { printCount += 1; };
    },
  });
  return { window: instance.window, network: () => requests, prints: () => printCount };
}

describe('public offline share HTML', () => {
  it('keeps only tutor lessons, real corrections and used pictures, excluding all learner and material privacy', async () => {
    const lesson = await sharedOf(makeView(), reader);
    expect(lesson.parts.map(({ title }) => title)).toEqual(['第 1 段', '收尾']);
    expect(lesson.parts[0]?.fixes?.map(({ title }) => title)).toEqual(['更正一处']);
    expect(lesson.pictures).toEqual({ [PICK]: photo });
    const text = JSON.stringify(lesson);
    for (const secret of [
      'LEARNER-ANSWER-我猜会发光',
      'LEARNER-QUESTION-为什么有潮汐？',
      'PRIVATE-BACKGROUND-我是初中生',
      'sess-secret',
      'DROPPED-PRIVATE',
      'seg-1',
      AT,
      BOOK,
      '"a12"',
      '更正里不应外泄的提问',
    ]) {
      expect(text, `must not contain ${secret}`).not.toContain(secret);
    }
    expect(text).toContain('月亮会自己发光吗？');
    expect(text).toContain('更正后：潮汐还与太阳有关。');
    expect(() => assertPublicShare(lesson)).not.toThrow();
  });

  it('escapes malicious markup, pins CSP script hash and plays offline with zero network requests', async () => {
    const view = makeView('月亮 </title><script>globalThis.pwned=1</script><img src=x>');
    const lesson = await sharedOf(view, reader);
    const html = renderOfflineHtml(lesson);
    const parsed = new DOMParser().parseFromString(html, 'text/html');

    expect(parsed.title).toBe('月亮 </title><script>globalThis.pwned=1</script><img src=x>');
    expect(parsed.querySelectorAll('img')).toHaveLength(0);
    expect(parsed.querySelectorAll('script')).toHaveLength(2);
    expect(html.match(/<\/script>/g)).toHaveLength(2);

    const scripts = parsed.querySelectorAll('script');
    const code = scripts[1]?.textContent ?? '';
    const hash = createHash('sha256').update(code).digest('base64');
    const rules = parsed.querySelector('meta[http-equiv="Content-Security-Policy"]')?.getAttribute('content') ?? '';
    expect(rules).toContain(`script-src 'sha256-${hash}'`);
    expect(rules).toContain("default-src 'none'");
    expect(rules).toContain('img-src data:');
    expect(rules).toContain("base-uri 'none'");
    expect(rules).toContain("form-action 'none'");
    expect(code).not.toContain('</script>');

    const lessonJson = JSON.parse(parsed.getElementById('lesson-data')?.textContent ?? '{}') as SharedLesson;
    expect(lessonJson.parts.at(-1)?.steps.at(-1)?.say).toBe('讲完。</script><img src=x onerror="alert(1)">');

    const offline = runOfflineHtml(html);
    const { window } = offline;
    expect(window.__dshGrindReady).toBe(true);
    expect((window as unknown as { pwned?: unknown }).pwned).toBeUndefined();
    window.document.querySelector<HTMLButtonElement>('[data-action="show-all"]')?.click();
    expect(window.document.body.textContent).toContain('看这张图，月亮本身不发光。');
    expect(window.document.body.textContent).not.toContain('引力使海水涨落');
    expect(window.document.body.textContent).not.toContain('LEARNER-ANSWER-我猜会发光');
    expect(window.document.querySelector('img')?.getAttribute('src')).toBe(photo.src);
    for (const img of Array.from(window.document.querySelectorAll('img'))) {
      expect(img.getAttribute('src')?.startsWith('data:image/')).toBe(true);
    }
    expect(offline.network()).toBe(0);
  });

  it('accepts custom player code while hashing the exact escaped script and validating payload schema', async () => {
    const lesson = await sharedOf(makeView(), reader);
    const html = pageOf(lesson, 'window.__custom = "</script>";');
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const code = doc.querySelectorAll('script')[1]?.textContent ?? '';
    const hash = createHash('sha256').update(code).digest('base64');
    expect(code).toBe('window.__custom = "<\\/script>";');
    expect(doc.querySelector('meta[http-equiv]')?.getAttribute('content')).toContain(`'sha256-${hash}'`);

    expect(() => renderOfflineHtml({ ...lesson, parts: [] })).toThrowError(GrindError);
    expect(() => renderOfflineHtml({ ...lesson, sessionId: 'leak' } as unknown as SharedLesson)).toThrowError(GrindError);
    expect(shareHtmlFileName('a:b*c')).toBe('a b c.html');
    expect(shareHtmlFileName('...')).toBe('lesson.html');
    expect(isSafeDataImage('data:image/svg+xml;base64,PHN2Zz4=')).toBe(false);
  });
});

describe('personal notes HTML and printing', () => {
  const jots: Jot[] = [{ kind: 'text', id: 'j1', color: 'blue', at: 'seg-1:0', unit: 16, x: 10, y: 30, text: 'JOT-PRIVATE-步子别太大' }];
  const pages = {
    page: async (_book: string, no: number): Promise<BookPage | undefined> =>
      no === 12 ? { w: 600, h: 800, lines: [] } : undefined,
    picture: async () => new TextEncoder().encode('png-bytes'),
  };

  it('keeps private notes, answers, questions and pages while removing session identifiers and secrets', async () => {
    const notes = await notesOf(makeView(), { jots, look, points: ['会算一步'], pictures: reader, pages });
    const serialized = JSON.stringify(notes);
    for (const expected of ['JOT-PRIVATE-步子别太大', 'LEARNER-ANSWER-我猜会发光', 'LEARNER-QUESTION-为什么有潮汐？', '引力使海水涨落', '会算一步']) {
      expect(serialized).toContain(expected);
    }
    for (const forbidden of ['sess-secret', 'PRIVATE-BACKGROUND-我是初中生', 'DROPPED-PRIVATE']) {
      expect(serialized).not.toContain(forbidden);
    }
    expect(notes.sheets[`${BOOK}:12`]?.src).toMatch(/^data:image\/png;base64,/);

    const html = renderOfflineHtml(notes);
    const offline = runOfflineHtml(html);
    expect(offline.window.document.body.getAttribute('data-notes-ready')).toBe('final');
    expect(offline.window.document.querySelectorAll('.wb-part')).toHaveLength(notes.view.segments.length);
    expect(offline.window.document.body.textContent).toContain('JOT-PRIVATE-步子别太大');
    expect(offline.window.document.body.textContent).toContain('这是你自己的版本');
    expect(offline.window.document.querySelector('[data-private-notice]')?.textContent).toContain('私人笔记');

    const printButton = offline.window.document.querySelector<HTMLButtonElement>('.wb-print-button');
    expect(printButton).not.toBeNull();
    printButton?.click();
    expect(offline.prints()).toBe(1);
    expect(offline.network()).toBe(0);

    const leaky = structuredClone(notes) as unknown as { view: { segments: { sessionId: string }[] } };
    leaky.view.segments[0]!.sessionId = 'original-session-id';
    expect(() => renderOfflineHtml(leaky as unknown as typeof notes)).toThrowError(GrindError);
  });

  it('blocks configured route credentials even when hidden in nested content', async () => {
    const lesson = await sharedOf(makeView(), reader);
    const contaminated = structuredClone(lesson) as SharedLesson & { note?: string };
    contaminated.parts[0]!.steps[0]!.say = `内含凭证 ${ROUTE_TOKEN}`;
    expect(() => renderOfflineHtml(contaminated, { forbiddenValues: [ROUTE_TOKEN] })).toThrowError(GrindError);
  });
});
