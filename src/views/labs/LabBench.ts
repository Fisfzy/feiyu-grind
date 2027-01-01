import { rulerFor } from '@/core/model/lecture/physics/controls';
import { positionText, scaleOf } from '@/core/model/lecture/physics/prediction';
import type { Control, Metric, Params } from '@/core/model/lecture/physics/types';
import type { PhysicsAction } from '@/core/model/lecture/types';
import type { DragHands, LabSceneHandle } from '@/labs/mount';
import { mountLabScene } from '@/labs/mount';
import type { Marker } from '@/labs/native/shims';
import { renderMathInto } from '@/labs/native/shims';
import {
  decimal,
  measured,
  modelOf,
  moments,
  playbackRate,
  reading,
  settings,
  snapToScale,
  stopTime,
  studies,
} from '@/labs/registry';

import type { ExperimentRenderContext } from '../board/ports';
import { mountLabStyles } from './styles';
import { renderTracePlot } from './tracePlot';

export interface LabBenchOptions {
  name: string;
  params?: Params;
  zh?: boolean;
  clock?: number;
  lesson?: ExperimentRenderContext;
  autoplay?: boolean;
  compact?: boolean;
  focus?: string;
  predict?: boolean;
  onPauseLesson?: () => void;
}

export interface LabBenchSnapshot {
  name: string;
  params: Params;
  t: number;
  running: boolean;
  comparing: boolean;
  predictionPhase: Marker['phase'] | null;
  predictionValue: number | undefined;
}

export interface LabBenchController {
  readonly el: HTMLElement;
  getState(): LabBenchSnapshot;
  setParams(patch: Params): void;
  seek(time: number): void;
  followLesson(time: number): void;
  setPlaying(playing: boolean): void;
  startPrediction(): void;
  revealPrediction(): void;
  clearPrediction(): void;
  toggleCompare(): void;
  reset(): void;
  destroy(): void;
}

interface PredictionState {
  phase: Marker['phase'];
  value: number;
}

interface ControlNodes {
  slider: HTMLInputElement;
  exact: HTMLInputElement;
  value: HTMLElement;
}

function formatClock(t: number, end: number, studyFrame?: string, illustrative?: boolean): string {
  if (studyFrame !== undefined) return studyFrame;
  if (illustrative) return end > 0 ? `${Math.round((100 * t) / end)}%` : '0%';
  if (end < 0.001) return `${(1e6 * t).toFixed(2)} μs`;
  if (end < 1) return `${(1000 * t).toFixed(2)} ms`;
  return `${t.toFixed(2)} s`;
}

