/** 编程和数据库：循环、条件、指针、拷贝、异步顺序、异常、分组、连接、盒模型、字符编码、分支合并、实体联系。 */
import { formula } from './kit-expr'
import { neat, num, p, range, wordWide } from './kit-parts'
import { type Material,material } from './kit-types'
import type { Part } from './types'

/** 循环一轮轮跑下来，每一轮结束时变量是多少。跑过 12 轮还不停就算不停。 */
export function runLoop(init: readonly string[], test: string, body: readonly string[]): { names: string[]; rows: number[][] } | string {
  const read = (one: string): readonly [string, string] | undefined => { const m = /^\s*([A-Za-z_]\w*)\s*=(?!=)\s*(.+?)\s*;?\s*$/.exec(one); return m ? [m[1]!, m[2]!] : undefined }
  const first = init.map(read), steps = body.map(read), env = new Map<string, number>()
  if ([...first, ...steps].some((one) => !one)) return 'write every line as "s=s+i"'
  const value = (source: string): number => formula(source)((name) => env.get(name))
  try {
    for (const one of first) env.set(one![0], value(one![1]))
    const names = [...env.keys()], rows = [names.map((name) => env.get(name)!)]
    if (steps.some((one) => !env.has(one![0]))) return 'every variable changed in the body needs a first value in init'
    while (value(test)) { if (rows.length > 12) return 'this loop runs more than 12 rounds; take smaller numbers'; for (const one of steps) env.set(one![0], value(one![1])); rows.push(names.map((name) => env.get(name)!)) }
    return rows.flat().every(Number.isFinite) ? { names, rows } : 'a value is not a number'
  } catch (error) { return (error as Error).message }
}
interface Line { readonly does: 'log' | 'promise' | 'timeout'; readonly says: string; readonly wait: number }
export const readLines = (lines: readonly string[]): (Line | undefined)[] => lines.map((one) => { const m = /^\s*(log|promise|timeout)\s+(\S+)(?:\s+(\d+))?\s*$/i.exec(one); return m ? { does: m[1]!.toLowerCase() as Line['does'], says: m[2]!, wait: Number(m[3] ?? 0) } : undefined })
export const orderOf = (lines: readonly Line[]): Line[] => [...lines.filter(({ does }) => does === 'log'), ...lines.filter(({ does }) => does === 'promise'), ...lines.filter(({ does }) => does === 'timeout').sort((a, b) => a.wait - b.wait)]
/** UTF-8 每个字占哪几个字节。 */
export const bytesOf = (one: string): string[] => { const code = one.codePointAt(0)!; return (code < 0x80 ? [code] : code < 0x800 ? [0xc0 | code >> 6, 0x80 | code & 63] : code < 0x10000 ? [0xe0 | code >> 12, 0x80 | code >> 6 & 63, 0x80 | code & 63] : [0xf0 | code >> 18, 0x80 | code >> 12 & 63, 0x80 | code >> 6 & 63, 0x80 | code & 63]).map((v) => v.toString(16).toUpperCase().padStart(2, '0')) }
const TONES = ['blue', 'hot', 'green', 'violet', 'ink', 'muted']
/** `1 张三`：第一个词是键。 */
const keyed = (row: string): readonly [string, string] => { const [key, ...rest] = row.trim().split(/\s+/); return [key!, rest.join(' ')] }
export function joinOf(left: readonly string[], right: readonly string[], how: string): (readonly [string, string, string])[] {
  const [a, b] = [left.map(keyed), right.map(keyed)], out: [string, string, string][] = []
  for (const [k, v] of a) { const hits = b.filter(([key]) => key === k); for (const [, w] of hits) out.push([k, v, w]); if (!hits.length && (how === 'left' || how === 'full')) out.push([k, v, 'NULL']) }
  if (how === 'right' || how === 'full') for (const [k, w] of b) if (!a.some(([key]) => key === k)) out.push([k, 'NULL', w])
  return out
}

