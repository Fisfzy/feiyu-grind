/**
 * 多来源 TTS 的 Zod 校验 Schema（仅供宿主端使用；纯类型和工具函数见 `tts-types.ts`）。
 */
import { z } from 'zod'

import type { TtsConfig } from './tts-types'
import {
  GPTSOVITS_DEVICES,
  GPTSOVITS_LANGS,
  GPTSOVITS_MIRRORS,
  GPTSOVITS_PIP_MIRRORS,
  GPTSOVITS_VERSIONS,
  isAllowedTtsUrl,
  OPENAI_FORMATS,
  SAFE_TTS_ID,
} from './tts-types'
import { kindOf } from './voices/kinds'

export type { CommunityEntry, CommunityJobView, GptSovitsConfig, GptSovitsDevice, GptSovitsInstallJobView, GptSovitsLang, GptSovitsMirror, GptSovitsPhase, GptSovitsPipMirror, GptSovitsStatus, GptSovitsVersion, GptSovitsView, GptSovitsVoice, GptSovitsVoiceView, InstallJobState, OpenAiAudioFormat, OpenAiTtsEndpoint, OpenAiTtsEndpointView, OpenAiTtsVoice, ParsedVoiceChoice, SetupCheckView, TtsConfig, TtsProvider, TtsStateView } from './tts-types.js'
export { GPTSOVITS_DEVICES, GPTSOVITS_INSTALLABLE, GPTSOVITS_LANGS, GPTSOVITS_MIRRORS, GPTSOVITS_PIP_MIRRORS, GPTSOVITS_VERSIONS, inferVoiceVersion, isAllowedTtsUrl, isLocalOrLanHost, OPENAI_FORMATS, parseVoiceChoice,PIP_MIRROR_URLS, SAFE_TTS_ID, TTS_PROVIDERS, VOICE_PREF_RE } from './tts-types.js'

export const TtsUrlSchema = z.string().trim().min(1).max(400).refine(isAllowedTtsUrl, {
  error: 'URL must be https://, or http:// for localhost / LAN IP',
})

export const GptSovitsVoiceSchema = z.object({
  id: z.string().regex(SAFE_TTS_ID),
  name: z.string().trim().min(1).max(80),
  refAudio: z.string().trim().min(1).max(600),
  refFileName: z.string().trim().max(160).optional(),
  promptText: z.string().trim().max(400).default(''),
  promptLang: z.enum(GPTSOVITS_LANGS).default('zh'),
  textLang: z.enum(GPTSOVITS_LANGS).default('auto'),
  gptWeights: z.string().trim().max(600).optional(),
  sovitsWeights: z.string().trim().max(600).optional(),
  modelVersion: z.enum(GPTSOVITS_VERSIONS).optional(),
  source: z.string().trim().max(240).optional(),
})

export const GptSovitsConfigSchema = z.object({
  enabled: z.boolean().default(false),
  mode: z.enum(['local', 'remote']).default('local'),
  baseUrl: TtsUrlSchema.default('http://127.0.0.1:9880'),
  installDir: z.string().trim().max(600).default(''),
  command: z.string().trim().max(800).default(''),
  version: z.enum(GPTSOVITS_VERSIONS).default('v2Pro'),
  device: z.enum(GPTSOVITS_DEVICES).default('auto'),
  mirror: z.enum(GPTSOVITS_MIRRORS).default('modelscope-first'),
  pipMirror: z.enum(GPTSOVITS_PIP_MIRRORS).default('aliyun'),
  repoUrl: z.string().trim().max(400).default('https://github.com/RVC-Boss/GPT-SoVITS.git'),
  repoBranch: z.string().trim().max(120).default(''),
  idleMinutes: z.number().int().min(0).max(240).default(20),
  apiKey: z.string().trim().max(400).optional(),
  voices: z.array(GptSovitsVoiceSchema).max(64).default([]),
})

export const OpenAiTtsVoiceSchema = z.object({
  id: z.string().regex(SAFE_TTS_ID),
  name: z.string().trim().min(1).max(80),
  voice: z.string().trim().min(1).max(160),
  model: z.string().trim().max(160).optional(),
})

export const VoiceKindSchema = z.string().refine((id) => kindOf(id) !== undefined, { error: 'unknown voice service' })
export const VoiceExtraSchema = z.record(z.string().regex(/^[a-zA-Z]{1,24}$/), z.string().max(4000))

export const OpenAiTtsEndpointSchema = z.object({
  id: z.string().regex(SAFE_TTS_ID),
  kind: z.string().max(40).optional(),
  extra: VoiceExtraSchema.optional(),
  name: z.string().trim().min(1).max(80),
  baseUrl: TtsUrlSchema,
  apiKey: z.string().trim().max(4000).optional(),
  model: z.string().trim().max(160).default('tts-1'),
  responseFormat: z.enum(OPENAI_FORMATS).default('wav'),
  voices: z.array(OpenAiTtsVoiceSchema).max(64).default([]),
})

export const TtsConfigSchema = z.object({
  v: z.literal(1).default(1),
  gptsovits: GptSovitsConfigSchema.default(() => GptSovitsConfigSchema.parse({})),
  openai: z.array(OpenAiTtsEndpointSchema).max(32).default([]),
})

/**
 * 读存着的那份。有写得不对的，一处一处去掉，直到读得懂；必填的缺了，就去掉它所在的那个声音或那家服务。
 * 会改 `raw`。`flawed`：去掉过东西，盖掉原来那份之前要先留一份。
 */
export function readTtsConfig(raw: unknown): { readonly config: TtsConfig; readonly flawed: boolean } {
  for (let flawed = false; ; flawed = true) {
    const got = TtsConfigSchema.safeParse(raw)
    if (got.success) return { config: got.data, flawed }
    if (!dropAt(raw, got.error.issues[0]!.path)) return { config: TtsConfigSchema.parse({}), flawed: true }
  }
}
/** 去掉 `path` 指的那一处；那里本来就没有，就去掉装着它的那一层。整份都不对，没东西可去，就是 false。 */
function dropAt(raw: unknown, path: readonly PropertyKey[]): boolean {
  if (path.length === 0) return false
  const [above, last] = [path.slice(0, -1), path.at(-1)!]
  const holder = above.reduce<unknown>((at, key) => (at as Record<PropertyKey, unknown>)[key], raw) as Record<PropertyKey, unknown>
  if (!Object.hasOwn(holder, last)) return dropAt(raw, above)
  if (Array.isArray(holder)) holder.splice(Number(last), 1)
  else delete holder[last]
  return true
}
