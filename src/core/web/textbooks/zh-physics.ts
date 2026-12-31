import type { Title } from '../../model/book/textbook'

const site = 'https://webapps.tcfsh.tc.edu.tw/whc1118/'
const notes = {
  author: '吴锡玠', source: '台中一中 · 吴锡玠', subject: 'physics', level: 'high', language: 'zh',
  edition: null, year: null, checked: '2026-12-27', format: 'PDF (chapter)',
  access: 'download', license: '署名、非商用 / Attribution, noncommercial',
} as const

// 老师按章发布，页数、大小均对应直链中的一份 PDF。介绍页列出本册其他章节。
export const zhPhysics: Title[] = [
  {
    ...notes, id: 'wu-physics-1', pdfChapter: 2, title: '高一基础物理讲义', original: '高一基礎物理講義',
    audience: ['刚开始学高中物理', 'Starting high school physics'],
    needs: ['能读图表、解简单方程', 'Reading charts and solving simple equations'],
    why: ['从运动和力入手，还可以单独选热、声音或光来读。', 'Start with motion and forces or pick a short chapter on heat, sound or light.'],
    caveat: ['繁体中文，按较早的课程编写。其他章从介绍页选。', 'Traditional Chinese, older syllabus. Choose other chapters on the book page.'],
    chapters: {
      physics: ['第 1–2 章，生活中的物理、运动与力', 'Ch. 1–2, physics in daily life, motion and forces'],
      mechanics: ['第 2 章，运动与力', 'Ch. 2, motion and forces'],
      thermo: ['第 3 章，热', 'Ch. 3, heat'],
      waves: ['第 4 章，声音', 'Ch. 4, sound'],
      optics: ['第 5 章，光', 'Ch. 5, light'],
      electromagnetism: ['第 6 章，电与磁', 'Ch. 6, electricity and magnetism'],
    },
    url: site + 'p1.htm', evidence: site + 'p1.htm', pdf: site + 'FILE/p1_02.pdf', pages: 58, bytes: 18837296,
  },
  {
    ...notes, id: 'wu-physics-2', pdfChapter: 4, title: '高二物理讲义', original: '高二物理講義',
    audience: ['想从运动图像学到受力分析', 'Students connecting motion graphs to force diagrams'],
    needs: ['会看速度图、分解向量', 'Velocity graphs and vector components'],
    why: ['看小球滑下斜面的图，先判断合力变成零后会怎样，再用惯性解释。', 'Follow a ball on a ramp, predict its motion without a net force and explain it using inertia.'],
    caveat: ['繁体中文，部分用词和学校课本不同。其他章从介绍页选。', 'Traditional Chinese. Terms may vary. Choose other chapters on the book page.'],
    chapters: {
      mechanics: ['第 1–4 章，直线运动、平面运动、平衡和牛顿定律', 'Ch. 1–4, motion, equilibrium and Newton’s laws'],
      kinematics: ['第 1–2 章，直线运动和平面运动', 'Ch. 1–2, motion in one and two dimensions'],
      forces: ['第 3–4 章，静力平衡与牛顿运动定律', 'Ch. 3–4, equilibrium and Newton’s laws'],
      projectile: ['第 2 章，分解抛体的运动', 'Ch. 2, components of projectile motion'],
      fluids: ['第 10 章，流体的性质', 'Ch. 10, properties of fluids'],
      energy: ['第 5、7–8 章，动量、功与能、碰撞', 'Ch. 5 and 7–8, momentum, work, energy and collisions'],
      thermo: ['第 11–12 章，热学和气体动理论', 'Ch. 11–12, heat and kinetic theory of gases'],
    },
    url: site + 'p2.htm', evidence: site + 'p2.htm', pdf: site + 'FILE/p2_04.pdf', pages: 94, bytes: 35271443,
  },
  {
    ...notes, id: 'wu-physics-3', pdfChapter: 19, title: '高三物理讲义', original: '高三物理講義',
    audience: ['想分章练习波、光和电磁学', 'Students practicing waves, optics and electromagnetism by topic'],
    needs: ['会读电路图、用比值和三角函数', 'Circuit diagrams, ratios and trigonometry'],
    why: ['从电荷为什么会移动讲到电流，再用电压与电流的比值理解电阻。', 'Trace what makes charge move, then relate resistance to the ratio of voltage to current.'],
    caveat: ['繁体中文，从第 13 章接着讲。其他章从介绍页选。', 'Traditional Chinese, starting at chapter 13. Choose other chapters on the book page.'],
    chapters: {
      waves: ['第 13–14 章，波动', 'Ch. 13–14, waves'],
      optics: ['第 15–17 章，反射、折射、干涉和衍射', 'Ch. 15–17, reflection, refraction, interference and diffraction'],
      electromagnetism: ['第 19–21 章，电流、磁效应和电磁感应', 'Ch. 19–21, electric currents, magnetic effects and induction'],
      circuits: ['第 19 章，电流、电压和电阻', 'Ch. 19, current, voltage and resistance'],
      induction: ['第 20–21 章，电流的磁效应和电磁感应', 'Ch. 20–21, magnetism and electromagnetic induction'],
      electronics: ['第 22 章，电子学入门', 'Ch. 22, introduction to electronics'],
      quantum: ['第 23–24 章，光量子和原子结构入门', 'Ch. 23–24, an introduction to photons and atomic structure'],
    },
    url: site + 'p3.htm', evidence: site + 'p3.htm', pdf: site + 'FILE/p3_19.pdf', pages: 44, bytes: 20260427,
  },
]

