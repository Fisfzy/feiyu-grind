/** 推导、术语卡、大括号、对比是一小块一小块拼成的。圈字的时候，先找到字在哪一块上。 */
import { plainMath } from './ink.js'
import { englishOf } from './sheet.js'
import type { BraceAction, DeriveAction, TermAction, VersusAction } from './types.js'

export type BitsAction = DeriveAction | TermAction | BraceAction | VersusAction
/** `key`：画面上那一块的 `data-m`。 */
export interface Bit { readonly key: string; readonly text: string }

export const hasBits = (action: { readonly type: string }): action is BitsAction => action.type === 'derive' || action.type === 'term' || action.type === 'brace' || action.type === 'versus'

export function bitsOf(action: BitsAction): Bit[] {
  const made = (key: string, text: string | undefined): Bit[] => (text ? [{ key, text }] : [])
  switch (action.type) {
    case 'derive': return action.lines.flatMap(({ tex, why }, i) => [...made(`x${i}`, tex), ...made(`y${i}`, why)])
    case 'term': return [...made('word', action.word), ...made('en', englishOf(action)), ...made('def', action.def), ...made('tex', action.tex)]
    case 'brace': return [...made('title', action.title), ...action.items.flatMap(({ label, note }, i) => [...made(`x${i}`, label), ...made(`y${i}`, note)])]
    case 'versus': return ([['l', action.left], ['r', action.right]] as const).flatMap(([side, { title, points }]) => [...made(side, title), ...points.flatMap((point, i) => made(`${side}${i}`, point))])
  }
}

/** 比字的时候只看字：空白、大小写、记号不算，公式按画出来的样子比（`x^2` 和 x² 是一回事）。 */
export const flat = (text: string): string => plainMath(`$${text.replace(/\*\*|`/g, '')}`).normalize('NFKC').replace(/[\s\u200b\u2061-\u2064]/g, '').replace(/−/g, '-').toLowerCase()

/** 这几个字在哪一块上。有一块正好就是它，就用那一块。 */
export function bitWith(action: BitsAction, snippet: string): string | undefined {
  const wanted = flat(snippet)
  if (wanted === '') return undefined
  const bits = bitsOf(action).map(({ key, text }) => ({ key, text: flat(text) }))
  return (bits.find(({ text }) => text === wanted) ?? bits.find(({ text }) => text.includes(wanted)))?.key
}
