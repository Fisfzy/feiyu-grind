import type { Context, ContextProviderProps, ContextProviderType, HookCell, Key, Ref, VNode } from './types';

type Props = Record<string, unknown>;
type Cleanup = () => void;

interface EffectCell extends HookCell {
  deps?: readonly unknown[] | undefined;
  effect: () => void | Cleanup;
  cleanup?: Cleanup | undefined;
  pending: boolean;
  layout: boolean;
}

interface MemoCell extends HookCell {
  value: unknown;
  deps?: readonly unknown[] | undefined;
}

interface StateCell extends HookCell {
  value: unknown;
}

interface RefCell extends HookCell {
  ref: { current: unknown };
}

interface IdCell extends HookCell {
  id: string;
}

interface ListenerEntry {
  event: string;
  listener: EventListener;
}

interface Instance {
  kind: VNode['kind'];
  vnode: VNode;
  container: Node;
  parent: Instance | null;
  inSvg: boolean;
  mounted: boolean;
  startMarker?: Comment;
  elStart?: Comment;
  anchor: Comment;
  el?: Element;
  textNode?: Text;
  child?: Instance | null;
  children: Instance[];
  hooks: HookCell[];
  listeners: Map<string, ListenerEntry>;
  currentProps: Props;
}

const SVG_NS = 'http://www.w3.org/2000/svg';
const XHTML_NS = 'http://www.w3.org/1999/xhtml';
const FRAGMENT = Symbol.for('obsidsh-grind.fragment');

export const Fragment: typeof FRAGMENT = FRAGMENT;

let nextId = 1;
let currentInstance: Instance | null = null;
let hookIndex = 0;
let eventDepth = 0;
let flushing = false;
let flushQueued = false;
let mountedRoots = 0;

const dirtyInstances: Instance[] = [];
const dirtySet = new Set<Instance>();
const pendingEffects: EffectCell[] = [];
const rootCleanups = new Set<Cleanup>();

export function activeRootCount(): number {
  return mountedRoots;
}


function toText(value: unknown): string {
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean' || typeof value === 'bigint') return String(value);
  return value == null ? '' : '';
}

function isVNode(value: unknown): value is VNode {
  return typeof value === 'object' && value !== null && (value as { $v?: unknown }).$v === true;
}

function childArray(children: unknown): VNode[] {
  const out: VNode[] = [];
  const visit = (item: unknown): void => {
    if (item === null || item === undefined || typeof item === 'boolean') return;
    if (Array.isArray(item)) {
      for (const sub of item) visit(sub);
      return;
    }
    out.push(normalizeVNode(item));
  };
  visit(children);
  return out;
}

function singleVNode(node: unknown): VNode {
  if (Array.isArray(node)) {
    return { $v: true, kind: 'fragment', props: { children: node }, key: null };
  }
  return normalizeVNode(node);
}

export function normalizeVNode(node: unknown, key: Key = null): VNode {
  if (node === null || node === undefined || typeof node === 'boolean') {
    return { $v: true, kind: 'empty', props: {}, key: key === null ? null : String(key) };
  }
  if (typeof node === 'string' || typeof node === 'number' || typeof node === 'bigint') {
    return { $v: true, kind: 'text', props: { text: toText(node) }, key: key === null ? null : String(key) };
  }
  if (isVNode(node)) {
    if (key === null || node.key !== null) return node;
    return { ...node, key: String(key) };
  }
  if (Array.isArray(node)) {
    return { $v: true, kind: 'fragment', props: { children: node }, key: key === null ? null : String(key) };
  }
  return { $v: true, kind: 'empty', props: {}, key: null };
}

