import type { Example,Pair } from './cases.js'
export const subject:Pair=['历史','History']
export const examples:Record<string,Example>={
  voyage:{lecture:[
    ['先看塞维利亚。1519 年 8 月，麦哲伦率领 5 艘船从这里启程。','Start in Seville. In August 1519 Magellan led 5 ships out of the city.',0,'site'],
    ['到 1521 年 4 月，麦哲伦在麦克坦岛战斗中身亡。他本人的路线停在这里。','Magellan died in battle at Mactan in April 1521. His own journey ends here.','mactan','fact'],
    ['现在跟着船走。1522 年 9 月 6 日，埃尔卡诺带领维多利亚号回到圣卢卡尔。','Follow the ship. On 6 September 1522, Elcano brought Victoria back to Sanlúcar.','port','fact'],
    ['2 天后，船回到出发的城市。切到麦哲伦本人，标记还在麦克坦岛。','The ship reached Seville 2 days later. Switch back to Magellan to see his marker still at Mactan.','home','site',{follow:1}],
  ]},
  surrender:{setup:['1945 年 8 月 15 日，日本广播终战诏书。这一天记作第 0 天。','Japan broadcast the imperial rescript on 15 August 1945. Count this as day 0.'],
    ask:['隔几天才正式在投降书上签字？把点放到相应的天数上。','How many days later was the surrender document signed? Mark the gap.'],
    lecture:[
      ['广播后，8 月还有 16 天。9 月又过了 2 天，才到签字的 9 月 2 日。','After the broadcast there were 16 days left in August. Another 2 days brought the calendar to the signing on 2 September.',undefined,'days'],
      ['再看欧洲。5 月 7 日在兰斯签字，次日在柏林又签了一份。','Look at Europe. The signing at Reims on 7 May was followed by another in Berlin a day later.','berlin','record',{from:0}],
      ['同一年，兰斯和日本的两次签字隔了 118 天。读年表时，要把地点和发生的事一起读。','Japan signed 118 days after Reims. Read the place and the event together with the year.','signature','days'],
    ]},
  dustBowl:{p:{lens:3},lecture:[
    ['1935 年 4 月 14 日，冷锋带来强风。它能解释当天为什么扬尘。','On 14 April 1935 a cold front brought strong winds. That helps explain the timing of the dust storm.','wind','record'],
    ['同一天，再看前面的事。开垦和水土保护不足让表土容易流失，接连干旱又让地面变干。','Stay on that day. Cultivation and poor soil protection left the soil exposed. Repeated drought dried it out.','wind','count',{lens:0}],
    ['再往后 13 天，土壤保护法通过了。这件事不能倒过来当作尘暴的原因。','The Soil Conservation Act passed 13 days later. A later act cannot have caused the earlier storm.','act','after'],
  ]},
}
