/**
 * 整个文件夹放进来：选的、拖的都在这里挑一遍。
 *
 * - 有的教材一章一个文件，散在几层文件夹里，所以里面的文件夹也看。按名字里的数排，第 2 章在第 10 章前面。
 * - 全是照片的文件夹，照片拼成一份，用文件夹的名字。旁边放着 PDF、Word 的，照片多半是封面和插图，先不收；也可能是老师划的范围，所以说一声有几张，点一下就收。
 * - 旁边放着 PDF、Word 的 txt 多半是说明，也不收；全是 txt 的才收。Markdown 都收。
 */
import { isMarkdown, isPaged, isPicture, isText } from '../../core/model/book/formats'

export interface Found { readonly file: File; /** 在文件夹里的位置，像 `教材/第一章/1.pdf`。 */ readonly path: string }
export interface Sorted { readonly docs: readonly { readonly file: File; readonly name: string }[]; readonly photos: readonly { readonly name: string; readonly files: readonly File[] }[]; /** 和文档放在一起的图片，先不收，他点了才收。 */ readonly beside: readonly File[]; /** 认不得的、没收的有几个。 */ readonly skipped: number }

/** 选错了、把整块硬盘拖进来，也不会一直找下去。 */
const MOST = 3000
const DEEP = 8
const isDoc = (path: string): boolean => isPaged(path) || isMarkdown(path)
/** 系统自己放的、Word 打开时留下的临时文件，还有写代码的项目里装的别人的东西，不算学习者的。 */
const isJunk = (path: string): boolean => path.split('/').some((part) => /^(\.|~\$|__MACOSX$|node_modules$|Thumbs\.db$|desktop\.ini$)/i.test(part))
const partsOf = (path: string): string[] => path.split('/')

export function sortFolder(found: readonly Found[]): Sorted {
  const own = found.filter(({ path }) => !isJunk(path)).sort((a, b) => a.path.localeCompare(b.path, undefined, { numeric: true }))
  const placeOf = (path: string): string => partsOf(path).slice(0, -1).join('/')
  const withDocs = new Set(own.filter(({ path }) => isDoc(path)).map(({ path }) => placeOf(path)))
  const docs = own.filter(({ path }) => isDoc(path) || (isText(path) && !withDocs.has(placeOf(path))))
  const albums = new Map<string, File[]>()
  for (const { file, path } of own) if (isPicture(path) && !withDocs.has(placeOf(path))) albums.set(placeOf(path), [...albums.get(placeOf(path)) ?? [], file])
  const photos = [...albums].map(([place, files]) => ({ name: partsOf(place).at(-1) ?? '', files }))
  const beside = own.filter(({ path }) => isPicture(path) && withDocs.has(placeOf(path))).map(({ file }) => file)
  const times = new Map<string, number>()
  for (const { file } of docs) times.set(file.name, (times.get(file.name) ?? 0) + 1)
  return {
    // 几个文件夹里都有「1.pdf」的，前面写上文件夹的名字才分得清
    docs: docs.map(({ file, path }) => ({ file, name: times.get(file.name)! > 1 ? partsOf(path).slice(-2).join(' ') : file.name })),
    photos,
    beside,
    skipped: own.length - docs.length - beside.length - photos.reduce((sum, { files }) => sum + files.length, 0),
  }
}

/** 「选文件夹」选来的。 */
export const chosenFolder = (files: readonly File[]): Found[] => files.map((file) => ({ file, path: file.webkitRelativePath || file.name }))

/** 拖进来的里面有文件夹，才走这条路。要在松手的那一刻就叫，晚了浏览器就收回去了。 */
export function droppedFolders(items: DataTransferItemList | undefined): FileSystemEntry[] | undefined {
  const entries = [...items ?? []].flatMap((item) => { const entry = item.kind === 'file' ? item.webkitGetAsEntry?.() : null; return entry ? [entry] : [] })
  return entries.some(({ isDirectory }) => isDirectory) ? entries : undefined
}
/** 一层一层地找。读不了的跳过去。 */
export async function walkFolders(entries: readonly FileSystemEntry[]): Promise<Found[]> {
  const out: Found[] = []
  const walk = async (entry: FileSystemEntry, before: string, depth: number): Promise<void> => {
    const path = before + entry.name
    if (out.length >= MOST || isJunk(path)) return
    if (entry.isFile) {
      const file = await new Promise<File | undefined>((resolve) => { (entry as FileSystemFileEntry).file(resolve, () => resolve(undefined)) })
      if (file) out.push({ file, path })
    } else if (depth < DEEP) {
      const reader = (entry as FileSystemDirectoryEntry).createReader()
      // 一次最多给 100 个，要到给空了为止
      for (;;) {
        const some = await new Promise<FileSystemEntry[]>((resolve) => { reader.readEntries(resolve, () => resolve([])) })
        if (some.length === 0) return
        for (const one of some) await walk(one, `${path}/`, depth + 1)
        if (out.length >= MOST) return
      }
    }
  }
  for (const entry of entries) await walk(entry, '', 0)
  return out
}