export function jsx(type: unknown, props: Props | null, maybeKey?: unknown): VNode {
  const given = props ?? {};
  const rawKey = maybeKey !== undefined ? maybeKey : given.key;
  const key = rawKey === undefined || rawKey === null ? null : toText(rawKey);
  const clean: Props = { ...given };
  delete clean.key;
  if (type === Fragment) return { $v: true, kind: 'fragment', props: clean, key };
  if (typeof type === 'string') return { $v: true, kind: 'host', type, props: clean, key };
  if (typeof type === 'function') {
    const maybeProvider = (type as { __context?: unknown }).__context;
    if (maybeProvider) return { $v: true, kind: 'provider', type, props: clean, key };
    return { $v: true, kind: 'component', type, props: clean, key };
  }
  return { $v: true, kind: 'empty', props: {}, key };
}

export function jsxs(type: unknown, props: Props | null, maybeKey?: unknown): VNode {
  return jsx(type, props, maybeKey);
}

export function createElement(type: unknown, props: Props | null, ...children: unknown[]): VNode {
  const merged: Props = { ...(props ?? {}) };
  if (children.length === 1) merged.children = children[0];
  else if (children.length > 1) merged.children = children;
  return jsx(type, merged);
}

export function createContext<T>(defaultValue: T): Context<T> {
  const ctx: Context<T> = { _default: defaultValue, Provider: undefined as unknown as ContextProviderType<T> };
  const provider = ((props: ContextProviderProps<T>) => props.children) as ContextProviderType<T>;
  provider.__context = ctx;
  ctx.Provider = provider;
  return ctx;
}

function findContext(ctx: Context<unknown>): unknown {
  let inst = currentInstance?.parent ?? null;
  while (inst) {
    if (inst.kind === 'provider') {
      const providerType = inst.vnode.type as ContextProviderType<unknown> | undefined;
      if (providerType?.__context === ctx) return inst.currentProps.value;
    }
    inst = inst.parent;
  }
  return ctx._default;
}

export function useContext<T>(ctx: Context<T>): T {
  return findContext(ctx as Context<unknown>) as T;
}

function nextHook(): HookCell | undefined {
  const inst = currentInstance;
  if (!inst) throw new Error('Hooks can only be used while rendering a scene component');
  const cell = inst.hooks[hookIndex];
  hookIndex += 1;
  return cell;
}

function scheduleRender(inst: Instance): void {
  if (!inst.mounted) return;
  if (!dirtySet.has(inst)) {
    dirtySet.add(inst);
    dirtyInstances.push(inst);
  }
  if (!flushing && eventDepth === 0) scheduleFlush();
}

function scheduleFlush(): void {
  if (flushQueued) return;
  flushQueued = true;
  queueMicrotask(() => {
    flushQueued = false;
    flushWork();
  });
}

export function flushSync(fn?: () => void): void {
  if (fn) fn();
  flushWork();
}

export async function settle(): Promise<void> {
  for (let i = 0; i < 8; i += 1) {
    flushWork();
    await Promise.resolve();
  }
}

export function useState<T>(initial: T | (() => T)): [T, (next: T | ((prev: T) => T)) => void] {
  const inst = currentInstance;
  if (!inst) throw new Error('useState outside render');
  let cell = nextHook() as StateCell | undefined;
  if (!cell) {
    cell = { value: typeof initial === 'function' ? (initial as () => T)() : initial };
    inst.hooks[hookIndex - 1] = cell;
  }
  const target = inst;
  const state = cell;
  const setState = (next: T | ((prev: T) => T)): void => {
    const value = typeof next === 'function' ? (next as (prev: T) => T)(state.value as T) : next;
    if (Object.is(value, state.value)) return;
    state.value = value;
    scheduleRender(target);
  };
  return [state.value as T, setState];
}

export function useRef<T>(initial: T): { current: T } {
  const inst = currentInstance;
  if (!inst) throw new Error('useRef outside render');
  let cell = nextHook() as RefCell | undefined;
  if (!cell) {
    cell = { ref: { current: initial } };
    inst.hooks[hookIndex - 1] = cell;
  }
  return cell.ref as { current: T };
}

