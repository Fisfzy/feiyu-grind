import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { makeBinaryMockApp } from '@test/unit/vault/testUtils';
import { Component } from 'obsidian';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { GrindEventBus } from '@/app/GrindEvents';
import { createGrindRuntime } from '@/app/GrindRuntime';
import { createDocumentRenderPort, createSpokenRetellPort, createWhiteboardVoiceAdapter } from '@/app/runtimeIntegrations';
import { asCourseId } from '@/contracts/ids';
import { DEFAULT_GRIND_SETTINGS, type GrindSettings } from '@/contracts/settings';
import type { PdfEngine } from '@/core/documents/types';
import type { LectureView } from '@/core/model/lecture/types';
import { createExperimentRenderPort } from '@/views/labs';

const tempDirs: string[] = [];

afterEach(async () => {
  for (const dir of tempDirs.splice(0)) {
    await rm(dir, { recursive: true, force: true, maxRetries: 3 }).catch(() => undefined);
  }
});

async function makeTempDir(prefix: string): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

function makeFakePdfEngine(): PdfEngine {
  return {
    extract: async () => ({
      ok: true,
      total: 2,
      pages: [
        {
          w: 612,
          h: 792,
          lines: [
            { y: 72, h: 18, runs: [[72, 220, 'Chapter 1 Mechanics']] },
            { y: 110, h: 12, runs: [[72, 280, 'Force equals mass times acceleration.']] },
          ],
        },
        {
          w: 612,
          h: 792,
          lines: [
            { y: 72, h: 18, runs: [[72, 200, 'Chapter 2 Optics']] },
            { y: 110, h: 12, runs: [[72, 240, 'Snell law governs refraction.']] },
          ],
        },
      ],
      marks: [
        { title: 'Chapter 1 Mechanics', page: 1, level: 0 },
        { title: 'Chapter 2 Optics', page: 2, level: 0 },
      ],
      labels: null,
    }),
    renderPlates: async () => ({ plates: new Map(), rest: [] }),
    extractSubPdf: async () => new Uint8Array([0x25, 0x50, 0x44, 0x46]),
    merge: async () => new Uint8Array([0x25, 0x50, 0x44, 0x46]),
    dispose: async () => undefined,
  };
}

