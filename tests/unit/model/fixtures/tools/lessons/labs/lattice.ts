import type {Example} from './cases.js'
export const examples:Record<string,Example>={
  daughter:{
    setup:['开始全是母核 A。A 变成 B，B 再变成稳定的 C。半衰期先取 2 s 和 1 s。','Only parents A initially. A decays into B and B into stable C. Start with half-lives of 2 s and 1 s.'],
    ask:['4 s 后，A 还占最初的百分之几？','What percent of the initial A remains at 4 s?'],
    lecture:[
      ['4 秒里母核减半两次，剩 25%。子核 B 也会衰变，这时它只占 18.75%。','Two halvings in 4 s leave 25% A. B also decays, so only 18.75% are B.','twice','parentN'],
      ['往回拖到 2 秒，B 的生成和衰变一样快，正好达到最高点 25%。','At 2 s production and loss of B balance. Its share peaks at 25%.','first','daughterN'],
      ['把 B 的半衰期也换成 2 秒。还是看 4 秒，A 仍剩 25%，B 却升到约 34.66%。','Give B a half-life of 2 s too. At 4 s A still has 25% but B now has about 34.66%.','twice','daughterN',{child:2}],
    ]},
  bindingcurve:{lecture:[
    ['先看氧 16。纵轴是平均结合能，乘以 16 才得到总结合能，约 127.62 MeV。','Read oxygen-16. Multiply the per-nucleon value by 16 to get total binding near 127.62 MeV.','start','before'],
    ['拆成碳 12 和氦 4。两边各有 16 个核子、8 个质子。右边的总结合能降到了约 120.46 MeV。','Split into carbon-12 and helium-4. Each side has 16 nucleons and 8 protons. Final binding drops to about 120.46 MeV.','both','after'],
    ['反应能是负的。两边相差约 7.16 MeV，得从外界补进来。','The Q value is negative. This split needs about 7.16 MeV.','end','q'],
    ['把方向反过来，碳和氦合成氧，能量差变号。','Run the accounting in reverse. Combining carbon and helium into oxygen changes the sign.','end','q',{reverse:1}],
    ['换成铍 8 拆成 2 个氦 4，能释放约 0.092 MeV。判断要看具体两边。','Splitting beryllium-8 into two helium-4 nuclei releases about 0.092 MeV. The actual nuclei decide.','end','q',{channel:0,reverse:0}],
    ['再算铅 208 分成 2 个铌 104 的假想通道。Q 约为正 121.87 MeV。只算 Q 看不出它会不会很快发生。','Consider a hypothetical split of lead-208 into two niobium-104 nuclei. Q is about +121.87 MeV. It tells us nothing about the rate.','end','q',{channel:3}],
  ]},
  bragg:{lecture:[
    ['波长和面间距都取 0.2 nm。晶面沿法线重复，倒格点每隔约 31.42 每纳米重复。','Set the wavelength and layer spacing to 0.2 nm. Reciprocal points repeat every 31.42 inverse nanometers.','start','interval'],
    ['沿晶面量 30°，相邻两面的光程正好多 1 个波长。主峰在这里。','At 30° from the planes the path difference is one wavelength. That gives a principal peak.','peak','theta'],
    ['把面间距加倍，倒格间距减半。现在原来的 30° 碰到的是第 2 级。','Double the spacing. Reciprocal spacing halves. The old angle of 30° is now second order.','peak','interval',{spacing:.4,order:2}],
    ['保持这组数，把晶面减到 2 个。峰变宽，中心间距不变。','Keep these values but use two layers. Peaks widen without changing center spacing.','peak','I',{layers:2}],
  ]},
  phonon:{lecture:[
    ['12 个格点首尾相接。选第 2 模，邻点相差 60°。一个格点在极右时，旁边那个只有一半位移。','A 12-site periodic chain in mode 2 has a 60° phase step. With one site at far right its neighbor has half the displacement.','start','frequency'],
    ['第 1 格经过中心，邻居还没到。每个点都按同一个频率动，约 3.906 THz。','Site 1 crosses equilibrium before its neighbor. All sites share a frequency near 3.906 THz.','quarter','frequency'],
    ['换到第 6 模，相邻原子反向，频率约 7.811 THz。曲线在顶端变平，群速度为 0。','Mode 6 has opposite neighbors and frequency about 7.811 THz. The flat top gives zero group velocity.','reverse','vg',{mode:6}],
    ['第 6 模每多一个声子，整条链就多约 32.31 meV。','An extra phonon in mode 6 adds about 32.31 meV to the chain.','period','packet'],
    ['换到 0 模，大家一起平移。没有哪一根键被拉长，频率为 0。','In mode 0 all sites translate together. No bond stretches. The frequency is zero.','end','frequency',{mode:0}],
  ]},
}
