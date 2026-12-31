import type {Example} from './cases.js'
export const examples:Record<string,Example>={
  canary:{lecture:[
    ['每窗 10000 个请求。旧版错误率是 0.2%，最多接受多 0.6 个百分点。这次测试全过。','Each window has 10,000 requests. The old rate is 0.2%. Allow an increase of 0.6 percentage points. Tests passed.','ci','seen'],
    ['先分 5% 给新版。新版错误率是 2.2%，比旧版多 2 个百分点。全站合起来却只有 0.3%。','Send 5% to the new release. Its rate is 2.2%, up two points. Sitewide it only reaches 0.3%.','one','global'],
    ['单看新版就会撤回。已经走过的 500 个请求，预计多错 500 × 0.02 = 10 个。','Checking the new release separately triggers rollback. The 500 requests already sent imply 500 × 0.02 = 10 extra errors.','end','extra'],
    ['一次全放，同样等一窗再撤回，预计多错 200 个。','An immediate full rollout with the same delay causes 200 expected extra errors.','end','extra',{plan:1}],
    ['只查全站，前两窗都没报警。等到全量才撤回，累计是 10 + 50 + 200 = 260 个。','A sitewide gate misses the first two windows. By full rollout, expected extra errors total 10 + 50 + 200 = 260.','end','extra',{plan:2}],
  ]},
  robotarm:{lecture:[
    ['上臂 3 m，前臂 2 m。手放在 (3, 2) m，肘可以在 (3, 0) m。虚线和实线各给出一种接法。','With links of 3 m and 2 m, reach (3, 2) m. One elbow is at (3, 0) m. Solid and dashed links show two poses.','end','poses'],
    ['换个肘，手没动。肘相对上臂的角从 −90° 换成了 +90°。','Switch elbows without moving the hand. The relative angle changes from −90° to +90°.','end','qb',{branch:1}],
    ['让手从对面走直线过来。中点是基座，但手最近也要离基座 3 − 2 = 1 m。','Move straight from the opposite point. The midpoint is the base, but the closest possible reach is 3 − 2 = 1 m.','middle','poses'],
    ['换成等半径圆弧。手始终离基座约 3.61 m，介于 1 m 和 5 m 之间。','On the arc, the hand stays about 3.61 m from the base, within the interval from 1 to 5 m.','middle','radius',{arc:1}],
  ]},
  alignment:{lecture:[
    ['RAIN 和 TRAIN 左边对齐。相同加 2，替换扣 2，空位扣 1。4 次替换加 1 个空位，得 −9。','Start RAIN and TRAIN at the same position. Score +2 for a match, −2 for a substitution and −1 per gap. Four substitutions and one gap score −9.','start','straight'],
    ['看 R 和 TR。让 R 对上 R，左上角 −1 加 2 得 1。','Align R with TR. Match R to R and add 2 to −1 on the diagonal, giving 1.',.5,'cell'],
    ['每格都比较左上、上、左。右下角给出整串能拿的最高分 7。','Compare diagonal, up and left at every cell. The final corner gives the best total of 7.','corner','best'],
    ['倒着走回去。开头空一格，此后 4 个字母全对上，4 × 2 − 1 = 7。','Trace back. A single leading gap lets all four letters match. The score is 4 × 2 − 1 = 7.','end','best'],
  ]},
  grover:{
    setup:['8 格的起始振幅一样，标记 2 号格。每轮先给标记格的振幅变号，再把 8 个振幅绕均值反射。','Eight equal amplitudes, slot 2 marked. Flip its sign and reflect all eight about their mean in each round.'],
    ask:['2 轮后测量，读到 2 号格的概率是多少？','After two rounds, what is the probability of reading slot 2?'],
    lecture:[
      ['2 轮后命中概率约 94.53%。做一次测量，只拿到一个编号。','Two rounds give about 94.53%. A single measurement gives one index.','two','success'],
      ['退到第一次变号。柱子翻到下方，振幅的平方没变，仍是 1/8。','Back up to the first sign flip. The bar moves below zero. Its square stays at 1/8.','sign','success'],
      ['围绕虚线反射后，2 号格的柱子变高，概率升到 78.125%。','Reflection about the dashed line raises slot 2 to a probability of 78.125%.','one','success'],
      ['接着做到第 3 轮，命中概率已经从第 2 轮的约 94.53% 回落到约 33.01%。','Round three brings the chance down from about 94.53% at round two to about 33.01%.','three','success'],
    ],
  },
}
