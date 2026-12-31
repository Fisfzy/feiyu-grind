/**
 * The tutor: a small face with three moods, the whole figure standing beside the placement, and a new cheer pose on
 * the home page every day. Credits and license: `art/README.md`.
 */
import cheerFist from './art/cheer-fist.webp';
import cheerRead from './art/cheer-read.webp';
import cheerTea from './art/cheer-tea.webp';
import aha from './art/react-aha.webp';
import bye from './art/react-bye.webp';
import miss from './art/react-miss.webp';
import right from './art/react-right.webp';
import wonder from './art/react-think.webp';
import figure from './art/tutor.webp';
import calm from './art/tutor-calm.webp';
import talk from './art/tutor-talk.webp';
import think from './art/tutor-think.webp';
import wechatGroup from './art/wechat-group.webp';
import type { TutorMood, TutorReactionKind } from './contracts';
import { isPlain } from './plain';

export interface TutorFaceOptions {
  readonly mood?: TutorMood;
  readonly size?: number;
}

function picture(doc: Document, src: string): HTMLImageElement {
  const img = doc.createElement('img');
  img.setAttribute('src', src);
  img.setAttribute('alt', '');
  img.setAttribute('draggable', 'false');
  return img;
}

/** While speaking, the open-mouth and closed-mouth pictures take turns showing. */
export function createTutorFace(doc: Document, options: TutorFaceOptions = {}): HTMLElement | null {
  const { mood = 'calm', size } = options;
  // In simple mode only a moving dot is left while she is "thinking", so it never looks stuck.
  if (isPlain()) return mood === 'think' ? thinking(doc) : null;
  const face = doc.createElement('i');
  face.className = 'dt2-face';
  face.setAttribute('data-mood', mood);
  face.setAttribute('aria-hidden', 'true');
  if (size !== undefined) {
    face.style.setProperty('width', `${size}px`);
    face.style.setProperty('height', `${size}px`);
  }
  face.appendChild(picture(doc, mood === 'think' ? think : calm));
  if (mood === 'talk') {
    const open = picture(doc, talk);
    open.className = 'dt2-face-open';
    face.appendChild(open);
  }
  return face;
}

function thinking(doc: Document): HTMLElement {
  const dot = doc.createElement('i');
  dot.className = 'dt2-thinking';
  dot.setAttribute('aria-hidden', 'true');
  return dot;
}

const REACTIONS: Record<TutorReactionKind, string> = { think: wonder, aha, right, miss, bye };

/** Reactions during a lesson: thinking, got it, guessed right, missed, class over. Words beside it say the same thing, so screen readers skip it. */
export function createTutorReaction(doc: Document, kind: TutorReactionKind): HTMLImageElement | null {
  if (isPlain()) return null;
  const img = picture(doc, REACTIONS[kind]);
  img.className = 'dt2-react';
  img.setAttribute('data-dt2-react', kind);
  return img;
}

interface Cheer {
  readonly src: string;
  /** The picture is only painted down to the hem, so it has to stand behind the card below. */
  readonly behind?: boolean;
}

const CHEERS: readonly Cheer[] = [{ src: cheerRead }, { src: cheerFist, behind: true }, { src: cheerTea, behind: true }];

/** `turn` is the day number. */
export function createCheerFigure(doc: Document, turn: number): HTMLImageElement | null {
  if (isPlain()) return null;
  const at = Number.isFinite(turn) ? ((turn % CHEERS.length) + CHEERS.length) % CHEERS.length : 0;
  const cheer = CHEERS[at];
  if (!cheer) return null;
  const img = picture(doc, cheer.src);
  img.className = 'dt2-tutor';
  if (cheer.behind) img.setAttribute('data-behind', '');
  return img;
}

export function createTutorFigure(doc: Document): HTMLImageElement | null {
  if (isPlain()) return null;
  const img = picture(doc, figure);
  img.className = 'dt2-tutor';
  return img;
}

export const getGroupCodeSrc = (): string => wechatGroup;
