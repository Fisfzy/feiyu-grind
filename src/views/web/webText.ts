import type { WebLocale } from '../../core/web/service';

const SEARCH_YUAN = 5 / 1000;
const FETCH_YUAN = 5 / 1000;

interface FinderCopy {
  readonly open: string;
  readonly lead: string;
  readonly ask: string;
  readonly search: string;
  readonly searching: string;
  readonly cost: string;
  readonly sends: string;
  readonly kinds: Record<'syllabus' | 'exam', string>;
  readonly none: Record<'syllabus' | 'exam', string>;
  readonly missed: Record<'syllabus' | 'exam', string>;
  readonly unpicked: string;
  readonly page: string;
  readonly add: (count: number) => string;
  readonly full: string;
  readonly books: string;
  readonly checked: string;
  readonly access: Readonly<Record<string, string>>;
}

export interface WebCopy {
  readonly find: FinderCopy;
  readonly open: string;
  readonly which: string;
  readonly pick: string;
  readonly keep: string;
  readonly ask: string;
  readonly read: string;
  readonly free: string;
  readonly guide: string;
  readonly guideFrom: string;
  readonly look: string;
  readonly take: string;
  readonly taken: string;
  readonly facts: (facts: { readonly school: string; readonly hard: number; readonly hours: string }) => string;
  readonly need: (what: string) => string;
  readonly search: string;
  readonly searching: string;
  readonly cost: string;
  readonly sends: string;
  readonly offline: string;
  readonly hits: string;
  readonly empty: string;
  readonly refused: string;
  readonly pdf: string;
  readonly again: string;
  readonly pages: (count: number) => string;
  readonly paid: string;
  readonly directBy: string;
  readonly site: string;
  readonly trouble: Readonly<Record<string, string>>;
}

