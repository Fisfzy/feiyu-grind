import type { Component } from 'obsidian';

import { CHALK_STYLES } from './chalk/styles-chalk';

const CSS = CHALK_STYLES + `
.dsh-grind-root .dsh-grind-wb { display: flex; flex-direction: column; gap: 12px; min-height: 480px; color: var(--text-normal); background: var(--background-primary); border-radius: 16px; padding: 12px; position: relative; }
.dsh-grind-root .dsh-grind-wb[data-dsh-grind-glass-mode="on"] { background: color-mix(in srgb, var(--background-primary) 68%, transparent); backdrop-filter: blur(14px) saturate(1.2); }
.dsh-grind-root .dsh-grind-wb[data-dsh-grind-glass-mode="off"] { background: var(--background-primary); }
.dsh-grind-root .dsh-grind-wb-toolbar, .dsh-grind-root .dsh-grind-wb-penbar, .dsh-grind-root .dsh-grind-wb-askbar, .dsh-grind-root .dsh-grind-wb-circlebar { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
.dsh-grind-root .dsh-grind-wb button { cursor: pointer; border-radius: 8px; padding: 4px 10px; border: 1px solid var(--background-modifier-border); background: var(--background-secondary); color: var(--text-normal); font-size: 12px; }
.dsh-grind-root .dsh-grind-wb button[aria-pressed="true"], .dsh-grind-root .dsh-grind-wb button.is-active, .dsh-grind-root .dsh-grind-wb button.mod-cta { background: var(--interactive-accent); color: var(--text-on-accent); border-color: transparent; }
.dsh-grind-root .dsh-grind-wb button:disabled { opacity: 0.5; cursor: default; }
.dsh-grind-root .dsh-grind-wb select, .dsh-grind-root .dsh-grind-wb input[type="text"], .dsh-grind-root .dsh-grind-wb input[type="number"], .dsh-grind-root .dsh-grind-wb textarea { background: var(--background-primary); color: var(--text-normal); border: 1px solid var(--background-modifier-border); border-radius: 8px; padding: 5px 8px; font-size: 13px; }
.dsh-grind-root .dsh-grind-wb textarea { width: 100%; min-height: 64px; }
.dsh-grind-root .dsh-grind-wb-dock { display: flex; flex-wrap: wrap; gap: 10px; align-items: center; padding: 8px 10px; border-radius: 12px; background: color-mix(in srgb, var(--background-secondary) 85%, transparent); }
.dsh-grind-root .dsh-grind-wb[data-dsh-grind-glass-mode="on"] .dsh-grind-wb-dock { backdrop-filter: blur(10px); }
.dsh-grind-root .dsh-grind-wb-caption { min-height: 24px; font-size: 15px; line-height: 1.55; color: var(--text-normal); }
.dsh-grind-root .dsh-grind-wb-sheet-wrap { position: relative; max-height: 70vh; overflow: auto; border-radius: 14px; border: 1px solid var(--background-modifier-border); background: color-mix(in srgb, var(--background-secondary) 35%, var(--background-primary)); }
.dsh-grind-root .dsh-grind-wb[data-dsh-grind-glass-mode="on"] .dsh-grind-wb-sheet-wrap { background: color-mix(in srgb, var(--background-primary) 38%, transparent); }
.dsh-grind-root .dsh-grind-wb-sheet { position: relative; padding: 18px 22px 64px; min-height: 280px; }
.dsh-grind-root .dsh-grind-wb-jot-svg { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; z-index: 4; overflow: visible; }
.dsh-grind-root .dsh-grind-wb-jot-canvas { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; z-index: 5; }
.dsh-grind-root .dsh-grind-wb-circle-box { position: absolute; border: 1.5px dashed var(--interactive-accent); background: color-mix(in srgb, var(--interactive-accent) 12%, transparent); pointer-events: none; z-index: 8; }
.dsh-grind-root .dsh-grind-wb[data-pen-mode="true"] .dsh-grind-wb-sheet { user-select: none; touch-action: none; }
.dsh-grind-root .dsh-grind-wb-group { margin-bottom: 18px; padding: 10px 0 14px; border-bottom: 1px solid var(--background-modifier-border); position: relative; }
.dsh-grind-root .dsh-grind-wb-group[data-kind="answer"] { border-left: 3px solid var(--interactive-accent); padding-left: 12px; }
.dsh-grind-root .dsh-grind-wb-group[data-correction="true"] { border-left: 3px solid var(--color-green, #2e9e62); padding-left: 12px; }
.dsh-grind-root .dsh-grind-wb-group-head { display: flex; justify-content: space-between; align-items: center; gap: 8px; margin-bottom: 8px; font-weight: 600; }
.dsh-grind-root .dsh-grind-wb-group-items { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 12px; align-items: start; }
.dsh-grind-root .dsh-grind-wb-item { position: relative; border-radius: 10px; padding: 8px 10px; background: color-mix(in srgb, var(--background-primary) 88%, transparent); box-shadow: 0 1px 4px rgba(0,0,0,0.06); }
.dsh-grind-root .dsh-grind-wb-item.style-key { border-left: 4px solid var(--interactive-accent); }
.dsh-grind-root .dsh-grind-wb-item.style-careful { border-left: 4px solid var(--color-red, #d14b4b); }
.dsh-grind-root .dsh-grind-wb-item.style-example { border-left: 4px solid var(--color-yellow, #d6a415); }
.dsh-grind-root .dsh-grind-wb-item.is-crossed { text-decoration: line-through; opacity: 0.55; }
.dsh-grind-root .dsh-grind-wb-item.is-circled, .dsh-grind-root .dsh-grind-wb-spot-lit, .dsh-grind-root .dsh-grind-wb-lit { background-color: color-mix(in srgb, #ffd84d 38%, transparent) !important; outline: 1px solid color-mix(in srgb, var(--interactive-accent) 50%, transparent); border-radius: 4px; }
.dsh-grind-root .dsh-grind-wb-mark-circle { border: 1.8px solid var(--color-orange, #e07a2f); border-radius: 45%; padding: 0 2px; }
.dsh-grind-root .dsh-grind-wb-mark-highlight { background: color-mix(in srgb, #ffe066 55%, transparent); border-radius: 3px; }
.dsh-grind-root .dsh-grind-wb-mark-underline { border-bottom: 2px solid var(--interactive-accent); }
.dsh-grind-root .dsh-grind-wb-unit-hidden { visibility: hidden; }
.dsh-grind-root .dsh-grind-wb-line { margin: 3px 0; line-height: 1.65; white-space: pre-wrap; }
.dsh-grind-root .dsh-grind-wb-line.kind-heading { font-size: 17px; font-weight: 700; }
.dsh-grind-root .dsh-grind-wb-line.kind-code { font-family: var(--font-monospace); background: var(--background-secondary); padding: 8px; border-radius: 6px; }
.dsh-grind-root .dsh-grind-wb-derive-line { display: flex; flex-wrap: wrap; gap: 14px; align-items: baseline; padding: 3px 0; }
.dsh-grind-root .dsh-grind-wb-why { color: var(--text-muted); font-size: 12px; }
.dsh-grind-root .dsh-grind-wb-note { font-size: 12px; color: var(--text-accent); margin-top: 4px; }
.dsh-grind-root .dsh-grind-wb-card-title { font-weight: 700; margin-bottom: 4px; }
.dsh-grind-root .dsh-grind-wb-term-en { color: var(--text-muted); font-weight: 400; margin-left: 6px; font-size: 12px; }
.dsh-grind-root .dsh-grind-wb-versus { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
.dsh-grind-root .dsh-grind-wb-table { border-collapse: collapse; width: 100%; font-size: 13px; }
.dsh-grind-root .dsh-grind-wb-table td, .dsh-grind-root .dsh-grind-wb-table th { border: 1px solid var(--background-modifier-border); padding: 5px 8px; text-align: left; }
.dsh-grind-root .dsh-grind-wb-table td.is-lit, .dsh-grind-root .dsh-grind-wb-table th.is-lit { background: color-mix(in srgb, #ffd84d 35%, transparent); }
.dsh-grind-root .dsh-grind-wb-table[data-style="matrix"] td, .dsh-grind-root .dsh-grind-wb-table[data-style="matrix"] th, .dsh-grind-root .dsh-grind-wb-table[data-style="augmented"] td { border: none; text-align: center; }
.dsh-grind-root .dsh-grind-wb-ask { border: 1px solid var(--interactive-accent); border-radius: 12px; padding: 12px; display: flex; flex-direction: column; gap: 8px; }
.dsh-grind-root .dsh-grind-wb-choices { display: flex; flex-wrap: wrap; gap: 8px; }
.dsh-grind-root .dsh-grind-wb-choice.is-correct { border-color: var(--color-green, #2e9e62); background: color-mix(in srgb, var(--color-green, #2e9e62) 18%, var(--background-primary)); color: var(--text-normal); }
.dsh-grind-root .dsh-grind-wb-choice.is-wrong { border-color: var(--color-red, #d14b4b); background: color-mix(in srgb, var(--color-red, #d14b4b) 16%, var(--background-primary)); color: var(--text-normal); }
.dsh-grind-root .dsh-grind-wb-wonder { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 10px; }
.dsh-grind-root .dsh-grind-wb-svg { width: 100%; height: auto; display: block; max-height: 480px; }
.dsh-grind-root .dsh-grind-wb-pic { max-width: 100%; border-radius: 8px; display: block; }
.dsh-grind-root .dsh-grind-wb-caption-meta { font-size: 11px; color: var(--text-muted); margin-top: 6px; }
.dsh-grind-root .dsh-grind-wb-status { font-size: 12px; color: var(--text-muted); min-height: 18px; }
.dsh-grind-root .dsh-grind-wb-panel { border: 1px solid var(--background-modifier-border); border-radius: 12px; padding: 12px; display: flex; flex-direction: column; gap: 8px; background: var(--background-primary); }
.dsh-grind-root .dsh-grind-wb-retell-line { padding: 3px 0; }
.dsh-grind-root .dsh-grind-wb-mark-right { border-bottom: 2px solid var(--color-green, #2e9e62); }
.dsh-grind-root .dsh-grind-wb-mark-wrong { border-bottom: 2px solid var(--color-red, #d14b4b); background: color-mix(in srgb, var(--color-red, #d14b4b) 12%, transparent); }
.dsh-grind-root .dsh-grind-wb-mark-unclear { border-bottom: 2px dashed var(--color-yellow, #d6a415); background: color-mix(in srgb, var(--color-yellow, #d6a415) 12%, transparent); }
.dsh-grind-root .dsh-grind-wb-lab-controls { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 8px; margin: 8px 0; }
.dsh-grind-root .dsh-grind-wb-lab-metrics { display: flex; flex-wrap: wrap; gap: 8px; font-size: 12px; }
.dsh-grind-root .dsh-grind-wb-lab-metric { background: var(--background-secondary); border-radius: 6px; padding: 3px 7px; }
.dsh-grind-root .dsh-grind-glass-defs { position: absolute; width: 0; height: 0; overflow: hidden; }
.dsh-grind-root .dsh-grind-wb-bold { font-weight: 700; }
.dsh-grind-root .dsh-grind-wb-code { font-family: var(--font-monospace); }
.dsh-grind-root .dsh-grind-wb-flex-fill { flex: 1; min-width: 0; }
.dsh-grind-root .dsh-grind-wb-brace-wrap { display: flex; gap: 12px; align-items: center; }
.dsh-grind-root .dsh-grind-wb-brace-svg { width: 24px; }
.dsh-grind-root .dsh-grind-wb-brace-list { flex: 1; }
.dsh-grind-root .dsh-grind-wb-timeline-list { display: grid; gap: 6px; }
.dsh-grind-root .dsh-grind-wb-lab-label { display: block; font-size: 12px; }
.dsh-grind-root .dsh-grind-wb-lab-progress { width: 100%; }
.dsh-grind-root .dsh-grind-wb-answer-input-row { display: flex; gap: 6px; margin-top: 6px; }
.dsh-grind-root .dsh-grind-wb-export-area { width: 100%; min-height: 120px; }
.dsh-grind-root .dsh-grind-wb-sketch { border: 1px solid var(--background-modifier-border); }
.dsh-grind-root .dsh-grind-wb-inline-label { margin-right: 8px; }
.dsh-grind-root .dsh-grind-wb-clickable { cursor: pointer; }

.dsh-grind-root .dt2-wb-figure .dt2-wb-scene-text, .dsh-grind-root .dt2-wb-figure .dt2-wb-scene-note, .dsh-grind-root .dt2-wb-figure .dt2-wb-scene-new, .dsh-grind-root .dt2-wb-figure .dt2-wb-scene-aside { text-anchor: middle; font-family: var(--dsw-font-family, system-ui); font-size: 15px; font-weight: 600; }
.dsh-grind-root .dt2-wb-figure .dt2-wb-scene-note { font-size: 12.5px; font-weight: 400; fill: var(--dt2-muted); }
.dsh-grind-root .dt2-wb-figure .dt2-wb-scene-aside { font-size: 14px; paint-order: stroke; stroke: var(--dt2-raised); stroke-width: 6px; stroke-linejoin: round; }
.dsh-grind-root .dt2-wb-twins { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; align-items: end; }
.dsh-grind-root .dt2-wb-figname { margin: 0 0 6px; text-align: center; font-size: 0.82em; line-height: 1.45; color: var(--dt2-muted); text-wrap: balance; }
.dsh-grind-root .dt2-wb-scene { --p: var(--dt2-accent); } .dsh-grind-root .dt2-wb-scene [data-tone="mine"] { --p: var(--mine); --ink: var(--dt2-amber-ink); } .dsh-grind-root .dt2-wb-scene [data-tone="wrong"] { --p: var(--dt2-coral); --ink: var(--dt2-coral-ink); } .dsh-grind-root .dt2-wb-scene [data-tone="right"] { --p: var(--dt2-green); --ink: var(--dt2-green); }
.dsh-grind-root .dt2-wb-figure [data-tone] :is(.dt2-wb-scene-text, .dt2-wb-scene-aside) { fill: var(--ink); }
.dsh-grind-root .dt2-wb-scene-card { fill: color-mix(in srgb, var(--p) 10%, var(--dt2-raised)); stroke: var(--p); stroke-width: 1.8; stroke-linejoin: round; } .dsh-grind-root .dt2-wb-scene-shade { fill: var(--p); opacity: 0.13; }
.dsh-grind-root [data-look="bright"] > g > .dt2-wb-scene-card { fill: color-mix(in srgb, var(--p) 24%, var(--dt2-raised)); stroke-width: 2.8; }
.dsh-grind-root [data-look="ghost"] > g > .dt2-wb-scene-card { fill: var(--dt2-raised); stroke-dasharray: 5 6; } .dsh-grind-root [data-look="ghost"] > g > .dt2-wb-scene-shade { opacity: 0; }
.dsh-grind-root .dt2-wb-figure [data-look="ghost"] .dt2-wb-scene-text { fill: color-mix(in srgb, var(--p) 78%, var(--dt2-text)); }
.dsh-grind-root .dt2-wb-scene-line path { fill: none; stroke: color-mix(in srgb, var(--p) 74%, var(--dt2-text)); stroke-width: 2.4; stroke-linecap: round; } .dsh-grind-root .dt2-wb-scene-line path[data-thick] { stroke-width: 6; } .dsh-grind-root .dt2-wb-scene-line[data-look="bright"] path { stroke: var(--p); stroke-width: 4; }
.dsh-grind-root .dt2-wb-scene-line path[data-bond="near"] { fill: color-mix(in srgb, var(--p) 74%, var(--dt2-text)); stroke-width: 1; stroke-linejoin: round; } .dsh-grind-root .dt2-wb-scene-line path[data-bond="far"] { stroke-width: 2; stroke-linecap: butt; }
.dsh-grind-root .dt2-wb-scene-tip { fill: color-mix(in srgb, var(--p) 74%, var(--dt2-text)); fill: context-stroke; }
/* 主图是这节课的主角，纸面带一点蓝，不是一张白卡片 */
.dsh-grind-root .dt2-wb-figure.dt2-wb-scene .dt2-wb-paper { background: radial-gradient(130% 100% at 50% 0%, color-mix(in srgb, var(--dt2-accent) 15%, var(--dt2-raised)), color-mix(in srgb, var(--dt2-accent) 5%, var(--dt2-raised)) 72%); }
.dsh-grind-root .dt2-wb-scene-thing image { transition: opacity 300ms, filter 300ms; } .dsh-grind-root .dt2-wb-scene-thing[data-look="ghost"] image { opacity: 0.4; filter: grayscale(1); }
/* 前面几段写过的，缩成一行留在上面 */
.dsh-grind-root .dt2-wb-earlier { display: flex; flex-direction: column; gap: 2px; padding-bottom: 10px; border-bottom: 1px dashed color-mix(in srgb, var(--dt2-accent) 34%, transparent); }
.dsh-grind-root .dt2-wb-earlier > span { color: var(--dt2-muted); font-family: var(--dsw-font-family, system-ui); font-size: 12px; }
.dsh-grind-root .dt2-wb-earlier > button { margin: 0 -8px; padding: 3px 8px; border: 0; border-radius: 8px; background: none; color: color-mix(in srgb, var(--dt2-text) 72%, var(--dt2-board)); font: inherit; font-size: 0.86em; line-height: 1.6; text-align: left; cursor: pointer; transition: background-color 160ms; }
.dsh-grind-root .dt2-wb-earlier > button:hover { background: var(--dt2-tint); }
/* 主图旁边的板书：画通一步写一行，一行接一行往下长。左边一条线串起来，看得出是一步推一步 */
.dsh-grind-root .dt2-wb-group[data-scene] .dt2-wb-note:not([data-style]) { padding: 2px 0 2px 22px; font-size: 1.12em; line-height: 1.75; }
.dsh-grind-root .dt2-wb-group[data-scene] .dt2-wb-note:not([data-style])::before { content: ''; position: absolute; top: 0.72em; bottom: 0.5em; left: 5px; width: 3px; border-radius: 9px; background: linear-gradient(var(--dt2-accent), color-mix(in srgb, var(--dt2-accent) 18%, transparent)); }
.dsh-grind-root .dt2-wb-group[data-scene] .dt2-wb-note:not([data-style])::after { content: ''; position: absolute; top: 0.62em; left: 0; width: 13px; height: 13px; border-radius: 50%; background: var(--dt2-accent); box-shadow: 0 0 0 4px var(--dt2-board); }
.dsh-grind-root .dt2-wb-scene-dot circle { fill: var(--dt2-coral); stroke: var(--dt2-raised); stroke-width: 1.5; } .dsh-grind-root .dt2-wb-scene-dot[data-look="bright"] text { fill: var(--dt2-coral-ink); }
.dsh-grind-root .dt2-wb-scene-shape { fill: color-mix(in srgb, var(--p) 13%, var(--dt2-raised)); stroke: color-mix(in srgb, var(--p) 80%, var(--dt2-text)); stroke-width: 2.6; stroke-linejoin: round; } .dsh-grind-root .dt2-wb-scene-shape[data-look="ghost"] { fill: none; stroke-dasharray: 5 7; } .dsh-grind-root .dt2-wb-scene-shape[data-look="bright"] { fill: color-mix(in srgb, var(--p) 26%, var(--dt2-raised)); }
.dsh-grind-root .dt2-wb-scene-block path { stroke: color-mix(in srgb, var(--p) 62%, var(--dt2-text)); stroke-linecap: round; } .dsh-grind-root .dt2-wb-scene-body { fill: var(--p); stroke: color-mix(in srgb, var(--p) 46%, var(--dt2-text)); stroke-width: 2; } .dsh-grind-root .dt2-wb-scene-shine { fill: #ffffff; opacity: 0.55; }
.dsh-grind-root .dt2-wb-scene-palm { fill: var(--dt2-raised); stroke: color-mix(in srgb, var(--p) 62%, var(--dt2-text)); stroke-width: 1.8; }
.dsh-grind-root .dt2-wb-scene-block[data-look="bright"] .dt2-wb-scene-body { stroke-width: 4; }
.dsh-grind-root .dt2-wb-scene-open { fill: var(--mine); fill-opacity: 0; stroke: none; cursor: pointer; } .dsh-grind-root .dt2-wb-scene-open:is(:hover, :focus-visible) { fill-opacity: 0.32; outline: none; }
.dsh-grind-root .dt2-wb-scene-word rect { fill: var(--dt2-fill); } .dsh-grind-root .dt2-wb-figure .dt2-wb-scene-word text { fill: var(--dt2-on-fill); } .dsh-grind-root .dt2-wb-figure .dt2-wb-scene-word .dt2-wb-scene-note { opacity: 0.92; } .dsh-grind-root .dt2-wb-scene-leader { fill: none; stroke: var(--dt2-fill); stroke-width: 2.4; stroke-linecap: round; }
.dsh-grind-root .dt2-wb-lost { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin: 10px 4px 2px; color: var(--dt2-coral-ink); font-size: 13px; } .dsh-grind-root .dt2-wb-lost > .dt2-chip { min-height: 32px; padding: 0 12px; border-radius: 99px; }
.dsh-grind-root .dt2-wb-wonder { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin: 10px 4px 2px; color: var(--dt2-muted); font-size: 13px; } .dsh-grind-root .dt2-wb-wonder > .dt2-chip { min-height: 32px; padding: 0 12px; border-radius: 99px; background: var(--dt2-amber-tint); color: var(--dt2-amber-ink); font-size: 13px; } .dsh-grind-root .dt2-wb-wonder > .dt2-chip:hover { background: color-mix(in srgb, var(--dt2-amber) 24%, transparent); color: var(--dt2-amber-ink); }
.dsh-grind-root .dt2-wb-scene-line path[data-film] { stroke: transparent; stroke-width: 24; } .dsh-grind-root .dt2-wb-scene-membrane circle { fill: color-mix(in srgb, var(--p) 58%, var(--dt2-raised)); stroke: color-mix(in srgb, var(--p) 80%, var(--dt2-text)); stroke-width: 1.2; }
.dsh-grind-root .dt2-wb-figure .dt2-wb-scene-line .dt2-wb-scene-membrane path { stroke: color-mix(in srgb, var(--p) 46%, var(--dt2-raised)); stroke-width: 1.4; }
.dsh-grind-root .dt2-wb-scene-ion { --i: var(--dt2-accent); } .dsh-grind-root .dt2-wb-scene-ion[data-tint="amber"] { --i: var(--dt2-amber); } .dsh-grind-root .dt2-wb-scene-ion[data-tint="coral"] { --i: var(--dt2-coral); } .dsh-grind-root .dt2-wb-scene-ion[data-tint="green"] { --i: var(--dt2-green); }
.dsh-grind-root .dt2-wb-scene-ion circle { fill: color-mix(in srgb, var(--i) 22%, var(--dt2-raised)); stroke: var(--i); stroke-width: 1.8; } .dsh-grind-root .dt2-wb-figure .dt2-wb-scene-ion text { text-anchor: middle; font-family: var(--dsw-font-family, system-ui); font-size: 11.5px; font-weight: 700; fill: var(--dt2-text); }
/* 实验仪器：玻璃是细线加一层很淡的底，里面的东西才有颜色 */
.dsh-grind-root .dt2-wb-ware { --g: color-mix(in srgb, var(--p) 46%, var(--dt2-text)); } .dsh-grind-root .dt2-wb-ware path, .dsh-grind-root .dt2-wb-ware-pipe path { vector-effect: non-scaling-stroke; stroke-linecap: round; stroke-linejoin: round; }
.dsh-grind-root .dt2-wb-ware-body { fill: color-mix(in srgb, var(--dt2-raised) 78%, transparent); } .dsh-grind-root .dt2-wb-ware-body[data-metal] { fill: color-mix(in srgb, var(--dt2-text) 34%, var(--dt2-raised)); stroke: var(--g); stroke-width: 1.8; }
.dsh-grind-root .dt2-wb-ware-body[data-paint] { fill: color-mix(in srgb, var(--p) 26%, var(--dt2-raised)); fill-rule: evenodd; } .dsh-grind-root .dt2-wb-ware path.dt2-wb-ware-limb { vector-effect: none; fill: none; stroke: color-mix(in srgb, var(--dt2-text) 72%, var(--p)); } .dsh-grind-root .dt2-wb-ware path.dt2-wb-ware-limb[data-shirt] { stroke: color-mix(in srgb, var(--p) 78%, var(--dt2-raised)); }
.dsh-grind-root .dt2-wb-ware-rim { fill: none; stroke: var(--g); stroke-width: 2.2; } .dsh-grind-root [data-look="bright"] > .dt2-wb-ware > .dt2-wb-ware-rim { stroke: var(--p); stroke-width: 3; }
.dsh-grind-root .dt2-wb-ware-marks { fill: none; stroke: var(--g); stroke-width: 1; opacity: 0.6; } .dsh-grind-root .dt2-wb-ware-solid { fill: color-mix(in srgb, var(--dt2-text) 46%, var(--dt2-raised)); stroke: var(--g); stroke-width: 1.4; }
.dsh-grind-root .dt2-wb-ware-cork { fill: color-mix(in srgb, var(--dt2-amber) 52%, var(--dt2-raised)); stroke: color-mix(in srgb, var(--dt2-amber) 70%, var(--dt2-text)); stroke-width: 1.4; }
.dsh-grind-root .dt2-wb-ware-liquid { --l: var(--dt2-accent); --d: 24%; } .dsh-grind-root .dt2-wb-ware-liquid > rect { fill: color-mix(in srgb, var(--l) var(--d), var(--dt2-raised)); } .dsh-grind-root .dt2-wb-ware-liquid > path { stroke: color-mix(in srgb, var(--l) 70%, var(--dt2-text)); stroke-width: 1.6; } .dsh-grind-root .dt2-wb-ware-liquid > circle { fill: var(--dt2-raised); stroke: color-mix(in srgb, var(--l) 60%, var(--dt2-text)); stroke-width: 1.1; opacity: 0.9; }
.dsh-grind-root .dt2-wb-ware-liquid[data-liquid="blue"] { --l: #2f7df0; --d: 58%; } .dsh-grind-root .dt2-wb-ware-liquid[data-liquid="green"] { --l: #2ea36b; --d: 52%; } .dsh-grind-root .dt2-wb-ware-liquid[data-liquid="yellow"] { --l: #eabf1c; --d: 58%; } .dsh-grind-root .dt2-wb-ware-liquid[data-liquid="orange"] { --l: #ef8a2b; --d: 60%; } .dsh-grind-root .dt2-wb-ware-liquid[data-liquid="red"] { --l: #d8433f; --d: 56%; }
.dsh-grind-root .dt2-wb-ware-liquid[data-liquid="pink"] { --l: #ef6fa8; --d: 46%; } .dsh-grind-root .dt2-wb-ware-liquid[data-liquid="purple"] { --l: #8a3cc4; --d: 62%; } .dsh-grind-root .dt2-wb-ware-liquid[data-liquid="brown"] { --l: #97592b; --d: 60%; } .dsh-grind-root .dt2-wb-ware-liquid[data-liquid="white"] { --l: #aab6c6; --d: 46%; }
.dsh-grind-root .dt2-wb-ware-red path { stroke: var(--dt2-coral); stroke-width: 2.4; } .dsh-grind-root .dt2-wb-ware-red circle { fill: var(--dt2-coral); } .dsh-grind-root .dt2-wb-ware-flame path { fill: var(--dt2-amber); opacity: 0.85; } .dsh-grind-root .dt2-wb-ware-flame path[data-inner] { fill: var(--dt2-coral); opacity: 0.8; }
.dsh-grind-root .dt2-wb-ware-pipe > path { fill: none; stroke: color-mix(in srgb, var(--p) 46%, var(--dt2-text)); stroke-width: 9; stroke-linecap: butt; } .dsh-grind-root .dt2-wb-ware-pipe > path[data-inside] { stroke: var(--dt2-raised); stroke-width: 5; } .dsh-grind-root .dt2-wb-ware-pipe[data-solid] > path[data-inside] { stroke: color-mix(in srgb, var(--dt2-amber) 34%, var(--dt2-raised)); stroke-width: 10; } .dsh-grind-root .dt2-wb-ware-pipe[data-solid] > path:first-child { stroke-width: 14; }
.dsh-grind-root .dt2-wb-ware-lead { fill: none; stroke: color-mix(in srgb, var(--dt2-text) 55%, var(--dt2-raised)); stroke-width: 1.3; } .dsh-grind-root circle.dt2-wb-ware-lead { fill: var(--dt2-text); stroke: none; }
.dsh-grind-root .dt2-wb-ware-pipe > path[data-flow] { fill: var(--dt2-coral); stroke: var(--dt2-raised); stroke-width: 1.6; } .dsh-grind-root .dt2-wb-ware-pipe > circle { fill: var(--dt2-raised); stroke: color-mix(in srgb, var(--p) 60%, var(--dt2-text)); stroke-width: 1.2; }
.dsh-grind-root .dt2-wb-scene-shape[data-tiny] { fill: color-mix(in srgb, var(--p) 72%, var(--dt2-raised)); stroke-width: 1.4; }
.dsh-grind-root .dt2-wb-scene-gates .dt2-wb-scene-shape { fill: color-mix(in srgb, var(--dt2-amber) 55%, var(--dt2-raised)); stroke: var(--dt2-amber); }


/* 术语卡：左边一道马克笔，名字底下刷一笔 */
.dsh-grind-root .dt2-wb-term { position: relative; margin: 0; padding: 12px 20px 14px 24px; border-radius: 16px; background: var(--dt2-raised); box-shadow: var(--dt2-lift-1); line-height: 1.75; }
.dsh-grind-root .dt2-wb-term::before { content: ''; position: absolute; left: 8px; top: 13px; bottom: 13px; width: 4px; border-radius: 4px; background: var(--dt2-accent); }
.dsh-grind-root .dt2-wb-term > figcaption { display: flex; flex-wrap: wrap; align-items: baseline; gap: 2px 12px; }
.dsh-grind-root .dt2-wb-term > figcaption > b { padding: 0 3px; font-size: 1.24em; font-weight: 600; line-height: 1.5; background: linear-gradient(var(--dt2-amber-mark), var(--dt2-amber-mark)) 0 86% / 100% 30% no-repeat; }
.dsh-grind-root .dt2-wb-term > figcaption > i { color: var(--dt2-accent-ink); font-size: 1.02em; }
.dsh-grind-root .dt2-wb-term > p:not(.dt2-wb-aside) { margin: 5px 0 0; overflow-wrap: anywhere; }
.dsh-grind-root .dt2-wb-term > .dt2-math { margin-top: 6px; font-size: 1.12em; overflow-x: auto; overflow-y: hidden; }

/* 一个大括号，右边分几类 */
.dsh-grind-root .dt2-wb-brace { position: relative; display: grid; grid-template-columns: minmax(3em, max-content) 22px minmax(0, 1fr); align-items: center; gap: 0 12px; margin: 0; padding: 6px 0; line-height: 1.6; }
.dsh-grind-root .dt2-wb-brace > figcaption { max-width: 9em; font-size: 1.1em; font-weight: 600; text-align: center; text-wrap: balance; }
.dsh-grind-root .dt2-wb-brace > svg:not(.dt2-wb-marks) { width: 22px; height: 100%; overflow: visible; } .dsh-grind-root .dt2-wb-brace > svg:not(.dt2-wb-marks) path { fill: none; stroke: var(--dt2-accent); stroke-width: 2.4; stroke-linecap: round; stroke-linejoin: round; }
.dsh-grind-root .dt2-wb-brace > ol { display: flex; flex-direction: column; gap: 10px; margin: 0; padding: 4px 0; list-style: none; }
.dsh-grind-root .dt2-wb-brace li { display: grid; gap: 0; overflow-wrap: anywhere; } .dsh-grind-root .dt2-wb-brace li > b { color: color-mix(in srgb, var(--n) 82%, var(--dt2-text)); font-weight: 600; } .dsh-grind-root .dt2-wb-brace li > span { color: var(--dt2-muted); font-size: 0.92em; }

/* 两样东西对着比 */
.dsh-grind-root .dt2-wb-versus { position: relative; margin: 0; padding: 12px 18px 10px; border-radius: 18px; background: var(--dt2-raised); box-shadow: var(--dt2-lift-1); }
.dsh-grind-root .dt2-wb-versus table { width: 100%; table-layout: fixed; border-collapse: collapse; }
.dsh-grind-root .dt2-wb-versus :is(th, td) { padding: 7px 14px 7px 0; text-align: left; vertical-align: top; line-height: 1.55; overflow-wrap: anywhere; } .dsh-grind-root .dt2-wb-versus :is(th, td) + :is(th, td) { padding: 7px 0 7px 18px; border-left: 1.5px dashed var(--dt2-line); }
.dsh-grind-root .dt2-wb-versus th { padding-bottom: 9px; font-size: 1.08em; font-weight: 600; } .dsh-grind-root .dt2-wb-versus tbody tr + tr td { border-top: 0.5px solid var(--dt2-line); }
.dsh-grind-root .dt2-wb-versus th > span { padding: 0 3px; background: linear-gradient(var(--dt2-coral-tint), var(--dt2-coral-tint)); box-shadow: inset 0 -2px 0 var(--dt2-coral); } .dsh-grind-root .dt2-wb-versus th + th > span { background: linear-gradient(var(--dt2-teal-tint), var(--dt2-teal-tint)); box-shadow: inset 0 -2px 0 var(--dt2-teal); }

/* 圈边上手写的一句 */
.dsh-grind-root .dt2-wb-aside { margin: -2px 0 2px; color: var(--dt2-coral-ink); font-family: var(--font-text); font-size: 0.95em; line-height: 1.5; }
/* 荧光笔垫在字底下，不能盖住字 */
.dsh-grind-root .dt2-wb-marked { position: relative; } .dsh-grind-root :is(.dt2-wb-marked, .dt2-wb-term, .dt2-wb-brace, .dt2-wb-versus) { isolation: isolate; } .dsh-grind-root :is(.dt2-wb-marked, .dt2-wb-term, .dt2-wb-brace, .dt2-wb-versus) > .dt2-wb-marks { z-index: -1; } .dsh-grind-root :is(.dt2-wb-derive > li, .dt2-wb-term > figcaption) > .dt2-wb-aside { flex: 1 0 100%; }
.dsh-grind-root .dt2-wb-aside > span { display: inline-flex; align-items: baseline; gap: 6px; } .dsh-grind-root .dt2-wb-aside svg { flex: none; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }

/* 选完一项，导师马上接着说的那句 */
.dsh-grind-root .dt2-wb-group.dt2-wb-instant { display: grid; grid-template-columns: auto minmax(0, 1fr); align-items: start; gap: 12px; max-width: 760px; } .dsh-grind-root .dt2-wb-group.dt2-wb-instant:not(:has(> .dt2-face)) { grid-template-columns: minmax(0, 1fr); }
.dsh-grind-root .dt2-wb-instant > p { margin: 0; padding: 10px 16px; border-radius: 6px 18px 18px 18px; background: var(--dt2-raised); box-shadow: var(--dt2-lift-1); line-height: 1.7; overflow-wrap: anywhere; }

/* 换你来讲时先挡住的几样 */
.dsh-grind-root .dt2-wb-board[data-covered] :is(.dt2-wb-term > p, .dt2-wb-term > .dt2-math, .dt2-wb-brace li > span, .dt2-wb-versus td) { border-radius: 6px; background: color-mix(in srgb, var(--dt2-amber) 22%, var(--dt2-raised)); color: transparent; }

/* 课后笔记：像一页笔记本，左边一条红线 */
.dsh-grind-root .dt2-wb-sheetcard { position: relative; width: min(680px, 100%); box-sizing: border-box; margin: 20px 0 0; padding: 16px 24px 20px 36px; border-radius: 22px; background: var(--dt2-raised); box-shadow: var(--dt2-lift-2); text-align: left; }
.dsh-grind-root .dt2-wb-sheetcard::before { content: ''; position: absolute; left: 20px; top: 16px; bottom: 16px; width: 1.5px; background: color-mix(in srgb, var(--dt2-coral) 46%, transparent); }
.dsh-grind-root .dt2-wb-sheetcard > h4 { display: flex; flex-wrap: wrap; align-items: center; gap: 2px 8px; margin: 0 0 8px; font-size: 17px; font-weight: 600; line-height: 1.5; } .dsh-grind-root .dt2-wb-sheetcard > h4 > svg { color: var(--dt2-accent); } .dsh-grind-root .dt2-wb-sheetcard > h4 > small { color: var(--dt2-muted); font-size: 12px; font-weight: 400; }
.dsh-grind-root .dt2-wb-sheetnote { font-size: 14.5px; line-height: 1.7; } .dsh-grind-root .dt2-wb-sheetnote dl { margin: 0; }
.dsh-grind-root .dt2-wb-sheetnote dl > div { display: grid; grid-template-columns: minmax(7.5em, 30%) minmax(0, 1fr); gap: 2px 20px; padding: 9px 0; border-bottom: 0.5px solid var(--dt2-line); }
.dsh-grind-root .dt2-wb-sheetnote dt b { display: block; font-weight: 600; line-height: 1.55; } .dsh-grind-root .dt2-wb-sheetnote dt i { display: block; color: var(--dt2-accent-ink); font-size: 13px; line-height: 1.45; overflow-wrap: anywhere; }
.dsh-grind-root .dt2-wb-sheetnote dd { min-width: 0; margin: 0; overflow-wrap: anywhere; } .dsh-grind-root .dt2-wb-sheet-tex { display: block; margin-top: 2px; overflow-x: auto; overflow-y: hidden; }
.dsh-grind-root .dt2-wb-sheetnote > section { margin-top: 14px; } .dsh-grind-root .dt2-wb-sheetnote h5 { display: flex; align-items: center; gap: 6px; margin: 0 0 3px; font-size: 13px; font-weight: 600; line-height: 1.6; } .dsh-grind-root .dt2-wb-sheetnote [data-kind="learned"] > h5 { color: var(--dt2-green-ink); } .dsh-grind-root .dt2-wb-sheetnote [data-kind="careful"] > h5 { color: var(--dt2-coral-ink); }
.dsh-grind-root .dt2-wb-sheetnote ul { margin: 0; padding: 0 0 0 1.3em; } .dsh-grind-root .dt2-wb-sheetnote li { padding: 1px 0; }
/* 一个词不从中间拆开，两三个字的格子不折行；实在放不下就左右滑 */
.dsh-grind-root .dt2-wb-table :is(th, td, .dt2-rich-text) { overflow-wrap: break-word; } .dsh-grind-root .dt2-wb-table th small { display: block; color: var(--dt2-muted); font-size: 0.86em; font-weight: 400; white-space: nowrap; }
@container dt2-wb (min-width: 561px) { .dsh-grind-root .dt2-wb-table [data-brief], .dsh-grind-root .dt2-wb-table [data-brief] .dt2-rich-text { white-space: nowrap; } .dsh-grind-root .dt2-wb-table[data-style="table"]:has(th:nth-child(5)) :is(th, td) { padding-inline: 10px; } .dsh-grind-root .dt2-wb-table[data-style="table"]:has(th:nth-child(7)) :is(th, td) { padding-inline: 6px; } }
/* 自己读的时候，导师说的话。和写在板上的用不同的字，分得出哪句是讲、哪句是板书 */ .dsh-grind-root .dt2-wb-said { margin: 0; font-family: var(--dsw-font-family, system-ui); font-size: 0.97em; line-height: 1.85; overflow-wrap: break-word; }
@container (max-width: 560px) {
  .dsh-grind-root .dt2-wb-brace { grid-template-columns: minmax(0, 1fr); gap: 6px; } .dsh-grind-root .dt2-wb-brace > figcaption { max-width: none; text-align: left; } .dsh-grind-root .dt2-wb-brace > svg:not(.dt2-wb-marks) { display: none; } .dsh-grind-root .dt2-wb-brace > ol { padding-left: 14px; border-left: 2.5px solid var(--dt2-accent); }
  .dsh-grind-root .dt2-wb-sheetcard { padding: 14px 16px 16px 26px; } .dsh-grind-root .dt2-wb-sheetcard::before { left: 13px; } .dsh-grind-root .dt2-wb-sheetnote dl > div { grid-template-columns: minmax(0, 1fr); }
}


.dsh-grind-root .dt2-wb-ask .dt2-choice[data-mark="right"]:disabled { opacity: 1; background: var(--dt2-green-tint); box-shadow: 0 0 0 1.5px var(--dt2-green); }
.dsh-grind-root .dt2-wb-ask .dt2-choice[data-mark="right"] .dt2-choice-key { background: var(--dt2-green); color: var(--dt2-bg); box-shadow: none; }
.dsh-grind-root .dt2-wb-ask .dt2-choice[data-mark="wrong"]:disabled { opacity: 1; background: var(--dt2-red-tint); box-shadow: 0 0 0 1.5px var(--dt2-red); }
.dsh-grind-root .dt2-wb-ask .dt2-choice[data-mark="wrong"] .dt2-choice-key { background: var(--dt2-red); color: var(--dt2-bg); box-shadow: none; }
.dsh-grind-root .dt2-wb-verdict { margin: 4px 0 0; line-height: 1.6; } .dsh-grind-root .dt2-wb-verdict > b { font-weight: 600; } .dsh-grind-root .dt2-wb-verdict[data-right="true"] > b { color: var(--dt2-green-ink); } .dsh-grind-root .dt2-wb-verdict[data-right="false"] > b { color: var(--dt2-red); }
.dsh-grind-root .dt2-wb-fast { position: absolute; z-index: 5; top: 14px; left: 50%; translate: -50% 0; margin: 0; padding: 6px 14px; border-radius: 999px; background: rgb(20 24 40 / 0.78); color: #fff; font-size: 13px; pointer-events: none; white-space: nowrap; }
.dsh-grind-root .dt2-wb-stage[data-fast] { user-select: none; -webkit-user-select: none; }
.dsh-grind-root .dt2-wb-options { display: grid; gap: inherit; }
.dsh-grind-root .dt2-wb-options[data-pair] { grid-template-columns: repeat(auto-fit, minmax(min(100%, max(40%, 250px)), 1fr)); }
/* 过一遍的课多出快点、慢点、来一道：和播放键放一排，不把上面的图顶掉一截。别的按钮只留小图，腾出地方 */
.dsh-grind-root .dt2-wb-dock:has(.dt2-wb-quick) { width: min(820px, calc(100% - 32px)); } .dsh-grind-root .dt2-wb-bar:has(.dt2-wb-quick) .dt2-wb-hand-label { display: none; }
.dsh-grind-root .dt2-wb-quick { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; } .dsh-grind-root .dt2-wb-quick > .dt2-chip { min-height: 32px; padding: 0 12px; border-radius: 99px; font-size: 13px; white-space: nowrap; } .dsh-grind-root .dt2-wb-quick > .dt2-chip > span:first-child { display: none; }
.dsh-grind-root .dt2-wb-quick-note { position: absolute; left: 16px; bottom: calc(100% + 8px); padding: 6px 12px; border-radius: 12px; background: var(--dt2-raised); color: var(--dt2-muted); box-shadow: var(--dt2-lift-1); font-size: 13px; line-height: 1.5; pointer-events: none; animation: dt2-wb-noted 6s linear forwards; }
@keyframes dt2-wb-noted { 0%, 85% { opacity: 1; } 100% { opacity: 0; } }
@container dt2-wb (min-width: 700px) and (max-width: 859px) {
  .dsh-grind-root .dt2-wb-bar:has(.dt2-wb-quick) { grid-template-columns: auto minmax(0, 1fr) auto; }
}
@container dt2-wb (max-width: 699px) {
  .dsh-grind-root .dt2-wb-dock:has(.dt2-wb-quick) { width: min(680px, calc(100% - 32px)); } .dsh-grind-root .dt2-wb-bar:has(.dt2-wb-quick) { grid-template-columns: auto auto minmax(0, 1fr) auto; row-gap: 6px; }
  .dsh-grind-root .dt2-wb-where:has(> .dt2-wb-quick) { display: contents; } .dsh-grind-root .dt2-wb-where:has(> .dt2-wb-quick) > .dt2-wb-synth-tag { display: none; }
  .dsh-grind-root .dt2-wb-where > .dt2-wb-count { grid-area: 2 / 1; } .dsh-grind-root .dt2-wb-where > .dt2-wb-note-open { grid-area: 2 / 2; } .dsh-grind-root .dt2-wb-bar:has(.dt2-wb-quick) > .dt2-wb-main { grid-area: 2 / 3; } .dsh-grind-root .dt2-wb-bar:has(.dt2-wb-quick) > .dt2-wb-side { grid-area: 2 / 4; }
  .dsh-grind-root .dt2-wb-quick { grid-area: 1 / 1 / 2 / -1; margin: 8px 4px 0; } .dsh-grind-root .dt2-wb-quick > .dt2-chip > span:first-child { display: inline; } .dsh-grind-root .dt2-wb-quick > .dt2-chip > span:last-child { display: none; }
  .dsh-grind-root .dt2-wb-quick-note { position: static; padding: 0 4px; background: none; box-shadow: none; animation: none; }
}
@container dt2-wb (max-width: 560px) { .dsh-grind-root .dt2-wb-dock:has(.dt2-wb-quick) { width: calc(100% - 16px); } }
/* 窗口不高的时候收紧一点，多留地方给上面的图 */
@media (max-height: 960px) {
  .dsh-grind-root .dt2-wb-ask[data-dt2-wb-ask="open"] { padding-block: 14px; gap: 8px; }
  .dsh-grind-root :is(.dt2-wb-item, .dt2-wb-twins) + .dt2-wb-item .dt2-wb-ask[data-dt2-wb-ask="open"] .dt2-wb-tag { display: none; }
}
/* Keep the circuit and choices together on one short screen. The tutor
   already appears on the playback dock. Keep 44px touch targets. */
@container dt2-wb (max-width: 560px) {
  /* 手机上底下只放得下一排按钮：讲到第几步写到进度条右边去，按钮收窄，播放键才不会被挤扁 */
  .dsh-grind-root .dt2-wb-dock > .dt2-wb-steps { margin: 0 88px 8px 4px; } .dsh-grind-root .dt2-wb-steps ~ .dt2-wb-bar .dt2-wb-count { position: absolute; top: 5px; right: 16px; padding: 0; font-size: 11.5px; line-height: 18px; }
  .dsh-grind-root .dt2-wb-bar :is(.dt2-wb-where, .dt2-wb-side) > .dt2-btn, .dsh-grind-root .dt2-wb-bar .dt2-wb-side > * > .dt2-btn { width: 40px; padding: 0; }
  .dsh-grind-root .dt2-wb-bar > .dt2-wb-main { gap: 4px; } .dsh-grind-root .dt2-wb-bar > .dt2-wb-side { gap: 0; } .dsh-grind-root .dt2-wb-where > .dt2-wb-synth-tag { display: none; }
  .dsh-grind-root :is(.dt2-wb-item[data-main], .dt2-wb-twins) + .dt2-wb-item .dt2-wb-ask[data-dt2-wb-ask="open"] {
    margin-top: -11px; padding: 10px 12px; gap: 5px;
  }
  .dsh-grind-root :is(.dt2-wb-item[data-main], .dt2-wb-twins) + .dt2-wb-item .dt2-wb-ask[data-dt2-wb-ask="open"] .dt2-wb-tag { display: none; }
  .dsh-grind-root :is(.dt2-wb-item[data-main], .dt2-wb-twins) + .dt2-wb-item .dt2-wb-ask .dt2-choice { min-height: 44px; padding: 5px 9px; gap: 9px; }
  .dsh-grind-root :is(.dt2-wb-item[data-main], .dt2-wb-twins) + .dt2-wb-item .dt2-wb-derive > li { padding-block: 4px; column-gap: 12px; }
  .dsh-grind-root :is(.dt2-wb-item[data-main], .dt2-wb-twins) + .dt2-wb-item .dt2-wb-ask .dt2-wb-question { line-height: 1.4; }
  .dsh-grind-root :is(.dt2-wb-item[data-main], .dt2-wb-twins) + .dt2-wb-item .dt2-wb-ask .dt2-answer-row { margin-top: 0; }
}


.dsh-grind-root .dt2-wb-root { height: 100%; min-width: 0; min-height: 0; display: flex; flex-direction: column; container: dt2-wb / inline-size; }
.dsh-grind-root .dt2-wb-stage { position: relative; flex: 1 1 0; min-height: 0; display: flex; flex-direction: column; outline: none; }
.dsh-grind-root :is(.dt2-wb-root, .dt2-wb-stage) > .dt2-hero { background-image: radial-gradient(var(--dt2-dot) 1.2px, transparent 1.4px); background-size: 24px 24px; }
.dsh-grind-root .dt2-wb-muted { margin: 0; color: var(--dt2-muted); }
.dsh-grind-root .dt2-wb-notice { position: absolute; z-index: 3; left: 50%; top: 14px; transform: translateX(-50%); display: inline-flex; flex-wrap: wrap; align-items: center; gap: 8px 10px; width: max-content; max-width: calc(100% - 32px); margin: 0; padding: 8px 14px; border-radius: 12px; background: var(--dt2-raised); box-shadow: var(--dt2-lift-2); font-size: 13px; }
/* 准备开讲时填的表 */
.dsh-grind-root .dt2-hero-sound { display: grid; justify-items: center; gap: 8px; margin-top: 12px; } .dsh-grind-root .dt2-hero-sound > small { max-width: 30em; color: var(--dt2-muted); font-size: 13px; line-height: 1.6; text-align: center; text-wrap: balance; }
.dsh-grind-root .dt2-wb-start { width: min(460px, 100%); display: flex; flex-direction: column; gap: 14px; margin-top: 22px; text-align: left; }
.dsh-grind-root .dt2-wb-start .dt2-btn { align-self: center; margin-top: 8px; }
.dsh-grind-root .dt2-wb-field { display: flex; flex-direction: column; gap: 6px; color: var(--dt2-muted); font-size: 13px; }

/* 等导师备课 */
.dsh-grind-root .dt2-wb-wait { display: flex; flex-direction: column; gap: 4px; max-width: 30em; margin: -10px 0 24px; color: var(--dt2-muted); font-size: 14px; line-height: 1.6; text-wrap: balance; }
.dsh-grind-root .dt2-wb-waited { font-variant-numeric: tabular-nums; } .dsh-grind-root .dt2-wb-caption .dt2-wb-waited { margin-left: 8px; color: var(--dt2-muted); font-size: 0.86em; }
.dsh-grind-root .dt2-wb-brief { width: min(520px, 100%); margin: 0 0 22px; text-align: left; font-size: 15px; line-height: 1.65; } .dsh-grind-root .dt2-wb-brief small { display: block; color: var(--dt2-muted); font-size: 13px; } .dsh-grind-root .dt2-wb-brief p, .dsh-grind-root .dt2-wb-brief ul { margin: 0 0 12px; } .dsh-grind-root .dt2-wb-brief ul { padding-left: 1.2em; } .dsh-grind-root .dt2-wb-brief .dt2-wb-brief-ask { font-size: 17px; }
.dsh-grind-root .dt2-hero > .dt2-row { justify-content: center; }
.dsh-grind-root .dt2-hero > .dt2-error { margin-top: 14px; }

.dsh-grind-root .dt2-wb-board-wrap { position: relative; flex: 1 1 0; min-height: 0; }
.dsh-grind-root .dt2-wb-board { position: absolute; inset: 0; overflow: auto; overscroll-behavior: contain; background-image: radial-gradient(var(--dt2-dot) 1.2px, transparent 1.4px); background-size: 24px 24px; background-attachment: local; }
/* 按字号算宽：屏幕越宽，左右两栏越宽，一行还是读得过来的那么多字 */ .dsh-grind-root .dt2-wb-sheet { max-width: 96em; margin: 0 auto; padding: 32px 36px 52vh; }
.dsh-grind-root .dt2-wb-float { position: absolute; z-index: 1; left: 16px; right: 16px; bottom: 42px; display: flex; flex-direction: column; align-items: center; gap: 10px; pointer-events: none; }
.dsh-grind-root .dt2-wb-float > * { pointer-events: auto; }
.dsh-grind-root .dt2-wb-float > .dt2-wb-notice { position: static; transform: none; }
.dsh-grind-root .dt2-wb-follow { border-radius: 99px; background: var(--dt2-raised); box-shadow: var(--dt2-lift-2); }
.dsh-grind-root .dt2-wb-group { display: flex; flex-direction: column; gap: 1.1em; margin-bottom: 2.4em; }
/* 左边写字，右边画图；只有一张图时它跟着停在眼前 */
.dsh-grind-root .dt2-wb-two { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 44px; align-items: start; } .dsh-grind-root .dt2-wb-two + .dt2-wb-two { margin-top: 1.6em; }
.dsh-grind-root .dt2-wb-col { display: flex; flex-direction: column; gap: 1.1em; min-width: 0; }
.dsh-grind-root .dt2-wb-col-draw[data-one] { position: sticky; top: 24px; }
.dsh-grind-root .dt2-wb-group-head { display: flex; align-items: baseline; gap: 14px; }
.dsh-grind-root .dt2-wb-group-no { flex: none; color: var(--dt2-accent); font-size: 1.5em; font-weight: 500; line-height: 1; font-variant-numeric: tabular-nums; }
/* 标题下面那一道荧光笔，讲到时从左划到右 */
.dsh-grind-root .dt2-wb-title { margin: 0; font-size: 1.3em; font-weight: 600; line-height: 1.5; letter-spacing: -0.005em; overflow-wrap: anywhere; }
.dsh-grind-root .dt2-wb-title > span { padding: 0 4px 0 2px; background: linear-gradient(var(--dt2-amber-mark), var(--dt2-amber-mark)) 0 88% / 100% 34% no-repeat; animation: dt2-swipe 700ms var(--dt2-inout) both; box-decoration-break: clone; -webkit-box-decoration-break: clone; }
@keyframes dt2-swipe { from { background-size: 0 34%; } }
.dsh-grind-root .dt2-wb-group-answer { gap: 14px; padding: 20px 24px 22px; border-radius: 22px; background: var(--dt2-raised); box-shadow: var(--dt2-lift-2); }
.dsh-grind-root .dt2-wb-group-answer .dt2-wb-title { font-size: 1.1em; }
.dsh-grind-root .dt2-wb-tag { display: inline-flex; align-items: center; gap: 8px; color: var(--dt2-accent-ink); font-family: var(--dsw-font-family, system-ui); font-size: 13px; font-weight: 600; }
.dsh-grind-root .dt2-wb-item { position: relative; min-width: 0; } /* 正讲到哪、停在哪：左边一条细线，不占地方，也接不住点击 */ .dsh-grind-root .dt2-wb-item[data-line]::before { content: ''; position: absolute; left: -12px; top: 3px; bottom: 3px; width: 0; border-left: 3px solid var(--dt2-accent); pointer-events: none; } .dsh-grind-root .dt2-wb-item[data-line="halted"]::before { border-left-style: dashed; opacity: 0.6; }
/* 从前面接过来的一份：轻轻落下来，不重画一遍 */
.dsh-grind-root .dt2-wb-item[data-copy] { animation: dt2-wb-land 420ms var(--dt2-out) both; }
@keyframes dt2-wb-land { from { opacity: 0; translate: 0 -14px; } }
@media (prefers-reduced-motion: reduce) { .dsh-grind-root .dt2-wb-item[data-copy] { animation: none; } }
/* 导师更正时整样划掉：淡下去，上面让出一行贴张小条，不盖住内容 */
.dsh-grind-root .dt2-wb-item { transition: padding-top 320ms var(--dt2-out); } .dsh-grind-root .dt2-wb-item[data-crossed] { padding-top: 36px; }
.dsh-grind-root .dt2-wb-item > :first-child { transition: opacity 400ms; } .dsh-grind-root .dt2-wb-item[data-crossed] > :first-child { opacity: 0.38; }
.dsh-grind-root .dt2-wb-crossed { position: absolute; left: 0; top: 0; display: inline-flex; align-items: center; gap: 6px; padding: 4px 10px; border-radius: 9px; background: var(--dt2-coral-tint); color: var(--dt2-coral-ink); font-family: var(--dsw-font-family, system-ui); font-size: 12px; font-weight: 600; line-height: 1.5; animation: dt2-arrive 320ms var(--dt2-spring) both; }
.dsh-grind-root .dt2-wb-group-answer[data-fix] .dt2-wb-tag { color: var(--dt2-coral-ink); }

.dsh-grind-root .dt2-wb-note { position: relative; line-height: 1.85; }
.dsh-grind-root .dt2-wb-line { position: relative; display: flex; gap: 12px; }
.dsh-grind-root .dt2-wb-line-body { min-width: 0; overflow-wrap: anywhere; }
.dsh-grind-root .dt2-wb-line-heading { margin-bottom: 4px; font-size: 1.1em; font-weight: 600; }
.dsh-grind-root .dt2-wb-line-code { margin: 8px 0; padding: 14px 18px; border-radius: 14px; background: var(--dt2-raised); box-shadow: var(--dt2-lift-1); font-size: 0.92em; line-height: 1.75; white-space: pre-wrap; }
.dsh-grind-root .dt2-wb-line-math { justify-content: center; margin: 0.5em 0; font-size: 1.2em; }
.dsh-grind-root .dt2-wb-marker { flex: none; min-width: 16px; color: var(--dt2-accent-ink); font-weight: 600; font-variant-numeric: tabular-nums; }
.dsh-grind-root .dt2-wb-code { font-family: var(--font-monospace); font-size: 0.9em; }
.dsh-grind-root .dt2-wb-line:not(.dt2-wb-line-code) .dt2-wb-code { background: var(--dt2-tint-2); padding: 3px 0; }
.dsh-grind-root .dt2-wb-bold { color: var(--dt2-accent-ink); font-weight: 600; }
/* 宿主自己的样式会把公式放大 1.21 倍，比旁边的字大一圈 */
.dsh-grind-root .dt2-wb-math { display: inline-block; }
.dsh-grind-root .dt2-wb-math > span, .dsh-grind-root .dt2-wb-math > span > span { margin: 0; font-size: 1em; }
.dsh-grind-root .dt2-wb-hear { flex: none; opacity: 0; transition: opacity 160ms; } .dsh-grind-root .dt2-wb-group-head:hover .dt2-wb-hear, .dsh-grind-root .dt2-wb-hear:focus-visible { opacity: 1; }
@media (hover: none) { .dsh-grind-root .dt2-wb-hear { opacity: 1; } }
/* 便签：要记住的、例子、容易错的 */
.dsh-grind-root .dt2-wb-note[data-style] { padding: 14px 18px 12px; border-radius: 6px 20px 20px 20px; background: var(--dt2-tint); box-shadow: inset 0 0 0 1px var(--dt2-tint-line); }
.dsh-grind-root .dt2-wb-note[data-style="example"] { background: var(--dt2-amber-tint); box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--dt2-amber) 26%, transparent); }
.dsh-grind-root .dt2-wb-note[data-style="careful"] { background: var(--dt2-coral-tint); box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--dt2-coral) 26%, transparent); }
.dsh-grind-root .dt2-wb-sticker { display: flex; align-items: center; gap: 6px; margin-bottom: 4px; color: var(--dt2-accent-ink); font-family: var(--dsw-font-family, system-ui); font-size: 12px; font-weight: 600; line-height: 1.6; }
.dsh-grind-root .dt2-wb-note[data-style="example"] .dt2-wb-sticker { color: var(--dt2-amber-ink); } .dsh-grind-root .dt2-wb-note[data-style="careful"] .dt2-wb-sticker { color: var(--dt2-coral-ink); }
.dsh-grind-root .dt2-wb-note [data-u] { visibility: hidden; }
.dsh-grind-root .dt2-wb-note [data-u].dt2-wb-on { visibility: visible; }
.dsh-grind-root .dt2-wb-marks { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; pointer-events: none; }
.dsh-grind-root .dt2-wb-hl { fill: var(--dt2-amber-mark); }
.dsh-grind-root .dt2-wb-stroke { fill: none; stroke: var(--dt2-coral); stroke-width: 2.6; stroke-linecap: round; stroke-linejoin: round; }
.dsh-grind-root .dt2-wb-pen { position: absolute; left: 0; top: 0; display: none; pointer-events: none; overflow: visible; filter: drop-shadow(0 6px 5px rgba(31, 53, 110, 0.22)); }
.dsh-grind-root .dt2-wb-pen-body { fill: var(--dt2-fill); } .dsh-grind-root .dt2-wb-pen-cap { fill: var(--dt2-tint-line); } .dsh-grind-root .dt2-wb-pen-tip { fill: var(--dt2-text); }

.dsh-grind-root .dt2-wb-figure { overflow-x: auto; padding: 4px 0; }
.dsh-grind-root .dt2-wb-figure svg { display: block; margin: 0 auto; }
.dsh-grind-root .dt2-wb-figure text { fill: var(--dt2-text); font-size: 14px; }
.dsh-grind-root .dt2-wb-node-label, .dsh-grind-root .dt2-wb-node-value, .dsh-grind-root .dt2-wb-edge-label, .dsh-grind-root .dt2-wb-token text { text-anchor: middle; }
.dsh-grind-root .dt2-wb-node { fill: color-mix(in srgb, var(--n) 11%, var(--dt2-raised)); stroke: var(--n); stroke-width: 1.8; stroke-linejoin: round; }
.dsh-grind-root .dt2-wb-node-shade { fill: var(--n); opacity: 0.13; }
.dsh-grind-root .dt2-wb-node-glow { fill: var(--n); fill-opacity: 0.2; stroke: var(--n); stroke-width: 3.5; }
.dsh-grind-root .dt2-wb-figure .dt2-wb-node-label { font-weight: 600; }
.dsh-grind-root .dt2-wb-figure .dt2-wb-node-value { font-family: var(--font-monospace); font-size: 13px; font-weight: 600; fill: color-mix(in srgb, var(--n) 82%, var(--dt2-text)); }
.dsh-grind-root .dt2-wb-edge { fill: none; stroke: var(--dt2-text); stroke-opacity: 0.5; stroke-width: 1.8; }
.dsh-grind-root .dt2-wb-arrow { fill: var(--dt2-text); fill-opacity: 0.62; }
.dsh-grind-root .dt2-wb-figure .dt2-wb-edge-label { font-size: 12px; fill: var(--dt2-muted); paint-order: stroke; stroke: var(--dt2-board); stroke-width: 6px; }
.dsh-grind-root .dt2-wb-edge-note { transition: transform 220ms var(--dt2-out), opacity 220ms; } .dsh-grind-root .dt2-wb-token rect { fill: var(--dt2-fill); filter: drop-shadow(0 5px 6px rgba(43, 86, 196, 0.35)); }
.dsh-grind-root .dt2-wb-figure .dt2-wb-token text { fill: var(--dt2-on-fill); font-size: 13px; font-weight: 600; }
.dsh-grind-root .dt2-wb-grid { fill: none; stroke: var(--dt2-text); stroke-opacity: 0.09; }
.dsh-grind-root .dt2-wb-axis { fill: none; stroke: var(--dt2-text); stroke-opacity: 0.45; stroke-width: 1.4; }
.dsh-grind-root .dt2-wb-figure .dt2-wb-tick { font-size: 12px; fill: var(--dt2-faint); font-variant-numeric: tabular-nums; } .dsh-grind-root .dt2-wb-figure .dt2-wb-axis-name { font-size: 13px; font-weight: 600; fill: var(--dt2-muted); }
.dsh-grind-root .dt2-wb-curve { fill: none; stroke: var(--dt2-accent); stroke-width: 3.2; stroke-linejoin: round; stroke-linecap: round; }
.dsh-grind-root .dt2-wb-figure .dt2-wb-plot-label { font-weight: 600; fill: var(--dt2-accent); paint-order: stroke; stroke: var(--dt2-raised); stroke-width: 6px; } .dsh-grind-root .dt2-wb-figure .dt2-wb-plot-label[data-whole] { fill: var(--dt2-text); }
.dsh-grind-root .dt2-wb-drop { stroke: var(--dt2-coral); stroke-width: 1.6; stroke-dasharray: 2 6; stroke-linecap: round; }
.dsh-grind-root .dt2-wb-dot { fill: var(--dt2-coral); stroke: var(--dt2-raised); stroke-width: 3; }
.dsh-grind-root .dt2-wb-ghost { fill: var(--dt2-coral); opacity: 0.32; }
.dsh-grind-root .dt2-wb-figure .dt2-wb-dot-label { fill: var(--dt2-coral-ink); font-size: 13px; font-weight: 600; paint-order: stroke; stroke: var(--dt2-raised); stroke-width: 6px; }

/* 坐标平面 */
.dsh-grind-root .dt2-wb-plane-box { position: relative; margin: 0 auto; border-radius: 16px; box-shadow: var(--dt2-lift-1); }
.dsh-grind-root .dt2-wb-plane-paper { fill: var(--dt2-raised); }
.dsh-grind-root .dt2-wb-figure .dt2-wb-paper { border-radius: 16px; background: var(--dt2-raised); box-shadow: var(--dt2-lift-1); }
.dsh-grind-root .dt2-wb-figure:has(.dt2-wb-paper, .dt2-wb-plane-box) { padding: 4px; overflow: visible; }
.dsh-grind-root .dt2-wb-warp { fill: none; stroke: var(--dt2-accent); stroke-opacity: 0.42; } .dsh-grind-root .dt2-wb-warp-axis { stroke-opacity: 0.75; stroke-width: 1.6; }
.dsh-grind-root .dt2-wb-vec { fill: none; stroke: var(--n); stroke-width: 3.4; stroke-linecap: round; } .dsh-grind-root .dt2-wb-vec-head { fill: var(--n); }
.dsh-grind-root .dt2-wb-figure .dt2-wb-vec-label { fill: color-mix(in srgb, var(--n) 82%, var(--dt2-text)); font-size: 13.5px; font-weight: 600; paint-order: stroke; stroke: var(--dt2-raised); stroke-width: 5px; stroke-linejoin: round; font-variant-numeric: tabular-nums; pointer-events: none; }
.dsh-grind-root .dt2-wb-guide { fill: none; stroke: var(--dt2-faint); stroke-width: 1.6; stroke-dasharray: 3 6; stroke-linecap: round; }
.dsh-grind-root .dt2-wb-unit { fill: var(--dt2-amber); fill-opacity: 0.22; stroke: var(--dt2-amber); stroke-width: 1.8; } .dsh-grind-root .dt2-wb-unit[data-flip] { fill: var(--dt2-coral); stroke: var(--dt2-coral); }
.dsh-grind-root .dt2-wb-figure .dt2-wb-unit-label { text-anchor: middle; fill: var(--dt2-amber-ink); font-size: 13px; font-weight: 600; paint-order: stroke; stroke: var(--dt2-raised); stroke-width: 4px; }
.dsh-grind-root .dt2-wb-grab { fill: var(--dt2-text); fill-opacity: 0; cursor: grab; touch-action: none; transition: fill-opacity 160ms; } .dsh-grind-root .dt2-wb-grab:is(:hover, :focus-visible) { fill-opacity: 0.1; outline: none; } .dsh-grind-root .dt2-wb-grab:active { cursor: grabbing; fill-opacity: 0.16; }
.dsh-grind-root .dt2-wb-badge { position: absolute; left: 12px; top: 12px; display: flex; align-items: center; gap: 8px; padding: 6px 10px; border-radius: 12px; background: var(--dt2-raised); box-shadow: var(--dt2-lift-1); font-size: 14px; pointer-events: none; }
.dsh-grind-root .dt2-wb-play { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 6px 16px; margin-top: 10px; color: var(--dt2-muted); font-family: var(--dsw-font-family, system-ui); font-size: 13px; animation: dt2-unfold 260ms var(--dt2-out); }
.dsh-grind-root .dt2-wb-play b { color: var(--dt2-text); font-weight: 600; font-variant-numeric: tabular-nums; }
.dsh-grind-root .dt2-wb-knobs { display: flex; flex-wrap: wrap; gap: 6px 18px; } .dsh-grind-root .dt2-wb-knobs label { display: flex; align-items: center; gap: 6px; } .dsh-grind-root .dt2-wb-knobs b { min-width: 2.2em; text-align: right; } .dsh-grind-root .dt2-wb-knobs input { width: 108px; accent-color: var(--dt2-fill); }
.dsh-grind-root .dt2-wb-area { fill: var(--dt2-accent); fill-opacity: 0.18; } .dsh-grind-root .dt2-wb-figure .dt2-wb-area-label { text-anchor: middle; fill: var(--dt2-accent-ink); font-weight: 600; }
.dsh-grind-root .dt2-wb-tangent { fill: none; stroke: var(--dt2-coral); stroke-width: 2.4; stroke-linecap: round; }
.dsh-grind-root .dt2-wb-curve-more { stroke: var(--n); } .dsh-grind-root .dt2-wb-knot { fill: var(--dt2-paper, #fff); stroke: var(--n, var(--dt2-accent)); stroke-width: 2; }

/* 先猜再讲：橙色是学习者的，蓝色是真的 */
.dsh-grind-root :is(.dt2-wb-board-wrap, .dt2-wb-tell) { --mine: #f59a23; } body.theme-dark .dsh-grind-root :is(.dt2-wb-board-wrap, .dt2-wb-tell) { --mine: #ffb84d; }
.dsh-grind-root .dt2-wb-turn { display: flex; flex-direction: column; align-items: center; gap: 10px; margin-top: 14px; font-family: var(--dsw-font-family, system-ui); font-size: 14px; animation: dt2-unfold 260ms var(--dt2-out); }
.dsh-grind-root .dt2-wb-invite { margin: 0; max-width: 34em; font-size: 15.5px; font-weight: 600; line-height: 1.6; text-align: center; text-wrap: balance; }
.dsh-grind-root .dt2-wb-turn-ways { display: flex; flex-wrap: wrap; justify-content: center; gap: 10px; }
.dsh-grind-root .dt2-wb-turn[data-dt2-wb-turn="choose"] .dt2-btn { background: var(--dt2-tint-2); color: var(--dt2-accent-ink); } .dsh-grind-root .dt2-wb-turn[data-dt2-wb-turn="choose"] .dt2-btn:hover { background: var(--dt2-tint-line); }
.dsh-grind-root .dt2-wb-always { display: inline-flex; align-items: center; gap: 7px; color: var(--dt2-muted); font-size: 13px; cursor: pointer; } .dsh-grind-root .dt2-wb-always input { margin: 0; accent-color: var(--dt2-fill); }
.dsh-grind-root .dt2-wb-turn-note { gap: 4px; } .dsh-grind-root .dt2-wb-turn-note p { margin: 0; line-height: 1.6; text-align: center; text-wrap: pretty; }
.dsh-grind-root .dt2-wb-turn-note:has(> .dt2-react) { display: grid; grid-template-columns: auto minmax(0, max-content); justify-content: center; align-content: center; column-gap: 14px; } .dsh-grind-root .dt2-wb-turn-note > .dt2-react { grid-row: 1 / span 2; } .dsh-grind-root .dt2-wb-turn-note > .dt2-react ~ * { justify-self: start; text-align: left; } .dsh-grind-root .dt2-wb-turn-note > .dt2-react + p { align-self: end; } .dsh-grind-root .dt2-wb-turn-note > .dt2-react + p:last-child { grid-row: 1 / span 2; align-self: center; }
.dsh-grind-root .dt2-wb-turn-note b { margin-right: 8px; padding: 2px 8px; border-radius: 7px; background: var(--dt2-amber-tint); color: var(--dt2-amber-ink); font-size: 12px; font-weight: 600; white-space: nowrap; }
.dsh-grind-root .dt2-wb-mine { fill: none; stroke: var(--mine); stroke-width: 3.2; stroke-linecap: round; stroke-linejoin: round; } .dsh-grind-root .dt2-wb-gap { fill: var(--mine); fill-opacity: 0.16; }
.dsh-grind-root .dt2-wb-mine-dot { fill: var(--mine); stroke: var(--dt2-raised); stroke-width: 3; } .dsh-grind-root .dt2-wb-draw[data-live] .dt2-wb-mine-dot { animation: dt2-dot 1500ms var(--dt2-inout) 4; }
@keyframes dt2-dot { 0%, 100% { stroke: var(--dt2-raised); stroke-width: 3; } 50% { stroke: color-mix(in srgb, var(--mine) 38%, transparent); stroke-width: 12; } }
.dsh-grind-root .dt2-wb-figure .dt2-wb-mine-label { fill: var(--dt2-amber-ink); font-size: 13px; font-weight: 600; paint-order: stroke; stroke: var(--dt2-raised); stroke-width: 5px; }
.dsh-grind-root .dt2-wb-figure .dt2-wb-draw-hint { text-anchor: middle; fill: var(--dt2-muted); font-family: var(--dsw-font-family, system-ui); font-size: 13.5px; pointer-events: none; }
.dsh-grind-root .dt2-wb-draw rect { fill: transparent; cursor: crosshair; outline: none; } .dsh-grind-root svg:has(.dt2-wb-draw[data-live], .dt2-wb-aim) { touch-action: none; } .dsh-grind-root .dt2-wb-draw rect:focus-visible { stroke: var(--dt2-accent); stroke-width: 2; }

/* 活模型：分子、电路、光线 */
.dsh-grind-root .dt2-wb-live { --metal: #4a546b; } body.theme-dark .dsh-grind-root .dt2-wb-live { --metal: #75819c; }
.dsh-grind-root .dt2-wb-figure :is(.dt2-wb-live-title, .dt2-wb-angle text, .dt2-wb-sign text, .dt2-wb-lamp-name, .dt2-wb-stuff-name, .dt2-wb-normal-name, .dt2-wb-battery text) { font-family: var(--dsw-font-family, system-ui); } .dsh-grind-root .dt2-wb-figure .dt2-wb-live-title { font-weight: 600; fill: var(--dt2-text); font-size: 15px; }
.dsh-grind-root .dt2-wb-live .dt2-wb-grab { stroke: var(--dt2-accent); stroke-width: 3; stroke-opacity: 0; transition: stroke-opacity 160ms; } .dsh-grind-root .dt2-wb-live .dt2-wb-grab:is(:hover, :focus-visible, :active) { fill-opacity: 0; stroke-opacity: 0.5; }
.dsh-grind-root .dt2-wb-live-note { max-width: 40em; margin: 8px auto 0; color: var(--dt2-muted); font-family: var(--dsw-font-family, system-ui); font-size: 13px; line-height: 1.6; text-align: center; text-wrap: balance; } .dsh-grind-root .dt2-wb-live-note b { color: var(--dt2-text); font-weight: 600; }
.dsh-grind-root .dt2-wb-shows { display: inline-flex; flex-wrap: wrap; justify-content: center; gap: 6px; }
.dsh-grind-root .dt2-wb-show { min-height: 30px; padding: 0 12px; border: 0; border-radius: 99px; background: var(--dt2-hover); color: var(--dt2-muted); font: inherit; cursor: pointer; transition: background 160ms, color 160ms; }
.dsh-grind-root .dt2-wb-show:hover { background: var(--dt2-press); color: var(--dt2-text); } .dsh-grind-root .dt2-wb-show[aria-pressed="true"] { background: var(--dt2-tint-2); color: var(--dt2-accent-ink); font-weight: 600; } .dsh-grind-root .dt2-wb-show:active { transform: scale(0.97); }
.dsh-grind-root .dt2-wb-atom { --el: #8b93a3; --sym: #ffffff; } .dsh-grind-root .dt2-wb-atom[data-el="O"] { --el: #e2583e; } .dsh-grind-root .dt2-wb-atom[data-el="H"] { --el: #e9edf5; --sym: #46506a; } .dsh-grind-root .dt2-wb-atom[data-el="C"] { --el: #56607a; } .dsh-grind-root .dt2-wb-atom[data-el="N"] { --el: #4a78e0; } .dsh-grind-root .dt2-wb-atom[data-el="S"] { --el: #f2cb3d; --sym: #5a4500; }
.dsh-grind-root .dt2-wb-atom circle { fill: var(--el); stroke: color-mix(in srgb, var(--el) 78%, #1c2540); stroke-width: 1.4; } .dsh-grind-root .dt2-wb-atom-shade { fill: #1c2540; opacity: 0.11; } .dsh-grind-root .dt2-wb-atom-shine { fill: #ffffff; opacity: 0.55; }
.dsh-grind-root .dt2-wb-figure .dt2-wb-atom text { text-anchor: middle; fill: var(--sym); font-family: var(--dsw-font-family, system-ui); font-weight: 700; }
.dsh-grind-root .dt2-wb-bond { fill: none; stroke: color-mix(in srgb, var(--dt2-text) 34%, var(--dt2-raised)); stroke-linecap: round; } .dsh-grind-root .dt2-wb-bond[data-half] { stroke-linecap: butt; }
.dsh-grind-root .dt2-wb-orbit { fill: none; stroke: var(--mine); stroke-opacity: 0.55; stroke-width: 1.6; stroke-dasharray: 2 7; stroke-linecap: round; transition: opacity 240ms; }
.dsh-grind-root .dt2-wb-was :is(circle, path) { fill: none; stroke: var(--mine); stroke-width: 2; stroke-dasharray: 5 5; stroke-linecap: round; } .dsh-grind-root .dt2-wb-was circle { fill: var(--mine); fill-opacity: 0.1; }
.dsh-grind-root .dt2-wb-angle path { fill: none; stroke: var(--dt2-accent); stroke-width: 2.4; stroke-linecap: round; } .dsh-grind-root .dt2-wb-figure .dt2-wb-angle text { text-anchor: middle; fill: var(--dt2-accent-ink); font-size: 15px; font-weight: 700; font-variant-numeric: tabular-nums; paint-order: stroke; stroke: var(--dt2-raised); stroke-width: 5px; stroke-linejoin: round; }
.dsh-grind-root .dt2-wb-lobe { animation: dt2-wb-in 320ms var(--dt2-out); } .dsh-grind-root .dt2-wb-lobe ellipse { fill: var(--dt2-plum-tint); stroke: var(--dt2-plum); stroke-width: 1.4; } .dsh-grind-root .dt2-wb-lobe circle { fill: var(--dt2-plum); }
@keyframes dt2-wb-in { from { opacity: 0; } }
.dsh-grind-root .dt2-wb-sign { animation: dt2-wb-in 320ms var(--dt2-out); } .dsh-grind-root .dt2-wb-figure .dt2-wb-sign text { text-anchor: middle; font-size: 16px; font-weight: 700; fill: var(--dt2-coral-ink); } .dsh-grind-root .dt2-wb-figure .dt2-wb-sign [data-sign="δ−"] { fill: var(--dt2-accent-ink); }
.dsh-grind-root .dt2-wb-wire { fill: none; stroke: color-mix(in srgb, var(--dt2-text) 30%, var(--dt2-raised)); stroke-width: 4; stroke-linejoin: round; stroke-linecap: round; }
.dsh-grind-root .dt2-wb-flow { fill: none; stroke: var(--dt2-accent); stroke-width: 5; stroke-linecap: round; stroke-dasharray: 0.1 17.9; animation: dt2-wb-flow 1s linear infinite; } @keyframes dt2-wb-flow { to { stroke-dashoffset: -18; } }
@media (prefers-reduced-motion: reduce) { .dsh-grind-root .dt2-wb-flow { animation: none; } }
.dsh-grind-root .dt2-wb-bulb { transition: transform 420ms var(--dt2-spring); } .dsh-grind-root .dt2-wb-bulb[data-out] { transform: translate(16px, -20px) rotate(24deg); }
.dsh-grind-root .dt2-wb-glass { fill: color-mix(in srgb, var(--dt2-accent) 7%, var(--dt2-raised)); stroke: color-mix(in srgb, var(--dt2-text) 46%, var(--dt2-raised)); stroke-width: 1.8; } .dsh-grind-root .dt2-wb-lit { fill: #ffd23f; stroke: #e5a800; stroke-width: 1.8; } .dsh-grind-root .dt2-wb-lit, .dsh-grind-root .dt2-wb-halo { transition: opacity 300ms; }
.dsh-grind-root .dt2-wb-filament { fill: none; stroke: color-mix(in srgb, var(--dt2-text) 60%, transparent); stroke-width: 1.6; stroke-linejoin: round; } .dsh-grind-root .dt2-wb-screw { fill: #a9b0bf; } .dsh-grind-root .dt2-wb-socket { fill: var(--metal); }
.dsh-grind-root [data-mine] > .dt2-wb-bulb .dt2-wb-glass { stroke: var(--mine); stroke-width: 2.4; stroke-dasharray: 5 4; }
.dsh-grind-root .dt2-wb-figure .dt2-wb-unknown { text-anchor: middle; fill: var(--dt2-amber-ink); font-family: var(--dsw-font-family, system-ui); font-size: 20px; font-weight: 700; paint-order: stroke; stroke: var(--dt2-raised); stroke-width: 6px; }
.dsh-grind-root .dt2-wb-figure .dt2-wb-lamp-name { font-size: 13.5px; font-weight: 600; } .dsh-grind-root .dt2-wb-amps { fill: var(--dt2-accent-ink); font-variant-numeric: tabular-nums; }
.dsh-grind-root .dt2-wb-battery rect { fill: var(--metal); } .dsh-grind-root .dt2-wb-battery path { fill: #dd8a2f; } .dsh-grind-root .dt2-wb-figure .dt2-wb-battery text { text-anchor: middle; fill: #ffffff; font-weight: 700; font-size: 15px; } .dsh-grind-root .dt2-wb-figure .dt2-wb-battery .dt2-wb-volts { font-size: 13px; font-variant-numeric: tabular-nums; }
.dsh-grind-root .dt2-wb-switch path { fill: none; stroke: color-mix(in srgb, var(--dt2-text) 62%, var(--dt2-raised)); stroke-width: 5; stroke-linecap: round; transform-origin: -22px 0; transform: rotate(-32deg); transition: transform 260ms var(--dt2-spring); } .dsh-grind-root .dt2-wb-switch[data-closed] path { transform: none; } .dsh-grind-root .dt2-wb-switch circle { fill: var(--metal); }
.dsh-grind-root .dt2-wb-press { fill: var(--dt2-text); fill-opacity: 0; cursor: pointer; transition: fill-opacity 160ms; } .dsh-grind-root .dt2-wb-press:is(:hover, :focus-visible) { fill-opacity: 0.07; outline: none; }
.dsh-grind-root .dt2-wb-levels { display: flex; flex-direction: column; align-items: center; gap: 8px; } .dsh-grind-root .dt2-wb-levels p { margin: 0; color: var(--dt2-muted); font-size: 13px; }
.dsh-grind-root .dt2-wb-levels > div { display: flex; align-items: center; gap: 6px; } .dsh-grind-root .dt2-wb-levels b { min-width: 3em; font-weight: 600; }
.dsh-grind-root .dt2-wb-levels button { min-height: 34px; padding: 0 14px; border: 0; border-radius: 10px; background: var(--dt2-hover); color: var(--dt2-text); font: inherit; cursor: pointer; transition: background 160ms; } .dsh-grind-root .dt2-wb-levels button:hover { background: var(--dt2-press); } .dsh-grind-root .dt2-wb-levels button[aria-checked="true"] { background: var(--dt2-amber-tint); color: var(--dt2-amber-ink); box-shadow: inset 0 0 0 1.5px var(--mine); font-weight: 600; }
.dsh-grind-root .dt2-wb-stuff-fill { --in: transparent; fill: color-mix(in srgb, var(--in) 20%, var(--dt2-raised)); transition: fill 260ms; } .dsh-grind-root .dt2-wb-stuff-fill[data-stuff="water"] { --in: #18a7b5; } .dsh-grind-root .dt2-wb-stuff-fill[data-stuff="ice"] { --in: #86c5ee; } .dsh-grind-root .dt2-wb-stuff-fill[data-stuff="glass"] { --in: #4fae86; } .dsh-grind-root .dt2-wb-stuff-fill[data-stuff="diamond"] { --in: #9a7ff0; } .dsh-grind-root .dt2-wb-stuff-fill[data-stuff="air"] { fill: var(--dt2-raised); }
.dsh-grind-root .dt2-wb-surface { fill: none; stroke: var(--dt2-text); stroke-opacity: 0.38; stroke-width: 1.6; } .dsh-grind-root .dt2-wb-normal { fill: none; stroke: var(--dt2-text); stroke-opacity: 0.34; stroke-width: 1.6; stroke-dasharray: 6 6; }
.dsh-grind-root .dt2-wb-figure .dt2-wb-stuff-name { font-size: 13.5px; font-weight: 600; } .dsh-grind-root .dt2-wb-stuff-name tspan { fill: var(--dt2-muted); font-size: 12px; font-weight: 400; } .dsh-grind-root .dt2-wb-figure .dt2-wb-normal-name { font-size: 12px; fill: var(--dt2-muted); }
.dsh-grind-root .dt2-wb-beam { fill: none; stroke: var(--dt2-accent); stroke-width: 4; stroke-linecap: round; } .dsh-grind-root .dt2-wb-beam-soft { fill: none; stroke: var(--dt2-accent); stroke-opacity: 0.16; stroke-width: 13; stroke-linecap: round; } .dsh-grind-root .dt2-wb-beam-tip { fill: none; stroke: var(--dt2-accent); stroke-width: 4; stroke-linecap: round; stroke-linejoin: round; }
.dsh-grind-root .dt2-wb-laser rect { fill: var(--metal); } .dsh-grind-root .dt2-wb-laser rect + rect { fill: var(--dt2-accent); } .dsh-grind-root .dt2-wb-laser circle { fill: #ffffff; opacity: 0.85; }
.dsh-grind-root .dt2-wb-aim { fill: transparent; cursor: crosshair; touch-action: none; outline: none; }
.dsh-grind-root .dt2-wb-ray-ends { display: inline-flex; align-items: center; gap: 7px; } .dsh-grind-root .dt2-wb-stuff { min-height: 30px; padding: 0 8px; border: 0; border-radius: 9px; background: var(--dt2-hover); color: var(--dt2-text); font: inherit; font-weight: 600; cursor: pointer; }

/* 推导、表格、条形图、时间线 */
.dsh-grind-root .dt2-wb-derive, .dsh-grind-root .dt2-wb-timeline, .dsh-grind-root .dt2-wb-bars ul { margin: 0; padding: 0; list-style: none; }
.dsh-grind-root .dt2-wb-derive { display: flex; flex-direction: column; gap: 6px; }
.dsh-grind-root .dt2-wb-derive > li { display: flex; flex-wrap: wrap; align-items: center; gap: 2px 20px; padding: 8px 0 8px 18px; border-left: 2px solid transparent; visibility: hidden; font-size: 1.12em; }
.dsh-grind-root .dt2-wb-derive > li[data-on] { visibility: visible; border-left-color: var(--dt2-tint-line); }
.dsh-grind-root .dt2-wb-derive > li:last-child[data-on] { border-left-color: var(--dt2-accent); }
.dsh-grind-root .dt2-wb-why { color: var(--dt2-coral-ink); font-size: 0.8em; }
.dsh-grind-root .dt2-wb-table { margin: 0; overflow-x: auto; }
.dsh-grind-root .dt2-wb-table table { margin: 0 auto; border-collapse: separate; border-spacing: 0; }
.dsh-grind-root .dt2-wb-table :is(th, td) { padding: 8px 16px; text-align: left; line-height: 1.5; }
.dsh-grind-root .dt2-wb-item[data-beat$=":v"] + .dt2-wb-item .dt2-wb-table :is(th, td) { padding: 3px 10px; }
.dsh-grind-root .dt2-wb-table th { border-bottom: 2px solid var(--dt2-accent); font-weight: 600; }
.dsh-grind-root .dt2-wb-table[data-style="table"] table { width: 100%; padding: 4px 6px; border-radius: 16px; background: var(--dt2-raised); box-shadow: var(--dt2-lift-1); }
.dsh-grind-root .dt2-wb-table[data-style="table"] tbody tr:not(:last-child) td { border-bottom: 0.5px solid var(--dt2-line); }
.dsh-grind-root .dt2-wb-table td { transition: background-color 260ms; } .dsh-grind-root .dt2-wb-table td[data-lit] { background: var(--dt2-amber-mark); } .dsh-grind-root .dt2-wb-table td[data-fresh] { background: var(--dt2-tint-2); }
.dsh-grind-root .dt2-wb-table:not([data-style="table"]) table { position: relative; padding: 4px 8px; font-size: 1.25em; } .dsh-grind-root .dt2-wb-table:not([data-style="table"]) td { padding: 5px 13px; text-align: center; }
.dsh-grind-root .dt2-wb-table:not([data-style="table"]) table::before, .dsh-grind-root .dt2-wb-table:not([data-style="table"]) table::after { content: ''; position: absolute; top: 0; bottom: 0; width: 9px; border: 2px solid var(--dt2-text); } .dsh-grind-root .dt2-wb-table:not([data-style="table"]) table::before { left: 0; border-right: 0; } .dsh-grind-root .dt2-wb-table:not([data-style="table"]) table::after { right: 0; border-left: 0; }
.dsh-grind-root .dt2-wb-table[data-style="augmented"] td:last-child { border-left: 1.5px solid var(--dt2-faint); }
.dsh-grind-root .dt2-wb-table figcaption, .dsh-grind-root .dt2-wb-bars figcaption { margin: 8px 0; color: var(--dt2-muted); font-size: 0.86em; text-align: center; }
.dsh-grind-root .dt2-wb-bars { margin: 0; } .dsh-grind-root .dt2-wb-bars figcaption { text-align: left; }
/* 贴上去的照片：白边在深色下也是白的，像真的印出来的一张 */
.dsh-grind-root .dt2-wb-photo { margin: 0; padding: 12px 0 6px; }
/* 学习者自己的书：一扇窗，里面是一页真的纸。左边是书脊，上下还有的地方淡下去 */
.dsh-grind-root .dt2-wb-page { margin: 0; padding: 4px 0 10px; } .dsh-grind-root .dt2-wb-page > * { margin-inline: auto; }
.dsh-grind-root .dt2-wb-page > figcaption { display: flex; align-items: center; gap: 7px; margin-bottom: 8px; color: var(--dt2-muted); font-family: var(--dsw-font-family, system-ui); font-size: 13px; line-height: 1.5; } .dsh-grind-root .dt2-wb-page > figcaption > svg { flex: none; } .dsh-grind-root .dt2-wb-page > figcaption > span { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .dsh-grind-root .dt2-wb-page > figcaption > button { flex: none; }
.dsh-grind-root .dt2-wb-page-view { position: relative; max-width: 100%; overflow: hidden; border-radius: 3px 10px 10px 3px; background: #fff; color: #23262d; box-shadow: 0 0 0 0.5px rgba(31, 53, 110, 0.2), 2px 3px 0 -1px #f4f5f8, 2px 3px 0 -0.5px rgba(31, 53, 110, 0.18), 4px 6px 0 -2px #eceef3, 4px 6px 0 -1.5px rgba(31, 53, 110, 0.16), 0 18px 34px -20px rgba(31, 53, 110, 0.5); transition: height 420ms var(--dt2-out); }
.dsh-grind-root .dt2-wb-page-view::before { content: ''; position: absolute; z-index: 1; inset: 0 auto 0 0; width: 22px; background: linear-gradient(90deg, rgba(31, 40, 70, 0.16), rgba(31, 40, 70, 0.03) 60%, transparent); pointer-events: none; }
.dsh-grind-root .dt2-wb-page-view::after { content: ''; position: absolute; z-index: 1; inset: 0; opacity: 0; background: linear-gradient(rgba(60, 70, 96, 0.2), transparent 16px) no-repeat, linear-gradient(transparent, rgba(60, 70, 96, 0.2)) 0 100% / 100% 16px no-repeat; pointer-events: none; }
.dsh-grind-root .dt2-wb-page-view[data-above]::after, .dsh-grind-root .dt2-wb-page-view[data-below]::after { opacity: 1; } .dsh-grind-root .dt2-wb-page-view[data-above]:not([data-below])::after { background: linear-gradient(rgba(60, 70, 96, 0.2), transparent 16px) no-repeat; } .dsh-grind-root .dt2-wb-page-view[data-below]:not([data-above])::after { background: linear-gradient(transparent, rgba(60, 70, 96, 0.2)) 0 100% / 100% 16px no-repeat; }
.dsh-grind-root .dt2-wb-page-paper { position: absolute; left: 0; top: 0; will-change: transform; } .dsh-grind-root .dt2-wb-page-paper > img { display: block; width: 100%; height: 100%; } .dsh-grind-root .dt2-wb-page-paper text { fill: #23262d; font-family: var(--dsw-font-family, system-ui); }
.dsh-grind-root .dt2-wb-page .dt2-wb-hl { fill: #ffdf7e; mix-blend-mode: multiply; } .dsh-grind-root .dt2-wb-page .dt2-wb-stroke { stroke: #dd5a35; } .dsh-grind-root .dt2-wb-lit { mix-blend-mode: multiply; animation: dt2-wb-lit 0.9s ease-in-out 2; } .dsh-grind-root .dt2-wb-lit > rect { fill: #fff1b8; } .dsh-grind-root .dt2-wb-page .dt2-wb-area { fill: none; stroke: #dd5a35; stroke-width: 2.4; } .dsh-grind-root .dt2-wb-lit > path { fill: none; stroke: #dd5a35; stroke-width: 4; stroke-linecap: round; } .dsh-grind-root .dt2-wb-page-note { position: absolute; z-index: 1; padding: 2px 8px; border-radius: 6px; background: #fff; color: #a83c1c; box-shadow: 0 0 0 1px #dd5a35; font-size: 13px; font-weight: 600; line-height: 1.5; } @keyframes dt2-wb-lit { 50% { opacity: 0.35; } } @media (prefers-reduced-motion: reduce) { .dsh-grind-root .dt2-wb-lit { animation: none; } }
body.theme-dark .dsh-grind-root .dt2-wb-page-paper > img { filter: brightness(0.9); }
.dsh-grind-root .dt2-wb-exam-cuts { filter: drop-shadow(0 0 0.5px rgba(31, 53, 110, 0.5)) drop-shadow(0 6px 10px rgba(31, 53, 110, 0.16)); } .dsh-grind-root .dt2-wb-exam-cuts > .dt2-wb-page-view { border-radius: 0; box-shadow: none; clip-path: polygon(0 0, 100% 0, calc(100% - 4px) 12%, 100% 26%, calc(100% - 5px) 41%, calc(100% - 1px) 57%, calc(100% - 5px) 73%, 100% 88%, calc(100% - 2px) 100%, 0 100%); } .dsh-grind-root .dt2-wb-exam-cuts > .dt2-wb-page-view::before { display: none; } .dsh-grind-root .dt2-wb-exam-cuts > .dt2-wb-page-view + .dt2-wb-page-view { margin-top: 6px; }
.dsh-grind-root .dt2-wb-page-wait { display: grid; align-content: start; gap: 16px; margin: 0; padding: 46px 40px; color: #666b76; font-family: var(--dsw-font-family, system-ui); font-size: 13px; } .dsh-grind-root .dt2-wb-page-wait > i { height: 9px; border-radius: 9px; background: #e8eaf0; animation: dt2-wb-breathe 1400ms ease-in-out infinite alternate; } .dsh-grind-root .dt2-wb-page-wait > i:nth-child(2) { width: 88%; } .dsh-grind-root .dt2-wb-page-wait > i:nth-child(3) { width: 94%; } .dsh-grind-root .dt2-wb-page-wait > i:nth-child(4) { width: 56%; }
@keyframes dt2-wb-breathe { from { opacity: 0.55; } to { opacity: 1; } }
.dsh-grind-root .dt2-wb-page-said { width: fit-content; max-width: 640px; margin-block: 2px 12px; font-size: 0.94em; line-height: 1.6; } .dsh-grind-root .dt2-wb-page-said > q { margin-left: 6px; background: linear-gradient(transparent 58%, var(--dt2-amber-mark) 58% 92%, transparent 92%); }
.dsh-grind-root .dt2-wb-page-away { display: grid; gap: 8px; padding: 14px 18px; border-radius: 3px 12px 12px 3px; background: var(--dt2-tint); font-size: 0.94em; line-height: 1.6; } .dsh-grind-root .dt2-wb-page-away > p { margin: 0; color: var(--dt2-muted); font-family: var(--dsw-font-family, system-ui); font-size: 13px; } .dsh-grind-root .dt2-wb-page-away > q { padding-left: 12px; border-left: 3px solid var(--dt2-amber-mark); }
.dsh-grind-root .dt2-wb-photo-print { position: relative; box-sizing: border-box; margin: 0 auto; padding: 10px 10px 9px; border-radius: 4px; background: #fffefb; color: #2a2d35; box-shadow: 0 0 0 0.5px rgba(31, 53, 110, 0.16), 0 1px 3px rgba(31, 53, 110, 0.1), 0 16px 34px -18px rgba(31, 53, 110, 0.4); }
.dsh-grind-root .dt2-wb-photo-print::before { content: ""; position: absolute; z-index: 1; left: 50%; top: -11px; width: 88px; height: 22px; transform: translateX(-50%) rotate(-1.6deg); background: rgba(255, 224, 138, 0.84); clip-path: polygon(0 0, 2% 14%, 0 30%, 2% 46%, 0 62%, 2% 80%, 0 100%, 100% 100%, 98% 84%, 100% 68%, 98% 50%, 100% 34%, 98% 16%, 100% 0); }
.dsh-grind-root .dt2-wb-photo-frame { position: relative; display: grid; place-items: center; overflow: hidden; border-radius: 2px; background: #eceef3; } .dsh-grind-root .dt2-wb-photo .dt2-wb-area { fill: none; stroke: #dd5a35; stroke-width: 2.6; }
.dsh-grind-root .dt2-wb-photo-frame > img { display: block; width: 100%; height: 100%; object-fit: contain; }
.dsh-grind-root .dt2-wb-photo figcaption { margin: 9px 2px 0; font-size: 0.94em; line-height: 1.5; text-align: center; }
.dsh-grind-root .dt2-wb-photo small { display: block; margin: 5px 2px 0; color: #666b76; font-family: var(--dsw-font-family, system-ui); font-size: 11px; line-height: 1.5; text-align: center; overflow-wrap: anywhere; } .dsh-grind-root .dt2-wb-photo small a { color: inherit; text-underline-offset: 2px; } .dsh-grind-root .dt2-wb-photo small > button { margin: 0; padding: 0; border: 0; background: none; color: inherit; font: inherit; text-decoration: underline; text-underline-offset: 2px; cursor: pointer; } .dsh-grind-root .dt2-wb-photo-large { box-sizing: border-box; max-width: none; max-height: none; width: 100vw; height: 100vh; margin: 0; padding: 28px 28px 72px; border: 0; background: rgba(20, 24, 34, 0.86); } .dsh-grind-root .dt2-wb-photo-large[open] { display: grid; place-items: center; } .dsh-grind-root .dt2-wb-photo-large > img { display: block; min-width: 0; min-height: 0; max-width: 100%; max-height: 100%; width: 100%; height: 100%; object-fit: contain; cursor: zoom-out; } .dsh-grind-root .dt2-wb-photo-large > button { position: absolute; background: #fffefb; color: #2a2d35; left: 50%; bottom: 20px; transform: translateX(-50%); }
.dsh-grind-root .dt2-wb-bars ul { display: grid; grid-template-columns: fit-content(38%) minmax(0, 1fr); gap: 10px 14px; } .dsh-grind-root .dt2-wb-bars li { display: contents; }
.dsh-grind-root .dt2-wb-bars li > span { align-self: center; line-height: 1.4; } .dsh-grind-root .dt2-wb-bar-track { display: flex; align-items: center; gap: 8px; min-width: 0; padding-right: 92px; }
.dsh-grind-root .dt2-wb-bar-track > i { flex: none; height: 22px; min-width: 3px; border-radius: 4px 8px 8px 4px; background: color-mix(in srgb, var(--dt2-accent) 52%, var(--dt2-raised)); } .dsh-grind-root .dt2-wb-bar-track > i[data-most] { background: var(--dt2-accent); }
.dsh-grind-root .dt2-wb-bar-track { position: relative; } .dsh-grind-root .dt2-wb-bar-track > i[data-mine] { background: color-mix(in srgb, var(--mine) 60%, var(--dt2-raised)); min-width: 0; }
.dsh-grind-root .dt2-wb-bar-room { position: absolute; left: 0; right: 92px; top: -5px; bottom: -5px; border-radius: 8px; box-shadow: inset 0 0 0 1px var(--dt2-line); cursor: ew-resize; touch-action: none; outline: none; } .dsh-grind-root .dt2-wb-bar-room:focus-visible { box-shadow: 0 0 0 2px var(--dt2-accent); }
.dsh-grind-root .dt2-wb-bar-room > u { position: absolute; top: 0; bottom: 0; width: 8px; margin-left: -4px; border-radius: 99px; background: var(--mine); box-shadow: 0 0 0 2px var(--dt2-raised), var(--dt2-lift-1); }
.dsh-grind-root .dt2-wb-bar-was { box-shadow: none; pointer-events: none; } .dsh-grind-root .dt2-wb-bar-was > u { width: 4px; margin-left: -2px; }
.dsh-grind-root .dt2-wb-bars-hint { margin: 0 0 10px; color: var(--dt2-muted); font-family: var(--dsw-font-family, system-ui); font-size: 13.5px; }
.dsh-grind-root .dt2-wb-bar-track > b { position: relative; z-index: 1; flex: none; pointer-events: none; font-size: 0.9em; font-weight: 600; font-variant-numeric: tabular-nums; white-space: nowrap; }
.dsh-grind-root .dt2-wb-timeline { position: relative; } .dsh-grind-root .dt2-wb-timeline::before { content: ''; position: absolute; left: 6px; top: 14px; bottom: 18px; width: 2px; border-radius: 2px; background: var(--dt2-tint-line); }
.dsh-grind-root .dt2-wb-timeline > li { position: relative; display: grid; gap: 1px; padding: 0 0 16px 30px; line-height: 1.55; } .dsh-grind-root .dt2-wb-timeline > li::before { content: ''; position: absolute; left: 0; top: 5px; width: 14px; height: 14px; border-radius: 50%; corner-shape: round; background: var(--n); box-shadow: 0 0 0 4px var(--dt2-board); }
.dsh-grind-root .dt2-wb-timeline b { color: color-mix(in srgb, var(--n) 82%, var(--dt2-text)); font-size: 0.9em; font-variant-numeric: tabular-nums; }

.dsh-grind-root .dt2-wb-ask .dt2-rich-text, .dsh-grind-root .dt2-wb-derive .dt2-rich-text { white-space: pre-wrap; overflow-wrap: anywhere; }
.dsh-grind-root .dt2-wb-ask code { font-family: var(--font-monospace); font-size: 0.9em; }
.dsh-grind-root .dt2-wb-ask .dt2-code-block { margin: 8px 0 0; padding: 12px 14px; border-radius: 12px; background: var(--dt2-hover); font-weight: 400; line-height: 1.7; white-space: pre; overflow-x: auto; }
.dsh-grind-root .dt2-wb-ask { display: flex; flex-direction: column; gap: 10px; padding: 22px 24px 20px; border-radius: 24px; background: var(--dt2-raised); box-shadow: var(--dt2-lift-2); }
.dsh-grind-root .dt2-wb-ask[data-dt2-wb-ask="open"] { box-shadow: 0 0 0 1.5px var(--dt2-tint-line), var(--dt2-lift-3); animation: dt2-arrive 420ms var(--dt2-spring) both; }
@keyframes dt2-arrive { from { opacity: 0; transform: translateY(16px) scale(0.985); } to { opacity: 1; transform: none; } }
.dsh-grind-root .dt2-wb-question { margin: 0 0 6px; font-size: 1.1em; font-weight: 600; line-height: 1.5; text-wrap: pretty; }
.dsh-grind-root .dt2-wb-ask .dt2-answer-row { margin-top: 6px; }
.dsh-grind-root .dt2-wb-ask .dt2-choice { min-height: 0; padding-block: 8px; font-family: inherit; font-size: 1em; }
.dsh-grind-root .dt2-wb-yours { margin: 4px 0 0; color: var(--dt2-muted); }

/* 悬在白板下沿的控制台 */
/* 圈一下就问：橙色的圈是学习者画的 */
.dsh-grind-root .dt2-wb-board[data-pen] { cursor: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='32' height='32'%3E%3Cg transform='rotate(42 4 28)' stroke='white' stroke-width='1.4' stroke-linejoin='round'%3E%3Cpath fill='%23333' d='M2.8 28 1 22h6l-1.8 6z'/%3E%3Cpath fill='%23f59a23' d='M0 22.5V3a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v19.5z'/%3E%3C/g%3E%3C/svg%3E") 4 28, crosshair; touch-action: none; user-select: none; -webkit-user-select: none; } .dsh-grind-root .dt2-wb-board[data-pen] .dt2-wb-sheet { pointer-events: none; }
.dsh-grind-root .dt2-wb-ink { position: absolute; inset: 0; z-index: 1; width: 100%; height: 100%; overflow: hidden; pointer-events: none; }
.dsh-grind-root .dt2-wb-loop { fill: var(--mine); fill-opacity: 0.07; stroke: var(--mine); stroke-width: 3; stroke-linecap: round; stroke-linejoin: round; vector-effect: non-scaling-stroke; }
.dsh-grind-root .dt2-wb-loop[data-small] { stroke-width: 2.4; } .dsh-grind-root .dt2-wb-ink .dt2-wb-loop { fill: none; } .dsh-grind-root .dt2-wb-loop[data-lost] { opacity: 0; transition: opacity 700ms 260ms; }
.dsh-grind-root .dt2-wb-rings { position: absolute; inset: 0; z-index: 1; width: 100%; height: 100%; overflow: visible; pointer-events: none; }
.dsh-grind-root .dt2-wb-rings [data-dt2-wb-ring="answered"] { opacity: 0.72; } .dsh-grind-root .dt2-wb-rings [data-dt2-wb-ring="thinking"] .dt2-wb-loop { animation: dt2-ring 1400ms ease-in-out infinite alternate; }
@keyframes dt2-ring { from { fill-opacity: 0.04; } to { fill-opacity: 0.2; } }
.dsh-grind-root .dt2-wb-rings [data-flash] .dt2-wb-loop { animation: dt2-ring-flash 1100ms var(--dt2-out) 260ms; }
@keyframes dt2-ring-flash { 0%, 60% { fill-opacity: 0.07; stroke-width: 3; } 20%, 80% { fill-opacity: 0.3; stroke-width: 5; } }
.dsh-grind-root .dt2-wb-ring-look, .dsh-grind-root .dt2-wb-ring-mark { position: absolute; z-index: 2; transform: translate(-40%, -40%); } .dsh-grind-root .dt2-wb-ring-look { transform: translate(-40%, -12%); animation: dt2-pop-ring 320ms var(--dt2-out) both; }
@keyframes dt2-pop-ring { from { opacity: 0; scale: 0.5; } }
.dsh-grind-root .dt2-wb-ring-mark { width: 19px; height: 19px; padding: 0; border: 0; border-radius: 50%; corner-shape: round; background: var(--mine); color: #3a2300; box-shadow: 0 0 0 2px var(--dt2-raised), var(--dt2-lift-1); font: 700 12px/1 var(--dsw-font-family, system-ui); cursor: pointer; transition: transform 160ms var(--dt2-out); } .dsh-grind-root .dt2-wb-ring-mark:is(:hover, :focus-visible) { transform: translate(-40%, -40%) scale(1.2); outline: none; }
.dsh-grind-root .dt2-wb-caught { display: inline; padding: 3px 9px; border: 0; border-radius: 9px; background: var(--dt2-amber-tint); color: var(--dt2-amber-ink); font-weight: 600; box-decoration-break: clone; -webkit-box-decoration-break: clone; }
.dsh-grind-root .dt2-wb-caption .dt2-wb-caught { line-height: 1.75; }
.dsh-grind-root .dt2-wb-answer-head { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 14px; }
.dsh-grind-root .dt2-wb-answer-head .dt2-wb-caught { display: inline-flex; align-items: center; gap: 6px; min-width: 0; max-width: 100%; min-height: 28px; font-family: var(--dsw-font-family, system-ui); font-size: 13px; line-height: 1.5; text-align: left; cursor: pointer; } .dsh-grind-root .dt2-wb-answer-head .dt2-wb-caught:hover { background: color-mix(in srgb, var(--dt2-amber) 24%, transparent); }
.dsh-grind-root .dt2-wb-answer-head .dt2-wb-caught > span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .dsh-grind-root .dt2-wb-answer-head .dt2-wb-caught > svg { flex: none; }
.dsh-grind-root .dt2-wb-ways .dt2-wb-circle { background: var(--dt2-amber-tint); color: var(--dt2-amber-ink); } .dsh-grind-root .dt2-wb-ways .dt2-wb-circle:hover { background: color-mix(in srgb, var(--dt2-amber) 24%, transparent); color: var(--dt2-amber-ink); }
.dsh-grind-root .dt2-wb-quote { position: absolute; z-index: 4; translate: -50% -100%; gap: 6px; box-shadow: var(--dt2-lift-3); white-space: nowrap; } .dsh-grind-root .dt2-wb-quote[data-below] { translate: -50% 0; } .dsh-grind-root .dt2-wb-caption:has(> .dt2-wb-caught) { max-height: 7.2em; overflow: hidden auto; } .dsh-grind-root .dt2-wb-again { display: block; margin: 6px 6px 0; color: var(--dt2-muted); font-size: 12px; }

.dsh-grind-root .dt2-wb-dock { position: relative; z-index: 2; flex: 0 0 auto; width: min(680px, calc(100% - 32px)); margin: -28px auto 14px; padding: 12px 14px 10px; border-radius: 26px; background: var(--dt2-raised); box-shadow: var(--dt2-lift-3); }
.dsh-grind-root .dt2-wb-steps { display: flex; gap: 4px; margin: 0 4px 12px; }
.dsh-grind-root .dt2-wb-steps > i { flex: 1; height: 4px; border-radius: 99px; background: var(--dt2-press); overflow: hidden; }
.dsh-grind-root .dt2-wb-steps > i::after { content: ''; display: block; height: 100%; border-radius: inherit; background: var(--dt2-fill); transform: scaleX(0); transform-origin: 0 50%; transition: transform 360ms var(--dt2-out); }
.dsh-grind-root .dt2-wb-steps > i[data-on]::after { transform: none; }
.dsh-grind-root .dt2-wb-say { display: flex; align-items: center; gap: 12px; min-height: 42px; padding: 0 4px; } .dsh-grind-root .dt2-wb-say:has(+ .dt2-wb-raise) { margin-bottom: 8px; } .dsh-grind-root .dt2-wb-say:has(+ .dt2-wb-raise) > .dt2-wb-caption { max-height: 7.5em; overflow: hidden auto; }
.dsh-grind-root .dt2-wb-say > .dt2-react { height: 76px; margin: -26px 0 -4px -4px; } .dsh-grind-root .dt2-wb-steps + .dt2-wb-say > .dt2-react { height: 62px; margin: -4px 0 -6px 0; }
/* 她在下面想的时候，板上那个先让开，位置留着，免得要圈的东西跟着跳 */
.dsh-grind-root .dt2-wb-stage:has(.dt2-wb-dock .dt2-react) .dt2-wb-turn-note > .dt2-react { visibility: hidden; }
.dsh-grind-root .dt2-wb-caption { flex: 1; min-width: 0; margin: 0; font-size: 15px; line-height: 1.5; text-wrap: pretty; }
.dsh-grind-root .dt2-wb-caption[data-quiet] { color: var(--dt2-muted); }
/* 新词：底下一道虚线，点开是一句大白话 */
.dsh-grind-root .dt2-term { display: inline; margin: 0; padding: 0; border: 0; background: none; color: inherit; font: inherit; text-decoration: underline dotted var(--dt2-accent) 1.5px; text-underline-offset: 4px; cursor: help; } .dsh-grind-root .dt2-term:hover, .dsh-grind-root .dt2-term[aria-expanded="true"] { color: var(--dt2-accent-ink); text-decoration-style: solid; }
.dsh-grind-root .dt2-wb-mean { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin: 8px 4px 0; padding: 8px 6px 8px 12px; border-radius: 10px; background: var(--dt2-tint-2); font-size: 14px; line-height: 1.5; animation: dt2-arrive 240ms var(--dt2-spring) both; }
.dsh-grind-root .dt2-wb-met { display: flex; flex-wrap: wrap; align-items: baseline; gap: 6px 14px; margin: 10px 4px 0; color: var(--dt2-muted); font-size: 13px; } .dsh-grind-root .dt2-wb-met > .dt2-term { padding: 2px 0; color: var(--dt2-text); font-size: 14px; }
.dsh-grind-root .dt2-wb-mean > span { min-width: 0; overflow-wrap: anywhere; } .dsh-grind-root .dt2-wb-mean > span > b { margin-right: 10px; color: var(--dt2-accent-ink); } .dsh-grind-root .dt2-wb-mean > button { flex: none; }
.dsh-grind-root .dt2-wb-ways { display: flex; flex-wrap: wrap; gap: 8px; margin: 10px 4px 10px; }
.dsh-grind-root .dt2-wb-effort { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 8px; margin: 8px 6px 0; color: var(--dt2-muted); font-size: 12px; } .dsh-grind-root .dt2-wb-effort select.dt2-input { width: auto; max-width: 100%; min-height: 30px; padding: 2px 8px; border-radius: 10px; font-size: 12.5px; } .dsh-grind-root .dt2-wb-effort small { font-size: 12px; } .dsh-grind-root .dt2-wb-ways .dt2-chip { min-height: 32px; padding: 0 12px; border-radius: 99px; font-size: 13px; }
.dsh-grind-root .dt2-wb-ways .dt2-wb-doubt { background: var(--dt2-coral-tint); color: var(--dt2-coral-ink); }
.dsh-grind-root .dt2-wb-ways .dt2-wb-doubt:hover { background: color-mix(in srgb, var(--dt2-coral) 22%, transparent); color: var(--dt2-coral-ink); }
.dsh-grind-root .dt2-wb-bar { display: grid; grid-template-columns: minmax(max-content, 1fr) auto minmax(max-content, 1fr); align-items: center; gap: 12px; margin-top: 4px; }
.dsh-grind-root .dt2-wb-bar:has([data-dt2-wb-act="show-work"]) .dt2-wb-hand-label { display: none; } .dsh-grind-root .dt2-wb-main { display: flex; align-items: center; justify-content: center; gap: 8px; min-height: 44px; }
/* 快要自己接着讲了：按钮从左到右填满 */
.dsh-grind-root .dt2-wb-main [data-onward] { position: relative; isolation: isolate; overflow: hidden; }
.dsh-grind-root .dt2-wb-main [data-onward]::before { content: ''; position: absolute; inset: 0; z-index: -1; background: rgba(255, 255, 255, 0.24); transform-origin: left; animation: dt2-wb-onward var(--breath) linear both; }
@keyframes dt2-wb-onward { from { transform: scaleX(0); } }
@media (prefers-reduced-motion: reduce) { .dsh-grind-root .dt2-wb-main [data-onward]::before { content: none; } }
.dsh-grind-root .dt2-wb-count { padding-left: 4px; color: var(--dt2-muted); font-size: 13px; font-variant-numeric: tabular-nums; white-space: nowrap; }
.dsh-grind-root .dt2-wb-side { display: flex; justify-content: flex-end; gap: 4px; }
.dsh-grind-root .dt2-wb-main > :is(.dt2-wb-round, .dt2-btn-icon) { flex: none; } .dsh-grind-root .dt2-wb-round { width: 44px; height: 44px; min-height: 0; padding: 0; border-radius: 50%; corner-shape: round; }
.dsh-grind-root .dt2-wb-main .dt2-btn-icon { width: 38px; min-height: 38px; border-radius: 50%; corner-shape: round; }
.dsh-grind-root .dt2-wb-pause { background: var(--dt2-tint-2); color: var(--dt2-accent); }
.dsh-grind-root .dt2-wb-pause:hover:not(:disabled) { background: var(--dt2-tint-line); }
/* 试听课讲到举手时，按钮亮三下 */
.dsh-grind-root .dt2-wb-side .dt2-btn[data-hint] { background: var(--dt2-tint-2); color: var(--dt2-accent-ink); animation: dt2-hint 1100ms var(--dt2-inout) 3; }
@keyframes dt2-hint { 0%, 100% { box-shadow: 0 0 0 0 transparent; } 45% { box-shadow: 0 0 0 5px var(--dt2-tint-line); } }
.dsh-grind-root .dt2-wb-tune { position: relative; }
.dsh-grind-root .dt2-wb-pop { position: absolute; right: 0; bottom: calc(100% + 12px); width: 280px; max-height: max(220px, calc(100vh - 210px)); overflow-y: auto; overscroll-behavior: contain; box-sizing: border-box; padding: 16px; border-radius: 20px; background: var(--dt2-raised); box-shadow: var(--dt2-lift-3); display: flex; flex-direction: column; gap: 14px; transform-origin: calc(100% - 17px) 100%; animation: dt2-pop-in 180ms var(--dt2-out); }
@keyframes dt2-pop-in { from { opacity: 0; transform: scale(0.95) translateY(4px); } to { opacity: 1; transform: none; } }
.dsh-grind-root .dt2-wb-pop-row { display: flex; flex-direction: column; gap: 6px; color: var(--dt2-muted); font-size: 13px; }
.dsh-grind-root .dt2-wb-pop .dt2-seg { width: 100%; } .dsh-grind-root .dt2-wb-pop .dt2-seg[data-of="3"] .dt2-seg-item { min-width: 0; padding: 0 5px; gap: 4px; } .dsh-grind-root .dt2-wb-pop:has(.dt2-ways) { width: 340px; max-width: calc(100vw - 32px); }
.dsh-grind-root .dt2-wb-voice { display: grid; grid-template-columns: minmax(0, 1fr) auto auto; gap: 6px; } .dsh-grind-root .dt2-wb-pop-row > small { font-size: 12px; line-height: 1.5; }
.dsh-grind-root .dt2-hero-voice { width: min(340px, 100%); padding: 14px 16px; border-radius: 18px; background: var(--dt2-raised); box-shadow: var(--dt2-lift-1); text-align: left; }
.dsh-grind-root .dt2-wb-rates { display: grid; grid-template-columns: repeat(5, 1fr); gap: 4px; }
.dsh-grind-root .dt2-wb-rates .dt2-btn { min-width: 0; padding: 0; font-variant-numeric: tabular-nums; }
.dsh-grind-root .dt2-wb-rates .dt2-btn[aria-pressed="true"] { background: var(--dt2-tint-2); color: var(--dt2-accent-ink); font-weight: 600; }

/* 讲完了 */
.dsh-grind-root .dt2-wb-end { position: relative; font-family: var(--dsw-font-family, system-ui); font-size: 14px; display: flex; flex-direction: column; align-items: center; gap: 6px; padding: 36px 24px 32px; border-radius: 28px; background: linear-gradient(160deg, var(--dt2-tint), var(--dt2-tint-2)); text-align: center; animation: dt2-arrive 520ms var(--dt2-spring) both; }
.dsh-grind-root .dt2-wb-end > .dt2-react { height: 168px; } .dsh-grind-root .dt2-wb-end > .dt2-react + h3 { margin-top: 4px; }
.dsh-grind-root .dt2-wb-end h3 { margin: 14px 0 0; font-size: 24px; font-weight: 600; line-height: 1.4; }
.dsh-grind-root .dt2-wb-end .dt2-row { justify-content: center; margin-top: 18px; gap: 8px; }
.dsh-grind-root .dt2-wb-pauses { width: min(560px, 100%); box-sizing: border-box; margin: 16px 0 0; padding: 14px 14px 16px; border-radius: 22px; background: var(--dt2-raised); box-shadow: var(--dt2-lift-1); text-align: left; }
.dsh-grind-root .dt2-wb-pauses h4 { margin: 0 6px 8px; font-size: 15px; font-weight: 600; line-height: 1.5; } .dsh-grind-root .dt2-wb-pauses ul { display: flex; flex-direction: column; gap: 2px; margin: 0; padding: 0; list-style: none; }
.dsh-grind-root .dt2-wb-pauses li > button { display: grid; grid-template-columns: 32px minmax(0, 1fr) auto; align-items: center; gap: 12px; width: 100%; padding: 8px 10px 8px 6px; border: 0; border-radius: 14px; background: none; color: inherit; font: inherit; text-align: left; cursor: pointer; transition: background 160ms var(--dt2-out); } .dsh-grind-root .dt2-wb-pauses li > button:hover { background: var(--dt2-hover); }
.dsh-grind-root .dt2-wb-pause-dot { display: grid; place-items: center; width: 32px; height: 32px; border-radius: 50%; corner-shape: round; background: var(--dt2-amber-tint); color: var(--dt2-amber-ink); }
.dsh-grind-root .dt2-wb-pauses li b, .dsh-grind-root .dt2-wb-pauses li small { display: block; overflow-wrap: anywhere; } .dsh-grind-root .dt2-wb-pauses li b { font-weight: 600; line-height: 1.5; } .dsh-grind-root .dt2-wb-pauses li small { color: var(--dt2-muted); font-size: 13px; line-height: 1.5; } .dsh-grind-root .dt2-wb-pauses li > button > svg { color: var(--dt2-faint); }
.dsh-grind-root .dt2-wb-pauses em { padding: 2px 10px; border-radius: 99px; background: var(--dt2-coral-tint); color: var(--dt2-coral-ink); font-size: 12px; font-style: normal; font-weight: 600; line-height: 1.6; white-space: nowrap; } .dsh-grind-root .dt2-wb-pauses em[data-result="right"] { background: color-mix(in srgb, var(--dt2-green) 14%, transparent); color: var(--dt2-green-ink); }
.dsh-grind-root .dt2-wb-pauses > .dt2-row { justify-content: flex-start; margin: 10px 6px 0; } .dsh-grind-root .dt2-wb-pauses > .dt2-wb-muted { margin: 8px 6px 0; font-size: 13px; line-height: 1.6; } .dsh-grind-root .dt2-wb-pauses .dt2-wb-muted > .dt2-btn-link { margin-left: 8px; } .dsh-grind-root .dt2-wb-pauses > .dt2-btn-link { margin: 6px 6px 0; }
/* 换你来讲：结尾卡上的那一块、关键字先挡住、圈边上的编号和字条、下沿的面板 */
.dsh-grind-root .dt2-wb-retell { width: min(560px, 100%); box-sizing: border-box; margin: 16px 0 0; padding: 14px 18px 16px; border-radius: 22px; background: var(--dt2-raised); box-shadow: var(--dt2-lift-1); text-align: left; }
.dsh-grind-root .dt2-wb-retell h4 { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 10px; margin: 0; font-size: 16px; font-weight: 600; line-height: 1.5; } .dsh-grind-root .dt2-wb-retell > p { margin: 4px 0 0; color: var(--dt2-muted); line-height: 1.65; text-wrap: pretty; }
.dsh-grind-root .dt2-wb-retell h4 small, .dsh-grind-root .dt2-wb-tell-tag { flex: none; padding: 1px 9px; border-radius: 99px; background: var(--dt2-amber-tint); color: var(--dt2-amber-ink); font-size: 12px; font-weight: 600; line-height: 1.7; white-space: nowrap; }
.dsh-grind-root .dt2-wb-retell > .dt2-row { justify-content: flex-start; margin-top: 12px; } .dsh-grind-root .dt2-wb-retell-no .dt2-btn-link { margin-left: 8px; }
.dsh-grind-root .dt2-wb-board[data-covered] :is(.dt2-wb-bold, .dt2-wb-code, .dt2-wb-math), .dsh-grind-root .dt2-wb-board[data-covered] .dt2-wb-note[data-style="key"] .dt2-wb-line-body [data-u] { background: color-mix(in srgb, var(--dt2-amber) 22%, var(--dt2-raised)); color: transparent; } .dsh-grind-root .dt2-wb-board[data-covered] .dt2-wb-marks { opacity: 0; }
.dsh-grind-root .dt2-wb-rings [data-dt2-wb-ring="right"] .dt2-wb-loop { fill: var(--dt2-green); stroke: var(--dt2-green); } .dsh-grind-root .dt2-wb-rings [data-dt2-wb-ring="wrong"] .dt2-wb-loop { fill: var(--dt2-coral); stroke: var(--dt2-coral); }
.dsh-grind-root .dt2-wb-ring-tag { position: absolute; z-index: 2; display: grid; place-items: center; min-width: 20px; height: 20px; padding: 0 5px; box-sizing: border-box; border-radius: 99px; corner-shape: round; transform: translate(-70%, -70%); background: var(--mine); color: #3a2300; box-shadow: 0 0 0 2px var(--dt2-raised), var(--dt2-lift-1); font: 700 12px/1 var(--dsw-font-family, system-ui); pointer-events: none; animation: dt2-pop-ring 320ms var(--dt2-out) both; }
.dsh-grind-root .dt2-wb-ring-tag[data-tone] { color: var(--dt2-raised); background: var(--dt2-coral); } .dsh-grind-root .dt2-wb-ring-tag[data-tone="right"] { background: var(--dt2-green); }
.dsh-grind-root .dt2-wb-ring-note { position: absolute; z-index: 3; width: max-content; max-width: min(270px, 100%); box-sizing: border-box; padding: 8px 12px; border-radius: 4px 14px 14px 14px; background: var(--dt2-raised); color: var(--dt2-coral-ink); box-shadow: 0 0 0 1.5px var(--dt2-coral), var(--dt2-lift-2); font-family: var(--dsw-font-family, system-ui); font-size: 14px; font-weight: 600; line-height: 1.55; pointer-events: none; animation: dt2-pop-ring 360ms var(--dt2-out) 420ms both; } .dsh-grind-root .dt2-wb-ring-note[data-side="right"] { border-radius: 14px 4px 14px 14px; }
.dsh-grind-root .dt2-wb-told { display: flex; flex-direction: column; gap: 2px; max-height: min(32vh, 260px); margin: 10px 0; padding: 0; overflow-y: auto; overscroll-behavior: contain; list-style: none; counter-reset: told; }
.dsh-grind-root .dt2-wb-told > li { display: grid; grid-template-columns: 20px minmax(0, 1fr) auto; align-items: start; gap: 8px; padding: 4px 4px 4px 6px; border-radius: 12px; font-size: 15px; line-height: 1.6; } .dsh-grind-root .dt2-wb-told p { margin: 0; overflow-wrap: anywhere; } .dsh-grind-root .dt2-wb-told > li > svg { margin-top: 4px; color: var(--dt2-faint); }
.dsh-grind-root .dt2-wb-told > li[data-heard="right"] > svg { color: var(--dt2-green); } .dsh-grind-root .dt2-wb-told > li:is([data-heard="wrong"], [data-heard="missed"]) > svg { color: var(--dt2-coral); }
.dsh-grind-root .dt2-wb-tell[data-dt2-wb-tell="tell"] .dt2-wb-told > li::before { counter-increment: told; content: counter(told); display: grid; place-items: center; width: 20px; height: 20px; margin-top: 6px; border-radius: 50%; corner-shape: round; background: var(--dt2-amber-tint); color: var(--dt2-amber-ink); font-size: 12px; font-weight: 700; line-height: 1; } .dsh-grind-root .dt2-wb-told > li[data-now] { background: var(--dt2-hover); }
.dsh-grind-root .dt2-wb-told > li > button:first-of-type:not(.dt2-btn) { min-width: 0; padding: 4px 6px; border: 0; border-radius: 9px; background: none; color: inherit; font: inherit; text-align: left; overflow-wrap: anywhere; cursor: pointer; } .dsh-grind-root .dt2-wb-told > li > button:first-of-type:not(.dt2-btn):hover { background: var(--dt2-hover); } .dsh-grind-root .dt2-wb-told .dt2-btn-icon { width: 30px; min-height: 30px; }
.dsh-grind-root .dt2-wb-piece[data-heard="right"] { text-decoration: underline; text-decoration-color: color-mix(in srgb, var(--dt2-green) 60%, transparent); text-decoration-thickness: 2px; text-underline-offset: 5px; } .dsh-grind-root .dt2-wb-piece[data-heard="wrong"] { padding: 1px 3px; border-radius: 6px; background: var(--dt2-coral-tint); color: var(--dt2-coral-ink); text-decoration: line-through; text-decoration-color: color-mix(in srgb, var(--dt2-coral) 60%, transparent); } .dsh-grind-root .dt2-wb-piece[data-heard="unclear"] { text-decoration: underline wavy var(--dt2-coral); text-decoration-thickness: 1.5px; text-underline-offset: 5px; }
.dsh-grind-root .dt2-wb-lack { margin: 4px 0 6px; padding: 7px 12px 8px; border-radius: 4px 14px 14px 14px; background: var(--dt2-hover); font-size: 14px; } .dsh-grind-root .dt2-wb-lack[data-now] { box-shadow: inset 0 0 0 1.5px color-mix(in srgb, var(--dt2-coral) 46%, transparent); } .dsh-grind-root .dt2-wb-lack b { margin-right: 8px; color: var(--dt2-coral-ink); font-weight: 600; } .dsh-grind-root .dt2-wb-lack strong { margin-right: 8px; font-weight: 600; } .dsh-grind-root .dt2-wb-lack .dt2-btn-link { display: inline-flex; align-items: center; gap: 5px; margin-top: 2px; font-size: 13px; }
.dsh-grind-root .dt2-wb-heard { max-height: min(40vh, 340px); overflow-y: auto; overscroll-behavior: contain; } .dsh-grind-root .dt2-wb-heard > .dt2-wb-told { max-height: none; overflow: visible; margin: 8px 0 4px; } .dsh-grind-root .dt2-wb-heard > .dt2-wb-muted { margin: 6px; font-size: 14px; } .dsh-grind-root .dt2-wb-less { margin: 10px 6px 0; color: var(--dt2-green-ink); font-size: 14px; font-weight: 600; }
.dsh-grind-root .dt2-wb-askback { margin: 6px 6px 4px; font-size: 14px; line-height: 1.6; } .dsh-grind-root .dt2-wb-askback b { margin-right: 8px; color: var(--dt2-amber-ink); font-weight: 600; } .dsh-grind-root .dt2-wb-hearing { display: block; color: var(--dt2-muted); font-size: 12px; line-height: 1.4; }
.dsh-grind-root .dt2-wb-todo { display: flex; flex-direction: column; gap: 4px; max-height: 110px; margin: 10px 4px 0; padding: 0; overflow-y: auto; list-style: none; color: var(--dt2-muted); font-size: 13px; line-height: 1.55; } .dsh-grind-root .dt2-wb-todo li { display: flex; flex-wrap: wrap; align-items: baseline; gap: 2px 6px; } .dsh-grind-root .dt2-wb-todo svg { align-self: center; flex: none; } .dsh-grind-root .dt2-wb-todo b { color: var(--dt2-text); font-weight: 600; } .dsh-grind-root .dt2-wb-todo li[data-kind="hard"] { color: var(--dt2-green-ink); } .dsh-grind-root .dt2-wb-todo li[data-used] { color: var(--dt2-amber-ink); font-weight: 600; }
.dsh-grind-root .dt2-wb-tell-in { flex: 1; min-width: 0; display: flex; flex-direction: column; align-items: flex-start; } .dsh-grind-root .dt2-wb-tell-in > .dt2-answer-text { flex: none; width: 100%; box-sizing: border-box; } .dsh-grind-root .dt2-wb-tell-in > .dt2-wb-caught { max-width: 100%; box-sizing: border-box; margin: 4px 4px 0; font-size: 13px; line-height: 1.6; } .dsh-grind-root .dt2-wb-tell-in .dt2-wb-caught > button { margin-left: 4px; padding: 2px; border: 0; border-radius: 6px; background: none; color: inherit; line-height: 0; vertical-align: -2px; cursor: pointer; } .dsh-grind-root .dt2-wb-tell-in .dt2-wb-caught > button:hover { background: color-mix(in srgb, var(--dt2-amber) 24%, transparent); }
.dsh-grind-root .dt2-wb-tell-row { margin-top: 10px; } .dsh-grind-root .dt2-wb-tell-bar { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 6px; margin-top: 8px; } .dsh-grind-root .dt2-wb-tell-bar > :first-child:not(:only-child):not(.dt2-btn-accent) { margin-right: auto; }
/* 讲得再多，面板也只长到三句高，不去压住前面的图；新写的那句总看得见 */
.dsh-grind-root .dt2-wb-tell[data-dt2-wb-tell="tell"] .dt2-wb-told { max-height: min(20vh, 128px); }
/* 面前只摆几张图和数据：像几张照片铺在桌上，正指着的那张亮起来 */
.dsh-grind-root .dt2-wb-board[data-desk] .dt2-wb-sheet { padding: 26px 36px 60px; } .dsh-grind-root .dt2-wb-desk { display: flex; flex-direction: column; gap: 18px; animation: dt2-arrive 420ms var(--dt2-spring) both; }
.dsh-grind-root .dt2-wb-cards { display: grid; justify-content: center; align-items: stretch; gap: 18px; } .dsh-grind-root .dt2-wb-card { min-width: 0; display: flex; flex-direction: column; justify-content: center; padding: 14px; border-radius: 22px; background: var(--dt2-raised); box-shadow: var(--dt2-lift-2); transition: box-shadow 220ms var(--dt2-out); } .dsh-grind-root .dt2-wb-card[data-now] { box-shadow: 0 0 0 2px color-mix(in srgb, var(--mine) 62%, transparent), var(--dt2-lift-3); }
.dsh-grind-root .dt2-wb-card :is(.dt2-wb-paper, .dt2-wb-plane-box) { box-shadow: none; } .dsh-grind-root .dt2-wb-card .dt2-wb-figure { padding: 0; overflow: visible; }
.dsh-grind-root .dt2-wb-facts { display: flex; flex-wrap: wrap; justify-content: center; gap: 10px 12px; } .dsh-grind-root .dt2-wb-fact { padding: 7px 18px 8px; border-radius: 14px; background: var(--dt2-raised); box-shadow: var(--dt2-lift-1); font-size: 1.08em; font-weight: 600; line-height: 1.5; white-space: nowrap; }
/* 开口讲：话筒是学习者的，用橙色；外面那圈跟着声音大小动 */
.dsh-grind-root .dt2-wb-choose { display: flex; flex-direction: column; align-items: center; gap: 8px; min-height: 84px; margin: 14px 4px 4px; text-align: center; } .dsh-grind-root .dt2-wb-choose > small { color: var(--dt2-muted); font-size: 13px; line-height: 1.6; text-wrap: pretty; } .dsh-grind-root .dt2-wb-choose small .dt2-btn-link { margin-left: 8px; font-size: 13px; }
.dsh-grind-root .dt2-wb-talk { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; align-items: center; gap: 16px; margin: 12px 4px 2px 10px; } .dsh-grind-root .dt2-wb-talk > div { display: flex; flex-direction: column; align-items: flex-start; gap: 4px; min-width: 0; font-size: 14px; line-height: 1.55; } .dsh-grind-root .dt2-wb-talk small { font-size: 12px; } .dsh-grind-root .dt2-wb-talk .dt2-wb-caught { max-width: 100%; box-sizing: border-box; } .dsh-grind-root .dt2-wb-talk .dt2-wb-caught > button { margin-left: 4px; padding: 2px; border: 0; border-radius: 6px; background: none; color: inherit; line-height: 0; vertical-align: -2px; cursor: pointer; }
.dsh-grind-root .dt2-wb-mic { --level: 0; display: grid; place-items: center; width: 56px; height: 56px; padding: 0; border: 0; border-radius: 50%; corner-shape: round; background: var(--dt2-amber-tint); color: var(--dt2-amber-ink); cursor: pointer; transition: background 200ms var(--dt2-out), box-shadow 110ms linear, transform 160ms var(--dt2-out); } .dsh-grind-root .dt2-wb-mic:hover:not(:disabled) { transform: scale(1.05); } .dsh-grind-root .dt2-wb-mic:active:not(:disabled) { transform: scale(0.97); } .dsh-grind-root .dt2-wb-mic:disabled { opacity: 0.5; cursor: default; } .dsh-grind-root .dt2-wb-mic:focus-visible { outline: 2px solid var(--dt2-accent); outline-offset: 3px; }
.dsh-grind-root .dt2-wb-mic[aria-pressed="true"] { background: var(--mine); color: #3a2300; box-shadow: 0 0 0 calc(3px + var(--level) * 13px) color-mix(in srgb, var(--mine) 30%, transparent); }
.dsh-grind-root .dt2-wb-writing { color: var(--dt2-faint); } .dsh-grind-root .dt2-wb-writing > span { padding: 4px 6px; animation: dt2-writing 1100ms ease-in-out infinite alternate; } @keyframes dt2-writing { from { opacity: 0.45; } to { opacity: 1; } }
.dsh-grind-root .dt2-wb-trouble { margin: 10px 4px 0; padding: 8px 12px; border-radius: 12px; background: var(--dt2-coral-tint); color: var(--dt2-coral-ink); font-size: 13px; line-height: 1.6; } .dsh-grind-root .dt2-wb-trouble .dt2-btn-link { margin-left: 8px; font-size: 13px; } .dsh-grind-root .dt2-wb-lack-note { margin: 10px 6px 0; font-size: 13px; line-height: 1.6; }
.dsh-grind-root .dt2-wb-sheet [data-lit=""]:not(td, g) { border-radius: 18px; animation: dt2-lit 1500ms var(--dt2-out) 260ms; } .dsh-grind-root .dt2-wb-desk [data-lit]:not(td, g) { animation: none; } @keyframes dt2-lit { 0%, 100% { box-shadow: 0 0 0 6px transparent; } 25%, 70% { box-shadow: 0 0 0 6px color-mix(in srgb, var(--dt2-amber) 46%, transparent); } }
.dsh-grind-root .dt2-wb-share { display: inline-flex; flex-wrap: wrap; align-items: center; gap: 4px 10px; min-width: 0; } .dsh-grind-root .dt2-wb-share > small { color: var(--dt2-muted); font-size: 12px; line-height: 1.5; } .dsh-grind-root .dt2-wb-share > small[role="alert"] { color: var(--dt2-red); }
.dsh-grind-root .dt2-wb-end > .dt2-wb-share { justify-content: center; margin-top: 6px; }
.dsh-grind-root .dt2-wb-burst { position: absolute; left: 50%; top: 92px; width: 200px; height: 200px; margin: -100px; overflow: visible; pointer-events: none; }
.dsh-grind-root .dt2-wb-burst path { fill: none; stroke-width: 4; stroke-linecap: round; stroke-dasharray: 1 1; stroke-dashoffset: 1; animation: dt2-burst 900ms var(--dt2-out) 260ms both; }
@keyframes dt2-burst { 0% { stroke-dashoffset: 1; opacity: 1; } 55% { stroke-dashoffset: 0; opacity: 1; } 100% { stroke-dashoffset: -1; opacity: 0; } }
.dsh-grind-root .dt2-wb-toolcard { display: flex; flex-wrap: wrap; align-items: center; gap: 10px 12px; margin: 4px 0; padding: 10px 10px 10px 12px; border-radius: 16px; background: var(--dt2-raised); box-shadow: var(--dt2-lift-1); font-size: 13px; }
.dsh-grind-root .dt2-wb-toolcard .dt2-art { flex: none; width: 56px; height: 36px; border-radius: 10px; }
.dsh-grind-root .dt2-wb-toolcard > span:not(.dt2-art, .dt2-face) { flex: 999 1 min(130px, 100% - 68px); min-width: 0; overflow-wrap: anywhere; }
.dsh-grind-root .dt2-wb-toolcard > .dt2-btn { flex: 1 0 auto; justify-content: center; }
@container dt2-wb (max-width: 560px) {
  .dsh-grind-root .dt2-wb-sheet { padding: 24px 18px max(140px, 24vh); }
  .dsh-grind-root .dt2-wb-table[data-style="table"]:has(th:nth-child(5)) :is(th, td) { padding-inline: clamp(3px, 1.1cqi, 6px); }
  .dsh-grind-root .dt2-wb-end > .dt2-react { height: 128px; } .dsh-grind-root .dt2-wb-burst { top: 76px; }
  .dsh-grind-root .dt2-wb-dock { width: calc(100% - 16px); margin-bottom: 8px; padding: 12px 12px 8px; }
  .dsh-grind-root .dt2-wb-bar { grid-template-columns: auto minmax(0, 1fr) auto; gap: 4px; margin-top: 2px; }
  .dsh-grind-root .dt2-wb-hand-label { display: none; } .dsh-grind-root .dt2-wb-bar:has([data-dt2-wb-act="show-work"]) .dt2-wb-main { grid-column: 1 / -1; grid-row: 1; }
  .dsh-grind-root .dt2-wb-ask { padding: 18px 16px; }
  .dsh-grind-root .dt2-wb-board[data-desk] .dt2-wb-sheet { padding: 18px 14px 56px; }
}

.dsh-grind-root .dsh-grind-wb, .dsh-grind-root .dsh-grind-quiz-figure {
  --mine: var(--color-orange);
  --dt2-text: var(--text-normal);
  --dt2-muted: var(--text-muted);
  --dt2-faint: var(--text-faint);
  --dt2-board: var(--background-secondary);
  --dt2-raised: var(--background-primary);
  --dt2-paper: var(--background-primary);
  --dt2-accent: var(--interactive-accent);
  --dt2-accent-ink: var(--text-accent);
  --dt2-on-fill: var(--text-on-accent);
  --dt2-line: var(--background-modifier-border);
  --dt2-coral-ink: var(--color-orange);
  min-width: 0;
  container: dt2-wb / inline-size;
}
body.theme-dark .dsh-grind-root .dsh-grind-wb, body.theme-dark .dsh-grind-root .dsh-grind-quiz-figure { --dt2-board: var(--background-primary); --dt2-raised: var(--background-secondary); }
.dsh-grind-root .dsh-grind-wb-item:is([data-kind="chalk"],[data-kind="scene"],[data-kind="diagram"],[data-kind="plot"],[data-kind="plane"],[data-kind="schematic"]),.dsh-grind-root .dt2-wb-twins { grid-column: 1 / -1; min-width: 0; }
.dsh-grind-root .dsh-grind-wb .dsh-grind-wb-group-items { grid-template-columns: repeat(auto-fit, minmax(min(100%,260px),1fr)); }
.dsh-grind-root .dsh-grind-wb textarea[rows="1"] { min-height: 32px; resize: vertical; }
.dsh-grind-root .dsh-grind-wb-answer-input-row { flex-wrap: wrap; align-items: center; }
.dsh-grind-root .dt2-still, .dsh-grind-root .dt2-wb-figure { max-width: 100%; min-width: 0; }
.dsh-grind-root .dt2-still { margin-block: 8px; }
.dsh-grind-root .dt2-still figure { margin-inline: 0; }
.dsh-grind-root .dt2-wb-twins > * { min-width: 0; }
.dsh-grind-root .dt2-wb-figure svg { max-width: 100%; height: auto; }
`;

/** All open boards and course figures in one Obsidian window share a sheet. */
const installed = new WeakMap<Document, { style: HTMLStyleElement; owners: number }>();

export function attachBoardStyles(host: HTMLElement, owner: Component): HTMLStyleElement {
  const doc = host.ownerDocument;
  let sheet = installed.get(doc);
  if (!sheet) {
    const style = doc.createElement('style');
    style.setAttribute('data-dsh-grind-board-style', 'true');
    style.textContent = CSS;
    doc.head.appendChild(style);
    sheet = {style, owners: 0};
    installed.set(doc, sheet);
  }
  const current = sheet;
  current.owners++;
  owner.register(() => {
    if (--current.owners === 0) {
      current.style.remove();
      installed.delete(doc);
    }
  });
  return current.style;
}
