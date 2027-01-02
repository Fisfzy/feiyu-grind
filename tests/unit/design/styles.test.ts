import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

import type { CssRule, CssSheet } from './parseCss';
import { allRulesWithSelectors, parseCss, rulesMatching, rulesWithSelectors } from './parseCss';

const ROOT = '.dsh-grind-root';
const load = (name: string): { text: string; sheet: CssSheet } => {
  const text = readFileSync(resolve('src/style', name), 'utf8');
  return { text, sheet: parseCss(text) };
};
const UI = load('dsh-ui.css');
const STUDY = load('dsh-study.css');
const SHEETS: Readonly<Record<string, { text: string; sheet: CssSheet }>> = { 'dsh-ui.css': UI, 'dsh-study.css': STUDY };
const ui: CssSheet = UI.sheet;
const study: CssSheet = STUDY.sheet;

/** All rules with exactly this selector list (at any nesting), their declarations merged in sheet order; the first value wins. */
const one = (sheet: CssSheet, selector: string): ReadonlyMap<string, string> => {
  const merged = new Map<string, string>();
  for (const rule of allRulesWithSelectors(sheet, selector)) {
    for (const [property, value] of rule.declarations) if (!merged.has(property)) merged.set(property, value);
  }
  return merged;
};
/** The single top-level rule with exactly this selector list. */
const top = (sheet: CssSheet, selector: string): ReadonlyMap<string, string> => {
  const rules = rulesWithSelectors(sheet, selector);
  expect(rules).toHaveLength(1);
  return rules[0]?.declarations ?? new Map();
};
/** Rules that say something about the glass itself. */
const glassRules = (sheet: CssSheet): readonly CssRule[] =>
  sheet.rules.filter((rule) => rule.declarations.has('--dt2-sheet') || rule.declarations.has('backdrop-filter'));
const PAGE = (back: string): string => `:is(${ROOT}[data-dt2-back="${back}"], ${ROOT} [data-dt2-back="${back}"])`;

