import type {Example} from './cases.js'
export const examples:Record<string,Example>={
  partitionz:{setup:['低能级有 1 个状态，高能级先设 3 个。能隙 Δ = kB × 300 K，温度 300 K。','Start with one ground state and three upper states. The gap is kB × 300 K. Set T = 300 K.'],
    ask:['抽到高能级的总概率有多大？','What is the total probability of the upper level?'],lecture:[
      ['低能态权重为 1。高能态每个是 1/e，3 个合起来有 3/e。除以配分函数 1 + 3/e，得到约 52.46%。','The ground weight is 1. Each excited state weighs 1/e. Divide their total 3/e by the partition function 1 + 3/e to get about 52.46%.','end','chance'],
      ['降到约 273.07 K，两层的总权重都为 1。单个高能态的概率只有低能态的三分之一。','At about 273.07 K both level weights equal 1. A single excited state has a third of the ground-state probability.','equal','sum'],
      ['回到 300 K。把高能态从 3 个改成 1 个，高能级概率就降到约 26.89%。','Back at 300 K, keep only one excited state. The upper probability falls to about 26.89%.','end','chance',{degeneracy:1}],
    ]},
  occupation:{lecture:[
    ['只看环上的 11 个动量态，动能除以 kB 等于编号的平方，单位 K。费米子化学势除以 kB 取 5 K，温度取 0 K。','Take 11 momentum modes on a ring. Energy divided by kB is j squared in K. Set the fermion chemical potential over kB to 5 K at zero temperature.','start','count'],
    ['编号 −2 和 2 的态都被占了。它们的动量抵消，动能却各有 4 kB K。连同 ±1 两态，总动能是 10 kB K。','Modes −2 and 2 are occupied. Their momenta cancel but each contributes 4 kB K. Include modes ±1 to get 10 kB K.','start','energy',{mode:-2}],
    ['升到 4 K，点编号 0。玻色子的化学势除以 kB 取 −1 K，该态平均约 3.52 个粒子，费米子仍少于 1 个。','Warm to 4 K and select mode 0. At boson chemical potential over kB of −1 K, it averages about 3.52 bosons. The fermion value remains below one.','end','boson',{mode:0}],
  ]},
  ising:{lecture:[
    ['12 × 12 个自旋首尾相接，外场为 0。温度 kBT/J₀ = 1.6，翻转第 65 号格要多出 4 J₀，抽到它时接受概率约 8.21%。','On a periodic 12 × 12 lattice in zero field, kBT/J₀ = 1.6. Flipping site 65 costs 4 J₀, giving about 8.21% acceptance when proposed.','start','change'],
    ['同一个种子扫 60 轮，平均自旋约 0.972。此刻选中格的四个邻居都跟它同向，翻转代价升到 8 J₀。','After 60 sweeps the mean is about 0.972. All four neighbors agree with the selected site, raising its flip cost to 8 J₀.','end','mag'],
    ['把温度升到 4，重放相同的随机提议，平均自旋约 −0.111。要确定临界温度，还得比较不同尺寸、更多时刻。','Raise temperature to 4. Replay the same proposals and the mean ends near −0.111. Locating the critical point takes more sizes and samples.','end','mag',{temp:4}],
  ]},
  twins:{lecture:[
    ['目标星离地球 4 光年，飞船以 0.8c 飞过去再原速返回。飞船系量出的单程距离为 2.4 光年。','A star is 4 light-years away in the Earth frame. Travel out and back at 0.8c. Each ship frame measures 2.4 light-years.','start','contracted'],
    ['到转弯处，地球过了 5 年，飞船过了 3 年。沿两条虚线看，去程认定地球同时刻为 1.8 年，回程认定是 8.2 年。','At the turn Earth elapsed time is 5 years and ship time 3. The outgoing frame assigns 1.8 years to Earth and the incoming frame 8.2.','turn','jump'],
    ['改变的是判同时的办法。飞船掉头后又过 3 年，两人重逢，地球过了 10 年，飞船只过了 6 年。','The simultaneity assignment changes. After 3 more ship years the clocks reunite showing 10 Earth years and 6 ship years.','end','proper'],
  ]},
  freefall:{lecture:[
    ['舱里有 60 kg 的砝码和离地板 1 m 的球。舱和球一起自由落下，球离地板仍是 1 m，秤的支持力为 0。','A 60 kg mass rests on a scale and a ball starts 1 m up. In a freely falling cabin the ball stays 1 m up while the scale reads zero.','end','weight'],
    ['让舱停在地面，g 取 9.8 m/s²。约 0.452 秒球碰地板，秤托住砝码要用 588 N。','Hold the cabin on the ground at g = 9.8 m/s². The ball reaches the floor in about 0.452 s. The scale supports 588 N.','end','weight',{kind:2}],
    ['远离引力源，让火箭以同样大小的加速度上升。球到地板的时间和秤的读数都一样。','Far from gravity, accelerate a rocket upward at the same rate. Fall time and scale reading match.','end','height',{kind:1}],
    ['把观察范围放大。引力方向和大小随位置变，一圈自由落下的小球会沿径向拉开，横向靠近。','Over a larger region gravity varies. A ring of freely falling balls stretches radially and squeezes sideways.','end','stretch',{kind:3}],
    ['再看太阳边缘掠过的光。瞄准距离取 695700 km，一阶弱场公式给出的总偏折约为 1.751 角秒。','For light grazing the Sun at impact parameter 695700 km, the leading weak-field formula gives about 1.751 arcseconds.','end','angle',{kind:4}],
  ]},
  blackhole:{lecture:[
    ['取一个太阳质量的无自转黑洞，长度单位用 GM/c²。半径 9 处可以稳定绕行，一圈在远处看约 0.836 毫秒。','Take a nonrotating black hole of one solar mass. Use GM/c² as length unit. At radius 9 a stable orbit takes about 0.836 ms as seen from afar.','quarter','time'],
    ['移到半径 5，仍有圆轨道，但小扰动会放大。稳定边界在 6。','At radius 5 a circular orbit still exists, but small perturbations grow. The stability boundary is 6.','half','status',{radius:5}],
    ['半径 3 是光子球。另在这里托住一个光源，它发向远处的光红移约 0.732。','Radius 3 is the photon sphere. A separate supported light source here has redshift about 0.732 at infinity.','quarter','red',{radius:3}],
    ['半径 2 是视界。已经不能把光源托在这里静止，静止光源的红移公式停用。','At radius 2 the horizon is reached. No source can remain static here, so the static redshift formula stops.','start','status',{radius:2}],
  ]},
}
