import type { Example,Pair } from './cases.js'
export const subject:Pair=['逻辑','Logic']
export const examples:Record<string,Example>={
  connectives:{lecture:[
    ['卡片只有字，没有图。只要有一样就算的「或」，和只能有一样的「异或」，都给出真。','Text but no picture. Inclusive OR accepts at least one. XOR accepts exactly one. Both give true here.','onlyB','right'],
    ['加上一张图。现在两样都有，或仍为真，异或变成假。看虚线框里的两格。','Add a picture. With both present, OR stays true but XOR turns false. Look inside the dashed outline.','both','right'],
    ['右边换成「并且」。现在最后一行相同了。只出现一样的两行反倒不同。','Now use AND on the right. The last row agrees. The two cases with just one item now differ.','end','count',{right:1}],
  ]},
  premises:{lecture:[
    ['第 1 条说我有票。左边 4 列都说我没票，可以划掉。','Premise 1 says I have a ticket. The 4 columns on the left all say I do not, so we can cross them out.','one','remaining'],
    ['有票就能入场，能入场就能领册。最后只剩 1 列，一定能领。','A ticket guarantees entry and entry guarantees a guide. The only column left includes the guide.','end','entails'],
    ['把第 2 条拿掉。有票的人现在可能进不了场。看最后一格，能领和不能领都还有可能。','Drop premise 2. A ticket may no longer ensure entry. Look at the last cells. Getting a guide and not getting one are both possible.','end','no',{remove:2}],
  ]},
  inference:{lecture:[
    ['先按题设，划掉下雨但路没湿的那一行。','Use the rule to remove the case where rain falls but the road stays dry.','one','live'],
    ['现在只知道路湿。剩下的两行，一行下雨，一行没下雨。','Now keep only wet roads. In one surviving case it rains, and in one it does not.','two','live'],
    ['没下雨而路湿，这一行就是反例。比如洒水车刚刚开过。','A wet road without rain is a counterexample. A street cleaner could have just passed.','end','verdict'],
    ['换成已知下雨，再问路湿不湿。现在只剩下一行，结论就能推出。','Use rain as the second premise and ask whether the road is wet. The only surviving row confirms it.','end','verdict',{form:0}],
  ]},
}