describe('ported style sheets', () => {
  for (const [name, { text, sheet }] of Object.entries(SHEETS)) {
    it(`${name} carries nothing of the original host`, () => {
      for (const leftover of ['data-ds-dark-theme', '--dsw-', 'data-dt2-root', 'dsh-frame', '!important', '\t']) expect(text).not.toContain(leftover);
      expect(text).not.toMatch(/[ \t]+$/m);
      expect(text.endsWith('\n')).toBe(true);
    });

    it(`${name} scopes every selector under the plugin root`, () => {
      expect(text).toContain(`body.theme-dark ${ROOT}`);
      expect(sheet.rules.length).toBeGreaterThan(50);
      const scoped = new RegExp(`^(${ROOT}|body\\.theme-dark (${ROOT}|:is\\(${ROOT})|:is\\(${ROOT})`);
      const unscoped = sheet.rules.flatMap((rule) => rule.selectors).filter((selector) => !scoped.test(selector));
      expect(unscoped).toEqual([]);
    });

    it(`${name} keeps keyframes and containers on its own names`, () => {
      expect(sheet.keyframes.length).toBeGreaterThan(0);
      expect(sheet.keyframes.filter((frame) => !/^dt2-/.test(frame))).toEqual([]);
      const named = sheet.containers.map((container) => /@container\s+(dt2-[a-z]+)/.exec(container)?.[1]).filter((found): found is string => found !== undefined);
      expect(named.filter((found) => !['dt2-home', 'dt2-shell', 'dt2-course'].includes(found))).toEqual([]);
    });
  }

  it('maps the original host variables onto Obsidian theme variables', () => {
    const vars = one(ui, ROOT);
    expect([
      vars.get('--dt2-bg'), vars.get('--dt2-raised'), vars.get('--dt2-hover'), vars.get('--dt2-press'), vars.get('--dt2-line'),
      vars.get('--dt2-text'), vars.get('--dt2-muted'), vars.get('--dt2-faint'), vars.get('font-family'), vars.get('font-size'), vars.get('line-height'),
    ]).toEqual([
      'var(--background-primary)', 'var(--background-primary)', 'var(--background-modifier-hover)',
      'color-mix(in srgb, var(--dt2-text) 10%, transparent)', 'var(--background-modifier-border)',
      'var(--text-normal)', 'var(--text-muted)', 'var(--text-faint)', 'var(--font-interface, system-ui, sans-serif)', '14px', '1.6',
    ]);
  });

  it('keeps the DeepSeek blue and the four markers as they were', () => {
    const vars = one(ui, ROOT);
    expect([
      vars.get('--dt2-accent'), vars.get('--dt2-accent-ink'), vars.get('--dt2-fill'), vars.get('--dt2-tint'), vars.get('--dt2-on-fill'),
      vars.get('--dt2-coral'), vars.get('--dt2-amber'), vars.get('--dt2-teal'), vars.get('--dt2-plum'), vars.get('--dt2-moss'),
    ]).toEqual(['#4176e6', '#3060cc', '#3a6ee0', '#edf3fe', '#ffffff', '#dd5a35', '#b57305', '#0b8578', '#9444b5', '#5b7a1c']);
  });

  it('switches to the dark palette with body.theme-dark', () => {
    const dark = top(ui, `body.theme-dark ${ROOT}`);
    expect([dark.get('--dt2-accent'), dark.get('--dt2-fill'), dark.get('--dt2-raised'), dark.get('--dt2-on-fill'), dark.get('--dt2-tint'), dark.get('--dt2-coral')])
      .toEqual(['#7aaaff', '#7aaaff', 'var(--background-secondary)', '#0f1115', 'rgba(122, 170, 255, 0.1)', '#ff9a7a']);
    expect(rulesWithSelectors(ui, `body.theme-dark ${ROOT} .dt2-seg::before`)[0]?.declarations.get('background')).toBe('#43454a');
    expect(rulesWithSelectors(ui, `body.theme-dark ${ROOT} .dt2-art img, body.theme-dark ${ROOT} .dt2-face img`)[0]?.declarations.get('filter')).toBe('brightness(0.92)');
  });

  it('keeps the five art palettes for both themes', () => {
    const palettes: Record<string, [string, string, string]> = {
      sea: ['#e6eefe', '#cadcff', '#1f3f9a'],
      coral: ['#ffece4', '#ffd2c1', '#93341d'],
      sun: ['#fff4dc', '#ffe1a6', '#8a5206'],
      leaf: ['#e5f7e8', '#c4ebcc', '#175c31'],
      slate: ['#e9edf8', '#ccd6ee', '#26336b'],
    };
    for (const [name, colors] of Object.entries(palettes)) {
      const light = top(ui, `${ROOT} .dt2-art-${name}`);
      expect([light.get('--dt2-art-0'), light.get('--dt2-art-1'), light.get('--dt2-art-ink')]).toEqual(colors);
      const dark = top(ui, `body.theme-dark ${ROOT} .dt2-art-${name}`);
      expect([dark.has('--dt2-art-0'), dark.has('--dt2-art-1'), dark.has('--dt2-art-ink')]).toEqual([true, true, true]);
      expect(dark.get('--dt2-art-ink')).not.toBe(colors[2]);
    }
    expect(one(ui, `${ROOT} .dt2-art`).get('display')).toBe('block');
    expect(one(ui, `${ROOT} .dt2-art-draw img`).get('animation')).toBe('dt2-print 820ms var(--dt2-inout) both');
    expect(ui.keyframes).toContain('dt2-print');
  });
});

