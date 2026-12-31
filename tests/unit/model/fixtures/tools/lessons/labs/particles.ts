import type {Example} from './cases.js'
export const examples:Record<string,Example>={
  fieldmode:{lecture:[
    ['8 个格点固定两端。选第 3 个模式，角频率是 √(1 + 4 sin² 30°) = √2。','Eight sites, fixed endpoints. For mode 3 the frequency is √(1 + 4 sin² 30°) = √2.','mode','omega'],
    ['添 1 个量子，能量增加 √2。第 2 点新增方差是 1/(6√2)，约 0.11785。','One quantum adds √2 of energy. At site 2 the added variance is 1/(6√2), about 0.11785.','end','extra'],
    ['看第 3 点。它正好是模式的节点，新增方差为 0，灰色的真空涨落还在。','Site 3 lies at a node. It gains zero variance, yet the gray vacuum contribution remains.','end','extra',{site:3}],
    ['把占据数改成 2，能量增量成了 2√2。两个量子都属于同一个模式。','Occupation two gives 2√2 above vacuum. Both quanta belong to the same mode.','end','energy',{quanta:2}],
  ]},
  vertex:{lecture:[
    ['看左边，e⁻ 和 μ⁺ 的电荷相抵。但一个光子顶点连不起两种带电轻子。','The charges of e⁻ and μ⁺ cancel, but one photon vertex cannot join the different charged-lepton species.','left','left'],
    ['把 μ⁺ 换成 e⁺。每束 125 MeV，质心总能量 250 MeV，虚光子的 q² 是 62500 MeV²。','Replace μ⁺ with e⁺. Two 125 MeV beams give 250 MeV in total and a virtuality of 62500 MeV².','end','virtual',{incoming:0}],
    ['把出射角从 60° 改为 90°。动量方向变了，大小仍约 66.793 MeV，左边图的接法完全一样。','Rotate the outgoing direction from 60° to 90°. The momentum remains about 66.793 MeV. The connections on the left stay the same.','end','mom',{theta:90}],
    ['把每束降到 100 MeV。图能接起来，总能量却低于产生一对 μ 子的门槛。','Lower each beam to 100 MeV. The vertices fit but the energy falls below the muon pair threshold.','end','valid',{beam:100}],
  ]},
  running:{lecture:[
    ['在 Z 玻色子的质量尺度 91.1876 GeV，取 αₛ = 0.1180。虚线一直保留这个数。','Start with αₛ = 0.1180 at the Z scale, 91.1876 GeV. Keep that value as the dashed line.','start','coupling'],
    ['沿对数轴到 10 GeV。一圈近似算出 0.17308，比起点大。','Follow the logarithmic axis to 10 GeV. The one-loop estimate is 0.17308, higher than at the start.','end','coupling'],
    ['同一个参考值改往 160 GeV 看，得到 0.10916。提高探测能标，强耦合变小。','With the same reference, go to 160 GeV. The value drops to 0.10916. The strong coupling weakens at high scales.','end','coupling',{scale:160}],
  ]},
  reaction:{lecture:[
    ['质子和电子合计 1 个轻子。中子加光子是 0。即使质心有 1000 MeV，这一项也过不了。','Proton plus electron carries one lepton. Neutron plus photon carries none. Even 1000 MeV cannot repair that difference.','end','deltal'],
    ['把光子改成电子中微子，轻子数补到 1。现在这 4 项都满足了。','Replace the photon with an electron neutrino. Lepton number returns to one and all four tests pass.','end','pass',{second:5}],
    ['把质心能量降到 939 MeV。入射静能够了，可光是中子就需要约 939.565 MeV。','Lower the CM energy to 939 MeV. The incoming rest energies fit, but the neutron alone needs about 939.565 MeV.','end','margin',{energy:939}],
  ]},
  higgs:{p:{squared:1},lecture:[
    ['取 a = 1 和 λ = 1。势能最低点在 0，这时 g 乘真空半径也等于 0。','Set a = 1 and λ = 1. The potential minimum is at zero. The gauge mass, g times the vacuum radius, vanishes.','mass','vector'],
    ['把 a 改成 −1。最低半径是 1，g = 0.5 给出质量 0.5。径向质量由谷底曲率 2 开方得到。','Change a to −1. The minimum radius is one, giving a gauge mass of 0.5 for g = 0.5. The radial mass is the square root of curvature two.','mass','radial',{squared:-1}],
    ['再单独对照实测量级。2 个 u 加 1 个 d 的质量数值合计 9.02 MeV，质子约 938.27 MeV。','Separately compare physical scales. Two up masses plus one down mass give 9.02 MeV, versus about 938.27 MeV for a proton.','end','sum'],
    ['质子的大部分质量来自强相互作用。这个简单加法能显示量级差，不能给出各部分的精确占比。','Most proton mass comes from strong-interaction dynamics. This simple sum illustrates the scale gap, without decomposing the mass.','end','ratio'],
  ]},
}
