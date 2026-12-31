import type {Example} from './cases.js'
export const examples:Record<string,Example>={
  fitting:{lecture:[
    ['7 个圆点是训练数据。另留 6 个菱形，只用来看新位置准不准。直线没法贴住两头。','Fit only the seven circles. Hold out six diamonds to check new positions. A straight line misses both ends.','low','valid'],
    ['换成 2 次曲线。验证点的均方误差约为 0.058，留意两端菱形到曲线的距离。','Try degree two. Validation mean squared error is about 0.058. Watch the gaps near the ends.','quad','valid'],
    ['升到 4 次，训练误差又降了，验证误差反而升到约 0.103。','At degree four training error drops again, but validation error rises to about 0.103.','four','train'],
    ['6 次曲线穿过全部训练点，验证误差却超过 5。连训练点的偏差都跟着学了，这就是过拟合（overfitting）。','Degree six passes every training point, yet validation error exceeds five. Fitting the perturbations is overfitting here.','end','valid'],
    ['把人为偏移去掉，即使用 6 次也能对上菱形。单看次数，判断不了过拟合。','Remove the perturbation. Even degree six now fits the diamonds. Degree alone cannot diagnose overfitting.','end','valid',{noise:0}],
  ]},
  kmeans:{lecture:[
    ['起点在横坐标 0 和 2。每个点连到近的中心，等距离的先归 A。','Start the centers at x positions 0 and 2. Assign each point to its nearer center, breaking ties toward A.','assign','size'],
    ['A 有 2 个点，横坐标是 0 和 1。中心移到平均值 0.5，B 移到 6。','A gets x values 0 and 1. Move its center to their mean 0.5. B moves to 6.','move','a'],
    ['现在横坐标 2 的点改归 A。再求均值后分组稳定，平方和约为 26.67。','The point at x = 2 changes to A. After updating the means the groups stabilize with inertia about 26.67.','end','cost'],
    ['把 B 的起点拖到 12。最右的点现在单独成组，平方和是 30.8。稳定下来也未必是最小的。','Start B at 12. The rightmost point now stands alone. Inertia is 30.8. A stable result need not be optimal.','end','cost',{right:12}],
  ]},
  decision:{lecture:[
    ['原规则按横坐标正负分两类。把最左和最右中间的标签交换，造出 2 个例外。','The clean rule is the sign of x. Swap the two middle-height labels at the far ends to create two exceptions.','labels','check'],
    ['只看最近 1 个邻居，kNN 把每个训练点都分对了。','Using just one nearest neighbor, kNN classifies every training point correctly.','boundary','train'],
    ['看另外 80 个点。为了照顾那两个例外，边界拐了弯，错了 12 个。','Now check 80 separate points. The bends around the exceptions produce twelve mistakes.','end','wrong'],
    ['同一组点，深度上限 4 的决策树也分错 12 个。','On the same points the tree with a depth limit of four also misses twelve.','end','wrong',{method:2}],
    ['逻辑回归保留一条直线。训练里错 2 个，这 80 个新点却都对了。这个结果取决于这组点怎么来的。','Logistic regression has a straight boundary. Two training labels are missed, but all 80 checks pass. This result depends on how we constructed these data.','end','wrong',{method:0}],
  ]},
  tokenizer:{lecture:[
    ['苹果、香蕉、饼干一共 6 个汉字。先把每个字当成一个 token。','苹果, 香蕉 and 饼干 mean apple, banana and cracker. Start with six character tokens.',0,'tokens'],
    ['这组语料里，每对字都一起出现 4 次。同频先取排在前面的苹果，合并后还有 5 个 token。','Each pair occurs four times. Break the tie by first occurrence, merging 苹果. Five tokens remain.','merge','tokens'],
    ['再合并香蕉和饼干，剩 3 个 token。这只说明词怎么切。','Merge 香蕉 and 饼干 next. Three tokens remain. That tells us the segmentation.','tokens','tokens'],
    ['再数每个词跟甜、脆各配过几次。苹果是 3、1，香蕉是 4、0。这两个数就是这张图里的 embedding。','Count how often each appears with sweet and crisp. Apple has 3 and 1, banana 4 and 0. These pairs are our count embeddings.','counts','a'],
    ['两支箭头的余弦约 0.949。','The cosine between their directions is about 0.949.','end','cos'],
    ['把对照词换成饼干，计数是 0、4，余弦约 0.316。同样两个字，方向却不同。','Compare apple with cracker. Its counts are 0 and 4 and the cosine is about 0.316. Equal token lengths tell us little about direction.','end','cos',{other:1}],
  ]},
  realtime:{
    setup:['信号在 2 ms 到。第一轮在 6 ms 解除屏蔽。处理中断要 1 ms，任务要 2 ms。收到信号后限 6 ms 内完成。','In the first run, the IRQ arrives at 2 ms and is unmasked at 6 ms. Handling costs 1 ms, the task 2 ms. The deadline is 6 ms after arrival.'],
    ask:['在横轴上标出任务完成的时刻。','Mark the absolute finish time.'],
    lecture:[
      ['解除屏蔽后从 6 ms 开始处理。到 7 ms 唤醒任务，9 ms 完成，超过 8 ms 的截止线 1 ms。','Handling begins at 6 ms. The task starts at 7 and ends at 9, one millisecond past the deadline at 8.','end','late'],
      ['把屏蔽区缩到 5 ms。做的是同样多的工作，这次正好在 8 ms 完成。','End masking at 5 ms. With the same work the task now finishes exactly at 8 ms.','end','finish',{mask:5}],
    ],
  },
}
