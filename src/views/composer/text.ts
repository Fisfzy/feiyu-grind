/** Words of the home composer ("What do you want to learn today?"), Chinese and English. */
import type { CourseSource } from '../../contracts/controller';
import type { GrindLocale } from '../../contracts/settings';
import type { ComposerBookKind } from './types';

const zh = {
  newHeading: '今天想学点什么？',
  topic: '想学什么',
  requirements: '要求（选填）',
  requirementsPlaceholder: '比如：我零基础，想这周每天学半小时，能认出校园里的常见植物',
  topicPlaceholders: { short: '想弄懂什么？比如：CPU 是怎么从内存里取数据的', long: '想学会什么？比如：从零开始学 Python', review: '要考什么？比如：明天考高数，极限和导数', paper: '先把论文放进来，PDF、Word 都行' },
  switchLabel: '怎么学',
  material: { 'vault-note': '照着这篇笔记学', selection: '照着选中的几段学', folder: '照着这个文件夹学', text: '照着一段回答学' } satisfies Record<CourseSource['type'], string>,
  dropMaterial: '不用这份材料',
  sayFirst: '先写一句想学什么，再点「开始」。', sayFirstIdeas: '先写一句想学什么。没想好，就点下面现成的。',
  start: '开始', starting: '正在开始…',
  startFailed: '没有开始成功，写好的内容还在，请再试一次。', noWorkspace: '还没有工作区。先在左栏打开一个文件夹，再回来开始。',
  startGone: '给 DSH-Grind 选的模型现在用不了。点右上角的「模型」换一个，再来开始，写好的内容还在。',
  ideasLabel: '没想好？点一个就开始',
  ideas: {
    short: ['CPU 怎么从内存里取数', '为什么天空是蓝的', '导数到底在说什么'],
    long: ['从零开始学 Python', '看懂经济新闻', '英语写作'],
    review: ['高等数学：极限和导数', '有机化学反应', '中国近代史'],
    paper: [],
  },
  kinds: { short: '短时间搞懂', long: '长期自学', review: '复习备考', paper: '读懂一篇论文' },
  kindHints: { short: '今天就想弄明白一件事', long: '从头到尾，扎扎实实学下来', review: '考前带你过一遍，也能期末速通', paper: '放进来，照你的情况讲明白' },

  /** When a course file simply does not work, `startFailed` is said, as with a start that fails. */
  take: {
    take: '导入课程', takeHint: '选别人分享的课程文件，也可以拖进来',
    trouble: { 'not-course': '这不是 DSH-Grind 的课程文件。', newer: '这门课是新版存的，先更新 DSH-Grind。', broken: '文件不完整，让对方重新存一份。' },
  },

  books: {
    put: '放教材、往年卷子或论文', putPaper: '把论文放进来', putBook: '选教材文件',
    putHint: 'PDF、Word、PPT、Markdown、txt、拍的照片，文件夹也行，可以直接拖进来', drop: '松手，放进来', dropHint: '课本、老师的 PPT、自己的笔记、往年卷子、论文都行，拍的照片也行，可以一次放几份',
    reading: '正在读，认一认目录…', remove: '不带这一份',
    size: { pdf: (count: number) => `${count} 页`, word: (count: number) => `${count} 页`, slides: (count: number) => `${count} 张`, photos: (count: number) => `${count} 张照片`, web: (count: number) => `${count} 段`, text: (count: number) => `${count} 段` } satisfies Record<ComposerBookKind, (count: number) => string>,
    chosen: (count: number, unit: '页' | '张' | '段') => (count === 0 ? '还没选要学哪里' : `选了 ${count} ${unit}`), all: '全选', none: '全不选',
    which: '要学哪几章？没勾的不讲。', whichWeb: '照哪几页排课？没勾的不看。', open: (title: string) => `看「${title}」里有哪几节`,
    byPage: '按页码选', byChapter: '按目录选', scope: '哪门课、老师划了哪些章？比如：高数，只考第 1、3、5 章。不写就照勾上的来',
    also: '还有', addSpan: '再加一段不挨着的', dropSpan: (n: number) => `去掉第 ${n} 段`, span: (n: number, label: string) => `第 ${n} 段，${label}`,
    skipped: (count: number) => `另有 ${count} 个文件没收，是别的格式，或是文档旁边的 txt。`,
    beside: (count: number) => `有 ${count} 张图和文档放在一起，怕是封面、插图，先没收。老师划的考试范围也在里面的话，就放进来。`, takeBeside: (count: number) => `放进这 ${count} 张图`,
    leftOut: '一处也没勾，这次不带', unpicked: (names: readonly string[]) => `${names.slice(0, 3).map((name) => `《${name}》`).join('')}${names.length > 3 ? `等 ${names.length} 份` : ''}还没勾要学哪里。这次用不上的，点它右上角的叉拿掉。`,
    noChapters: '选择学习范围', from: '起始位置', until: '到', to: '结束位置',
    some: (count: number) => `有 ${count} 页没有能读的字，多半是图片`,
    much: (count: number) => `已选 ${count} 页。可以按这个范围排课，也可以先挑一两章。`,
    stay: '资料只存在这台电脑上。导师备课时读到哪几页，才把那几页发给模型。',
    topic: '有特别想弄懂的就写在这，不写就照着资料从头学', wait: '还在读…', pick: '先勾上要学的章节', folderFirst: '先挑好文件夹里要放哪几份',
    scan: {
      first: '先把扫描的那一份认出来',
      whole: (count: number, photos: boolean) => (photos ? `${count} 张照片收好了。先在本机识别照片里的文字。` : `这一份是扫描的，${count} 页都是图。先在本机识别文字。`),
      read: (count: number) => `本机离线识别 ${count} 页`,
      reading: '正在本机识别文字…',
    },
    title: (names: readonly string[], chapter: string | undefined) => names.map((name) => `《${name}》`).join('') + (chapter ? ` ${chapter}` : ''),
    examTitle: (names: readonly string[], papers: number, book: boolean) => (book ? `${names.map((name) => `《${name}》`).join('')}和 ${papers} 张往年卷子` : papers === 1 ? `《${names[0]}》` : `《${names[0]}》等 ${papers} 张往年卷子`),
    role: '这一份是什么', roles: { book: '教材、资料', exam: '往年卷子', article: '论文' },
    article: {
      next: '点「开始」以后先问你几句：为什么读、这个方向熟不熟、有多少时间、想怎么学。导师读完论文可能再问两三句，然后照你的情况来讲。',
      topic: '有特别想弄懂的就写在这，比如：第 3 节那条公式到底在干什么', first: '先把论文放进来', which: '哪一份是论文？在上面点一下',
      title: (names: readonly string[]) => (names.length > 1 ? names.map((name) => `《${name}》`).join('') : names.join('')),
      whole: '整本都带上，缺什么翻什么', lookup: '只翻其中几章？不勾就整本都能翻，缺什么翻什么。',
    },
    exam: {
      later: '开始以后再把题一道道剪出来',
      next: '点「开始」以后，导师把考同一个考点的题叠成一摞，你来挑复习哪几摞。', whole: '整本都带上',
      which: '只学其中几章？不勾就整本都能翻，考到哪里翻到哪里。',
      topic: '哪门课、什么时候考，想写就写，不写也能开始',
    },
    trouble: {
      type: '认不出这种文件。能放 PDF、Word、PPT、Markdown、txt 和照片。', empty: '这个文件里没有字。', 'too-big': '文件超过了 DSH 的上传限制。', 'office-size': 'DSH 转换 Word 和 PPT 时每份最多 50 MB。先另存成 PDF 再放进来。', incomplete: '文件没传完，再放一次试试。', heic: '这几张是 iPhone 的 HEIC 照片，这里打不开。先存成 JPG 再放进来。',
      'bad-photo': '有一张照片打不开，换一张再放。', faint: '没认出字来，可能太糊、太暗，或者拍歪得太厉害。拍清楚一点再放一次。',
      locked: '这一份加了密码。先去掉密码，再放进来。', broken: '打不开，文件可能坏了。', heavy: '没能读完。可以另存想学的几页再放进来。', unread: '没读成，这回是 DSH-Grind 的毛病，不是你的文件坏了。把这里截个图发给我们。', 'too-long': '没能读出总页数。',
      'no-office': '这个 DSH 还不会读 Word 和 PPT。先存成 PDF 再放进来。', 'not-converted': '没读成。先存成 PDF 再放进来试试。', 'no-room': '这台电脑的硬盘空间不够，存不下这份文件。腾点地方再放一次。', full: '一门课最多带 24 份。', failed: '没读成，再放一次试试。',
    } as Readonly<Record<string, string>>,
  },

  obsidian: {
    open: '从 Obsidian 选', title: '从库里选笔记',
    keep: '只读库里的文件，不改也不写。读完的字留在本机，导师读到哪几段，才把那几段发给模型。',
    loading: '正在列…', empty: '库里没有找到笔记。也可以直接把文件放进来。', active: '当前笔记',
    importFolder: '导入整个文件夹', folderHint: '整个文件夹', importPicked: (count: number) => `放进选中的 ${count} 篇`,
    none: '没有读成，再试一次。', listFailed: '没能列出库里的笔记。再试一次，或者直接把文件放进来。',
  },

  web: { open: '照网上的课学' },
  textbook: { open: '找教材' },
  both: { open: '网课 / 教材' },
}
export type ComposerCopy = typeof zh