describe('base controls', () => {
  it('ships every button, the input, the slider, the choice and the tutor face', () => {
    const expected: Readonly<Record<string, string>> = {
      [`${ROOT} .dt2-btn|min-height`]: '34px',
      [`${ROOT} .dt2-btn|border-radius`]: '10px',
      [`${ROOT} .dt2-btn|background`]: 'var(--dt2-hover)',
      [`${ROOT} .dt2-btn-accent|background`]: 'var(--dt2-fill)',
      [`${ROOT} .dt2-btn-quiet|background`]: 'transparent',
      [`${ROOT} .dt2-btn-danger|color`]: 'var(--dt2-red)',
      [`${ROOT} .dt2-btn-lg|min-height`]: '44px',
      [`${ROOT} .dt2-btn-icon|width`]: '34px',
      [`${ROOT} .dt2-btn-link|color`]: 'var(--dt2-accent-ink)',
      [`${ROOT} .dt2-input|min-height`]: '40px',
      [`${ROOT} .dt2-input:focus|box-shadow`]: '0 0 0 1.5px var(--dt2-accent)',
      [`${ROOT} .dt2-seg|display`]: 'inline-grid',
      [`${ROOT} .dt2-seg[data-at="1"]::before|transform`]: 'translateX(100%)',
      [`${ROOT} .dt2-seg-item|border-radius`]: '9px',
      [`${ROOT} .dt2-choice|min-height`]: '54px',
      [`${ROOT} .dt2-choice[aria-pressed="true"]|box-shadow`]: '0 0 0 1.5px var(--dt2-accent)',
      [`${ROOT} .dt2-face|width`]: '28px',
      [`${ROOT} .dt2-face-open|animation`]: 'dt2-speak 640ms steps(1) infinite',
      [`${ROOT} .dt2-thinking|width`]: '10px',
    };
    for (const [key, value] of Object.entries(expected)) {
      const [selector, property] = key.split('|');
      expect(one(ui, selector ?? '').get(property ?? '')).toBe(value);
    }
    const frames = ['dt2-speak', 'dt2-think', 'dt2-pop-up', 'dt2-print', 'dt2-late', 'dt2-idle', 'dt2-dc-march'];
    expect(frames.filter((frame) => !ui.keyframes.includes(frame))).toEqual([]);
  });

  it("takes Obsidian's button defaults back out on the controls the original drew itself", () => {
    const buttons: Readonly<Record<string, CssSheet>> = {
      [`${ROOT} .dt2-btn`]: ui,
      [`${ROOT} .dt2-btn-link`]: ui,
      [`${ROOT} .dt2-seg-item`]: ui,
      [`${ROOT} .dt2-choice`]: ui,
      [`${ROOT} .dt2-sym-tab`]: ui,
      [`${ROOT} .dt2-sym-key`]: ui,
      [`${ROOT} .dt2-sym-tip`]: ui,
      [`${ROOT} .dt2-resume-open`]: study,
      [`${ROOT} .dt2-topic-open`]: study,
      [`${ROOT} .dt2-idea`]: study,
      [`${ROOT} .dt2-kind-chip`]: study,
      [`${ROOT} .dt2-crumb`]: study,
    };
    const rows = Object.entries(buttons).map(([selector, sheet]) => {
      const decls = one(sheet, selector);
      return [decls.get('height'), decls.has('box-shadow'), decls.has('border'), decls.get('font'), decls.get('cursor')] as const;
    });
    expect(rows).toEqual(Object.keys(buttons).map(() => ['auto', true, true, 'inherit', 'pointer']));
    expect(one(ui, `${ROOT} .dt2-btn`).get('box-shadow')).toBe('none');
    expect(one(study, `${ROOT} .dt2-kind-chip`).get('box-shadow')).toBe('inset 0 0 0 1px var(--dt2-line)');
    expect(one(study, `${ROOT} .dt2-kind-chip[aria-pressed="true"]`).get('box-shadow')).toBe('none');

    const fields: Readonly<Record<string, CssSheet>> = {
      [`${ROOT} .dt2-input`]: ui,
      [`${ROOT} .dt2-answer-text`]: ui,
      [`${ROOT} .dt2-composer-text`]: study,
    };
    const fieldRows = Object.entries(fields).map(([selector, sheet]) => {
      const decls = one(sheet, selector);
      return [decls.get('height'), decls.get('box-shadow'), decls.get('border')] as const;
    });
    expect(fieldRows).toEqual(Object.keys(fields).map(() => ['auto', 'none', '0']));
    expect(one(study, `${ROOT} .dt2-composer-text`).get('min-height')).toBe('56px');
    expect(one(study, `${ROOT} .dt2-composer-text`).get('font-size')).toBe('17px');
  });

  it('lets the invisible inputs that cover a control keep covering it', () => {
    const covers: Readonly<Record<string, CssSheet>> = {
      [`${ROOT} .dt2-seg-item input`]: ui,
      [`${ROOT} .dt2-kind input`]: study,
      [`${ROOT} .dt2-toc-row > input`]: study,
    };
    const rows = Object.entries(covers).map(([selector, sheet]) => {
      const decls = one(sheet, selector);
      return [decls.get('position'), decls.get('inset'), decls.get('width'), decls.get('height'), decls.get('opacity')] as const;
    });
    expect(rows).toEqual(Object.keys(covers).map(() => ['absolute', '0', '100%', '100%', '0']));
  });

  it('gives the focus ring the DeepSeek blue inside the root only', () => {
    const rule = one(ui, `${ROOT} :is(button, input, select, textarea, summary, a, [tabindex="0"]):focus-visible`);
    expect([rule.get('outline'), rule.get('outline-offset')]).toEqual(['2px solid var(--dt2-accent)', '2px']);
  });
});

