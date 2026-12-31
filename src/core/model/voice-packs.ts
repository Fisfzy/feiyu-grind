/**
 * 能在「社区音色」里下载的声音，只放维护者看过的。名单跟着版本一起发，运行时不另外去拿。
 *
 * - 合集：别人整理好、公开放在魔搭上的。锁在看过的那一版，之后仓库里再换文件，这里也不会跟着变。
 * - 投稿：用「投稿音色」表单交上来的。维护者用 `tools/voices/review.mjs` 核对、试听以后，才加进来。
 */
import type { GptSovitsLang } from './tts-types.js'

export interface VoiceCollection {
  readonly repo: string
  /** 看过的是哪一版。 */
  readonly revision: string
  readonly label: string
  readonly by: string
  readonly license: string
  readonly home: string
}

export interface ReviewedVoice {
  readonly name: string
  /** 投稿的人想怎么署名。 */
  readonly by: string
  readonly lang: GptSovitsLang
  readonly license: string
  readonly repo: string
  readonly revision: string
  readonly path: string
  readonly size: number
  readonly sha256: string
  /** 哪天看过的。 */
  readonly reviewed: string
}

export const VOICE_COLLECTIONS: readonly VoiceCollection[] = [
  {
    repo: 'aihobbyist/GPT-SoVITS_Model_Collection',
    revision: 'afe9e5fe34392e87739b9a8445ce5028c0d2ab65',
    label: 'AI Hobbyist 角色合集',
    by: 'AI Hobbyist（红血球AE3803、白菜工厂1145号员工）',
    license: 'CC BY-NC 4.0',
    home: 'https://www.modelscope.cn/models/aihobbyist/GPT-SoVITS_Model_Collection',
  },
]

export const REVIEWED_VOICES: readonly ReviewedVoice[] = [
  // 审过的投稿加在这一行上面
]

export const VOICE_FORM_URL = 'https://github.com/SenmuuuuW/dsh-Grind/issues/new?template=voice.yml'
