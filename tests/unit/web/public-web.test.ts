import { expect, it, vi } from 'vitest'

import { isPublic, probe } from '@/core/web/public-web'

const resolve = async () => ['93.184.216.34']
const url = 'https://textbooks.example/read'
const data = Buffer.from('%PDF-1.7\n')
const read = vi.fn(async () => ({ status: 206, data, size: 10000 }))

it('只连接核过的公网地址，混有内网地址、跳到内网或反复跳转都拦住', async () => {
  for (const ip of ['127.1.2.3', '10.2.3.4', '169.254.169.254', '100.64.0.1', '198.18.0.2', '192.168.1.1', '172.31.0.1', '::', '::1', 'fe80::2', 'fc00::1', '::ffff:7f00:1', '2002:7f00:1::', '64:ff9b::7f00:1']) expect(isPublic(ip)).toBe(false)
  expect(isPublic('2606:4700:4700::1111')).toBe(true)
  for (const link of ['file:///tmp/test', 'http://2130706433/', 'http://[::1]', 'http://u:p@book.example/', 'https://127.1', 'http://foo.local']) {
    await expect(probe(link, { read, resolve })).rejects.toThrow(/blocked/)
  }
  await expect(probe(url, { read, resolve: async () => [...await resolve(), '10.0.0.1'] })).rejects.toThrow(/blocked/)
  expect(read).not.toHaveBeenCalled()
  const redirect = (location: string) => vi.fn(async () => ({ status: 302, location, data }))
  const hop = redirect('https://192.168.2.3/read')
  await expect(probe(url, { resolve, read: hop })).rejects.toThrow(/blocked/)
  expect(hop).toHaveBeenCalledTimes(1)
  const loop = redirect('/again')
  await expect(probe(url, { resolve, read: loop })).rejects.toThrow(/redirects/)
  expect(loop).toHaveBeenCalledTimes(5)
})

it('断网、无响应、坏链接、过大响应和伪装成 PDF 的登录页', async () => {
  const pdf = true
  await expect(probe(url, { resolve: async () => { throw new Error('offline') }, read })).rejects.toThrow('offline')
  await expect(probe(url, { resolve: () => new Promise(() => {}), signal: AbortSignal.timeout(10), read })).rejects.toThrow('cancelled')
  for (const status of [403, 404, 502]) await expect(probe(url, { resolve, pdf, read: async () => ({ status, data }) })).rejects.toThrow('HTTP')
  await expect(probe(url, { resolve, read: async () => ({ status: 200, data: Buffer.alloc(1024 * 1024 + 1) }) })).rejects.toThrow('size')
  await expect(probe(url, { resolve, pdf, read: async () => ({ status: 200, type: 'application/pdf', data: Buffer.from('<html>Login</html>') }) })).rejects.toThrow('not a PDF')
  await expect(probe(url, { resolve, pdf, read })).resolves.toMatchObject({ bytes: 10000, text: '' })
  expect(read).toHaveBeenCalledWith(new URL(url), '93.184.216.34', true, expect.anything())
})
