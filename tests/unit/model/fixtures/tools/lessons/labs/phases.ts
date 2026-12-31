import type {Example} from './cases.js'
export const examples:Record<string,Example>={
  condensation:{lecture:[
    ['质量取 87 u，数密度取每立方米 10²⁰ 个。冷到 200 nK，低于临界的 397.91 nK，理想气体约 64.37% 进入凝聚。','Use 87 u and 10²⁰ particles per cubic meter. At 200 nK, below 397.91 nK, the ideal condensate fraction is about 64.37%.','end','fraction'],
    ['温度不动，数密度降到 1/8。临界温度降到 1/4，只有 99.48 nK。现在没有凝聚。','Hold T fixed and divide density by eight. The critical temperature falls by four to 99.48 nK. No condensate remains.','end','tc',{density:.125}],
    ['恢复密度。右图再看零温极限，理想气体的 E/p 可以趋于 0，有声速的对照谱下限是 2 mm/s。','Restore density. Separately at zero temperature, ideal E/p approaches zero. The comparison spectrum has a lower limit of 2 mm/s.','end','landau',{density:1}],
  ]},
  edgestates:{lecture:[
    ['链上 12 个格点，跃迁强度交替取 0.5 和 1。无限链体能隙为 2 × (1 − 0.5) = 1。','Twelve sites, alternating hoppings 0.5 and 1. The infinite-chain bulk gap is 2 × (1 − 0.5) = 1.','gap','gap'],
    ['两头是弱键。最接近零的两个能级在 ±0.01173 附近，平均起来，两端格点合计约 75.13%。','Weak end bonds. The nearest levels lie around ±0.01173. Their average end-site weight totals about 75.13%.','end','edge'],
    ['把两头改成强键。体能隙仍是 1，两端权重却降到约 12.04%，隙里没有能级了。','Use strong ends. The bulk gap stays one but the end weight drops to about 12.04%. No levels remain inside the gap.','end','edge',{swap:1}],
    ['再回到弱键开头，把弱键调到 0。两端完全脱开，两个零能态都落在端点上。','Return to weak ends and reduce those bonds to zero. The two end sites detach, hosting both zero-energy states.','end','nearest',{swap:0,inner:0}],
  ]},
  softmatter:{lecture:[
    ['看 32 根短棒。位置在动，取向仍集中在水平方向附近，二维有序度约 0.936。','Positions of the 32 rods change while orientations stay mostly horizontal. Planar order is about 0.936.','half','order'],
    ['把每一根都掉头。有序度没变，因为 2 倍角只多了一整圈。','Reverse every rod. The order is unchanged because the doubled angle gains one full turn.','end','order',{reverse:1}],
    ['换成 64 段自由连接链。每段长 1，沿链有 64，很多条链的均方根末端距却是 √64 = 8。','Switch to 64 freely jointed unit links. Contour length is 64. The RMS end-to-end span across chains is √64 = 8.','end','rms',{kind:1}],
    ['再看胶体。300 K、黏度 1 mPa·s、半径 0.5 µm，2 s 后均方根位移约 1.875 µm。','For a 0.5 µm bead at 300 K and 1 mPa·s, RMS displacement after two seconds is about 1.875 µm.','end','rms2',{kind:2}],
    ['把半径改到 2 µm。扩散系数只剩 1/4，虚线圈半径变成一半。','Increase radius to 2 µm. Diffusivity is quartered, so the dashed radius halves.','end','diffusion',{radius:2}],
  ]},
  doubling:{setup:['1064 nm 光通过 2 mm 晶体。先让各处倍频光的相对相位每 1 mm 转过 π。','1064 nm input, 2 mm crystal. Start with a phase slip of π per mm between second-harmonic contributions.'],
    ask:['以同长度完全匹配为 100%，标出出口的相对强度。','Mark the relative exit intensity. Perfect phase matching gives 100%.'],
    lecture:[
      ['前后两半的贡献方向相反，复振幅走一圈回到 0，出口倍频强度为 0。','The two halves oppose each other. The complex amplitude makes a full turn back to zero, giving zero output.','end','relative'],
      ['退回到 1 mm，前半段还没有被抵消。按整块晶体完全匹配时的出口归一，这里有约 10.13%。','Go back to 1 mm, before cancellation. Relative to the full matched length this point gives about 10.13%.','peak','relative'],
      ['把失配调到 0，各段同向相加。出口达到这把尺的 100%，倍频光的真空波长是 532 nm。','Set mismatch to zero. The slices add in phase. Output reaches 100% on this scale, with vacuum wavelength 532 nm.','end','lambda',{mismatch:0}],
    ]},
}
