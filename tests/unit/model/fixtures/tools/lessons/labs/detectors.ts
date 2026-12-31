import type {Example} from './cases.js'
export const examples:Record<string,Example>={
  chamber:{p:{view:0},lecture:[
    ['2 T 磁场里，两条带相反单位电荷的径迹朝相反方向弯。横动量同为 1.2 GeV/c，半径都约 2 m。','Opposite unit charges curve in opposite directions in 2 T. At 1.2 GeV/c their radii are both about 2 m.','end','radius'],
    ['换成 CMS 的第 1 对光子。光子不带电，虚线只标出能量沉积的方向。由两个横动量和角度重建出 122.798 GeV。','Take CMS pair 1. Photons are neutral. Dashed lines infer directions from deposits. The momenta and angles give a mass of 122.798 GeV.','end','mass',{view:1}],
    ['这 10 对都事先选在 120 到 130 GeV 里。就凭它们，还不能说发现了一个峰。','All ten pairs were preselected between 120 and 130 GeV. They cannot establish a peak by themselves.','end','mass',{event:3}],
    ['另看一批模拟数据。在 122 到 128 GeV 的窗口里，单算背景有 162 条。','Now use separate simulated data. The window from 122 up to 128 GeV has 162 background events.','end','window',{view:2,signal:0}],
    ['保留原来的模拟背景，注入 180 条信号，窗口里变成 333 条。另外 9 条落在窗口外。','Keep the background. Inject 180 signal events. The window reaches 333. Nine additional events fell outside the window.','end','window',{signal:1}],
  ]},
  neutrino:{setup:['真空中只看 2 种味。能量先取 1 GeV，质量平方差 0.0025 eV²，混合角 45°。','Two flavors in vacuum. Start with energy 1 GeV, squared-mass difference 0.0025 eV², mixing angle 45°.'],
    ask:['在 500 km 处，还保持原来那种的概率是多少？','At 500 km what is the probability of the initial flavor?'],
    lecture:[
      ['相位 1.267 × 0.0025 × 500 = 1.58375，接近 π/2。转化概率约 99.983%，原来的种类还剩约 0.017%。','Phase is 1.58375, near π/2. About 99.983% converts. Survival is about 0.017%.','end','survive'],
      ['把距离延长到 1000 km，原来的种类又回到约 99.93%。两种概率之和一直是 100%。','At 1000 km the initial fraction returns to about 99.93%. The two probabilities still sum to 100%.','end','survive',{distance:1000}],
      ['再把能量加倍到 2 GeV，距离除以能量又回到第一组的数，低谷也回来了。','Double the energy to 2 GeV. The distance-to-energy ratio matches the first case, bringing back the minimum region.','end','change',{energy:2}],
    ]},
  domains:{lecture:[
    ['24 个小区，初始 12 个向上，12 个向下。外场为 0，磁化也为 0。','Initially 12 regions point up and 12 down. Both applied field and net magnetization are zero.','start','up'],
    ['把外场加到 1 A/m 再撤掉。8 对小区都翻到了正向，合计 20 个向上、4 个向下。磁化为饱和值的 2/3。','Raise the field to 1 A/m, then remove it. Eight pairs align up. Now 20 up and 4 down give 2/3 of saturation.','off','mag'],
    ['反向加到 −1 A/m，再撤掉。外场同样是 0，现在磁化却是 −2/3。','Drive to −1 A/m and return. The applied field is zero again. Magnetization is now −2/3.','again','mag'],
    ['减小峰值到 0.5 A/m。只有 4 对越过门槛，第一次撤场后磁化降到 1/3。','Lower the peak to 0.5 A/m. Just four pairs reach threshold, leaving 1/3 after the first removal.','off','mag',{peak:.5}],
  ]},
  meissner:{p:{ideal:1},lecture:[
    ['先有外场，再把理想导体变成零电阻。原有磁通保持，中心场仍是零温临界场的 0.2 倍。','Apply the field before making the perfect conductor resistanceless. Frozen flux leaves center field at 0.2 in the chosen units.','end','center'],
    ['同样冷到 3.6 K，换成超导平板。中心的比值只有约 0.000025，靠近表面仍有场。','Cool the superconducting slab to the same 3.6 K. Its center ratio is about 0.000025. Field remains near the faces.','end','center',{ideal:0}],
    ['这一温度下临界场比为 0.75。把外场比调到 0.8，板内又有场了。','The critical field ratio here is 0.75. Set the applied ratio to 0.8. Field fills the slab again.','end','state',{applied:.8}],
  ]},
}
