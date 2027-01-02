import type { StudyTopic } from '../../core/model/study';
import type { DesignKit } from '../design/contracts';
import { make } from './dom';

type Title = Pick<StudyTopic, 'title' | 'original'>;

/** The display name may change. Covers and textbook searches still use the original topic. */
export function courseTitle({ topic, study }: { topic: string; study: Title }): string {
  return study.original === undefined ? topic : study.title;
}

export function renameButton(doc: Document, kit: DesignKit, label: string, route = false): HTMLButtonElement {
  const button = make(doc, 'button', 'dt2-btn dt2-btn-quiet dt2-btn-icon ' + (route ? 'dt2-route-rename' : 'dt2-topic-edit'));
  button.type = 'button';
  button.dataset.dt2Action = route ? 'rename-course' : 'rename';
  button.title = label;
  button.setAttribute('aria-label', label);
  button.appendChild(kit.createIcon(doc, 'edit', 16));
  return button;
}

export function renameInput(doc: Document, topic: Title, label: string): HTMLInputElement {
  const input = make(doc, 'input', 'dt2-input');
  input.type = 'text';
  input.defaultValue = topic.title;
  input.placeholder = topic.original ?? '';
  input.maxLength = 120;
  input.setAttribute('aria-label', label);
  input.setAttribute('data-rename-input', '');
  return input;
}

export function handleRenameKey(event: KeyboardEvent, finish: (save: boolean) => void): void {
  if (event.isComposing || Reflect.get(event, 'keyCode') === 229) return;
  if (event.key !== 'Enter' && event.key !== 'Escape') return;
  event.preventDefault();
  event.stopPropagation();
  finish(event.key === 'Enter');
}