describe('home page layout', () => {
  it('lays the page out in the 976px column with its own named container', () => {
    const home = top(study, `${ROOT} .dt2-home`);
    expect([home.get('container'), home.get('height'), home.get('overflow')]).toEqual(['dt2-home / inline-size', '100%', 'auto']);
    expect([
      top(study, `${ROOT} .dt2-home-body`).get('max-width'),
      top(study, `${ROOT} .dt2-bar`).get('min-height'),
      top(study, `${ROOT} .dt2-today-date`).get('font-size'),
      top(study, `${ROOT} .dt2-tutor`).get('height'),
      top(study, `${ROOT} .dt2-tutor[data-behind]`).get('z-index'),
      top(study, `${ROOT} .dt2-heat i`).get('width'),
      top(study, `${ROOT} .dt2-ideas`).get('grid-template-columns'),
      top(study, `${ROOT} .dt2-kinds`).get('grid-template-columns'),
      top(study, `${ROOT} .dt2-composer`).get('border-radius'),
      top(study, `${ROOT} .dt2-sample`).get('border-radius'),
      top(study, `${ROOT} .dt2-about`).get('width'),
      top(study, `${ROOT} .dt2-bubble::after`).get('border-left'),
    ]).toEqual([
      '976px', '56px', '38px', '252px', '-1', '12px', 'repeat(3, minmax(0, 1fr))', 'repeat(2, minmax(0, 1fr))', '26px', '28px',
      'min(420px, calc(100vw - 32px))', '15px solid var(--dt2-tint)',
    ]);
  });

  it('has every section of the original home page', () => {
    const classes = [
      'dt2-bar', 'dt2-bar-left', 'dt2-crumb', 'dt2-bar-title', 'dt2-give', 'dt2-home', 'dt2-home-body', 'dt2-home-failed',
      'dt2-today-top', 'dt2-today-date', 'dt2-tutor', 'dt2-bubble', 'dt2-today-log', 'dt2-heat-grid', 'dt2-heat-week',
      'dt2-today-facts', 'dt2-releases', 'dt2-release', 'dt2-release-line', 'dt2-release-year', 'dt2-resume', 'dt2-resume-open',
      'dt2-recall', 'dt2-fan', 'dt2-deck', 'dt2-week', 'dt2-composer', 'dt2-composer-text', 'dt2-composer-go', 'dt2-material',
      'dt2-papers', 'dt2-paper', 'dt2-paper-front', 'dt2-toc', 'dt2-toc-row', 'dt2-toc-box', 'dt2-toc-name', 'dt2-toc-more',
      'dt2-drop', 'dt2-scan', 'dt2-snips', 'dt2-kinds', 'dt2-kind', 'dt2-sample', 'dt2-peek', 'dt2-sample-body', 'dt2-home-sample',
      'dt2-about-open', 'dt2-about-body', 'dt2-home-credit', 'dt2-ideas', 'dt2-idea', 'dt2-shelf-head', 'dt2-kind-chip',
      'dt2-search', 'dt2-binders', 'dt2-binder', 'dt2-topic', 'dt2-topic-open', 'dt2-topic-steps', 'dt2-row-menu', 'dt2-menu',
      'dt2-remove-ask', 'dt2-topic-gone', 'dt2-removed', 'dt2-gone-board',
    ];
    const missing = classes.filter((name) => rulesMatching(study, (selector) => selector.includes(`.${name}`)).length === 0);
    expect(missing).toEqual([]);
  });

  it('keeps every responsive breakpoint of the original', () => {
    const expected = [
      '@container dt2-shell (max-width: 1240px)', '@container dt2-shell (max-width: 700px)', '@container dt2-shell (max-width: 1000px)',
      '@container dt2-shell (max-width: 800px)', '@container dt2-shell (max-width: 640px)',
      '@container dt2-home (max-width: 760px)', '@container dt2-home (max-width: 900px)', '@container dt2-home (max-width: 840px)', '@container dt2-home (max-width: 600px)', '@container dt2-home (max-width: 480px)', '@container dt2-course (max-width: 520px)',
    ];
    expect(study.containers.filter((c) => c.startsWith('@container dt2-'))).toEqual(expected);
    const inside = (container: string, selector: string): ReadonlyMap<string, string> =>
      study.rules.find((rule) => rule.context.includes(container) && rule.selectors.includes(selector))?.declarations ?? new Map();
    expect(inside('@container dt2-home (max-width: 760px)', `${ROOT} .dt2-today-date`).get('font-size')).toBe('30px');
    expect(inside('@container dt2-home (max-width: 760px)', `${ROOT} .dt2-about-open`).get('margin-bottom')).toBe('0');
    expect(inside('@container dt2-home (max-width: 900px)', `${ROOT} .dt2-topic-steps`).get('display')).toBe('none');
    expect(inside('@container dt2-home (max-width: 480px)', `${ROOT} .dt2-topic-gone`).get('flex-wrap')).toBe('wrap');
    expect(inside('@container dt2-home (max-width: 480px)', `${ROOT} .dt2-ideas`).get('grid-template-columns')).toBe('1fr 1fr');
    const tabs = inside('@container dt2-shell (max-width: 800px)', `${ROOT} .dt2-bar > .dt2-seg[data-of="3"]`);
    expect([tabs.get('grid-row'), tabs.get('grid-column')]).toEqual(['2', '1 / -1']);
    const compact = inside('@container dt2-shell (max-width: 640px)', `${ROOT} .dt2-bar`);
    expect(compact.get('padding')).toBe('8px 12px 8px max(12px, var(--dt2-leading-clearance, 0px))');
    expect(compact.get('min-height')).toBe('34px');
    expect(inside('@container dt2-course (max-width: 520px)', `${ROOT} .dt2-verdict > .dt2-btn`).get('grid-column')).toBe('1 / -1');
  });

  it('keeps the shelf pencils visible and the route heading large beside its inline editor', () => {
    const course = load('dsh-course.css').sheet;
    const pencil = top(study, ROOT + ' .dt2-topic-actions > .dt2-topic-edit, ' + ROOT + ' .dt2-row-menu > .dt2-btn');
    expect(Number(pencil.get('opacity'))).toBeGreaterThan(0);
    expect(top(course, ROOT + ' .dt2-route-head h1').get('font-size')).toBe('24px');
    expect(top(course, ROOT + ' .dt2-route-title > h1').get('min-width')).toBe('0');
    expect(top(course, ROOT + ' .dt2-route-title > .dt2-input').get('font-size')).toBe('18px');
    expect(top(study, ROOT + ' .dt2-web-item > label').get('flex')).toBe('1');
    expect(top(study, ROOT + ' .dt2-composer-brief').get('resize')).toBe('none');
  });

  it('clamps long titles and keeps the Resume menu visible and editable', () => {
    for (const name of ['.dt2-bar-title', '.dt2-resume-name', '.dt2-bar .dt2-seg-item > span']) {
      expect(top(study, ROOT + ' ' + name).get('text-overflow')).toBe('ellipsis');
    }
    expect(top(study, ROOT + ' .dt2-bar .dt2-seg-item').get('white-space')).toBe('nowrap');
    expect(top(study, ROOT + ' .dt2-topic-title').get('-webkit-line-clamp')).toBe('2');
    expect(top(study, ROOT + ' .dt2-remove-ask > b').get('-webkit-line-clamp')).toBe('3');
    expect(top(study, ROOT + ' .dt2-remove-ask').get('width')).toContain('100cqi');
    expect(top(study, ROOT + ' .dt2-resume-actions').get('display')).toBe('flex');
    expect(top(study, ROOT + ' .dt2-resume .dt2-row-menu > .dt2-btn').get('opacity')).toBe('1');
    expect(top(study, `${ROOT} .dt2-resume > .dt2-input, ${ROOT} .dt2-topic > .dt2-input`).get('grid-column')).toBe('1 / -1');
  });

  it('keeps the caption outside the shrinking board and avoids redundant layout overrides', () => {
    const preview = top(study, `${ROOT} .dt2-peek .dt2-wb-root`);
    expect(['min-height', 'overflow', 'display', 'flex-direction'].map((prop) => preview.get(prop))).toEqual(['0', 'hidden', 'flex', 'column']);
    const board = top(study, `${ROOT} .dt2-peek .dt2-wb-board`);
    expect([board.get('min-height'), board.get('flex')]).toEqual(['0', '1 1 0']);
    expect(top(study, `${ROOT} .dt2-peek-say`).get('flex')).toBe('none');
    expect(top(study, `${ROOT} .dt2-sample`).get('margin-top')).toBe('24px');
    expect(top(study, `${ROOT} .dt2-today-big`).get('font-variant-numeric')).toBe('tabular-nums');
    expect(STUDY.text).not.toContain('[data-dt2-action="put-papers"]');
    expect(STUDY.text).not.toContain('container: dt2-shell / inline-size');
  });

  it('bounds the vault list and resets folder buttons and textbook links', () => {
    const list = top(study, `${ROOT} .dt2-obsidian-list`);
    expect(['max-height', 'overflow-y', 'overscroll-behavior'].map((prop) => list.get(prop))).toEqual(['280px', 'auto', 'contain']);
    const folder = top(study, `${ROOT} button.dt2-obsidian-entry`);
    expect(['height', 'margin', 'box-shadow', 'width'].map((prop) => folder.get(prop))).toEqual(['auto', '0', 'none', '100%']);
    expect(top(study, `${ROOT} .dt2-obsidian-entries`).get('list-style')).toBe('none');
    expect(top(study, `${ROOT} .dt2-biblios`).get('grid-template-columns')).toContain('auto-fit');
    expect(top(study, `${ROOT} .dt2-biblio .dt2-btn`).get('text-decoration')).toBe('none');
    expect(top(study, `${ROOT} .dt2-about-models`).get('background')).toBe('var(--dt2-tint)');
    expect(top(study, `${ROOT} .dt2-model-open[data-active]`).get('color')).toBe('var(--dt2-accent-ink)');
  });

  it('draws a theme-aware edge around unfocused scan inputs and neutral actions', () => {
    const edge = top(study, `${ROOT} .dt2-toc-pages > .dt2-input:not(:focus), ${ROOT} .dt2-scan-ways > .dt2-btn:not(.dt2-btn-accent, .dt2-btn-quiet)`);
    expect(edge.get('box-shadow')).toBe('inset 0 0 0 1px var(--dt2-line)');
  });

  it('keeps the dark-theme rules of the home page', () => {
    expect(top(study, `body.theme-dark ${ROOT} .dt2-paper-front`).get('filter')).toBe('brightness(0.9)');
    expect(rulesWithSelectors(study, `body.theme-dark ${ROOT} .dt2-snips > div`)[0]?.declarations.get('filter')).toBe('brightness(0.9)');
  });
});

