/**
 * 音标。字幕照原样写 /ə/，配音念出那个音来。
 *
 * 语音不认得音标：`ə` 念出来是空的，`uː` 念成字母 U，`tə` 念成字母 T（2027-01-01 用婷婷量的）。
 * - 中文课：单个的音换成口型最近的字，「/uː/」念「呜」，「/tə/」念「特」。这些字的共振峰量过，和那个音对得上；
 *   写成 oo、tuh 反而不准。
 * - 英文课：换成英文里大家这样拼的读法：uh、ooh、tuh。
 * - 标的是旁边那个词的，就念那个词：「cat 读作 /kæt/」念两遍 cat，比拼出来的准。
 */

/** 只有音标才用的字母。θ、β 可能是角度，ɑ 有人当 α 打，ø 会在人名里，都要看放在哪。 */
const OWN = 'əɪʊʌɔæɛɜɝɚɒɐðʃʒŋɹɾʔʤʧɯɤɨɕʂʐʑɲʁɥɣʎ'
const LETTERS = `a-zA-Zθβɑɡøœɸ${OWN}`
const MARKS = "ːˑˈˌ'ʰʲʷ:.()\\s-"
const SPECIAL = new RegExp(`[${OWN}ːˈˌʰ]|[iuɑ]:`)
/** 只有普通字母的 /p/、[t]：旁边在说发音才算。 */
const ABOUT = /音标|元音|辅音|清音|浊音|送气|舌位|舌尖|发音|读音|音素|弱读|重读|连读|phon(?:e|et)|vowel|consonant|aspirat|pronounc|syllable/i
/** 两头有斜线或方括号的，和露在外面的。`arr[i]`、网址里的不是。 */
const IPA_SYMBOL = `(?:[${LETTERS}${MARKS}]|\\u0329|\\u0303)`
const FRAMED = new RegExp(`(?<![\\w/:.)])(?:/(${IPA_SYMBOL}{1,40})/(?![\\w/])|\\[(${IPA_SYMBOL}{1,40})\\](?![\\w(]))`, 'g')
const LOOSE = new RegExp(`(?<![${LETTERS}])[${LETTERS}]*[${OWN}ː][${LETTERS}ːˈˌ]*`, 'g')
const MAYBE = new RegExp(`[${OWN}ː/[]`)
const TEX = /(\$(?!\s)[^$\r\n]*[^$\s]\$(?!\d))/

interface Found { readonly at: number; readonly all: string; readonly sounds: string }
function foundIn(text: string, around = text): Found[] {
  const out: Found[] = []
  if (!MAYBE.test(text)) return out
  const taught = ABOUT.test(around) || [...text.matchAll(FRAMED)].some(([, a, b]) => SPECIAL.test(a ?? b!) || a === 'θ')
  for (const { 0: all, 1: a, 2: b, index } of text.matchAll(FRAMED)) {
    const sounds = (a ?? b!).trim()
    if (SPECIAL.test(sounds) || (sounds === 'θ' && a !== undefined) || (taught && /^[a-zθɑɡ]{1,3}$/.test(sounds))) out.push({ at: index, all, sounds })
  }
  // 露在外面又带大写的是人名，不动
  for (const { 0: all, index } of text.matchAll(LOOSE)) if (!/[A-Z]/.test(all) && !out.some(({ at, all: inside }) => index >= at && index < at + inside.length)) out.push({ at: index, all, sounds: all })
  return out.sort((a, b) => a.at - b.at)
}

