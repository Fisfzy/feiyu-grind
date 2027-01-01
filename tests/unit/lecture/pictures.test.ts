import { describe, expect, it } from 'vitest';

import type { CourseId } from '@/contracts/ids';
import { createVaultPaths } from '@/contracts/paths';
import type { BinaryAssetRepository, RepositorySnapshot } from '@/contracts/repositories';
import { lessonSheetMarkdown, notesOf, sharedOf } from '@/core/lecture/exportData';
import { InMemoryLecturePersistence, VaultLecturePersistence } from '@/core/lecture/persistence';
import type { PictureHttpGet } from '@/core/lecture/pictures';
import {
  BinaryPictureStorage,
  nameOf,
  pictureMimeOf,
  WikimediaPictureLibrary,
} from '@/core/lecture/pictures';
import type { Lecture, Segment } from '@/core/model/lecture/types';
import { PICK } from '@/core/model/lecture/types';

class FakeBinaries implements BinaryAssetRepository {
  readonly files = new Map<string, Uint8Array>();
  async exists(path: string): Promise<boolean> { return this.files.has(path); }
  async read(path: string): Promise<Uint8Array | null> { return this.files.get(path) ?? null; }
  async write(path: string, data: Uint8Array | ArrayBuffer): Promise<void> {
    this.files.set(path, data instanceof Uint8Array ? new Uint8Array(data) : new Uint8Array(data));
  }
  async delete(path: string): Promise<void> { this.files.delete(path); }
}

function pngBytes(): Uint8Array {
  const bytes = new Uint8Array(64);
  bytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], 0);
  for (let i = 8; i < bytes.length; i += 1) bytes[i] = i;
  return bytes;
}

const toBuffer = (bytes: Uint8Array): ArrayBuffer => bytes.slice().buffer;

