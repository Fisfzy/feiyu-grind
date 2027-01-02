import { lookup } from 'node:dns/promises';
import { BlockList, isIP } from 'node:net';
import { promisify } from 'node:util';
import { brotliDecompress, gunzip, inflate } from 'node:zlib';

import { type RawSend, requestUrlSend } from './request';
import { raceAbort } from './timeout';

const UNPACK = {
  gzip: promisify(gunzip),
  'x-gzip': promisify(gunzip),
  deflate: promisify(inflate),
  br: promisify(brotliDecompress),
} as const;
const UNPACKED = 4 * 1024 * 1024;

async function unpacked(data: Buffer, encoding: string, most: number): Promise<Buffer> {
  let out = data;
  for (const one of encoding
    .toLowerCase()
    .split(',')
    .map((name) => name.trim())
    .reverse()) {
    if (one === '' || one === 'identity') continue;
    if (!Object.hasOwn(UNPACK, one)) throw new Error(`unknown encoding ${one}`);
    // Electron can return decoded bytes with the original Content-Encoding.
    // Only inflate actual gzip/zlib streams, keeping size and corruption errors intact.
    if ((one === 'gzip' || one === 'x-gzip') && (out[0] !== 0x1f || out[1] !== 0x8b)) continue;
    if (one === 'deflate' && (out.length < 2 || (out[0]! & 0x0f) !== 8 || out.readUInt16BE(0) % 31 !== 0)) continue;
    out = await UNPACK[one as keyof typeof UNPACK](out, { maxOutputLength: most });
  }
  return out;
}

const reserved = new BlockList();
for (const block of [
  '0.0.0.0/8', '10.0.0.0/8', '100.64.0.0/10', '127.0.0.0/8', '169.254.0.0/16', '172.16.0.0/12',
  '192.0.0.0/24', '192.0.2.0/24', '192.88.99.0/24', '192.168.0.0/16', '198.18.0.0/15', '198.51.100.0/24',
  '203.0.113.0/24', '224.0.0.0/3', '2001::/23', '2001:db8::/32', '2002::/16', '3fff::/20',
]) {
  const [address, bits] = block.split('/');
  reserved.addSubnet(address!, Number(bits), address!.includes(':') ? 'ipv6' : 'ipv4');
}

export function isPublic(address: string): boolean {
  const family = isIP(address);
  if (family === 4) return !reserved.check(address);
  return family === 6 && /^[23][a-f\d]{3}:/i.test(address) && !reserved.check(address, 'ipv6');
}

const virtual = new BlockList();
virtual.addSubnet('198.18.0.0', 15);
const isVirtual = (address: string): boolean => isIP(address) === 4 && virtual.check(address);

export interface Reply {
  readonly status: number;
  readonly data: Buffer;
  readonly location?: string | undefined;
  readonly size?: number | undefined;
  readonly type?: string | undefined;
  readonly encoding?: string | undefined;
}

export type Load = (url: URL, address: string, pdf: boolean, signal: AbortSignal) => Promise<Reply>;

export const LIMIT = 1024 * 1024;
const PREFIX = 1024;

/**
 * Default network hop backed by Obsidian `requestUrl()` (never native fetch).
 * Obsidian follows redirects internally, so `probe` pre-validates the URL and every
 * resolved address before calling this hop, and caps the decoded payload size.
 */
export function requestUrlLoad(send: RawSend = requestUrlSend, most = LIMIT, patience = 9000): Load {
  return async (url, _address, pdf, signal) => {
    const reply = await send({
      url: url.href,
      method: 'GET',
      headers: {
        'Accept-Encoding': 'identity',
        'User-Agent': 'Mozilla/5.0 (compatible; DSH-Grind)',
        ...(pdf ? { Range: `bytes=0-${PREFIX - 1}` } : {}),
      },
      timeoutMs: patience,
      signal,
    });
    const { status, headers } = reply;
    const contentRange = headers['content-range']?.split('/')[1];
    const rawSize = Number(contentRange ?? (status === 200 ? headers['content-length'] : undefined));
    const size = Number.isSafeInteger(rawSize) && rawSize > 0 ? rawSize : undefined;
    if (status !== 200 && status !== 206) return { status, data: Buffer.alloc(0), location: headers['location'], type: headers['content-type'] };
    const slice = pdf ? reply.bytes.subarray(0, PREFIX) : reply.bytes;
    if (reply.bytes.byteLength > most && !pdf) throw new Error('too large');
    return {
      status,
      data: Buffer.from(slice),
      location: headers['location'],
      size,
      type: headers['content-type'],
      encoding: headers['content-encoding'],
    };
  };
}