describe('Gate D & Gate E full runtime integration', () => {
  it('wires documents, 426 labs, voice suite, share export, and read-only DSH migration in GrindRuntime', async () => {
    const appSupportDir = await makeTempDir('grind-gate-de-support-');
    const app = makeBinaryMockApp();
    let settings: GrindSettings = { ...DEFAULT_GRIND_SETTINGS, locale: 'zh' };
    const events = new GrindEventBus();

    const runtime = createGrindRuntime({
      app,
      getSettings: () => settings,
      events,
      appSupportDir,
      documentOptions: {
        pdf: makeFakePdfEngine(),
      },
      promptBridge: async () => ({ prompted: true }),
    });

    try {
      await runtime.ready;

      // Gate D: document backend registered on shelf and imports PDF with chapters
      expect(runtime.shelf.backends.current).toBe(runtime.documentBackend);
      const pdfBytes = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34, 0x0a]);
      const imported = await runtime.shelf.importTextFile({ name: 'physics.pdf', bytes: pdfBytes });
      expect(imported.book.kind).toBe('pdf');
      expect(imported.book.pages).toBe(2);
      expect(imported.book.chapters.length).toBeGreaterThanOrEqual(2);

      // Gate D: document render port falls back to readable text when page image unavailable and cleans up
      const docOwner = new Component();
      docOwner.load();
      const docHost = document.createElement('div');
      const renderDoc = createDocumentRenderPort(runtime.shelf, runtime.documentBackend);
      await renderDoc(docHost, { type: 'page', id: 'p1', book: imported.book.id, page: 1, label: 'P1' }, docOwner);
      expect(docHost.textContent).toContain('Force equals mass times acceleration');
      docOwner.unload();

      // Gate D: experiment render port mounts real lab bench and destroys cleanly
      const labOwner = new Component();
      labOwner.load();
      const labHost = document.createElement('div');
      const renderExp = createExperimentRenderPort();
      const destroyLab = renderExp(labHost, {
        action: { type: 'physics', id: 'lab1', model: 'pendulum', params: [{ key: 'length', value: 1.2 }] },
        elapsedMs: 500,
        durationMs: 2000,
        zh: true,
        owner: labOwner,
      });
      expect(labHost.childElementCount).toBeGreaterThan(0);
      if (typeof destroyLab === 'function') destroyLab();
      labOwner.unload();

      // Gate E: voice suite is external to vault, responds to locale updates, and adapts to whiteboard voice + retell
      expect(runtime.voiceSuite.paths.root.startsWith(appSupportDir)).toBe(true);
      settings = { ...settings, locale: 'en' };
      events.emit('settings:changed', { settings });
      await runtime.voiceSuite.clearAudioCache();

      const wbVoice = createWhiteboardVoiceAdapter(runtime.voiceSuite, () => settings.locale);
      const stopSpeech = wbVoice.speak('Hello physics', {
        rate: 1,
        onStart: vi.fn(),
        onProgress: vi.fn(),
        onEnd: vi.fn(),
        onFail: vi.fn(),
      });
      stopSpeech();

      const retellOwner = new Component();
      retellOwner.load();
      const retellHost = document.createElement('div');
      const retellPort = createSpokenRetellPort(runtime.voiceSuite);
      const sampleView: LectureView = {
        lecture: {
          v: 1,
          sessionId: 'course-gate-e-1--l1',
          topic: 'Mechanics',
          locale: 'zh',
          cursor: { segmentId: 's1', step: 0 },
          rate: 1,
          createdAt: '2026-12-31T00:00:00.000Z',
        },
        segments: [
          {
            v: 1,
            id: 's1',
            sessionId: 'course-gate-e-1--l1',
            seq: 1,
            kind: 'lesson',
            title: '牛顿第二定律',
            steps: [
              { say: '牛顿第二定律是 F = ma。', do: { type: 'write', id: 'w1', text: 'F = ma' } },
            ],
            createdAt: '2026-12-31T00:00:10.000Z',
          },
        ],
      };
      const cleanupRetell = retellPort(retellHost, {
        owner: retellOwner,
        view: sampleView,
        locale: 'zh',
        subscribeLecture: () => () => undefined,
        pickBoardSpot: () => null,
        tell: async () => undefined,
      });
      expect(retellHost.querySelector('[data-retell-panel="1"]')).not.toBeNull();
      if (typeof cleanupRetell === 'function') cleanupRetell();
      retellOwner.unload();

      // Gate E: export service generates privacy-filtered offline HTML & course package without secrets
      const courseId = asCourseId('course-gate-e-1');
      await runtime.repos.courses.save(
        courseId,
        {
          v: 1,
          sessionId: courseId,
          kind: 'short',
          topic: '牛顿力学入门',
          locale: 'zh',
          createdAt: '2026-12-31T00:00:00.000Z',
          rounds: [
            {
              id: 'r1',
              askedAt: '2026-12-31T00:00:30.000Z',
              questions: [{ question: '学过微积分吗？', options: ['学过', '没学过'] }],
              answers: ['没学过 secret-answer-xyz'],
              answeredAt: '2026-12-31T00:01:00.000Z',
            },
          ],
          plan: {
            rev: 1,
            note: '一节掌握牛顿第二定律',
            lessons: [{ id: 'l1', kind: 'lesson', title: '牛顿第二定律', goal: '会用 F=ma', points: ['F=ma'], minutes: 10, day: 1 }],
            by: 'learner',
            rules: 1,
          },
          confirmedAt: '2026-12-31T00:02:00.000Z',
          lastLesson: 1,
          open: 'l1',
        },
        null,
      );
      await runtime.repos.lectures.save(courseId, 'l1', sampleView, null);

      const sharedHtml = await runtime.exportService.exportSharedLessonHtml(courseId, 'l1', { target: 'memory' });
      expect(sharedHtml.mimeType).toBe('text/html');
      expect(sharedHtml.content).toContain('Content-Security-Policy');
      expect(sharedHtml.content).not.toContain('secret-answer-xyz');

      const pkg = await runtime.exportService.exportCoursePackage(courseId, { target: 'memory' });
      expect(pkg.mimeType).toBe('application/json');
      expect(pkg.content).not.toContain('secret-answer-xyz');

      const shareModal = runtime.openShareModal({ courseId, lessonId: 'l1', courseTitle: '牛顿力学入门' });
      expect(shareModal.getPanel()).not.toBeNull();
      shareModal.close();

      // Gate E: read-only DSH migration imports courses without mutating source directory
      const fakeDshDir = await makeTempDir('grind-fake-dsh-');
      const courseTableDir = join(fakeDshDir, 'storages', 'dtcourse', 'courses');
      await mkdir(courseTableDir, { recursive: true });
      const legacyCourseFile = join(courseTableDir, 'legacy-session-1.json');
      const legacyPayload = JSON.stringify({
        v: 1,
        sessionId: 'legacy-session-1',
        kind: 'short',
        topic: '从 DSH 迁移的课程',
        locale: 'zh',
        createdAt: '2026-12-01T00:00:00.000Z',
        rounds: [],
        lastLesson: 0,
      });
      await writeFile(legacyCourseFile, legacyPayload, 'utf8');
      const hashBefore = createHash('sha256').update(await readFile(legacyCourseFile)).digest('hex');

      const report = await runtime.migrateDsh(fakeDshDir);
      const hashAfter = createHash('sha256').update(await readFile(legacyCourseFile)).digest('hex');
      expect(report.ok).toBe(true);
      expect(report.sourceUnchanged).toBe(true);
      expect(report.imported.courses).toBe(1);
      expect(hashAfter).toBe(hashBefore);
    } finally {
      await runtime.dispose();
    }
  });
});
