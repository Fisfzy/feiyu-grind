import type { App } from 'obsidian';
import { Component } from 'obsidian';

import type { CourseId } from '@/contracts/ids';
import type { GrindLocale } from '@/contracts/settings';
import { parseCoursePackage } from '@/core/export/coursePackage';
import type { DownloadRequest, ExportArtifact } from '@/core/export/service';
import { browserDownload } from '@/core/export/service';
import type { DshMigrationReport } from '@/core/migration/types';
import type { SharedCourse } from '@/core/model/course/shared';
import { clearChildren, createDiv, createEl, createSpan, grindClass } from '@/views/shared/dom';

import { printHtmlInHiddenFrame } from './print';
import type { ShareText } from './text';
import { shareText } from './text';

export interface SharePanelHandlers {
  exportLessonMarkdown?(courseId: CourseId, lessonId: string, audience: 'self' | 'public'): Promise<ExportArtifact>;
  exportCheatSheet?(courseId: CourseId): Promise<ExportArtifact>;
  exportPersonalNotesMarkdown?(courseId: CourseId, lessonId: string): Promise<ExportArtifact>;
  exportSharedLessonHtml?(courseId: CourseId, lessonId: string): Promise<ExportArtifact>;
  exportPersonalNotesHtml?(courseId: CourseId, lessonId: string): Promise<ExportArtifact>;
  exportCoursePackage?(courseId: CourseId): Promise<ExportArtifact>;
  exportPrint?(courseId: CourseId, lessonId?: string): Promise<ExportArtifact>;
  saveToVault?(artifact: ExportArtifact): Promise<ExportArtifact | string | void>;
  importCoursePackage?(file: SharedCourse): Promise<unknown>;
  confirmImportedCourse?(imported: unknown): Promise<unknown>;
  migrateDsh?(sourceDir: string): Promise<DshMigrationReport>;
  pickDshDirectory?(): Promise<string | undefined>;
  readPackageFile?(file: File): Promise<string>;
}

export interface SharePanelOptions {
  readonly app?: App;
  readonly locale?: GrindLocale;
  readonly courseId?: CourseId;
  readonly lessonId?: string;
  readonly courseTitle?: string;
  readonly defaultDshSourceDir?: string;
  readonly handlers?: SharePanelHandlers;
  readonly download?: (request: DownloadRequest) => Promise<void> | void;
  readonly openPrint?: (html: string, title: string) => Promise<void> | void;
}

type ActionKind = 'public' | 'private';

interface ActionButtonSpec {
  readonly key: string;
  readonly label: string;
  readonly audience: ActionKind;
  readonly lessonRequired: boolean;
  readonly run: () => Promise<ExportArtifact>;
}

export class SharePanel extends Component {
  readonly el: HTMLElement;
  private readonly options: SharePanelOptions;
  private readonly handlers: SharePanelHandlers;
  private readonly copy: ShareText;
  private readonly locale: GrindLocale;
  private readonly disposers: (() => void)[] = [];
  private statusEl: HTMLElement | null = null;
  private alertEl: HTMLElement | null = null;
  private artifactHost: HTMLElement | null = null;
  private importHost: HTMLElement | null = null;
  private dshHost: HTMLElement | null = null;
  private currentArtifact: ExportArtifact | null = null;
  private importedResult: unknown;
  private hasImportedResult = false;
  private selectedFile: File | null = null;
  private pending: Promise<void> = Promise.resolve();
  private disposed = false;

  constructor(parentEl: HTMLElement | null, options: SharePanelOptions = {}) {
    super();
    this.options = options;
    this.handlers = options.handlers ?? {};
    this.locale = options.locale ?? 'zh';
    this.copy = shareText(this.locale);
    const doc = parentEl?.ownerDocument ?? (typeof activeDocument !== 'undefined' ? activeDocument : window.document);
    this.el = createDiv({
      className: grindClass('share-panel'),
      attrs: { 'data-locale': this.locale },
    }, doc);
    if (parentEl) parentEl.appendChild(this.el);
    this.render();
    this.register(() => this.cleanupListeners());
  }

  override onunload(): void {
    this.dispose();
    super.onunload();
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.cleanupListeners();
    this.el.remove();
  }

  private cleanupListeners(): void {
    for (const dispose of this.disposers.splice(0)) {
      try {
        dispose();
      } catch {
        // Continue cleanup.
      }
    }
  }

  private on<K extends keyof HTMLElementEventMap>(target: HTMLElement, type: K, listener: (event: HTMLElementEventMap[K]) => void): void {
    target.addEventListener(type, listener);
    this.disposers.push(() => target.removeEventListener(type, listener));
  }

  whenIdle(): Promise<void> {
    return this.pending;
  }

