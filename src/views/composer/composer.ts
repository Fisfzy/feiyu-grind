/**
 * "What do you want to learn today?": say a topic, pick a way to learn, and start. The foundations, the goal
 * and how much time there is are asked later with multiple choice questions. The markup, class names and
 * `data-*` follow the original `study/home.tsx`; everything the host does happens through `ComposerActions`.
 */
import { Component as ObsidianComponent } from 'obsidian';

import type { CourseKind, CourseSource } from '../../contracts/controller';
import type { GrindLocale } from '../../contracts/settings';
import { COURSE_KINDS } from '../../core/model/course/types';
import type { DesignIconName, DesignKit } from '../design/contracts';
import type { GrindPrefill } from '../home/intake';
import { createDiv, createEl, createSpan } from '../shared/dom';
import { droppedFolders } from './folder';
import { PaperPickerComponent } from './paperPicker';
import type { ComposerCopy } from './text';
import { composerText } from './text';
import type { ComposerDraft, ComposerSnapshot, ComposerTrayState } from './trayState';
import { articlesIn, broughtBooks, ComposerStore, examsIn, goalOf, TOPIC_MAX } from './trayState';
import type { ComposerActions, ComposerStartPayload } from './types';

export interface ComposerOptions {
  readonly kit: DesignKit;
  readonly actions: ComposerActions;
  readonly locale?: GrindLocale | undefined;
  /** The way of learning selected at first, `short` like the original's empty draft. */
  readonly kind?: CourseKind | undefined;
  /** The learner has no topics yet: suggested topics are shown under the form. */
  readonly first?: boolean | undefined;
}

const KIND_ICONS: Readonly<Record<CourseKind, DesignIconName>> = { short: 'spark', long: 'route', review: 'clock', paper: 'file' };

/** Why a course file someone shared could not be imported, as the original names it. */
type TakeTrouble = 'not-course' | 'newer' | 'broken';
/** Why a start did not work. */
type StartError = 'no-workspace' | 'model-gone' | 'failed';
type Trouble = { readonly scope: 'start'; readonly code: StartError } | { readonly scope: 'import'; readonly code: TakeTrouble | StartError };

const START_ERRORS: ReadonlySet<string> = new Set<string>(['no-workspace', 'model-gone', 'failed']);
const TAKE_ERRORS: ReadonlySet<string> = new Set<string>(['not-course', 'newer', 'broken']);

/** The keypresses that may start the course. `keyCode` is read through this shape: it is deprecated, yet still the only word some browsers say for it. */
export type EnterPress = Readonly<Pick<KeyboardEvent, 'key' | 'shiftKey' | 'isComposing'>> & { readonly keyCode?: number };

/** `Enter` starts the course: not with `shift`, and not the one an input method makes while it is still choosing a character (some browsers only say so with 229). */
export const submitsOnEnter = (event: EnterPress): boolean => event.key === 'Enter' && !event.shiftKey && !event.isComposing && event.keyCode !== 229;

/** One line, as in the host's own input box: line breaks become spaces, and no more than `TOPIC_MAX` characters. */
export const oneLine = (text: string): string => text.replace(/\n/g, ' ').slice(0, TOPIC_MAX);

/** What tells one material from another: the note, the folder, or the words themselves. */
const sourceKey = (source: CourseSource): string => (source.type === 'text' ? `text:${source.text}` : `${source.type}:${source.path}`);

/** Its name on the strip: the note's own name, or the first words of what was brought. */
function sourceName(source: CourseSource): string {
  if (source.type === 'text') {
    const words = source.text.trim();
    return words.length > 40 ? `${words.slice(0, 40)}…` : words;
  }
  return source.path.split(/[\\/]/).filter(Boolean).at(-1) ?? source.path;
}

const sourceIcon = (source: CourseSource): DesignIconName =>
  source.type === 'folder' ? 'folder' : source.type === 'text' ? 'chat' : 'note';

/** Whoever read the course file, or tried to start, may say why by `code`; anything else only "did not work". */
function troubleOf(error: unknown, scope: Trouble['scope']): Trouble {
  const raw = typeof error === 'object' && error !== null && 'code' in error ? error.code : undefined;
  const code = typeof raw === 'string' ? raw : undefined;
  if (scope === 'start') return { scope, code: code !== undefined && START_ERRORS.has(code) ? (code as StartError) : 'failed' };
  // As the original: a file the host could not make sense of is "broken", whatever it called that
  if (code === 'invalid-input') return { scope, code: 'broken' };
  const known = code !== undefined && (TAKE_ERRORS.has(code) || START_ERRORS.has(code)) ? code : 'failed';
  return { scope, code: known as TakeTrouble | StartError };
}

