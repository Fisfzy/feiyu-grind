/**
 * 把配音设置文件读成能用的样子。
 *
 * 一家服务、一个声音里有一小处写得不对，补好照用；整个都认不出来的，只跳过它，别的照用。
 * 以前是整份当没有，下次一存，学习者自己配好的就真的没了。
 */
import { asDeepSeekReads, asRead, readerForService } from '../model/lecture/readings'
import type { TtsConfig } from '../model/tts'
import { GptSovitsVoiceSchema, OpenAiTtsEndpointSchema, readTtsConfig } from '../model/tts'
import { SAFE_TTS_ID } from '../model/tts-types'
import { kindOf } from '../model/voices/kinds'

/** Apply corrections to synthesis input only. Unknown models retain the standard reading. */
export function ttsRead(text: string, locale: 'zh' | 'en', kind?: string, model?: string): string {
  if (locale !== 'zh') return text
  const read = kind === 'deepseek' ? asDeepSeekReads : readerForService(kind, model) ?? asRead
  return read(text)
}

export function isSecretExtraField(id: string): boolean {
  return /^(?:api[-_]?key|secret(?:[-_]?key)?|(?:access[-_]?)?token|password|authorization)$/i.test(id)
}

/** 认不出来的几样，原样留着，存的时候放回去：可能是手写漏了一样，也可能是更新的版本写的。 */
export interface Odd { readonly services: readonly unknown[]; readonly voices: readonly unknown[] }
export const NOTHING_ODD: Odd = { services: [], voices: [] }

export interface ReadConfig {
  readonly config: TtsConfig
  readonly odd: Odd
  /** 有的地方去掉了，或者换成默认的了。再存一次它就没了，要先留一份原来的。 */
  readonly lost: boolean
  /** Only present after a repair. Never include discarded secret fields. */
  readonly backup?: string
}

interface Checker { safeParse(value: unknown): { readonly success: boolean } }
type Row = Readonly<Record<string, unknown>>
const isRow = (value: unknown): value is Row => Boolean(value) && typeof value === 'object' && !Array.isArray(value)

/** `mend`：只有一小处不对的，补好了给回来；补不了就是空的。 */
function sift(value: unknown, schema: Checker, most: number, mend: (one: unknown) => unknown, unsupported?: (one: unknown) => boolean): { readonly good: unknown[]; readonly odd: unknown[]; readonly lost: boolean } {
  const [good, odd]: [unknown[], unknown[]] = [[], []]
  let lost = value !== undefined && !Array.isArray(value)
  for (const one of Array.isArray(value) ? value as unknown[] : []) {
    if (unsupported?.(one) || good.length >= most) { odd.push(one); continue }
    const fine = schema.safeParse(one).success
    const use = fine ? one : mend(structuredClone(one))
    if (use === undefined) { odd.push(one); continue }
    good.push(use)
    if (!fine) lost = true
  }
  return { good, odd, lost }
}

type MigrateSecret = (id: string, field: string, value: string) => void

/** Sanitize even unsupported rows, which bypass the provider schemas on write. */
function removeSecrets(value: unknown): boolean {
  if (!value || typeof value !== 'object') return false
  const row = value as Record<string, unknown>
  let changed = false
  for (const [key, child] of Object.entries(row)) {
    if (isSecretExtraField(key)) {
      delete row[key]
      changed = true
    } else if (removeSecrets(child)) changed = true
  }
  return changed
}

/** 不是 JSON 就抛错。 */
export function readConfig(text: string, migrate?: MigrateSecret): ReadConfig {
  // 记事本存的文件，开头会多一个看不见的字
  const raw = JSON.parse(text.replace(/^\ufeff/, '')) as unknown
  if (!isRow(raw)) throw new Error('not-a-config')
  if (migrate && Array.isArray(raw.openai)) {
    for (const item of raw.openai as unknown[]) {
      if (!isRow(item) || typeof item.id !== 'string' || !SAFE_TTS_ID.test(item.id) || !isRow(item.extra)) continue
      for (const [field, value] of Object.entries(item.extra)) {
        if (isSecretExtraField(field) && typeof value === 'string' && value.trim()) migrate(item.id, field, value)
      }
    }
  }
  const scrubbed = removeSecrets(raw)
  const { voices: rawVoices, ...fields } = isRow(raw.gptsovits) ? raw.gptsovits : {}
  const voices = sift(rawVoices, GptSovitsVoiceSchema, 64, (one) => readTtsConfig({ gptsovits: { voices: [one] } }).config.gptsovits.voices[0])
  // Keep a future provider's entire row, including fields this version does not know.
  const unknownKind = (one: unknown): boolean => isRow(one) && typeof one.kind === 'string' && !kindOf(one.kind)
  const services = sift(raw.openai, OpenAiTtsEndpointSchema, 32, (one) => readTtsConfig({ openai: [one] }).config.openai[0], unknownKind)
  const { config, flawed } = readTtsConfig({ ...raw, gptsovits: { ...fields, voices: voices.good }, openai: services.good })
  const lost = flawed || voices.lost || services.lost || (raw.gptsovits !== undefined && !isRow(raw.gptsovits))
  return {
    config,
    odd: { services: services.odd, voices: voices.odd },
    lost,
    ...(lost ? { backup: scrubbed ? JSON.stringify(raw, null, 2) : text } : {}),
  }
}

/** 存进文件的样子：认得的在前，认不出来的跟在后面。 */
export const withOdd = (config: TtsConfig, { services, voices }: Odd): unknown =>
  ({ ...config, gptsovits: { ...config.gptsovits, voices: [...config.gptsovits.voices, ...voices] }, openai: [...config.openai, ...services] })
