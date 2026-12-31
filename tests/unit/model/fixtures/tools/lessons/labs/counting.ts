import type {Example} from './cases.js'
export const examples:Record<string,Example>={
  remainders:{lecture:[
    ['先找除以 4 余 1 的数。一个周期里有 1、5、9。再除以 6，余数是 1、5、3，凑不出 2。','A remainder of 1 modulo 4 gives 1, 5 and 9 in one joint period. Their remainders modulo 6 are 1, 5 and 3. None gives 2.','end','sol'],
    ['把第二个余数改成 3。1 和 3 除以最大公约数 2 都余 1，这次 9 能同时满足。再加 12 也行。','Change the second target to 3. Both targets leave 1 modulo the GCD 2. Now 9 works, and so does 9 plus 12.','end','sol',{b:3}],
    ['再换个问题，找平方以后除以 6 余 3 的数。0 到 5 里只有 3，3 的平方是 9。','Switch to squares modulo 6. Only 3 among 0 through 5 squares to a remainder of 3, since its square is 9.','end','sol',{square:1}],
    ['保持余数是 3，模数换成 7。能取到的平方余数只有 0、1、2、4，找不到 3。','Keep target 3 but change to modulus 7. The square values are 0, 1, 2 and 4, missing 3.','end','sol',{n:7}],
  ]},
  primecount:{lecture:[
    ['数到 100，共有 25 个素数，后 50 个整数里新增 10 个。对数积分估计约 30.13，和精确个数还有差距。','Through 100 we count 25 primes, with 10 above 50. The logarithmic integral estimates about 30.13, different from the exact count.','end','count'],
    ['数到 1,000，共有 168 个。数量增加，占比却从 25% 降到了 16.8%。','Through 1,000 the count rises to 168 while the share falls from 25% to 16.8%.','end','share',{limit:1000,density:1}],
    ['有限的图只能说明这段范围。假设列完了所有素数，把它们相乘再加 1，就没有一个表里的素数能整除这个数。','A finite plot describes only the range shown. Multiply any proposed complete list of primes and add one. None from the list divides the result.','end','new',{density:0}],
    ['这个大于 1 的数一定有素因子，所以原来的表必然漏了一个。','That number exceeds one, so it has a prime factor outside the proposed list.','end','count'],
  ]},
  renewal:{setup:['先看车辆按泊松过程到站的情形，平均间隔 10 分钟。你到站的时间和车次无关。','Start with Poisson arrivals averaging 10 min apart. You arrive independently.'],
    ask:['长期来看，你平均要等几分钟？','What is the long-run mean wait in minutes?'],lecture:[
      ['指数间隔没有记忆。从你到站开始，平均还要等 10 分钟。图里这 40 分钟的样本平均约 5.07 分钟，短记录会偏。','Exponential gaps are memoryless. The expected remaining wait is 10 minutes. This 40-minute window happens to average about 5.07 minutes.','probe','theory'],
      ['改成准点每 10 分钟一班。间隔内到站的位置均匀，长期平均才是 5 分钟。','Switch to exactly ten minutes per bus. A uniform arrival within each gap now gives a mean wait of five minutes.','probe','theory',{kind:0}],
      ['改成 2 分钟、18 分钟交替。你有 9/10 的时间落在长空档。0.9 × 9 加 0.1 × 1，平均等 8.2 分钟。','Alternate two- and eighteen-minute gaps. You land in the longer gap 90% of the time. The weighted mean is 0.9 × 9 plus 0.1 × 1, or 8.2 minutes.','probe','observed',{kind:2}],
    ]},
  martingale:{lecture:[
    ['把 1 秒分成 4 份，按布朗运动的增量判正负。用 1 点猜正，这次先跌了，净点数 −1。','Split a second into four and inspect the Brownian increments. Stake one point on a rise. The first fall leaves −1.','first','sample'],
    ['第二次又跌，累计 −3。第三次上涨，拿回 4 点后净得 1，按约定到此停下。','The second fall leaves −3. The next rise pays four, leaving one net point. Stop as agreed.','end','sample'],
    ['4 轮共有 16 种等可能的正负排列，15 种赚 1 点，剩下那种亏 15 点。平均恰好是 0。','Of 16 equally likely sign strings, 15 pay one net point and one loses 15. Their mean is zero.','end','bad'],
    ['把上限改成 8 轮，全部押错的机会降到 1/256，损失却变成 255 点。期望仍然是 0。','With eight rounds the all-negative case falls to 1 in 256 but costs 255 points. The expectation stays zero.','end','loss',{rounds:8}],
  ]},
}
