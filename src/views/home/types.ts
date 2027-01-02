import type { Component } from 'obsidian';

import type { RecallView } from '../../core/model/recall';
import type { ActivityDay, Arrange, StudyTopic } from '../../core/model/study';
import type { GrindPrefill } from './intake';

export interface HomeActivitySnapshot {
  readonly firstAt: string | null;
  readonly days: readonly ActivityDay[];
}

export interface HomeModelSummary {
  readonly label: string;
  readonly backend: string;
  readonly model: string;
  readonly effort: string;
  readonly availableModels?: readonly { id: string; name: string }[];
}

export interface HomeVoiceSummary {
  readonly label: string;
  readonly active: boolean;
}

export type HomeMaybePromise<T> = T | Promise<T>;

export type HomeOpenTarget = 'route' | 'next' | { readonly lessonId: string };

export interface HomeDataProvider {
  listTopics(signal: AbortSignal): HomeMaybePromise<readonly StudyTopic[]>;
  loadActivity(signal: AbortSignal): HomeMaybePromise<HomeActivitySnapshot>;
  loadRecall(signal: AbortSignal): HomeMaybePromise<RecallView | null>;
  getModelSummary(): HomeModelSummary;
  openModelPicker?(): HomeMaybePromise<void>;
  openVoiceSettings?(): HomeMaybePromise<void>;
  openSettings?(): HomeMaybePromise<void>;
  arrangeTopic(sessionId: string, change: Arrange): HomeMaybePromise<boolean | void>;
  removeTopic(sessionId: string): HomeMaybePromise<boolean | void>;
  restoreTopic(sessionId: string): HomeMaybePromise<boolean | void>;
  eraseTopic(sessionId: string): HomeMaybePromise<boolean | void>;
  openTopic(sessionId: string, target?: HomeOpenTarget): HomeMaybePromise<void>;
  openRecall(): HomeMaybePromise<void>;
  openSample?(onChooseTopic: () => void): HomeMaybePromise<void>;
  getVoiceSummary?(): HomeVoiceSummary;
}

/** Shared mutations keep the Resume card, shelf filters and undo bar in sync. */
export interface TopicActions {
  arrange(topic: StudyTopic, change: Arrange): void;
  remove(topic: StudyTopic, forever: boolean): HomeMaybePromise<boolean | void>;
  dismissRemoved?(): void;
}

export interface HomeComposerSlotOptions {
  readonly first: boolean;
  readonly onBusyChange: (busy: boolean) => void;
  readonly onDraftChange: (hasText: boolean) => void;
  readonly component: Component;
}

export interface HomeComposerSlotResult {
  prefillTopic?: (intake: GrindPrefill) => void;
  refresh?: () => void;
  setFirst?: (first: boolean) => void;
  dispose?: () => void;
}

export type HomeComposerSlot = (
  host: HTMLElement,
  options: HomeComposerSlotOptions,
) => HomeComposerSlotResult;
