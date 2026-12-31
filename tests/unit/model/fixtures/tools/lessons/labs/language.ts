import type { Example,Pair } from './cases.js'
export const subject:Pair=['语言','Language']
export const examples:Record<string,Example>={
  attachment:{lecture:[
    ['先把 with binoculars 连到看的动作 saw。我用望远镜看见了向导。','Attach “with binoculars” to the verb “saw”. In this reading I used binoculars to see the guide.','sense','reading'],
    ['单词一个也没动。这次把介词短语接到 a guide 上。','Keep every word in place. This time attach “with binoculars” to the noun phrase “a guide”.','link','target',{attach:1}],
    ['我看见的这位向导带着望远镜。光凭原句，不能确定是哪一种。','The guide I saw had binoculars. The sentence in isolation allows both readings.','sense','reading'],
  ]},
  pastContinuous:{lecture:[
    ['08:03 开始读，08:05 电话响。菱形落在读书的线段里，所以可以说 I was reading when the phone rang.','I began reading at 08:03. At 08:05 the phone rang. The diamond falls inside the reading interval.','call','relation'],
    ['把放下书的时间从 08:09 改成 08:06。铃响时我还在读，英语原句一样说得通。','Change the end from 08:09 to 08:06. I was still reading at the call, so the same sentence works.','close','relation',{put:6}],
    ['再把铃声挪到 08:10，我已经放下书了。这时说 The phone rang after I stopped reading.','Move the call to 08:10. Now the phone rang after I stopped reading.','call','relation',{bell:10}],
  ]},
  unlockable:{lecture:[
    ['先把 un- 和 lock 括起来。unlock 是一个动作，意思是解锁。','Group un- with lock first. The verb unlock reverses the action.','inner','word'],
    ['接上 -able，就是可以解锁的。','Add -able. The result means it can be unlocked.','outer','meaning'],
    ['把括号拖到右边。现在先读 lockable，意思是可以上锁的。','Shift the bracket right. Now start from lockable, meaning it can be locked.','inner','word',{first:1}],
    ['最外面再加 un-，把可以上锁否定掉。同一个词，这次说的是锁不上。','This time un- negates lockable. The same spelling now means it cannot be locked.','outer','meaning'],
  ]},
}
