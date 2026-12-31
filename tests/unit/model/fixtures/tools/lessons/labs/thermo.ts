import type {Example} from './cases.js'
export const examples:Record<string,Example>={
  carnot:{lecture:[
    ['1 mol 理想气体，热端 600 K，冷端 300 K。让它在 600 K 下从 10 L 膨胀到 20 L，吸热约 3458 J。','One mole of ideal gas expands isothermally from 10 L to 20 L at 600 K. It absorbs about 3458 J. The cold side is 300 K.','B','hot'],
    ['继续绝热膨胀（adiabatic expansion）。气体对外做功，温度降到 300 K，吸热数没再增加。','During adiabatic expansion the gas does work and cools to 300 K. Heat intake stays unchanged.','C','temperature'],
    ['在 300 K 下等温压缩，排给冷端约 1729 J。','Compress isothermally at 300 K. About 1729 J goes to the cold side.','D','cold'],
    ['绝热压缩回到起点。一圈净功约 1729 J，效率 50%。没有摩擦，仍要排热。','Adiabatic compression returns to the starting state. Net work is about 1729 J and efficiency is 50%. Even this frictionless cycle rejects heat.','return','work'],
  ]},
  entropy:{lecture:[
    ['8 个带编号的粒子都在左边。若只区分左右，这个计数只有 1 种安排。','All eight labeled particles begin on the left. There is only one such left-right assignment.','start','count'],
    ['第 4 步有 2 个在右边。从 8 个里挑 2 个，有 8 乘 7 除以 2，也就是 28 种安排。','At step 4, two particles are on the right. Eight times seven divided by two gives 28 possible pairs.','before','count'],
    ['第 5 步右边只剩 1 个，安排数降到 8。这个计数对应的玻尔兹曼熵（Boltzmann entropy）也从 ln 28 降到 ln 8，单位是 kB。','At step 5 only one remains right. Multiplicity falls to 8. The count’s Boltzmann entropy in units of kB falls from ln 28 to ln 8.','dip','S'],
    ['只看 4 个在右边，就有 70 种安排。均分更常见，偶尔往回走也可能发生。','Four on the right has 70 assignments. An even split is much more likely, with occasional fluctuations back.','end','right'],
  ]},
  contactheat:{lecture:[
    ['手的初温 32°C，金属和木头都是 20°C。刚接触时，金属这边的接触面约 21.1°C，木头这边约 28.3°C。','The hand starts at 32°C. Metal and wood both start at 20°C. Their initial contact temperatures are about 21.1°C and 28.3°C.','start','wood'],
    ['金属的热感受率（thermal effusivity）较高。接触 0.5 s，金属每平方米接走的热约为木头的 2.91 倍。','The metal has higher thermal effusivity. In 0.5 s it takes about 2.91 times as much heat per area as the wood.','quarter','qm'],
    ['到 2 s，时间变成 4 倍，理想接触的累计导热量只翻了 1 倍。下两行另算恒温对流和辐射，累计量各变成 4 倍。','At 2 s time has quadrupled. Ideal contact energy doubles. The two separate constant-temperature examples for convection and radiation each quadruple.','end','qc'],
  ]},
  planck:{lecture:[
    ['把理想黑体（blackbody）设到 3000 K。按波长画，曲线的峰在约 966 nm。','At 3000 K an ideal blackbody peaks near 966 nm when plotted per unit wavelength.','peak','peak'],
    ['温度升到 6000 K，峰移到约 483 nm。温度乘峰值波长保持不变，这就是维恩位移定律（Wien’s displacement law）。','At 6000 K the peak moves to about 483 nm. Wien’s displacement law keeps the product of temperature and peak wavelength constant.','peak','peak',{temp:6000}],
    ['移动探针到长波侧。探针只读这个波长。把全部波长和方向算进去，单位面积出射功率变成原来的 16 倍。','Move to the long-wavelength side. The probe reads one wavelength. Integrated over wavelengths and directions, power per area rose sixteenfold.','long','total'],
  ]},
  capillary:{p:{gravity:10},lecture:[
    ['表面张力系数 72 mN/m，密度差 1000 kg/m³，接触角 0°。g 取 10。半径 1 mm 时，管里平均水面升高 14.4 mm。','Use 72 mN/m surface tension, density difference 1000 kg/m³, contact angle 0° and g = 10. At radius 1 mm the mean rise is 14.4 mm.','start','rise'],
    ['半径减到 0.5 mm，周长减半，截面积却只剩 1/4。平衡时平均升高 28.8 mm。','Halve the radius to 0.5 mm. Circumference halves but area falls to one quarter. Mean equilibrium rise doubles to 28.8 mm.','end','rise'],
    ['把液体一侧的接触角（contact angle）改到 90°，竖直合力为 0，内外液面相平。','Change the contact angle on the liquid side to 90°. The vertical force vanishes and levels match.','end','force',{angle:90}],
    ['转到 120°，竖直合力向下，管内反而低了 14.4 mm。','At 120° the vertical pull is downward. The level inside is now 14.4 mm lower.','end','rise',{angle:120}],
  ]},
}
