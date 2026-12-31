/** 从 CS 自学指南里挑和他想学的对得上的几门。不联网，不花钱。 */
import { guideRows } from './guide-list'
import { csTopics } from './textbooks/cs'

export interface GuideCourse {
  readonly id: string; readonly title: string; readonly school: string; readonly need: string
  /** 1–5，0 是指南没写。指南里有一门打了 6 颗星，按 5 算。 */
  readonly hard: number
  readonly hours: string
  readonly site: string
  /** 指南里介绍这门课的那一页。 */
  readonly page: string
}
const MOST = 4

/** 指南的一个方向，学习者会怎么说。 */
const AREAS: Readonly<Record<string, readonly string[]>> = {
  编程入门: ['编程入门', '学编程', '学代码', '写代码', '零基础编程', 'learn to code', 'learn programming', 'intro to programming'],
  数据结构与算法: ['数据结构', '算法', 'data structure', 'algorithm'],
  计算机系统基础: ['计算机系统', 'csapp', 'computer systems'],
  体系结构: ['体系结构', '计算机组成', 'computer architecture', 'computer organization', '数字电路', 'risc-v'],
  操作系统: ['操作系统', 'operating system', 'xv6', '虚拟内存', '进程调度'],
  并行与分布式系统: ['分布式', '并行计算', 'distributed system', 'parallel computing'],
  系统安全: ['网络安全', '信息安全', '系统安全', 'computer security', 'cybersecurity', '密码学', 'cryptography'],
  计算机网络: ['计算机网络', '计网', 'computer network', 'networking', 'tcp'],
  数据库系统: ['数据库', 'database', 'sql'],
  编译原理: ['编译', 'compiler'],
  编程语言设计与分析: ['编程语言理论', '程序语言', '软件分析', '静态分析', 'programming languages', 'program analysis'],
  计算机图形学: ['图形学', 'computer graphics', '光线追踪', 'ray tracing', '渲染'],
  Web开发: ['web 开发', 'web开发', '网页开发', '前端', '全栈', 'web development', 'frontend', 'full stack'],
  软件工程: ['软件工程', '软件构造', 'software engineering', 'software construction'],
  数据科学: ['数据科学', '数据分析', 'data science'],
  人工智能: ['人工智能', 'artificial intelligence', 'ai'],
  机器学习: ['机器学习', 'machine learning'],
  机器学习系统: ['机器学习系统', '深度学习系统', '模型压缩', 'machine learning systems', 'mlsys'],
  深度学习: [...csTopics.dl!, 'deep learning'],
  深度生成模型: ['生成模型', '扩散模型', 'generative model', 'diffusion'],
  机器学习进阶: ['概率图模型', '机器学习理论', 'graphical model', 'learning theory'],
  电子基础: ['信号与系统', '信号处理', '电路基础', 'signals and systems'],
}
/** 单说一样东西时，是哪几门。 */
const ABOUT: Readonly<Record<string, readonly string[]>> = {
  微积分: ['MITmaths'], 高等数学: ['MITmaths'], calculus: ['MITmaths'], 线性代数: ['MITLA'], 'linear algebra': ['MITLA'],
  信息论: ['information', 'The_Information_Theory_Pattern_Recognition_and_Neural_Networks'], 'information theory': ['information'], 离散数学: ['CS70', '6.042J'], 'discrete math': ['CS70', '6.042J'],
  概率: ['CS126', 'CS70'], probability: ['CS126', 'CS70'], 凸优化: ['convex'], 'convex optimization': ['convex'], 数值分析: ['numerical'], 'numerical analysis': ['numerical'],
  python: ['CS50P', 'CS61A', 'MIT6.100L'], 'c++': ['CS106L', 'AUT1400', 'CS106B_CS106X'], c语言: ['CS50', 'Duke-Coursera-Intro-C'], java: ['MIT 6.092'], rust: ['CS110L', 'cs220', 'cs431'],
  ocaml: ['CS3110'], haskell: ['Haskell-MOOC'], 函数式编程: ['CS3110', 'Haskell-MOOC'], 'functional programming': ['CS3110', 'Haskell-MOOC'],
  命令行: ['MIT-Missing-Semester', 'DeCal'], linux: ['MIT-Missing-Semester', 'DeCal'],
  自然语言处理: ['CS224n', 'CMU11-711'], nlp: ['CS224n', 'CMU11-711'], 'natural language processing': ['CS224n', 'CMU11-711'], 计算机视觉: ['CS231', 'EECS498-007'], 'computer vision': ['CS231', 'EECS498-007'],
  强化学习: ['CS285'], 'reinforcement learning': ['CS285'], 图神经网络: ['CS224w'], 'graph neural network': ['CS224w'],
  大语言模型: ['CMU11-868', 'CMU11-667', 'CMU11-711'], 大模型: ['CMU11-868', 'CMU11-667', 'CMU11-711'], llm: ['CMU11-868', 'CMU11-667', 'CMU11-711'], 'large language model': ['CMU11-868', 'CMU11-667', 'CMU11-711'],
}
const plain = (text: string): string => text.toLowerCase().replace(/[\s_:：,，()（）]+/g, ' ').trim()
/** 英文词要整个对上，不然 java 会对上 javascript。中文不分词，含着就算。 */
function says(text: string, word: string): boolean {
  if (/[^\x20-\x7f]/.test(word)) return text.replaceAll(' ', '').includes(word.replaceAll(' ', ''))
  const at = text.indexOf(word)
  return at >= 0 && !/[a-z\d]/.test(text[at - 1] ?? '') && !/[a-z\d+#]/.test(text.slice(at + word.length).replace(/^e?s\b/, '')[0] ?? '')
}
/** 课程编号，像 cs144、6.824、15-445。 */
const codesOf = (title: string): string[] => (title.match(/\b(?:[a-z]{2,4} ?\d{2,3}[a-z]?(?![-.\d])|\d{1,2}\.s?\d{2,4}j?|\d{2}-\d{3})\b/gi) ?? []).map((code) => code.toLowerCase().replace(' ', ''))

export function coursesFor(words: string, locale: 'zh' | 'en'): GuideCourse[] {
  const text = plain(words)
  if (text.length < 2) return []
  const packed = text.replaceAll(' ', '')
  // 「机器学习系统」里也有「机器学习」：说得长的那个才是他要的
  const said = [...Object.keys(ABOUT), ...Object.values(AREAS).flat()].filter((word) => says(text, word))
  const meant = new Set(said.filter((word) => !said.some((other) => other !== word && other.includes(word))))
  const named = new Set(Object.entries(ABOUT).flatMap(([word, names]) => (meant.has(word) ? names : [])))
  const areas = new Set(Object.entries(AREAS).flatMap(([area, own]) => (own.some((word) => meant.has(word)) ? [area] : [])))
  const scored = guideRows.map((row, at) => {
    const [path, area, title, titleEn] = row
    const coded = codesOf(`${title} ${titleEn}`).some((code) => new RegExp(`(^|[^a-z\\d])${code.replace('.', '\\.')}($|[^a-z\\d])`).test(packed) || says(text, code))
    return { row, at, score: (coded ? 9 : 0) + (named.has(path.split('/').at(-1)!) ? 5 : 0) + (areas.has(area) ? 3 : 0) }
  })
  const best = Math.max(...scored.map(({ score }) => score))
  // 说得准的有了，就不再拿同一个大方向的来凑
  return scored.filter(({ score }) => score > 0 && score >= Math.min(best, 5)).sort((a, b) => b.score - a.score || a.at - b.at).slice(0, MOST).map(({ row }) => {
    const [id, , title, titleEn, school, schoolEn, need, needEn, hard, hours, site] = row
    const zh = locale === 'zh'
    return { id, title: zh ? title : titleEn, school: zh ? school : schoolEn, need: zh ? need : needEn || need, hard, hours, site, page: `https://csdiy.wiki/${zh ? '' : 'en/'}${id.split('/').map(encodeURIComponent).join('/')}/` }
  })
}
export function siteOfCourse(id: string, locale: 'zh' | 'en'): { readonly title: string; readonly url: string } | undefined {
  const row = guideRows.find(([path]) => path === id)
  return row?.[10] ? { title: row[locale === 'zh' ? 2 : 3], url: row[10] } : undefined
}