/** The types of text box the browser takes `Enter` in as "submit the form". */
const TEXT_BOX = new Set(['email', 'number', 'search', 'tel', 'text', 'url']);

export class ComposerComponent extends ObsidianComponent {
  readonly el: HTMLElement;
  readonly store: ComposerStore;
  readonly picker: PaperPickerComponent;
  private readonly kit: DesignKit;
  private readonly actions: ComposerActions;
  private locale: GrindLocale;
  private first: boolean;
  /** A start or an import is in flight: everything waits. */
  private starting = false;
  private showHint = false;
  private readonly lacks: HTMLParagraphElement;
  private trouble: Trouble | undefined;
  /** The note the learner has open, offered as the material to learn from. */
  private source: CourseSource | null = null;
  /** The material the learner sent away or learned from; the same one is not offered again. */
  private dismissed: string | undefined;
  private toldText: boolean | undefined;
  private toldBusy: boolean | undefined;
  private shown = false;
  private isLoaded = false;
  /** How many drag events are still over the composer; the overlay goes once the last one has left. */
  private dragDepth = 0;

  private readonly heading: HTMLHeadingElement;
  private readonly form: HTMLFormElement;
  private readonly text: HTMLTextAreaElement;
  private readonly background: HTMLTextAreaElement;
  private readonly go: HTMLButtonElement;
  private readonly kinds: HTMLFieldSetElement;
  private readonly kindInputs = new Map<CourseKind, HTMLInputElement>();
  private readonly kindWords = new Map<CourseKind, { readonly title: HTMLElement; readonly hint: HTMLElement }>();
  private material: HTMLParagraphElement | undefined;
  private materialKey = '';
  private materialLabel: HTMLSpanElement | undefined;
  private materialName: HTMLElement | undefined;
  private materialDrop: HTMLButtonElement | undefined;
  private error: HTMLParagraphElement | undefined;
  private ideas: HTMLDivElement | undefined;
  private ideasKey = '';
  private readonly topics = new WeakMap<HTMLButtonElement, string>();
  private drop: HTMLDivElement | undefined;

  /** Files dragged over the whole area are caught here, so the host's own input does not take them as well. */
  private readonly catches = {
    dragenter: (event: DragEvent): void => {
      this.takeDrag(event, () => {
        this.dragDepth += 1;
      });
    },
    dragover: (event: DragEvent): void => {
      this.takeDrag(event, () => {
        if (event.dataTransfer) event.dataTransfer.dropEffect = 'copy';
      });
    },
    dragleave: (event: DragEvent): void => {
      this.takeDrag(event, () => {
        this.dragDepth = Math.max(0, this.dragDepth - 1);
      });
    },
    drop: (event: DragEvent): void => {
      this.takeDrag(event, () => {
        const files = Array.from(event.dataTransfer?.files ?? []);
        this.dragDepth = 0;
        const folders = droppedFolders(event.dataTransfer?.items);
        if (folders) void this.picker.dropFolders(folders);
        else void this.picker.dropFiles(files);
      });
    },
  };

