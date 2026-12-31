import type {Example} from './cases.js'
export const examples:Record<string,Example>={
  randspace:{lecture:[
    ['比较 ABACAB 和 BACB。每个前缀都留一格，算上空串，整张表要 7 × 5 = 35 格。','Compare ABACAB with BACB. Including empty prefixes, the full table reserves 7 × 5 = 35 cells.','two','slots'],
    ['每行算 4 格，6 行共 24 步。右下角是 4，因为可以依次取到 B、A、C、B。','Four updates per row for six rows give 24 updates. The final length is four. Pick B, A, C, B in that order.','end','length'],
    ['换成两行轮流用。算第 3 行第 1 格时，第 1 行的位置已经让给第 3 行。','Use a pair of rows. When the first cell in row three is computed, row three takes over storage from row one.','reuse','slots',{roll:1}],
    ['还是 24 步，长度还是 4。预留格子从 35 减到 10。','Still 24 updates and length four. Reserved cells drop from 35 to 10.','end','length'],
    ['再单独看随机检验。17 减 1 等于 2 的 4 次方。底数取 6，余数从 6 到 2、4、16，遇到 16 通过这一轮。','Separately, test 17. Since 16 is two to the fourth, start at 6 and square modulo 17. The residues reach 2, 4, 16. The round passes.','one','result',{case:1}],
    ['如果先固定一个奇合数，再独立均匀抽 3 次底，全部通过的概率至多为 1/64。这个上界没有给 17 分配概率。','For a fixed odd composite, three independent uniform rounds all pass with probability at most 1/64. No probability is assigned to 17 by this bound.','end','bound'],
  ]},
  challenge:{
    setup:['两个球只差颜色。验证者看不出区别，每轮独立抛一枚公平硬币决定是否交换，回答者只说换没换。','Two balls differ only in color. The verifier cannot tell them apart. A fair coin decides whether to swap on each round. The responder reports swap or stay.'],
    ask:['看不出区别的人，3 轮都猜对的概率是多少？','What is the chance of three correct blind guesses in a row?'],
    lecture:[
      ['连续 3 轮都猜对要把 3 个一半相乘，得到 12.5%。这一份记录只猜对了 1 轮。','Multiply three factors of one half to get 12.5%. This run had one correct answer.','end','blind'],
      ['只看第一轮，盲答仍有 50% 的机会猜中。','With just the first round a blind responder has a 50% chance.','one','blind'],
      ['换成能分辨的人，同样的 3 轮都答对了。他只报是否交换，没有告诉验证者哪个球是什么颜色。','A responder who can tell the difference answers the same three rounds correctly, without naming a color.','end','correct',{sees:1}],
      ['独立问 8 轮时，盲答全对的机会为 1/256，约 0.391%。','For eight independent rounds the blind all-correct chance is 1/256, about 0.391%.','end','blind',{rounds:8}],
    ]},
  nms:{lecture:[
    ['框 A 和 B 各有 1200 平方像素，重叠 900。并集是 1500，IoU 等于 0.6。B 和标注完全重合。','A and B each cover 1200 square pixels and share 900. Their union is 1500 and IoU is 0.6. B fits the annotation exactly.','start','iou'],
    ['阈值为 0.5。A 的分数最高，先留下 A，抑制 B。A 和 C 的 IoU 只有 1/3。','Use threshold 0.5. Highest-scoring A survives and suppresses B. A overlaps C by only one third.','first','removed'],
    ['B 虽然和 C 也重叠了 0.6，却已出局。最后留下 A 和 C。','B overlaps C by 0.6 too, but has been removed. A and C survive.','end','kept'],
    ['只把 B 的分数升到 0.95，它先被选中。现在 A 和 C 都被抑制，标注根本没动。','Change only B’s score to 0.95. B goes first and suppresses both others, with no change to the annotation.','end','kept',{winner:1}],
    ['把阈值改成 0.6。相等时不抑制，这次 3 个框都留下。','At a threshold of 0.6 equality survives. All three remain.','end','kept',{cut:.6}],
  ]},
  windowed:{lecture:[
    ['把 500 和 625 Hz 两个余弦相加，各占一半。用 4 ms 的窗看 80 ms 处，两个峰挤在一起。','Mix 500 and 625 Hz cosines at half amplitude each. With a 4 ms window at 80 ms the peaks blend.','mid','middle'],
    ['换 64 ms 的窗。两个峰各约 0.5，中间 562.5 Hz 处几乎是 0。','Switch to 64 ms. Each peak is about 0.5 and the midpoint at 562.5 Hz is nearly zero.','mid','low',{samples:256}],
    ['再换一种信号。到 80 ms 才从 500 变为 1000 Hz。窗中心还在 72 ms，长窗已经包含了变化以后的样本。','Change signals. A 500 Hz tone switches to 1000 Hz at 80 ms. With the center still at 72 ms a long window already includes later samples.','before','high',{kind:1,tone:1000}],
    ['改回 4 ms。窗口只覆盖 70 到约 74 ms，1000 Hz 处的振幅接近 0。','Return to 4 ms. Only samples from 70 to nearly 74 ms enter. The 1000 Hz amplitude is near zero.','before','high',{samples:16}],
  ]},
  recommender:{lecture:[
    ['新读者只看过 A。A 与 B 有 3 位共同读者，各有 4 人点击，所以相似度为 3/4。B 排在前面。','The new reader saw only A. A and B share three readers and have four each. Their cosine is 3/4, so B leads.','start','scoreB'],
    ['按这个顺序推 8 轮。C 的展示是 0，点击也是 0。','Rank for eight rounds. C has zero exposures and zero clicks.','end','shown'],
    ['保持点击概率和抽样序列不变。第一轮换成 C，这次读者点了。C 的新分数约为 0.644。','Keep the click probabilities and draws. Offer C first. It gets a click and its new score is about 0.644.','first','scoreC',{offer:1}],
    ['随后还是按排名展示。这份样本里 C 得到 8 次展示。换个种子，结果也可能不同。','Then resume ranking. C gets eight impressions on this run. Another seed can give another outcome.','end','shown'],
  ]},
  wordpairs:{lecture:[
    ['读后面有 3 次书、1 次报，地图 0 次。直接除以 4，会给地图 0 的概率。','After read we counted three books, one paper and no maps. Raw counts give map probability zero.','start','prob'],
    ['每个候选各补 1 份。分子变成 1，分母加了 3，地图的概率估计变为 1/7。','Add one to each choice. The numerator is one and the denominator gains three. Map now has probability 1/7.','start','prob',{alpha:1}],
    ['沿列看原始次数。书和地图共同出现过的左邻是借，点积里这一项为 2 × 1。','Read original columns. Book and map share the left context borrow. This contributes 2 × 1 to the dot product.','two','dot'],
    ['最后除以两个向量的长度。余弦是 2/√221，约 0.135。它和刚才的条件概率回答的是两个问题。','Divide by the two vector lengths. Cosine equals 2/√221, about 0.135. It answers a different question from next-word probability.','end','similar'],
  ]},
}