function depsChanged(prev: readonly unknown[] | undefined, next: readonly unknown[] | undefined): boolean {
  if (next === undefined) return true;
  if (prev === undefined || prev.length !== next.length) return true;
  return next.some((value, i) => !Object.is(value, prev[i]));
}

export function useMemo<T>(factory: () => T, deps: readonly unknown[]): T {
  const inst = currentInstance;
  if (!inst) throw new Error('useMemo outside render');
  let cell = nextHook() as MemoCell | undefined;
  if (!cell) {
    cell = { value: factory(), deps: [...deps] };
    inst.hooks[hookIndex - 1] = cell;
    return cell.value as T;
  }
  if (depsChanged(cell.deps, deps)) {
    cell.value = factory();
    cell.deps = [...deps];
  }
  return cell.value as T;
}

function mountEffect(layout: boolean, effect: () => void | Cleanup, deps?: readonly unknown[]): void {
  const inst = currentInstance;
  if (!inst) throw new Error('useEffect outside render');
  let cell = nextHook() as EffectCell | undefined;
  if (!cell) {
    const created: EffectCell = { effect, pending: true, layout };
    if (deps) created.deps = [...deps];
    cell = created;
    inst.hooks[hookIndex - 1] = created;
    pendingEffects.push(created);
    return;
  }
  cell.effect = effect;
  if (depsChanged(cell.deps, deps)) {
    if (deps) cell.deps = [...deps]; else delete cell.deps;
    cell.pending = true;
    pendingEffects.push(cell);
  }
}

export function useEffect(effect: () => void | Cleanup, deps?: readonly unknown[]): void {
  mountEffect(false, effect, deps);
}

export function useLayoutEffect(effect: () => void | Cleanup, deps?: readonly unknown[]): void {
  mountEffect(true, effect, deps);
}

export function useId(): string {
  let cell = nextHook() as IdCell | undefined;
  if (!cell) {
    cell = { id: `labr${nextId++}` };
    const inst = currentInstance!;
    inst.hooks[hookIndex - 1] = cell;
  }
  return cell.id;
}

export function useSyncExternalStore<T>(
  subscribe: (listener: () => void) => Cleanup,
  getSnapshot: () => T,
): T {
  const [snap, setSnap] = useState<T>(() => getSnapshot());
  useEffect(() => subscribe(() => {
    const next = getSnapshot();
    setSnap((prev) => (Object.is(prev, next) ? prev : next));
  }), [subscribe, getSnapshot]);
  return snap;
}

const SVG_CASE: Record<string, string> = {
  className: 'class',
  viewBox: 'viewBox',
  preserveAspectRatio: 'preserveAspectRatio',
  patternUnits: 'patternUnits',
  patternContentUnits: 'patternContentUnits',
  patternTransform: 'patternTransform',
  gradientUnits: 'gradientUnits',
  gradientTransform: 'gradientTransform',
  spreadMethod: 'spreadMethod',
  markerWidth: 'markerWidth',
  markerHeight: 'markerHeight',
  markerUnits: 'markerUnits',
  refX: 'refX',
  refY: 'refY',
  textLength: 'textLength',
  lengthAdjust: 'lengthAdjust',
  startOffset: 'startOffset',
  stdDeviation: 'stdDeviation',
  baseFrequency: 'baseFrequency',
  numOctaves: 'numOctaves',
  stitchTiles: 'stitchTiles',
  surfaceScale: 'surfaceScale',
  diffuseConstant: 'diffuseConstant',
  specularConstant: 'specularConstant',
  specularExponent: 'specularExponent',
  kernelMatrix: 'kernelMatrix',
  kernelUnitLength: 'kernelUnitLength',
  targetX: 'targetX',
  targetY: 'targetY',
  tableValues: 'tableValues',
  attributeName: 'attributeName',
  repeatCount: 'repeatCount',
  repeatDur: 'repeatDur',
  calcMode: 'calcMode',
  keyTimes: 'keyTimes',
  keySplines: 'keySplines',
  pathLength: 'pathLength',
  zoomAndPan: 'zoomAndPan',
  xlinkHref: 'href',
};

