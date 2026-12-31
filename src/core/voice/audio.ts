import type { OpenAiAudioFormat } from '../model/tts-types';
import { SpeechError } from './errors';

export const PCM_RATE = 16_000;
export const MAX_SECONDS = 120;
export const MAX_AUDIO = 44 + PCM_RATE * 2 * MAX_SECONDS;

export const MIME_BY_FORMAT: Record<OpenAiAudioFormat, string> = {
  wav: 'audio/wav',
  mp3: 'audio/mpeg',
  opus: 'audio/ogg',
  aac: 'audio/aac',
  flac: 'audio/flac',
};

export const EXT_BY_MIME: Readonly<Record<string, string>> = {
  'audio/wav': 'wav',
  'audio/x-wav': 'wav',
  'audio/wave': 'wav',
  'audio/mpeg': 'mp3',
  'audio/mp3': 'mp3',
  'audio/ogg': 'ogg',
  'audio/aac': 'aac',
  'audio/flac': 'flac',
};

/** Patches streaming WAV placeholder lengths (RIFF size and data chunk size) to the received byte count. */
export function fixLength(input: Uint8Array): Uint8Array {
  const wav = new Uint8Array(input);
  if (wav.length < 44 || ascii(wav, 0, 4) !== 'RIFF' || ascii(wav, 8, 12) !== 'WAVE') {
    throw new SpeechError('failed', 'invalid WAV header');
  }
  const view = new DataView(wav.buffer, wav.byteOffset, wav.byteLength);
  let at = 12;
  let dataAt = -1;
  while (at + 8 <= wav.length) {
    if (ascii(wav, at, at + 4) === 'data') {
      dataAt = at;
      break;
    }
    const size = view.getUint32(at + 4, true);
    at += 8 + size + (size % 2);
  }
  if (dataAt < 0 || dataAt + 8 > wav.length) throw new SpeechError('failed', 'WAV data chunk missing');
  view.setUint32(4, wav.length - 8, true);
  view.setUint32(dataAt + 4, wav.length - dataAt - 8, true);
  return wav;
}

function ascii(bytes: Uint8Array, from: number, to: number): string {
  let out = '';
  for (let i = from; i < to; i += 1) out += String.fromCharCode(bytes[i]!);
  return out;
}

/** Accepts only 16 kHz mono 16-bit PCM WAV up to 120 seconds. */
export function isSpeechWav(wav: Uint8Array): boolean {
  if (wav.length <= 44 || wav.length > MAX_AUDIO || wav.length % 2 !== 0) return false;
  if (ascii(wav, 0, 4) !== 'RIFF' || ascii(wav, 8, 16) !== 'WAVEfmt ' || ascii(wav, 36, 40) !== 'data') return false;
  const view = new DataView(wav.buffer, wav.byteOffset, wav.byteLength);
  return (
    view.getUint16(20, true) === 1 &&
    view.getUint16(22, true) === 1 &&
    view.getUint32(24, true) === PCM_RATE &&
    view.getUint16(34, true) === 16 &&
    view.getUint32(40, true) === wav.length - 44
  );
}

export function encodePcm16Wav(samples: Float32Array, rate = PCM_RATE): Uint8Array {
  const bytes = new Uint8Array(44 + samples.length * 2);
  const view = new DataView(bytes.buffer);
  const word = (at: number, text: string): void => {
    for (let i = 0; i < text.length; i += 1) bytes[at + i] = text.charCodeAt(i);
  };
  word(0, 'RIFF');
  view.setUint32(4, bytes.length - 8, true);
  word(8, 'WAVEfmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, rate, true);
  view.setUint32(28, rate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  word(36, 'data');
  view.setUint32(40, samples.length * 2, true);
  for (let i = 0; i < samples.length; i += 1) {
    const one = Math.max(-1, Math.min(1, samples[i]!));
    view.setInt16(44 + i * 2, Math.round(one * (one < 0 ? 32768 : 32767)), true);
  }
  return bytes;
}

/** Downmixes channels to mono and linearly resamples to `targetRate` (pure TS, no AudioContext needed). */
export function mixAndResample(channels: readonly Float32Array[], sampleRate: number, targetRate = PCM_RATE): Float32Array {
  if (!Number.isFinite(sampleRate) || sampleRate <= 0) throw new SpeechError('failed', 'bad sample rate');
  const length = channels[0]?.length ?? 0;
  if (length === 0 || channels.length === 0) return new Float32Array(0);
  const mono = new Float32Array(length);
  for (const ch of channels) {
    for (let i = 0; i < length; i += 1) mono[i] = (mono[i] ?? 0) + (ch[i] ?? 0) / channels.length;
  }
  if (sampleRate === targetRate) return mono;
  const outLength = Math.max(1, Math.round((length * targetRate) / sampleRate));
  const out = new Float32Array(outLength);
  const step = sampleRate / targetRate;
  for (let i = 0; i < outLength; i += 1) {
    const pos = i * step;
    const left = Math.min(length - 1, Math.floor(pos));
    const right = Math.min(length - 1, left + 1);
    const frac = pos - left;
    out[i] = mono[left]! * (1 - frac) + mono[right]! * frac;
  }
  return out;
}

export function detectAudioFormat(bytes: Uint8Array): { readonly ext: string; readonly mime: string } | null {
  if (bytes.length < 12) return null;
  const head = ascii(bytes, 0, 12);
  if (head.startsWith('RIFF') && head.slice(8, 12) === 'WAVE') return { ext: 'wav', mime: 'audio/wav' };
  if (head.startsWith('fLaC')) return { ext: 'flac', mime: 'audio/flac' };
  if (head.startsWith('OggS')) return { ext: 'ogg', mime: 'audio/ogg' };
  if (head.startsWith('ID3') || (bytes[0] === 0xff && ((bytes[1] ?? 0) & 0xe0) === 0xe0)) return { ext: 'mp3', mime: 'audio/mpeg' };
  if (head.slice(4, 8) === 'ftyp') return { ext: 'm4a', mime: 'audio/mp4' };
  if (bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3) return { ext: 'webm', mime: 'audio/webm' };
  return null;
}

export function looksLikeAudio(bytes: Uint8Array, contentType: string): boolean {
  if (bytes.length < 32) return false;
  if (detectAudioFormat(bytes)) return true;
  if (ascii(bytes, 0, 4) === 'RIFF') return true;
  const mime = contentType.split(';')[0]?.trim().toLowerCase() ?? '';
  if (mime.includes('json') || mime.startsWith('text/html')) return false;
  return mime.startsWith('audio/');
}
