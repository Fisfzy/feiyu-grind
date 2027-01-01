export type { MountedTree } from './engine';
export {
  activeRootCount,
  createContext,
  createElement,
  flushSync,
  Fragment,
  mountVNode,
  settle,
  unmountAllRoots,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from './engine';
export type { ComponentType, Context, Ref, VNode } from './types';

export type ReactNode = unknown;
export type PropsWithChildren<P = unknown> = P & { children?: unknown };
export type ComponentProps<T> = T extends (props: infer P) => unknown ? P : Record<string, unknown>;
export type PointerEvent<T = Element> = globalThis.PointerEvent & { currentTarget: T };
export type KeyboardEvent<T = Element> = globalThis.KeyboardEvent & { currentTarget: T };