describe('homework and quiz controls', () => {
  it('sizes the symbol pad for keyboard and touch and adapts to dark themes', () => {
    expect(top(ui, ROOT + ' .dt2-sym-keys').get('grid-template-columns')).toBe('repeat(auto-fill, minmax(44px, 1fr))');
    expect(top(ui, ROOT + ' .dt2-sym-tab[aria-selected="true"]').get('background')).toBe('var(--dt2-tint-2)');
    expect(top(ui, 'body.theme-dark ' + ROOT + ' .dt2-sym-key').get('background')).toContain('var(--dt2-raised)');
    const touch = ui.rules.find((rule) => rule.context.includes('@media (pointer: coarse)') && rule.selectors.includes(ROOT + ' .dt2-sym-key'));
    expect(touch?.declarations.get('min-height')).toBe('44px');
    expect(top(study, ROOT + ' .dt2-work-tools > .dt2-sym').get('border-top')).toBe('0');
    expect(top(ui, ROOT + ' .dt2-still').get('max-width')).toBe('640px');
    expect(top(ui, ROOT + ' .dt2-dc[data-dc-mode="question"] > .dt2-dc-paper').get('max-height')).toBe('max(220px, 34vh)');
  });

  it('lets grading text span the missing avatar and leaves room for the next action', () => {
    const plain = top(study, ROOT + ' :is(.dt2-verdict, .dt2-work-said, .dt2-piles-head, .dt2-gauge-head) > div:first-child');
    expect(plain.get('grid-column')).toBe('1 / span 2');
    expect(top(study, ROOT + ' .dt2-work-said').get('grid-template-columns')).toBe('40px minmax(0, 1fr)');
    expect(top(study, ROOT + ' .dt2-verdict').get('grid-template-columns')).toBe('auto minmax(0, 1fr) auto');
    expect(top(study, ROOT + ' .dt2-quiz-steps').get('margin-left')).toBe('auto');
    expect(top(study, ROOT + ' .dt2-quiz .dt2-choice[data-mark="right"]:disabled').get('background')).toBe('var(--dt2-green-tint)');
  });
});

