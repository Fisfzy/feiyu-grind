import type { VoiceDomainController } from '../../contracts/controllerDomains';
import { GrindError } from '../../contracts/errors';
import type { CourseId } from '../../contracts/ids';
import { MAX_AUDIO } from './audio';
import type { Dictation, HearWay } from './dictate';
import { HearError } from './errors';
import type { VoiceSecrets } from './keys';

/** Opaque handle for an active MediaRecorder session owned by the platform layer. */
export interface CaptureHandle {
  /** Stops recording and immediately releases mic tracks; resolves with in-memory encoded audio bytes. */
  stop(): Promise<Uint8Array>;
  cancel(): Promise<void> | void;
}

export type OpenCapture = (options: {
  readonly maxSeconds: number;
  readonly signal?: AbortSignal;
  readonly onAutoStop?: (() => void) | undefined;
}) => Promise<CaptureHandle>;

interface ActiveRecording {
  readonly recordingId: string;
  readonly courseId: CourseId;
  readonly lessonId: string | undefined;
  readonly capture: CaptureHandle;
  readonly abort: AbortController;
  readonly unlinkExternal?: () => void;
  stopPromise?: Promise<{ readonly text: string }>;
  cancelled: boolean;
}

export interface VoiceRecordingControllerOptions {
  readonly openCapture: OpenCapture;
  /** Converts encoded MediaRecorder bytes into 16 kHz mono 16-bit WAV in memory. */
  readonly toWav?: ((bytes: Uint8Array) => Promise<Uint8Array>) | undefined;
  readonly dictation: Dictation;
  readonly preferredWay?: (() => HearWay | undefined) | undefined;
  readonly onAutoStopResult?: ((recordingId: string, result: { readonly text: string } | { readonly error: string }) => void) | undefined;
  readonly idFactory?: (() => string) | undefined;
}

/** Implements the shared `VoiceDomainController` contract. Voice audio is never persisted (`audioPath` is omitted). */
export class VoiceRecordingController implements VoiceDomainController {
  private readonly sessions = new Map<string, ActiveRecording>();
  private disposed = false;

  constructor(private readonly options: VoiceRecordingControllerOptions) {}

  get activeCount(): number {
    return this.sessions.size;
  }

  async startRecording(courseId: CourseId, lessonId?: string, signal?: AbortSignal): Promise<{ readonly recordingId: string }> {
    if (this.disposed || signal?.aborted) throw new GrindError('cancelled', '录音已取消');
    for (const other of [...this.sessions.values()]) {
      await this.cancelRecording(other.recordingId).catch(() => undefined);
    }
    const recordingId = this.options.idFactory ? this.options.idFactory() : `rec-${Math.random().toString(16).slice(2, 12)}`;
    const abort = new AbortController();
    const onOuterAbort = (): void => {
      void this.cancelRecording(recordingId).catch(() => undefined);
    };
    signal?.addEventListener('abort', onOuterAbort, { once: true });
    try {
      const capture = await this.options.openCapture({
        maxSeconds: 120,
        signal: abort.signal,
        onAutoStop: () => {
          const record = this.sessions.get(recordingId);
          if (!record || record.stopPromise) return;
          const p = this.#stopFlow(record);
          record.stopPromise = p;
          void p.then(
            (value) => this.options.onAutoStopResult?.(recordingId, value),
            (error: unknown) => this.options.onAutoStopResult?.(recordingId, { error: error instanceof Error ? error.message : 'failed' }),
          );
        },
      });
      if (this.disposed || abort.signal.aborted || signal?.aborted) {
        await capture.cancel();
        throw new GrindError('cancelled', '录音已取消');
      }
      const record: ActiveRecording = {
        recordingId,
        courseId,
        lessonId,
        capture,
        abort,
        cancelled: false,
        ...(signal ? { unlinkExternal: () => signal.removeEventListener('abort', onOuterAbort) } : {}),
      };
      this.sessions.set(recordingId, record);
      return { recordingId };
    } catch (error) {
      signal?.removeEventListener('abort', onOuterAbort);
      if (GrindError.is(error)) throw error;
      throw mapMicOpenError(error);
    }
  }

