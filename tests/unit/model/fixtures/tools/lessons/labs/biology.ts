import type { Example,Pair } from './cases.js'
export const subject:Pair=['生物','Biology']
export const examples:Record<string,Example>={
  mendel:{lecture:[
    ['双亲都是 Pp。上面取一个 P，左边也取一个 P，配成第一格的 PP。','Both parents are Pp. Take P from the top and P from the side to make PP.','one','cases'],
    ['开紫花的格子里有 PP，也有 Pp。只有右下角的 pp 开白花。','Both PP and Pp give purple. Only pp in the bottom right gives white.','all','white'],
    ['把上面那株换成 PP。它照样开紫花，但这次每格都能得到 P。','Replace the upper parent with PP. It is still purple, yet now every cell receives a P.','all','white',{a:0}],
  ]},
  population:{lecture:[
    ['数量从 20 开始，环境容得下约 100。到 50 时，上面的线最陡，下面的点也最高。','Start at 20 with a carrying capacity of 100. At 50 the upper curve is steepest and the growth rate below peaks.','peak','change'],
    ['到第 12 年，数量离 100 更近了，可这一年里继续增加的势头已经很弱。','At year 12 the count is closer to 100, but the growth rate has dwindled.','end','change'],
    ['把起点拉到 120。超过环境容纳量，下面的线从 0 以下出发。','Start at 120, above carrying capacity. The growth rate begins below 0.','start','change',{start:120}],
  ]},
  osmosis:{
    setup:['水可以穿过中间的膜，溶质留在两边，膜能左右移动。起初各有 50 mL。','Only water crosses the movable membrane. Both sides start with 50 mL.'],
    ask:['平衡时，左边会有多少水溶液？在图上标一下膜的位置。','Mark the membrane where you expect it to settle. How much solution is on the left?'],
    lecture:[
      ['水净流向左边。两边一样浓时，左边有 75 mL，右边有 25 mL，和溶质的量一样是 3 比 1。','Net flow is leftward until volumes reach 75 mL and 25 mL, the same 3 to 1 ratio as the solutes.',undefined,'left'],
      ['只把左边溶质改成 1 mmol。起初两边就一样浓，水仍在双向通过。','With only 1 mmol on the left, both sides start equally concentrated. Water still crosses both ways.','start','diff',{blue:1}],
    ],
  },
  selection:{lecture:[
    ['甲原来占 20%，乙占 80%。甲留下后代的数量是乙的 2 倍，指的是平均每个个体。','A starts at 20%. Each A contributes twice as many offspring on average as each B.','start','a'],
    ['过 1 代，甲和乙留下的后代数之比是 40 比 80。甲占总数的约 33.3%。','After 1 generation the contributions are in the ratio 40 to 80. A now accounts for about 33.3%.','one','a'],
    ['第 2 代，甲占了一半。没有哪个方块变成圆，变的是下一代里两类各占多少。','By generation 2, A makes up 50%. The mix changed without a single square turning into a circle.','two','a'],
  ]},
  division:{lecture:[
    ['一开始有一对同源染色体。复制后，两个 X 各只有一个空心圆，染色体还是 2 条。','Count the centromere rings in this homologous pair. Even after replication they mark only 2 chromosomes.','copy','r'],
    ['上排的姐妹已经分开。下排先把同源染色体分开，每个细胞里还留着一个 X。','Sisters are apart above. Below, homologues split first. Each cell keeps a whole X.','first','r'],
    ['下排再分一次，姐妹这才分开。数空心圆，每个细胞还是 1 条。','Only now do sisters separate below. Each cell still has one chromosome.','second','r'],
  ]},
}
