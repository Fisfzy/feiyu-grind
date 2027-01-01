/** 哪些图能上课堂，哪些不要。只看文字、授权和文件头，不联网；图里到底画了什么，由导师看过再挑。 */
import { jpegSize } from '../documents/photoPdf';
import type { Picture } from '../model/lecture/types';

/** 能给导师挑的一张。`shows` 是那篇文章里给它写的图注，比文件自己的说明更切题。 */
export interface FoundPicture extends Omit<Picture, 'src'> {
  readonly pick: string;
  readonly about: string;
  readonly url: string;
}

/** 能自由转发的授权。 */
export const FREE = /^(public domain|pd\b|cc0|cc[ -]by(-sa)?[ -]\d)/i;
/** 课堂上不该出现的。只看文件名和说明，尽量拦，导师挑的时候还会再看一遍。 */
const UNFIT =
  /\b(nud(e|es|ity)|naked|topless|erotic\w*|porn\w*|sex(ual)? (act|position)s?|genital\w*|penis|vulva|corpses?|cadavers?|beheadings?)\b|裸体|色情|情色|尸体/i;
/** 网站的零件和装饰，什么都讲不明白。 */
const JUNK =
  /\b(logos?|icons?|wordmark|emblem|ambox|padlock|barnstar|question[ _]book|clip-?art|wallpapers?|avatar|emoji|mascot)\b|图标|徽标|壁纸|表情包|卡通素材/i;
/** 卖图的网站：预览图都带水印，也不让转用。 */
const STOCK =
  /(^|\.)(shutterstock|istockphoto|gettyimages|alamy|dreamstime|123rf|depositphotos|freepik|vecteezy|pngtree|pinterest|adobestock|stock\.adobe|bigstockphoto|canstockphoto|nipic|58pic|588ku|699pic|ibaotu|vcg|quanjing|paixin|huitu|tukuppt)\./i;

/** 说的是「一张什么样的图」，不是要找的东西。混在搜索词里会搜到讲摄影、讲显微镜的词条。大写的留着，可能是名字（Real Madrid）。 */
const ABOUT_PICTURES =
  /\b(high[ -](resolution|quality|res)|close[ -]?ups?|real|actual|realistic|macro|magnified|enlarged|detailed|labell?ed|photo(s|graphs?|graphy|graphic)?|pictures?|pics?|images?|micrographs?|photomicrographs?|illustrations?|diagrams?|of|the|an?)\b/g;
/** 只留东西的名字。全去掉了就用原来的。 */
export const nameOf = (query: string): string =>
  query
    .replace(ABOUT_PICTURES, ' ')
    .replace(/[^\p{L}\p{N}'-]+/gu, ' ')
    .trim() || query;

/** 词尾不同也算同一个词（cells 和 cell，mitochondria 和 mitochondrion）。 */
const stem = (word: string): string => word.slice(0, Math.max(3, word.length - 2));
const stems = (text: string): string[] => [
  ...new Set((text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []).filter((word) => word.length > 2 && !SMALL.has(word)).map(stem)),
];
const SMALL = new Set([
  'the',
  'and',
  'for',
  'with',
  'that',
  'this',
  'from',
  'are',
  'its',
  'how',
  'why',
  'what',
  'when',
  'where',
  'which',
  'into',
  'than',
  'then',
  'they',
  'learner',
  'see',
  'sees',
  'shows',
  'show',
  'one',
  'two',
  'has',
  'have',
  'not',
  'but',
  'can',
  'more',
]);
/** 标题和说明里有没有提到要找的东西。 */
export function mentions(text: string, name: string): boolean {
  const within = text.toLowerCase();
  return stems(name).some((word) => within.includes(word));
}
/** 提到了要找的东西几个词，占几成。 */
const share = (text: string, words: readonly string[]): number => {
  const within = text.toLowerCase();
  return words.length === 0 ? 0 : words.filter((word) => within.includes(word)).length / words.length;
};
/** 越切题越大。说到要让学习者看见的那一点更要紧：讲这件事的词条里，图注常常不再提它的名字。 */
export const fitOf = (text: string, query: string, see: string): number => share(text, stems(query)) + 2 * share(text, stems(see));

export const unfit = (text: string): boolean => UNFIT.test(text) || JUNK.test(text);
export const isStock = (link: string): boolean => {
  try {
    return STOCK.test(new URL(link).hostname);
  } catch {
    return true;
  }
};

/** 说明里带着网页标签，去掉以后收成一行短的。 */
export const plain = (value: unknown, max: number): string => {
  const text = (typeof value === 'string' ? value : '')
    .replace(/<(style|script)[^>]*>.*?<\/\1>/gis, '')
    .replace(/<[^>]*>/g, ' ')
    .replace(
      /&(amp|lt|gt|quot|nbsp|thinsp|#160|#0?39);/g,
      (_, name: string) => ({ amp: '&', lt: '<', gt: '>', quot: '"', nbsp: ' ', thinsp: ' ', '#160': ' ' })[name] ?? "'",
    )
    .replace(/[\p{Cc}\s]+/gu, ' ')
    .replace(/ ([,.;:)])/g, '$1')
    .trim();
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;
};

function ascii(bytes: Uint8Array, start: number, length: number): string {
  let out = '';
  for (let i = start; i < start + length && i < bytes.length; i += 1) out += String.fromCharCode(bytes[i]!);
  return out;
}

export function pictureMimeOf(bytes: Uint8Array): { readonly mime: string; readonly ext: string } | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return { mime: 'image/jpeg', ext: 'jpg' };
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  )
    return { mime: 'image/png', ext: 'png' };
  const head = ascii(bytes, 0, 6);
  if (head === 'GIF87a' || head === 'GIF89a') return { mime: 'image/gif', ext: 'gif' };
  if (ascii(bytes, 0, 4) === 'RIFF' && ascii(bytes, 8, 4) === 'WEBP') return { mime: 'image/webp', ext: 'webp' };
  return null;
}

export function sizeOf(bytes: Uint8Array): { width: number; height: number } | undefined {
  const type = pictureMimeOf(bytes)?.mime;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (type === 'image/png' && bytes.length >= 24) return { width: view.getUint32(16), height: view.getUint32(20) };
  if (type === 'image/gif' && bytes.length >= 10) return { width: view.getUint16(6, true), height: view.getUint16(8, true) };
  if (type === 'image/webp') {
    const kind = ascii(bytes, 12, 4);
    if (kind === 'VP8L' && bytes.length >= 25) {
      const bits = view.getUint32(21, true);
      return { width: 1 + (bits & 0x3fff), height: 1 + ((bits >> 14) & 0x3fff) };
    }
    if (bytes.length < 30) return undefined;
    if (kind === 'VP8X') {
      const read24 = (start: number) => view.getUint16(start, true) + (bytes[start + 2]! << 16);
      return { width: 1 + read24(24), height: 1 + read24(27) };
    }
    if (kind === 'VP8 ') return { width: view.getUint16(26, true) & 0x3fff, height: view.getUint16(28, true) & 0x3fff };
  }
  const own = type === 'image/jpeg' ? jpegSize(bytes) : undefined;
  return own && { width: own.w, height: own.h };
}