const CSS_UNITLESS = new Set(['opacity', 'zIndex', 'z-index', 'flex', 'flexGrow', 'flexShrink', 'fontWeight', 'lineHeight', 'order', 'scale']);

function svgAttrName(name: string): string {
  if (name === 'htmlFor') return 'for';
  if (name === 'tabIndex') return 'tabindex';
  const mapped = SVG_CASE[name];
  if (mapped) return mapped;
  if (name.includes('-') || name.includes(':')) return name;
  return name.replace(/[A-Z]/g, (ch) => `-${ch.toLowerCase()}`);
}

function cssName(name: string): string {
  if (name.startsWith('--')) return name;
  return name.replace(/[A-Z]/g, (ch) => `-${ch.toLowerCase()}`);
}

const EVENT_MAP: Record<string, string> = {
  onClick: 'click',
  onDoubleClick: 'dblclick',
  onContextMenu: 'contextmenu',
  onKeyDown: 'keydown',
  onKeyUp: 'keyup',
  onKeyPress: 'keypress',
  onFocus: 'focus',
  onBlur: 'blur',
  onInput: 'input',
  onPointerDown: 'pointerdown',
  onPointerMove: 'pointermove',
  onPointerUp: 'pointerup',
  onPointerCancel: 'pointercancel',
  onPointerEnter: 'pointerenter',
  onPointerLeave: 'pointerleave',
  onPointerOver: 'pointerover',
  onPointerOut: 'pointerout',
  onGotPointerCapture: 'gotpointercapture',
  onLostPointerCapture: 'lostpointercapture',
  onMouseDown: 'mousedown',
  onMouseMove: 'mousemove',
  onMouseUp: 'mouseup',
  onMouseEnter: 'mouseenter',
  onMouseLeave: 'mouseleave',
  onTouchStart: 'touchstart',
  onTouchMove: 'touchmove',
  onTouchEnd: 'touchend',
  onTouchCancel: 'touchcancel',
  onWheel: 'wheel',
  onScroll: 'scroll',
  onLoad: 'load',
  onError: 'error',
};

function eventNameFor(el: Element, prop: string): string | undefined {
  if (prop === 'onChange') {
    const tag = el.localName.toLowerCase();
    if (tag === 'select') return 'change';
    if (tag === 'input') {
      const type = (el.getAttribute('type') ?? '').toLowerCase();
      return type === 'checkbox' || type === 'radio' ? 'change' : 'input';
    }
    return 'input';
  }
  return EVENT_MAP[prop];
}

function setStyle(el: HTMLElement | SVGElement, prev: unknown, next: unknown): void {
  if (typeof next === 'string') {
    el.setAttribute('style', next);
    return;
  }
  if (typeof next !== 'object' || next === null) {
    el.removeAttribute('style');
    return;
  }
  const now = next as Record<string, unknown>;
  const before = typeof prev === 'object' && prev !== null ? (prev as Record<string, unknown>) : {};
  const style = (el as HTMLElement).style;
  for (const key of Object.keys(before)) {
    if (!(key in now)) style.removeProperty(cssName(key));
  }
  for (const [key, value] of Object.entries(now)) {
    if (value === undefined || value === null || value === '') {
      style.removeProperty(cssName(key));
      continue;
    }
    const unit = typeof value === 'number' && value !== 0 && !CSS_UNITLESS.has(key) ? 'px' : '';
    style.setProperty(cssName(key), `${toText(value)}${unit}`);
  }
}

