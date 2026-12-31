import { GrindError } from '../../contracts/errors';

export function assertNotAborted(signal?: AbortSignal): void {
  if (signal?.aborted) {
    throw new GrindError('cancelled', '操作已取消');
  }
}

export class KeyedWriteQueue {
  private readonly tails = new Map<string, Promise<void>>();
  private readonly running = new Set<string>();

  run<T>(key: string, task: () => Promise<T> | T, signal?: AbortSignal): Promise<T> {
    const previous = this.tails.get(key) ?? Promise.resolve();
    const start = async (): Promise<T> => {
      assertNotAborted(signal);
      this.running.add(key);
      try {
        return await task();
      } finally {
        this.running.delete(key);
      }
    };
    const result = previous.then(start, start);
    const settled = result.then(
      () => undefined,
      () => undefined,
    );
    this.tails.set(key, settled);
    void settled.then(() => {
      if (this.tails.get(key) === settled) this.tails.delete(key);
    });
    return result;
  }

  pendingCount(key?: string): number {
    if (key !== undefined) return this.tails.has(key) || this.running.has(key) ? 1 : 0;
    return this.tails.size;
  }

  async onIdle(): Promise<void> {
    while (this.tails.size > 0) {
      await Promise.all([...this.tails.values()]);
    }
  }
}

export class SerialWriteQueue {
  private readonly queue = new KeyedWriteQueue();

  run<T>(task: () => Promise<T> | T, signal?: AbortSignal): Promise<T> {
    return this.queue.run('default', task, signal);
  }

  onIdle(): Promise<void> {
    return this.queue.onIdle();
  }
}