  stopRecording(recordingId: string, signal?: AbortSignal): Promise<{ readonly text: string }> {
    const record = this.sessions.get(recordingId);
    if (!record) return Promise.reject(new GrindError('not_found', '录音不存在或已结束'));
    if (signal?.aborted || record.cancelled) {
      void this.cancelRecording(recordingId).catch(() => undefined);
      return Promise.reject(new GrindError('cancelled', '录音已取消'));
    }
    if (!record.stopPromise) record.stopPromise = this.#stopFlow(record);
    if (!signal) return record.stopPromise;
    return new Promise((resolve, reject) => {
      const onAbort = (): void => {
        reject(new GrindError('cancelled', '转写等待已取消'));
      };
      signal.addEventListener('abort', onAbort, { once: true });
      record.stopPromise!.then(
        (value) => {
          signal.removeEventListener('abort', onAbort);
          resolve(value);
        },
        (error: unknown) => {
          signal.removeEventListener('abort', onAbort);
          reject(error instanceof Error ? error : new GrindError('internal', '转写失败'));
        },
      );
    });
  }

  async cancelRecording(recordingId: string): Promise<void> {
    const record = this.sessions.get(recordingId);
    if (!record) return;
    record.cancelled = true;
    this.sessions.delete(recordingId);
    record.unlinkExternal?.();
    record.abort.abort();
    if (record.stopPromise) record.stopPromise.catch(() => undefined);
    await record.capture.cancel();
  }

  async dispose(): Promise<void> {
    if (this.disposed) return;
    this.disposed = true;
    const ids = [...this.sessions.keys()];
    await Promise.all(ids.map((id) => this.cancelRecording(id).catch(() => undefined)));
    this.sessions.clear();
  }

  async #stopFlow(record: ActiveRecording): Promise<{ readonly text: string }> {
    try {
      const raw = await record.capture.stop();
      record.unlinkExternal?.();
      if (record.cancelled || record.abort.signal.aborted || this.disposed) throw new GrindError('cancelled', '录音已取消');
      const wav = this.options.toWav ? await this.options.toWav(raw) : raw;
      if (record.cancelled || this.disposed) throw new GrindError('cancelled', '录音已取消');
      if (wav.byteLength > MAX_AUDIO) throw new GrindError('validation', '录音超过 120 秒，请分段复述后再试');
      const explicitWay = this.options.preferredWay?.();
      const { ways } = await this.options.dictation.ways();
      const way: HearWay | undefined = explicitWay ?? ways[0];
      if (!way || !ways.includes(way)) {
        throw new GrindError('unsupported_capability', '当前没有可用的语音识别路径，请改用文字输入');
      }
      // Never switch local -> cloud after choosing a route: privacy mode stays exact.
      const text = await this.options.dictation.text(wav, way, 'zh', record.abort.signal);
      if (record.cancelled || record.abort.signal.aborted || this.disposed) throw new GrindError('cancelled', '录音已取消');
      return { text };
    } catch (error) {
      throw toGrindVoiceError(error);
    } finally {
      if (this.sessions.get(record.recordingId) === record) {
        this.sessions.delete(record.recordingId);
        record.unlinkExternal?.();
      }
    }
  }
}

function mapMicOpenError(error: unknown): GrindError {
  const name = (error as { name?: unknown } | null)?.name;
  if (name === 'NotAllowedError' || name === 'SecurityError') return new GrindError('permission_denied', '未获得麦克风权限，请在系统设置中允许麦克风后重试，或改用文字输入');
  if (name === 'NotFoundError' || name === 'NotReadableError' || name === 'OverconstrainedError') {
    return new GrindError('service_unavailable', '找不到可用的麦克风设备，请改用文字输入');
  }
  return new GrindError('internal', error instanceof Error ? error.message : '无法打开麦克风');
}

function toGrindVoiceError(error: unknown): GrindError {
  if (GrindError.is(error)) return error;
  if (error instanceof HearError) {
    switch (error.code) {
      case 'no-account':
        return new GrindError('unauthorized', '未在 SecretStorage 配置 DeepSeek API Key');
      case 'no-balance':
        return new GrindError('service_unavailable', 'DeepSeek 余额不足，请充值或改用本机识别/文字输入');
      case 'denied':
        return new GrindError('permission_denied', '没有麦克风权限，请改用文字输入');
      case 'cancelled':
        return new GrindError('cancelled', '语音识别已取消');
      case 'timeout':
        return new GrindError('timeout', '语音识别超时，请重试或改用文字输入');
      case 'bad-audio':
      case 'too-long':
        return new GrindError('validation', '录音格式或时长不符合要求');
      case 'unprepared':
        return new GrindError('unsupported_capability', '本机语音识别模型尚未准备好（不会自动上传云端）');
      default:
        return new GrindError('service_unavailable', '语音识别暂时不可用，请重试或改用文字输入');
    }
  }
  return new GrindError('internal', '录音处理失败');
}

export function hasDeepSeekAsrKey(secrets: VoiceSecrets): boolean {
  return secrets.hasDeepSeekKey();
}