  constructor(parentEl: HTMLElement, options: ComposerOptions) {
    super();
    this.kit = options.kit;
    this.actions = options.actions;
    this.locale = options.locale ?? 'zh';
    this.first = options.first ?? false;
    this.store = new ComposerStore({ locale: this.locale, kind: options.kind });
    this.el = parentEl.appendChild(createEl('section', { className: 'dt2-home-new' }, parentEl.ownerDocument));
    const doc = this.el.ownerDocument;
    this.heading = this.el.appendChild(createEl('h2', { className: 'dt2-home-h' }, doc));
    this.form = createEl('form', { className: 'dt2-composer', attrs: { 'data-dt2-form': 'new-topic', 'data-ready': 'false' } }, doc);
    const ask = createDiv({ className: 'dt2-composer-ask' }, doc);
    this.text = createEl('textarea', { className: 'dt2-composer-text', attrs: { name: 'topic', rows: '1', maxlength: String(TOPIC_MAX) } }, doc);
    this.go = createEl('button', { className: 'dt2-btn dt2-composer-go', attrs: { type: 'submit', 'data-dt2-action': 'start-topic' } }, doc);
    ask.append(this.text, this.go);
    this.lacks = createEl('p', { className: 'dt2-composer-lacks', attrs: { role: 'status' } }, doc);
    this.form.append(ask, this.lacks);
    this.background = createEl('textarea', {
      className: 'dt2-composer-brief', attrs: { name: 'background', rows: '2', maxlength: String(TOPIC_MAX) },
    }, doc);
    this.kinds = createEl('fieldset', { className: 'dt2-kinds' }, doc);
    for (const kind of COURSE_KINDS) {
      const label = createEl('label', { className: 'dt2-kind' }, doc);
      const input = createEl('input', { attrs: { type: 'radio', name: 'kind', value: kind } }, doc);
      const words = createSpan({}, doc);
      const title = createEl('b', {}, doc);
      const hint = createEl('small', {}, doc);
      words.append(title, hint);
      label.append(input, this.kit.createIcon(doc, KIND_ICONS[kind], 20), words);
      this.kindInputs.set(kind, input);
      this.kindWords.set(kind, { title, hint });
      this.kinds.appendChild(label);
    }
    this.picker = new PaperPickerComponent(this.form, {
      kit: this.kit,
      store: this.store,
      actions: this.actions,
      getLocale: () => this.locale,
      isLocked: () => this.starting,
      onImportCourse: options.actions.onImportCourseFile ? (file) => this.importCourse(file) : undefined,
    });
    this.form.appendChild(this.kinds);
    this.el.appendChild(this.form);
  }

  override onload(): void {
    super.onload();
    this.isLoaded = true;
    this.addChild(this.picker);
    this.register(this.store.subscribe(() => this.render()));
    this.registerDomEvent(this.form, 'submit', (event) => {
      event.preventDefault();
      void this.start();
    });
    // The panels the host draws sit inside this form; the browser takes Enter in one of their text boxes as "submit"
    this.registerDomEvent(this.form, 'keydown', (event) => this.keepEnter(event));
    this.registerDomEvent(this.text, 'keydown', (event) => {
      // The input method's own Enter is left alone
      if (!submitsOnEnter(event)) return;
      event.preventDefault();
      void this.start();
    });
    this.registerDomEvent(this.text, 'input', () => this.edit(this.text.value));
    this.registerDomEvent(this.background, 'input', () => this.store.setBackground(this.background.value));
    this.registerDomEvent(this.kinds, 'change', (event) => this.choose(event));
    this.registerDomEvent(this.el, 'click', (event) => this.onClick(event));
    this.registerDomEvent(this.el, 'dragenter', this.catches.dragenter);
    this.registerDomEvent(this.el, 'dragover', this.catches.dragover);
    this.registerDomEvent(this.el, 'dragleave', this.catches.dragleave);
    this.registerDomEvent(this.el, 'drop', this.catches.drop);
    this.render();
    this.shown = true;
  }

  override onunload(): void {
    this.isLoaded = false;
    this.el.remove();
    super.onunload();
  }

  get snapshot(): ComposerSnapshot {
    return this.store.getSnapshot();
  }

  setLocale(locale: GrindLocale): void {
    if (locale === this.locale) return;
    this.locale = locale;
    this.store.setLocale(locale);
    this.render();
  }

  /** Whether the suggested topics are shown (only with nothing brought along). */
  setFirst(first: boolean): void {
    if (first === this.first) return;
    this.first = first;
    this.render();
  }

  prefillTopic({ topic, background }: GrindPrefill): void {
    this.trouble = undefined;
    this.showHint = false;
    const source = this.actions.getActiveNoteSource?.();
    if (source) this.dismissed = sourceKey(source);
    this.store.prefillTopic({ topic: oneLine(topic), background });
    if (this.isLoaded) this.look();
  }

  /** The cursor in the topic box. */
  focus(): void {
    this.text.focus();
  }