describe('liquid glass', () => {
  it('only applies once a page asks for it', () => {
    const glass = glassRules(ui);
    expect(glass.length).toBeGreaterThan(10);
    expect(glass.flatMap((rule) => rule.selectors).filter((selector) => !selector.includes('[data-dt2-back="glass"'))).toEqual([]);
    expect(one(ui, PAGE('solid')).get('--background-primary')).toBe('#ffffff');
    expect(one(ui, `body.theme-dark ${PAGE('glass')}`).get('--dt2-sheet')).toBe('rgba(20, 22, 30, 0.66)');
    expect(rulesMatching(ui, (selector) => selector.includes('[data-dt2-clear]')).length).toBeGreaterThan(0);
    const sheets = `${PAGE('glass')} :is(.dt2-bar, .dt2-board-col, .dt2-chat-col, .dt2-today, .dt2-resume, .dt2-recall, .dt2-home-new, .dt2-shelf, .dt2-remove, .dt2-home-sample, .dt2-home-credit, .dt2-about-open, .dt2-home-failed)`;
    expect(one(ui, sheets).get('backdrop-filter')).toBe('var(--dt2-melt) var(--dt2-lens,)');
    const bare = `:is(${ROOT}[data-dt2-back="glass"]:not([data-dt2-wall]), ${ROOT} [data-dt2-back="glass"]:not([data-dt2-wall]))`;
    expect(one(ui, bare).get('background')).toContain('radial-gradient(60% 50% at 12% 0%, #cfe0ff, transparent)');
  });

  it('gives the lens store and the switches the box they need', () => {
    const lens = one(ui, `${ROOT} .dt2-lens`);
    expect([lens.get('position'), lens.get('width'), lens.get('height')]).toEqual(['absolute', '0', '0']);
    expect(one(ui, `${ROOT} .dt2-switch`).get('display')).toBe('contents');
    expect(one(ui, `${ROOT}:has([data-dt2-back="glass"])`).get('background')).toBe('transparent');
  });
});
