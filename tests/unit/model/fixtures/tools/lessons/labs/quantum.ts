import type {Example} from './cases.js'
export const examples:Record<string,Example>={
  boxwell:{lecture:[
    ['1 nm 宽的无限深势阱（infinite square well），取第 2 能级。选中正中间的 10%，电子落在这段的概率约 0.645%。','In a 1 nm infinite square well take level 2. The central tenth contains about 0.645% of the probability.','zero','chance'],
    ['过 1/4 周期，波函数的实部整条变成 0。这时还有虚部，下方的概率密度（probability density）没变。','After a quarter cycle the real part vanishes. The imaginary part remains and the probability density below is unchanged.','quarter','chance'],
    ['再过 1/4 周期，实部翻了个面。中央仍然是节点（node），两边的概率没有互换。','Another quarter cycle reverses the real part. The central node stays fixed. No probability crossed it.','half','nodes'],
    ['改到第 1 能级。中央变成峰，同一段概率升到约 19.84%。','Switch to level 1. The center becomes a maximum. In that same interval the probability rises to about 19.84%.','zero','chance',{level:1}],
  ]},
  tunneling:{lecture:[
    ['蓝虚线是 1 eV 的电子能量。橙色势垒高 2 eV，宽 0.2 nm。先从左边开始读。','The dashed blue line marks a 1 eV electron. The barrier is 2 eV high and 0.2 nm wide. Start on the left.','in','x'],
    ['把探针移到一半。下图读的是概率密度（probability density）的对数，往下 1 格数量级，密度就缩到 1/10。','Move halfway through. The lower plot uses the base-10 log of density. One unit down means one tenth the density.','middle','density'],
    ['右边仍有透射。透射概率（transmission probability）约 40.44%，反射约 59.56%。','There is transmission on the right. About 40.44% transmit and 59.56% reflect.','out','transmit'],
    ['只把势垒加宽到 0.4 nm，透射概率降到约 6.42%。过去的电子能量仍是 1 eV。','Double the width to 0.4 nm. Transmission drops to about 6.42%. Transmitted electrons still have 1 eV.','out','transmit',{width:.4}],
  ]},
  packet:{lecture:[
    ['初始位置标准差 1 nm，动量标准差除以 ℏ 是 0.5 nm⁻¹。两者相乘是 0.5。','Initially position has standard deviation 1 nm and momentum divided by ℏ has spread 0.5 nm⁻¹. Their product is 0.5.','start','product'],
    ['把位置标准差压到 0.5 nm。下面的动量分布宽了 1 倍，乘积仍是 0.5。','Halve the initial position spread to 0.5 nm. Momentum spread doubles and the product stays 0.5.','start','momentum',{sigma:.5}],
    ['放开让电子自由演化，约 4.32 fs 后位置方差翻倍，动量分布保持原样。','Let it evolve freely. After about 4.32 fs position variance doubles while momentum probability stays the same.','wide','spread'],
    ['现在这个乘积已经超过 0.5。不确定性原理（uncertainty principle）给的是下界。','The product now exceeds 0.5. The uncertainty principle gives a lower bound.','end','product'],
  ]},
  spinpath:{
    setup:['先选出 +z 自旋（spin）。第一次演示在中间测横向，保留两路并分别再测 z 方向。','Prepare spin +z. In the first run, measure along x and send both recorded branches to final z measurements.'],
    ask:['末端再次得到 +z 的占最初的百分之几？','Mark the percentage of the original input detected as +z at the end.'],
    lecture:[
      ['横向测量让两路各占 50%。每路再测 z，各有一半进 +z。25% 加 25%，一共是 50%。','Each horizontal branch receives 50%. Each gives half of that to +z. Add 25% and 25% to get 50%.',undefined,'plus'],
      ['去掉中间测量，直接再测 z。这时 +z 占 100%。','Bypass the middle measurement and repeat z directly. The +z outcome now has 100%.','end','plus',{keep:0}],
      ['放回横向测量，只留 + 那支。最初 100 份里约 50 份留下，最终约 25 份进 +z。','Restore the x measurement but retain only its + branch. Out of 100 inputs about 50 survive and 25 reach +z.','end','plus',{keep:2}],
    ],
  },
}
