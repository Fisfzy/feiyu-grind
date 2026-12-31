import { vi } from 'vitest';

import type { RecallView } from '../../../src/core/model/recall';
import type { Arrange, CourseSummary, StudyTopic } from '../../../src/core/model/study';
import type { DesignIconName, DesignKit, DesignPalette, DesignSubject } from '../../../src/views/design/contracts';
import { defaultSubjectOf } from '../../../src/views/home/shelf';
import type { HomeActivitySnapshot, HomeDataProvider, HomeOpenTarget } from '../../../src/views/home/types';

export function fixedNow(): Date {
  return new Date(2026, 11, 31, 10, 30, 0);
}

export function makeCourse(overrides: Partial<CourseSummary> = {}): CourseSummary {
  return {
    kind: 'long',
    phase: 'learning',
    total: 6,
    done: 2,
    next: { no: 3, title: '第三课', started: false },
    ...overrides,
  };
}

export function makeTopic(sessionId: string, overrides: Partial<StudyTopic> = {}): StudyTopic {
  return {
    sessionId,
    title: `主题 ${sessionId}`,
    locale: 'zh',
    mode: 'course',
    lastAt: new Date(2026, 11, 31, 9, 15).toISOString(),
    teach: null,
    review: null,
    course: makeCourse(),
    ...overrides,
  };
}

export function makeFakeDesign(initialPlain = false): {
  kit: DesignKit;
  setPlainExternal: (next: boolean) => void;
  backdropCleanups: () => number;
} {
  let plain = initialPlain;
  let glass = false;
  const plainListeners = new Set<() => void>();
  const glassListeners = new Set<() => void>();
  let backdropStops = 0;

  const kit: DesignKit = {
    createIcon(doc: Document, name: DesignIconName, size = 18): SVGSVGElement {
      const svg = doc.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('data-icon', name);
      svg.setAttribute('width', String(size));
      svg.setAttribute('height', String(size));
      svg.setAttribute('viewBox', '0 0 24 24');
      return svg;
    },
    subjectOf(title: string): DesignSubject {
      return defaultSubjectOf(title);
    },
    paletteOf(): DesignPalette {
      return 'sea';
    },
    coverSrcOf(title: string): string {
      return `cover:${title}`;
    },
    createCover(doc: Document, title: string, options?: { readonly draw?: boolean; readonly className?: string }): HTMLElement {
      const span = doc.createElement('span');
      span.className = `dt2-art dt2-art-sea${options?.draw ? ' dt2-art-draw' : ''}${options?.className ? ` ${options.className}` : ''}`;
      span.setAttribute('aria-hidden', 'true');
      const img = doc.createElement('img');
      img.src = kit.coverSrcOf(title);
      img.alt = '';
      span.appendChild(img);
      return span;
    },
    createTutorFace(doc: Document, options?: { readonly mood?: 'calm' | 'talk' | 'think'; readonly size?: number }): HTMLElement | null {
      if (plain) return null;
      const face = doc.createElement('i');
      face.className = 'dt2-face';
      face.dataset.mood = options?.mood ?? 'calm';
      return face;
    },
    createTutorReaction(): HTMLImageElement | null {
      return null;
    },
    createCheerFigure(doc: Document, turn: number): HTMLImageElement | null {
      if (plain) return null;
      const img = doc.createElement('img');
      img.className = 'dt2-tutor';
      img.src = `cheer-${String(turn % 3)}.webp`;
      if (turn % 3 !== 0) img.setAttribute('data-behind', '');
      return img;
    },
    createTutorFigure(doc: Document): HTMLImageElement | null {
      if (plain) return null;
      const img = doc.createElement('img');
      img.className = 'dt2-tutor';
      return img;
    },
    createLine(doc: Document, text: string): DocumentFragment {
      const frag = doc.createDocumentFragment();
      frag.appendChild(doc.createTextNode(text));
      return frag;
    },
    isPlain: () => plain,
    setPlain(next: boolean) {
      plain = next;
      for (const listener of [...plainListeners]) listener();
    },
    subscribePlain(listener: () => void): () => void {
      plainListeners.add(listener);
      return () => plainListeners.delete(listener);
    },
    isGlass: () => glass,
    setGlass(next: boolean) {
      glass = next;
      for (const listener of [...glassListeners]) listener();
    },
    subscribeGlass(listener: () => void): () => void {
      glassListeners.add(listener);
      return () => glassListeners.delete(listener);
    },
    applyBackdrop(pageEl: HTMLElement): () => void {
      pageEl.setAttribute('data-backdrop-probed', '1');
      let done = false;
      return () => {
        if (done) return;
        done = true;
        backdropStops += 1;
        pageEl.removeAttribute('data-backdrop-probed');
      };
    },
    getGroupCodeSrc: () => 'group-code.webp',
  };

  return {
    kit,
    setPlainExternal(next: boolean) {
      kit.setPlain(next);
    },
    backdropCleanups: () => backdropStops,
  };
}

