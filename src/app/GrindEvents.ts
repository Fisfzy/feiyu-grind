import type {
  EventSubscription,
  GrindEventBus as IGrindEventBus,
  GrindEventListener,
  GrindEventMap,
  GrindEventName,
} from '../contracts/events';
import type { Logger } from '../contracts/logger';

interface ListenerEntry {
  readonly call: (payload: unknown) => void;
  readonly once: boolean;
}

export class GrindEventBus implements IGrindEventBus {
  private readonly listeners = new Map<GrindEventName, Set<ListenerEntry>>();

  constructor(private readonly logger?: Logger) {}

  on<K extends GrindEventName>(event: K, listener: GrindEventListener<K>): EventSubscription {
    return this.add(event, listener as (payload: unknown) => void, false);
  }

  subscribe<K extends GrindEventName>(event: K, listener: GrindEventListener<K>): () => void {
    const sub = this.on(event, listener);
    return () => sub.unsubscribe();
  }

  once<K extends GrindEventName>(event: K, listener: GrindEventListener<K>): EventSubscription {
    return this.add(event, listener as (payload: unknown) => void, true);
  }

  off<K extends GrindEventName>(event: K, listener: GrindEventListener<K>): void {
    const bucket = this.listeners.get(event);
    if (!bucket) return;
    for (const entry of bucket) {
      if (entry.call === (listener as unknown as (payload: unknown) => void)) bucket.delete(entry);
    }
    if (bucket.size === 0) this.listeners.delete(event);
  }

  emit<K extends GrindEventName>(event: K, payload: GrindEventMap[K]): void {
    const bucket = this.listeners.get(event);
    if (!bucket) return;
    for (const entry of [...bucket]) {
      if (!bucket.has(entry)) continue;
      if (entry.once) bucket.delete(entry);
      try {
        entry.call(payload);
      } catch (error) {
        this.logger?.error(`Event listener failed for ${event}`, {
          error: error instanceof Error ? error.message : String(error),
        });
      }
    }
    if (bucket.size === 0) this.listeners.delete(event);
  }

  clear(): void {
    this.listeners.clear();
  }

  listenerCount(event?: GrindEventName): number {
    if (event !== undefined) return this.listeners.get(event)?.size ?? 0;
    let total = 0;
    for (const bucket of this.listeners.values()) total += bucket.size;
    return total;
  }

  private add(event: GrindEventName, call: (payload: unknown) => void, once: boolean): EventSubscription {
    let bucket = this.listeners.get(event);
    if (!bucket) {
      bucket = new Set();
      this.listeners.set(event, bucket);
    }
    const target = bucket;
    const entry: ListenerEntry = { call, once };
    target.add(entry);
    let active = true;
    return {
      unsubscribe: () => {
        if (!active) return;
        active = false;
        target.delete(entry);
        if (target.size === 0) this.listeners.delete(event);
      },
    };
  }
}
