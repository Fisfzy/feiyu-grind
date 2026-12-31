/** 教师或院系发布的中文讲义。分章文件的页数、大小都指本章，未据课程名推定整书授权。 */
import type { Title } from '../../model/book/textbook'

const notes = {
  language: 'zh', level: 'college', format: 'PDF', access: 'download', year: null, edition: null,
  license: null, checked: '2026-12-27',
} as const
const li = { ...notes, subject: 'math', author: '李華介', source: '国立台湾师范大学数学系 · 李華介' } as const
const pku = { ...notes, subject: 'chem', format: 'PDF (chapter)', source: '北京大学化学与分子工程学院' } as const

export const supplements: Title[] = [
  {
    ...li, id: 'ntnu-calculus', title: '基础微积分', original: '基礎微積分',
    audience: ['想先算几道题，再系统学微积分', 'Students starting with calculations before a longer calculus course'],
    needs: ['能看懂高中函数图像', 'Reading graphs of high school functions'],
    why: ['用数列的极限引出函数的极限，接着就能用它算变化率。', 'Start with limits of sequences and functions, then use them to calculate rates of change.'],
    caveat: ['繁体中文，证明较少，适合先学基本计算。', 'Traditional Chinese, with more emphasis on calculations than on proofs.'],
    chapters: { calculus: ['第 1–3 章，极限、微分和积分', 'Ch. 1–3, limits, differentiation and integration'], derivatives: ['第 2 章，微分', 'Ch. 2, differentiation'], integral: ['第 3 章，积分', 'Ch. 3, integration'] },
    url: 'https://math.ntnu.edu.tw/~li/cal.html', evidence: 'https://math.ntnu.edu.tw/~li/cal.html',
    pdf: 'https://math.ntnu.edu.tw/~li/Cal/CalculusB.pdf', bytes: 873393, pages: 79,
  },
  {
    ...li, id: 'ntnu-intro', title: '数学导论', original: '數學導論',
    audience: ['第一次学写证明，想补离散数学基础', 'A first look at proof in discrete mathematics'],
    needs: ['会读方程和函数记号', 'Basic equation and function notation'],
    why: ['先用真值表检查一句话什么时候成立，接着用证明方法处理集合和关系。', 'Test a statement with a truth table before writing proofs about sets and relations.'],
    caveat: ['繁体中文。适合逻辑与证明部分，图论和计数要另找教材。', 'Traditional Chinese. For logic and proofs. Use another book for graphs and counting.'],
    chapters: { discrete: ['第 1–2 章，命题逻辑和证明，再读第 3–5 章的集合、关系与函数', 'Ch. 1–2, logic and proofs, then ch. 3–5 on sets, relations and functions'] },
    url: 'https://math.ntnu.edu.tw/~li/intr.html', evidence: 'https://math.ntnu.edu.tw/~li/intr.html',
    pdf: 'https://math.ntnu.edu.tw/~li/IntroMath/intromath.pdf', pages: 97, bytes: 689161,
  },
  {
    ...notes, subject: 'math', id: 'jiang-hs-math', level: 'high', year: 2025,
    title: '工程师视角下的高中数学', original: '工程师视角下的高中数学', author: '蒋力夫', source: '蒋力夫 · FrogGuaGuaGua',
    audience: ['学过正弦、余弦，想知道公式为什么成立', 'Students who know sine and cosine and want to derive the formulas'],
    needs: ['会用勾股定理和直角三角形中的三角比', 'Pythagorean theorem and right-triangle ratios'],
    why: ['把余弦和角公式用矩形和勾股定理各推一次，能看出两种证明用到了哪些条件。', 'Compare proofs of the angle addition formulas using diagrams and the Pythagorean theorem.'],
    caveat: ['适合提高。作者禁止销售电子版和复印版。', 'For further study. The author prohibits selling digital or photocopied copies.'],
    chapters: { trig: ['「复数与三角函数」中的和角公式', 'Angle addition formulas in the section on complex numbers and trigonometry'] },
    url: 'https://github.com/FrogGuaGuaGua/HighSchoolMathematics/releases/tag/20250813',
    evidence: 'https://github.com/FrogGuaGuaGua/HighSchoolMathematics', pdf: 'https://github.com/user-attachments/files/21756825/20250813.pdf', pages: null, bytes: 20514280,
  },
  {
    ...pku, id: 'pku-chem', title: '普通化学（医学类）· 第 1 章', original: '《普通化学》医学类', author: '阎云',
    audience: ['准备从高中化学过渡到医学类本科普通化学', 'Starting undergraduate general chemistry for medical students'],
    needs: ['有高中化学基础', 'High school chemistry'],
    why: ['医学类本科课程的第一讲独立成册，57 页可以先用来预习。', 'Preview a medical chemistry course with its first 57 slides, published as a separate file.'],
    caveat: ['单章课件。课程页没列出更细的目录。', 'One chapter of slides. No detailed outline was found on the course page.'],
    chapters: { chemistry: ['第 1 章，医学类本科普通化学开篇', 'Ch. 1, opening lecture in general chemistry for medical students'] },
    pdfChapter: 1, url: 'https://www.chem.pku.edu.cn/yy/teaching/index.htm', evidence: 'https://www.chem.pku.edu.cn/yy/teaching/index.htm',
    pdf: 'https://www.chem.pku.edu.cn/yy/yan-group/assets/materials/fe3da59101794c15b3e4c4447a2260e3.pdf', pages: 57, bytes: 7995681,
  },
  {
    ...pku, level: 'advanced', id: 'pku-physchem', title: '物理化学 · 溶液与相平衡', original: '物理化学', author: '黄建滨、刘志荣（主讲）',
    audience: ['学到溶液，想弄清楚化学势', 'Students encountering chemical potential in solutions'],
    needs: ['学过热力学基础、微分和气体状态方程', 'Introductory thermodynamics, differentiation and gas laws'],
    why: ['先分清偏摩尔量和化学势，再比较拉乌尔定律和亨利定律各适用于什么情况。', 'Connect partial molar quantities to chemical potential and compare when to use Raoult’s or Henry’s law.'],
    caveat: ['直链是第 3 章课堂讲义，前两章在课程页。', 'Lecture slides for chapter 3. Earlier chapters are on the course page.'],
    chapters: { physChem: ['第 3 章，溶液与相平衡', 'Ch. 3, solutions and phase equilibrium'] },
    pdfChapter: 3, url: 'https://www.chem.pku.edu.cn/huangjb/wlhx/jxjy/index.htm', evidence: 'https://www.chem.pku.edu.cn/huangjb/wlhx/jxjy/index.htm',
    pdf: 'https://www.chem.pku.edu.cn/huangjb/docs/20240223102130203942.pdf', pages: 183, bytes: 24420381,
  },
  {
    ...notes, subject: 'bio', id: 'whu-genetics', title: '遗传学 · 教学课件', original: '遗传学（第 3 版）', edition: '3', year: 2021,
    author: '武汉大学遗传学课程组', source: '武汉大学生命科学学院', format: 'PDF (chapter)',
    audience: ['刚接触遗传规律，或想补细胞与遗传的联系', 'A first look at inheritance and its basis in cells'],
    needs: ['了解染色体和减数分裂，会算简单概率', 'Chromosomes, meiosis and simple probabilities'],
    why: ['从遗传的细胞基础读到孟德尔的实验，可以把染色体的变化和后代的性状对起来。', 'Connect what chromosomes do in a cell to the traits that appear in offspring.'],
    caveat: ['学院发布的分章教学课件。年份为课件发布日期，未查到个人署名。', 'University slides by chapter. Year refers to publication of the slides. Individual author unknown.'],
    chapters: { genetics: ['第 3 章，孟德尔式遗传分析', 'Ch. 3, Mendelian analysis'], cell: ['第 2 章，遗传的细胞与分子基础', 'Ch. 2, the cellular and molecular basis of heredity'], molecular: ['第 2 章，遗传的细胞与分子基础', 'Ch. 2, the cellular and molecular basis of heredity'] },
    pdfChapter: 3, url: 'https://skgjx.whu.edu.cn/info/1111/4001.htm', evidence: 'https://skgjx.whu.edu.cn/info/1111/4001.htm',
    pdf: 'https://skgjx.whu.edu.cn/__local/1/40/AB/4FDD30ABEC03224A144116C75FD_FED8AE1F_62119F.pdf?e=.pdf', pages: 127, bytes: 6427039,
  },
]

export function biologyChapter(book: Title, topic?: string): Title {
  if (book.id !== 'whu-genetics' || (topic !== 'cell' && topic !== 'molecular')) return book
  const page = 'https://skgjx.whu.edu.cn/info/1111/3941.htm'
  return {
    ...book, url: page, evidence: page, pdfChapter: 2, pages: 120, bytes: 5449828,
    pdf: 'https://skgjx.whu.edu.cn/__local/6/4A/3E/D9710366EA58C9F01F200CE6E1E_E1B6CB79_532864.pdf?e=.pdf',
  }
}
