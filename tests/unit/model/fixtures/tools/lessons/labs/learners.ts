import type {Example} from './cases.js'
export const examples:Record<string,Example>={
  axesfit:{setup:['6 个点分两排。把同一列的圆和三角看成 1 对。','Six points in two rows. A circle and triangle in the same column make one pair.'],
    ask:['投到第一主成分后，3 对中还有几对的位置能分开？','How many pairs remain distinct after projection onto the first principal component?'],
    lecture:[
      ['沿排的方差是 6，跨排的方差只有 1。投到第一主成分上，同列的圆和三角都叠在一起，分开的有 0 对。','Variance along each row is six, against one across rows. On the first component all paired shapes coincide. Zero pairs remain distinct.',undefined,'apart'],
      ['改沿线性支持向量机（SVM）分界线的法向投影。每对分别到两侧，3 对都能分开。','Project onto the normal of the linear SVM separator. All three pairs split across the two sides.','end','apart',{svm:1}],
      ['如果把半行距改为 3，跨排的方差就变成 9。这次 PCA 也会选跨排方向。','Increasing the half-gap to three gives a between-row variance of nine. PCA now picks the across-row axis too.','end','var',{svm:0,gap:3}],
    ]},
  unroll:{lecture:[
    ['从末端的梯度 1 往回乘。每次乘 0.5，5 步剩 1/32。','Start with final derivative one. Multiply by one half five times. One thirty-second remains.','half','grad'],
    ['10 步只剩 1/1024。纵轴每少 1，表示绝对值缩小到原来的十分之一。','After ten steps only one over 1024 remains. One unit lower here means a tenfold drop in magnitude.','end','grad'],
    ['加上原样通过的支路，单步乘数从 0.5 变成 1.5，10 步反倒放大到约 57.7。','An identity shortcut changes the multiplier to one and a half. After ten steps the derivative grows to about 57.7.','end','grad',{residual:1}],
    ['把原支路系数改为 0，现在每次乘 1，梯度才保持在 1。','Set the original branch weight to zero. The residual multiplier is now one and the derivative stays one.','end','grad',{weight:0}],
  ]},
  diffusion:{lecture:[
    ['20 个点原来分在 −1 和 1。描边点从左边出发。加噪 8 步，按现在的位置算，它来自右边的概率约为 60.8%。','Twenty points start at minus one or one. The outlined point began on the left. After eight steps its observed position gives about 60.8 percent posterior probability to the right.','noise','right'],
    ['沿条件分布反向抽样。种子为 5，这次描边点回到了 −1。','Sample from the reverse conditional distributions with seed five. The outlined point returns to minus one.','end','x'],
    ['只把反向种子换成 6。回到噪声端，20 个坐标和刚才逐个相同。','Change only the reverse seed to six. All twenty coordinates at the noisy end are identical to the previous run.','noise','right',{resample:6}],
    ['这次它去了 1。模型用当前位置计算两边的可能性，并没有查表寻找原来的身份。','This time it reaches one. The sampler weights both possibilities from the current location without consulting an identity record.','end','x'],
  ]},
  retrieval:{lecture:[
    ['找周二的开门时间。每块切成 3 格。前两块各命中 2 个词，同分先取靠前的。','Find Tuesday’s opening time. With three units per chunk the first two each match two words. Ties favor the earlier one.','score','count'],
    ['只取第 1 块，连周二都没有。','Retrieve only the first chunk and Tuesday is missing.','end','evidence'],
    ['改成每块 4 格，这次第 2 块得 3 分。取回的 4 格里有周二和 10 点。','Four units per chunk give the second chunk three points. Tuesday and ten am appear in the four retrieved slots.','hit','evidence',{chunk:4}],
    ['上下文只给 3 格，10 点被截掉了。检索拿到和回答时看得到，是两步。','With only three context slots, ten am is cut off. Retrieval and inclusion are separate steps.','end','slots',{budget:3}],
    ['给回第 4 格，依据才完整。这里只查材料，不能保证最终回答正确。','Restore the fourth slot. Now the record is complete. This evidence check cannot guarantee a correct answer.','end','evidence',{budget:4}],
  ]},
}
