import type { CourseKind, CourseSource } from '../../contracts/controller';
import type { MaterialAdoption } from '../../core/web/materials';
import type { MaterialsService } from '../web/MaterialsSearchComponent';

/** What a tray item is made of. Same shapes the book model knows. */
export type ComposerBookKind = 'pdf' | 'word' | 'slides' | 'photos' | 'web' | 'text';

/** What the learner says this item is. The program guesses first; the learner has the final say. */
export type ComposerBookRole = 'book' | 'exam' | 'article';

/**
 * `reading`: the host is still reading it. `scan`: it is a scan whose words are not recognised yet.
 * `ready`: it can be learned from. `failed`: it could not be read.
 */
export type ComposerBookStatus = 'reading' | 'scan' | 'ready' | 'failed';

export type ComposerTicked = 'all' | 'some' | 'none';

/** One entry of a table of contents. `from` and `to` are sheet numbers, counted from 1. */
export interface ComposerTocNode {
  readonly title: string;
  readonly from: number;
  readonly to: number;
  /** For a branch this always follows from its leaves; the composer keeps it up to date. */
  readonly ticked: ComposerTicked;
  readonly children?: readonly ComposerTocNode[] | undefined;
}

/** `[from, to]`, sheet numbers counted from 1, both included. */
export type ComposerPageSpan = readonly [from: number, to: number];

export interface ComposerBookItem {
  readonly id: string;
  readonly name: string;
  readonly kind: ComposerBookKind;
  /** Defaults to `'book'`. */
  readonly role?: ComposerBookRole | undefined;
  readonly status: ComposerBookStatus;
  /** 0 to 1, while it is being read or recognised. */
  readonly progress?: number | undefined;
  /** Its first page, shown as the tilted cover. */
  readonly coverDataUrl?: string | undefined;
  /** How many sheets it has. */
  readonly pages?: number | undefined;
  /** Without a table of contents, the editable range defaults to the whole item. */
  readonly toc?: readonly ComposerTocNode[] | undefined;
  /** Keep editable ranges separate from the merged selection, including when adjacent. */
  readonly ranges?: readonly ComposerPageSpan[] | undefined;
  readonly byPage?: boolean | undefined;
  /** Explicitly cleared by the learner, distinct from an untouched table of contents. */
  readonly out?: boolean | undefined;
  readonly shift?: number | undefined;
  /** The sheets to learn. Follows the ticks when there is a table of contents. */
  readonly selectedPages?: readonly ComposerPageSpan[] | undefined;
  /** Why it could not be read, shown under its name. */
  readonly error?: string | undefined;
  /** The vault note or the outside file it came from. */
  readonly source?: string | undefined;
  /** Public search result, independent of the local file path. */
  readonly materialUrl?: string;
}

export interface ComposerVaultNoteOption {
  readonly path: string;
  readonly title: string;
  /** It is the note the learner has open right now. */
  readonly isActive?: boolean | undefined;
  readonly kind: 'note' | 'folder';
}

export interface ComposerStartPayload {
  readonly background?: string;
  readonly goal: string;
  readonly kind: CourseKind;
  readonly source?: CourseSource | undefined;
  /** The tray as it stands, ticks already written into each `toc` and `selectedPages`. */
  readonly books: readonly ComposerBookItem[];
}

export interface ComposerActions {
  /** Reject to say it did not start; the draft and the tray then stay as they are. */
  onStart(payload: ComposerStartPayload): Promise<void>;
  /** Read local files and say what became of each, in the order they were given. */
  onAttachFiles?(files: readonly File[]): Promise<readonly ComposerBookItem[]>;
  /** Notes and folders of the vault the learner may bring. */
  onPickVaultNotes?(): Promise<readonly ComposerVaultNoteOption[]>;
  /** Read one of those. Resolve `null` to say nothing was added. */
  onAttachVaultNote?(option: ComposerVaultNoteOption): Promise<ComposerBookItem | null>;
  /** Reuse the route's web service and its existing library-to-tray conversion. */
  readonly materials?: MaterialsService;
  onAdoptMaterial?(result: MaterialAdoption): ComposerBookItem | Promise<ComposerBookItem>;
  /** Show online courses in `host`. Return a function that takes them away again. */
  onOpenWebCourses?(host: HTMLElement, onAdopted: (book: ComposerBookItem) => void): void | (() => void);
  /** Recommend textbooks for `topic` in `host`. Return a function that takes them away again. */
  onOpenTextbooks?(host: HTMLElement, topic: string, onPicked: (book: ComposerBookItem) => void): void | (() => void);
  /** A `.json` course file someone shared. Reject to say it could not be imported. */
  onImportCourseFile?(file: File): Promise<void>;
  /** Runs confirmed local OCR on an unread scan and returns the refreshed tray item. */
  onRecognizeScan?(book: ComposerBookItem): Promise<ComposerBookItem | null>;
  onRemoveBook?(bookId: string): void;
  /** The note the learner has open, when there is one. */
  getActiveNoteSource?(): CourseSource | null;
  onDraftChange?(hasText: boolean): void;
  onBusyChange?(busy: boolean): void;
}