  private enqueue(task: () => Promise<void>): void {
    const run = this.pending.then(task, task).catch((error: unknown) => this.showError(error));
    this.pending = run;
  }

  private showStatus(message: string): void {
    if (this.statusEl) this.statusEl.textContent = message;
  }

  private showError(error: unknown): void {
    const message = error instanceof Error && error.message.trim() ? error.message : this.copy.failed;
    if (this.alertEl) this.alertEl.textContent = `${this.copy.failed}：${message}`;
    this.showStatus('');
  }

  private clearAlert(): void {
    if (this.alertEl) this.alertEl.textContent = '';
  }

  private makeButton(parent: HTMLElement, label: string, action: string, run: () => Promise<void>, className = ''): HTMLButtonElement {
    const button = createEl('button', {
      className: `${grindClass('share-button')}${className ? ` ${className}` : ''}`,
      text: label,
      attrs: { type: 'button', 'data-action': action },
    }, parent.ownerDocument);
    this.on(button, 'click', () => {
      this.enqueue(async () => {
        if (this.disposed) return;
        this.clearAlert();
        this.showStatus(this.copy.busy);
        await run();
      });
    });
    parent.appendChild(button);
    return button;
  }

  render(): void {
    clearChildren(this.el);
    this.disposers.splice(0).forEach((dispose) => dispose());
    if (this.disposed) return;

    const doc = this.el.ownerDocument;
    if (!this.el.closest('.dsh-grind-share-modal')) {
      this.el.appendChild(createEl('h2', { className: grindClass('share-title'), text: this.copy.title }, doc));
    }
    if (this.options.courseId) {
      const privacyBox = createDiv({ className: grindClass('share-privacy'), attrs: { role: 'note' } }, doc);
      privacyBox.appendChild(createDiv({ className: grindClass('share-privacy-public'), text: this.copy.publicShareWarning }, doc));
      privacyBox.appendChild(createDiv({ className: grindClass('share-privacy-personal'), text: this.copy.personalNotesWarning }, doc));
      this.el.appendChild(privacyBox);
    }

    this.renderCoursePackageSection(doc);
    if (this.options.courseId) this.renderLessonSection(doc, this.options.courseId);
    this.renderDshSection(doc);

    this.artifactHost = createDiv({ className: grindClass('share-artifact') }, doc);
    this.el.appendChild(this.artifactHost);
    this.statusEl = createDiv({ className: grindClass('share-status'), attrs: { role: 'status', 'aria-live': 'polite' } }, doc);
    this.alertEl = createDiv({ className: grindClass('share-alert'), attrs: { role: 'alert' } }, doc);
    this.el.appendChild(this.statusEl);
    this.el.appendChild(this.alertEl);
  }

  private renderCoursePackageSection(doc: Document): void {
    const section = createDiv({ className: grindClass('share-course-package'), attrs: { 'data-section': 'course-package' } }, doc);
    section.appendChild(createEl('h3', { text: this.copy.coursePackageTitle }, doc));
    section.appendChild(createDiv({ className: grindClass('share-section-note'), text: this.copy.coursePackageNote }, doc));

    if (this.options.courseId && this.handlers.exportCoursePackage) {
      this.makeButton(section, this.copy.exportCoursePackage, 'export-course-package', async () => {
        const artifact = await this.handlers.exportCoursePackage!(this.options.courseId!);
        this.presentArtifact(artifact, 'public');
      });
    }

    const fileLabel = createEl('label', { className: grindClass('share-file-label'), text: this.copy.chooseCourseFile }, doc);
    section.appendChild(fileLabel);
    const fileInput = createEl('input', { attrs: { type: 'file', accept: '.json,application/json', 'data-action': 'import-course-package-file' } }, doc);
    this.on(fileInput, 'change', () => {
      const file = fileInput.files?.[0] ?? null;
      this.selectedFile = file;
      if (file) this.showStatus(this.copy.loadedFile(file.name));
    });
    fileLabel.appendChild(fileInput);

    if (this.handlers.importCoursePackage) {
      this.makeButton(section, this.copy.importCoursePackage, 'import-course-package', async () => {
        if (!this.selectedFile) throw new Error(this.copy.invalidPackage);
        const raw = await this.readFileText(this.selectedFile);
        let parsed: SharedCourse;
        try {
          parsed = parseCoursePackage(raw);
        } catch (error) {
          this.showStatus('');
          if (this.alertEl) this.alertEl.textContent = `${this.copy.invalidPackage} ${error instanceof Error ? error.message : ''}`.trim();
          return;
        }
        const result = await this.handlers.importCoursePackage!(parsed);
        this.importedResult = result;
        this.hasImportedResult = true;
        this.renderImportResult();
        this.showStatus(this.copy.importedDraftReady);
      });
    }

    this.importHost = createDiv({ className: grindClass('share-import-result') }, doc);
    section.appendChild(this.importHost);
    this.el.appendChild(section);
  }