describe('WikimediaPictureLibrary and BinaryPictureStorage', () => {
  it('searches free images only, strips HTML, keeps licensed pictures in binary storage and reads offline', async () => {
    const binaries = new FakeBinaries();
    const paths = createVaultPaths('VaultRoot');
    const storage = new BinaryPictureStorage(binaries, paths);
    const png = pngBytes();
    const httpGet: PictureHttpGet = async (url) => {
      if (url.includes('en.wikipedia.org')) {
        return {
          status: 200,
          arrayBuffer: toBuffer(new TextEncoder().encode(JSON.stringify({
            query: { pages: { 1: { title: 'Snowflake', index: 1, pageimage: 'Snowflake.png', description: 'ice crystal' } } },
          }))),
        };
      }
      if (url.includes('titles=')) {
        return {
          status: 200,
          arrayBuffer: toBuffer(new TextEncoder().encode(JSON.stringify({
            query: {
              pages: {
                11: {
                  title: 'File:Snowflake.png',
                  imageinfo: [{
                    thumburl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/Snowflake.png/960px-Snowflake.png',
                    thumbwidth: 960,
                    thumbheight: 640,
                    descriptionurl: 'https://commons.wikimedia.org/wiki/File:Snowflake.png',
                    extmetadata: {
                      LicenseShortName: { value: 'CC BY-SA 4.0' },
                      Artist: { value: '<b>Jane Doe</b>' },
                      ImageDescription: { value: '<i>A real snow crystal</i>' },
                    },
                  }],
                },
                12: {
                  title: 'File:Copyrighted.png',
                  imageinfo: [{
                    thumburl: 'https://upload.wikimedia.org/copyrighted.png', thumbwidth: 900, thumbheight: 600,
                    descriptionurl: 'https://commons.wikimedia.org/wiki/File:Copyrighted.png',
                    extmetadata: { LicenseShortName: { value: 'All rights reserved' } },
                  }],
                },
              },
            },
          }))),
        };
      }
      return { status: 200, arrayBuffer: toBuffer(new TextEncoder().encode(JSON.stringify({ query: { pages: {} } }))) };
    };

    let networkReads = 0;
    const wrappedGet: PictureHttpGet = async (url, headers) => {
      networkReads += 1;
      return httpGet(url, headers);
    };
    const library = new WikimediaPictureLibrary({ storage, httpGet: wrappedGet });
    const found = await library.search('real close-up photo of snowflake');
    expect(found).toHaveLength(1);
    expect(PICK.test(found[0]!.pick)).toBe(true);
    expect(found[0]?.by).toBe('Jane Doe');
    expect(found[0]?.license).toBe('CC BY-SA 4.0');
    expect(nameOf('real macro photo of red blood cells')).toBe('red blood cells');
    expect(pictureMimeOf(png)?.mime).toBe('image/png');

    // Download url points to upload.wikimedia.org; reuse our injected httpGet by extending default handler.
    const downloadLib = new WikimediaPictureLibrary({
      storage,
      httpGet: async (url, headers) => {
        if (url.endsWith('.png')) return { status: 200, arrayBuffer: toBuffer(png) };
        return httpGet(url, headers);
      },
    });
    const found2 = await downloadLib.search('snowflake');
    const missing = await downloadLib.keep(found2.map((item) => item.pick));
    expect(missing.size).toBe(0);
    const before = networkReads;
    const offlineLib = new WikimediaPictureLibrary({ storage, httpGet: async () => { throw new Error('network offline'); } });
    const offlinePicture = await offlineLib.read(found2[0]!.pick);
    expect(offlinePicture?.src.startsWith('data:image/png;base64,')).toBe(true);
    expect(offlinePicture?.license).toBe('CC BY-SA 4.0');
    expect(networkReads).toBe(before);
    expect(library).toBeDefined();
  });

  it('rejects non-image downloads and off/unreachable states cleanly', async () => {
    const fakeStorage = new BinaryPictureStorage(new FakeBinaries(), createVaultPaths());
    const library = new WikimediaPictureLibrary({
      storage: fakeStorage,
      httpGet: async (url) => {
        const json = (body: unknown) => ({ status: 200, arrayBuffer: toBuffer(new TextEncoder().encode(JSON.stringify(body))) });
        if (url.includes('en.wikipedia.org')) return json({ query: { pages: {} } });
        if (url.includes('gsrnamespace')) {
          return json({
            query: {
              pages: {
                21: {
                  title: 'File:Fake.png',
                  imageinfo: [{
                    thumburl: 'https://upload.wikimedia.org/fake.png', thumbwidth: 800, thumbheight: 500,
                    descriptionurl: 'https://commons.wikimedia.org/wiki/File:Fake.png',
                    extmetadata: { LicenseShortName: { value: 'CC0' }, Artist: { value: 'A' } },
                  }],
                },
              },
            },
          });
        }
        if (url.endsWith('.png')) return { status: 200, arrayBuffer: toBuffer(new TextEncoder().encode('not really a png')) };
        return json({ query: { pages: {} } });
      },
    });
    const found = await library.search('fake');
    expect(found.length).toBeGreaterThan(0);
    const missing = await library.keep(found.map((f) => f.pick));
    expect(missing.size).toBe(found.length);
    expect(library.on).toBe(true);
    library.turn(false);
    expect(library.on).toBe(false);
    await expect(library.search('snow')).rejects.toMatchObject({ code: 'off' });
    expect(await library.read('bad-pick')).toBeUndefined();
  });
});

