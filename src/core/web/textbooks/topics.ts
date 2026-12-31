import { csTopics } from './cs'
import { dataTopics } from './data-topics'
import { lifeTopics } from './life-topics'
import { physicalTopics } from './physical-topics'

export const topics: Record<string, string[]> = {
  ...physicalTopics, ...lifeTopics, ...dataTopics, ...csTopics,
  linear: ['线性代数', 'linear algebra', '线代', '向量空间', '消元法', 'vector space'],
  eigen: ['特征值', 'eigenvalues', '特征向量', 'eigenvalue', 'eigenvectors', '对角化'],
  matrix: ['矩阵', 'matrices', 'matrix', '线性变换', 'linear transformation'],
}

/** 还没有合适本地教材的理科分支也能按规范的名字检索。 */
export const moreTopics = {
  topology: ['拓扑学', 'topology', '点集拓扑'],
  diffgeom: ['微分几何', 'differential geometry'],
  numberTheory: ['数论', 'number theory'],
  pde: ['偏微分方程', 'partial differential equations'],
  fluids: ['流体力学', 'fluid mechanics', '流体动力学', 'fluid dynamics'],
  electronics: ['电子学', 'electronics', '模拟电子技术'],
  materials: ['材料科学', 'materials science'],
  atmospheric: ['大气物理', 'atmospheric physics'],
  soil: ['土壤学', 'soil science'],
  botany: ['植物学', 'botany'],
  zoology: ['动物学', 'zoology'],
  anatomy: ['解剖学', 'anatomy'],
  immunology: ['免疫学', 'immunology'],
  compilers: ['编译原理', 'compilers', '编译器'],
  software: ['软件工程', 'software engineering'],
  graphics: ['计算机图形学', 'computer graphics'],
  engineering: ['工程学', 'engineering'],
  gis: ['地理信息系统', 'geographic information systems', 'gis'],
}
Object.assign(topics, moreTopics)
