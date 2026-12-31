import type { LabDescriptor, LabFamily } from '@/labs/registry';
import { LAB_CATALOG, listLabs } from '@/labs/registry';

import type { LabBenchController } from './LabBench';
import { createLabBench } from './LabBench';
import { mountLabStyles } from './styles';

export interface LabsViewOptions {
  zh?: boolean;
  initialModel?: string;
}

export interface LabsViewController {
  readonly el: HTMLElement;
  select(name: string): boolean;
  getSelected(): string | undefined;
  getBench(): LabBenchController | null;
  destroy(): void;
}

export function createLabsView(container: HTMLElement, options: LabsViewOptions = {}): LabsViewController {
  const doc = container.ownerDocument;
  const zh = options.zh ?? true;
  const releaseStyles = mountLabStyles(doc);
  const root = doc.createElement('div');
  root.className = 'dsh-grind-labs';
  root.setAttribute('data-lab-count', String(LAB_CATALOG.length));

  const sidebar = doc.createElement('aside');
  sidebar.className = 'dsh-grind-labs-sidebar';
  const heading = doc.createElement('strong');
  heading.textContent = zh ? `交互实验（${LAB_CATALOG.length}）` : `Interactive labs (${LAB_CATALOG.length})`;
  const search = doc.createElement('input');
  search.type = 'search';
  search.className = 'dsh-grind-labs-search';
  search.placeholder = zh ? '搜索实验名称或模型…' : 'Search labs…';
  search.setAttribute('aria-label', zh ? '搜索实验' : 'Search labs');
  search.setAttribute('data-labs-search', 'true');

  const family = doc.createElement('select');
  family.className = 'dsh-grind-labs-family';
  family.setAttribute('data-labs-family', 'true');
  family.setAttribute('aria-label', zh ? '学科分类' : 'Lab family');
  const families: [string, string][] = [
    ['all', zh ? '全部学科' : 'All families'],
    ['fluids', zh ? '流体与热学' : 'Fluids & heat'],
    ['mechanics', zh ? '力学' : 'Mechanics'],
    ['waves', zh ? '波与电磁' : 'Waves & fields'],
    ['extra', zh ? '近代与拓展' : 'Modern & extra'],
    ['subject', zh ? '学科专题实验' : 'Subject labs'],
  ];
  for (const [value, label] of families) {
    const opt = doc.createElement('option');
    opt.value = value;
    opt.textContent = label;
    family.appendChild(opt);
  }

  const list = doc.createElement('div');
  list.className = 'dsh-grind-labs-list';
  list.setAttribute('role', 'listbox');
  sidebar.append(heading, search, family, list);

  const main = doc.createElement('div');
  main.className = 'dsh-grind-labs-main';
  root.append(sidebar, main);
  container.appendChild(root);

  let current: LabBenchController | null = null;
  let selected: string | undefined;
  let visible: readonly LabDescriptor[] = LAB_CATALOG;

  const select = (name: string): boolean => {
    const descriptor = LAB_CATALOG.find((entry) => entry.name === name);
    if (!descriptor) return false;
    current?.destroy();
    current = createLabBench(main, { name, zh });
    selected = name;
    for (const btn of Array.from(list.querySelectorAll<HTMLButtonElement>('button[data-lab-name]'))) {
      btn.setAttribute('aria-current', String(btn.getAttribute('data-lab-name') === name));
    }
    return true;
  };

  const renderList = (): void => {
    const query = search.value;
    const fam = family.value;
    visible = listLabs({
      ...(fam && fam !== 'all' ? { family: fam as LabFamily } : {}),
      ...(query ? { query } : {}),
    });
    list.replaceChildren();
    for (const item of visible) {
      const btn = doc.createElement('button');
      btn.type = 'button';
      btn.className = 'dsh-grind-labs-item';
      btn.setAttribute('role', 'option');
      btn.setAttribute('data-lab-name', item.name);
      btn.setAttribute('aria-current', String(item.name === selected));
      btn.textContent = `${zh ? item.title : item.en} · ${item.name}`;
      btn.title = `${item.title} (${item.en})`;
      btn.addEventListener('click', () => select(item.name));
      list.appendChild(btn);
    }
  };

  search.addEventListener('input', renderList);
  family.addEventListener('change', renderList);
  renderList();

  const initial = options.initialModel && LAB_CATALOG.some((item) => item.name === options.initialModel)
    ? options.initialModel
    : LAB_CATALOG[0]!.name;
  select(initial);

  let disposed = false;
  return {
    el: root,
    select,
    getSelected: () => selected,
    getBench: () => current,
    destroy() {
      if (disposed) return;
      disposed = true;
      current?.destroy();
      current = null;
      search.removeEventListener('input', renderList);
      family.removeEventListener('change', renderList);
      root.remove();
      releaseStyles();
    },
  };
}
