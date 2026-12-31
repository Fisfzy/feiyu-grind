import type { Title } from '../../model/book/textbook'

export const math: Title[] = [
  {
    id: 'ntnu-linear', title: '大学线性代数初步', original: '大學線性代數初步', author: '李華介',
    edition: null, year: null, language: 'zh', subject: 'math', level: 'college',
    audience: ['刚上大学，想知道矩阵能解决什么问题', 'First-year students exploring what matrices can do'], needs: ['会解二元一次方程组', 'Solving 2 equations in 2 unknowns'],
    why: ['从一组数据出发，先把问题写成方程组，再一步步用高斯消元求解。', 'Turn a data problem into a system of equations, then solve it by Gaussian elimination.'],
    caveat: ['繁体中文。这里的「行」「列」和大陆教材的叫法相反。', 'Traditional Chinese. Row and column terminology differs from mainland usage.'],
    chapters: { linear: ['第 1–2 章，方程组和矩阵', 'Ch. 1–2, systems and matrices'], matrix: ['第 2 章，矩阵', 'Ch. 2, matrices'], eigen: ['第 8 章，对角化及应用', 'Ch. 8, diagonalization and applications'] },
    pages: 233, format: 'PDF', bytes: 1262952, url: 'https://math.ntnu.edu.tw/~li/lin.html', pdf: 'https://math.ntnu.edu.tw/~li/Linear/LinearAlgebra.pdf',
    access: 'download', license: null, evidence: 'https://math.ntnu.edu.tw/~li/lin.html', source: '国立台湾师范大学数学系 · 李華介', checked: '2026-12-27',
  },
  {
    id: 'ila', title: 'Interactive Linear Algebra', original: 'Interactive Linear Algebra', author: 'Dan Margalit, Joseph Rabinoff',
    edition: null, year: 2019, language: 'en', subject: 'math', level: 'college',
    audience: ['第 1 次学线性代数', 'First linear algebra course'], needs: ['会解二元一次方程组', 'Solving 2 equations in 2 unknowns'],
    why: ['同一组方程，先用消元法算，再看图里几条线交在哪儿。', 'Solve a system by elimination, then see where the lines meet.'],
    caveat: ['交互图要在网页里操作。', 'The interactive figures need the web version.'],
    chapters: { linear: ['第 1–2 章，方程组和向量', 'Ch. 1–2, systems and vectors'], eigen: ['第 5 章，特征值和特征向量', 'Ch. 5, eigenvalues and eigenvectors'], matrix: ['第 3 章，线性变换和矩阵', 'Ch. 3, linear transformations and matrices'] },
    pages: null, format: 'HTML / PDF', bytes: 4515699, url: 'https://textbooks.math.gatech.edu/ila/', pdf: 'https://textbooks.math.gatech.edu/ila/ila.pdf',
    access: 'download', license: 'GNU FDL 1.2+', evidence: 'https://textbooks.math.gatech.edu/ila/colophon-1.html', source: 'Georgia Tech', checked: '2026-12-27',
  },
  {
    id: 'ladr-zh', title: '线性代数应该这样学', original: 'Linear Algebra Done Right', author: 'Sheldon Axler · 吴俊达、何阳 译',
    edition: '4', year: 2024, language: 'zh', subject: 'math', level: 'advanced',
    audience: ['学过矩阵，想弄清证明', 'A second course with proofs'], needs: ['能读简单的数学证明', 'Reading short proofs'],
    why: ['先从向量空间和映射理解特征值，行列式留到后面再讲。', 'Study eigenvalues through vector spaces and maps before tackling determinants.'],
    caveat: ['刚开始练消元时，抽象证明可能难跟。', 'Proofs can be a big step if you are still learning elimination.'],
    chapters: { linear: ['第 1–2 章，向量空间和基', 'Ch. 1–2, vector spaces and bases'], eigen: ['第 5 章，特征值与特征向量', 'Ch. 5, eigenvalues and eigenvectors'], matrix: ['第 3 章，线性映射', 'Ch. 3, linear maps'] },
    pages: null, format: 'HTML / PDF', bytes: 3753595, url: 'https://linear.axler.net/', pdf: 'https://linear.axler.net/LADR4eChinese.pdf',
    access: 'download', license: 'CC BY-NC 4.0', evidence: 'https://ladrcn.he-yang.top/4e/copyright/', source: 'Sheldon Axler', checked: '2026-12-27',
  },

  {
    id: 'ladr-en', title: 'Linear Algebra Done Right', original: 'Linear Algebra Done Right', author: 'Sheldon Axler',
    edition: '4', year: 2024, language: 'en', subject: 'math', level: 'advanced',
    audience: ['学过矩阵，想弄清证明', 'A second course with proofs'], needs: ['能读简单的数学证明', 'Reading short proofs'],
    why: ['先从向量空间和映射理解特征值，行列式留到后面再讲。', 'Study eigenvalues through vector spaces and maps before tackling determinants.'],
    caveat: ['刚开始练消元时，抽象证明可能难跟。', 'Proofs can be a big step if you are still learning elimination.'],
    chapters: { linear: ['第 1–2 章，向量空间和基', 'Ch. 1–2, vector spaces and bases'], eigen: ['第 5 章，特征值与特征向量', 'Ch. 5, eigenvalues and eigenvectors'], matrix: ['第 3 章，线性映射', 'Ch. 3, linear maps'] },
    pages: 404, format: 'HTML / PDF', bytes: 2795269, url: 'https://linear.axler.net/', pdf: 'https://linear.axler.net/LADR4e.pdf',
    access: 'download', license: 'CC BY-NC 4.0', evidence: 'https://ladr.pretext.plus/frontmatter.html', source: 'Sheldon Axler', checked: '2026-12-27',
  },

  {
    id: 'tup-linear', title: '线性代数', original: '线性代数', author: '王宽程、杨英钟、高小明',
    edition: null, year: 2018, language: 'zh', subject: 'math', level: 'college',
    audience: ['准备大学课程和考试的人', 'Students following a college syllabus'], needs: ['高中代数', 'High school algebra'],
    why: ['各节有配套习题，手算完矩阵还能用 MATLAB 核对。', 'Practice section by section and check your matrix calculations with MATLAB.'],
    caveat: ['MATLAB 部分需要相应软件。', 'The MATLAB sections require the software.'],
    chapters: { linear: ['第 2–3 章，矩阵和线性方程组', 'Ch. 2–3, matrices and linear systems'], matrix: ['第 2 章，矩阵的运算', 'Ch. 2, matrix operations'], eigen: ['第 4 章，矩阵的特征值', 'Ch. 4, eigenvalues'] },
    pages: null, format: 'Print', bytes: null, url: 'https://www.tup.tsinghua.edu.cn/booksCenter/book_08108302.html', pdf: null,
    access: 'buy', license: null, evidence: 'https://www.tup.tsinghua.edu.cn/booksCenter/book_08108302.html', source: '清华大学出版社', checked: '2026-12-27',
  },
]