const zh: WebCopy = {
  find: {
    open: '找考纲和往年卷', lead: '有考纲和往年卷，哪些是重点才说得准。找不到也能开始，只是重点靠估计。', ask: '学校、课名，或者是什么考试，比如「浙江大学 数据结构 期末」',
    search: '搜考纲和往年卷', searching: '正在搜和挑…', cost: `搜 2 次约 ${2 * SEARCH_YUAN} 元，从你的 DeepSeek 余额扣，金额以账单为准。搜完用你平时的模型挑一遍，另算。`, sends: '搜的是这两句：',
    kinds: { syllabus: '考纲', exam: '往年卷' }, none: { syllabus: '没找到合适的考纲。', exam: '没找到合适的往年卷。' }, missed: { syllabus: '考纲没搜成，可以再搜一次，只补这一类。', exam: '往年卷没搜成，可以再搜一次，只补这一类。' },
    unpicked: '模型没挑成，下面是按来源排的，先点开看看。', page: '这是网页，剪不成题。里面有文件的话，下好再放进来。', add: (count: number): string => (count > 0 ? `放进来（${count} 份）` : '勾了再放进来'), full: '放不下更多了。',
    books: '教材', checked: '出处核对过，要自己去下载或借', access: { download: '免费 PDF', online: '免费在线看', buy: '要买或借', unknown: '' },
  },
  open: '照网上的课学',
  which: '想跟哪门课？',
  pick: '挑一门课，或者贴一个网址',
  keep: '读到的文字留在本机。导师用到哪几段，才把那几段发给模型。',
  ask: '贴课程网页或 B 站分集课的网址，或者写想学什么，比如「操作系统」',
  read: '读这个网址',
  free: '不花钱，直接从这台电脑去读。只读公开网页，不带 Cookie 或登录信息，也不运行网页脚本。',
  guide: '可以跟的公开课',
  guideFrom: '选自 CS 自学指南',
  look: '看看网站',
  take: '照它排课',
  taken: '放好了',
  facts: ({ school, hard, hours }) => [school, hours && `约 ${hours} 小时`, hard > 0 && `难度 ${hard}/5`].filter(Boolean).join(' · '),
  need: (what) => `要先会：${what}`,
  search: '用 DeepSeek 搜课程',
  searching: '正在搜…',
  cost: `搜一次约 ${SEARCH_YUAN} 元，从你的 DeepSeek 余额扣，金额以账单为准。`,
  sends: '只发出这一句：',
  offline: 'DeepSeek 搜索和付费读网页需要在 Obsidian 设置里配置 DeepSeek API Key（存在系统安全存储 SecretStorage 中）。贴公开网址免费直读不受影响。',
  hits: 'DeepSeek 搜到的',
  empty: '没有可显示的结果。换个说法再试试。',
  refused: 'DeepSeek 没接这句话。换个说法再试试。',
  pdf: '也可以把网页存成 PDF，再把文件放进来。',
  again: `请 DeepSeek 读这个网址（约 ${FETCH_YUAN} 元，从 DeepSeek 余额扣）`,
  pages: (count) => `读了 ${count} 个网页`,
  paid: '正文是 DeepSeek 读来的',
  directBy: '免费直连读取',
  site: '打开网站',
  trouble: {
    'web-link': '这不像一个能打开的网址，看看有没有少写什么。',
    'web-pdf': '这个地址是一份 PDF。先下载，再把文件放进来。',
    'web-closed': '这个网站没打开。可能要登录，也可能不让程序读。',
    'web-thin': '网页打开了，可是几乎没有字。这种网页多半要运行脚本才显示内容。',
    'web-video': '视频里讲的话读不到。B 站的课，有分集目录的才读得成。别的视频，可以把讲义或字幕存成文件放进来。',
    'ds-no-key': '请在 Obsidian 设置中检查 DeepSeek API Key 是否已填写或仍然有效。',
    'ds-no-balance': 'DeepSeek 账号余额不够。',
    'ds-busy': 'DeepSeek 那边正忙，过一会儿再试。',
    'ds-refused': 'DeepSeek 也没能读到。可以把内容存成 PDF 放进来。',
    'ds-failed': '没能收到完整结果。请先核对 DeepSeek 账单，再决定要不要重试。',
    'confirmation-required': '需要先确认价格后再执行这一步。',
    'invalid-input': '输入不符合要求：搜索词 2–120 字，或填写有效网址。',
  },
};

