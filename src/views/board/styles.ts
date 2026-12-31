import type { Component } from 'obsidian';

const CSS = `
.dsh-grind-wb { display: flex; flex-direction: column; gap: 12px; min-height: 480px; color: var(--text-normal); background: var(--background-primary); border-radius: 16px; padding: 12px; position: relative; }
.dsh-grind-wb[data-dsh-grind-glass-mode="on"] { background: color-mix(in srgb, var(--background-primary) 68%, transparent); backdrop-filter: blur(14px) saturate(1.2); }
.dsh-grind-wb[data-dsh-grind-glass-mode="off"] { background: var(--background-primary); }
.dsh-grind-wb-toolbar, .dsh-grind-wb-penbar, .dsh-grind-wb-askbar, .dsh-grind-wb-circlebar { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
.dsh-grind-wb button { cursor: pointer; border-radius: 8px; padding: 4px 10px; border: 1px solid var(--background-modifier-border); background: var(--background-secondary); color: var(--text-normal); font-size: 12px; }
.dsh-grind-wb button[aria-pressed="true"], .dsh-grind-wb button.is-active, .dsh-grind-wb button.mod-cta { background: var(--interactive-accent); color: var(--text-on-accent); border-color: transparent; }
.dsh-grind-wb button:disabled { opacity: 0.5; cursor: default; }
.dsh-grind-wb select, .dsh-grind-wb input[type="text"], .dsh-grind-wb input[type="number"], .dsh-grind-wb textarea { background: var(--background-primary); color: var(--text-normal); border: 1px solid var(--background-modifier-border); border-radius: 8px; padding: 5px 8px; font-size: 13px; }
.dsh-grind-wb textarea { width: 100%; min-height: 64px; }
.dsh-grind-wb-dock { display: flex; flex-wrap: wrap; gap: 10px; align-items: center; padding: 8px 10px; border-radius: 12px; background: color-mix(in srgb, var(--background-secondary) 85%, transparent); }
.dsh-grind-wb[data-dsh-grind-glass-mode="on"] .dsh-grind-wb-dock { backdrop-filter: blur(10px); }
.dsh-grind-wb-caption { min-height: 24px; font-size: 15px; line-height: 1.55; color: var(--text-normal); }
.dsh-grind-wb-sheet-wrap { position: relative; max-height: 70vh; overflow: auto; border-radius: 14px; border: 1px solid var(--background-modifier-border); background: color-mix(in srgb, var(--background-secondary) 35%, var(--background-primary)); }
.dsh-grind-wb[data-dsh-grind-glass-mode="on"] .dsh-grind-wb-sheet-wrap { background: color-mix(in srgb, var(--background-primary) 38%, transparent); }
.dsh-grind-wb-sheet { position: relative; padding: 18px 22px 64px; min-height: 280px; }
.dsh-grind-wb-jot-svg { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; z-index: 4; overflow: visible; }
.dsh-grind-wb-jot-canvas { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; z-index: 5; }
.dsh-grind-wb-circle-box { position: absolute; border: 1.5px dashed var(--interactive-accent); background: color-mix(in srgb, var(--interactive-accent) 12%, transparent); pointer-events: none; z-index: 8; }
.dsh-grind-wb[data-pen-mode="true"] .dsh-grind-wb-sheet { user-select: none; touch-action: none; }
.dsh-grind-wb-group { margin-bottom: 18px; padding: 10px 0 14px; border-bottom: 1px solid var(--background-modifier-border); position: relative; }
.dsh-grind-wb-group[data-kind="answer"] { border-left: 3px solid var(--interactive-accent); padding-left: 12px; }
.dsh-grind-wb-group[data-correction="true"] { border-left: 3px solid var(--color-green, #2e9e62); padding-left: 12px; }
.dsh-grind-wb-group-head { display: flex; justify-content: space-between; align-items: center; gap: 8px; margin-bottom: 8px; font-weight: 600; }
.dsh-grind-wb-group-items { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 12px; align-items: start; }
.dsh-grind-wb-item { position: relative; border-radius: 10px; padding: 8px 10px; background: color-mix(in srgb, var(--background-primary) 88%, transparent); box-shadow: 0 1px 4px rgba(0,0,0,0.06); }
.dsh-grind-wb-item.style-key { border-left: 4px solid var(--interactive-accent); }
.dsh-grind-wb-item.style-careful { border-left: 4px solid var(--color-red, #d14b4b); }
.dsh-grind-wb-item.style-example { border-left: 4px solid var(--color-yellow, #d6a415); }
.dsh-grind-wb-item.is-crossed { text-decoration: line-through; opacity: 0.55; }
.dsh-grind-wb-item.is-circled, .dsh-grind-wb-spot-lit, .dsh-grind-wb-lit { background-color: color-mix(in srgb, #ffd84d 38%, transparent) !important; outline: 1px solid color-mix(in srgb, var(--interactive-accent) 50%, transparent); border-radius: 4px; }
.dsh-grind-wb-mark-circle { border: 1.8px solid var(--color-orange, #e07a2f); border-radius: 45%; padding: 0 2px; }
.dsh-grind-wb-mark-highlight { background: color-mix(in srgb, #ffe066 55%, transparent); border-radius: 3px; }
.dsh-grind-wb-mark-underline { border-bottom: 2px solid var(--interactive-accent); }
.dsh-grind-wb-unit-hidden { visibility: hidden; }
.dsh-grind-wb-line { margin: 3px 0; line-height: 1.65; white-space: pre-wrap; }
.dsh-grind-wb-line.kind-heading { font-size: 17px; font-weight: 700; }
.dsh-grind-wb-line.kind-code { font-family: var(--font-monospace); background: var(--background-secondary); padding: 8px; border-radius: 6px; }
.dsh-grind-wb-derive-line { display: flex; flex-wrap: wrap; gap: 14px; align-items: baseline; padding: 3px 0; }
.dsh-grind-wb-why { color: var(--text-muted); font-size: 12px; }
.dsh-grind-wb-note { font-size: 12px; color: var(--text-accent); margin-top: 4px; }
.dsh-grind-wb-card-title { font-weight: 700; margin-bottom: 4px; }
.dsh-grind-wb-term-en { color: var(--text-muted); font-weight: 400; margin-left: 6px; font-size: 12px; }
.dsh-grind-wb-versus { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
.dsh-grind-wb-table { border-collapse: collapse; width: 100%; font-size: 13px; }
.dsh-grind-wb-table td, .dsh-grind-wb-table th { border: 1px solid var(--background-modifier-border); padding: 5px 8px; text-align: left; }
.dsh-grind-wb-table td.is-lit, .dsh-grind-wb-table th.is-lit { background: color-mix(in srgb, #ffd84d 35%, transparent); }
.dsh-grind-wb-table[data-style="matrix"] td, .dsh-grind-wb-table[data-style="matrix"] th, .dsh-grind-wb-table[data-style="augmented"] td { border: none; text-align: center; }
.dsh-grind-wb-ask { border: 1px solid var(--interactive-accent); border-radius: 12px; padding: 12px; display: flex; flex-direction: column; gap: 8px; }
.dsh-grind-wb-choices { display: flex; flex-wrap: wrap; gap: 8px; }
.dsh-grind-wb-choice.is-correct { border-color: var(--color-green, #2e9e62); background: color-mix(in srgb, var(--color-green, #2e9e62) 18%, var(--background-primary)); color: var(--text-normal); }
.dsh-grind-wb-choice.is-wrong { border-color: var(--color-red, #d14b4b); background: color-mix(in srgb, var(--color-red, #d14b4b) 16%, var(--background-primary)); color: var(--text-normal); }
.dsh-grind-wb-wonder { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 10px; }
.dsh-grind-wb-svg { width: 100%; height: auto; display: block; max-height: 480px; }
.dsh-grind-wb-pic { max-width: 100%; border-radius: 8px; display: block; }
.dsh-grind-wb-caption-meta { font-size: 11px; color: var(--text-muted); margin-top: 6px; }
.dsh-grind-wb-status { font-size: 12px; color: var(--text-muted); min-height: 18px; }
.dsh-grind-wb-panel { border: 1px solid var(--background-modifier-border); border-radius: 12px; padding: 12px; display: flex; flex-direction: column; gap: 8px; background: var(--background-primary); }
.dsh-grind-wb-retell-line { padding: 3px 0; }
.dsh-grind-wb-mark-right { border-bottom: 2px solid var(--color-green, #2e9e62); }
.dsh-grind-wb-mark-wrong { border-bottom: 2px solid var(--color-red, #d14b4b); background: color-mix(in srgb, var(--color-red, #d14b4b) 12%, transparent); }
.dsh-grind-wb-mark-unclear { border-bottom: 2px dashed var(--color-yellow, #d6a415); background: color-mix(in srgb, var(--color-yellow, #d6a415) 12%, transparent); }
.dsh-grind-wb-lab-controls { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 8px; margin: 8px 0; }
.dsh-grind-wb-lab-metrics { display: flex; flex-wrap: wrap; gap: 8px; font-size: 12px; }
.dsh-grind-wb-lab-metric { background: var(--background-secondary); border-radius: 6px; padding: 3px 7px; }
.dsh-grind-glass-defs { position: absolute; width: 0; height: 0; overflow: hidden; }
.dsh-grind-wb-bold { font-weight: 700; }
.dsh-grind-wb-code { font-family: var(--font-monospace); }
.dsh-grind-wb-flex-fill { flex: 1; min-width: 0; }
.dsh-grind-wb-brace-wrap { display: flex; gap: 12px; align-items: center; }
.dsh-grind-wb-brace-svg { width: 24px; }
.dsh-grind-wb-brace-list { flex: 1; }
.dsh-grind-wb-timeline-list { display: grid; gap: 6px; }
.dsh-grind-wb-lab-label { display: block; font-size: 12px; }
.dsh-grind-wb-lab-progress { width: 100%; }
.dsh-grind-wb-answer-input-row { display: flex; gap: 6px; margin-top: 6px; }
.dsh-grind-wb-export-area { width: 100%; min-height: 120px; }
.dsh-grind-wb-sketch { border: 1px solid var(--background-modifier-border); }
.dsh-grind-wb-inline-label { margin-right: 8px; }
.dsh-grind-wb-clickable { cursor: pointer; }
`;

export function attachBoardStyles(host: HTMLElement, owner: Component): HTMLStyleElement {
  const doc = host.ownerDocument;
  const style = doc.createElement('style');
  style.setAttribute('data-dsh-grind-board-style', 'true');
  style.textContent = CSS;
  host.prepend(style);
  owner.register(() => { style.remove(); });
  return style;
}