  private renderImportResult(): void {
    if (!this.importHost) return;
    clearChildren(this.importHost);
    if (!this.hasImportedResult) return;
    const result = this.importedResult as { courseId?: string; view?: { lessons?: readonly { title: string }[] } } | undefined;
    const lessons = result?.view?.lessons ?? [];
    const list = createEl('ol', { className: grindClass('share-import-lessons') }, this.el.ownerDocument);
    for (const lesson of lessons.slice(0, 50)) list.appendChild(createEl('li', { text: lesson.title }, this.el.ownerDocument));
    this.importHost.appendChild(list);
    if (this.handlers.confirmImportedCourse && this.hasImportedResult) {
      this.makeButton(this.importHost, this.copy.confirmImportedCourse, 'confirm-imported-course', async () => {
        await this.handlers.confirmImportedCourse!(this.importedResult);
        this.showStatus(this.copy.done);
      });
    }
  }

  private renderLessonSection(doc: Document, courseId: CourseId): void {
    const section = createDiv({ className: grindClass('share-lesson'), attrs: { 'data-section': 'lesson' } }, doc);
    section.appendChild(createEl('h3', { text: this.copy.lessonTitle }, doc));
    const lessonId = this.options.lessonId;

    const specs: ActionButtonSpec[] = [];
    if (lessonId && this.handlers.exportLessonMarkdown) {
      specs.push({
        key: 'export-lesson-markdown', label: this.copy.lessonMarkdown, audience: 'private', lessonRequired: true,
        run: () => this.handlers.exportLessonMarkdown!(courseId, lessonId, 'self'),
      });
    }
    if (this.handlers.exportCheatSheet) {
      specs.push({
        key: 'export-cheat-sheet', label: this.copy.cheatSheet, audience: 'private', lessonRequired: false,
        run: () => this.handlers.exportCheatSheet!(courseId),
      });
    }
    if (lessonId && this.handlers.exportPersonalNotesMarkdown) {
      specs.push({
        key: 'export-personal-notes-markdown', label: this.copy.personalNotesMarkdown, audience: 'private', lessonRequired: true,
        run: () => this.handlers.exportPersonalNotesMarkdown!(courseId, lessonId),
      });
    }
    if (lessonId && this.handlers.exportSharedLessonHtml) {
      specs.push({
        key: 'export-shared-html', label: this.copy.sharedHtml, audience: 'public', lessonRequired: true,
        run: () => this.handlers.exportSharedLessonHtml!(courseId, lessonId),
      });
    }
    if (lessonId && this.handlers.exportPersonalNotesHtml) {
      specs.push({
        key: 'export-personal-notes-html', label: this.copy.personalNotesHtml, audience: 'private', lessonRequired: true,
        run: () => this.handlers.exportPersonalNotesHtml!(courseId, lessonId),
      });
    }
    if (this.handlers.exportPrint) {
      specs.push({
        key: 'export-print', label: this.copy.print, audience: 'private', lessonRequired: false,
        run: () => this.handlers.exportPrint!(courseId, lessonId),
      });
    }

    for (const spec of specs) {
      const row = createDiv({ className: grindClass('share-action-row'), attrs: { 'data-export-kind': spec.key, 'data-audience': spec.audience } }, doc);
      row.appendChild(createSpan({ className: grindClass('share-audience-badge'), text: spec.audience === 'public' ? this.copy.publicBadge : this.copy.privateBadge }, doc));
      const button = this.makeButton(row, spec.label, spec.key, async () => {
        if (spec.lessonRequired && !this.options.lessonId) {
          this.showStatus(this.copy.missingLesson);
          return;
        }
        const artifact = await spec.run();
        this.presentArtifact(artifact, spec.audience);
      });
      if (spec.lessonRequired && !lessonId) button.disabled = true;
      section.appendChild(row);
    }
    if (specs.length > 0) this.el.appendChild(section);
  }