const en: WebCopy = {
  find: {
    open: 'Find a syllabus and past papers', lead: 'With a syllabus and past papers, the tutor can tell what matters most. You can start without them, but the focus will be a guess.', ask: 'School and course, or the exam, such as “AP Chemistry”',
    search: 'Search for both', searching: 'Searching and choosing…', cost: `2 searches, about ¥${2 * SEARCH_YUAN}, charged to your DeepSeek balance at the current rate. Your usual model then goes through the results, which costs extra.`, sends: 'Searches sent:',
    kinds: { syllabus: 'Syllabus', exam: 'Past papers' }, none: { syllabus: 'No suitable syllabus found.', exam: 'No suitable past papers found.' }, missed: { syllabus: 'The syllabus search failed. Search again to fill in just this part.', exam: 'The past paper search failed. Search again to fill in just this part.' },
    unpicked: 'The model could not choose, so these are ordered by source. Look before you add.', page: 'This is a web page, so its questions cannot be cut out. If it offers a file, download that and add it.', add: (count) => (count > 0 ? `Add ${count} ${count === 1 ? 'item' : 'items'}` : 'Tick what you want first'), full: 'There is no room for more.',
    books: 'Textbooks', checked: 'Sources checked. Download or borrow one yourself.', access: { download: 'Free PDF', online: 'Free online', buy: 'Buy or borrow', unknown: '' },
  },
  open: 'Follow an online course',
  which: 'Which course would you like to follow?',
  pick: 'Choose a course or paste a link',
  keep: 'The text stays on this device. It goes to the model only as the tutor reads each part.',
  ask: 'Paste a link, or type a subject such as “operating systems”',
  read: 'Read this page',
  free: 'Free. Read directly from this computer. Public pages only, without cookies or sign-ins; page scripts never run.',
  guide: 'Open courses you can follow',
  guideFrom: 'From the CS self-learning guide',
  look: 'Visit',
  take: 'Plan from this',
  taken: 'Added',
  facts: ({ school, hard, hours }) => [school, hours && `about ${hours} hours`, hard > 0 && `difficulty ${hard}/5`].filter(Boolean).join(' · '),
  need: (what) => `Know first: ${what}`,
  search: 'Search with DeepSeek',
  searching: 'Searching…',
  cost: `About ¥${SEARCH_YUAN} per search, charged to your DeepSeek balance at the current rate.`,
  sends: 'Only this is sent:',
  offline: 'DeepSeek search and paid page reading need a DeepSeek API key saved in SecretStorage in Obsidian settings. Reading a public link directly still works for free.',
  hits: 'Found by DeepSeek',
  empty: 'No results to show. Try other words.',
  refused: 'DeepSeek did not accept these words. Try other words.',
  pdf: 'You can also save the page as a PDF and add the file.',
  again: `Send this link to DeepSeek to read (about ¥${FETCH_YUAN}, charged to your DeepSeek balance)`,
  pages: (count) => `${count} web ${count === 1 ? 'page' : 'pages'} read`,
  paid: 'text read by DeepSeek',
  directBy: 'Read free and directly',
  site: 'Open website',
  trouble: {
    'web-link': 'This does not look like a working link. Check whether something is missing.',
    'web-pdf': 'This address is a PDF. Download it first, then add the file.',
    'web-closed': 'The website did not open. It may need a sign-in or block programs.',
    'web-thin': 'The page opened but has almost no words. It probably needs scripts to show its content.',
    'web-video': 'Spoken words in videos cannot be read. For Bilibili courses, only multi-part episode lists can be read; for other videos, save slides or transcripts as files instead.',
    'ds-no-key': 'Check your DeepSeek API key in Obsidian settings.',
    'ds-no-balance': 'Your DeepSeek balance is too low.',
    'ds-busy': 'DeepSeek is busy. Try again soon.',
    'ds-refused': 'DeepSeek could not read it either. You can save the content as a PDF and add that.',
    'ds-failed': 'The result was incomplete. Check your DeepSeek bill before retrying.',
    'confirmation-required': 'Explicit confirmation is required for this paid step.',
    'invalid-input': 'Invalid input: use 2–120 characters for a topic or a valid URL.',
  },
};

export const webCopy = (locale: WebLocale): WebCopy => (locale === 'zh' ? zh : en);

export interface TextbookCopy {
  readonly heading: string;
  readonly best: string;
  readonly before: string;
  readonly noAutoDownload: string;
  readonly searchUse: string;
  readonly searchTerms: string;
  readonly searchOnline: string;
  readonly searchingOnline: string;
  readonly localEmpty: string;
  readonly author: string;
  readonly originalTitle: string;
  readonly edition: string;
  readonly checked: string;
  readonly format: string;
  readonly year: string;
  readonly pages: string;
  readonly chapterPages: string;
  readonly audience: string;
  readonly needs: string;
  readonly caveat: string;
  readonly source: string;
  readonly license: string;
  readonly licenseFreeUnknown: string;
  readonly licenseUnknown: string;
  readonly missing: string;
  readonly print: string;
  readonly statuses: Readonly<Record<string, string>>;
}