function applyHtml(el: Element, html: string): void {
  const doc = el.ownerDocument;
  const parsed = new DOMParser().parseFromString(html, 'text/html');
  const nodes: Node[] = [];
  for (const child of Array.from(parsed.body.childNodes)) {
    nodes.push(doc.importNode(child, true));
  }
  el.replaceChildren(...nodes);
}

function setProp(el: Element, name: string, value: unknown, oldValue: unknown, inSvg: boolean): void {
  if (name === 'children' || name === 'key' || name === 'ref') return;
  if (name === 'style') {
    if (value !== oldValue) setStyle(el as HTMLElement | SVGElement, oldValue, value);
    return;
  }
  if (name === 'dangerouslySetInnerHTML') {
    if (value !== oldValue && typeof value === 'object' && value !== null) {
      const html = (value as { __html?: unknown }).__html;
      applyHtml(el, typeof html === 'string' ? html : '');
    }
    return;
  }
  if (name.startsWith('on')) return;
  const attr = inSvg ? svgAttrName(name) : name === 'htmlFor' ? 'for' : name === 'className' ? 'class' : name;
  if (name === 'value' && 'value' in el) {
    const next = value === undefined || value === null ? '' : toText(value);
    const target = el as HTMLInputElement;
    if (target.value !== next) target.value = next;
  }
  if (name === 'checked' && 'checked' in el) {
    (el as HTMLInputElement).checked = Boolean(value);
  }
  // SVG data and ARIA values distinguish "false" from an absent attribute.
  if (typeof value === 'boolean' && (name.startsWith('data-') || name.startsWith('aria-'))) {
    el.setAttribute(attr, String(value));
    return;
  }
  if (value === undefined || value === null || value === false) {
    el.removeAttribute(attr);
    return;
  }
  if (value === true) {
    el.setAttribute(attr, '');
    return;
  }
  const text = toText(value);
  if (el.getAttribute(attr) !== text) el.setAttribute(attr, text);
}

function applyRef(ref: unknown, el: Element | null): void {
  if (typeof ref === 'function') {
    (ref as (value: Element | null) => void)(el);
  } else if (ref && typeof ref === 'object' && 'current' in ref) {
    (ref as { current: Element | null }).current = el;
  }
}

function syncListeners(inst: Instance, oldProps: Props, newProps: Props): void {
  const el = inst.el!;
  for (const key of Array.from(inst.listeners.keys())) {
    const fn = newProps[key];
    const event = eventNameFor(el, key);
    if (typeof fn !== 'function' || event !== inst.listeners.get(key)!.event) {
      const entry = inst.listeners.get(key)!;
      el.removeEventListener(entry.event, entry.listener);
      inst.listeners.delete(key);
    }
  }
  for (const key of Object.keys(newProps)) {
    if (!key.startsWith('on') || key === 'on' || typeof newProps[key] !== 'function') continue;
    if (inst.listeners.has(key)) continue;
    const event = eventNameFor(el, key);
    if (!event) continue;
    const listener: EventListener = (e) => {
      eventDepth += 1;
      try {
        const current = inst.currentProps[key];
        if (typeof current === 'function') (current as (ev: Event) => void)(e);
      } finally {
        eventDepth -= 1;
        if (eventDepth === 0) flushWork();
      }
    };
    el.addEventListener(event, listener);
    inst.listeners.set(key, { event, listener });
  }
  void oldProps;
}

function patchProps(inst: Instance, oldProps: Props, newProps: Props, inSvg: boolean): void {
  const el = inst.el!;
  if (oldProps.dangerouslySetInnerHTML && !newProps.dangerouslySetInnerHTML) el.replaceChildren();
  for (const key of Object.keys(oldProps)) {
    if (!(key in newProps)) setProp(el, key, undefined, oldProps[key], inSvg);
  }
  for (const key of Object.keys(newProps)) {
    if (oldProps[key] !== newProps[key]) setProp(el, key, newProps[key], oldProps[key], inSvg);
  }
  inst.currentProps = newProps;
  syncListeners(inst, oldProps, newProps);
  if (oldProps.ref !== newProps.ref) {
    if (oldProps.ref) applyRef(oldProps.ref, null);
    if (newProps.ref) applyRef(newProps.ref, el);
  }
}

