/** Contextual event and component types for the compiled native JSX calls. */
import type { ComponentType, Ref, VNode } from '@/labs/runtime';
import { useMemo, useRef as ref, useState as state } from '@/labs/runtime';
import { jsx as element } from '@/labs/runtime/jsx-runtime';

export type { ComponentType, KeyboardEvent, PointerEvent, ReactNode } from '@/labs/runtime';
export { Fragment, useEffect, useId, useLayoutEffect, useMemo, useSyncExternalStore } from '@/labs/runtime';

export type CSSProperties = Record<string, string | number | undefined>;
export type RefObject<T> = { current: T };
export type FormEvent<T> = Event & { currentTarget: T };
type EventOn<E, T> = E & { currentTarget: T; target: T };
type EventHandler<E, T> = ((event: EventOn<E, T>) => void) | undefined;
interface Props<T> extends Record<string, unknown> {
  ref?: Ref<T> | undefined;
  onChange?: EventHandler<Event, T>;
  onInput?: EventHandler<Event, T>;
  onBlur?: EventHandler<FocusEvent, T>;
  onFocus?: EventHandler<FocusEvent, T>;
  onClick?: EventHandler<MouseEvent, T>;
  onKeyDown?: EventHandler<KeyboardEvent, T>;
  onPointerDown?: EventHandler<PointerEvent, T>;
  onPointerUp?: EventHandler<PointerEvent, T>;
  onPointerMove?: EventHandler<PointerEvent, T>;
  onPointerCancel?: EventHandler<PointerEvent, T>;
  onPointerLeave?: EventHandler<PointerEvent, T>;
  onLostPointerCapture?: EventHandler<PointerEvent, T>;
}
export type SVGProps<T> = Props<T>;
type Tags = HTMLElementTagNameMap & Omit<SVGElementTagNameMap, keyof HTMLElementTagNameMap>;
interface Draw {
  <K extends keyof Tags>(tag: K, props: Props<Tags[K]>, key?: unknown): VNode;
  <P>(component: ComponentType<P>, props: NoInfer<P>, key?: unknown): VNode;
  (fragment: symbol, props: { children?: unknown }, key?: unknown): VNode;
}
export const jsx: Draw = element;
export const jsxs = jsx;

type State<T> = ReturnType<typeof state<T>>;
interface StateHook {
  <T>(initial: T | (() => T)): State<T>;
  <T>(): State<T | undefined>;
}
export const useState: StateHook = state as StateHook;

interface RefHook {
  <T>(initial: T): RefObject<T>;
  <T>(initial: T | null): RefObject<T | null>;
  <T>(): RefObject<T | undefined>;
}
export const useRef: RefHook = ref as RefHook;

export function useCallback<T>(callback: T, dependencies: readonly unknown[]): T {
  return useMemo(() => callback, dependencies);
}
export function memo<T>(view: T): T {
  return view;
}