  /** Draws the form as it stands. Only what changed is touched, so the caret in the topic box stays where it is. */
  render(): void {
    if (!this.isLoaded) return;
    const copy = composerText(this.locale);
    const { draft, books, tray, missing, ready } = this.store.getSnapshot();
    const exams = examsIn(books).length > 0;
    const articles = articlesIn(books).length > 0;

    this.offerSource();
    this.drawMaterial(copy);
    this.heading.textContent = copy.newHeading;
    // With material the placeholder says what may be written about it; without, what to learn
    this.text.placeholder = tray === 'none' ? copy.topicPlaceholders[draft.kind] : exams ? copy.books.exam.topic : articles ? copy.books.article.topic : draft.kind === 'review' ? copy.books.scope : copy.books.topic;
    this.text.setAttribute('aria-label', copy.topic);
    this.text.disabled = this.starting;
    if (this.text.value !== draft.topic) this.text.value = draft.topic;
    if (draft.background === undefined) {
      this.background.remove();
    } else {
      if (!this.background.parentElement) this.lacks.after(this.background);
      this.background.placeholder = copy.requirementsPlaceholder;
      this.background.setAttribute('aria-label', copy.requirements);
      this.background.disabled = this.starting;
      if (this.background.value !== draft.background) this.background.value = draft.background;
    }
    this.go.className = ready ? 'dt2-btn dt2-btn-accent dt2-composer-go' : 'dt2-btn dt2-composer-go';
    this.go.disabled = this.starting;
    this.go.textContent = this.starting ? copy.starting : tray === 'wait' ? copy.books.wait : copy.start;
    if (ready) this.showHint = false;
    const why = ready ? undefined : this.goWhy(tray, missing, copy) ??
      (this.first && copy.ideas[draft.kind].length ? copy.sayFirstIdeas : copy.sayFirst);
    this.lacks.hidden = !this.showHint;
    this.lacks.textContent = this.showHint ? why ?? '' : '';
    if (why) this.go.title = why;
    else this.go.removeAttribute('title');
    this.form.setAttribute('data-ready', String(ready));
    this.drawKinds(copy, draft.kind);
    this.drawError(copy);
    this.drawIdeas(copy, draft, tray);
    this.picker.render();

    const hasText = draft.topic.trim() !== '';
    if (hasText !== this.toldText) {
      this.toldText = hasText;
      this.actions.onDraftChange?.(hasText);
    }
    // While material sits on the tray, or a start is on its way, the one blue button of the home belongs to "Start"
    const busy = this.starting || tray !== 'none';
    if (busy !== this.toldBusy) {
      this.toldBusy = busy;
      this.actions.onBusyChange?.(busy);
    }
  }

  /* -------------------------------------------------------------------------------------------- starting */

  /** An idea is a topic of its own: whatever material was brought along is left out. When it does not start, it stays in the topic box. */
  private start(idea?: string): Promise<void> {
    if (this.starting) return Promise.resolve();
    if (idea !== undefined) {
      if (this.source) this.dismissed = sourceKey(this.source);
      this.trouble = undefined;
      this.store.setTopic(idea);
    }
    const { ready, tray, missing } = this.store.getSnapshot();
    if (!ready) {
      this.showHint = true;
      this.render();
      if (tray === 'none' && !missing) this.text.focus({ preventScroll: true });
      return Promise.resolve();
    }
    const payload = this.payload();
    return this.begin('start', () => this.actions.onStart(payload), () => {
      if (payload.source) this.dismissed = sourceKey(payload.source);
      // The course started: the tray is cleared and the topic box is empty again; the way of learning stays
      this.picker.clearFolder();
      this.picker.clearMaterials();
      this.store.resetAfterStart();
    });
  }

  private payload(): ComposerStartPayload {
    const { draft, books } = this.store.getSnapshot();
    const source = this.source ?? undefined;
    const background = draft.background?.trim();
    return {
      goal: goalOf(this.locale, draft.topic, books), kind: draft.kind, books: broughtBooks(books),
      ...(background ? { background } : {}), ...(source ? { source } : {}),
    };
  }

  /** A `.json` course file someone shared, chosen or dropped. */
  private importCourse(file: File): Promise<void> {
    const take = this.actions.onImportCourseFile?.bind(this.actions);
    if (!take) return Promise.resolve();
    return this.begin('import', () => take(file));
  }

  /** While it runs everything waits and the error line is cleared; when it fails, the draft and the tray stay as they are. */
  private async begin(scope: Trouble['scope'], work: () => Promise<void>, done?: () => void): Promise<void> {
    if (this.starting) return;
    this.starting = true;
    this.trouble = undefined;
    this.render();
    try {
      await work();
      if (this.isLoaded) done?.();
    } catch (error) {
      if (this.isLoaded) this.trouble = troubleOf(error, scope);
    } finally {
      this.starting = false;
      if (this.isLoaded) this.render();
    }
  }

