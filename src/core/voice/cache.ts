export interface AudioClip {
  readonly audio: Uint8Array;
  readonly contentType: string;
}

export interface AudioCacheLike {
  get(key: string): Promise<AudioClip | undefined> | AudioClip | undefined;
  put(key: string, clip: AudioClip): Promise<void> | void;
  clear?(): Promise<void> | void;
  dispose?(): Promise<void> | void;
}

/** Default cache lives in memory only: synthesized speech never touches disk unless a disk cache is explicitly attached. */
export class MemoryAudioCache implements AudioCacheLike {
  private readonly entries = new Map<string, { clip: AudioClip; bytes: number }>();
  private total = 0;

  constructor(private readonly maxBytes = 64 * 1024 * 1024) {}

  get sizeBytes(): number {
    return this.total;
  }

  get count(): number {
    return this.entries.size;
  }

  get(key: string): AudioClip | undefined {
    const found = this.entries.get(key);
    if (!found) return undefined;
    this.entries.delete(key);
    this.entries.set(key, found);
    return found.clip;
  }

  put(key: string, clip: AudioClip): void {
    if (clip.audio.byteLength === 0 || clip.audio.byteLength > this.maxBytes) return;
    const old = this.entries.get(key);
    if (old) {
      this.entries.delete(key);
      this.total -= old.bytes;
    }
    this.entries.set(key, { clip: { audio: new Uint8Array(clip.audio), contentType: clip.contentType }, bytes: clip.audio.byteLength });
    this.total += clip.audio.byteLength;
    for (const [oldestKey, oldest] of this.entries) {
      if (this.total <= this.maxBytes) break;
      this.entries.delete(oldestKey);
      this.total -= oldest.bytes;
    }
  }

  clear(): void {
    this.entries.clear();
    this.total = 0;
  }

  dispose(): void {
    this.clear();
  }
}
