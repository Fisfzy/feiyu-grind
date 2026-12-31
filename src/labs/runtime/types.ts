export type Key = string | number | null;

export interface Context<T> {
  readonly _default: T;
  Provider: ContextProviderType<T>;
}

export interface ContextProviderProps<T> {
  value: T;
  children?: unknown;
}

export type ContextProviderType<T> = ((props: ContextProviderProps<T>) => unknown) & {
  __context: Context<T>;
};

export type ComponentType<P = Record<string, unknown>> = (props: P) => unknown;

export type Ref<T> = { current: T | null } | ((value: T | null) => void);


export interface VNode {
  readonly $v: true;
  readonly kind: 'host' | 'component' | 'fragment' | 'provider' | 'text' | 'empty';
  readonly type?: unknown;
  readonly props: Record<string, unknown>;
  readonly key: string | null;
}

export type HookCell = Record<string, unknown>;
