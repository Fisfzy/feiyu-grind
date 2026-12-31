const STYLE_ATTR = 'data-grind-labs-style';
const counts = new WeakMap<Document, number>();

export const LABS_CSS = `
.dsh-grind-lab, .dsh-grind-labs, .dsh-grind-lab-svg, .dt2-dc {
  --lab-ink: var(--text-normal, #20242b);
  --lab-muted: var(--text-muted, #667085);
  --lab-line: var(--background-modifier-border, #d7dce3);
  --lab-paper: var(--background-primary, #ffffff);
  --lab-blue: var(--color-blue, #2f6fed);
  --lab-warm: var(--color-orange, #e06a2b);
  --lab-accent: var(--interactive-accent, #2f8f83);
  --lab-amber: var(--color-yellow, #c99212);
  --lab-green: var(--color-green, #2e9e62);
  --lab-red: var(--color-red, #d14b4b);
  --dc-ink: var(--text-normal, #20242b);
  --dc-paper: var(--background-primary, #ffffff);
  --dc-active: var(--interactive-accent, #2f6fed);
  --dc-warm: var(--color-orange, #d96b27);
  --dc-teal: var(--color-teal, #2f8f83);
  --dc-light: #ffd966;
  --dc-current: var(--color-blue, #2f6fed);
  color: var(--lab-ink);
  font-size: 13px;
}
.dsh-grind-lab { display: flex; flex-direction: column; gap: 8px; padding: 10px; border: 1px solid var(--background-modifier-border, #d7dce3); border-radius: 10px; background: var(--background-primary, #fff); }
.dsh-grind-lab header, .dsh-grind-lab-row, .dsh-grind-lab-toolbar { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
.dsh-grind-lab header strong { font-size: 14px; }
.dsh-grind-lab header small { margin-inline-start: 8px; color: var(--text-muted, #667085); font-weight: 400; }
.dsh-grind-lab-spacer { margin-inline-start: auto; }
.dsh-grind-lab button, .dsh-grind-labs button { cursor: pointer; padding: 3px 9px; border-radius: 6px; border: 1px solid var(--background-modifier-border, #ccd2da); background: var(--background-secondary, #f5f6f8); color: var(--text-normal, #20242b); font-size: 12px; }
.dsh-grind-lab button[aria-pressed="true"] { background: var(--interactive-accent, #2f6fed); color: var(--text-on-accent, #fff); border-color: transparent; }
.dsh-grind-lab button:disabled { opacity: .45; cursor: default; }
.dsh-grind-lab-stage { display: flex; flex-wrap: wrap; gap: 10px; align-items: flex-start; }
.dsh-grind-lab-stage svg.dsh-grind-lab-svg { max-width: 100%; height: auto; flex: 1 1 280px; min-width: 260px; background: var(--background-primary, #fff); border-radius: 8px; touch-action: pan-y; }
.dsh-grind-lab-controls-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 6px 14px; }
.dsh-grind-lab-control { display: grid; grid-template-columns: minmax(80px, auto) 1fr 72px; align-items: center; gap: 6px; }
.dsh-grind-lab-control input[type="number"] { width: 100%; box-sizing: border-box; font-size: 12px; padding: 2px 4px; }
.dsh-grind-lab-control-range { width: 100%; }
.dsh-grind-lab-metrics { display: flex; flex-wrap: wrap; gap: 5px 10px; }
.dsh-grind-lab-metric { background: var(--background-secondary, #f4f5f7); border-radius: 6px; padding: 2px 7px; font-variant-numeric: tabular-nums; }
.dsh-grind-lab-formula { color: var(--text-muted, #555); font-size: 13px; overflow-x: auto; }
.dsh-grind-lab-note { font-size: 12px; color: var(--text-muted, #667085); }
.dsh-grind-lab-error { color: var(--color-red, #c93838); font-size: 12px; margin: 0; }
.dsh-grind-lab-predict { padding: 6px 8px; border: 1px dashed var(--interactive-accent, #2f6fed); border-radius: 8px; display: flex; flex-direction: column; gap: 5px; }
.dsh-grind-lab-moments { display: flex; flex-wrap: wrap; gap: 4px; }
.dsh-grind-lab-predict-number { width: 84px; }
.dsh-grind-lab-time-range { flex: 1 1 120px; }
.dsh-grind-lab-traces { max-width: 100%; height: auto; background: var(--background-secondary, #fafbfc); border-radius: 8px; }
.dsh-grind-labs { display: grid; grid-template-columns: 230px 1fr; gap: 12px; height: 100%; min-height: 420px; }
.dsh-grind-labs-sidebar { display: flex; flex-direction: column; gap: 6px; min-height: 0; border-inline-end: 1px solid var(--background-modifier-border, #ddd); padding-inline-end: 8px; }
.dsh-grind-labs-list { overflow-y: auto; display: flex; flex-direction: column; gap: 2px; flex: 1; min-height: 120px; }
.dsh-grind-labs-item { text-align: start; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; border: none !important; background: transparent !important; color: var(--text-normal, #222) !important; }
.dsh-grind-labs-item[aria-current="true"] { background: var(--background-modifier-hover, #e8ecf5) !important; font-weight: 600; }
.dsh-grind-labs-main { overflow-y: auto; min-width: 0; }
.dsh-grind-labs-search, .dsh-grind-labs-family { width: 100%; box-sizing: border-box; padding: 4px 6px; }
.dt2-dc { display: flex; flex-direction: column; gap: 6px; padding: 8px; border-radius: 10px; border: 1px solid var(--background-modifier-border, #d7dce3); background: var(--background-primary, #fff); }
.dt2-dc svg.dt2-dc-paper { max-width: 100%; height: auto; display: block; }
.dt2-dc-row { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
.dt2-dc-btn { cursor: pointer; padding: 3px 9px; border-radius: 6px; border: 1px solid var(--background-modifier-border, #ccd2da); background: var(--background-secondary, #f5f6f8); color: var(--text-normal, #20242b); font-size: 12px; }
.dt2-dc-btn[aria-pressed="true"] { background: var(--interactive-accent, #2f6fed); color: var(--text-on-accent, #fff); }
.dt2-dc-btn:disabled { opacity: .45; cursor: default; }
.dt2-dc-hot { cursor: pointer; outline-offset: 2px; }
.dt2-dc-error { color: var(--color-red, #c93838); font-size: 12px; margin: 2px 0; }
.dt2-dc-tip, .dt2-dc-counter { color: var(--text-muted, #667085); font-size: 12px; }
.dt2-dc-value { font-variant-numeric: tabular-nums; font-size: 14px; }
.dt2-dc-knob { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
.dt2-dc-knob input[type="number"] { width: 96px; }
.dt2-dc-builder { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; font-size: 12px; }
.dt2-dc-why { border-inline-start: 3px solid var(--interactive-accent, #2f6fed); padding: 4px 8px; font-size: 12px; background: var(--background-secondary, #f6f7f9); border-radius: 4px; }
.dt2-dc-eq { font-size: 14px; padding: 4px 0; }
.dt2-dc-sum { display: flex; flex-wrap: wrap; align-items: center; gap: 4px; }
.dt2-dc-term { display: inline-flex; flex-direction: column; align-items: center; margin: 0 3px; }
.dt2-dc-term small { font-size: 10px; color: var(--text-muted, #667085); }
.dt2-dc-changes { display: flex; flex-wrap: wrap; gap: 10px; font-size: 12px; }
.dt2-dc-pulse { animation-name: dsh-grind-dc-flow; animation-timing-function: linear; animation-iteration-count: infinite; }
@keyframes dsh-grind-dc-flow { to { stroke-dashoffset: -36; } }
.dsh-grind-circuit-builder { display: grid; grid-template-columns: minmax(180px, 260px) 1fr; gap: 12px; }
.dsh-grind-circuit-list { display: flex; flex-direction: column; gap: 4px; max-height: 520px; overflow-y: auto; }
`;

export function mountLabStyles(doc: Document): () => void {
  const count = counts.get(doc) ?? 0;
  counts.set(doc, count + 1);
  if (count === 0) {
    const style = doc.createElement('style');
    style.setAttribute(STYLE_ATTR, '');
    style.textContent = LABS_CSS;
    (doc.head ?? doc.body ?? doc.documentElement).appendChild(style);
  }
  let released = false;
  return () => {
    if (released) return;
    released = true;
    const next = (counts.get(doc) ?? 1) - 1;
    if (next <= 0) {
      counts.delete(doc);
      doc.querySelectorAll(`style[${STYLE_ATTR}]`).forEach((node) => node.remove());
    } else {
      counts.set(doc, next);
    }
  };
}