export function createLabBench(container: HTMLElement, options: LabBenchOptions): LabBenchController {
  const doc = container.ownerDocument;
  const name = options.name;
  const spec = modelOf(name);
  if (!spec) {
    const alert = doc.createElement('p');
    alert.setAttribute('role', 'alert');
    alert.className = 'dsh-grind-lab-error';
    alert.textContent = options.zh === false ? 'Unknown experiment model.' : '找不到这个实验模型。';
    container.appendChild(alert);
    return {
      el: alert,
      getState: () => ({ name, params: {}, t: 0, running: false, comparing: false, predictionPhase: null, predictionValue: undefined }),
      setParams: () => {},
      seek: () => {},
      followLesson: () => {},
      setPlaying: () => {},
      startPrediction: () => {},
      revealPrediction: () => {},
      clearPrediction: () => {},
      toggleCompare: () => {},
      reset: () => {},
      destroy: () => alert.remove(),
    };
  }

  const releaseStyles = mountLabStyles(doc);
  const abort = new AbortController();
  const { signal } = abort;
  const zh = options.zh ?? true;
  const study = studies[name];
  const action: PhysicsAction = {
    type: 'physics',
    id: `bench-${name}`,
    model: name,
    ...(options.params ? { params: Object.entries(options.params).map(([key, value]) => ({ key, value })) } : {}),
  };
  const initial = settings(spec, action);
  const primary = study?.primary ?? options.focus ?? spec.controls[0]?.key ?? '';
  const originFor = (p: Params): Params => ({ ...initial, ...p });

  let disposed = false;
  let p: Params = { ...initial, ...(options.params ?? {}) };
  let origin: Params = originFor(p);
  let t = Math.max(0, options.clock ?? 0);
  let running = options.autoplay === true;
  const lesson = options.lesson;
  let held = lesson?.held ?? lesson?.turn?.waiting ?? false;
  let following = !!lesson;
  let advancing = false;
  let slow = false;
  let pair: Params | null = null;

  let showTraces = false;
  let momentParams: Params | undefined;
  let lastFormula: string | undefined;

  let prediction: PredictionState | null = options.predict ? createInitialPrediction() : null;
  const guess = lesson?.turn?.guess?.[0];
  if (!held && guess !== undefined && !lesson?.moves?.length && !lesson?.again && scaleOf(name, p)) {
    prediction = { phase: 'done', value: guess };
  }
  let handles: LabSceneHandle[] = [];
  let rafId: number | null = null;
  let lastStamp = 0;

  const root = doc.createElement('section');
  root.className = 'dsh-grind-lab dt2-lab';
  root.setAttribute('data-model', name);
  root.setAttribute('aria-label', zh ? spec.title : spec.en);
  if (lesson) {
    root.inert = held;
    const takeControl = (): void => {
      if (!following || held) return;
      following = advancing = false;
      lesson.onPauseLesson?.();
    };
    root.addEventListener('pointerdown', takeControl, { signal, capture: true });
    root.addEventListener('keydown', takeControl, { signal, capture: true });
  }

  const header = doc.createElement('header');
  const titleWrap = doc.createElement('div');
  const titleStrong = doc.createElement('strong');
  titleStrong.textContent = zh ? spec.title : spec.en;
  const titleSmall = doc.createElement('small');
  titleSmall.hidden = !zh;
  titleSmall.lang = 'en';
  titleSmall.textContent = spec.en;
  titleWrap.append(titleStrong, titleSmall);
  const predictBtn = doc.createElement('button');
  predictBtn.type = 'button';
  predictBtn.className = 'dt2-btn dt2-btn-quiet';
  predictBtn.setAttribute('data-lab-action', 'predict');
  predictBtn.textContent = zh ? '先猜一猜' : 'Predict';
  const compareBtn = doc.createElement('button');
  compareBtn.type = 'button';
  compareBtn.className = 'dt2-btn dt2-btn-quiet';
  compareBtn.setAttribute('data-lab-action', 'compare');
  compareBtn.textContent = zh ? '对比两组' : 'Compare';
  const resetBtn = doc.createElement('button');
  resetBtn.type = 'button';
  resetBtn.className = 'dt2-btn dt2-btn-quiet';
  resetBtn.setAttribute('data-lab-action', 'reset');
  resetBtn.textContent = zh ? '重置' : 'Reset';
  header.append(titleWrap);
  if (scaleOf(name, initial)) header.appendChild(predictBtn);
  header.append(compareBtn, resetBtn);

  const predictPanel = doc.createElement('div');
  predictPanel.className = 'dsh-grind-lab-predict';
  predictPanel.hidden = true;
  const predictHint = doc.createElement('div');
  predictHint.className = 'dsh-grind-lab-note';
  const predictInputRow = doc.createElement('div');
  predictInputRow.className = 'dsh-grind-lab-row';
  const predictRange = doc.createElement('input');
  predictRange.type = 'range';
  predictRange.setAttribute('data-lab-predict-range', 'true');
  predictRange.step = 'any';
  const predictNumber = doc.createElement('input');
  predictNumber.type = 'number';
  predictNumber.step = 'any';
  predictNumber.setAttribute('data-lab-predict-number', 'true');
  predictNumber.className = 'dsh-grind-lab-predict-number';
  const predictRevealBtn = doc.createElement('button');
  predictRevealBtn.type = 'button';
  predictRevealBtn.className = 'dt2-btn dt2-btn-quiet';
  predictRevealBtn.setAttribute('data-lab-action', 'reveal');
  predictRevealBtn.textContent = zh ? '揭晓对照' : 'Reveal';
  const predictCloseBtn = doc.createElement('button');
  predictCloseBtn.type = 'button';
  predictCloseBtn.className = 'dt2-btn dt2-btn-quiet';
  predictCloseBtn.setAttribute('data-lab-action', 'predict-close');
  predictCloseBtn.textContent = zh ? '收起预测' : 'Close';
  predictInputRow.append(predictRange, predictNumber, predictRevealBtn, predictCloseBtn);
  const predictResult = doc.createElement('div');
  predictResult.className = 'dsh-grind-lab-note';
  predictResult.setAttribute('data-lab-prediction-result', 'true');
  predictPanel.append(predictHint, predictInputRow, predictResult);

  const stage = doc.createElement('div');
  stage.className = 'dsh-grind-lab-stage dt2-lab-stage';

  const pairSummary = doc.createElement('div');
  pairSummary.className = 'dsh-grind-lab-row';
  pairSummary.setAttribute('data-lab-pair-summary', 'true');
  pairSummary.hidden = true;

  const readoutBox = doc.createElement('div');
  readoutBox.className = 'dt2-lab-notes';
  const tickLine = doc.createElement('div');
  tickLine.className = 'dsh-grind-lab-row';
  tickLine.setAttribute('data-lab-tick', 'true');
  const metricsRow = doc.createElement('div');
  metricsRow.className = 'dsh-grind-lab-metrics dt2-lab-metrics';
  metricsRow.setAttribute('data-lab-metrics', 'true');
  const formulaBox = doc.createElement('div');
  formulaBox.className = 'dsh-grind-lab-formula';
  const noteBox = doc.createElement('div');
  noteBox.className = 'dsh-grind-lab-note';
  readoutBox.append(tickLine, metricsRow, formulaBox, noteBox);

  const tracesBox = doc.createElement('div');
  tracesBox.className = 'dsh-grind-lab-traces-box';
  tracesBox.hidden = true;

  const tools = doc.createElement('div');
  tools.className = 'dsh-grind-lab-tools dt2-lab-tools';
  const toolbar = doc.createElement('div');
  toolbar.className = 'dsh-grind-lab-toolbar';
  const playBtn = doc.createElement('button');
  playBtn.type = 'button';
  playBtn.className = 'dt2-btn dt2-btn-tint';
  playBtn.setAttribute('data-lab-action', 'play');
  const slowBtn = doc.createElement('button');
  slowBtn.type = 'button';
  slowBtn.className = 'dt2-btn dt2-btn-quiet';
  slowBtn.setAttribute('data-lab-action', 'slow');
  slowBtn.textContent = '0.25×';
  slowBtn.setAttribute('aria-pressed', 'false');
  const stepBtn = doc.createElement('button');
  stepBtn.type = 'button';
  stepBtn.className = 'dt2-btn dt2-btn-quiet';
  stepBtn.setAttribute('data-lab-action', 'step');
  stepBtn.textContent = zh ? '下一刻' : 'Next moment';
  const traceBtn = doc.createElement('button');
  traceBtn.type = 'button';
  traceBtn.className = 'dt2-btn dt2-btn-quiet';
  traceBtn.setAttribute('data-lab-action', 'traces');
  traceBtn.textContent = zh ? '图线' : 'Traces';
  traceBtn.setAttribute('aria-pressed', 'false');
  if (!study?.traces?.length) traceBtn.hidden = true;
  const timeRange = doc.createElement('input');
  timeRange.type = 'range';
  timeRange.className = 'dsh-grind-lab-control-range';
  timeRange.setAttribute('data-lab-time', 'true');
  timeRange.min = '0';
  timeRange.step = 'any';
  timeRange.classList.add('dsh-grind-lab-time-range');
  toolbar.append(playBtn, slowBtn, stepBtn, traceBtn, timeRange);

  const momentsRow = doc.createElement('div');
  momentsRow.className = 'dsh-grind-lab-moments dt2-lab-moments';
  const grid = doc.createElement('div');
  grid.className = 'dsh-grind-lab-controls-grid';
  const controlNodes = new Map<string, ControlNodes>();

  for (const c of spec.controls) {
    const row = doc.createElement('label');
    row.className = 'dsh-grind-lab-control';
    row.setAttribute('data-lab-control', c.key);
    const labelSpan = doc.createElement('span');
    labelSpan.textContent = zh ? c.label : c.en;
    const slider = doc.createElement('input');
    slider.type = 'range';
    slider.className = 'dsh-grind-lab-control-range';
    slider.setAttribute('data-lab-param', c.key);
    slider.setAttribute('aria-label', zh ? c.label : c.en);
    const exact = doc.createElement('input');
    exact.type = 'number';
    exact.step = String(c.step);
    exact.setAttribute('data-lab-exact', c.key);
    exact.setAttribute('aria-label', `${zh ? c.label : c.en}${zh ? ' 精确值' : ' exact'}`);
    const valueSpan = doc.createElement('span');
    valueSpan.className = 'dsh-grind-lab-control-value';
    valueSpan.setAttribute('data-lab-value', c.key);
    valueSpan.hidden = true;
    row.append(labelSpan, slider, exact, valueSpan);
    grid.appendChild(row);
    controlNodes.set(c.key, { slider, exact, value: valueSpan });

    const applyControl = (value: number): void => {
      if (!Number.isFinite(value)) return;
      stateChangeParam(c.key, value);
    };
    slider.addEventListener('input', () => applyControl(Number(slider.value)), { signal });
    exact.addEventListener('change', () => {
      const v = Number(exact.value);
      if (Number.isFinite(v)) applyControl(Math.max(c.min, Math.min(c.max, v)));
      else syncControls();
    }, { signal });
  }

  tools.append(toolbar, momentsRow, grid);
  root.append(header, predictPanel, pairSummary, stage, readoutBox, tracesBox, tools);
  container.appendChild(root);

  function currentAction(params: Params): PhysicsAction {
    return {
      type: 'physics',
      id: action.id,
      model: name,
      params: Object.entries(params).map(([key, value]) => ({ key, value })),
      ...(options.focus ? { focus: options.focus } : {}),
    };
  }

  function localEnd(params: Params = p): number {
    return Math.max(spec!.duration(params), 0);
  }

  function duration(): number {
    const base = Math.max(localEnd(), pair ? spec!.duration(pair) : 0);
    return Number.isFinite(base) && base > 0 ? base : 1e-6;
  }

  function durationFor(setup: Params): number {
    const end = spec!.duration(setup);
    return Number.isFinite(end) && end > 0 ? end : 1e-6;
  }

  function timeFor(setup: Params, time: number): number {
    const end = durationFor(setup);
    if (pair && spec!.sharedEnd) return Math.min(time, duration());
    return spec!.loop && time > end && end > 0 ? time % end : Math.min(time, end);
  }

  function computeRuler(c: Control, given: number, conditions: Params): Control {
    return rulerFor(c, given, conditions);
  }

  function createInitialPrediction(): PredictionState {
    const axis = scaleOf(name, initial)!;
    return { phase: 'choose', value: axis.start };
  }

  function predictTargetTime(): number {
    const action = currentAction(p);
    const target = spec!.predictAt
      ? stopTime({ ...action, at: spec!.predictAt, guess: 'read' }, p, spec!)
      : stopTime(action, p, spec!);
    return Number.isFinite(target) ? Math.max(0, target) : durationFor(p);
  }

  function markerFor(): Marker | null {
    if (!prediction) return null;
    const scale = scaleOf(name, p) ?? { min: 0, max: 1, step: 0.01, start: 0, unit: '' };
    const forecast = study?.forecast;
    const label = forecast ? (zh ? forecast.label : forecast.en) : (zh ? '预测位置' : 'Prediction mark');
    return {
      phase: prediction.phase,
      value: prediction.value,
      axis: { unit: scale.unit, min: scale.min, max: scale.max, start: scale.start, step: scale.step },
      label,
      timed: false,
      describe: (v: number) => `${label}: ${positionText(name, v, zh, p.fluid)}`,
      ...(prediction.phase === 'choose' || prediction.phase === 'place'
        ? { set: (n: number | undefined) => { if (n !== undefined && Number.isFinite(n)) setPredictionValue(n); } }
        : {}),
    };
  }

  function setPredictionValue(n: number): void {
    if (!prediction) return;
    const scale = scaleOf(name, p);
    const clamped = scale ? Math.max(scale.min, Math.min(scale.max, n)) : n;
    const snapped = scale ? Number((Math.round(clamped / scale.step) * scale.step).toFixed(10)) : clamped;
    prediction = { ...prediction, value: Math.max(scale?.min ?? n, Math.min(scale?.max ?? n, snapped)), phase: prediction.phase === 'choose' ? 'place' : prediction.phase };
    syncAll();
  }

  const hands: DragHands = {
    get zh() { return zh; },
    get controls() { return computeRulers(stateP()); },
    get p() { return stateP(); },
    get t() { return stateT(); },
    get duration() { return duration(); },
    get tick() { return tickLabel(); },
    change(key, n, at, gesture, second) {
      if (!Number.isFinite(n)) return;
      if (gesture === 'hold') { stop(t); return; }
      if (gesture === 'cancel') return;
      if (key === 'time') { stop(n); return; }
      const c = spec.controls.find((item) => item.key === key);
      if (!c) return;
      const next: Params = { ...p };
      if (gesture === 'pick') {
        next[key] = n;
        if (second) next[second.key] = second.value;
        p = next;
        stop(at === 'end' ? duration() : at === 'start' ? 0 : Math.min(t, duration()));
        return;
      }
      next[key] = gesture === 'drop' ? snapToScale(c, n, 0) : n;
      if (second) {
        const other = spec.controls.find((item) => item.key === second.key);
        if (other) next[other.key] = snapToScale(other, second.value, 0);
      }
      const end = Math.max(localEnd(), 0);
      const nextEnd = Number.isFinite(spec.duration(next)) ? spec.duration(next) : end;
      const time = at === 'end' ? nextEnd : at === 'keep' ? Math.min(t, nextEnd) : 0;
      applyParams(next, time, at === 'release' && gesture === 'drop');
    },
  };

  function stateP(): Params { return p; }
  function stateT(): number { return t; }
  function computeRulers(setup: Params): Control[] {
    return spec!.controls.map((c) => {
      const r = computeRuler(c, origin[c.key] ?? c.initial, setup);
      return { ...r };
    });
  }

  function tickLabel(): string {
    const frameText = (setup: Params, time: number, end: number) => study?.frame?.(setup, time, zh)
      ?? formatClock(time, end, undefined, spec!.illustrative);
    return frameText(p, timeFor(p, t), durationFor(p));
  }

  function applyParams(nextP: Params, nextT: number, nextRunning: boolean): void {
    p = nextP;
    origin = originFor(nextP);
    t = Math.max(0, Math.min(nextT, duration()));
    running = nextRunning;
    if (running) ensureLoop();
    syncAll();
  }

  function stop(time: number): void {
    running = false;
    t = Math.max(0, Math.min(time, duration()));
    ensureLoop();
    syncAll();
  }

  function stateChangeParam(key: string, value: number): void {
    const c = spec!.controls.find((item) => item.key === key);
    if (!c) return;
    const clamped = Math.max(c.min, Math.min(c.max, value));
    const next = { ...p, [key]: c.count ? Math.round(clamped) : clamped };
    options.onPauseLesson?.();
    applyParams(next, Math.min(t, duration()), running && false);
  }

  function rebuildStage(): void {
    for (const h of handles) h.unmount();
    handles = [];
    stage.replaceChildren();
    stage.toggleAttribute('data-twin', !!pair);
    const marker = markerFor();
    if (pair) {
      const aWrap = doc.createElement('div');
      aWrap.className = 'dsh-grind-lab-twin';
      aWrap.setAttribute('data-lab-twin', 'A');
      const bWrap = doc.createElement('div');
      bWrap.className = 'dsh-grind-lab-twin';
      bWrap.setAttribute('data-lab-twin', 'B');
      stage.append(aWrap, bWrap);
      const compact = options.compact ?? true;
      const aHandle = mountLabScene(aWrap, {
        name, p: pair, t: timeFor(pair, t), zh, compact, marker, hands,
        counterpart: p, paired: true, still: !running, focus: options.focus,
      });
      aHandle.el.setAttribute('data-setup', 'A');
      const bHandle = mountLabScene(bWrap, {
        name, p, t: timeFor(p, t), zh, compact, marker, hands,
        counterpart: pair, paired: true, still: !running, focus: options.focus,
      });
      bHandle.el.setAttribute('data-setup', 'B');
      bHandle.el.setAttribute('data-trial', '');
      handles = [aHandle, bHandle];
    } else {
      const handle = mountLabScene(stage, {
        name, p, t: timeFor(p, t), zh, compact: options.compact ?? false, marker, hands,
        still: !running, focus: options.focus, rulers: computeRulers(p),
      });
      handle.el.setAttribute('data-trial', '');
      handles = [handle];
    }
  }

  function syncScenes(): void {
    const marker = markerFor();
    if ((pair && handles.length !== 2) || (!pair && handles.length !== 1)) {
      rebuildStage();
      return;
    }
    if (!pair && handles[0] && pair === null && handles[0].el.getAttribute('data-setup') !== null) {
      handles[0].el.removeAttribute('data-setup');
    }
    const activeHands = held || (prediction && prediction.phase !== 'done') ? null : hands;
    const still = !running && !advancing;
    if (pair) {
      handles[0]!.update({ p: pair, t: timeFor(pair, t), marker, counterpart: p, still, hands: null });
      handles[1]!.update({ p, t: timeFor(p, t), marker, counterpart: pair, still, hands: activeHands });
    } else if (handles[0]) {
      handles[0].update({ p, t: timeFor(p, t), marker, still, hands: activeHands, counterpart: undefined });
    }
  }

  function setSlider(slider: HTMLInputElement, value: number): void {
    slider.value = String(value);
    const span = Number(slider.max) - Number(slider.min);
    const fraction = span > 0 ? (slider.valueAsNumber - Number(slider.min)) / span : 0;
    slider.style.setProperty('--dt2-lab-progress', `${fraction * 100}%`);
  }

  function syncControls(): void {
    const rulers = computeRulers(p);
    for (const r of rulers) {
      const nodes = controlNodes.get(r.key);
      if (!nodes) continue;
      const val = p[r.key] ?? r.initial;
      nodes.slider.min = String(r.min);
      nodes.slider.max = String(r.max);
      nodes.slider.step = String(r.step);
      setSlider(nodes.slider, val);
      nodes.exact.min = String(r.min);
      nodes.exact.max = String(r.max);
      if (doc.activeElement !== nodes.exact) nodes.exact.value = String(Number(val.toPrecision(12)));
      nodes.value.textContent = `${decimal(val, 5)} ${r.unit}`.trim();
    }
    timeRange.max = String(duration());
    setSlider(timeRange, Math.min(t, duration()));
    timeRange.setAttribute('aria-valuetext', tickLabel());
    playBtn.textContent = running ? (zh ? '暂停' : 'Pause') : t >= duration() - 1e-9 ? (zh ? '重播' : 'Replay') : (zh ? '播放' : 'Play');
    slowBtn.setAttribute('aria-pressed', String(slow));
    compareBtn.setAttribute('aria-pressed', String(!!pair));
    traceBtn.setAttribute('aria-pressed', String(showTraces));
  }

  function syncReadout(): void {
    const now = timeFor(p, t);
    const sample = spec!.sample(p, now, zh);
    tickLine.textContent = `${zh ? spec!.title : spec!.en} · ${tickLabel()}`;
    metricsRow.replaceChildren();
    sample.metrics.forEach((m: Metric, i: number) => {
      const chip = doc.createElement('span');
      chip.className = 'dsh-grind-lab-metric';
      chip.setAttribute('data-lab-metric', String(i));
      chip.textContent = `${zh ? m.label : m.en} = ${reading(m)}${m.unit && !String(reading(m)).includes(m.unit) ? ` ${m.unit}` : ''}`;
      metricsRow.appendChild(chip);
    });
    if (lastFormula !== sample.formula) {
      lastFormula = sample.formula;
      formulaBox.replaceChildren();
      if (lastFormula) renderMathInto(formulaBox, lastFormula.includes('\\') ? `$${lastFormula}$` : lastFormula);
    }
    noteBox.textContent = sample.issue ?? sample.note ?? '';
    if (sample.issue) noteBox.setAttribute('role', 'alert');
    else noteBox.removeAttribute('role');

    // Narration changes the clock every frame, but the available stops depend only on the setup.
    if (momentParams !== p) {
      momentParams = p;
      momentsRow.replaceChildren();
      for (const m of moments(name, p, durationFor(p))) {
        const b = doc.createElement('button');
        b.type = 'button';
        b.className = 'dt2-btn dt2-btn-quiet';
        b.setAttribute('data-lab-moment', m.key);
        b.textContent = zh ? m.zh : m.en;
        b.addEventListener('click', () => { stop(m.t); }, { signal });
        momentsRow.appendChild(b);
      }
    }

    if (tracesBox.hidden !== !showTraces) tracesBox.hidden = !showTraces;
    if (showTraces && study?.traces?.length) {
      const plot = renderTracePlot(doc, {
        p, t: now, end: durationFor(p), lines: study.traces, zh,
        tick: tickLabel(), compact: options.compact ?? false,
        labelAt: (at) => formatClock(at, durationFor(p)),
      });
      tracesBox.replaceChildren(plot);
    } else {
      tracesBox.replaceChildren();
    }
  }

  function syncPredictionPanel(): void {
    predictPanel.hidden = !prediction;
    root.setAttribute('data-prediction', prediction ? prediction.phase : '');
    if (!prediction) return;
    const scale = scaleOf(name, p);
    const forecast = study?.forecast;
    const target = predictTargetTime();
    if (scale) {
      predictRange.min = String(scale.min);
      predictRange.max = String(scale.max);
      predictRange.step = String(scale.step);
      setSlider(predictRange, prediction.value);
      if (doc.activeElement !== predictNumber) predictNumber.value = String(prediction.value);
      predictRange.disabled = prediction.phase === 'done';
    }
    predictHint.textContent = prediction.phase === 'done'
      ? (zh ? '虚线是你的预测，实点/蓝点是实际结果。' : 'Dashed mark is your prediction; the point is the result.')
      : (zh ? '先拖动图中手柄或用滑块标出预测位置，再播放或揭晓对照。' : 'Place your prediction on the chart or slider, then play or reveal.');
    predictResult.textContent = prediction.phase === 'done' && forecast
      ? `${forecast.label}：预测 ${decimal(prediction.value, forecast.digits)} ${forecast.unit} · 实际 ${decimal(forecast.read(p, target), forecast.digits)} ${forecast.unit}。${forecast.explain(p, target, zh)}`
      : prediction.phase === 'done'
        ? `${zh ? '预测位置' : 'Mark'}: ${decimal(prediction.value, 4)} · ${formatClock(target, target)}`
        : '';
  }

  function syncPairSummary(): void {
    pairSummary.hidden = !pair;
    if (!pair) return;
    const changed = spec!.controls.filter((c) => pair![c.key] !== p[c.key]);
    const items = (changed.length ? changed : spec!.controls.slice(0, 1)).map((c) =>
      `${zh ? c.label : c.en}: A ${decimal(pair![c.key]!, 4)} / B ${decimal(p[c.key]!, 4)} ${c.unit}`,
    );
    const aMetrics = spec!.sample(pair, timeFor(pair, t), zh).metrics;
    const bMetrics = spec!.sample(p, timeFor(p, t), zh).metrics;
    const focusIdx = Math.max(0, spec!.focuses ? spec!.focuses.indexOf(options.focus ?? '') : 0);
    const am = aMetrics[focusIdx] ?? aMetrics[0];
    const bm = bMetrics[focusIdx] ?? bMetrics[0];
    if (am && bm) items.push(`A ${measured(am)} · B ${measured(bm)}`);
    pairSummary.textContent = items.join('\u3000');
  }

  function syncAll(): void {
    if (disposed) return;
    syncScenes();
    syncControls();
    syncReadout();
    syncPredictionPanel();
    syncPairSummary();
  }

  function ensureLoop(): void {
    if (running && rafId === null && typeof requestAnimationFrame === 'function') {
      lastStamp = performance.now();
      rafId = window.requestAnimationFrame(stepFrame);
    } else if (!running && rafId !== null) {
      window.cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  function stepFrame(stamp: number): void {
    rafId = null;
    if (disposed || !running) return;
    const dt = Math.min(100, Math.max(0, stamp - lastStamp)) * playbackRate(duration(), spec!.speed) * (slow ? 0.25 : 1) / 1000;
    lastStamp = stamp;
    const end = duration();
    let nextT = t + dt;
    const reached = !spec!.loop && nextT >= end;
    if (prediction && prediction.phase === 'run' && nextT >= predictTargetTime()) {
      prediction = { ...prediction, phase: 'done' };
      nextT = predictTargetTime();
      running = false;
    } else if (spec!.loop) {
      nextT = nextT % end;
    } else if (reached) {
      nextT = end;
      running = false;
    }
    t = nextT;
    syncAll();
    if (running) ensureLoop();
  }

  playBtn.addEventListener('click', () => {
    if (prediction && prediction.phase !== 'done') prediction = { ...prediction, phase: 'run' };
    if (running) {
      running = false;
    } else {
      const end = duration();
      t = t >= end - 1e-10 ? 0 : t;
      running = true;
    }
    ensureLoop();
    syncAll();
  }, { signal });

  slowBtn.addEventListener('click', () => { slow = !slow; syncAll(); }, { signal });

  stepBtn.addEventListener('click', () => {
    const stops = moments(name, p, durationFor(p)).map((m) => m.t).sort((a, b) => a - b);
    const next = stops.find((s) => s > t + 1e-10) ?? stops[0] ?? duration();
    stop(next);
  }, { signal });

  traceBtn.addEventListener('click', () => { showTraces = !showTraces; syncAll(); }, { signal });

  timeRange.addEventListener('input', () => {
    stop(Number(timeRange.value));
  }, { signal });

  resetBtn.addEventListener('click', () => {
    pair = null;
    prediction = null;
    origin = originFor(initial);
    applyParams({ ...initial }, 0, false);
    rebuildStage();
    syncAll();
  }, { signal });

  predictBtn.addEventListener('click', () => {
    if (!scaleOf(name, p)) return;
    if (prediction) {
      prediction = null;
    } else {
      pair = null;
      prediction = { ...createInitialPrediction(), value: scaleOf(name, p)!.start };
    }
    syncAll();
  }, { signal });

  predictRange.addEventListener('input', () => setPredictionValue(Number(predictRange.value)), { signal });
  predictNumber.addEventListener('change', () => {
    const v = Number(predictNumber.value);
    if (Number.isFinite(v)) setPredictionValue(v);
  }, { signal });
  const revealPrediction = (): void => {
    if (!prediction) return;
    const target = predictTargetTime();
    prediction = { ...prediction, phase: 'done' };
    running = false;
    t = target;
    ensureLoop();
    syncAll();
  };
  predictRevealBtn.addEventListener('click', revealPrediction, { signal });
  predictCloseBtn.addEventListener('click', () => { prediction = null; syncAll(); }, { signal });

  compareBtn.addEventListener('click', () => toggleCompare(), { signal });

  function toggleCompare(): void {
    if (pair) {
      pair = null;
    } else {
      const base = { ...initial };
      let nextP: Params = { ...p };
      if (spec!.controls.every((c) => nextP[c.key] === base[c.key])) {
        const varied = study?.compare?.(base);
        if (varied) nextP = { ...varied };
        else {
          const c = spec!.controls.find((item) => item.key === primary) ?? spec!.controls[0];
          if (c) {
            const step = c.step || (c.max - c.min) / 10 || 0.1;
            const bumped = base[c.key]! + step <= c.max ? base[c.key]! + step : Math.max(c.min, base[c.key]! - step);
            nextP = { ...base, [c.key]: bumped };
          }
        }
      }
      pair = base;
      p = nextP;
      origin = originFor(nextP);
      t = 0;
      running = false;
      prediction = null;
    }
    ensureLoop();
    rebuildStage();
    syncAll();
  }

  rebuildStage();
  syncAll();
  ensureLoop();

  return {
    el: root,
    getState(): LabBenchSnapshot {
      return {
        name,
        params: { ...p },
        t,
        running,
        comparing: !!pair,
        predictionPhase: prediction ? prediction.phase : null,
        predictionValue: prediction ? prediction.value : undefined,
      };
    },
    setParams(patch) {
      const next = { ...p, ...patch };
      applyParams(next, Math.min(t, duration()), false);
    },
    seek(time) {
      stop(time);
    },
    followLesson(time) {
      if (disposed || !following || running || !Number.isFinite(time)) return;
      const waiting = lesson?.held ?? lesson?.turn?.waiting ?? false;
      const next = waiting ? 0 : Math.max(0, Math.min(time, duration()));
      if (waiting === held && next === t) return;
      held = root.inert = waiting;
      advancing = !held && next > t && next < duration();
      t = next;
      syncAll();
    },
    setPlaying(playing) {
      running = playing;
      if (running && t >= duration()) t = 0;
      ensureLoop();
      syncAll();
    },
    startPrediction() {
      if (!scaleOf(name, p)) return;
      prediction = createInitialPrediction();
      syncAll();
    },
    revealPrediction,
    clearPrediction() {
      prediction = null;
      syncAll();
    },
    toggleCompare,
    reset() {
      pair = null;
      prediction = null;
      origin = originFor(initial);
      running = false;
      applyParams({ ...initial }, 0, false);
      rebuildStage();
      syncAll();
    },
    destroy() {
      if (disposed) return;
      disposed = true;
      running = false;
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      rafId = null;
      abort.abort();
      for (const h of handles) h.unmount();
      handles = [];
      root.remove();
      releaseStyles();
    },
  };
}

// Static import binding used by computeRuler without dynamic promises.
