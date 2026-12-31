/** 网页拆成字、小标题和链接：课程日程的表格一行一讲，导航栏的字不要、链接要留。 */
import { describe, expect, it } from 'vitest'

import { pageOf, plainPage, sizeOf } from '@/core/web/page'
import { webBook } from '@/core/web/web-book'

const long = '讲进程怎么切换，寄存器存在哪里，谁来挑下一个进程。'.repeat(20)
const html = `<!DOCTYPE html><html><head><title>操作系统 &amp; 实验</title><style>.a{color:red}</style><script>document.write("<h1>骗人的</h1>")</script></head>
<body><nav><a href="schedule.html">日程</a> <a href='labs/'>实验</a></nav>
<h1>操作系统</h1><p>先会 C&nbsp;语言。<br>教材：<a href="book.pdf">《三个简单的部分》</a></p>
<h2>日程</h2><table><tr><th>周</th><th>内容</th><th>作业</th></tr><tr><td>1</td><td><p>进程</p><p>线程 &#x2264; 核数</p></td><td><ul><li>实验一</li></ul></td></tr></table>
<p>${long}</p><footer>版权所有</footer></body></html>`

describe('拆网页', () => {
  const page = pageOf(html)
  const said = page.rows.map(({ text }) => text)
  it('标题、小标题、表格各在各的位置', () => {
    expect(page.title).toBe('操作系统 & 实验')
    expect(page.rows.filter(({ level }) => level).map(({ text, level }) => [text, level])).toEqual([['操作系统', 1], ['日程', 2]])
    expect(said).toContain('先会 C 语言。')
    expect(said).toContain('周 | 内容 | 作业')
    expect(said).toContain('1 | 进程 线程 ≤ 核数 | · 实验一')
  })
  it('脚本、样式、导航栏和页脚的字不要，导航栏的链接留着', () => {
    expect(said.join('')).not.toMatch(/骗人|color|版权|^日程 实验/)
    expect(page.links).toEqual([{ text: '日程', href: 'schedule.html' }, { text: '实验', href: 'labs/' }, { text: '《三个简单的部分》', href: 'book.pdf' }])
  })
  it('正文全写在导航里的网站，也读得到', () => {
    expect(sizeOf(pageOf(`<nav><ul>${'<li>第一讲 进程和线程</li>'.repeat(80)}</ul></nav>`).rows)).toBeGreaterThan(400)
  })
  it('坏掉的网页不会卡住', () => {
    const from = Date.now()
    for (const bad of ['<a href="'.repeat(20_000), '<div '.repeat(50_000), '<!--'.repeat(50_000), '<td>'.repeat(50_000), `<table><tr>${'<td> \n </td>'.repeat(30_000)}<td>课</td></tr></table>`, '| '.repeat(50_000), `<p title="${'x'.repeat(200_000)}`]) pageOf(bad)
    expect(Date.now() - from).toBeLessThan(4000)
  })
  it('DeepSeek 读回来的 Markdown', () => {
    const { rows, links } = plainPage('# 编译原理\n\n| 周 | 内容 |\n| --- | :-: |\n| 1 | [词法分析](/lex) |\n\n- **实验一**：写一个分词器\n![图](x.png)\n', '编译')
    expect(rows).toEqual([{ text: '编译原理', level: 1 }, { text: '周 | 内容' }, { text: '1 | 词法分析' }, { text: '· 实验一：写一个分词器' }])
    expect(links).toEqual([{ text: '词法分析', href: '/lex' }])
  })
})

describe('网页变成一份资料', () => {
  const site = { title: '操作系统', url: 'https://os.example.edu/', by: 'direct' as const, parts: [
    { title: '首页', url: 'https://os.example.edu/', rows: [{ text: '操作系统', level: 1 as const }, { text: long }] },
    { title: '日程', url: 'https://os.example.edu/schedule.html', rows: [{ text: '第一单元 进程', level: 2 as const }, ...Array.from({ length: 6 }, (_, i) => ({ text: `${i + 1} | ${long}` })), { text: '第二单元 内存', level: 2 as const }, { text: long }] },
  ] }
  const { book, pages } = webBook(site)
  it('一个网页一章，小标题是节，段的范围接得上', () => {
    expect(book).toMatchObject({ kind: 'web', name: '操作系统', pages: pages.length, source: { url: 'https://os.example.edu/', by: 'direct', from: 2 } })
    expect(book.chapters.filter(({ level }) => level === 1).map(({ title }) => title)).toEqual(['首页', '日程'])
    expect(book.chapters.filter(({ level }) => level === 2).map(({ title }) => title)).toEqual(['第一单元 进程', '第二单元 内存'])
    expect(book.chapters.at(-1)!.to).toBe(pages.length)
    for (const { from, to } of book.chapters) expect(from).toBeLessThanOrEqual(to)
  })
  it('几个小标题挤在一段里，名字都写上', () => {
    const few = webBook({ ...site, parts: [{ title: '首页', url: site.url, rows: ['进程', '页表', '锁', '文件系统', '网络'].flatMap((text) => [{ text, level: 2 as const }, { text: '讲一讲它。'.repeat(60) }]) }] }).book
    expect(few.chapters.map(({ title, from, to }) => [title, from, to])).toEqual([['首页', 1, 3], ['进程 / 页表', 1, 1], ['锁 / 文件系统', 2, 2], ['网络', 3, 3]])
  })
  it('一段不超过导师一次读得完的长度，字一个不少', () => {
    const sizes = pages.map(({ lines }) => lines.reduce((sum, { runs }) => sum + runs[0]![2].length, 0))
    expect(Math.max(...sizes)).toBeLessThanOrEqual(2200)
    expect(sizes.reduce((a, b) => a + b, 0)).toBe(site.parts.flatMap(({ rows }) => rows).reduce((sum, { text }) => sum + text.length, 0))
    expect(webBook({ ...site, parts: [{ ...site.parts[0]!, rows: [{ text: '长'.repeat(9000) }] }] }).book.pages).toBe(5)
  })
  it('同一门课再读一遍是同一份，内容变了才是新的一份', () => {
    expect(webBook(site).book.id).toBe(book.id)
    expect(webBook({ ...site, parts: site.parts.slice(0, 1) }).book.id).not.toBe(book.id)
    expect(book.id).toMatch(/^b[0-9a-f]{10}$/)
  })
})