const tbZh: TextbookCopy = {
  heading: '推荐教材',
  best: '首选',
  before: '读这本前',
  noAutoDownload: '点链接会在浏览器打开官方页面；插件不会自动下载教材文件。下载好以后把文件拖入书架。',
  searchUse: '联网找书会调用 1 次搜索，可能用掉搜索额度，并访问候选教材官网核对书目。不会发送你的个人信息或文件名。搜索词是',
  searchTerms: '：',
  searchOnline: '联网找书',
  searchingOnline: '正在联网找书并核对官网…',
  localEmpty: '书单里暂时没有正好对得上的教材。',
  author: '作者',
  originalTitle: '原名',
  edition: '版次',
  checked: '核实日期',
  format: '格式',
  year: '年份',
  pages: '页数',
  chapterPages: '本章页数',
  audience: '适合',
  needs: '先会',
  caveat: '注意',
  source: '来源',
  license: '许可',
  licenseFreeUnknown: '官方提供下载，没查到再分发许可',
  licenseUnknown: '没查到许可',
  missing: '没查到',
  print: '纸书',
  statuses: {
    done: '已按出版社或开放书库页面核对书名、作者与许可。',
    empty: '没有找到能核实的其他教材。',
    failed: '这次没连上，或没能核实书的出处。可以直接用上面的推荐或跳过。',
    unavailable: '当前没有配置可用的联网搜索，或缺少 DeepSeek API Key。',
    unconfirmed: '尚未确认搜索；不会发出网络请求。',
  },
};

const tbEn: TextbookCopy = {
  heading: 'Recommended textbooks',
  best: 'Best fit',
  before: 'Before you start',
  noAutoDownload: 'Links open the official page in your browser. The plugin never downloads textbook files automatically; drop downloaded files into the shelf yourself.',
  searchUse: 'Online search runs one query, may use search quota, and checks candidate publisher pages. No personal details or filenames are sent. Query',
  searchTerms: ': ',
  searchOnline: 'Search online',
  searchingOnline: 'Searching and verifying official sources…',
  localEmpty: 'No close match in the built-in catalog.',
  author: 'Author',
  originalTitle: 'Original title',
  edition: 'Edition',
  checked: 'Checked',
  format: 'Format',
  year: 'Year',
  pages: 'Pages',
  chapterPages: 'Chapter pages',
  audience: 'For',
  needs: 'Prerequisites',
  caveat: 'Limitations',
  source: 'Source',
  license: 'License',
  licenseFreeUnknown: 'Official download; redistribution license unknown',
  licenseUnknown: 'License unknown',
  missing: 'Unknown',
  print: 'Print',
  statuses: {
    done: 'Title, author and license checked against publisher or open library metadata.',
    empty: 'No further verifiable textbooks found.',
    failed: 'Could not connect or verify sources. You can use the recommendations above or skip.',
    unavailable: 'Online search is not configured (missing search provider or DeepSeek API key).',
    unconfirmed: 'Not confirmed yet; no network request was made.',
  },
};

export const textbookCopy = (locale: WebLocale): TextbookCopy => (locale === 'zh' ? tbZh : tbEn);

export const BOOK_ACCESS_LABELS: Record<WebLocale, Record<string, string>> = {
  zh: { download: '去下载', online: '在线看', buy: '看出版社页面', unknown: '看介绍' },
  en: { download: 'Get the PDF', online: 'Read online', buy: 'Visit publisher', unknown: 'View details' },
};

export const BOOK_LEVEL_LABELS: Record<WebLocale, Record<string, string>> = {
  zh: { unspecified: '难度没查到', middle: '初中', high: '高中', college: '大学基础', advanced: '大学进阶' },
  en: { unspecified: 'Level unknown', middle: 'Middle school', high: 'High school', college: 'Introductory college', advanced: 'Advanced college' },
};

export const BOOK_PACE_LABELS: Record<WebLocale, Record<string, string>> = {
  zh: { quick: '时间紧，先看', practice: '动手试试', exam: '对照考纲看', depth: '往深处读', start: '先看' },
  en: { quick: 'Short on time? Start with', practice: 'For practice', exam: 'Check against the syllabus', depth: 'For more depth', start: 'Start with' },
};