/** 一个音：中文课念哪个字，英文课念什么，夹在词里怎么拼。两个字符的放前面。 */
const SOUNDS: readonly (readonly [string, string, string, string])[] = [
  ['tʃ', '吃', 'chuh', 'ch'], ['dʒ', '知', 'juh', 'j'], ['ʧ', '吃', 'chuh', 'ch'], ['ʤ', '知', 'juh', 'j'],
  ['eɪ', '诶', 'ay', 'ay'], ['aɪ', '爱', 'eye', 'igh'], ['ɔɪ', '哦伊', 'oy', 'oy'], ['aʊ', '奥', 'ow', 'ow'], ['əʊ', '欧', 'oh', 'oh'], ['oʊ', '欧', 'oh', 'oh'],
  ['ɪə', '衣呃', 'ear', 'eer'], ['eə', '诶呃', 'air', 'air'], ['ʊə', '呜呃', 'oor', 'oor'],
  ['iː', '衣', 'ee', 'ee'], ['uː', '呜', 'ooh', 'oo'], ['ɑː', '啊', 'ah', 'ah'], ['ɔː', '哦', 'aw', 'aw'], ['ɜː', '额', 'er', 'er'],
  ['ɪ', '衣', 'short i', 'i'], ['i', '衣', 'ee', 'ee'], ['ʊ', '呜', 'short oo', 'oo'], ['u', '呜', 'ooh', 'oo'], ['e', '诶', 'eh', 'e'], ['ɛ', '诶', 'eh', 'e'], ['æ', '哎', 'short a', 'a'],
  ['ɑ', '啊', 'ah', 'ah'], ['a', '啊', 'ah', 'ah'], ['ʌ', '阿', 'uh', 'u'], ['ɐ', '阿', 'uh', 'u'], ['ɒ', '哦', 'short o', 'o'], ['ɔ', '哦', 'aw', 'aw'], ['o', '哦', 'oh', 'oh'],
  ['ɜ', '额', 'er', 'er'], ['ɝ', '额', 'er', 'er'], ['ɚ', '儿', 'er', 'er'], ['ə', '呃', 'uh', 'uh'], ['ɤ', '鹅', 'uh', 'uh'],
  ['ø', '额', 'er', 'er'], ['œ', '额', 'er', 'er'], ['y', '迂', 'ew', 'ew'], ['ɥ', '迂', 'ew', 'w'], ['ɯ', '呜', 'ooh', 'oo'], ['ɨ', '衣', 'ih', 'i'],
  ['p', '泼', 'puh', 'p'], ['b', '波', 'buh', 'b'], ['t', '特', 'tuh', 't'], ['d', '德', 'duh', 'd'], ['k', '科', 'kuh', 'k'], ['ɡ', '哥', 'guh', 'g'], ['g', '哥', 'guh', 'g'],
  ['f', '佛', 'fuh', 'f'], ['v', 'vuh', 'vuh', 'v'], ['θ', 'thuh', 'thuh', 'th'], ['ð', 'the', 'the', 'th'], ['s', '丝', 'suh', 's'], ['z', '兹', 'zuh', 'z'], ['ʃ', '师', 'shuh', 'sh'], ['ʒ', '日', 'zhuh', 'zh'],
  ['h', '喝', 'huh', 'h'], ['m', '摸', 'muh', 'm'], ['n', '讷', 'nuh', 'n'], ['ŋ', '嗯', 'ung', 'ng'], ['l', '勒', 'luh', 'l'], ['r', '热', 'ruh', 'r'], ['ɹ', '热', 'ruh', 'r'], ['ɾ', '热', 'duh', 'd'],
  ['j', '耶', 'yuh', 'y'], ['w', '我', 'wuh', 'w'], ['x', '喝', 'huh', 'kh'], ['c', '科', 'kuh', 'k'], ['q', '科', 'kuh', 'k'],
  ['ɕ', '西', 'shee', 'sh'], ['ʂ', '师', 'shuh', 'sh'], ['ʐ', '日', 'zhuh', 'zh'], ['ʑ', '吉', 'jee', 'j'], ['ɲ', '妮', 'nyuh', 'ny'], ['ʁ', '喝', 'ruh', 'r'], ['ɣ', '哥', 'guh', 'g'], ['β', '波', 'buh', 'b'], ['ɸ', '佛', 'fuh', 'f'], ['ʎ', '利', 'lyuh', 'ly'],
]
/** 辅音后面带个 ə，中文里多半有现成的字：/tə/ 是「特」。单念那个辅音用的字不一样的，写在这里。 */
const WEAK: Readonly<Record<string, string>> = { s: '色', z: '仄', ʃ: '奢', ʒ: '热', tʃ: '车', dʒ: '遮', ʧ: '车', ʤ: '遮' }
/** 一长一短写在同一句里，中文念出来是一个字，得说清是哪个。 */
const PAIRS: readonly (readonly [string, string])[] = [['iː', 'ɪ'], ['uː', 'ʊ'], ['ɔː', 'ɒ'], ['ɑː', 'ʌ']]