  private edit(value: string): void {
    this.trouble = undefined;
    this.store.setTopic(oneLine(value));
  }

  private choose(event: Event): void {
    const input = event.target as HTMLInputElement | null;
    const kind = COURSE_KINDS.find((one) => one === input?.value);
    if (!kind) return;
    this.trouble = undefined;
    this.store.chooseKind(kind);
  }

  private onClick(event: MouseEvent): void {
    const target = event.target as Element | null;
    if (!target || typeof target.closest !== 'function') return;
    if (target.closest('[data-dt2-action="drop-material"]')) {
      this.dismiss();
      return;
    }
    const idea = target.closest<HTMLButtonElement>('button.dt2-idea');
    const topic = idea ? this.topics.get(idea) : undefined;
    if (topic !== undefined) void this.start(topic);
  }

  /** "Do not use this material": it is not offered again while the same one is open. */
  private dismiss(): void {
    if (this.source) this.dismissed = sourceKey(this.source);
    this.source = null;
    this.render();
  }

  /** What is missing when Start is pressed. */
  private goWhy(tray: ComposerTrayState, missing: boolean, copy: ComposerCopy): string | undefined {
    if (tray === 'wait') return copy.books.wait;
    if (tray === 'scan') return copy.books.scan.first;
    if (tray === 'pick') return copy.books.pick;
    if (missing) return tray === 'none' ? copy.books.article.first : copy.books.article.which;
    return undefined;
  }

  /** Enter in a text box of a hosted panel is the panel's own; the form is kept from taking it as "start". */
  private keepEnter(event: KeyboardEvent): void {
    if (!submitsOnEnter(event)) return;
    const target = event.target as HTMLInputElement | null;
    if (target?.tagName !== 'INPUT' || !TEXT_BOX.has(target.type)) return;
    event.preventDefault();
  }

  /* ------------------------------------------------------------------------------------------------ pieces */

  /** The note the learner has open now, unless it is the one they sent away. */
  private offerSource(): void {
    const next = this.actions.getActiveNoteSource?.() ?? null;
    this.source = next && sourceKey(next) !== this.dismissed ? next : null;
  }

  private drawMaterial(copy: ComposerCopy): void {
    const source = this.source;
    const key = source ? sourceKey(source) : '';
    if (key !== this.materialKey) {
      this.material?.remove();
      this.material = undefined;
      this.materialLabel = undefined;
      this.materialName = undefined;
      this.materialDrop = undefined;
      this.materialKey = key;
      if (!source) return;
      const doc = this.el.ownerDocument;
      const material = createEl('p', { className: 'dt2-material' }, doc);
      const label = createSpan({}, doc);
      const name = createEl('b', {}, doc);
      const drop = createEl('button', { className: 'dt2-btn dt2-btn-quiet dt2-btn-icon', attrs: { type: 'button', 'data-dt2-action': 'drop-material' } }, doc);
      drop.appendChild(this.kit.createIcon(doc, 'close', 14));
      material.append(this.kit.createIcon(doc, sourceIcon(source), 16), label, name, drop);
      this.material = material;
      this.materialLabel = label;
      this.materialName = name;
      this.materialDrop = drop;
      this.form.prepend(material);
      // Came with material while already here: the filled-in part is where to look
      if (this.shown) this.look();
    }
    const material = this.material;
    if (!material || !source) return;
    material.setAttribute('data-dt2-material', source.type);
    if (this.materialLabel) this.materialLabel.textContent = copy.material[source.type];
    if (this.materialName) this.materialName.textContent = sourceName(source);
    if (this.materialDrop) {
      this.materialDrop.disabled = this.starting;
      this.materialDrop.setAttribute('aria-label', copy.dropMaterial);
      this.materialDrop.title = copy.dropMaterial;
    }
  }

  private drawKinds(copy: ComposerCopy, kind: CourseKind): void {
    this.kinds.setAttribute('aria-label', copy.switchLabel);
    this.kinds.disabled = this.starting;
    for (const [one, input] of this.kindInputs) {
      input.checked = one === kind;
      const words = this.kindWords.get(one);
      if (!words) continue;
      words.title.textContent = copy.kinds[one];
      words.hint.textContent = copy.kindHints[one];
    }
  }

