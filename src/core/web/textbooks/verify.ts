/** 搜索结果只用来找官网。书名、作者和版次取自出版方的书目，网页原文、搜索摘要一律不进对话。 */
import { z } from 'zod'

import type { Title } from '../../model/book/textbook'
import { Textbook } from '../../model/book/textbook'
import { probe } from '../public-web'
import { topics } from './topics'

const clean = z.string().trim().min(2).max(180).regex(/^[\p{L}\p{M}\d ,.'’“”&()/:+–—-]+$/u)
const staxSchema = z.object({
  meta: z.object({ html_url: z.string(), locale: z.literal('en'), slug: z.string() }),
  title: clean, book_state: z.literal('live'), publish_date: z.string().nullable(),
  authors: z.array(z.object({ value: z.object({ name: z.string(), senior_author: z.boolean().optional() }) })),
  license_url: z.string().nullable(), pdf_url: z.string().nullable(),
})
const libreSchema = z.object({
  bookID: z.string(), title: clean, author: clean, license: z.string(),
  links: z.object({ online: z.string(), pdf: z.string().optional() }),
})
const cc: Record<string, string> = { ccby: 'CC BY', ccbysa: 'CC BY-SA', ccbync: 'CC BY-NC', ccbyncsa: 'CC BY-NC-SA', ccbyncnd: 'CC BY-NC-ND', ccbynd: 'CC BY-ND', cc0: 'CC0' }
const libraries: Record<string, Title['subject']> = { bio: 'bio', med: 'bio', chem: 'chem', phys: 'physics', math: 'math', stats: 'stats', geo: 'earth', eng: 'cs' }
const librePath = /^\/Bookshelves\/[\w().%:,+~@/-]{3,380}$/
const openLibrary = /^\/opentextbooks\/textbooks\/[a-z0-9-]{1,180}\/?$/
const staxPath = /^\/details\/books\/([a-z0-9-]{2,90})\/?$/
export function candidate(raw: string): URL | undefined {
  try {
    const url = new URL(raw)
    if (url.protocol !== 'https:' || url.username || url.password || url.port) return
    const [library] = url.hostname.split('.')
    if (!(url.hostname === 'open.umn.edu' && openLibrary.test(url.pathname)) &&
        !(url.hostname === 'openstax.org' && staxPath.test(url.pathname)) &&
        !(library && Object.hasOwn(libraries, library) && url.hostname === library + '.libretexts.org' && librePath.test(url.pathname) && !/%2f|%5c|%25|%3f|%23/i.test(url.pathname))) return
    return new URL(url.pathname, url.origin)
  } catch { return }
}

type Page = Awaited<ReturnType<typeof probe>>
type Reader = (url: string, options: NonNullable<Parameters<typeof probe>[1]>) => Promise<Page>
function topicMatches(topic: string, title: string): boolean {
  const normalized = title.toLowerCase().replace(/[^a-z0-9]+/g, ' ')
  return topics[topic]?.some((word) => /^[a-z][a-z -]{3,}$/i.test(word) && (' ' + normalized + ' ').includes(' ' + word.toLowerCase().replaceAll('-', ' ') + ' ')) ?? false
}
type Facts = Pick<Title, 'title' | 'author' | 'edition' | 'year' | 'license' | 'pdf' | 'source' | 'evidence' | 'url'>
const pageText = (html: string): string => html.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]*>/g, ' ').replaceAll('&amp;', '&').replace(/\s+/g, ' ')
const hostIs = (...hosts: string[]) => (url: URL): boolean => url.protocol === 'https:' && hosts.includes(url.hostname)
// 大学书目中的结构化资料必须与可见标题、署名和规范地址一致。书评、购买链接和摘要不取。
const otlSchema = z.object({
  '@type': z.literal('Book'), '@id': z.string().regex(/^\d+$/), name: clean, inLanguage: z.literal('English'),
  url: z.url(), isAccessibleForFree: z.literal(true), license: z.string().nullable(),
  author: z.array(z.object({ name: clean })).min(1).max(8), translator: z.array(z.unknown()).max(0).optional(),
  offers: z.array(z.object({ potentialAction: z.object({ target: z.object({ urlTemplate: z.string() }) }) })).optional(),
})
const otlLicense: Record<string, string> = {
  Attribution: 'CC BY', 'Attribution-ShareAlike': 'CC BY-SA', 'Attribution-NonCommercial': 'CC BY-NC',
  'Attribution-NonCommercial-ShareAlike': 'CC BY-NC-SA', 'Attribution-NoDerivatives': 'CC BY-ND',
  'Attribution-NonCommercial-NoDerivatives': 'CC BY-NC-ND',
}
function libraryEntry(landing: Page): Facts | undefined {
  const { text: html, url } = landing
  const raw = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/i.exec(html)?.[1]
  if (!raw || /<input\b[^>]*type=["']?password/i.test(html)) return
  const book = otlSchema.parse(JSON.parse(raw))
  if (book.url !== 'https://open.umn.edu/opentextbooks/textbooks/' + book['@id'] || !html.includes('href="' + book.url + '" rel="canonical"')) return
  const text = pageText(html)
  if (pageText(/<h1\b[^>]*>(.*?)<\/h1>/i.exec(html)?.[1] ?? '').trim() !== book.name || book.author.some(({ name }) => !text.includes(name))) return
  const license = book.license && Object.hasOwn(otlLicense, book.license) && text.includes(book.license) ? otlLicense[book.license]! : null
  const links = book.offers?.map((offer) => offer.potentialAction.target.urlTemplate) ?? []
  const pdf = license ? links.find((link) => /^https:\/\/[\w.-]+\.edu\/[\w./%-]+\.pdf$/i.test(link)) ?? null : null
  return {
    title: book.name, author: clean.parse(book.author.map(({ name }) => name).join(', ')), license,
    edition: /\b(\d+(?:\.\d+)?)(?:st|nd|rd|th)? edition\b/i.exec(book.name)?.[1] ?? null,
    year: null, source: 'Open Textbook Library', url, evidence: url, pdf,
  }
}
async function factsFor(url: URL, signal: AbortSignal, read: Reader): Promise<Facts | undefined> {
  const landing = await read(url.href, { signal, allow: (next) => next.origin === url.origin && !!candidate(next.href) })
  if (url.hostname === 'open.umn.edu') return libraryEntry(landing)
  const slug = staxPath.exec(url.pathname)?.[1]
  if (slug) {
    // 官网的介绍页是通用外壳，书的详情由同站 CMS 按 slug 提供。
    if (/<input\b[^>]*type=["']?password/i.test(landing.text)) return
    if (!/OpenStax/i.test(landing.text) || new URL(landing.url).pathname.replace(/\/$/, '') !== '/details/books/' + slug) return
    const evidence = 'https://openstax.org/apps/cms/api/v2/pages/?type=books.Book&slug=' + slug + '&fields=*'
    const raw = await read(evidence, { signal, allow: hostIs('openstax.org') })
    const items = z.object({ items: z.array(z.unknown()) }).parse(JSON.parse(raw.text)).items
    const book = staxSchema.parse(items[0])
    if (book.meta.slug !== slug || book.meta.html_url !== url.origin + '/details/books/' + slug) return
    const authors = book.authors.filter(({ value }) => value.senior_author).map(({ value }) => clean.parse(value.name))
    if (!authors.length) return
    const terms = /^https:\/\/creativecommons\.org\/licenses\/(by(?:-nc)?(?:-sa|-nd)?)\/(\d\.\d)\/?$/.exec(book.license_url ?? '')
    const license = terms ? 'CC ' + terms[1]!.toUpperCase() + ' ' + terms[2] : null
    return {
      title: book.title, author: authors.join(', '), edition: /\b(\d+)e\b/.exec(book.title)?.[1] ?? null,
      year: book.publish_date ? Number(book.publish_date.slice(0, 4)) : null,
      url: book.meta.html_url, source: 'OpenStax', license, evidence,
      pdf: license && book.pdf_url?.startsWith('https://assets.openstax.org/oscms-prodcms/media/documents/') ? book.pdf_url : null,
    }
  }
  const library = url.hostname.split('.')[0]!
  const id = /id=["']pageIDHolder["']>(\d{1,10})</.exec(landing.text)?.[1]
  if (!id || !/lang=["']en(?:-\w+)?["']/i.test(landing.text)) return
  const key = library + '-' + id
  const evidence = 'https://commons.libretexts.org/api/v1/commons/book/' + key
  const meta = await read(evidence, { signal, allow: hostIs('commons.libretexts.org') })
  const book = libreSchema.parse(z.object({ book: z.unknown() }).parse(JSON.parse(meta.text)).book)
  const text = pageText(landing.text)
  // 公开书页也有隐藏的登录框，要求页面标题、作者和书目 ID 同时一致。
  const heading = /<title[^>]*>([^<]*)<\/title>/i.exec(landing.text)?.[1]?.replaceAll('&amp;', '&')
  if (book.bookID !== key || !heading?.includes(book.title) || !text.includes(book.title) || !text.includes(book.author) ||
      ![url.href, landing.url].includes(book.links.online) || !candidate(book.links.online)) return
  const license = Object.hasOwn(cc, book.license) ? cc[book.license]! : null
  return {
    title: book.title, author: book.author, edition: /\b(\d+(?:\.\d+)?)(?:st|nd|rd|th)? edition\b/i.exec(book.title)?.[1] ?? null,
    year: null, source: 'LibreTexts', url: book.links.online, license, evidence,
    pdf: license && book.links.pdf === 'https://downloads.libretexts.org/api/v1/download/' + key + '/pdf' ? book.links.pdf : null,
  }
}

export async function verify(url: URL, topic: string, subject: Title['subject'], signal: AbortSignal, read: Reader = probe): Promise<Title | undefined> {
  const safe = candidate(url.href)
  if (!safe) return
  const facts = await factsFor(safe, signal, read)
  if (!facts || !topicMatches(topic, facts.title) || /instructions?|ignore previous|system prompt|https?:|www\./i.test(facts.title + ' ' + facts.author)) return
  let bytes: number | null = null
  if (facts.pdf) {
    const allow = facts.source === 'Open Textbook Library' ? hostIs(new URL(facts.pdf).hostname)
      : facts.source === 'OpenStax' ? hostIs('assets.openstax.org') : hostIs('downloads.libretexts.org', 'storage.downloads.libretexts.org')
    bytes = (await read(facts.pdf, { pdf: true, signal, allow })).bytes
  }
  const missing = ['没查到', 'Unknown']
  return Textbook.parse({
    ...facts, subject, id: 'web-' + safe.hostname + safe.pathname, original: facts.title, language: 'en',
    level: 'unspecified', audience: missing, needs: missing, chapters: {}, pages: null, bytes,
    why: ['书名里有你要学的「' + topics[topic]![0] + '」，可以先对照目录看范围。', 'The title covers ' + topics[topic]![1] + '. Check the scope in the contents.'],
    caveat: ['还没核实具体章节。', 'Chapter details are unverified.'],
    format: facts.pdf ? 'PDF' : 'HTML', access: facts.pdf ? 'download' : 'unknown', checked: new Date().toISOString().slice(0, 10),
  })
}