function canReuse(inst: Instance, vnode: VNode): boolean {
  if (inst.kind !== vnode.kind) return false;
  if (vnode.key !== null && inst.vnode.key !== vnode.key) return false;
  if (vnode.key === null && inst.vnode.key !== null) return false;
  if (inst.kind === 'host') return inst.vnode.type === vnode.type;
  if (inst.kind === 'component') return inst.vnode.type === vnode.type;
  if (inst.kind === 'provider') {
    const a = (inst.vnode.type as ContextProviderType<unknown> | undefined)?.__context;
    const b = (vnode.type as ContextProviderType<unknown> | undefined)?.__context;
    return a === b;
  }
  return true;
}

function blockNodes(inst: Instance): Node[] {
  switch (inst.kind) {
    case 'text': return inst.textNode ? [inst.textNode, inst.anchor] : [inst.anchor];
    case 'empty': return [inst.anchor];
    case 'host': return inst.el ? [inst.el, inst.anchor] : [inst.anchor];
    case 'component': return inst.child ? [...blockNodes(inst.child), inst.anchor] : [inst.anchor];
    case 'fragment':
    case 'provider': return [
      ...(inst.startMarker ? [inst.startMarker] : []),
      ...inst.children.flatMap(blockNodes),
      inst.anchor,
    ];
  }
}

function placeBlock(container: Node, inst: Instance, before: Node | null): void {
  for (const node of blockNodes(inst)) container.insertBefore(node, before);
}

function removeNode(node: Node | undefined): void {
  if (node?.parentNode) node.parentNode.removeChild(node);
}

function runPendingEffects(): void {
  if (!pendingEffects.length) return;
  const list = pendingEffects.splice(0, pendingEffects.length);
  list.sort((a, b) => Number(b.layout) - Number(a.layout));
  for (const cell of list) {
    if (!cell.pending) continue;
    cell.pending = false;
    try {
      if (cell.cleanup) cell.cleanup();
    } catch {
      // Keep remaining cleanups running during teardown.
    }
    cell.cleanup = undefined;
    const result = cell.effect();
    if (typeof result === 'function') cell.cleanup = result;
  }
}

function cleanupInstance(inst: Instance): void {
  if (!inst.mounted) return;
  inst.mounted = false;
  for (const hook of inst.hooks) {
    if ('cleanup' in hook && typeof hook.cleanup === 'function') {
      try {
        (hook.cleanup as Cleanup)();
      } catch {
        // Continue cleaning sibling effects.
      }
      hook.cleanup = undefined;
    }
    if ('pending' in hook) hook.pending = false;
  }
  if (inst.el) {
    for (const entry of inst.listeners.values()) inst.el.removeEventListener(entry.event, entry.listener);
    inst.listeners.clear();
    if (inst.currentProps.ref) applyRef(inst.currentProps.ref, null);
  }
  if (inst.child) cleanupInstance(inst.child);
  for (const kid of inst.children) cleanupInstance(kid);
}

function unmountInstance(inst: Instance): void {
  const nodes = blockNodes(inst);
  cleanupInstance(inst);
  for (const node of nodes) removeNode(node);
}