  private presentArtifact(artifact: ExportArtifact, audience: ActionKind): void {
    this.currentArtifact = artifact;
    if (!this.artifactHost) return;
    clearChildren(this.artifactHost);
    const doc = this.el.ownerDocument;
    const card = createDiv({ className: grindClass('share-artifact-card'), attrs: { 'data-audience': audience } }, doc);
    card.appendChild(createDiv({ className: grindClass('share-privacy-notice'), text: artifact.privacyNotice }, doc));
    card.appendChild(createDiv({ className: grindClass('share-artifact-name'), text: artifact.fileName }, doc));

    const actions = card.appendChild(createDiv({ className: grindClass('share-actions') }, doc));
    if (artifact.kind === 'print-html') {
      this.makeButton(actions, this.copy.print, 'print-artifact', async () => {
        if (this.options.openPrint) await this.options.openPrint(artifact.content, artifact.fileName);
        else printHtmlInHiddenFrame(artifact.content, doc);
        this.showStatus(this.copy.done);
      });
    }

    this.makeButton(actions, this.copy.download, 'download-artifact', async () => {
      const payload = { fileName: artifact.fileName, mimeType: artifact.mimeType, content: artifact.content };
      if (this.options.download) await this.options.download(payload);
      else browserDownload(payload, doc);
      this.showStatus(this.copy.done);
    });

    if (this.handlers.saveToVault && artifact.mimeType === 'text/markdown') {
      this.makeButton(actions, this.copy.saveToVault, 'save-artifact-vault', async () => {
        const saved = await this.handlers.saveToVault!(artifact);
        const path = typeof saved === 'string' ? saved : saved && typeof saved.path === 'string' ? saved.path : undefined;
        this.showStatus(path ? this.copy.savedTo(path) : this.copy.done);
      });
    }
    this.artifactHost.appendChild(card);
    this.showStatus(this.copy.done);
  }

  private renderDshSection(doc: Document): void {
    if (!this.handlers.migrateDsh && !this.handlers.pickDshDirectory) return;
    const section = createDiv({ className: grindClass('share-dsh-migration'), attrs: { 'data-section': 'dsh-migration' } }, doc);
    section.appendChild(createEl('h3', { text: this.copy.dshTitle }, doc));
    section.appendChild(createDiv({ className: grindClass('share-section-note'), text: this.copy.dshNote }, doc));

    const label = createEl('label', { className: grindClass('share-source'), text: this.copy.dshSourceLabel }, doc);
    const input = createEl('input', { attrs: { type: 'text', 'data-action': 'dsh-source-dir' } }, doc);
    input.value = this.options.defaultDshSourceDir ?? '';
    label.appendChild(input);
    section.appendChild(label);

    const actions = section.appendChild(createDiv({ className: grindClass('share-actions') }, doc));
    if (this.handlers.pickDshDirectory) {
      this.makeButton(actions, this.copy.dshBrowse, 'pick-dsh-source-dir', async () => {
        const picked = await this.handlers.pickDshDirectory!();
        if (picked) input.value = picked;
        this.showStatus(input.value);
      });
    }

    if (this.handlers.migrateDsh) {
      this.makeButton(actions, this.copy.runDshMigration, 'run-dsh-migration', async () => {
        const report = await this.handlers.migrateDsh!(input.value.trim());
        this.renderDshReport(report);
        this.showStatus(this.copy.migrationSummary(report.imported.courses, report.imported.lectures, report.imported.recallCards, report.quarantined.length));
      }, 'mod-cta');
    }

    this.dshHost = createDiv({ className: grindClass('share-dsh-report') }, doc);
    section.appendChild(this.dshHost);
    this.el.appendChild(section);
  }

  private renderDshReport(report: DshMigrationReport): void {
    if (!this.dshHost) return;
    clearChildren(this.dshHost);
    const doc = this.el.ownerDocument;
    this.dshHost.setAttribute('data-source-unchanged', report.sourceUnchanged ? 'true' : 'false');
    this.dshHost.appendChild(createDiv({ text: report.sourceUnchanged ? this.copy.sourceUnchangedOk : this.copy.sourceUnchangedBad }, doc));

    if (report.quarantined.length > 0) {
      this.dshHost.appendChild(createEl('h4', { text: this.copy.quarantineTitle }, doc));
      const list = createEl('ul', { className: grindClass('share-quarantine-list') }, doc);
      for (const entry of report.quarantined.slice(0, 200)) {
        list.appendChild(createEl('li', { text: `${entry.domain}/${entry.table} · ${entry.key} · ${entry.reason}` }, doc));
      }
      this.dshHost.appendChild(list);
    }
    if (report.failures.length > 0) {
      this.dshHost.appendChild(createEl('h4', { text: this.copy.failuresTitle }, doc));
      const list = createEl('ul', { className: grindClass('share-failure-list') }, doc);
      for (const failure of report.failures.slice(0, 200)) {
        list.appendChild(createEl('li', { text: `${failure.scope} · ${failure.key} · ${failure.message}` }, doc));
      }
      this.dshHost.appendChild(list);
    }
  }

  private async readFileText(file: File): Promise<string> {
    if (this.handlers.readPackageFile) return this.handlers.readPackageFile(file);
    if (typeof file.text === 'function') return file.text();
    return new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
      reader.onerror = () => reject(new Error(this.copy.invalidPackage));
      reader.readAsText(file);
    });
  }

  getCurrentArtifact(): ExportArtifact | null {
    return this.currentArtifact;
  }
}
