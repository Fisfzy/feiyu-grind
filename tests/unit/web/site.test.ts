/** 顺着大纲多读几页：只在同一门课里走，读不到才用付过钱的正文。 */
import { describe, expect, it, vi } from 'vitest'

import { probe } from '@/core/web/public-web'
import { linkOf, nextPages, readSite } from '@/core/web/site'

const words = (about: string): string => `<p>${`${about}讲得很细。`.repeat(80)}</p>`
const live = (): AbortSignal => new AbortController().signal

describe('网址', () => {
  it('没写 https 的补上，带端口、带密码、不是网页的不要', () => {
    expect(linkOf(' csdiy.wiki/a#b ')?.href).toBe('https://csdiy.wiki/a')
    for (const bad of ['', '操作系统', 'file:///etc/passwd', 'https://u:p@a.com', 'http://a.com:8080/', 'javascript:alert(1)', 'localhost']) expect(linkOf(bad)).toBeUndefined()
  })
  it('大纲在前，作业和讲义轮着来；别的课、别的网站、文件和登录页不去', () => {
    const home = new URL('https://a.edu/class/cs1/2025/index.html')
    const links = [['讲义', 'notes.html'], ['Lab 1', 'labs/1.html'], ['Lab 2', 'labs/2.html'], ['日程', 'schedule.html#w1'], ['Schedule', './schedule.html'], ['Syllabus', 'syllabus/'], ['去年的日程', '../2024/schedule.html'], ['日程', 'https://b.edu/schedule'], ['Lecture 1', 'l1.pdf'], ['Lectures sign in', 'login.html'], ['关于', 'about.html'], ['作业', 'http://[坏']]
    expect(nextPages(links.map(([text, href]) => ({ text: text!, href: href! })), home).map(({ url }) => url.replace('https://a.edu/class/cs1/2025/', ''))).toEqual(['schedule.html', 'syllabus/', 'labs/1.html', 'notes.html', 'labs/2.html'])
  })
  it('给的就是日程页，也找得到旁边的作业', () => {
    expect(nextPages([{ text: '作业', href: '/os/homework.html' }], new URL('https://a.edu/os/schedule/')).length).toBe(1)
  })
})

describe('读一门课', () => {
  const pages: Record<string, string> = {
    'https://os.edu/': `<title>操作系统</title><nav><a href="schedule.html">日程</a><a href="labs.html">实验</a><a href="empty.html">讲义</a><a href="same.html">作业</a></nav><p>每页都有的一句话</p>${words('进程')}`,
    'https://os.edu/schedule.html': `<p>每页都有的一句话</p>${words('日程')}`, 'https://os.edu/labs.html': words('实验'), 'https://os.edu/empty.html': '<p>无</p>', 'https://os.edu/same.html': words('实验'),
  }
  const read = vi.fn(async (url: string) => { if (pages[url] === undefined) throw new Error('HTTP 404'); return { url, text: pages[url]! } })
  it('首页和大纲、实验都读到；空的、重复的不收；每页都有的那句只留一遍', async () => {
    const site = await readSite(linkOf('https://os.edu/')!, live(), { read })
    expect(site).toMatchObject({ title: '操作系统', by: 'direct' })
    expect(site.parts.map(({ title }) => title)).toEqual(['操作系统', '日程', '实验'])
    expect(site.parts.flatMap(({ rows }) => rows).filter(({ text }) => text === '每页都有的一句话')).toHaveLength(1)
  })
  it('打不开、是 PDF、几乎没有字，各说各的', async () => {
    const link = linkOf('https://os.edu/x')!
    await expect(readSite(link, live(), { read: async () => { throw new Error('HTTP 403') } })).rejects.toMatchObject({ code: 'web-closed' })
    await expect(readSite(link, live(), { read: async () => { throw new Error('a PDF') } })).rejects.toMatchObject({ code: 'web-pdf' })
    await expect(readSite(link, live(), { read: async () => ({ url: link.href, text: '<p>Please enable JavaScript</p>' }) })).rejects.toMatchObject({ code: 'web-thin' })
    await expect(readSite(linkOf('https://os.edu/a.pdf')!, live(), { read })).rejects.toMatchObject({ code: 'web-pdf' })
  })
  it('搜索时带回来的正文，只在免费的读不到时用', async () => {
    const spare = { title: '操作系统', text: '# 大纲\n\n第一讲讲进程。'.repeat(80) }
    expect((await readSite(linkOf('https://os.edu/')!, live(), { read, spare })).by).toBe('direct')
    expect((await readSite(linkOf('https://os.edu/none')!, live(), { read, spare })).by).toBe('deepseek')
    expect((await readSite(linkOf('https://os.edu/a.pdf')!, live(), { read, spare })).by).toBe('deepseek')
  })
})

describe('开着代理软件时', () => {
  const reply = async () => ({ status: 200, data: Buffer.from('ok') })
  it('域名解析成虚拟地址：https 放行，http 先换成 https', async () => {
    const read = vi.fn(reply)
    const resolve = async () => ['198.18.8.12']
    await expect(probe('https://os.edu/', { resolve, read })).resolves.toMatchObject({ text: 'ok' })
    await expect(probe('http://os.edu/', { resolve, read })).resolves.toMatchObject({ url: 'https://os.edu/' })
    expect(read.mock.calls.every((call) => (call as unknown as [URL])[0].protocol === 'https:')).toBe(true)
  })
  it('直接写虚拟地址、混着真的内网地址，照样拦', async () => {
    const read = vi.fn(reply)
    await expect(probe('https://198.18.8.12/', { read })).rejects.toThrow('blocked')
    for (const own of ['10.0.0.1', '127.0.0.1', '192.168.1.1']) await expect(probe('https://os.edu/', { resolve: async () => ['198.18.8.12', own], read })).rejects.toThrow('blocked')
    expect(read).not.toHaveBeenCalled()
  })
  it('GBK 的网页不乱码', async () => {
    const data = Buffer.concat([Buffer.from('<meta charset="gb2312"><p>'), Buffer.from([0xd6, 0xd0, 0xce, 0xc4])])
    await expect(probe('https://os.edu/', { resolve: async () => ['93.184.216.34'], read: async () => ({ status: 200, type: 'text/html', data }) })).resolves.toMatchObject({ text: expect.stringContaining('中文') })
  })
})
