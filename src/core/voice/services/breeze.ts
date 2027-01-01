/** Breeze TTS：官方接口，和装在自己电脑上的 breeze-tts。照官方文档和源码写，2027 年 1 月核对。 */
import { readFile, stat } from 'node:fs/promises'
import { basename, isAbsolute } from 'node:path'

import type { Speaker } from './index'
import type { Ask, Call } from './run'
import { listen, VoiceFault } from './run'
import { soundType } from './sound'
import { told } from './tongue'

export const breeze = (ask: Ask): Call => ({
  url: `${ask.base}/v1/text-to-speech/${encodeURIComponent(ask.voice)}?output_format=mp3`,
  headers: { 'content-type': 'application/json', 'xi-api-key': ask.key },
  body: JSON.stringify({ text: ask.text, model_id: ask.model, ...told(ask, (lang) => ({ language_code: lang === 'yue' ? 'zh' : lang })) }),
})

const MOST_RECORDING = 20 * 1024 * 1024

/** 声音写成「录音的位置###录音里说的话」的，把那段录音带上；写成一句描述的，让它照着描述来。 */
async function asked({ text, voice }: Ask): Promise<FormData> {
  const form = new FormData()
  form.set('text', text)
  const cut = voice.indexOf('###')
  if (cut < 0) {
    if (voice !== 'default') form.set('instruction', voice)
    return form
  }
  const file = voice.slice(0, cut).trim()
  const info = isAbsolute(file) ? await stat(file).catch(() => undefined) : undefined
  const bytes = info?.isFile() && info.size <= MOST_RECORDING ? await readFile(file).catch(() => undefined) : undefined
  const type = bytes && bytes.length <= MOST_RECORDING ? soundType(bytes) : undefined
  if (!bytes || !type) throw new VoiceFault(undefined, 'the reference recording cannot be read')
  form.set('ref_audio', new Blob([new Uint8Array(bytes)], { type }), basename(file))
  form.set('ref_text', voice.slice(cut + 3).trim())
  return form
}

let last: Promise<unknown> = Promise.resolve()
/** 它一次只肯念一句，同时来两句就回 409。我们会提前备两句，所以排着队发。 */
export const breezeHome: Speaker = async (ask, net) => {
  const body = await asked(ask)
  const mine = last.then(() => { net.signal.throwIfAborted(); return listen({ url: `${ask.base}/v1/audio/speech`, body, pcm: 24000 }, net) })
  last = mine.catch(() => undefined)
  return mine
}