export function makeFakeProvider(initial: {
  topics?: StudyTopic[];
  activity?: HomeActivitySnapshot | null;
  recall?: RecallView | null;
} = {}) {
  const state = {
    topics: [...(initial.topics ?? [])],
    activity: initial.activity ?? { firstAt: null, days: [] } satisfies HomeActivitySnapshot,
    recall: initial.recall ?? null,
  };

  const listTopics = vi.fn<(signal: AbortSignal) => Promise<readonly StudyTopic[]>>(async () => state.topics.map((t) => ({ ...t })));
  const loadActivity = vi.fn<(signal: AbortSignal) => Promise<HomeActivitySnapshot>>(async () => state.activity);
  const loadRecall = vi.fn<(signal: AbortSignal) => Promise<RecallView | null>>(async () => state.recall);
  const getModelSummary = vi.fn(() => ({
    label: '模型：DeepSeek-V4',
    backend: 'deepseek',
    model: 'deepseek-v4',
    effort: 'high',
    availableModels: [{ id: 'deepseek-v4', name: 'DeepSeek-V4' }],
  }));
  const openModelPicker = vi.fn<() => void>(() => {});
  const openVoiceSettings = vi.fn<() => void>(() => {});
  const openSettings = vi.fn<() => void>(() => {});
  const arrangeTopic = vi.fn<(sessionId: string, change: Arrange) => Promise<boolean>>(async (sessionId, change) => {
    state.topics = state.topics.map((t) => {
      if (t.sessionId !== sessionId) return t;
      const next = { ...t };
      if (change.title !== undefined) {
        if (change.title === null) {
          next.title = t.original ?? t.title;
          Reflect.deleteProperty(next, 'original');
        } else {
          if (change.title !== t.title) next.original = t.original ?? t.title;
          next.title = change.title;
        }
      }
      if (change.pinned !== undefined) {
        if (change.pinned) next.pinned = true;
        else Reflect.deleteProperty(next, 'pinned');
      }
      if (change.away !== undefined) {
        if (change.away) next.away = true;
        else Reflect.deleteProperty(next, 'away');
      }
      return next;
    });
    return true;
  });
  const removeTopic = vi.fn<(sessionId: string) => Promise<boolean>>(async (sessionId) => {
    state.topics = state.topics.map((t) => (t.sessionId === sessionId ? { ...t, deletedAt: t.deletedAt ?? new Date().toISOString() } : t));
    return true;
  });
  const restoreTopic = vi.fn<(sessionId: string) => Promise<boolean>>(async (sessionId) => {
    state.topics = state.topics.map((t) => {
      if (t.sessionId !== sessionId) return t;
      const copy = { ...t };
      Reflect.deleteProperty(copy, 'deletedAt');
      return copy;
    });
    return true;
  });
  const eraseTopic = vi.fn<(sessionId: string) => Promise<boolean>>(async (sessionId) => {
    state.topics = state.topics.filter((t) => t.sessionId !== sessionId);
    return true;
  });
  const openTopic = vi.fn<(sessionId: string, target?: HomeOpenTarget) => void>(() => {});
  const openRecall = vi.fn<() => void>(() => {});
  const openSample = vi.fn<() => void>(() => {});

  const provider: HomeDataProvider = {
    listTopics,
    loadActivity,
    loadRecall,
    getModelSummary,
    openModelPicker,
    openVoiceSettings,
    openSettings,
    arrangeTopic,
    removeTopic,
    restoreTopic,
    eraseTopic,
    openTopic,
    openRecall,
    openSample,
    getVoiceSummary: () => ({ label: '语音：电脑自带', active: true }),
  };

  return {
    provider,
    state,
    spies: {
      listTopics,
      loadActivity,
      loadRecall,
      getModelSummary,
      openModelPicker,
      openVoiceSettings,
      openSettings,
      arrangeTopic,
      removeTopic,
      restoreTopic,
      eraseTopic,
      openTopic,
      openRecall,
      openSample,
    },
  };
}

export function recallCard(id: string, sessionId: string) {
  return {
    id,
    sessionId,
    lessonId: `${sessionId}-l1`,
    topic: `主题 ${sessionId}`,
    lesson: '第一课',
    question: `问题 ${id}？`,
    options: ['A', 'B'],
  };
}

export function recallView(cardsCount: number, coming: RecallView['coming'] = []): RecallView {
  return {
    today: '2026-12-31',
    cards: Array.from({ length: cardsCount }, (_, i) => recallCard(`c${i}`, 's1')),
    coming,
  };
}

export async function flushMicrotasks(): Promise<void> {
  await Promise.resolve();
  await Promise.resolve();
  await Promise.resolve();
  await Promise.resolve();
}