const cleaned = (sounds: string): string => sounds.replace(/(?<=[iuɑɔɜa]):/g, 'ː').replace(/\([^()]*\)/g, '').replace(/[ˈˌ'ʰʲʷ.()\s:ˑ-]|\u0329|\u0303/g, '')
function cut(sounds: string): (readonly [string, string, string, string])[] {
  const out: (readonly [string, string, string, string])[] = []
  for (let at = 0; at < sounds.length;) {
    const one = SOUNDS.find(([sign]) => sounds.startsWith(sign, at))
    if (one) out.push(one)
    at += one ? one[0].length : 1
  }
  return out
}

/** 紧挨在前面的那个词：「cat 读作 /kæt/」「water 的英音是 /ˈwɔːtə/」。 */
const BESIDE = /(?<![a-zA-Z])([a-zA-Z]{2,})["”」』*]*\s*(?:(?:的(?:音标|发音|读音|读法|英音|美音|国际音标))?\s*(?:是|为|读作|读成|念作|念成|念|读|发成?|标作|写作)?|(?:is |are )?(?:pronounced|transcribed)(?: as)?|is)?\s*[,，:：（(]?\s*$/
const STARTS: Readonly<Record<string, RegExp>> = { k: /^(?:[kcqx]|ch)/, s: /^(?:[sc]|ps)/, z: /^[zx]/, f: /^(?:f|ph)/, n: /^(?:n|kn|gn|pn)/, r: /^(?:r|wr|rh)/, h: /^(?:h|wh)/, w: /^(?:w|o)/, j: /^[yue]/, g: /^g/, t: /^(?:t|pt)/, ch: /^(?:ch|t|c)/, sh: /^(?:sh|s|ch)/, th: /^th/ }
/** 标的是不是前面那个词。弱读说的就是和原来念得不一样，不能拿原词代替。 */
function wordFor(before: string, parts: readonly (readonly [string, string, string, string])[]): string | undefined {
  const word = BESIDE.exec(before)?.[1]
  if (!word || parts.length < 2 || !parts.some(([sign]) => /[aeiouæɑɒɔɛɜɝɪʊʌ]/.test(sign))) return undefined
  const first = parts[0]![3]
  const fits = /^[aeiou]/.test(first) ? /^(?:[aeiou]|h[oe])/i : STARTS[first] ?? new RegExp(`^${first[0]}`, 'i')
  return fits.test(word.toLowerCase()) ? word : undefined
}

function spoken({ sounds }: Found, before: string, zh: boolean, all: readonly string[]): string {
  const clean = cleaned(sounds)
  const parts = cut(clean)
  if (parts.length === 0) return ''
  // 同一个词标了两种念法，说的是哪里不一样，就照音标拼
  const word = wordFor(before, parts)
  if (word && all.filter((one) => cut(one)[0]?.[0] === parts[0]![0] && cut(one).length > 1).length < 2) return word
  const [one, two, more] = parts
  if (!two) {
    if (!zh) return one![2]
    const pair = PAIRS.find((each) => each.includes(one![0]))
    const both = pair && pair.every((sign) => all.includes(sign))
    return both ? `${one![0] === pair[0] ? '长音' : '短音'}${one![1]}` : one![1]
  }
  if (!more && two[0] === 'ə') return zh && /[\u3400-\u9fff]/.test(one![1]) ? WEAK[one![0]] ?? one![1] : one![2]
  // ŋ 后面有 k、g 的，写一个 n 就够：/θɪŋk/ 是 think
  return parts.map(([sign, , , letters], i) => (sign === 'ŋ' && /^[kgɡ]$/.test(parts[i + 1]?.[0] ?? '') ? 'n' : letters)).join('')
}

/** 音标换成念得出来的字。没有音标的一个字不动。 */
export const ipaAloud = (say: string, zh: boolean, around = say): string => say.split(TEX).map((text, i) => {
  if (i % 2 === 1) return text
  const found = foundIn(text, around)
  if (found.length === 0) return text
  const all = found.map(({ sounds }) => cleaned(sounds))
  const stop = zh ? '，' : ', '
  let [out, at] = ['', 0]
  for (const one of found) {
    const before = text.slice(0, one.at)
    out += `${text.slice(at, one.at).trimEnd()}${stop}${spoken(one, before, zh, all)}${stop}`
    at = one.at + one.all.length
    while (text[at] === ' ') at += 1
  }
  return out + text.slice(at)
}).join('')

/** 字幕上的音标先收起来，别的改完再放回去：里面的 i、t 不是数学字母，不能斜着写。 */
export function besideIpa(say: string, change: (text: string) => string): string {
  const kept: string[] = []
  const aside = say.split(TEX).map((text, i) => {
    if (i % 2 === 1) return text
    let [out, at] = ['', 0]
    for (const one of foundIn(text)) { kept.push(one.all); out += `${text.slice(at, one.at)}${String.fromCharCode(0xee00 + kept.length - 1)}`; at = one.at + one.all.length }
    return out + text.slice(at)
  }).join('')
  return kept.length === 0 ? change(say) : change(aside).replace(/[\uee00-\ueeff]/g, (ch) => kept[ch.charCodeAt(0) - 0xee00] ?? '')
}