function textOf(data: Buffer, type = ''): string {
  const named =
    /charset\s*=\s*["']?([\w-]+)/i.exec(type)?.[1] ??
    /<meta[^>]{0,200}charset\s*=\s*["']?([\w-]+)/i.exec(data.subarray(0, 4096).toString('latin1'))?.[1];
  try {
    return new TextDecoder(named ?? 'utf-8').decode(data);
  } catch {
    return data.toString('utf8');
  }
}

export interface ProbeOptions {
  readonly pdf?: boolean;
  readonly patience?: number;
  readonly allow?: (url: URL) => boolean;
  readonly signal?: AbortSignal;
  readonly resolve?: (name: string) => Promise<string[]>;
  readonly read?: Load;
}

export async function probe(
  link: string,
  options: ProbeOptions = {},
): Promise<{ url: string; text: string; bytes: number | null }> {
  const { url, data, size, type } = await reach(link, options);
  if (options.pdf) {
    if (/html|json/i.test(type ?? '') || !/^%PDF-\d\.\d/.test(data.subarray(0, 9).toString('latin1'))) {
      throw new Error('not a PDF');
    }
  } else if (/^%PDF-/.test(data.subarray(0, 5).toString('latin1'))) {
    throw new Error('a PDF');
  } else if (/\/(login|signin|sign-in)(\/|$)/i.test(url.pathname)) {
    throw new Error('not a book page');
  }
  return { url: url.href, text: options.pdf ? '' : textOf(data, type), bytes: size ?? null };
}

/** Download a complete file through the same public-address and redirect checks as a page probe. */
export async function bytesAt(link: string, options: Omit<ProbeOptions, 'pdf'> & { readonly most: number }): Promise<Buffer> {
  return (await reach(link, options)).data;
}

async function reach(link: string, options: ProbeOptions & { readonly most?: number }) {
  const {
    pdf = false,
    most = LIMIT,
    patience = 9000,
    read = requestUrlLoad(requestUrlSend, most, patience),
    resolve = async (host: string) => (await lookup(host, { all: true })).map(({ address }) => address),
  } = options;
  const timeout = AbortSignal.timeout(patience);
  const signal = options.signal ? AbortSignal.any([options.signal, timeout]) : timeout;
  let url = new URL(link);
  for (let redirects = 0; redirects <= 4; redirects++) {
    signal.throwIfAborted();
    const host = url.hostname.replace(/^\[|\]$/g, '');
    if (
      !['https:', 'http:'].includes(url.protocol) ||
      url.port ||
      url.username ||
      url.password ||
      url.href.length > 4096 ||
      /(^|\.)(localhost|local|internal|home|lan|arpa|onion)\.?$/i.test(host) ||
      options.allow?.(url) === false
    ) {
      throw new Error('blocked URL');
    }
    const addresses = isIP(host) ? [host] : await raceAbort(resolve(host), signal);
    const proxied = !isIP(host) && addresses.some(isVirtual);
    if (!addresses.length || !addresses.every((one) => isPublic(one) || (proxied && isVirtual(one)))) {
      throw new Error('blocked address');
    }
    if (proxied && url.protocol === 'http:') {
      url = new URL(url.href.replace(/^http:/, 'https:'));
      continue;
    }
    const address = addresses.find((one) => isIP(one) === 4) ?? addresses[0]!;
    const { status, data: rawData, location, size, type, encoding } = await raceAbort(read(url, address, pdf, signal), signal);
    if ([301, 302, 303, 307, 308].includes(status) && location) {
      const next = new URL(location, url);
      if (url.protocol === 'https:' && next.protocol !== 'https:') throw new Error('insecure redirect');
      url = next;
      continue;
    }
    if (status !== 200 && !(pdf && status === 206)) throw new Error(`HTTP ${status}`);
    if (!rawData.length || rawData.length > most) throw new Error('bad size');
    const data = encoding && !pdf ? await raceAbort(unpacked(rawData, encoding, options.most ?? UNPACKED), signal) : rawData;
    return { url, data, size, type };
  }
  throw new Error('too many redirects');
}