export const SCRIPT: readonly Material[] = [
  material<{ init: string[]; test: string; body: string[] }>({
    name: 'loop-trace', title: ['循环一轮轮走，变量怎么变', 'Tracing a loop round by round'], course: 'programming and databases',
    cue: /(?:for|while)\s*循环|循环(?:体|变量|条件|次数)|累加器|(?:循环|逐个|依次).{0,6}累加|死循环|(?:for|while) loops?|loop (?:variable|body|condition|trace)|accumulator|infinite loop|trace (?:the )?(?:loop|code)/i,
    shows: 'the condition and the body above a table: each round adds a row with what every variable holds then, until the condition is no longer true',
    inputs: { init: { value: ['s=0', 'i=1'], most: 4, is: 'first values, one assignment each' }, test: { value: 'i<=4', is: 'the condition to go on, such as i<=4 or mod(n,2)==0' }, body: { value: ['s=s+i', 'i=i+1'], most: 4, is: 'the body in order, one assignment each' } }, end: ({ init, test, body }) => { const made = runLoop(init, test, body); return typeof made === 'string' ? 1 : Math.max(1, made.rows.length - 1) },
    check: ({ init, test, body }) => { const made = runLoop(init, test, body); return typeof made === 'string' ? made : undefined },
    parts: ({ init, test, body }, z) => {
      const { names, rows } = runLoop(init, test, body) as Exclude<ReturnType<typeof runLoop>, string>, w = Math.max(1.3, wordWide(rows.flat().map((v) => String(neat(v)))) + 0.4), n = rows.length, x = (i: number): number => 1.6 + i * w, end = x(names.length) + 0.35
      return [
        p('space', 'sheet', { x: [-0.9, end + 1.1], y: [-n * 0.62 - 0.35, 1.95] }), p('text', 'while', { x: -0.8, y: 1.65, side: 'right', text: `while ${test}:`, tone: 'violet' }), p('text', 'body', { x: -0.3, y: 1.1, side: 'right', text: body.join('; '), tone: 'ink' }),
        p('text', 'hRound', { x: 0, y: 0, text: z('第几轮后', 'after round'), tone: 'muted' }), ...names.map((name, i) => p('text', `h${i}`, { x: x(i), y: 0, text: name, tone: 'ink' })), p('text', 'hTest', { x: end, y: 0, text: z('还走吗', 'go on?'), tone: 'muted' }),
        ...rows.flatMap((row, r) => [p('text', `r${r}`, { x: 0, y: -(r + 1) * 0.62, text: r ? String(r) : z('开始', 'start'), tone: 'muted', show: r }), ...row.map((v, i) => p('box', `c${r}_${i}`, { x: x(i), y: -(r + 1) * 0.62, w, h: 0.62, square: true, text: String(neat(v)), tone: r && v !== rows[r - 1]![i] ? 'hot' : 'ink', show: r })), p('text', `t${r}`, { x: end, y: -(r + 1) * 0.62, text: r < n - 1 ? '✓' : '✗', tone: r < n - 1 ? 'green' : 'hot', show: r })]),
        p('read', 'rounds', { is: n - 1, text: z('走了几轮', 'rounds'), show: n - 1 }), ...names.map((name, i) => p('read', `f${i}`, { is: neat(rows.at(-1)![i]!), text: z(`最后 ${name}`, `${name} at the end`), show: n - 1, ...(i ? {} : { ask: true }) })),
      ]
    },
  }),
  material<{ tests: string[]; results: string[]; x: number }>({
    name: 'if-ladder', title: ['if / else if：走到哪一条就停', 'Down an if–else ladder'], course: 'programming and databases',
    cue: /if\s*[-/ ]?\s*else|条件(?:语句|判断|分支)|分支(?:结构|语句)|else\s*if|elif|switch\s*(?:语句|case)|conditional (?:statement|branch)|branching/i,
    shows: 'the tests one below the other: the first true one sends the value out to its result and the ones below are never looked at. Drag the value',
    inputs: { tests: { value: ['x>=90', 'x>=75', 'x>=60'], most: 5, is: 'the tests in order, about x' }, results: { value: ['优', '良', '及格', '不及格'], en: ['A', 'B', 'C', 'fail'], most: 6, is: 'one result per test, and the last for else' }, x: num(82, -1e6, 1e6, ['x', 'x'], { step: 1 }) },
    check: ({ tests, results, x }) => { if (results.length !== tests.length + 1) return 'results needs one more entry than tests, for else'; try { for (const one of tests) formula(one)((name) => (name === 'x' ? x : undefined)); return undefined } catch (error) { return (error as Error).message } },
    parts: ({ tests, results, x }, z) => {
      const hit = tests.findIndex((one) => formula(one)((name) => (name === 'x' ? x : undefined)) !== 0), taken = hit < 0 ? tests.length : hit, w = Math.max(2, wordWide(tests) + 0.6), v = Math.max(1.4, wordWide(results) + 0.5), low = -tests.length * 1.25
      return [
        p('space', 'sheet', { x: [-w / 2 - 0.3, w / 2 + 1.7 + v], y: [low - 0.5, 1.35] }), p('text', 'start', { x: 0, y: 1.1, text: 'x = {x}', tone: 'ink' }), p('arrow', 'in', { x: 0, y: 0.85, x2: 0, y2: 0.42, tone: 'hot' }),
        ...tests.flatMap((one, i) => { const tone = i <= taken ? 'hot' : 'muted', y = -i * 1.25; return [p('box', `t${i}`, { x: 0, y, w, h: 0.72, text: one, tone: i <= taken ? 'ink' : 'muted' }), p('arrow', `y${i}`, { x: w / 2 + 0.05, y, x2: w / 2 + 1.25, y2: y, text: z('是', 'yes'), tone: i === hit ? 'hot' : 'muted', thick: i === hit }), p('box', `r${i}`, { x: w / 2 + 1.35 + v / 2, y, w: v, h: 0.72, text: results[i]!, tone: i === hit ? 'hot' : 'muted', fill: i === hit }), p('arrow', `n${i}`, { x: 0, y: y - 0.4, x2: 0, y2: y - (i === tests.length - 1 ? 0.84 : 0.85), tone: i < taken ? tone : 'muted' }), p('text', `f${i}`, { x: 0.12, y: y - 0.62, side: 'right', text: z('否', 'no'), tone: 'muted' })] }),
        p('box', 'else', { x: 0, y: low, w: Math.max(w, v), h: 0.72, text: results.at(-1)!, tone: hit < 0 ? 'hot' : 'muted', fill: hit < 0 }), p('read', 'out', { is: taken, text: z('结果', 'result'), options: results, ask: true }), p('read', 'looked', { is: hit < 0 ? tests.length : hit + 1, text: z('判断了几次', 'tests looked at') }),
      ]
    },
  }),
  material<{ names: string[]; values: number[]; target: string; write: number }>({
    name: 'pointer-boxes', title: ['指针：里面装的是别人的地址', 'A pointer holds an address'], course: 'programming and databases',
    cue: /(?<!双|栈|栈顶|快慢|左右|头|尾|快|慢|两个|基址|帧)指针(?!法|式|偏转|指向\s*\d|读数|移动)|取地址|解引用|间接访问|\*p\b|&[a-z]\b|pointers?\b|dereferenc|address[- ]of/i,
    shows: 'variables as boxes with their addresses; the pointer box holds one of the addresses, and writing through it changes the box it points at',
    inputs: { names: { value: ['a', 'b'], most: 4, is: 'the plain variables' }, values: { value: [5, 8], most: 4, is: 'what they hold' }, target: { value: 'a', is: 'the one p points at' }, write: num(9, -1e6, 1e6, ['写进 *p 的值', 'value written to *p'], { step: 1 }) }, end: 1,
    check: ({ names, values, target }) => (names.length !== values.length ? 'names and values need the same number of entries' : !names.includes(target) ? 'target has to be one of the names' : undefined),
    parts: ({ names, values, target }, z) => {
      const at = names.indexOf(target), place = (i: number): string => `0x${(0x1000 + i * 4).toString(16)}`, n = names.length, x = (i: number): number => i * 2.1, px = x(n) + 0.5
      return [
        p('space', 'sheet', { x: [-1.1, px + 1.2], y: [-1.9, 2] }), ...names.flatMap((name, i) => [p('box', `b${i}`, { x: x(i), y: 0, w: 1.6, h: 0.9, square: true, tone: i === at ? 'hot' : 'ink', fill: i === at }), p('text', `n${i}`, { x: x(i), y: 0.75, text: name, tone: 'ink' }), p('text', `a${i}`, { x: x(i), y: -0.75, text: place(i), tone: 'muted' }), p('text', `v${i}`, { x: x(i), y: 0, text: String(values[i]!), big: true, tone: 'ink', ...(i === at ? { hide: 1 } : {}) })]),
        p('text', 'new', { x: x(at), y: 0, text: '{write}', big: true, tone: 'hot', show: 1 }), p('box', 'p', { x: px, y: 0, w: 1.9, h: 0.9, square: true, tone: 'blue', fill: true, text: place(at) }), p('text', 'np', { x: px, y: 0.75, text: 'p', tone: 'blue' }), p('text', 'ap', { x: px, y: -0.75, text: place(n), tone: 'muted' }),
        p('poly', 'wire', { points: [`${px},1.05`, `${px},1.6`, `${x(at)},1.6`], open: true, tone: 'blue' }), p('arrow', 'to', { x: x(at), y: 1.6, x2: x(at), y2: 1.02, tone: 'blue' }), p('text', 'say', { x: px / 2, y: -1.5, text: `p = &${target}`, tone: 'blue', hide: 1 }), p('text', 'say2', { x: px / 2, y: -1.5, text: '*p = {write}', tone: 'hot', show: 1 }),
        p('read', 'now', { is: 'write', text: z(`${target} 变成`, `${target} becomes`), show: 1, ask: true }),
      ]
    },
  }),
  material<{ how: string; change: string }>({
    name: 'copy-depth', title: ['赋值、浅拷贝、深拷贝：改一个会不会动另一个', 'Assignment, shallow copy, deep copy'], course: 'programming and databases',
    cue: /浅拷贝|深拷贝|(?:列表|数组|对象)(?:的)?(?:赋值|拷贝|复制|引用)|引用(?:类型|传递)|可变对象|shallow copy|deep copy|(?:list|object|array) (?:copy|alias|reference)|mutable (?:object|default)|pass by reference/i,
    shows: 'a list with another list inside, and b made from a in one of three ways: which boxes are shared decides whether a change through b is seen through a',
    inputs: { how: { value: 'shallow', pick: ['assign', 'shallow', 'deep'] }, change: { value: 'inner', pick: ['outer', 'inner'] } }, end: 1,
    parts: ({ how, change }, z) => {
      const own = how !== 'assign', deep = how === 'deep', inner = change === 'inner', moved = inner ? !deep : !own
      const list = (id: string, x: number, y: number, first: string, second: string, hit: boolean, tone: string): Part[] => [p('box', `${id}0`, { x, y, w: 0.9, h: 0.8, square: true, tone }), p('box', `${id}1`, { x: x + 0.9, y, w: 0.9, h: 0.8, square: true, tone, text: second }), p('text', `${id}v`, { x, y, text: first, tone: 'ink', ...(hit ? { hide: 1 } : {}) }), ...(hit ? [p('text', `${id}w`, { x, y, text: '9', big: true, tone: 'hot', show: 1 })] : [])]
      return [
        p('space', 'sheet', { x: [-4.3, 4], y: [-2.3, 2.1] }), p('text', 'a', { x: -3.9, y: 1, text: 'a', big: true, tone: 'blue' }), p('text', 'b', { x: -3.9, y: -1, text: 'b', big: true, tone: 'green' }), p('arrow', 'aTo', { x: -3.6, y: 1, x2: -1.95, y2: 1, tone: 'blue' }),
        ...list('A', -1.45, 1, '1', '•', !own && !inner, 'blue'), ...list('I', 2.1, 1, '2', '3', inner && !deep, 'blue'), p('arrow', 'aIn', { x: -0.55, y: 1, x2: 1.6, y2: 1, tone: 'blue' }),
        ...(own ? [p('arrow', 'bTo', { x: -3.6, y: -1, x2: -1.95, y2: -1, tone: 'green' }), ...list('B', -1.45, -1, '1', '•', !inner, 'green'), ...(deep ? [...list('J', 2.1, -1, '2', '3', inner, 'green'), p('arrow', 'bIn', { x: -0.55, y: -1, x2: 1.6, y2: -1, tone: 'green' })] : [p('arrow', 'bIn', { x: -0.55, y: -1, x2: 1.95, y2: 0.55, tone: 'green' })])] : [p('arrow', 'bTo', { x: -3.6, y: -0.9, x2: -1.9, y2: 0.5, tone: 'green' })]),
        p('text', 'made', { x: -0.3, y: 1.85, text: { assign: 'b = a', shallow: 'b = copy(a)', deep: 'b = deepcopy(a)' }[how]!, tone: 'ink' }), p('text', 'does', { x: -0.3, y: -2, text: inner ? 'b[1][0] = 9' : 'b[0] = 9', tone: 'hot', show: 1 }),
        p('read', 'seen', { is: moved ? 1 : 0, text: z('从 a 看', 'seen through a'), options: z('没变|也跟着变了', 'nothing changed|it changed too').split('|'), show: 1, ask: true }),
      ]
    },
  }),
  material<{ lines: string[] }>({
    name: 'event-loop', title: ['事件循环：先打印哪个', 'The event loop: what prints first'], course: 'programming and databases',
    cue: /事件循环|(?:宏|微)任务|异步.{0,10}(?:顺序|执行|回调)|setTimeout|Promise|回调(?:函数|队列)|async\s*\/?\s*await|event loop|(?:micro|macro)tasks?|callback queue/i,
    shows: 'the script, the two queues and the output: plain code runs to its end first, then all promises, then the timers by their delay',
    inputs: { lines: { value: ['log A', 'timeout B 0', 'promise C', 'log D'], most: 7, is: 'the script in order: "log A", "promise C" or "timeout B 100" (ms)' } }, end: 3,
    check: ({ lines }) => (readLines(lines).some((one) => !one) ? 'write every line as "log A", "promise B" or "timeout C 100"' : undefined),
    parts: ({ lines }, z) => {
      const all = readLines(lines) as Line[], order = orderOf(all), h = 0.66, head = (id: string, x: number, text: string): Part => p('text', id, { x, y: 0.75, text, tone: 'ink' }), when = { log: 1, promise: 2, timeout: 3 }, n = all.length
      const queue = (does: Line['does'], x: number, tone: string): Part[] => order.filter((one) => one.does === does).map((one, i) => p('box', `${does}${i}`, { x, y: -i * h, w: does === 'timeout' ? 1.7 : 1.1, h: 0.54, text: does === 'timeout' ? `${one.says}, ${one.wait} ms` : one.says, tone, show: 1, hide: when[does] }))
      return [
        p('space', 'sheet', { x: [-1.5, 9], y: [-(n - 1) * h - 0.45, 1.05] }), head('h0', 0, z('代码', 'script')), head('h1', 3.1, z('微任务', 'microtasks')), head('h2', 5.6, z('定时器', 'timers')), head('h3', 8.1, z('输出', 'output')),
        ...all.map(({ does, says }, i) => p('text', `l${i}`, { x: 0, y: -i * h, text: does === 'log' ? `print ${says}` : does === 'promise' ? `then ${says}` : `setTimeout ${says}`, tone: does === 'log' ? 'blue' : does === 'promise' ? 'violet' : 'green' })), ...queue('promise', 3.1, 'violet'), ...queue('timeout', 5.6, 'green'),
        ...order.map(({ does, says }, i) => p('box', `o${i}`, { x: 8.1, y: -i * h, w: 1.1, h: 0.54, text: says, tone: does === 'log' ? 'blue' : does === 'promise' ? 'violet' : 'green', fill: true, show: when[does] })), p('read', 'order', { is: 0, text: z('打印顺序', 'printed in order'), options: [order.map(({ says }) => says).join(' '), ' '], show: 3, ask: true }),
      ]
    },
  }),
  material<{ frames: string[]; catcher: string }>({
    name: 'throw-up', title: ['异常一层层往上抛，直到有人接住', 'An exception climbing the call stack'], course: 'programming and databases',
    cue: /异常(?:处理|传播|捕获|抛出|类)|(?:抛|捕获|引发).{0,4}异常|try\s*[-/…{ ]{0,4}(?:catch|except)|抛出(?:异常|错误)|捕获|finally|(?:throw|raise|catch)(?:ing|es|s)?\b.{0,16}(?:exception|error)|exception (?:handling|propagat)|stack trace/i,
    shows: 'the functions that called each other, stacked. The error starts in the last one and drops each function on its way until one has a catch, or the program ends',
    inputs: { frames: { value: ['main', 'load', 'parse'], most: 6, is: 'the functions from the outermost to the one that fails' }, catcher: { value: 'main', is: 'the function with try/catch, or "none"' } }, end: ({ frames, catcher }) => Math.max(1, frames.length - 1 - Math.max(-1, frames.indexOf(catcher))),
    check: ({ frames, catcher }) => (frames.length < 2 ? 'give at least two functions' : catcher !== 'none' && !frames.includes(catcher) ? 'catcher has to be one of frames, or none' : undefined),
    parts: ({ frames, catcher }, z) => {
      const n = frames.length, at = frames.indexOf(catcher), hops = Math.max(1, n - 1 - Math.max(-1, at)), w = Math.max(2.6, wordWide(frames) + 0.9), gone = (i: number): number => n - i
      return [
        p('space', 'sheet', { x: [-w / 2 - 0.3, w / 2 + 3.6], y: [-0.55 - (at < 0 ? 0.9 : 0), n * 0.95 + 0.1] }), ...frames.flatMap((name, i): Part[] => { const y = i * 0.95, base = { x: 0, y, w, h: 0.74, text: `${name}()` }; return i > Math.max(-1, at) ? [p('box', `f${i}`, { ...base, tone: i === n - 1 ? 'hot' : 'blue', fill: i === n - 1, ...(gone(i) <= hops ? { hide: gone(i) } : {}) }), ...(gone(i) <= hops ? [p('box', `g${i}`, { ...base, tone: 'muted', dash: true, show: gone(i) })] : [])] : [p('box', `f${i}`, { ...base, tone: i === at ? 'green' : 'blue', fill: i === at })] }),
        ...(at >= 0 ? [p('text', 'catch', { x: w / 2 + 0.2, y: at * 0.95, side: 'right', text: 'try … catch', tone: 'green' })] : []), ...range(hops + 1).flatMap((k) => { const i = n - 1 - k; return i < 0 ? [p('text', 'dead', { x: 0, y: -0.95, text: z('没人接住，程序停了', 'nobody caught it: the program ends'), tone: 'hot', show: k })] : [p('text', `e${k}`, { x: w / 2 + 0.2, y: i * 0.95 + (i === at ? 0.45 : 0), side: 'right', text: k ? z('错误传到这儿', 'the error is here') : z('这里出错', 'it fails here'), tone: 'hot', show: k, ...(k < hops ? { hide: k + 1 } : {}) })] }),
        p('read', 'left', { is: n - 1 - at, text: z('几个函数没做完就退出了', 'functions left before they were done'), show: hops, ask: true }), p('read', 'end', { is: at < 0 ? 0 : 1, text: z('程序', 'the program'), options: z('停了|接着走', 'ends|goes on').split('|'), show: hops }),
      ]
    },
  }),
  material<{ keys: string[]; values: number[]; how: string }>({
    name: 'group-rows', title: ['GROUP BY：先分组，再每组算一个数', 'GROUP BY: gather, then one number each'], course: 'programming and databases',
    cue: /GROUP\s*BY|分组(?:统计|聚合|查询|求和)|聚合(?:函数|查询)|\bHAVING\b|(?:SUM|AVG|COUNT)\s*\(|aggregate (?:function|query)|grouping rows|pivot/i,
    shows: 'the rows coloured by their key, gathered into groups, then one row per group with its sum, average, count, largest or smallest',
    inputs: { keys: { value: ['甲', '乙', '甲', '丙', '乙', '甲'], en: ['A', 'B', 'A', 'C', 'B', 'A'], most: 10, is: 'the key of each row' }, values: { value: [3, 5, 4, 7, 1, 2], most: 10, is: 'the number in each row' }, how: { value: 'sum', pick: ['sum', 'avg', 'count', 'max', 'min'] } }, end: 2,
    check: ({ keys, values }) => (keys.length !== values.length ? 'keys and values need the same number of entries' : new Set(keys).size > 6 ? 'at most six different keys' : undefined),
    parts: ({ keys, values, how }, z) => {
      const names = [...new Set(keys)], sets = names.map((name) => values.filter((_, i) => keys[i] === name)), total = sets.map((set) => neat(how === 'sum' ? set.reduce((a, b) => a + b, 0) : how === 'avg' ? set.reduce((a, b) => a + b, 0) / set.length : how === 'count' ? set.length : how === 'max' ? Math.max(...set) : Math.min(...set))), w = Math.max(1.1, wordWide(names) + 0.4), most = Math.max(...sets.map((set) => set.length)), gx = w + 2.1, ex = gx + w / 2 + most * 0.72 + 1.3, h = 0.6
      return [
        p('space', 'sheet', { x: [-w / 2 - 0.2, ex + w / 2 + 1.3], y: [-(Math.max(keys.length, names.length * 1.15) - 1) * h - 0.5, 0.85] }), p('text', 'h0', { x: 0.5, y: 0.6, text: z('原来的行', 'rows'), tone: 'muted' }), p('text', 'h1', { x: gx + most * 0.36, y: 0.6, text: z('分成组', 'groups'), tone: 'muted', show: 1 }), p('text', 'h2', { x: ex + 0.4, y: 0.6, text: how.toUpperCase(), tone: 'muted', show: 2 }),
        ...keys.flatMap((key, i) => { const tone = TONES[names.indexOf(key)]!; return [p('box', `k${i}`, { x: 0, y: -i * h, w, h, square: true, text: key, tone, fill: true }), p('box', `v${i}`, { x: w / 2 + 0.45, y: -i * h, w: 0.9, h, square: true, text: String(values[i]!), tone: 'ink' })] }),
        ...names.flatMap((name, g) => [p('box', `g${g}`, { x: gx, y: -g * h * 1.15, w, h, square: true, text: name, tone: TONES[g]!, fill: true, show: 1 }), ...sets[g]!.map((v, i) => p('box', `m${g}_${i}`, { x: gx + w / 2 + 0.36 + i * 0.72, y: -g * h * 1.15, w: 0.72, h, square: true, text: String(v), tone: TONES[g]!, show: 1 })), p('box', `e${g}`, { x: ex, y: -g * h * 1.15, w, h, square: true, text: name, tone: TONES[g]!, fill: true, show: 2 }), p('box', `t${g}`, { x: ex + w / 2 + 0.55, y: -g * h * 1.15, w: 1.1, h, square: true, text: String(total[g]!), tone: 'ink', show: 2 })]),
        p('read', 'rows', { is: names.length, text: z('结果有几行', 'rows in the result'), show: 2, ask: true }),
      ]
    },
  }),
  material<{ left: string[]; right: string[]; how: string }>({
    name: 'join-rows', title: ['JOIN：两张表按键配对', 'Joining two tables on a key'], course: 'programming and databases',
    cue: /(?:内|外|左|右|全)连接|(?:INNER|LEFT|RIGHT|FULL|OUTER)\s*(?:OUTER\s*)?JOIN|\bJOIN\b|(?:连接|多表)查询|join (?:two )?tables|matching rows/i,
    shows: 'two tables with lines between equal keys, and the rows that come out: the kind of join decides what happens to the rows without a partner',
    inputs: { left: { value: ['1 张三', '2 李四', '3 王五'], en: ['1 Ann', '2 Bob', '3 Cid'], most: 6, is: 'rows of the left table, key first' }, right: { value: ['1 数学', '1 物理', '4 化学'], en: ['1 maths', '1 physics', '4 chemistry'], most: 6, is: 'rows of the right table, key first' }, how: { value: 'left', pick: ['inner', 'left', 'right', 'full'] } }, end: 2,
    check: ({ left, right, how }) => ([...left, ...right].some((one) => !keyed(one)[1]) ? 'write every row as key, space, value' : joinOf(left, right, how).length > 9 ? 'more than nine rows come out; take fewer' : undefined),
    parts: ({ left, right, how }, z) => {
      const a = left.map(keyed), b = right.map(keyed), out = joinOf(left, right, how), wv = Math.max(1.3, wordWide([...a, ...b].map(([, v]) => v)) * 1.3 + 0.4), wk = Math.max(0.6, wordWide([...a, ...b].map(([k]) => k)) + 0.35), h = 0.6, bx = wk + wv + 1.2, tall = Math.max(a.length, b.length), below = wv > 1.5 && tall + out.length < 10, ox = below ? Math.max(0, bx / 2 - wv / 2) : bx + wk + wv + 0.6, oy = below ? -tall * h - 0.8 : 0, far = below ? Math.max(bx + wk + wv, ox + wk + wv * 2) : ox + wk + wv * 2
      const row = (id: string, x: number, y: number, cells: readonly string[], more: Record<string, number | boolean | string>): Part[] => { let at = x; return cells.map((text, i) => { const w = i ? wv : wk, part = p('box', `${id}_${i}`, { x: at + w / 2, y, w, h, square: true, text, tone: text === 'NULL' ? 'hot' : i ? 'ink' : 'blue', ...more }); at += w; return part }) }
      return [
        p('space', 'sheet', { x: [-0.2, far + 0.2], y: [Math.min(oy - (out.length - 1) * h, -(Math.max(tall, 2) - 1) * h) - 0.5, 0.85] }), ...a.flatMap((one, i) => row(`a${i}`, 0, -i * h, one, {})), ...b.flatMap((one, i) => row(`b${i}`, bx, -i * h, one, {})), ...a.flatMap(([k], i) => b.flatMap(([q], j) => (k === q ? [p('line', `m${i}_${j}`, { x: wk + wv + 0.06, y: -i * h, x2: bx - 0.06, y2: -j * h, tone: 'green', thick: true, show: 1 })] : []))),
        p('text', 'h0', { x: (wk + wv) / 2, y: 0.6, text: z('左表', 'left'), tone: 'muted' }), p('text', 'h1', { x: bx + (wk + wv) / 2, y: 0.6, text: z('右表', 'right'), tone: 'muted' }), p('text', 'h2', { x: ox + (wk + wv * 2) / 2, y: oy + 0.6, text: `${how.toUpperCase()} JOIN`, tone: 'ink', show: 2 }), ...out.flatMap((one, i) => row(`o${i}`, ox, oy - i * h, one, { show: 2 })),
        p('read', 'rows', { is: out.length, text: z('出来几行', 'rows that come out'), show: 2, ask: true }),
      ]
    },
  }),
  material<{ width: number; padding: number; border: number; margin: number; sizing: string }>({
    name: 'box-model', title: ['CSS 盒模型：一共占多宽', 'The CSS box model'], course: 'programming and databases',
    cue: /盒(?:子)?模型|内边距|外边距|box-sizing|border-box|content-box|\bpadding\b|\bmargin\b|box model/i,
    shows: 'content, padding, border and margin as nested frames with their sizes: with content-box they are added outside the width, with border-box they come out of it',
    inputs: { width: num(200, 1, 4000, ['width', 'width'], { step: 10, unit: 'px' }), padding: num(20, 0, 400, ['padding', 'padding'], { step: 1, unit: 'px' }), border: num(5, 0, 100, ['border', 'border'], { step: 1, unit: 'px' }), margin: num(10, 0, 400, ['margin', 'margin'], { step: 1, unit: 'px', opt: true, unsaid: 0 }), sizing: { value: 'content-box', pick: ['content-box', 'border-box'] } },
    check: ({ width, padding, border, sizing }) => (sizing === 'border-box' && width <= 2 * (padding + border) ? 'no room is left for the content' : undefined),
    parts: ({ width, padding, border, margin, sizing }, z) => {
      const inner = sizing === 'border-box', content = inner ? width - 2 * (padding + border) : width, drawn = content + 2 * (padding + border), frames: readonly (readonly [string, number, number, string, string])[] = [['margin', 7.6, 4.7, 'muted', `margin {margin}`], ['border', 6.2, 3.5, 'hot', `border {border}`], ['padding', 4.9, 2.4, 'green', `padding {padding}`], ['content', 3.5, 1.1, 'blue', '']]
      return [
        p('space', 'sheet', { x: [-4.2, 4.2], y: [-3.9, 2.6] }), ...frames.map(([id, w, h, tone]) => p('box', id, { x: 0, y: 0, w, h, square: true, tone, dash: id === 'margin', fill: id !== 'margin' })), ...frames.slice(0, 3).map(([id, , h, tone, text]) => p('text', `t${id}`, { x: 0, y: h / 2 - 0.3, text, tone: tone === 'muted' ? 'ink' : tone })), p('text', 'tc', { x: 0, y: 0, text: z(`内容 {${content}}`, `content {${content}}`), tone: 'blue' }),
        p('dim', 'wide', { x: inner ? -3.1 : -1.75, y: -2.75, x2: inner ? 3.1 : 1.75, y2: -2.75, text: 'width {width}', tone: 'ink' }), p('dim', 'all', { x: -3.1, y: -3.45, x2: 3.1, y2: -3.45, text: z(`看得见的宽 {${drawn}}`, `visible width {${drawn}}`), tone: 'hot' }),
        p('read', 'drawn', { is: drawn, text: z('看得见的宽', 'visible width'), unit: 'px', ask: true }), p('read', 'room', { is: drawn + 2 * margin, text: z('连外边距一共占', 'with the margin'), unit: 'px' }), p('read', 'content', { is: content, text: z('内容宽', 'content width'), unit: 'px' }),
      ]
    },
  }),
  material<{ text: string }>({
    name: 'text-bytes', title: ['字符编码：一个字占几个字节', 'Characters and their UTF-8 bytes'], course: 'programming and databases',
    cue: /UTF-?8|Unicode|字符(?:编码|集)|ASCII|乱码|码点|(?:汉字|中文).{0,8}字节|character encoding|code points?|mojibake/i,
    shows: 'each character with its Unicode number and the bytes UTF-8 writes for it: one for Latin letters, three for most Chinese characters, four for emoji',
    inputs: { text: { value: 'A中é😀', en: 'Aé€😀', is: 'one to six characters' } }, end: 2,
    check: ({ text }) => ([...text].length < 1 || [...text].length > 6 ? 'give one to six characters' : undefined),
    parts: ({ text }, z) => {
      const all = [...text], rows = all.map((one) => ({ one, code: 'U+' + one.codePointAt(0)!.toString(16).toUpperCase().padStart(4, '0'), bytes: bytesOf(one) })), total = rows.reduce((sum, { bytes }) => sum + bytes.length, 0)
      return [
        p('space', 'sheet', { x: [-0.8, 7.9], y: [-all.length * 0.95 + 0.35, 0.95] }), ...z('字符|编号|UTF-8 字节', 'character|number|UTF-8 bytes').split('|').map((name, i) => p('text', `h${i}`, { x: [0, 2, 5.6][i]!, y: 0.75, text: name, tone: 'muted', show: i })),
        ...rows.flatMap(({ one, code, bytes }, r) => [p('box', `c${r}`, { x: 0, y: -r * 0.95, w: 0.95, h: 0.75, square: true, text: one === ' ' ? '␠' : one, tone: 'blue', fill: true }), p('text', `u${r}`, { x: 2, y: -r * 0.95, text: code, tone: 'ink', show: 1 }), ...bytes.map((byte, i) => p('box', `b${r}_${i}`, { x: 4 + i * 1.05, y: -r * 0.95, w: 1, h: 0.75, square: true, text: byte, tone: 'hot', show: 2 }))]),
        p('read', 'chars', { is: all.length, text: z('几个字符', 'characters'), show: 2 }), p('read', 'bytes', { is: total, text: z('几个字节', 'bytes'), show: 2, ask: true }),
      ]
    },
  }),
  material<{ ahead: number; own: number; how: string }>({
    name: 'branch-merge', title: ['Git：合并和变基后历史长什么样', 'Git history after merge or rebase'], course: 'programming and databases',
    cue: /\bgit\b.{0,20}(?:分支|合并|变基|提交|历史)|变基|快进合并|合并分支|\brebase\b|git (?:merge|branch|history)|fast[- ]forward|merge commit/i,
    shows: 'commits as dots on two branches: a merge ties them with one more commit, a rebase writes the commits of the branch again on top of main',
    inputs: { ahead: num(2, 0, 5, ['分开后 main 上几个提交', 'commits on main since'], { step: 1 }), own: num(2, 1, 5, ['分支上几个提交', 'commits on the branch'], { step: 1 }), how: { value: 'merge', pick: ['merge', 'rebase'] } }, end: 1,
    parts: ({ ahead, own, how }, z) => {
      const m = Math.round(ahead), f = Math.round(own), merge = how === 'merge', quick = m === 0 && merge, base = 2, mx = (i: number): number => i, fx = (i: number): number => base + i + 0.5, tip = quick ? fx(f - 1) + 0.5 : merge ? Math.max(base + m, fx(f - 1) + 0.7, base + 0.9) : base + m + f, wide = Math.max(tip, fx(f - 1)) + 0.6
      const dot = (id: string, x: number, y: number, text: string, tone: string, more: Record<string, number | boolean>): Part[] => [p('circle', id, { x, y, r: 0.27, tone, fill: true, ...more }), p('text', `${id}t`, { x, y: y - 0.32, side: 'below', text, tone, ...more })]
      return [
        p('space', 'sheet', { x: [-1.5, wide], y: [-0.9, 2.45] }), p('text', 'nMain', { x: -0.55, y: 0, side: 'left', text: 'main', tone: 'blue' }), p('text', 'nOwn', { x: fx(0) - 0.55, y: 1.5, side: 'left', text: z('分支', 'branch'), tone: 'green' }), ...range(base + m).flatMap((i) => dot(`m${i}`, mx(i), 0, `M${i + 1}`, 'blue', {})), ...range(base + m - 1).map((i) => p('line', `l${i}`, { x: mx(i) + 0.3, y: 0, x2: mx(i + 1) - 0.3, y2: 0, tone: 'blue' })),
        ...range(f).flatMap((i) => dot(`f${i}`, fx(i), 1.5, `F${i + 1}`, 'green', {})), ...range(f - 1).map((i) => p('line', `g${i}`, { x: fx(i) + 0.3, y: 1.5, x2: fx(i + 1) - 0.3, y2: 1.5, tone: 'green' })), p('line', 'fork', { x: mx(base - 1) + 0.2, y: 0.24, x2: fx(0) - 0.2, y2: 1.27, tone: 'green' }),
        ...(quick ? [p('text', 'moved', { x: fx(f - 1), y: 2, text: z('main 挪到这儿', 'main moves here'), tone: 'hot', show: 1 })] : merge ? [...dot('M', tip, 0, z('合并', 'merge'), 'hot', { show: 1 }), p('line', 'in1', { x: mx(base + m - 1) + 0.3, y: 0, x2: tip - 0.3, y2: 0, tone: 'hot', show: 1 }), p('line', 'in2', { x: fx(f - 1) + 0.15, y: 1.25, x2: tip - 0.12, y2: 0.28, tone: 'hot', show: 1 })] : range(f).flatMap((i) => [...dot(`r${i}`, base + m + i, 0, `F${i + 1}′`, 'hot', { show: 1 }), p('line', `q${i}`, { x: base + m + i - 0.7, y: 0, x2: base + m + i - 0.3, y2: 0, tone: 'hot', show: 1 })])),
        p('read', 'line', { is: quick ? 2 : merge ? 0 : 1, text: z('历史', 'the history'), options: z('保留分叉，多一个合并提交|拉成一条直线，提交是重写的|没有分叉，main 直接快进', 'keeps the fork, one more commit|becomes one line, commits rewritten|has no fork: main fast-forwards').split('|'), show: 1, ask: true }), p('read', 'all', { is: merge && !quick ? base + m + f + 1 : base + m + f, text: z('main 上能看到几个提交', 'commits reachable from main'), show: 1 }),
      ]
    },
  }),
  material<{ left: string; right: string; link: string; how: string; leftHas: string[]; rightHas: string[] }>({
    name: 'er-link', title: ['实体联系图，以及要建几张表', 'An ER diagram and its tables'], course: 'programming and databases',
    cue: /(?:E-?R|实体(?:联系|关系))\s*(?:图|模型)|一对多|多对多|外键|主键|(?:entity|ER)[- ]?(?:relationship)?[- ]?(?:diagram|model)|one[- ]to[- ]many|many[- ]to[- ]many|foreign key|primary key/i,
    shows: 'two entities and the relationship between them with its 1, n or m, their attributes below, then the tables it turns into and where the foreign key goes',
    inputs: { left: { value: '学生', en: 'Student', is: 'the left entity' }, right: { value: '课程', en: 'Course', is: 'the right entity' }, link: { value: '选修', en: 'takes', is: 'the relationship' }, how: { value: 'm:n', pick: ['1:1', '1:n', 'm:n'] }, leftHas: { value: ['学号', '姓名'], en: ['sid', 'name'], most: 3, is: 'attributes of the left one, its key first' }, rightHas: { value: ['课号', '课名'], en: ['cid', 'title'], most: 3, is: 'attributes of the right one, its key first' } }, end: 1,
    parts: ({ left, right, link, how, leftHas, rightHas }, z) => {
      const w = Math.max(1.7, wordWide([left, right]) + 0.6), d = Math.max(1.1, wordWide([link]) / 2 + 0.6), X = d + 1.2 + w / 2, [a, b] = how.split(':') as [string, string], e = Math.max(0.6, wordWide([...leftHas, ...rightHas]) / 2 + 0.25), tables = [`${left}(${leftHas.join(', ')})`, `${right}(${[...rightHas, ...(how === 'm:n' ? [] : [leftHas[0]!])].join(', ')})`, ...(how === 'm:n' ? [`${link}(${leftHas[0]!}, ${rightHas[0]!})`] : [])], half = Math.max(X + w / 2, X + e + 0.3, wordWide(tables) / 2 + 0.3), ty = -1.6 - Math.max(leftHas.length, rightHas.length) * 0.72
      const side = (at: number, id: string, has: readonly string[]): Part[] => has.flatMap((name, i) => { const y = -1.25 - i * 0.72; return [p('circle', `${id}${i}`, { x: at, y, r: e, ry: 0.28, tone: i ? 'muted' : 'hot' }), p('text', `${id}t${i}`, { x: at, y, text: name, tone: i ? 'ink' : 'hot' })] })
      return [
        p('space', 'sheet', { x: [-half, half], y: [ty - tables.length * 0.6 + 0.2, 1] }), p('box', 'L', { x: -X, y: 0, w, h: 0.8, square: true, text: left, tone: 'blue', fill: true }), p('box', 'R', { x: X, y: 0, w, h: 0.8, square: true, text: right, tone: 'blue', fill: true }), p('poly', 'D', { points: [`${-d},0`, '0,0.72', `${d},0`, '0,-0.72'], tone: 'green', fill: true }), p('text', 'nD', { x: 0, y: 0, text: link, tone: 'ink' }),
        p('line', 'l1', { x: -X + w / 2, y: 0, x2: -d, y2: 0, tone: 'ink' }), p('line', 'l2', { x: d, y: 0, x2: X - w / 2, y2: 0, tone: 'ink' }), p('text', 'a', { x: -d - 0.6, y: 0.28, text: a, tone: 'hot' }), p('text', 'b', { x: d + 0.6, y: 0.28, text: b, tone: 'hot' }), p('line', 'dl', { x: -X, y: -0.4, x2: -X, y2: -0.97, tone: 'muted' }), p('line', 'dr', { x: X, y: -0.4, x2: X, y2: -0.97, tone: 'muted' }), ...side(-X, 'p', leftHas), ...side(X, 'q', rightHas),
        ...tables.map((text, i) => p('text', `t${i}`, { x: 0, y: ty - i * 0.6, text, tone: i === 2 ? 'green' : 'ink', show: 1 })), p('read', 'tables', { is: tables.length, text: z('至少建几张表', 'tables needed'), show: 1, ask: true }), p('read', 'key', { is: how === 'm:n' ? 1 : 0, text: z('外键放在', 'the foreign key goes'), options: z(`${right}表里|单独的联系表里`, `into ${right}|into a table of its own`).split('|'), show: 1 }),
      ]
    },
  }),
]