function reconcileChildren(
  container: Node,
  startMarker: Comment | undefined,
  endRef: Node | null,
  oldKids: Instance[],
  vnodes: VNode[],
  inSvg: boolean,
  parent: Instance | null,
): Instance[] {
  const used = new Set<Instance>();
  const matched: (Instance | undefined)[] = vnodes.map(() => undefined);
  for (let i = 0; i < vnodes.length; i += 1) {
    const vnode = vnodes[i]!;
    if (vnode.key === null) continue;
    const found = oldKids.find((kid) => !used.has(kid) && kid.vnode.key === vnode.key && canReuse(kid, vnode));
    if (found) {
      matched[i] = found;
      used.add(found);
    }
  }
  for (let i = 0; i < vnodes.length; i += 1) {
    if (matched[i]) continue;
    const vnode = vnodes[i]!;
    const candidate = oldKids[i];
    if (candidate && !used.has(candidate) && candidate.vnode.key === null && canReuse(candidate, vnode)) {
      matched[i] = candidate;
      used.add(candidate);
      continue;
    }
    const found = oldKids.find((kid) => !used.has(kid) && kid.vnode.key === null && canReuse(kid, vnode));
    if (found) {
      matched[i] = found;
      used.add(found);
    }
  }
  const next: Instance[] = [];
  for (let i = 0; i < vnodes.length; i += 1) {
    const vnode = vnodes[i]!;
    const old = matched[i];
    if (old) {
      updateInstance(old, vnode);
      next.push(old);
    } else {
      next.push(createInstance(vnode, container, endRef, parent, inSvg));
    }
  }
  for (const kid of oldKids) {
    if (!used.has(kid)) unmountInstance(kid);
  }
  if (startMarker) {
    let cursor: Node = startMarker;
    for (const child of next) {
      for (const node of blockNodes(child)) {
        container.insertBefore(node, cursor.nextSibling);
        cursor = node;
      }
    }
    if (endRef && endRef.parentNode === container) container.insertBefore(endRef, cursor.nextSibling);
  }
  return next;
}

function renderComponent(inst: Instance): void {
  const prevInst = currentInstance;
  const prevHook = hookIndex;
  currentInstance = inst;
  hookIndex = 0;
  let output: unknown;
  try {
    const fn = inst.vnode.type as (props: Props) => unknown;
    output = fn(inst.vnode.props);
  } finally {
    currentInstance = prevInst;
    hookIndex = prevHook;
  }
  const nextVNode = singleVNode(output);
  if (inst.child && canReuse(inst.child, nextVNode)) {
    updateInstance(inst.child, nextVNode);
  } else {
    if (inst.child) unmountInstance(inst.child);
    inst.child = createInstance(nextVNode, inst.container, inst.anchor, inst, inst.inSvg);
  }
  placeBlock(inst.container, inst.child, inst.anchor);
}

function updateInstance(inst: Instance, vnode: VNode): void {
  const prevProps = inst.vnode.props;
  inst.vnode = vnode;
  inst.currentProps = vnode.props;
  switch (inst.kind) {
    case 'text': {
      if (inst.textNode) inst.textNode.textContent = toText(vnode.props.text);
      return;
    }
    case 'empty':
      return;
    case 'host': {
      const inSvg = inst.inSvg;
      const hasDanger = 'dangerouslySetInnerHTML' in vnode.props;
      patchProps(inst, prevProps, vnode.props, inSvg);
      if (!hasDanger) {
        inst.children = reconcileChildren(inst.el!, inst.elStart, null, inst.children, childArray(vnode.props.children), inSvg && vnode.type !== 'foreignObject', inst);
      }
      return;
    }
    case 'component':
      renderComponent(inst);
      return;
    case 'fragment':
    case 'provider': {
      const kids = childArray(vnode.props.children);
      inst.children = reconcileChildren(inst.container, inst.startMarker, inst.anchor, inst.children, kids, inst.inSvg, inst);
      return;
    }
  }
}