describe('VaultLecturePersistence routing and export privacy', () => {
  it('routes course lesson keys to LectureRepository and standalone keys to StandaloneLectureRepository', async () => {
    const calls: string[] = [];
    const snap = (value: unknown, revision = 1): RepositorySnapshot<never> => ({ value: value as never, revision });
    const lectures = {
      load: async (courseId: CourseId, lessonId: string) => { calls.push(`load:${courseId}:${lessonId}`); return null; },
      save: async (courseId: CourseId, lessonId: string, value: never, expected: number | null) => {
        calls.push(`save:${courseId}:${lessonId}:${expected}`);
        return snap(value);
      },
      delete: async () => undefined,
    };
    const standalone = {
      load: async (key: string) => { calls.push(`standaloneLoad:${key}`); return null; },
      save: async (key: string, value: never) => { calls.push(`standaloneSave:${key}`); return snap(value); },
      delete: async () => undefined,
    };
    const jots = {
      load: async (key: string) => { calls.push(`jotLoad:${key}`); return null; },
      save: async (key: string, value: never) => { calls.push(`jotSave:${key}`); return snap(value); },
      delete: async () => undefined,
    };
    const persistence = new VaultLecturePersistence({ lectures, standaloneLectures: standalone, jots });
    const value = { lecture: { v: 1, sessionId: 'c1--l2', topic: 't', locale: 'zh', createdAt: new Date().toISOString() }, segments: [] } as never;
    await persistence.loadLecture('c1--l2');
    await persistence.saveLecture('c1--l2', value, null);
    await persistence.loadLecture('standalone-key');
    await persistence.saveLecture('standalone-key', value, null);
    await persistence.loadJots('c1--l2');
    await persistence.saveJots('c1--l2', { sessionId: 'c1--l2', jots: [] }, null);
    expect(calls).toEqual([
      'load:c1:l2', 'save:c1:l2:null', 'standaloneLoad:standalone-key', 'standaloneSave:standalone-key',
      'jotLoad:c1--l2', 'jotSave:c1--l2',
    ]);
    void new InMemoryLecturePersistence();
  });

  it('uses the original hand frame for corrections and omits web image bytes in shared exports', async () => {
    const lecture: Lecture = { v: 1, sessionId: 'private', topic: 'Rain', locale: 'en', createdAt: '2026-01-01' };
    const pick = 'p0123456789-800x600';
    const first: Segment = {
      v: 1, sessionId: 'private', id: 's1', seq: 1, kind: 'lesson', title: 'Clouds', createdAt: '2026-01-01',
      steps: [{ say: 'Clouds', do: { type: 'picture', pick, id: 'cloud' } }],
    };
    const next: Segment = { ...first, id: 's2', seq: 2, title: 'Rain', steps: [{ say: 'Rain falls' }] };
    const fix: Segment = {
      ...first, id: 's3', seq: 3, kind: 'answer', correction: true, frame: { segmentId: 's1', step: 0 },
      anchor: 's2:0', steps: [{ say: 'Check this', do: { type: 'cross', target: 'cloud' } }],
    };
    const image = { title: 'Cloud', site: 'School', license: '', by: '', src: 'data:image/png;base64,AAAA', page: 'https://example.edu/cloud' };
    const shared = await sharedOf({ lecture, segments: [first, next, fix] }, { read: async () => image });
    expect(shared.parts[0]?.fixes).toHaveLength(1);
    expect(shared.parts[1]?.fixes).toBeUndefined();
    expect(shared.pictures[pick]).toEqual({ ...image, src: '' });
    expect(JSON.stringify(shared)).not.toContain('data:image');
  });

  it('builds shared lessons without learner private state and personal saved notes with jots', async () => {
    const lecture: Lecture = {
      v: 1, sessionId: 'private-session', topic: '隐私测试', locale: 'zh', createdAt: '2026-01-01T00:00:00.000Z',
      background: 'SECRET BACKGROUND', hands: [{ id: 'q1', question: 'private hand question' }], raised: true,
      retells: [{ no: 1, lines: [{ text: 'my secret retell' }], toldAt: '2026-01-01T00:00:00.000Z' }],
    };
    const lessonSeg: Segment = {
      v: 1, id: 's1', sessionId: 'private-session', seq: 1, kind: 'lesson', title: '正文', createdAt: '2026-01-01T00:00:00.000Z',
      steps: [{ say: '说', do: { type: 'write', id: 'term1', text: '公式 $a^2$' } }, { say: '问', do: { type: 'ask', question: '对吗', options: ['对', '错'], answer: '对' } }],
      reply: '我的秘密回答',
      sheet: { words: [{ word: '勾股', en: 'Pythagorean', def: '直角三角形三边关系', tex: 'a^2+b^2=c^2' }], learned: ['两边平方和'] },
    };
    const fix: Segment = {
      v: 1, id: 's2', sessionId: 'private-session', seq: 2, kind: 'answer', title: '更正', correction: true, anchor: 's1:0',
      steps: [{ say: '更正', do: { type: 'cross', target: 'term1' } }], createdAt: '2026-01-01T00:00:00.000Z',
    };
    const view = { lecture, segments: [lessonSeg, fix] };
    const shared = await sharedOf(view, { read: async () => undefined });
    expect(shared.parts).toHaveLength(1);
    expect(shared.parts[0]?.fixes?.length).toBe(1);
    const serialized = JSON.stringify(shared);
    expect(serialized).not.toContain('我的秘密回答');
    expect(serialized).not.toContain('private-session');
    expect(serialized).not.toContain('SECRET BACKGROUND');
    expect(serialized).not.toContain('private hand question');

    const saved = await notesOf(view, {
      jots: [{ kind: 'text', id: 'j1', at: 's1:0', color: 'blue', unit: 800, x: 10, y: 10, text: '我的旁注' }],
      look: { width: 800, font: 'sans', size: 'medium' },
      pictures: { read: async () => undefined },
    });
    expect(saved.jots).toHaveLength(1);
    expect(saved.view.lecture.sessionId).toBe('notes');
    expect(saved.view.segments.every((seg) => seg.sessionId === 'notes')).toBe(true);
    expect(lessonSheetMarkdown(view, [])).toContain('勾股');
  });
});
