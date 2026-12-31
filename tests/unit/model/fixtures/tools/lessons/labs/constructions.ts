import type {Example} from './cases.js'
export const examples:Record<string,Example>={
  universal:{lecture:[
    ['两个二元集的积。要让一个点投到 0 和 0，先数候选里标着 00 的点。','For two binary sets, count the points projecting to 0 and 0 in the proposed product.','object','all'],
    ['有 2 个 00，选哪个都能接上。多出来的点让唯一性失败。','Either of two copies of 00 works. The extra point breaks uniqueness.','end','routes'],
    ['删掉多余的 00。现在每种要求都恰有 1 条箭头。','Remove the extra 00. Now every request has a unique mediator.','end','passed',{shape:0}],
    ['再看拉回。左边保持，右边对调，落点必须相同。所以只要 01 和 10。','For a pullback of identity and flip the final outputs must agree. Only 01 and 10 are compatible.','end','all',{kind:2,probe:1}],
    ['换成两个单点集的余积，箭头反过来。若把两点并在一起，就不能一个送到 0，另一个送到 1。','Reverse direction for a coproduct of two singletons. Merging the points makes it impossible to send one to 0 and the other to 1.','end','routes',{kind:1,shape:1}],
  ]},
  quintic:{lecture:[
    ['看复平面。这个五次方程有 3 个实根，还有 1 对共轭复根。','The quintic has three real roots and one conjugate pair in the complex plane.','start','size'],
    ['取共轭。0、1、2 号实根不动，3、4 号交换。','Conjugation fixes real roots 0, 1 and 2. It exchanges roots 3 and 4.','once','fixed'],
    ['不可约性还给出一个 5 循环。它和刚才的对换生成整个 S₅。导出列停在 60，这 5 个根不能从有理数用根式表示。','Irreducibility also yields a 5-cycle. Together they generate S₅, whose derived series stalls at order 60. These roots cannot be expressed by radicals over the rationals.','end','series',{operation:1}],
    ['换成 x⁵ − 1。仍有 5 个根，群却是 4 阶循环群，导出列到了 1，根式可解。','Switch to x⁵ − 1. Again five roots, but the cyclic group of order four reaches the identity. Radicals suffice.','end','series',{unity:1}],
  ]},
  characters:{lecture:[
    ['3 循环把三个位置都换了。置换矩阵的 3 个对角元全是 0，迹就是 0。','A 3-cycle moves all three positions. The permutation matrix has three diagonal zeros and trace zero.','start','trace'],
    ['换一组基，矩阵分成 1 维和 2 维两块。对角线 1、−1/2、−1/2，和还是 0。','Change basis to one- and two-dimensional blocks. The diagonal 1, −1/2, −1/2 still sums to zero.','id','trace',{rep:1}],
    ['三个类的迹是 3、1、0。按 1、3、2 加权，平凡表示的重数是 (3 + 3 + 0) / 6 = 1。标准表示也出现 1 次。','Class traces are 3, 1, 0. Weight by 1, 3, 2. The trivial multiplicity is (3 + 3 + 0) / 6 = 1. The standard one appears once too.','end','mult'],
    ['同一个群还可以只留下符号。此时对换的矩阵只有 1 个数 −1。','The same group also has the sign representation. A transposition acts by the one entry −1.','end','trace',{rep:3,element:1}],
  ]},
  spinors:{lecture:[
    ['绕 z 轴转 180°，空间箭头到左边。自旋向上的振幅相位走了 −90°。','Rotate 180° around z. The spatial vector points left. The spin-up amplitude phase moves by −90°.','turn180','angle'],
    ['转满 360°，箭头回来了。旋量相对没转的支路差一个负号，同相出口概率降到 0。','At 360° the spatial vector is back. Relative to the unrotated arm the spinor has a minus sign. The plus port falls to zero.','turn360','plus'],
    ['到 720°，两条支路才重新同相。没有参考支路时，单独的整体负号看不出来。','At 720° the two arms agree again. A global sign alone is not observable without a reference.','end','plus'],
    ['再看两个小转动的交换子。把 ε 从 15° 调小，XY 顺序的归一化系数趋近 +1，反过来趋近 −1。','For small rotations, reduce ε from 15°. The normalized commutator coefficient approaches +1 for XY and −1 in reverse.','end','bracket',{mode:1}],
  ]},
  zetawaves:{p:{pairs:4},lecture:[
    ['到 8 为止遇到 2、3、4、5、7、8。4 和 8 都是 2 的幂，各贡献 ln 2，在 8 本身只取跳跃的一半。','Through 8 the prime powers are 2, 3, 4, 5, 7 and 8. Each power of 2 contributes ln 2. Take half the jump at 8 itself.','start','actual'],
    ['减去 x，直接计算约 −1.61317。只加 4 对共轭零点，近似约 −1.70233。','Subtract x. The direct residual is about −1.61317. Four conjugate pairs give −1.70233.','end','approx'],
    ['换 24 对，8 这里约 −1.65332。这个点更接近了，不能由此断言所有非平凡零点的实部都等于 1/2。','With 24 pairs the value here is about −1.65332. A closer fit at 8 cannot establish the real part of every nontrivial zero.','end','terms',{pairs:24}],
  ]},
}
