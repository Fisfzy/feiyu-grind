/**
 * 白板上带选项的提问：哪一项是对的，学习者选得对不对。
 *
 * 对错只从导师写的话里来。没写哪项对、又看不出来的，就是「不知道」，界面不打勾也不打叉。
 */
import type { AskAction, AskFix, AskFollow, AskFollowAttempt, Locale, Segment, Step } from './types.js'

/** 选哪一项都不算对错的题（问想法、问想先看哪个），导师在 `answer` 里写这个词。 */
export const NO_RIGHT = 'none'

// 跳过时只去掉独立的肯定判词，保留“对这个量…”“Right now…”等正文。
const CORRECT = /^(?:对的?|没(?:有)?错|正确|正是|是的|就是[它这]|(?:你)?(?:答得对|[答选]对了?)|yes|right|correct|exactly|that(?:['’]s| is) right|you(?:['’]re| are) right|you got it right)\s*(?:[，。！,.!：:；;]\s*|$)/i
const YES = /^(?:没有错|答得对|对的|正是|就是(?:它|这)|答对|选对)/i
export function withoutPraise(text: string): string {
  let line = text.trim()
  while (CORRECT.test(line)) line = line.replace(CORRECT, '')
  return line
}
const NO = /^(?:不|没有?[^错]|并不|并非|这不|还不|错|很多人|no\b|not\b|it is not\b|it isn|wrong\b|that is not\b)/i
/** 「对了一半」「对，但是」不能算对。 */
const HEDGED = /一半|部分|但|不过|可惜|只是|\bbut\b|\bhalf\b|\bpart(?:ly|ial)|\balmost\b|\bnearly\b/i
/** “不一定”“不是越快越好”可能恰好就是正解。只有明确判词才用于拒收。 */
const REJECT = /^(?:不正确|答错|选错|错了|(?:不对|错|不是|你[答选]错了?|no|wrong|incorrect|not quite|not this one|that(?:['’]s| is) wrong|you(?:['’]re| are) wrong|you got it wrong)\s*(?:[，。！,.!：:；;]|$))/i
const positive = (text: string): boolean => CORRECT.test(text) || YES.test(text)
const firstOf = (text: string): string => /^[^。！？.!?]*[。！？.!?]?/.exec(text.trim())?.[0] ?? ''
export function explicitVerdict(text: string): boolean | undefined {
  const first = firstOf(text)
  if (positive(first) && !HEDGED.test(first)) return true
  return REJECT.test(first) ? false : undefined
}

/** 以前的课没写哪项对。现成的回应里恰好一句开口就说「对」的，那一项就是对的。 */
export function affirmed({ options = [], replies = [] }: Pick<AskAction, 'options' | 'replies'>): string | undefined {
  const yes = options.filter((_, i) => explicitVerdict(replies[i] ?? '') === true)
  return yes.length === 1 ? yes[0] : undefined
}

type Key = Pick<AskAction, 'options' | 'replies' | 'answer'> & Partial<Pick<AskAction, 'question'>>
/** 对的是哪一项。没有对错、或者看不出来的，是 undefined。 */
export function rightOf(ask: Key): string | undefined {
  // "none" 同时是英语单词和无评分标志。旧课的偏好问题也不能从一句鼓励话推断正解。
  const question = ask.question ?? ''
  if ((ask.answer === undefined || ask.answer === NO_RIGHT) &&
    /没有对错|无对错|没有标准答案|想先|打算先|\b(?:no right or wrong|prefer|would you like)\b/i.test(question)) return undefined
  if (ask.answer === undefined) return affirmed(ask)
  if (ask.answer === NO_RIGHT) {
    if (affirmed(ask) !== NO_RIGHT && !/_{2,}|填空|\bfill (?:in )?the blank\b/i.test(question)) return undefined
  }
  return ask.options?.find((option) => option === ask.answer)
}
/** 选了这一项对不对。自己写的、跳过的、没有对错的，都不判。 */
export function judged(ask: Key, reply: string | null | undefined): boolean | undefined {
  const right = rightOf(ask)
  return right === undefined || typeof reply !== 'string' || !ask.options?.includes(reply) ? undefined : reply === right
}

/** 答错后的定点补讲与追问题。附件是可选增强，单条写坏只丢这一条。 */
export const MOST_FIXES = 3

const fixText = (value: unknown, most: number): string | undefined => {
  if (typeof value !== 'string') return undefined
  const text = value.trim()
  return text.length > 0 && text.length <= most ? text : undefined
}
const fixRecord = (value: unknown): Record<string, unknown> | undefined =>
  typeof value === 'object' && value !== null && !Array.isArray(value) ? value as Record<string, unknown> : undefined

