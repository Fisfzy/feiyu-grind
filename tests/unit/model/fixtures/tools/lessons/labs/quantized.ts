import type {Example} from './cases.js'
export const examples:Record<string,Example>={
  oscillator:{setup:['第一轮，谐振子基态和第一激发态各占一半，相干叠加，起初同相。右半边的概率约为 89.89%。','First superpose the ground and first excited states equally and in phase. Initially about 89.89% lies on the right.'],
    ask:['过半个周期，右半边的概率是多少？','After half a cycle, what is the probability on the right?'],lecture:[
      ['两态相位差变了 π。原来在右边相长的部分改成相消，右边只剩约 10.11%。','Relative phase shifts by π. Constructive interference on the right turns destructive, leaving about 10.11%.','half','right'],
      ['再走半个周期，右边回到约 89.89%。平均能量始终为 1 个 ℏω。','Another half cycle returns the right side to about 89.89%. The mean energy remains one ℏω.','end','energy'],
      ['同样的权重换成统计混合，直接把两个概率密度相加再除以 2，左右始终各一半。','Use a mixture with the same weights. Average the densities instead. Each side stays at half.','half','right',{mixture:1}],
    ]},
  hydrogen:{lecture:[
    ['先选 1s。每次都准备一个相同的氢原子，只测一次位置。左边的 32 个点来自 32 次制备。','Start in 1s. Each atom is prepared the same way and measured once. The first 32 dots are from 32 preparations.','few','count'],
    ['量半径还得算上球壳面积。1s 在核处点密度最大，但半径为 0 时，径向概率密度为 0。','A radius counts a whole shell. The 1s point density peaks at the nucleus but radial density is zero at radius zero.','many','shell',{radius:0}],
    ['半径取 1 个玻尔半径，径向密度到达峰值。球内理论概率约 32.33%，这批 640 个点中有 203 个在里面。','The radial density peaks at one Bohr radius. The theoretical inside probability is about 32.33%. This sample has 203 of 640 inside.','end','sample',{radius:1}],
    ['换成 2s，半径 2 处径向密度正好为 0。投影会把球外的点画到圈内，蓝点才按三维距离筛过。','In 2s the radial density vanishes at radius 2. A projection can put outside points inside the circle. Blue uses true 3D distance.','end','shell',{state:1,radius:2}],
    ['换成 2p z，穿过核且垂直 z 轴的整个平面都是节点。','In 2p z the plane through the nucleus perpendicular to z is a node.','end','shell',{state:2}],
  ]},
  variation:{lecture:[
    ['原振子的劲度提高 44%，新角频率是 1.2 倍。能量用原来的 ℏω₀ 计，真实基态是 0.6。','Increase stiffness by 44%. Frequency grows by a factor 1.2. In original ℏω₀ units the exact ground energy is 0.6.','start','exact'],
    ['拖高斯参数 β 到 1.2，试探能量正好碰到 0.6。二阶展开却给出 0.5979，已经低于真值。','Set Gaussian parameter β to 1.2. The trial reaches 0.6. The second-order expansion gives 0.5979, below the true value.','min','second'],
    ['再到 β = 2，试探能量回升到 0.68。归一化试探态有上界保证，截断的展开式没有。','At β = 2 the trial rises to 0.68. A normalized trial gives an upper bound. A truncated series lacks that guarantee.','end','trial'],
    ['另看半径 1 m 的硬球。入射线偏 0.5 m，出射转过 120°。总截面是 π m²。','For a separate sphere of radius 1 m, an offset of 0.5 m gives a 120° deflection. The total cross section is π m².','end','angle',{kind:1}],
    ['改成正撞，转角变为 180°，能撞中球的整片入射面积仍然是 π m²。','A head-on ray reverses by 180°. The entire area that can hit the sphere stays π m².','end','total',{offset:0}],
  ]},
  bloch:{lecture:[
    ['从 +x 方向制备。沿 z 轴读到 + 的概率是 50%，这一次只读到 +1。','Prepare along +x. The z probability of + is 50%. This one shot returns only +1.','start','outcome'],
    ['换一份相同制备，立刻改测 x，读到 + 的概率为 100%。','Take a freshly prepared copy and measure x immediately. The probability of + is 100%.','start','chance',{axis:1}],
    ['4 微秒进动一周，退相干时间为 2 微秒。方向回来了，向量只剩约 0.1353，测 x 得 + 的概率约为 56.77%。','One turn takes 4 μs with dephasing time 2 μs. The direction returns, but length is about 0.1353. The x probability of + is about 56.77%.','end','length'],
    ['关掉相位噪声，再走一圈，向量长度一直是 1。','Remove phase noise and repeat. The vector stays at unit length.','end','purity',{ideal:1}],
  ]},
  bellpair:{lecture:[
    ['一对自旋处于单态。两端沿同一方向测，结果总相反。只看左边，一半是 +。','Measure a spin singlet along the same axis. Results always disagree. The left side alone sees half +.','start','local'],
    ['让左边两组方向相差 90°，右边取 ±45°。四组相关代入 CHSH，绝对值约 2.828，超过局域上限 2。','Take left settings 90° apart and right settings ±45°. The four correlations give an absolute CHSH value near 2.828, above the local bound 2.','end','score'],
    ['改看 A′B′。右边为 + 时左边约 85.36% 为 +，但得先收到右边的记录。左边单独看仍只有 50%。','For A′B′, about 85.36% on the left are + given right +. That requires the right record. The left alone still sees 50%.','end','post',{setting:3}],
    ['混入 40% 白噪声，CHSH 绝对值约 1.697。这一组测量没有越界，单凭它不能判定没有纠缠。','Mix in 40% white noise. Absolute CHSH falls to about 1.697. No violation here does not establish absence of entanglement.','end','score',{visibility:60}],
  ]},
  zeeman:{lecture:[
    ['取零场波长 600 nm 的正常塞曼跃迁。没有磁场时，三个上态能量相同，三条线重在一起。','Use a normal Zeeman transition at 600 nm. With zero field the three upper states coincide in energy and the lines overlap.','start','split'],
    ['加到 1 T，从侧面看。相邻中心分开约 13.996 GHz，m = +1 这支波长约 599.983 nm。','At 1 T, viewed from the side, adjacent centers are about 13.996 GHz apart. The m = +1 wavelength is about 599.983 nm.','end','split'],
    ['换到沿磁场看，中间的 π 线权重降到 0。能级还在，只是这个方向接收不到这条线。','View along the field. The central π weight falls to zero. The state remains, but the line sends no radiation in this direction.','end','share',{view:0,line:1}],
    ['换到无外场的氢原子能级。跃迁 3 → 2 给出真空波长约 656.47 nm。','Switch to field-free hydrogen. Transition 3 → 2 gives a vacuum wavelength of about 656.47 nm.','start','wave',{kind:1}],
    ['把上能级逐个加到 6。6 → 2 约为 410.29 nm。线越挤越近，中心仍落在离散位置。','Step the upper levels up to 6. Transition 6 → 2 gives about 410.29 nm. Lines crowd together at discrete centers.','end','wave'],
  ]},
}