// 目录按册，下载按章。文件名、页数、大小均以作者当次发布的 PDF 为准。
type Part = [file: string, pdfChapter: number | string, pages: number, bytes: number, why: [string, string]]
const parts: Record<string, Record<string, Part>> = {
  'wu-physics-1': {
    thermo: ['p1_03', 3, 15, 5128043, ['用 15 页先分清温度和热，读完可以接着学气体。', 'Separate heat from temperature in 15 pages before moving on to gases.']],
    waves: ['p1_04', 4, 14, 4686356, ['从听得到的声音入手，再看声音是怎么传开的。', 'Begin with sounds you can hear and trace how they travel.']],
    optics: ['p1_05', 5, 30, 10690889, ['先看光在界面怎么改变方向，后面再学干涉。', 'Start with how light changes direction at a surface before studying interference.']],
    electromagnetism: ['p1_06', 6, 48, 16970611, ['先把电和磁放在一起看，后面再分开练电路和磁场。', 'See how electricity and magnetism connect before solving circuit and field problems.']],
  },
  'wu-physics-2': {
    kinematics: ['p2_01', 1, 61, 20795874, ['先用图看直线运动中位置和速度怎样变化，再看平面运动。', 'Read position and velocity graphs in one dimension before adding a second.']],
    projectile: ['p2_02', 2, 87, 30978254, ['把抛出去的小球分成水平和竖直两个方向来算。', 'Resolve a thrown ball’s motion into horizontal and vertical components.']],
    energy: ['p2_07', 7, 134, 48930910, ['先看力做了多少功，再用能量变化检查结果。', 'Work out how much work a force does and compare it with the change in energy.']],
    fluids: ['p2_10', 10, 47, 22438228, ['先看流体有哪些性质，接着可以对照前面学的力和平衡。', 'Relate fluid properties to the forces and equilibrium studied earlier.']],
    thermo: ['p2_11', 11, 36, 17166626, ['先用热学描述气体，再到下一章用分子运动解释。', 'Move from the thermal behavior of gases to molecular motion in the next chapter.']],
  },
  'wu-physics-3': {
    waves: ['p3_13&14', '13–14', 60, 28477523, ['把波的两章连着读，可以接着用到光的干涉里。', 'Read the two wave chapters together, then apply them to interference.']],
    optics: ['p3_15', 15, 36, 16671505, ['先画反射光线，再看折射，最后再用波解释干涉。', 'Trace reflected light, then study refraction before explaining interference with waves.']],
    induction: ['p3_21', 21, 35, 17356243, ['对照前一章的电流生磁，看磁场怎样让电路产生电流。', 'Compare the magnetic effect of current with the reverse problem of inducing a current.']],
    electronics: ['p3_22', 22, 48, 23923704, ['学过电路后可以接着读这 48 页，需要时回第 19 章查电流和电压。', 'Follow the circuits material with these 48 pages. Chapter 19 reviews current and voltage.']],
    quantum: ['p3_23', 23, 48, 23412052, ['从光量子过渡到原子结构，读这两章用不到大学的线性代数。', 'Go from photons to atomic structure without first taking college linear algebra.']],
  },
}

export function forChapter(book: Title, topic?: string): Title {
  const part = topic && parts[book.id]?.[topic]
  if (!part) return book
  const [file, pdfChapter, pages, bytes, why] = part
  return { ...book, pdf: site + 'FILE/' + file + '.pdf', pdfChapter, pages, bytes, why }
}