function createInstance(vnode: VNode, container: Node, before: Node | null, parent: Instance | null, inSvg: boolean): Instance {
  const doc = container.ownerDocument!;
  const anchor = doc.createComment('');
  container.insertBefore(anchor, before);
  const inst: Instance = {
    kind: vnode.kind,
    vnode,
    container,
    parent,
    inSvg,
    mounted: true,
    anchor,
    children: [],
    hooks: [],
    listeners: new Map(),
    currentProps: vnode.props,
  };
  switch (vnode.kind) {
    case 'empty':
      return inst;
    case 'text': {
      inst.textNode = doc.createTextNode(toText(vnode.props.text));
      container.insertBefore(inst.textNode, anchor);
      return inst;
    }
    case 'host': {
      const tag = String(vnode.type);
      const svg = inSvg || tag === 'svg';
      inst.inSvg = svg;
      const el = svg ? doc.createElementNS(SVG_NS, tag) : doc.createElementNS(XHTML_NS, tag);
      inst.el = el;
      container.insertBefore(el, anchor);
      inst.elStart = doc.createComment('');
      el.appendChild(inst.elStart);
      patchProps(inst, {}, vnode.props, svg);
      if (!('dangerouslySetInnerHTML' in vnode.props)) {
        const childInSvg = svg && tag !== 'foreignObject';
        inst.children = reconcileChildren(el, inst.elStart, null, [], childArray(vnode.props.children), childInSvg, inst);
      }
      return inst;
    }
    case 'component': {
      renderComponent(inst);
      return inst;
    }
    case 'fragment':
    case 'provider': {
      inst.startMarker = doc.createComment('');
      container.insertBefore(inst.startMarker, anchor);
      inst.children = reconcileChildren(container, inst.startMarker, anchor, [], childArray(vnode.props.children), inSvg, inst);
      placeBlock(container, inst, anchor);
      return inst;
    }
  }
}

function flushWork(): void {
  if (flushing) return;
  flushing = true;
  try {
    for (let pass = 0; pass < 60; pass += 1) {
      let progressed = false;
      while (dirtyInstances.length) {
        const inst = dirtyInstances.shift()!;
        dirtySet.delete(inst);
        if (!inst.mounted) continue;
        progressed = true;
        if (inst.kind === 'component' || inst.kind === 'fragment' || inst.kind === 'provider') {
          updateInstance(inst, inst.vnode);
        }
      }
      runPendingEffects();
      if (!progressed && !dirtyInstances.length && !pendingEffects.length) break;
    }
  } finally {
    flushing = false;
  }
}

export interface MountedTree {
  update(vnode: VNode): void;
  unmount(): void;
}

export function mountVNode(container: Element, vnode: VNode): MountedTree {
  const doc = container.ownerDocument;
  const anchor = doc.createComment('root');
  container.appendChild(anchor);
  const rootHolder: { current: Instance | null } = { current: null };
  const renderRoot = (nextVNode: VNode): void => {
    const prevInst = currentInstance;
    currentInstance = null;
    try {
      if (rootHolder.current && canReuse(rootHolder.current, nextVNode)) {
        updateInstance(rootHolder.current, nextVNode);
      } else {
        if (rootHolder.current) unmountInstance(rootHolder.current);
        rootHolder.current = createInstance(nextVNode, container, anchor, null, container.namespaceURI === SVG_NS);
      }
      runPendingEffects();
      flushWork();
      if (rootHolder.current) placeBlock(container, rootHolder.current, anchor);
    } finally {
      currentInstance = prevInst;
    }
  };
  renderRoot(vnode);
  mountedRoots += 1;
  let disposed = false;
  const dispose = (): void => {
    if (disposed) return;
    disposed = true;
    if (rootHolder.current) unmountInstance(rootHolder.current);
    rootHolder.current = null;
    removeNode(anchor);
    mountedRoots = Math.max(0, mountedRoots - 1);
  };
  rootCleanups.add(dispose);
  return {
    update(nextVNode: VNode): void {
      if (!disposed) renderRoot(nextVNode);
    },
    unmount(): void {
      rootCleanups.delete(dispose);
      dispose();
    },
  };
}

export function unmountAllRoots(): void {
  for (const cleanup of Array.from(rootCleanups)) cleanup();
  rootCleanups.clear();
}

export type { Ref };
