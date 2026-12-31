export type DesignIconName =
  | 'back'
  | 'forward'
  | 'plus'
  | 'board'
  | 'quiz'
  | 'hand'
  | 'circle'
  | 'chat'
  | 'exit'
  | 'close'
  | 'check'
  | 'send'
  | 'sound'
  | 'mic'
  | 'keys'
  | 'mute'
  | 'tune'
  | 'share'
  | 'up'
  | 'down'
  | 'trash'
  | 'edit'
  | 'refresh'
  | 'split'
  | 'clock'
  | 'route'
  | 'alert'
  | 'list'
  | 'more'
  | 'pin'
  | 'box'
  | 'globe'
  | 'search'
  | 'eye'
  | 'hide'
  | 'copy'
  | 'folder'
  | 'book'
  | 'file'
  | 'note'
  | 'move'
  | 'marker'
  | 'eraser'
  | 'type'
  | 'undo'
  | 'cut'
  | 'spark'
  | 'play'
  | 'pause'
  | 'prev'
  | 'next';

export type DesignPalette = 'sea' | 'coral' | 'sun' | 'leaf' | 'slate';

export type DesignSubject =
  | 'math'
  | 'stats'
  | 'ai'
  | 'code'
  | 'hardware'
  | 'network'
  | 'engineering'
  | 'physics'
  | 'astronomy'
  | 'chemistry'
  | 'biology'
  | 'medicine'
  | 'geography'
  | 'psychology'
  | 'economy'
  | 'business'
  | 'history'
  | 'law'
  | 'philosophy'
  | 'language'
  | 'art'
  | 'music'
  | 'sport'
  | 'life'
  | 'other';

export type TutorMood = 'calm' | 'talk' | 'think';
export type TutorReactionKind = 'think' | 'aha' | 'right' | 'miss' | 'bye';

export interface DesignKit {
  createIcon(doc: Document, name: DesignIconName, size?: number): SVGSVGElement;
  subjectOf(title: string): DesignSubject;
  paletteOf(title: string): DesignPalette;
  coverSrcOf(title: string): string;
  createCover(doc: Document, title: string, options?: { readonly draw?: boolean; readonly className?: string }): HTMLElement;
  createTutorFace(doc: Document, options?: { readonly mood?: TutorMood; readonly size?: number }): HTMLElement | null;
  createTutorReaction(doc: Document, kind: TutorReactionKind): HTMLImageElement | null;
  createCheerFigure(doc: Document, turn: number): HTMLImageElement | null;
  createTutorFigure(doc: Document): HTMLImageElement | null;
  createLine(doc: Document, text: string): DocumentFragment;
  isPlain(): boolean;
  setPlain(next: boolean): void;
  subscribePlain(listener: () => void): () => void;
  isGlass(): boolean;
  setGlass(next: boolean): void;
  subscribeGlass(listener: () => void): () => void;
  applyBackdrop(pageEl: HTMLElement): () => void;
  getGroupCodeSrc(): string;
}
