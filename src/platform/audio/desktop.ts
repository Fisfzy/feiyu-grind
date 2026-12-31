import { createDesktopStoragePaths } from '../../contracts/paths';
import { VoiceSuite, type VoiceSuiteOptions } from '../../core/voice/suite';
import { FileAudioCache } from './cache';
import { NodeGptSovitsProcessLauncher, type ProcessLauncherOptions } from './process';
import {
  canRecordWithMediaRecorder,
  createMediaEarMic,
  type MediaRecorderBaseOptions,
  openMediaCapture,
  toSpeechWav,
} from './recorder';

export interface DesktopVoiceSuiteOptions extends Omit<VoiceSuiteOptions, 'openCapture' | 'openMic' | 'canRecord' | 'toWav' | 'launcher' | 'diskCacheFactory'> {
  readonly media?: MediaRecorderBaseOptions | undefined;
  readonly process?: ProcessLauncherOptions | undefined;
  readonly enableDiskCache?: boolean | undefined;
}

/** Plug-and-play desktop voice suite for plugin composition roots (T42). */
export class DesktopVoiceSuite extends VoiceSuite {
  readonly processLauncher: NodeGptSovitsProcessLauncher;

  constructor(options: DesktopVoiceSuiteOptions) {
    const processLauncher = new NodeGptSovitsProcessLauncher(options.process);
    const storagePaths = createDesktopStoragePaths(options.appSupportDir, options.customStorageDir);
    const media = options.media ?? {};
    super({
      ...options,
      launcher: processLauncher,
      openCapture: (captureOptions) =>
        openMediaCapture({
          ...media,
          ...captureOptions,
          ...(options.media?.getUserMedia ? { getUserMedia: options.media.getUserMedia } : {}),
          ...(options.media?.createRecorder ? { createRecorder: options.media.createRecorder } : {}),
          ...(options.media?.conversion ? { conversion: options.media.conversion } : {}),
        }),
      openMic: createMediaEarMic(media),
      canRecord: canRecordWithMediaRecorder,
      toWav: (bytes) => toSpeechWav(bytes, media.conversion),
      diskCacheFactory: () => new FileAudioCache({ dir: storagePaths.ttsCacheDir, vaultBaseDir: options.vaultBaseDir }),
      ...(options.enableDiskCache !== undefined ? { cache: options.enableDiskCache ? new FileAudioCache({ dir: storagePaths.ttsCacheDir, vaultBaseDir: options.vaultBaseDir }) : undefined } : {}),
    });
    this.processLauncher = processLauncher;
  }

  override dispose(): void {
    super.dispose();
    this.processLauncher.dispose();
  }
}
