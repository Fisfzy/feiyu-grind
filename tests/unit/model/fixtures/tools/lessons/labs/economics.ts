import type { Example,Pair } from './cases.js'
export const subject:Pair=['经济金融','Economics and finance']
export const examples:Record<string,Example>={
  frontier:{lecture:[
    ['只有 10 个工时，每小时能收 10 斤麦或造 2 台机器。先拿 1 小时收麦，剩下 9 小时造 18 台。','Each of 10 hours gives 10 jin of wheat or 2 machines. Use 1 hour on wheat and the other 9 make 18 machines.','hour','pair'],
    ['把半小时还给机器。多出 1 台，小麦就从 10 斤降到 5 斤。','Shift 0.5 h back to machines. That buys 1 extra machine at the cost of 5 jin of wheat.',.25,'pair'],
    ['这 5 斤小麦，就是多造那 1 台的机会成本。','The 5 jin of wheat forgone is the opportunity cost of the extra machine.',.25,'cost'],
  ]},
  market:{lecture:[
    ['每份从 4 元涨到 6 元，需求量从 60 份降到 40 份。看圆点，它一直沿原线移动。','The price rises from ¥4 to ¥6. Quantity falls from 60 to 40 on the same curve.','along','amount'],
    ['单价留在 6 元。天气变热，每个价位都多买 20 份冷饮，这次整条线右移。','Hold price at ¥6. Hot weather raises demand for cold drinks by 20 at every price, shifting the entire curve right.','end','amount'],
  ]},
  ceiling:{
    setup:['原来每份 5 元时供需相等。先把价格上限压到 3 元。','Supply and demand balance at ¥5. First impose a ceiling of ¥3.'],
    ask:['限价后，最多成交多少份？在横轴上标出来。','Mark the largest number of units that can actually trade under the cap.'],
    lecture:[
      ['3 元时想买 70 份，却只愿卖 30 份。顺着方块看，最多只能成交 30 份。','At ¥3 buyers want 70. Only 30 are offered. Follow the square to the maximum traded quantity.',undefined,'traded'],
      ['把上限抬到 8 元。两条线在 5 元相交，成交也停在 5 元。','Raise the cap to ¥8. The curves still meet at ¥5, which stays the market price.','end','price',{cap:8}],
    ]},
  elasticity:{lecture:[
    ['单价从 2 元到 4 元，少买 20 份。价格按中点 3 元算，数量按中点 70 份算，弹性约 0.43。','From ¥2 to ¥4 we lose 20 units. Midpoints of ¥3 and 70 units give elasticity near 0.43.','end','elasticity'],
    ['换到同一条线的上半段，从 6 元到 8 元。还是少买 20 份，弹性却变成约 2.33。','From ¥6 to ¥8 on the same line we lose the same 20, but elasticity rises to about 2.33.','end','elasticity',{a:6,b:8}],
  ]},
  purchasing:{lecture:[
    ['起初有 1,000 元，年利率 5%，物价每年涨 8%。1 年后，账上有 1,050 元。','Start at ¥1,000. Interest is 5% and prices rise 8% each year. After one year the balance is ¥1,050.','one','nominal'],
    ['5 年后看虚线。换回最初的物价，只相当于 868.62 元。','Follow the dashed line to year 5. At the original prices the balance is worth only ¥868.62.','end','real'],
    ['让物价和利息都按每年 5% 增长。账面还在涨，虚线却平了。','Set both annual rates to 5%. The balance grows but purchasing power stays level.','end','real',{inflation:5}],
  ]},
  repay:{lecture:[
    ['借 1,000 元分 3 期还，每期利率 10%。第 1 期利息 100 元，还的本金是 302.11 元。','Repay ¥1,000 in 3 equal payments at 10% per period. The first covers ¥100 interest and ¥302.11 principal.','first','principal'],
    ['最后一期的柱子一样高，利息那截却变短了。这次能还掉 365.56 元本金。','The last bar is equally tall, but its interest segment shrinks. Principal paid rises to ¥365.56.','end','principal'],
  ]},
}
