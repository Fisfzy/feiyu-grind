import type {Example} from './cases.js'
export const examples:Record<string,Example>={
  spectrumshift:{lecture:[
    ['右移把首项变成 0。若右移后等于原向量乘 1，首项只能是 0，往后推每项都是 0。','Right shift inserts zero. If shifting gives the original vector times one, the first term and then every term must be zero.','exact','eigen'],
    ['试前 8 项各取 1/√8，后面全是 0。右移后相减，中间都消掉，首尾各差 1/√8，残差范数 0.5。','Take eight entries of 1/√8 followed by zeros. Subtraction cancels the middle. The two ends give residual norm 0.5.','end','residual'],
    ['换成 128 项，残差降到 0.125。N 继续增大，输入范数一直是 1，输出却趋于 0，所以不存在有界逆。','With 128 entries the residual drops to 0.125. Inputs of norm one approach zero in output, ruling out a bounded inverse.','end','residual',{terms:128}],
    ['λ = 1 在谱里，却没有非零特征向量。把蓝点拖到圆外，再查逆的上界。','One lies in the spectrum despite having no eigenvector. Move outside the disk to check the inverse bound.','end','zone'],
  ]},
  haar:{lecture:[
    ['把 16 格里的一个脉冲放在编号 2。第 1 频格的幅度是 1，相位是 −45°。','Put a spike at index 2 of 16. Fourier bin 1 has magnitude one and phase −45°.','fft','phase'],
    ['向后挪 8 格到编号 10。幅度仍是 1，相位变成 135°。','Move it eight slots to index 10. Magnitude stays one. The phase changes to 135°.','fft','phase',{start:10}],
    ['看 Haar 小波。先用平均值铺平，再加回两层差，脉冲已经缩到编号 8 到 11 这 4 格。','Start from the mean. With two Haar detail layers, only slots 8 through 11 remain nonzero.','half','level'],
    ['把更细的两层也补回，只剩编号 10，误差回到 0。','Restore the two finest layers. Only slot 10 remains and error returns to zero.','end','distance'],
  ]},
  finiteelement:{setup:['两端固定，长 1。先把单位集中力放在中点。2 段网格正好接住真解峰高 1/4。','Fixed ends one unit apart. Start with a unit load at the midpoint. Two elements capture the peak 1/4.'],
    ask:['换成 3 个等长单元，中点的有限元高度是多少？请在图上标。','With 3 equal elements, mark the approximate height at the midpoint.'],
    lecture:[
      ['3 段的两个内节点在 1/3 和 2/3，解出的高度都是 1/6。用直线连接，中点也只能是 1/6，低了 1/12。','The interior nodes at 1/3 and 2/3 both solve to 1/6. Their straight link puts the midpoint at 1/6, short by 1/12.','end','height'],
      ['同一根弦换成 4 段。中点又成了节点，折线能准确经过峰顶。','With four elements the midpoint is a node again. The pieces reproduce the exact peak.','end','error',{elements:4}],
      ['保持 4 段，把力移到 0.375。折点又落进单元里面，误差回到 0.0625。','Keep four elements. Move the load to 0.375, inside an element. Error returns to 0.0625.','end','error',{load:.375}],
    ]},
  voronoi:{lecture:[
    ['4 个角围成边长 4 的正方形，中间的 E 在 (2, 2)。外圈有直角，但任取两点，连线都留在里面。','The corners make a square of side four with E at (2, 2). Its corners are sharp, yet each segment stays inside.','start','area'],
    ['每处交给最近的点。共享一条边的区域连起站点，一共 8 条对偶边。','Assign each location to its nearest site. Connecting sites across shared edges gives eight dual edges.','end','edges'],
    ['把 E 放到 A 上，外圈面积还是 16。对角区域只碰一个点，剩下 4 条对偶边。','Put E on A. Hull area remains 16. Opposite regions share just one point, leaving four dual edges.','end','edges',{x:0,y:0}],
    ['把 E 拖到 (5, 2)，右边多出底 4 高 1 的三角形，面积变成 18。','Move E to (5, 2). A triangle of base four and height one brings hull area to 18.','end','area',{x:5,y:2}],
  ]},
  branchbound:{lecture:[
    ['两种原料各 8 份。连续最优产量都是 8/3，取整成 3 和 3 却各要 9 份。','With eight of each resource the continuous optimum uses 8/3 of each output. Rounding both to three requires nine of each resource.','start','round'],
    ['把 x 分成至少 3 或至多 2。先看至少 3 这边，(3, 2) 可行，收益是 3 × 3 + 2 × 2 = 13。','Split x at three or more versus two or less. In the first branch (3, 2) is feasible with revenue 13.','node0','best'],
    ['另一边即使允许小数也只有 12，到这里就能停。','Even with fractional outputs the other branch tops out at 12. Close it.','node1','bound'],
    ['留下 (3, 2)。A 用 8 份，B 用 7 份，收益 13。','Keep (3, 2). It consumes 8 A and 7 B and earns 13.','end','best'],
  ]},
}
