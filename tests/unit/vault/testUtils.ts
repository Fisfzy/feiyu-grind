import { createMockApp } from '@test/obsidian/app';
import { App as MockApp, Vault as MockVault } from '@test/obsidian/mock';
import type { App } from 'obsidian';
import { z } from 'zod';

import type { BookPage } from '@/core/model/book/types';
import type { Course } from '@/core/model/course/types';
import type { LectureEnvelope } from '@/platform/vault';

export function makeMockApp(): App {
  return createMockApp();
}

export function rawVault(app: App): MockVault {
  return (app.vault as unknown as MockApp['vault']);
}

export function makeCourse(sessionId: string, overrides: Partial<Course> = {}): Course {
  return {
    v: 1,
    sessionId,
    kind: 'short',
    topic: `课程 ${sessionId}`,
    locale: 'zh',
    createdAt: '2026-12-31T08:00:00.000Z',
    rounds: [],
    lastLesson: 0,
    ...overrides,
  };
}

export function makeCourseWithPlan(sessionId: string, planRev = 1): Course {
  return makeCourse(sessionId, {
    topic: '导数与极限',
    plan: {
      rev: planRev,
      note: '初版路线',
      by: 'tutor',
      lessons: [
        { id: 'l1', kind: 'lesson', title: '极限', goal: '理解极限', points: ['极限'], minutes: 20, day: 1 },
      ],
    },
  });
}

export function makeLectureEnvelope(sessionKey: string, titles: readonly string[] = []): LectureEnvelope {
  return {
    lecture: {
      v: 1,
      sessionId: sessionKey,
      topic: sessionKey,
      locale: 'zh',
      createdAt: '2026-12-31T08:00:00.000Z',
    },
    segments: titles.map((title, index) => ({
      v: 1 as const,
      id: `s${String(index + 1)}`,
      sessionId: sessionKey,
      seq: index + 1,
      kind: 'lesson' as const,
      title,
      steps: [{ say: title }],
      createdAt: '2026-12-31T08:05:00.000Z',
    })),
  };
}

export function makeBook(id: string) {
  return {
    v: 1 as const,
    id,
    name: `Book ${id}`,
    kind: 'text' as const,
    pages: 2,
    chapters: [{ title: '第一章', level: 1 as const, from: 1, to: 2 }],
    blank: [],
    tall: 1.4,
    addedAt: '2026-12-31T08:00:00.000Z',
  };
}

export function makeBookPages(prefix = 'p'): BookPage[] {
  return [
    { w: 100, h: 140, lines: [{ y: 0.1, h: 0.05, runs: [[0.1, 0.5, `${prefix}-one`]] }] },
  ];
}

export function deferred<T = void>() {
  let resolve!: (value: T | PromiseLike<T>) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

export const CounterSchema = z.object({ count: z.number().int().nonnegative(), tag: z.string().optional() });

export async function readRawJson(vault: MockVault, path: string): Promise<Record<string, unknown>> {
  const file = vault.getFileByPath(path);
  if (!file) throw new Error(`missing file ${path}`);
  return JSON.parse(await vault.read(file)) as Record<string, unknown>;
}

export class BinaryTestVault extends MockVault {
  private readonly binaries = new Map<string, Uint8Array>();

  async createBinary(path: string, data: ArrayBuffer) {
    const file = await this.create(path, '');
    this.binaries.set(file.path, new Uint8Array(data));
    return file;
  }

  async modifyBinary(file: { path: string }, data: ArrayBuffer): Promise<void> {
    this.binaries.set(file.path, new Uint8Array(data));
  }

  async readBinary(file: { path: string }): Promise<ArrayBuffer> {
    const bytes = this.binaries.get(file.path) ?? new Uint8Array();
    return bytes.slice().buffer;
  }

  override async delete(file: import('@test/obsidian/mock').TAbstractFile, force?: boolean): Promise<void> {
    this.binaries.delete(file.path);
    await super.delete(file, force);
  }
}

export function makeBinaryMockApp(): App {
  const raw = new MockApp();
  raw.vault = new BinaryTestVault();
  return raw as unknown as App;
}
