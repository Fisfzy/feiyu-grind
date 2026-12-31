import type { Dictation, HearLack } from './dictate';

export type EarKind = 'local' | 'cloud';
export type EarTrouble = 'no-mic' | 'denied' | 'no-account' | 'no-balance' | 'busy' | 'timeout' | 'failed' | 'unprepared';

export interface EarHooks {
  readonly onLevel: (level: number, speaking: boolean) => void;
  readonly onText: (text: string, tag: number) => void;
  readonly onPending: (count: number) => void;
  readonly onTrouble: (trouble: EarTrouble) => void;
}

export interface Hearing {
  mark(tag: number): void;
  /** Releases the microphone immediately and resolves once queued transcriptions settle. */
  stop(): Promise<void>;
  retry(): void;
  drop(): void;
}

export interface Ear {
  readonly kind: EarKind;
  open(tag: number, hooks: EarHooks): Promise<Hearing>;
}

export class EarError extends Error {
  constructor(readonly trouble: EarTrouble) {
    super(trouble);
    this.name = 'EarError';
  }
}

export interface EarOffer {
  readonly ears: readonly Ear[];
  readonly lack?: 'no-account' | 'unprepared' | 'no-mic' | 'unknown';
}

/** A single recorded utterance segment: encoded bytes plus target sample rate for conversion. */
export interface Clip {
  readonly bytes: Uint8Array;
  readonly rate: number;
  readonly tag: number;
}

export interface Mic {
  mark(tag: number): void;
  stop(): void | Promise<void>;
  drop(): void;
}

export interface OpenMicHooks {
  readonly onLevel: (level: number, speaking: boolean) => void;
  readonly onClip: (clip: Clip) => void;
  readonly onLost: () => void;
}

export type OpenMic = (tag: number, hooks: OpenMicHooks) => Promise<Mic>;

export type ClipTranscriber = (clip: Clip, signal: AbortSignal) => Promise<string>;

/** Transcribes segments strictly in capture order, keeping failed audio in memory so `retry` works. */
export function micEar(kind: EarKind, turn: ClipTranscriber, listen: OpenMic): Ear {
  return {
    kind,
    async open(tag: number, hooks: EarHooks): Promise<Hearing> {
      const waiting: Clip[] = [];
      const gone = new AbortController();
      let busy = false;
      let stuck = false;
      let ended: (() => void)[] = [];
      const settle = (): void => {
        if (waiting.length === 0 || stuck || gone.signal.aborted) {
          const done = ended;
          ended = [];
          for (const cb of done) cb();
        }
      };
      const work = async (): Promise<void> => {
        if (busy) return;
        busy = true;
        stuck = false;
        while (waiting.length > 0 && !gone.signal.aborted) {
          const clip = waiting[0]!;
          try {
            const text = await turn(clip, gone.signal);
            if (gone.signal.aborted) break;
            waiting.shift();
            hooks.onText(text, clip.tag);
            hooks.onPending(waiting.length);
          } catch (error) {
            if (gone.signal.aborted) break;
            stuck = true;
            hooks.onTrouble(error instanceof EarError ? error.trouble : 'failed');
            break;
          }
        }
        busy = false;
        settle();
      };
      const mic: Mic = await listen(tag, {
        onLevel: hooks.onLevel,
        onClip: (clip) => {
          if (gone.signal.aborted) return;
          waiting.push(clip);
          hooks.onPending(waiting.length);
          if (!stuck) void work();
        },
        onLost: () => hooks.onTrouble('no-mic'),
      });
      return {
        mark: (next) => {
          if (!gone.signal.aborted) mic.mark(next);
        },
        stop: () => {
          const closed = gone.signal.aborted ? Promise.resolve() : Promise.resolve(mic.stop());
          hooks.onLevel(0, false);
          return closed.then(() => {
            if (waiting.length === 0 || stuck) return;
            return new Promise<void>((done) => {
              ended.push(done);
              if (!busy) void work();
            });
          });
        },
        retry: () => {
          if (!gone.signal.aborted) void work();
        },
        drop: () => {
          gone.abort();
          mic.drop();
          waiting.length = 0;
          hooks.onPending(0);
          hooks.onLevel(0, false);
          settle();
        },
      };
    },
  };
}

export function earsFromDictation(
  dictation: Dictation,
  openMic: OpenMic,
  language: string,
  options: { readonly canRecord?: boolean; readonly toWav?: (bytes: Uint8Array) => Promise<Uint8Array> | Uint8Array } = {},
): Promise<EarOffer> {
  if (options.canRecord === false) return Promise.resolve({ ears: [], lack: 'no-mic' });
  return dictation.ways().then(async ({ ways, lack }) => {
    const ears = ways.map((way) =>
      micEar(
        way,
        async (clip, signal) => {
          try {
            const wav = options.toWav ? await options.toWav(clip.bytes) : clip.bytes;
            return await dictation.text(wav, way, language, signal);
          } catch (error) {
            const code = (error as { code?: string }).code;
            if (code === 'no-account' || code === 'no-balance' || code === 'busy' || code === 'timeout') throw new EarError(code);
            if (code === 'cancelled') throw new EarError('failed');
            if (code === 'unprepared') throw new EarError('unprepared');
            throw new EarError('failed');
          }
        },
        openMic,
      ),
    );
    return { ears, ...(ears.length === 0 ? { lack: mapLack(lack) } : {}) };
  }).catch(() => ({ ears: [], lack: 'unknown' }));
}

function mapLack(lack: HearLack | undefined): 'no-account' | 'unprepared' | 'unknown' {
  if (lack === 'no-account' || lack === 'unprepared') return lack;
  return 'unknown';
}