function cleanFollow(raw: unknown): AskFollow | undefined {
  const item = fixRecord(raw)
  if (!item) return undefined
  const question = fixText(item.question, 300)
  const given = Array.isArray(item.options) ? item.options : []
  const options = given.map((one) => fixText(one, 120))
  if (!question || options.length < 2 || options.length > 4 || options.some((one) => one === undefined)) return undefined
  const clean = options as string[]
  if (new Set(clean).size !== clean.length) return undefined
  const answer = fixText(item.answer, 120)
  if (!answer || !clean.includes(answer)) return undefined
  if (!Array.isArray(item.replies) || item.replies.length !== clean.length + 1) return undefined
  const replies = item.replies.map((one) => fixText(one, 400))
  if (replies.some((one) => one === undefined)) return undefined
  const lines = replies as string[]
  for (let i = 0; i < clean.length; i += 1) {
    const said = explicitVerdict(lines[i]!)
    if (said !== undefined && said !== (clean[i] === answer)) return undefined
  }
  if (explicitVerdict(lines[clean.length]!) === true) return undefined
  return { question, options: clean, answer, replies: lines }
}

/** 从原始附件里挑出能安全展示的错因分支，坏分支、重复分支和超量分支直接忽略。 */
export function salvageFixes(
  ask: Pick<AskAction, 'options' | 'replies' | 'answer' | 'question'>,
  raw: unknown,
  sound: (fix: AskFix) => boolean = () => true,
): AskFix[] | undefined {
  if (!Array.isArray(raw) || !ask.options || ask.options.length < 2) return undefined
  const key = rightOf(ask)
  if (key === undefined) return undefined
  const seen = new Set<string>()
  const out: AskFix[] = []
  for (const one of raw) {
    if (out.length >= MOST_FIXES) break
    const item = fixRecord(one)
    if (!item) continue
    const from = fixText(item.for, 120)
    if (!from || from === key || !ask.options.includes(from) || seen.has(from)) continue
    const say = fixText(item.say, 400) ?? fixText(ask.replies?.[ask.options.indexOf(from)], 400)
    if (!say || explicitVerdict(say) === true) continue
    const follow = cleanFollow(item.follow)
    if (!follow || !sound({ for: from, say, follow })) continue
    seen.add(from)
    out.push({ for: from, say, follow })
  }
  return out.length ? out : undefined
}

/** 只给真实选错的选项取分支，答对、跳过、自由输入和写坏附件都没有。 */
export function fixFor(ask: AskAction, reply: string | null | undefined): AskFix | undefined {
  if (judged(ask, reply) !== false) return undefined
  return salvageFixes(ask, ask.fixes)?.find((fix) => fix.for === reply)
}

export function followResult(follow: AskFollow, reply: string | null | undefined): boolean | undefined {
  return typeof reply === 'string' && follow.options.includes(reply) ? reply === follow.answer : undefined
}

/** 这道题此刻是否还开着一条没作答的追问。 */
export function openFollowup(segment: Segment): string | undefined {
  const attempt = segment.followup
  if (!attempt || attempt.repliedAt !== undefined) return undefined
  const action = segment.steps.at(-1)?.do
  const fix = action?.type === 'ask' ? fixFor(action, segment.reply) : undefined
  return fix?.for === attempt.for ? attempt.for : undefined
}

export function attemptOf(
  segment: Pick<Segment, 'steps' | 'reply' | 'followup' | 'fixBypassed'>,
  ask: AskAction,
): { fix: AskFix; attempt?: AskFollowAttempt | undefined } | undefined {
  if (segment.fixBypassed) return undefined
  const fix = fixFor(ask, segment.reply)
  if (!fix) return undefined
  const attempt = segment.followup?.for === fix.for ? segment.followup : undefined
  return { fix, attempt }
}

/** 首轮、重交、补救后都核对每个选项，不能用一条肯定句代替逐项核对。 */
export function answerConflicts(steps: readonly Step[]): string[] {
  return steps.flatMap(({ do: ask }, i) => {
    if (ask?.type !== 'ask' || !ask.options) return []
    const where = 'step ' + (i + 1)
    if (new Set(ask.options).size !== ask.options.length) return [where + ': give each option distinct text']
    const key = rightOf(ask)
    if (key === undefined) return ask.answer === undefined || ask.answer === NO_RIGHT ? [] : [where + ': copy "answer" from one of the options exactly']
    return ask.options.flatMap((option, at) => {
      const said = explicitVerdict(ask.replies?.[at] ?? '')
      return said !== undefined && said !== (option === key)
        ? [where + ', reply ' + (at + 1) + ' contradicts "answer" ' + JSON.stringify(key) + '. Recheck the key and the reason for each option.'] : []
    })
  })
}

/** 现成的回应开口先说对没对：只听不看的人也要听得明白。导师自己已经说了的不加。 */
export function verdictFirst(say: string, right: boolean | undefined, locale: Locale): string {
  if (right === undefined) return say
  const zh = locale === 'zh'
  const word = right ? (zh ? '对。' : 'Right. ') : zh ? '不对。' : 'Not this one. '
  const said = explicitVerdict(say)
  if (said !== undefined && said !== right) return word.trim()
  if (said === right || (!right && (NO.test(say) || HEDGED.test(firstOf(say)) && positive(say)))) return say
  return word + say
}