const en: ComposerCopy = {
  newHeading: 'What do you want to learn today?',
  topic: 'What to learn',
  requirements: 'Requirements (optional)',
  requirementsPlaceholder: 'I am a beginner, can study 30 minutes a day this week, and want to identify common campus plants',
  topicPlaceholders: { short: 'What do you want to understand? e.g. how a CPU reads data from memory', long: 'What do you want to learn? e.g. Python from scratch', review: 'What is the exam about? e.g. calculus tomorrow: limits and derivatives', paper: 'Add the paper first, as a PDF or Word file' },
  switchLabel: 'How to learn',
  material: { 'vault-note': 'Based on this note', selection: 'Based on the selected text', folder: 'Based on this folder', text: 'Based on an answer' },
  dropMaterial: 'Do not use this material',
  sayFirst: 'Say what you want to learn, then press Start.', sayFirstIdeas: 'Say what you want to learn, or pick one of the topics below.',
  start: 'Start', starting: 'Starting…',
  startFailed: 'That did not start. Your text is still here, so please try again.', noWorkspace: 'There is no workspace yet. Open a folder in the sidebar first.',
  startGone: 'The model you chose for DSH-Grind is not available now. Choose another one under “Model” at the top right, then start again. Your text is still here.',
  ideasLabel: 'Not sure yet? Pick one to start',
  ideas: {
    short: ['How a CPU reads from memory', 'Why the sky is blue', 'What a derivative really means'],
    long: ['Python from scratch', 'Reading economic news', 'English writing'],
    review: ['Calculus: limits and derivatives', 'Organic chemistry reactions', 'The Roman Empire'],
    paper: [],
  },
  kinds: { short: 'Get it quickly', long: 'Study it properly', review: 'Prepare for an exam', paper: 'Read a paper' },
  kindHints: { short: 'Understand one thing today', long: 'Start to finish, step by step', review: 'Go over it before the exam, or sprint', paper: 'Add one and have it explained your way' },

  take: {
    take: 'Import a course', takeHint: 'Choose a course file someone shared, or drop it here',
    trouble: { 'not-course': 'This is not a DSH-Grind course file.', newer: 'Saved by a newer version. Update DSH-Grind first.', broken: 'The file is incomplete. Ask them to save it again.' },
  },

  books: {
    put: 'Add a textbook, past papers or a research paper', putPaper: 'Add the paper', putBook: 'Choose a textbook file',
    putHint: 'PDF, Word, PowerPoint, Markdown, text files, photos or a whole folder. You can also drop them here', drop: 'Let go to add it', dropHint: 'Textbooks, slides, your own notes, past exam papers, research papers or photos of them, several at once if you like',
    reading: 'Reading it and finding the contents…', remove: 'Leave this one out',
    size: { pdf: (count) => (count === 1 ? '1 page' : `${count} pages`), word: (count) => (count === 1 ? '1 page' : `${count} pages`), slides: (count) => (count === 1 ? '1 slide' : `${count} slides`), photos: (count) => (count === 1 ? '1 photo' : `${count} photos`), web: (count) => (count === 1 ? '1 part' : `${count} parts`), text: (count) => (count === 1 ? '1 part' : `${count} parts`) },
    chosen: (count, _unit) => (count === 0 ? 'nothing chosen yet' : `${count} chosen`), all: 'Select all', none: 'Clear',
    which: 'Which chapters? The rest will not be taught.', whichWeb: 'Which pages should the course follow? The rest are left out.', open: (title) => `Show the sections of “${title}”`,
    byPage: 'Choose by page', byChapter: 'Choose chapters', scope: 'Which course, and which chapters are on the exam? For example: calculus, only chapters 1, 3 and 5',
    also: 'and', addSpan: 'Add another range', dropSpan: (n) => `Remove range ${n}`, span: (n, label) => `Range ${n}, ${label.toLowerCase()}`,
    skipped: (count) => `${count} other ${count === 1 ? 'file was' : 'files were'} skipped: other formats, or text files next to documents.`,
    beside: (count) => `${count} ${count === 1 ? 'picture sits' : 'pictures sit'} next to the documents and ${count === 1 ? 'was' : 'were'} left out as likely covers or figures. If one shows what the exam covers, add it.`, takeBeside: (count) => `Add ${count === 1 ? 'this picture' : `these ${count} pictures`}`,
    leftOut: 'nothing ticked, so left out this time', unpicked: (names) => `Nothing chosen yet in ${names.slice(0, 3).join(', ')}${names.length > 3 ? ` and ${names.length - 3} more` : ''}. If you do not need one this time, remove it with the cross at its top right.`,
    noChapters: 'Learn from', from: 'Range start', until: 'to', to: 'Range end',
    some: (count) => `${count} ${count === 1 ? 'page has' : 'pages have'} no readable text, probably pictures`,
    much: (count) => `You selected ${count} pages. Use this range or start with a chapter or two.`,
    stay: 'Your files stay on this computer. Only the pages the tutor reads for a lesson are sent to the model.',
    topic: 'Anything you really want to understand? Leave it empty to go through the material', wait: 'Reading…', pick: 'Tick the chapters first', folderFirst: 'Choose which files from the folder to add first',
    scan: {
      first: 'Have the scan read first',
      whole: (count, photos) => (photos ? `${count} ${count === 1 ? 'photo' : 'photos'} added. Recognize the text on this Mac first.` : `This scan contains ${count} ${count === 1 ? 'page' : 'pages'} of images. Recognize the text on this Mac first.`),
      read: (count) => (count === 1 ? 'Read 1 page offline on this Mac' : `Read ${count} pages offline on this Mac`),
      reading: 'Reading words offline…',
    },
    title: (names, chapter) => names.join(' + ') + (chapter ? `: ${chapter}` : ''),
    examTitle: (names, papers, book) => (book ? `${names.join(' + ')} and ${papers} past ${papers === 1 ? 'paper' : 'papers'}` : papers === 1 ? names[0]! : `${names[0]} and ${papers - 1} more past ${papers === 2 ? 'paper' : 'papers'}`),
    role: 'What is this', roles: { book: 'Textbook or notes', exam: 'Past exam', article: 'Research paper' },
    article: {
      next: 'After you press Start you get a few questions: why you read it, how well you know the field, how much time you have and how you like to learn. The tutor reads the paper, may ask two or three more, and then teaches it to suit you.',
      topic: 'Anything you really want to understand? For example: what the formula in section 3 does', first: 'Add the paper first', which: 'Which one is the paper? Choose it above',
      title: (names) => names.join(' + '),
      whole: 'the whole book, to look things up', lookup: 'Only some chapters? Leave them empty and the tutor looks up whatever you are missing.',
    },
    exam: {
      later: 'The questions are cut out after you start',
      next: 'After you press Start, the tutor stacks questions on the same topic together, and you choose which stacks to review.', whole: 'the whole book',
      which: 'Only some chapters? Leave them empty and the tutor looks up whatever the papers ask.',
      topic: 'Which course, and when is the exam? Leave it empty if you like',
    },
    trouble: {
      type: 'This kind of file cannot be read. PDF, Word, PowerPoint, Markdown, text files and photos work.', empty: 'There are no words in this file.', 'too-big': 'This exceeds the DSH upload limit.', 'office-size': 'DSH can convert Word and PowerPoint files up to 50 MB. Save it as a PDF first.', incomplete: 'The upload was interrupted. Please try again.', heic: 'These are HEIC photos from an iPhone, which cannot be opened here. Save them as JPG first.',
      'bad-photo': 'One of the photos would not open. Try another one.', faint: 'No words could be read. The picture may be too blurry, dark or tilted. Take a clearer one and add it again.',
      locked: 'This file has a password. Remove it first, then add the file again.', broken: 'It would not open. The file may be damaged.', heavy: 'Reading stopped. You can save a few pages separately and add them.', unread: 'That did not work. The fault is in DSH-Grind, not in your file. Please send us a screenshot of this.', 'too-long': 'Could not determine the page count.',
      'no-office': 'This version of DSH cannot read Word or PowerPoint yet. Save it as a PDF first.', 'not-converted': 'That did not work. Save it as a PDF and try again.', 'no-room': 'The disk on this computer is full. Free up some space and add it again.', full: 'A course can use 24 files at most.', failed: 'That did not work. Please add it again.',
    },
  },

  obsidian: {
    open: 'Import from Obsidian', title: 'Pick notes from a vault',
    keep: 'Files are only read, never changed. The text stays on this device; it goes to the model only as the tutor reads each part.',
    loading: 'Listing…', empty: 'No notes were found in the vault. You can also add files directly.', active: 'Current note',
    importFolder: 'Import this folder', folderHint: 'whole folder', importPicked: (count) => `Import ${count} selected`,
    none: 'Nothing was added. Please try again.', listFailed: 'The notes could not be listed. Try again, or add files directly.',
  },

  web: { open: 'Follow an online course' },
  textbook: { open: 'Find a textbook' },
  both: { open: 'Online course / textbook' },
}

export const composerText = (locale: GrindLocale): ComposerCopy => (locale === 'zh' ? zh : en)