  private drawError(copy: ComposerCopy): void {
    const said = this.troubleText(copy);
    if (!said) {
      this.error?.remove();
      this.error = undefined;
      return;
    }
    if (!this.error) {
      this.error = createEl('p', { className: 'dt2-error', attrs: { role: 'alert' } }, this.el.ownerDocument);
      // Between the form and the suggested topics
      this.el.insertBefore(this.error, this.ideas ?? null);
    }
    this.error.textContent = said;
  }

  /** What went wrong, in the learner's own words: the file was not a course, or it simply did not work. */
  private troubleText(copy: ComposerCopy): string | undefined {
    const trouble = this.trouble;
    if (!trouble) return undefined;
    if (trouble.scope === 'import' && (trouble.code === 'not-course' || trouble.code === 'newer' || trouble.code === 'broken')) return copy.take.trouble[trouble.code];
    return trouble.code === 'no-workspace' ? copy.noWorkspace : trouble.code === 'model-gone' ? copy.startGone : copy.startFailed;
  }

  /** Only the first time, and only with nothing brought: with material, the material is what is learned. */
  private drawIdeas(copy: ComposerCopy, draft: ComposerDraft, tray: ComposerTrayState): void {
    const topics = copy.ideas[draft.kind];
    if (!this.first || tray !== 'none' || topics.length === 0) {
      this.ideas?.remove();
      this.ideas = undefined;
      this.ideasKey = '';
      return;
    }
    const key = `${this.locale}|${draft.kind}`;
    const ideas = this.ideasKey === key && this.ideas ? this.ideas : this.buildIdeas(key, topics, copy);
    const heading = ideas.firstElementChild;
    if (heading) heading.textContent = copy.ideasLabel;
    ideas.setAttribute('aria-label', copy.ideasLabel);
    for (const button of ideas.querySelectorAll<HTMLButtonElement>('button.dt2-idea')) {
      button.disabled = this.starting;
      const topic = this.topics.get(button);
      const words = button.querySelector(':scope > span:last-child');
      if (words && topic !== undefined) words.textContent = this.starting && draft.topic === topic ? copy.starting : topic;
    }
  }

  private buildIdeas(key: string, topics: readonly string[], copy: ComposerCopy): HTMLDivElement {
    this.ideas?.remove();
    const doc = this.el.ownerDocument;
    const ideas = createDiv({ className: 'dt2-ideas', attrs: { role: 'group', 'aria-label': copy.ideasLabel } }, doc);
    ideas.appendChild(createEl('p', { className: 'dt2-ideas-h', text: copy.ideasLabel }, doc));
    topics.forEach((topic, at) => {
      const button = createEl('button', { className: 'dt2-idea', attrs: { type: 'button' } }, doc);
      // Each one is printed a little after the one before it
      button.style.setProperty('--n', String(at));
      button.append(this.kit.createCover(doc, topic, { draw: true }), createSpan({ text: topic }, doc));
      this.topics.set(button, topic);
      ideas.appendChild(button);
    });
    this.ideas = ideas;
    this.ideasKey = key;
    this.el.appendChild(ideas);
    return ideas;
  }

  /** The amber overlay over the form while files are held over the area. */
  private setOver(over: boolean): void {
    if (over === (this.drop !== undefined)) return;
    this.drop?.remove();
    this.drop = undefined;
    if (!over) return;
    const doc = this.el.ownerDocument;
    const copy = composerText(this.locale);
    this.drop = createDiv({ className: 'dt2-drop', attrs: { 'aria-hidden': 'true' } }, doc);
    this.drop.append(this.kit.createIcon(doc, 'book', 30), createEl('b', { text: copy.books.drop }, doc), createSpan({ text: copy.books.dropHint }, doc));
    this.form.appendChild(this.drop);
  }

  private takeDrag(event: DragEvent, then: () => void): void {
    // Only files are caught; text dragged around stays with the host
    const types = event.dataTransfer?.types;
    if (!types || !Array.from(types).includes('Files')) return;
    event.preventDefault();
    event.stopPropagation();
    then();
    this.setOver(this.dragDepth > 0);
  }

  /** Bringing material along: bring the form into view and put the cursor in the topic box. */
  private look(): void {
    const form = this.form as HTMLFormElement & { scrollIntoView?: (options?: ScrollIntoViewOptions) => void };
    try {
      form.scrollIntoView?.({ block: 'center' });
    } catch {
      // Somewhere that cannot scroll
    }
    try {
      this.text.focus({ preventScroll: true });
    } catch {
      this.text.focus();
    }
  }
}
